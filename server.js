const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const {
  getSubhamSystemInstruction,
  buildChatSystemInstruction,
  getOffTopicReply,
  normalizeLanguage,
  getLanguageDirective,
  VERIFIED_MODEL_TEXT,
  VERIFIED_MODEL_LIVE,
  VERIFIED_MODEL_TTS,
  VERIFIED_LIVE_VOICE,
} = require('./server/subhamProfile');
const {
  getWebsiteSnapshot,
  detectRelevantSections,
  retrieveRelevantContext,
} = require('./server/websiteExtractor');

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (req.secure || String(req.get('x-forwarded-proto') || '').split(',')[0].trim() === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});
app.use(express.json({ limit: '64kb' }));

// ─── GEMINI SDK (SERVER-SIDE ONLY) ─────────────────────
let cachedKey = '';
let cachedTextClient = null;
let cachedLiveClient = null;
let cachedAudioClient = null;
let cachedSdk = null;

async function getGenAiSdk() {
  if (!cachedSdk) {
    cachedSdk = await import('@google/genai');
  }
  return cachedSdk;
}

async function getGeminiClients() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { apiKey: '', ai: null, liveAi: null, audioAi: null, sdk: null };
  }
  const sdk = await getGenAiSdk();
  const { GoogleGenAI } = sdk;
  if (!cachedTextClient || !cachedLiveClient || !cachedAudioClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedTextClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    // Live API (BidiGenerateContent) requires v1beta on @google/genai >= 3.0.0
    cachedLiveClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    // TTS (gemini-3.8-flash-lite-tts) requires v1beta on @google/genai >= 3.0.0
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return {
    apiKey,
    ai: cachedTextClient,
    liveAi: cachedLiveClient,
    audioAi: cachedAudioClient,
    sdk,
  };
}

function classifyGeminiError(err) {
  const raw = String(err?.message || err || 'Unknown error');
  const status = Number(err?.status || err?.code || 0);
  const lower = raw.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid api key')
  ) {
    return {
      httpStatus: 503,
      code: 'API_KEY_INVALID',
      retryable: false,
      message:
        'Gemini API access could not be verified. Please check the server-side GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      httpStatus: 429,
      code: 'RATE_LIMITED',
      retryable: true,
      message:
        'The AI assistant is temporarily busy due to rate limits. Please wait a moment and try again.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      httpStatus: 502,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
      message:
        'The requested Gemini model is temporarily unavailable. Please try again or switch modes.',
    };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || err?.name === 'AbortError') {
    return {
      httpStatus: 504,
      code: 'TIMEOUT',
      retryable: true,
      message: 'The request took too long to respond. Please try again.',
    };
  }
  return {
    httpStatus: 502,
    code: 'UPSTREAM_ERROR',
    retryable: true,
    message: 'Unable to reach the Gemini service right now. Please try again in a moment.',
  };
}

// ─── BOUNDED LRU CACHES (ANSWERS & TTS AUDIO) ───────────
class LruCache {
  constructor(maxEntries, ttlMs) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
    this.map = new Map();
  }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      this.map.delete(oldestKey);
    }
  }
}

const answerCache = new LruCache(120, 10 * 60_000); // 10 min TTL
const ttsCache = new LruCache(60, 15 * 60_000); // 15 min TTL
let lastAnswerCacheVersion = '';

function normalizeCacheQuery(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCurrentCacheVersion() {
  const snap = getWebsiteSnapshot();
  const c = snap.counts || {};
  return `${c.skills || 0}:${c.achievements || 0}:${c.certificates || 0}:${c.journeyPhotos || 0}:${c.educationStages || 0}`;
}

function stripMarkdownForSpeech(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\(#?[a-z-]+\)/gi, '')
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTransientRetryable(err) {
  const status = Number(err?.status || err?.code || 0);
  const lower = String(err?.message || err || '').toLowerCase();
  if (status === 400 || status === 401 || status === 403 || status === 404) return false;
  if (err?.name === 'AbortError') return false;
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('econnreset')
  );
}

// ─── RATE LIMITING (IN-MEMORY) ─────────────────────────
function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now - entry.resetAt > windowMs) hits.delete(key);
    }
  }, windowMs);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  return function allow(key) {
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    return entry.count <= max;
  };
}

const chatLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const ttsLimiter = createRateLimiter({ windowMs: 60_000, max: 45 });
const wsLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const contactLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });
const activeLiveByIp = new Map();
const MAX_CONCURRENT_LIVE_PER_IP = 4;
const MAX_SESSION_MS = 5 * 60_000;
const MAX_WS_PAYLOAD_BYTES = 128 * 1024;
const CHAT_TIMEOUT_MS = 20_000;
const TTS_TIMEOUT_MS = 25_000;

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned = [];
  for (const item of rawHistory.slice(-8)) {
    if (!item || typeof item !== 'object') continue;
    const role = item.role === 'assistant' || item.role === 'model' ? 'model' : item.role === 'user' ? 'user' : null;
    if (!role) continue;
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 900) : '';
    if (!text) continue;
    cleaned.push({ role, text });
  }
  return cleaned;
}

const AISTUDIO_PREVIEW_ORIGIN_RE =
  /^https:\/\/ais-(dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i;

function isSameOriginOrMissing(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();

    // 1. Exact match against configured APP_URL (reverse proxy deployments)
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl) {
      try {
        const parsedApp = new URL(appUrl);
        if (parsedOrigin.origin.toLowerCase() === parsedApp.origin.toLowerCase()) {
          return true;
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    // 2. Match against forwarded or direct Host header
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (!hostHeader) return true;
    const reqHostname = hostHeader.split(':')[0];
    if (originHost === hostHeader || originHostname === reqHostname) {
      return true;
    }

    // 3. When proxied to local loopback, allow AI Studio's preview HTTPS origin only
    const directHost = String(req.headers.host || '').toLowerCase().split(':')[0];
    const isLoopbackTarget = directHost === '127.0.0.1' || directHost === 'localhost';
    if (isLoopbackTarget && AISTUDIO_PREVIEW_ORIGIN_RE.test(parsedOrigin.origin)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

// ─── STATIC SECURITY BLOCKLIST ─────────────────────────
const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/generate.js',
  '/metadata.json',
  '/vite.config.ts',
  '/tsconfig.json',
  '/.gitignore',
  '/.env',
  '/.env.example',
]);

app.use((req, res, next) => {
  let normalized = '/';
  try {
    normalized = decodeURIComponent(req.path || '/');
  } catch {
    return res.status(400).end();
  }
  if (
    BLOCKED_PATHS.has(normalized) ||
    normalized.startsWith('/node_modules') ||
    normalized.startsWith('/server/') ||
    normalized === '/server' ||
    normalized.startsWith('/src/') ||
    normalized === '/src' ||
    normalized.startsWith('/.')
  ) {
    return res.status(404).end();
  }
  return next();
});

// ─── ASSISTANT API ROUTES ──────────────────────────────
app.get('/api/assistant/status', (_req, res) => {
  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const snapshot = getWebsiteSnapshot();
  res.json({
    configured,
    voiceReady: configured,
    textReady: configured,
    ttsReady: configured,
    voiceName: VERIFIED_LIVE_VOICE,
    avatarUrl: '/subham.jpeg',
    models: {
      voice: VERIFIED_MODEL_LIVE,
      text: VERIFIED_MODEL_TEXT,
      tts: VERIFIED_MODEL_TTS,
    },
    counts: snapshot.counts,
    sections: snapshot.sections,
  });
});

app.get('/api/assistant/sections', (_req, res) => {
  const snapshot = getWebsiteSnapshot();
  res.json({
    counts: snapshot.counts,
    sections: snapshot.sections,
  });
});

function initSseHeaders(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
}

function writeSseEvent(res, event, data) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function getMissingKeyMessage(language) {
  if (language === 'or') {
    return 'ସର୍ଭରରେ GEMINI_API_KEY ସେଟ୍ ହୋଇନାହିଁ। ଲାଇଭ୍ ଉତ୍ତର ଚାଲୁ କରିବାକୁ ଦୟାକରି Settings > Secrets ରେ ଏହାକୁ ଯୋଡ଼ନ୍ତୁ।';
  }
  if (language === 'hi') {
    return 'सर्वर पर GEMINI_API_KEY सेट नहीं है। लाइव उत्तर चालू करने के लिए कृपया Settings > Secrets में इसे जोड़ें।';
  }
  return 'GEMINI_API_KEY is not configured on the server yet. Please add it in Settings > Secrets to enable SUBHAM AI.';
}

app.post('/api/assistant/chat', async (req, res) => {
  const startedAt = Date.now();
  const ip = getClientIp(req);
  if (!chatLimiter(ip)) {
    return res.status(429).json({
      error: 'Too many requests. Please wait a minute before sending another message.',
      code: 'RATE_LIMITED',
      retryable: true,
    });
  }

  const rawMessage = req.body?.message;
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!message) {
    return res.status(400).json({ error: 'Please enter a message.', code: 'EMPTY_MESSAGE' });
  }
  if (message.length > 1500) {
    return res.status(400).json({
      error: 'Message is too long (max 1500 characters).',
      code: 'MESSAGE_TOO_LONG',
    });
  }

  const history = sanitizeHistory(req.body?.history);
  const language = normalizeLanguage(req.body?.language);
  const wantsStream =
    req.body?.stream === true ||
    String(req.headers.accept || '').includes('text/event-stream');

  // Retrieve only relevant portfolio context & classify intent
  const { intent, contextText } = retrieveRelevantContext(message, history);

  // Fast-path 1: Strict off-topic refusal (zero LLM latency & zero API cost)
  if (intent.type === 'off_topic') {
    const reply = getOffTopicReply(language);
    const latencyMs = Date.now() - startedAt;
    if (wantsStream) {
      initSseHeaders(res);
      writeSseEvent(res, 'meta', { sections: [], cached: false, offTopic: true, language });
      writeSseEvent(res, 'delta', { text: reply });
      writeSseEvent(res, 'done', {
        reply,
        model: 'portfolio-guard',
        sections: [],
        language,
        cached: false,
        offTopic: true,
        latencyMs,
      });
      return res.end();
    }
    return res.json({
      reply,
      model: 'portfolio-guard',
      sections: [],
      language,
      cached: false,
      offTopic: true,
      latencyMs,
    });
  }

  // Fast-path 2: Bounded LRU cache for single-turn FAQ queries
  const cacheVersion = getCurrentCacheVersion();
  if (cacheVersion !== lastAnswerCacheVersion) {
    lastAnswerCacheVersion = cacheVersion;
    answerCache.map.clear();
  }
  const canCache = history.length === 0 && message.length <= 220;
  const cacheKey = `${language}:${normalizeCacheQuery(message)}`;
  if (canCache) {
    const cached = answerCache.get(cacheKey);
    if (cached) {
      const latencyMs = Date.now() - startedAt;
      if (wantsStream) {
        initSseHeaders(res);
        writeSseEvent(res, 'meta', {
          sections: cached.sections,
          cached: true,
          offTopic: false,
          language,
        });
        writeSseEvent(res, 'delta', { text: cached.reply });
        writeSseEvent(res, 'done', {
          reply: cached.reply,
          model: VERIFIED_MODEL_TEXT,
          sections: cached.sections,
          language,
          cached: true,
          offTopic: false,
          latencyMs,
        });
        return res.end();
      }
      return res.json({
        reply: cached.reply,
        model: VERIFIED_MODEL_TEXT,
        sections: cached.sections,
        language,
        cached: true,
        offTopic: false,
        latencyMs,
      });
    }
  }

  // Ensure Gemini key is configured before opening stream
  let ai = null;
  try {
    const clients = await getGeminiClients();
    ai = clients.ai;
  } catch (err) {
    console.error('[SUBHAM AI client init error]', err?.message || err);
    return res.status(502).json({
      error: 'Unable to initialize the Gemini service right now.',
      code: 'INIT_ERROR',
      retryable: true,
    });
  }

  if (!ai) {
    return res.status(503).json({
      error: getMissingKeyMessage(language),
      code: 'MISSING_API_KEY',
      retryable: false,
    });
  }

  // Build compact conversation input (keeps only last 8 sanitized turns)
  const inputSteps = [];
  for (const turn of history) {
    inputSteps.push({
      type: turn.role === 'user' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: turn.text }],
    });
  }
  inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: message }] });

  const systemInstruction = buildChatSystemInstruction({ language, contextText });
  const initialSections = detectRelevantSections(message, '', language);

  let clientClosed = false;
  const timeoutController = new AbortController();
  const timeoutTimer = setTimeout(() => timeoutController.abort(), CHAT_TIMEOUT_MS);
  const onClientClose = () => {
    clientClosed = true;
    timeoutController.abort();
  };
  req.on('close', onClientClose);
  res.on('close', onClientClose);

  const cleanup = () => {
    clearTimeout(timeoutTimer);
    req.off('close', onClientClose);
    res.off('close', onClientClose);
  };

  if (wantsStream) {
    initSseHeaders(res);
    writeSseEvent(res, 'meta', {
      sections: initialSections,
      cached: false,
      offTopic: false,
      language,
    });

    let fullReply = '';
    let sentAnyDelta = false;
    let attempt = 0;

    try {
      while (attempt < 2 && !clientClosed) {
        attempt += 1;
        try {
          const stream = await ai.interactions.create({
            model: VERIFIED_MODEL_TEXT,
            input: inputSteps.length === 1 ? message : inputSteps,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'minimal' },
            stream: true,
            store: false,
          });

          for await (const event of stream) {
            if (clientClosed || timeoutController.signal.aborted) break;
            if (
              event?.event_type === 'step.delta' &&
              event?.delta?.type === 'text' &&
              event?.delta?.text
            ) {
              const chunk = event.delta.text;
              fullReply += chunk;
              sentAnyDelta = true;
              writeSseEvent(res, 'delta', { text: chunk });
            }
          }
          break;
        } catch (streamErr) {
          if (clientClosed) return;
          if (attempt < 2 && !sentAnyDelta && isTransientRetryable(streamErr)) {
            await new Promise((r) => setTimeout(r, 350));
            continue;
          }
          throw streamErr;
        }
      }

      if (clientClosed) return;

      const reply = fullReply.trim();
      if (!reply) {
        writeSseEvent(res, 'error', {
          error: 'SUBHAM AI returned an empty response. Please try asking again.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
        });
        return res.end();
      }

      const sections = detectRelevantSections(message, reply, language);
      const offTopicGuard = getOffTopicReply(language);
      const isOffTopicReply = reply === offTopicGuard;
      if (canCache && !isOffTopicReply) {
        answerCache.set(cacheKey, { reply, sections });
      }

      writeSseEvent(res, 'done', {
        reply,
        model: VERIFIED_MODEL_TEXT,
        sections: isOffTopicReply ? [] : sections,
        language,
        cached: false,
        offTopic: isOffTopicReply,
        latencyMs: Date.now() - startedAt,
      });
      return res.end();
    } catch (err) {
      if (clientClosed) return;
      console.error('[SUBHAM AI stream error]', err?.message || err);
      const classified = classifyGeminiError(
        timeoutController.signal.aborted ? new Error('timeout') : err
      );
      writeSseEvent(res, 'error', {
        error: classified.message,
        code: classified.code,
        retryable: classified.retryable,
      });
      return res.end();
    } finally {
      cleanup();
    }
  }

  // Non-streaming JSON mode (backward compatible)
  let attempt = 0;
  try {
    let interaction = null;
    while (attempt < 2 && !clientClosed) {
      attempt += 1;
      try {
        interaction = await ai.interactions.create({
          model: VERIFIED_MODEL_TEXT,
          input: inputSteps.length === 1 ? message : inputSteps,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        break;
      } catch (err) {
        if (attempt < 2 && isTransientRetryable(err)) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw err;
      }
    }

    const reply = (interaction?.output_text || '').trim();
    if (!reply) {
      return res.status(502).json({
        error: 'SUBHAM AI returned an empty response. Please try asking again.',
        code: 'EMPTY_RESPONSE',
        retryable: true,
      });
    }

    const sections = detectRelevantSections(message, reply, language);
    const offTopicGuard = getOffTopicReply(language);
    const isOffTopicReply = reply === offTopicGuard;
    if (canCache && !isOffTopicReply) {
      answerCache.set(cacheKey, { reply, sections });
    }

    return res.json({
      reply,
      model: VERIFIED_MODEL_TEXT,
      sections: isOffTopicReply ? [] : sections,
      language,
      cached: false,
      offTopic: isOffTopicReply,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    console.error('[SUBHAM AI chat error]', err?.message || err);
    const classified = classifyGeminiError(
      timeoutController.signal.aborted ? new Error('timeout') : err
    );
    return res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
      retryable: classified.retryable,
    });
  } finally {
    cleanup();
  }
});

// ─── STREAMING TTS ENDPOINT (24kHz RAW L16 PCM) ─────────
app.post('/api/assistant/tts', async (req, res) => {
  const ip = getClientIp(req);
  if (!ttsLimiter(ip)) {
    return res.status(429).json({
      error: 'Voice playback is temporarily busy. Text reply is still ready.',
      code: 'TTS_RATE_LIMITED',
    });
  }

  const cleanText = stripMarkdownForSpeech(req.body?.text);
  if (!cleanText) {
    return res.status(400).json({ error: 'No text provided for speech.', code: 'EMPTY_TTS_TEXT' });
  }
  if (cleanText.length > 900) {
    return res.status(400).json({ error: 'Speech chunk too long.', code: 'TTS_TOO_LONG' });
  }

  const language = normalizeLanguage(req.body?.language);
  const voice = VERIFIED_LIVE_VOICE;
  const cacheKey = `${voice}:${language}:${cleanText}`;

  const cachedChunks = ttsCache.get(cacheKey);
  if (cachedChunks) {
    initSseHeaders(res);
    writeSseEvent(res, 'meta', { cached: true, voice, sampleRate: 24000 });
    for (const chunk of cachedChunks) {
      writeSseEvent(res, 'chunk', { data: chunk });
    }
    writeSseEvent(res, 'done', { cached: true, chunks: cachedChunks.length });
    return res.end();
  }

  let audioAi = null;
  try {
    const clients = await getGeminiClients();
    audioAi = clients.audioAi;
  } catch (err) {
    console.error('[SUBHAM AI TTS init error]', err?.message || err);
    return res.status(502).json({
      error: 'Voice generation is unavailable right now.',
      code: 'TTS_INIT_ERROR',
    });
  }

  if (!audioAi) {
    return res.status(503).json({
      error: 'Voice generation requires GEMINI_API_KEY on the server.',
      code: 'MISSING_API_KEY',
    });
  }

  let clientClosed = false;
  const timeoutController = new AbortController();
  const timeoutTimer = setTimeout(() => timeoutController.abort(), TTS_TIMEOUT_MS);
  const onClientClose = () => {
    clientClosed = true;
    timeoutController.abort();
  };
  req.on('close', onClientClose);
  res.on('close', onClientClose);

  initSseHeaders(res);
  writeSseEvent(res, 'meta', { cached: false, voice, sampleRate: 24000 });

  const collected = [];
  let totalBase64Bytes = 0;

  try {
    const ttsStream = await audioAi.interactions.create({
      model: VERIFIED_MODEL_TTS,
      input: cleanText,
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice }],
      },
      stream: true,
      store: false,
    });

    for await (const event of ttsStream) {
      if (clientClosed || timeoutController.signal.aborted) break;
      if (
        event?.event_type === 'step.delta' &&
        event?.delta?.type === 'audio' &&
        event?.delta?.data
      ) {
        const b64 = event.delta.data;
        if (totalBase64Bytes < 600_000) {
          collected.push(b64);
          totalBase64Bytes += b64.length;
        }
        writeSseEvent(res, 'chunk', { data: b64 });
      }
    }

    if (clientClosed) return;

    if (collected.length > 0 && totalBase64Bytes <= 600_000) {
      ttsCache.set(cacheKey, collected);
    }

    writeSseEvent(res, 'done', { cached: false, chunks: collected.length });
    return res.end();
  } catch (err) {
    if (clientClosed) return;
    console.error('[SUBHAM AI TTS error]', err?.message || err);
    const classified = classifyGeminiError(
      timeoutController.signal.aborted ? new Error('timeout') : err
    );
    writeSseEvent(res, 'error', {
      error: 'Voice playback unavailable right now. Showing text reply.',
      code: classified.code,
    });
    return res.end();
  } finally {
    clearTimeout(timeoutTimer);
    req.off('close', onClientClose);
    res.off('close', onClientClose);
  }
});

// ─── CONTACT FORM DELIVERY API ─────────────────────────
const DEFAULT_CONTACT_EMAIL = 'pradhansubham024@gmail.com';
const DEFAULT_WHATSAPP_NUMBER = '917848049774';

let cachedMailerKey = '';
let cachedMailer = null;
let nodemailerModule = null;

function getGmailTransporter(gmailUser, gmailAppPass) {
  const pass = gmailAppPass.replace(/\s+/g, '');
  const key = `${gmailUser}:${pass.length}`;
  if (cachedMailer && cachedMailerKey === key) return cachedMailer;
  if (!nodemailerModule) nodemailerModule = require('nodemailer');
  cachedMailer = nodemailerModule.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: gmailUser, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 12_000,
  });
  cachedMailerKey = key;
  return cachedMailer;
}

function cleanSingleLine(val, maxLen) {
  return String(val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMultiLine(val, maxLen) {
  return String(val || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function buildContactMessageText({ name, mobile, email, designation, reason }) {
  return [
    'Hi Subham! New message from your portfolio:',
    '',
    `Name: ${name}`,
    `Mobile: ${mobile}`,
    `Email: ${email}`,
    `Designation: ${designation}`,
    '',
    `Message:\n${reason}`,
  ].join('\n');
}

function buildContactLinks({ name, mobile, email, designation, reason }) {
  const waText = buildContactMessageText({ name, mobile, email, designation, reason });
  const whatsappUrl = `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

  const mailSubject = `Portfolio inquiry from ${name}`;
  const mailBody = buildContactMessageText({ name, mobile, email, designation, reason });
  const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
  const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
  return { whatsappUrl, mailtoUrl, waText, mailSubject, mailBody };
}

function escapeEmailHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCleanEmailHtml({ name, mobile, email, designation, reason }) {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;background:#ffffff;">
  <p style="margin:0 0 14px;">You received a new message from your portfolio contact form.</p>
  <p style="margin:0 0 6px;"><strong>Name:</strong> ${escapeEmailHtml(name)}</p>
  <p style="margin:0 0 6px;"><strong>Mobile:</strong> ${escapeEmailHtml(mobile)}</p>
  <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeEmailHtml(email)}</p>
  <p style="margin:0 0 14px;"><strong>Designation:</strong> ${escapeEmailHtml(designation)}</p>
  <p style="margin:0 0 4px;"><strong>Message:</strong></p>
  <p style="margin:0;white-space:pre-line;">${escapeEmailHtml(reason)}</p>
</body>
</html>`;
}

async function deliverContactEmail({ name, mobile, email, designation, reason, recipient, mailSubject, mailBody, referer }) {
  const htmlBody = buildCleanEmailHtml({ name, mobile, email, designation, reason });

  // 1. Best deliverability (zero spam): Direct Gmail SMTP via Google App Password
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPass = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (gmailUser && gmailAppPass) {
    try {
      const transporter = getGmailTransporter(gmailUser, gmailAppPass);
      await transporter.sendMail({
        from: `Subham Portfolio <${gmailUser}>`,
        to: recipient,
        replyTo: email,
        subject: mailSubject,
        text: mailBody,
        html: htmlBody,
      });
      return { delivered: true, provider: 'gmail', needsActivation: false };
    } catch (err) {
      console.error('[contact gmail smtp error]', err?.message || err);
    }
  }

  // 2. Resend API (clean SPF/DKIM when custom sender domain is verified)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendFrom = (process.env.RESEND_FROM_EMAIL || 'Subham Portfolio <onboarding@resend.dev>').trim();
  if (resendKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const resendResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipient],
          reply_to: email,
          subject: mailSubject,
          text: mailBody,
          html: htmlBody,
        }),
        signal: controller.signal,
      });
      if (resendResp.ok) {
        return { delivered: true, provider: 'resend', needsActivation: false };
      }
      const errText = await resendResp.text().catch(() => '');
      console.error('[contact resend error]', resendResp.status, errText.slice(0, 200));
    } catch (err) {
      console.error('[contact resend exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  // 3. Fallback: Spam-hardened FormSubmit relay (basic clean template, neutral subject)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const fsResp = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: referer,
          Referer: `${referer}/`,
        },
        body: JSON.stringify({
          name,
          mobile,
          email,
          designation,
          message: reason,
          _subject: mailSubject,
          _replyto: email,
          _captcha: 'false',
          _template: 'basic',
        }),
        signal: controller.signal,
      }
    );

    const fsData = await fsResp.json().catch(() => null);
    const fsSuccess = fsResp.ok && (fsData?.success === true || fsData?.success === 'true');
    if (fsSuccess) {
      return { delivered: true, provider: 'formsubmit', needsActivation: false };
    }

    const msg = String(fsData?.message || '').trim();
    const needsActivation = /activat/i.test(msg);
    console.warn('[contact formsubmit non-success]', fsResp.status, msg.slice(0, 200));
    return { delivered: false, provider: null, needsActivation };
  } catch (err) {
    console.error('[contact formsubmit exception]', err?.message || err);
    return { delivered: false, provider: null, needsActivation: false };
  } finally {
    clearTimeout(timer);
  }
}

async function deliverContactWhatsApp(waText) {
  const waNumber = (process.env.CONTACT_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER)
    .replace(/\D/g, '')
    .slice(0, 15) || DEFAULT_WHATSAPP_NUMBER;
  const callMeBotKey = (process.env.CALLMEBOT_API_KEY || '').trim();
  const metaPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const metaToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const configured = Boolean(callMeBotKey || (metaPhoneId && metaToken));

  // 1. CallMeBot personal WhatsApp API (free, works directly on +91 7848049774)
  if (callMeBotKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const compactText = waText.slice(0, 900);
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(waNumber)}&text=${encodeURIComponent(compactText)}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const cbResp = await fetch(url, { method: 'GET', signal: controller.signal });
      const cbText = await cbResp.text().catch(() => '');
      if (cbResp.ok && !/error|invalid|blocked/i.test(cbText)) {
        return { delivered: true, provider: 'callmebot', configured: true };
      }
      console.warn('[contact callmebot non-success]', cbResp.status, cbText.slice(0, 160));
    } catch (err) {
      console.error('[contact callmebot exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Official Meta WhatsApp Business Cloud API
  if (metaPhoneId && metaToken) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(metaPhoneId)}/messages`;
      const metaResp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: waNumber,
          type: 'text',
          text: { body: waText.slice(0, 1500) },
        }),
        signal: controller.signal,
      });
      if (metaResp.ok) {
        return { delivered: true, provider: 'meta-cloud', configured: true };
      }
      const errText = await metaResp.text().catch(() => '');
      console.error('[contact meta whatsapp error]', metaResp.status, errText.slice(0, 200));
    } catch (err) {
      console.error('[contact meta whatsapp exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  return { delivered: false, provider: null, configured };
}

app.post('/api/contact', async (req, res) => {
  if (!isSameOriginOrMissing(req)) {
    return res.status(403).json({ error: 'Invalid request origin.', code: 'FORBIDDEN_ORIGIN' });
  }

  const ip = getClientIp(req);
  if (!contactLimiter(ip)) {
    return res.status(429).json({
      error: 'Too many messages sent recently. Please wait a few minutes or message on WhatsApp.',
      code: 'RATE_LIMITED',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  // Silent honeypot for automated bots
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return res.json({
      ok: true,
      delivered: true,
      emailDelivered: true,
      whatsappDelivered: false,
      provider: 'filtered',
    });
  }

  const name = cleanSingleLine(body.name, 120);
  const mobile = cleanSingleLine(body.mobile, 30);
  const email = cleanSingleLine(body.email, 160);
  const designation = cleanSingleLine(body.designation, 120);
  const reason = cleanMultiLine(body.reason, 2000);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
  }
  const digitCount = (mobile.match(/\d/g) || []).length;
  if (digitCount < 7 || digitCount > 15) {
    return res.status(400).json({ error: 'Please enter a valid mobile number.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (designation.length < 2) {
    return res.status(400).json({ error: 'Please enter your designation or role.' });
  }
  if (reason.length < 5) {
    return res.status(400).json({ error: 'Please share a short message about how we can connect.' });
  }

  const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
  const { whatsappUrl, mailtoUrl, waText, mailSubject, mailBody } = buildContactLinks({
    name,
    mobile,
    email,
    designation,
    reason,
  });
  const referer =
    (process.env.APP_URL || '').trim() ||
    `https://${String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim()}`;

  // Fire BOTH Email and WhatsApp deliveries in parallel on the single click
  const [emailSettled, waSettled] = await Promise.allSettled([
    deliverContactEmail({
      name,
      mobile,
      email,
      designation,
      reason,
      recipient,
      mailSubject,
      mailBody,
      referer,
    }),
    deliverContactWhatsApp(waText),
  ]);

  const emailResult =
    emailSettled.status === 'fulfilled'
      ? emailSettled.value
      : { delivered: false, provider: null, needsActivation: false };
  const waResult =
    waSettled.status === 'fulfilled'
      ? waSettled.value
      : { delivered: false, provider: null, configured: false };

  const anyDelivered = emailResult.delivered || waResult.delivered;

  if (anyDelivered) {
    return res.json({
      ok: true,
      delivered: true,
      emailDelivered: emailResult.delivered,
      emailProvider: emailResult.provider,
      whatsappDelivered: waResult.delivered,
      whatsappProvider: waResult.provider,
      whatsappConfigured: waResult.configured,
      needsActivation: emailResult.needsActivation,
      recipient,
      whatsappUrl,
      mailtoUrl,
    });
  }

  return res.status(502).json({
    ok: false,
    delivered: false,
    emailDelivered: false,
    whatsappDelivered: false,
    whatsappConfigured: waResult.configured,
    needsActivation: emailResult.needsActivation,
    error: emailResult.needsActivation
      ? `Email relay needs one-time confirmation in ${recipient}. Please send instantly via WhatsApp or Email below.`
      : 'Unable to reach the email service right now. Please send your message via WhatsApp or Email below.',
    whatsappUrl,
    mailtoUrl,
  });
});

// ─── TECHNICAL SEO: ROBOTS, SITEMAP & META INJECTION ──
function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveSiteOrigin(req) {
  const configured = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(configured)) {
    return configured;
  }
  const protoHeader = String(req.get('x-forwarded-proto') || '').split(',')[0].trim();
  const proto = protoHeader === 'https' || req.secure ? 'https' : (req.protocol || 'http');
  const host = String(req.get('host') || `127.0.0.1:${PORT}`).replace(/[^a-z0-9.:-]/gi, '');
  return `${proto}://${host}`;
}

const INDEX_HTML_PATH = path.join(ROOT_DIR, 'index.html');
const LAST_MOD_DATE = new Date().toISOString().slice(0, 10);

const SITEMAP_IMAGES = [
  { path: '/subha.jpeg', title: 'Subham Pradhan — Full-Stack MERN Developer' },
  { path: '/assets/aistudio/image_cc252e21.png', title: 'CivicNexus AI — Smart-City Grievance Platform' },
  { path: '/assets/projects/edunex.jpg', title: 'EduNex — AI-Powered Education Platform' },
  { path: '/assets/projects/police.jpg', title: 'Police Digital Platform — Smart Policing Innovation' },
  { path: '/assets/aistudio/image_73fd05d0.png', title: 'Care4U — Unified Healthcare Ecosystem' },
  { path: '/assets/projects/nidhisetu.jpg', title: 'NidhiSetu — Student Savings FinTech Platform' },
  { path: '/assets/aistudio/image_17641208.png', title: 'AI Calling Agent — Conversational Voice AI Platform' },
];

function renderPortfolioIndex(req, res) {
  let html;
  try {
    html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  } catch {
    return res.status(500).send('Unable to load portfolio page.');
  }

  const origin = resolveSiteOrigin(req);
  const canonicalUrl = `${origin}/`;
  const ogImageUrl = `${origin}/subha.jpeg`;
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const safeOgImage = escapeHtmlAttr(ogImageUrl);

  const injectedTags = [
    `  <link rel="canonical" href="${safeCanonical}" />`,
    `  <meta property="og:url" content="${safeCanonical}" />`,
  ];

  const verificationToken = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (verificationToken && /^[a-zA-Z0-9._-]+$/.test(verificationToken)) {
    injectedTags.push(`  <meta name="google-site-verification" content="${escapeHtmlAttr(verificationToken)}" />`);
  }

  html = html
    .replace('<meta property="og:image" content="/subha.jpeg" />', `<meta property="og:image" content="${safeOgImage}" />`)
    .replace('<meta name="twitter:image" content="/subha.jpeg" />', `<meta name="twitter:image" content="${safeOgImage}" />`)
    .replace('<!-- SEO_DYNAMIC_TAGS -->', injectedTags.join('\n'));

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  return res.send(html);
}

app.get('/robots.txt', (req, res) => {
  const origin = resolveSiteOrigin(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /server/',
    'Disallow: /src/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.send(body);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolveSiteOrigin(req);
  const imageXml = SITEMAP_IMAGES.map(
    (img) => `    <image:image>\n      <image:loc>${escapeXml(origin + img.path)}</image:loc>\n      <image:title>${escapeXml(img.title)}</image:title>\n    </image:image>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${escapeXml(origin + '/')}</loc>
    <lastmod>${LAST_MOD_DATE}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
${imageXml}
  </url>
</urlset>
`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.send(xml);
});

// ─── STATIC PORTFOLIO FILES ────────────────────────────
function setStaticCacheHeaders(res, filePath) {
  if (/\.(webp|avif|png|jpe?g|gif|svg|ico|woff2?|ttf|pdf)$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
  } else if (/\.html$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'no-cache');
  }
}

app.get(['/', '/index.html'], renderPortfolioIndex);

app.use(express.static(path.join(ROOT_DIR, 'public'), { dotfiles: 'ignore', setHeaders: setStaticCacheHeaders }));
app.use(express.static(ROOT_DIR, { dotfiles: 'ignore', index: false, setHeaders: setStaticCacheHeaders }));

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.status(404).sendFile(path.join(ROOT_DIR, '404.html'));
  }
  return res.status(404).json({ error: 'Not found' });
});

// ─── WEBSOCKET PROXY FOR GEMINI LIVE API ───────────────
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_WS_PAYLOAD_BYTES,
});

server.on('upgrade', (req, socket, head) => {
  let pathname = '/';
  try {
    pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname;
  } catch {
    socket.destroy();
    return;
  }

  if (pathname !== '/api/assistant/live') {
    socket.destroy();
    return;
  }

  if (!isSameOriginOrMissing(req)) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  const ip = getClientIp(req);
  if (!wsLimiter(ip)) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    socket.destroy();
    return;
  }

  const currentCount = activeLiveByIp.get(ip) || 0;
  if (currentCount >= MAX_CONCURRENT_LIVE_PER_IP) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

function safeSend(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing sockets
    }
  }
}

wss.on('connection', async (clientWs, req) => {
  const ip = getClientIp(req);
  activeLiveByIp.set(ip, (activeLiveByIp.get(ip) || 0) + 1);

  let sessionLanguage = 'auto';
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    sessionLanguage = normalizeLanguage(urlObj.searchParams.get('lang'));
  } catch {
    sessionLanguage = 'auto';
  }

  let session = null;
  let closed = false;
  let ready = false;
  const pendingTexts = [];
  let maxDurationTimer = null;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (maxDurationTimer) {
      clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
    const nextCount = Math.max(0, (activeLiveByIp.get(ip) || 1) - 1);
    if (nextCount === 0) activeLiveByIp.delete(ip);
    else activeLiveByIp.set(ip, nextCount);

    if (session) {
      try {
        session.close();
      } catch {
        // Already closed
      }
      session = null;
    }
  };

  clientWs.on('close', cleanup);
  clientWs.on('error', cleanup);

  maxDurationTimer = setTimeout(() => {
    safeSend(clientWs, {
      type: 'error',
      code: 'SESSION_TIMEOUT',
      message: 'Voice session reached the 5-minute limit. Tap Start to reconnect.',
    });
    cleanup();
    try {
      clientWs.close();
    } catch {
      // Ignore
    }
  }, MAX_SESSION_MS);

  const clientMessageHandler = (rawData) => {
    if (closed) return;
    let parsed = null;
    try {
      parsed = JSON.parse(rawData.toString('utf8'));
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== 'object') return;

    if (parsed.type === 'end') {
      safeSend(clientWs, { type: 'closed', reason: 'ended_by_user' });
      cleanup();
      try {
        clientWs.close();
      } catch {
        // Ignore
      }
      return;
    }

    if (parsed.type === 'audio') {
      if (typeof parsed.data !== 'string' || parsed.data.length === 0 || parsed.data.length > 96_000) return;
      if (ready && session) {
        try {
          session.sendRealtimeInput({
            audio: { data: parsed.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch (err) {
          console.error('[SUBHAM AI live audio send error]', err?.message || err);
        }
      }
      return;
    }

    if (parsed.type === 'text') {
      const text = typeof parsed.text === 'string' ? parsed.text.trim().slice(0, 1500) : '';
      if (!text) return;
      if (ready && session) {
        try {
          session.sendRealtimeInput({ text });
        } catch (err) {
          console.error('[SUBHAM AI live text send error]', err?.message || err);
        }
      } else if (pendingTexts.length < 3) {
        pendingTexts.push(text);
      }
      return;
    }

    if (parsed.type === 'language') {
      const nextLang = normalizeLanguage(parsed.language);
      if (nextLang !== sessionLanguage) {
        sessionLanguage = nextLang;
        if (ready && session) {
          try {
            session.sendRealtimeInput({
              text: `[Language update from UI — do not read aloud]: ${getLanguageDirective(sessionLanguage)}`,
            });
          } catch {
            // Ignore live language switch failure
          }
        }
      }
      return;
    }

    if (parsed.type === 'context' && Array.isArray(parsed.history)) {
      const history = sanitizeHistory(parsed.history);
      if (history.length > 0) {
        const summary = history
          .map((t) => `${t.role === 'user' ? 'Visitor' : 'SUBHAM AI'}: ${t.text}`)
          .join('\n')
          .slice(0, 2400);
        const contextPrompt = `Earlier in this same conversation (before switching to voice), we discussed:\n${summary}\nPlease keep this context in mind. Acknowledge briefly only when the visitor asks a question.`;
        if (ready && session) {
          try {
            session.sendRealtimeInput({ text: contextPrompt });
          } catch {
            // Ignore context seed failure
          }
        } else {
          pendingTexts.unshift(contextPrompt);
        }
      }
    }
  };

  clientWs.on('message', clientMessageHandler);

  try {
    const { liveAi, sdk } = await getGeminiClients();
    if (!liveAi || !sdk) {
      safeSend(clientWs, {
        type: 'error',
        code: 'MISSING_API_KEY',
        message:
          sessionLanguage === 'or'
            ? 'ସର୍ଭରରେ GEMINI_API_KEY ସେଟ୍ ହୋଇନାହିଁ। ରିଅଲ୍-ଟାଇମ୍ ଭଏସ୍ ଚାଲୁ କରିବାକୁ ଦୟାକରି Settings > Secrets ରେ ଏହାକୁ ଯୋଡ଼ନ୍ତୁ।'
            : sessionLanguage === 'hi'
              ? 'सर्वर पर GEMINI_API_KEY सेट नहीं है। रियल-टाइम वॉइस चालू करने के लिए कृपया Settings > Secrets में इसे जोड़ें।'
              : 'GEMINI_API_KEY is not configured on the server yet. Please add it in Settings > Secrets to enable real-time voice.',
      });
      cleanup();
      clientWs.close();
      return;
    }

    const { Modality } = sdk;
    session = await liveAi.live.connect({
      model: VERIFIED_MODEL_LIVE,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: VERIFIED_LIVE_VOICE },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: getSubhamSystemInstruction(sessionLanguage),
      },
      callbacks: {
        onopen: () => {
          if (closed || ready) return;
          ready = true;
          safeSend(clientWs, { type: 'ready', model: VERIFIED_MODEL_LIVE });
        },
        onmessage: (message) => {
          if (closed) return;
          const content = message?.serverContent;
          if (!content) return;

          if (content.inputTranscription?.text) {
            safeSend(clientWs, {
              type: 'inputTranscript',
              text: content.inputTranscription.text,
            });
          }

          if (content.outputTranscription?.text) {
            safeSend(clientWs, {
              type: 'outputTranscript',
              text: content.outputTranscription.text,
            });
          }

          for (const part of content.modelTurn?.parts ?? []) {
            if (part?.inlineData?.data) {
              safeSend(clientWs, {
                type: 'audio',
                data: part.inlineData.data,
              });
            }
          }

          if (content.interrupted) {
            safeSend(clientWs, { type: 'interrupted' });
          }

          if (content.turnComplete) {
            safeSend(clientWs, { type: 'turnComplete' });
          }
        },
        onerror: (err) => {
          console.error('[SUBHAM AI live session error]', err?.message || err);
          if (closed) return;
          const classified = classifyGeminiError(err);
          safeSend(clientWs, {
            type: 'error',
            code: classified.code,
            message: classified.message,
          });
        },
        onclose: (event) => {
          if (closed) return;
          safeSend(clientWs, {
            type: 'closed',
            reason: event?.reason || 'upstream_closed',
          });
          cleanup();
          try {
            clientWs.close();
          } catch {
            // Ignore
          }
        },
      },
    });

    if (closed) {
      try {
        session.close();
      } catch {
        // Ignore
      }
      return;
    }

    if (!ready) {
      ready = true;
      safeSend(clientWs, { type: 'ready', model: VERIFIED_MODEL_LIVE });
    }

    while (pendingTexts.length > 0 && !closed && session) {
      const text = pendingTexts.shift();
      try {
        session.sendRealtimeInput({ text });
      } catch {
        break;
      }
    }
  } catch (err) {
    console.error('[SUBHAM AI live connect error]', err?.message || err);
    const classified = classifyGeminiError(err);
    safeSend(clientWs, {
      type: 'error',
      code: classified.code,
      message: classified.message,
    });
    cleanup();
    try {
      clientWs.close();
    } catch {
      // Ignore
    }
  }
});

async function ensureAssistantBundle() {
  const fs = require('fs');
  const assistantJs = path.join(ROOT_DIR, 'public', 'assistant', 'assistant.js');
  const assistantCss = path.join(ROOT_DIR, 'public', 'assistant', 'assistant.css');
  if (fs.existsSync(assistantJs) && fs.existsSync(assistantCss)) {
    return;
  }
  try {
    console.log('[SUBHAM AI] Assistant bundle missing — building with Vite...');
    const { build } = await import('vite');
    await build({ configFile: path.join(ROOT_DIR, 'vite.config.ts') });
    console.log('[SUBHAM AI] Assistant bundle built successfully.');
  } catch (err) {
    console.error('[SUBHAM AI] Failed to auto-build assistant bundle:', err?.message || err);
  }
}

ensureAssistantBundle().finally(() => {
  server.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
});
