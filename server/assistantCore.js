const {
  buildChatSystemInstruction,
  getOffTopicReply,
  normalizeLanguage,
  VERIFIED_MODEL_TEXT,
  VERIFIED_MODEL_LIVE,
  VERIFIED_MODEL_TTS,
  VERIFIED_LIVE_VOICE,
} = require('./subhamProfile');
const {
  getWebsiteSnapshot,
  detectRelevantSections,
  retrieveRelevantContext,
} = require('./websiteExtractor');

// ─── GEMINI SDK (SERVER-SIDE ONLY) ─────────────────────
let cachedKey = '';
let cachedTextClient = null;
let cachedLiveClient = null;
let cachedAudioClient = null;
let cachedSdk = null;

async function getGenAiSdk() {
  if (!cachedSdk) {
    try {
      cachedSdk = require('@google/genai');
    } catch {
      cachedSdk = await import('@google/genai');
    }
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
        'AI service access could not be verified. Please check the server-side GEMINI_API_KEY configuration.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      httpStatus: 429,
      code: 'RATE_LIMITED',
      retryable: true,
      message:
        'The AI assistant is temporarily busy due to quota or rate limits. Please wait a moment and try again.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      httpStatus: 502,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
      message:
        'The requested AI model is temporarily unavailable. Please try again in a moment.',
    };
  }
  if (lower.includes('timeout') || lower.includes('timed out') || err?.name === 'AbortError') {
    return {
      httpStatus: 504,
      code: 'TIMEOUT',
      retryable: true,
      message: 'The response took too long to complete. Please tap Retry to try again.',
    };
  }
  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('network')
  ) {
    return {
      httpStatus: 502,
      code: 'NETWORK_ERROR',
      retryable: true,
      message: 'Temporary network interruption while contacting the AI service. Please retry.',
    };
  }
  return {
    httpStatus: 502,
    code: 'UPSTREAM_ERROR',
    retryable: true,
    message: 'Unable to reach the AI service right now. Please try again in a moment.',
  };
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

// ─── BOUNDED LRU CACHES ────────────────────────────────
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

const answerCache = new LruCache(160, 15 * 60_000);
const ttsCache = new LruCache(80, 20 * 60_000);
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

// ─── RATE LIMITING (IN-MEMORY, BEST EFFORT ON SERVERLESS) ─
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

const chatLimiter = createRateLimiter({ windowMs: 60_000, max: 35 });
const ttsLimiter = createRateLimiter({ windowMs: 60_000, max: 50 });

// Timeout budgets stay safely beneath Vercel's 30s serverless function limit
const CHAT_TIMEOUT_MS = 22_000;
const TTS_TIMEOUT_MS = 16_000;
const SSE_HEARTBEAT_MS = 8_000;

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

// Compact context: last 4 turns, max 450 chars each — cuts latency & token bloat
function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned = [];
  for (const item of rawHistory.slice(-4)) {
    if (!item || typeof item !== 'object') continue;
    const role =
      item.role === 'assistant' || item.role === 'model'
        ? 'model'
        : item.role === 'user'
          ? 'user'
          : null;
    if (!role) continue;
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 450) : '';
    if (!text) continue;
    cleaned.push({ role, text });
  }
  return cleaned;
}

const AISTUDIO_PREVIEW_ORIGIN_RE =
  /^https:\/\/ais-(dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i;

function isSameOriginOrMissing(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();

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

    const hostHeader = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (!hostHeader) return true;
    const reqHostname = hostHeader.split(':')[0];
    if (originHost === hostHeader || originHostname === reqHostname) {
      return true;
    }

    // Allow Vercel preview deployments matching the project's VERCEL_URL
    const vercelUrl = String(process.env.VERCEL_URL || '').trim().toLowerCase();
    if (vercelUrl && (originHost === vercelUrl || originHostname === vercelUrl.split(':')[0])) {
      return true;
    }

    const directHost = String(req.headers?.host || '').toLowerCase().split(':')[0];
    const isLoopbackTarget = directHost === '127.0.0.1' || directHost === 'localhost';
    if (isLoopbackTarget && AISTUDIO_PREVIEW_ORIGIN_RE.test(parsedOrigin.origin)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

function applySecurityAndCors(req, res, allowedMethods = 'GET, POST, OPTIONS') {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const origin = req.headers?.origin;
  if (origin && isSameOriginOrMissing(req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', allowedMethods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  }
}

function sendJson(res, statusCode, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(JSON.parse(req.body));
    } catch {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        resolve({});
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function initSseHeaders(res) {
  res.statusCode = 200;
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

function writeSseComment(res, text = 'ping') {
  if (res.writableEnded || res.destroyed) return;
  res.write(`: ${text}\n\n`);
}

function getMissingKeyMessage(language) {
  if (language === 'or') {
    return 'ସର୍ଭରରେ GEMINI_API_KEY ସେଟ୍ ହୋଇନାହିଁ। ଲାଇଭ୍ ଉତ୍ତର ଚାଲୁ କରିବାକୁ ଦୟାକରି ସର୍ଭର ଏନଭାଇରମେଣ୍ଟ ଭେରିଏବଲ୍‌ରେ ଏହାକୁ ଯୋଡ଼ନ୍ତୁ।';
  }
  if (language === 'hi') {
    return 'सर्वर पर GEMINI_API_KEY सेट नहीं है। लाइव उत्तर चालू करने के लिए कृपया सर्वर एनवायरनमेंट वेरिएबल में इसे जोड़ें।';
  }
  return 'GEMINI_API_KEY is not configured on the server yet. Please add it in your server environment variables to enable SUBHAM AI.';
}

// ─── SHARED ROUTE HANDLERS ─────────────────────────────
function handleStatus(req, res, { liveWsSupported = false } = {}) {
  applySecurityAndCors(req, res, 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const snapshot = getWebsiteSnapshot();
  return sendJson(res, 200, {
    configured,
    voiceReady: configured,
    textReady: configured,
    ttsReady: configured,
    streamingSupported: true,
    liveWsSupported: Boolean(liveWsSupported && configured),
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
}

function handleSections(req, res) {
  applySecurityAndCors(req, res, 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const snapshot = getWebsiteSnapshot();
  return sendJson(res, 200, {
    counts: snapshot.counts,
    sections: snapshot.sections,
  });
}

async function handleChat(req, res) {
  applySecurityAndCors(req, res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
  }
  if (!isSameOriginOrMissing(req)) {
    return sendJson(res, 403, { error: 'Invalid request origin.', code: 'FORBIDDEN_ORIGIN' });
  }

  const startedAt = Date.now();
  const ip = getClientIp(req);
  if (!chatLimiter(ip)) {
    return sendJson(res, 429, {
      error: 'Too many requests. Please wait a minute before sending another message.',
      code: 'RATE_LIMITED',
      retryable: true,
    });
  }

  const body = await readJsonBody(req);
  const rawMessage = body?.message;
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!message) {
    return sendJson(res, 400, { error: 'Please enter a message.', code: 'EMPTY_MESSAGE' });
  }
  if (message.length > 1500) {
    return sendJson(res, 400, {
      error: 'Message is too long (max 1500 characters).',
      code: 'MESSAGE_TOO_LONG',
    });
  }

  const history = sanitizeHistory(body?.history);
  const language = normalizeLanguage(body?.language);
  const voiceMode = body?.voiceMode === true;
  const wantsStream =
    body?.stream === true ||
    String(req.headers?.accept || '').includes('text/event-stream');

  // Retrieve only relevant portfolio context & classify intent
  const { intent, contextText } = retrieveRelevantContext(message, history);

  // Fast-path 1: Off-topic refusal (zero LLM latency & zero API cost)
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
    return sendJson(res, 200, {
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
  const cacheKey = `${voiceMode ? 'v' : 't'}:${language}:${normalizeCacheQuery(message)}`;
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
      return sendJson(res, 200, {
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

  let ai = null;
  try {
    const clients = await getGeminiClients();
    ai = clients.ai;
  } catch (err) {
    console.error('[SUBHAM AI client init error]', err?.message || err);
    return sendJson(res, 502, {
      error: 'Unable to initialize the AI service right now.',
      code: 'INIT_ERROR',
      retryable: true,
    });
  }

  if (!ai) {
    return sendJson(res, 503, {
      error: getMissingKeyMessage(language),
      code: 'MISSING_API_KEY',
      retryable: false,
    });
  }

  const inputSteps = [];
  for (const turn of history) {
    inputSteps.push({
      type: turn.role === 'user' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: turn.text }],
    });
  }
  inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: message }] });

  const systemInstruction = buildChatSystemInstruction({ language, contextText, voiceMode });
  const initialSections = detectRelevantSections(message, '', language);

  // IMPORTANT: Watch `res.on('close')` guarded by `!res.writableEnded`.
  // Never watch `req.on('close')` on POST in Node 18+/22 — it fires immediately
  // after the request body finishes reading and prematurely aborts the stream!
  let clientDisconnected = false;
  let timedOut = false;
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => {
    timedOut = true;
    abortController.abort();
  }, CHAT_TIMEOUT_MS);

  const onResClose = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      abortController.abort();
    }
  };
  res.on('close', onResClose);

  let heartbeatTimer = null;
  const cleanup = () => {
    clearTimeout(timeoutTimer);
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    res.off('close', onResClose);
  };

  const baseConfig = {
    model: VERIFIED_MODEL_TEXT,
    input: inputSteps.length === 1 ? message : inputSteps,
    system_instruction: systemInstruction,
    store: false,
  };
  // Use minimal thinking on gemini-helium; flash-lite defaults to near-off thinking natively
  if (VERIFIED_MODEL_TEXT.includes('helium')) {
    baseConfig.generation_config = { thinking_level: 'minimal' };
  }

  if (wantsStream) {
    initSseHeaders(res);
    writeSseEvent(res, 'meta', {
      sections: initialSections,
      cached: false,
      offTopic: false,
      language,
      model: VERIFIED_MODEL_TEXT,
    });

    heartbeatTimer = setInterval(() => {
      if (!clientDisconnected && !res.writableEnded) {
        writeSseComment(res, 'keepalive');
      }
    }, SSE_HEARTBEAT_MS);
    if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();

    let fullReply = '';
    let sentAnyDelta = false;
    let attempt = 0;
    let finishIncomplete = false;
    let activeStream = null;

    try {
      while (attempt < 2 && !clientDisconnected && !timedOut) {
        attempt += 1;
        try {
          activeStream = await ai.interactions.create(
            { ...baseConfig, stream: true },
            { signal: abortController.signal }
          );

          for await (const event of activeStream) {
            if (clientDisconnected || timedOut || abortController.signal.aborted) {
              break;
            }
            if (
              event?.event_type === 'step.delta' &&
              event?.delta?.type === 'text' &&
              event?.delta?.text
            ) {
              const chunk = event.delta.text;
              fullReply += chunk;
              sentAnyDelta = true;
              writeSseEvent(res, 'delta', { text: chunk });
            } else if (event?.event_type === 'interaction.failed') {
              throw new Error(event?.error?.message || 'Upstream generation failed');
            } else if (event?.event_type === 'interaction.completed') {
              const status = String(event?.interaction?.status || '').toLowerCase();
              if (status === 'incomplete' || status === 'failed' || status === 'cancelled') {
                finishIncomplete = true;
              }
            }
          }
          break;
        } catch (streamErr) {
          if (clientDisconnected || timedOut) break;
          if (attempt < 2 && !sentAnyDelta && isTransientRetryable(streamErr)) {
            await new Promise((r) => setTimeout(r, 250));
            continue;
          }
          throw streamErr;
        } finally {
          if (activeStream && typeof activeStream.return === 'function') {
            try {
              await activeStream.return();
            } catch {
              // Ignore iterator close error
            }
          }
          activeStream = null;
        }
      }

      if (clientDisconnected) return;

      const reply = fullReply.trim();
      if (timedOut) {
        writeSseEvent(res, 'error', {
          error: reply
            ? 'The response timed out before finishing. Partial answer is shown — tap Retry for the complete reply.'
            : 'The response took too long to complete. Please tap Retry to try again.',
          code: 'TIMEOUT',
          retryable: true,
          partial: Boolean(reply),
        });
        return res.end();
      }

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
      if (canCache && !isOffTopicReply && !finishIncomplete) {
        answerCache.set(cacheKey, { reply, sections });
      }

      writeSseEvent(res, 'done', {
        reply,
        model: VERIFIED_MODEL_TEXT,
        sections: isOffTopicReply ? [] : sections,
        language,
        cached: false,
        offTopic: isOffTopicReply,
        incomplete: finishIncomplete,
        latencyMs: Date.now() - startedAt,
      });
      return res.end();
    } catch (err) {
      if (clientDisconnected) return;
      console.error('[SUBHAM AI stream error]', err?.message || err);
      const classified = classifyGeminiError(timedOut ? new Error('timeout') : err);
      writeSseEvent(res, 'error', {
        error: classified.message,
        code: classified.code,
        retryable: classified.retryable,
        partial: fullReply.trim().length > 0,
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
    while (attempt < 2 && !clientDisconnected && !timedOut) {
      attempt += 1;
      try {
        interaction = await ai.interactions.create(baseConfig, {
          signal: abortController.signal,
        });
        break;
      } catch (err) {
        if (attempt < 2 && !timedOut && isTransientRetryable(err)) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        throw err;
      }
    }

    const reply = (interaction?.output_text || '').trim();
    if (!reply) {
      return sendJson(res, 502, {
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

    return sendJson(res, 200, {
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
    const classified = classifyGeminiError(timedOut ? new Error('timeout') : err);
    return sendJson(res, classified.httpStatus, {
      error: classified.message,
      code: classified.code,
      retryable: classified.retryable,
    });
  } finally {
    cleanup();
  }
}

async function handleTts(req, res) {
  applySecurityAndCors(req, res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  if (!isSameOriginOrMissing(req)) {
    return sendJson(res, 403, { error: 'Invalid request origin.', code: 'FORBIDDEN_ORIGIN' });
  }

  const ip = getClientIp(req);
  if (!ttsLimiter(ip)) {
    return sendJson(res, 429, {
      error: 'Voice playback is temporarily busy. Using browser voice fallback.',
      code: 'TTS_RATE_LIMITED',
    });
  }

  const body = await readJsonBody(req);
  const cleanText = stripMarkdownForSpeech(body?.text);
  if (!cleanText) {
    return sendJson(res, 400, { error: 'No text provided for speech.', code: 'EMPTY_TTS_TEXT' });
  }
  if (cleanText.length > 900) {
    return sendJson(res, 400, { error: 'Speech chunk too long.', code: 'TTS_TOO_LONG' });
  }

  const language = normalizeLanguage(body?.language);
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
    return sendJson(res, 502, {
      error: 'Voice generation is unavailable right now.',
      code: 'TTS_INIT_ERROR',
    });
  }

  if (!audioAi) {
    return sendJson(res, 503, {
      error: 'Voice generation requires GEMINI_API_KEY on the server.',
      code: 'MISSING_API_KEY',
    });
  }

  let clientDisconnected = false;
  let timedOut = false;
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => {
    timedOut = true;
    abortController.abort();
  }, TTS_TIMEOUT_MS);

  const onResClose = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      abortController.abort();
    }
  };
  res.on('close', onResClose);

  initSseHeaders(res);
  writeSseEvent(res, 'meta', { cached: false, voice, sampleRate: 24000 });

  const collected = [];
  let totalBase64Bytes = 0;
  let ttsStream = null;

  try {
    ttsStream = await audioAi.interactions.create(
      {
        model: VERIFIED_MODEL_TTS,
        input: cleanText,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice }],
        },
        stream: true,
        store: false,
      },
      { signal: abortController.signal }
    );

    for await (const event of ttsStream) {
      if (clientDisconnected || timedOut || abortController.signal.aborted) break;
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

    if (clientDisconnected) return;

    if (timedOut && collected.length === 0) {
      writeSseEvent(res, 'error', {
        error: 'Voice playback timed out. Switching to browser voice.',
        code: 'TTS_TIMEOUT',
      });
      return res.end();
    }

    if (collected.length > 0 && totalBase64Bytes <= 600_000) {
      ttsCache.set(cacheKey, collected);
    }

    writeSseEvent(res, 'done', { cached: false, chunks: collected.length });
    return res.end();
  } catch (err) {
    if (clientDisconnected) return;
    console.error('[SUBHAM AI TTS error]', err?.message || err);
    const classified = classifyGeminiError(timedOut ? new Error('timeout') : err);
    writeSseEvent(res, 'error', {
      error: 'Voice playback unavailable right now.',
      code: classified.code,
    });
    return res.end();
  } finally {
    if (ttsStream && typeof ttsStream.return === 'function') {
      try {
        await ttsStream.return();
      } catch {
        // Ignore close error
      }
    }
    clearTimeout(timeoutTimer);
    res.off('close', onResClose);
  }
}

module.exports = {
  getGeminiClients,
  classifyGeminiError,
  sanitizeHistory,
  getClientIp,
  isSameOriginOrMissing,
  createRateLimiter,
  applySecurityAndCors,
  sendJson,
  readJsonBody,
  handleStatus,
  handleSections,
  handleChat,
  handleTts,
};
