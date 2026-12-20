const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const {
  getSubhamSystemInstruction,
  normalizeLanguage,
  getLanguageDirective,
  VERIFIED_MODEL_LIVE,
  VERIFIED_LIVE_VOICE,
} = require('./server/subhamProfile');
const {
  getGeminiClients,
  classifyGeminiError,
  sanitizeHistory,
  getClientIp,
  isSameOriginOrMissing,
  createRateLimiter,
  handleStatus,
  handleSections,
  handleChat,
  handleTts,
} = require('./server/assistantCore');
const { handleContact } = require('./server/contactCore');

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

// ─── STATIC SECURITY BLOCKLIST ─────────────────────────
const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/generate.js',
  '/metadata.json',
  '/vercel.json',
  '/netlify.toml',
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
    normalized.startsWith('/scripts/') ||
    normalized === '/scripts' ||
    normalized.startsWith('/src/') ||
    normalized === '/src' ||
    normalized.startsWith('/.') ||
    (normalized.startsWith('/api/') && normalized.endsWith('.js'))
  ) {
    return res.status(404).end();
  }
  return next();
});

// ─── SHARED API ROUTES (SAME CODE AS VERCEL /api/*) ────
app.all('/api/assistant/status', (req, res) => handleStatus(req, res, { liveWsSupported: true }));
app.all('/api/assistant/sections', (req, res) => handleSections(req, res));
app.all('/api/assistant/chat', (req, res) => handleChat(req, res));
app.all('/api/assistant/tts', (req, res) => handleTts(req, res));
app.all('/api/contact', (req, res) => handleContact(req, res));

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

// ─── WEBSOCKET PROXY FOR GEMINI LIVE API (NODE HOSTING) ─
const wsLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const activeLiveByIp = new Map();
const MAX_CONCURRENT_LIVE_PER_IP = 4;
const MAX_SESSION_MS = 5 * 60_000;
const MAX_WS_PAYLOAD_BYTES = 128 * 1024;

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
          .slice(0, 1600);
        const contextPrompt = `Earlier in this same conversation:\n${summary}\nKeep this context in mind.`;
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
            ? 'ସର୍ଭରରେ GEMINI_API_KEY ସେଟ୍ ହୋଇନାହିଁ।'
            : sessionLanguage === 'hi'
              ? 'सर्वर पर GEMINI_API_KEY सेट नहीं है।'
              : 'GEMINI_API_KEY is not configured on the server yet.',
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

if (require.main === module) {
  ensureAssistantBundle().finally(() => {
    server.listen(PORT, HOST, () => {
      console.log(`Server listening on http://${HOST}:${PORT}`);
    });
  });
}

module.exports = app;
