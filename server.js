const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const {
  getSubhamSystemInstruction,
  VERIFIED_MODEL_TEXT,
  VERIFIED_MODEL_LIVE,
  VERIFIED_LIVE_VOICE,
} = require('./server/subhamProfile');
const {
  getWebsiteSnapshot,
  detectRelevantSections,
} = require('./server/websiteExtractor');

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// ─── GEMINI SDK (SERVER-SIDE ONLY) ─────────────────────
let cachedKey = '';
let cachedTextClient = null;
let cachedLiveClient = null;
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
    return { apiKey: '', ai: null, liveAi: null, sdk: null };
  }
  const sdk = await getGenAiSdk();
  const { GoogleGenAI } = sdk;
  if (!cachedTextClient || !cachedLiveClient || cachedKey !== apiKey) {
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
  }
  return { apiKey, ai: cachedTextClient, liveAi: cachedLiveClient, sdk };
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
      message:
        'Gemini API access could not be verified. Please check the server-side GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      httpStatus: 429,
      code: 'RATE_LIMITED',
      message:
        'The AI assistant is temporarily busy due to rate limits. Please wait a moment and try again.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      httpStatus: 502,
      code: 'MODEL_UNAVAILABLE',
      message:
        'The requested Gemini model is temporarily unavailable. Please try again or switch modes.',
    };
  }
  return {
    httpStatus: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Unable to reach the Gemini service right now. Please try again in a moment.',
  };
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

const chatLimiter = createRateLimiter({ windowMs: 60_000, max: 25 });
const wsLimiter = createRateLimiter({ windowMs: 60_000, max: 12 });
const activeLiveByIp = new Map();
const MAX_CONCURRENT_LIVE_PER_IP = 2;
const MAX_SESSION_MS = 5 * 60_000;
const MAX_WS_PAYLOAD_BYTES = 128 * 1024;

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
  for (const item of rawHistory.slice(-12)) {
    if (!item || typeof item !== 'object') continue;
    const role = item.role === 'assistant' || item.role === 'model' ? 'model' : item.role === 'user' ? 'user' : null;
    if (!role) continue;
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 1200) : '';
    if (!text) continue;
    cleaned.push({ role, text });
  }
  return cleaned;
}

function isSameOriginOrMissing(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    if (!hostHeader) return true;
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();
    const reqHostname = hostHeader.split(':')[0];
    return originHost === hostHeader || originHostname === reqHostname;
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
    models: {
      voice: VERIFIED_MODEL_LIVE,
      text: VERIFIED_MODEL_TEXT,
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

app.post('/api/assistant/chat', async (req, res) => {
  const ip = getClientIp(req);
  if (!chatLimiter(ip)) {
    return res.status(429).json({
      error: 'Too many requests. Please wait a minute before sending another message.',
      code: 'RATE_LIMITED',
    });
  }

  const rawMessage = req.body?.message;
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!message) {
    return res.status(400).json({ error: 'Please enter a message.', code: 'EMPTY_MESSAGE' });
  }
  if (message.length > 1500) {
    return res.status(400).json({ error: 'Message is too long (max 1500 characters).', code: 'MESSAGE_TOO_LONG' });
  }

  const history = sanitizeHistory(req.body?.history);

  try {
    const { ai } = await getGeminiClients();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server yet. Please add it in Settings > Secrets to enable SUBHAM AI.',
        code: 'MISSING_API_KEY',
      });
    }

    const inputSteps = [];
    for (const turn of history) {
      if (turn.role === 'user') {
        inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: turn.text }] });
      } else {
        inputSteps.push({ type: 'model_output', content: [{ type: 'text', text: turn.text }] });
      }
    }
    inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: message }] });

    const interaction = await ai.interactions.create({
      model: VERIFIED_MODEL_TEXT,
      input: inputSteps.length === 1 ? message : inputSteps,
      system_instruction: getSubhamSystemInstruction(),
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = (interaction?.output_text || '').trim();
    if (!reply) {
      return res.status(502).json({
        error: 'SUBHAM AI returned an empty response. Please try asking again.',
        code: 'EMPTY_RESPONSE',
      });
    }

    const sections = detectRelevantSections(message, reply);
    return res.json({ reply, model: VERIFIED_MODEL_TEXT, sections });
  } catch (err) {
    console.error('[SUBHAM AI chat error]', err?.message || err);
    const classified = classifyGeminiError(err);
    return res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

// ─── STATIC PORTFOLIO FILES ────────────────────────────
app.use(express.static(path.join(ROOT_DIR, 'public'), { dotfiles: 'ignore' }));
app.use(express.static(ROOT_DIR, { dotfiles: 'ignore', index: 'index.html' }));

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(path.join(ROOT_DIR, 'index.html'));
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
          'GEMINI_API_KEY is not configured on the server yet. Please add it in Settings > Secrets to enable real-time voice.',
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
        systemInstruction: getSubhamSystemInstruction(),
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

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
