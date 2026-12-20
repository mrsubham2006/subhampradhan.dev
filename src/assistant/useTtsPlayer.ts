import { useCallback, useEffect, useRef, useState } from 'react';
import { buildApiUrl } from './apiBase';
import { PcmStreamPlayer } from './audioUtils';
import type { AssistantLanguage } from './types';

export interface TtsControls {
  playingMessageId: string | null;
  loadingMessageId: string | null;
  isPlaying: boolean;
  isPaused: boolean;
  audioLevel: number;
  muted: boolean;
  ttsErrors: Record<string, string>;
  toggleMute: () => void;
  speakMessage: (
    messageId: string,
    fullText: string,
    language: AssistantLanguage,
    options?: { preferBrowser?: boolean }
  ) => Promise<void>;
  speakBrowserFallback: (
    messageId: string,
    fullText: string,
    language: AssistantLanguage,
    options?: { queue?: boolean }
  ) => void;
  enqueueSentenceChunk: (
    messageId: string,
    sentence: string,
    language: AssistantLanguage,
    options?: { preferBrowser?: boolean }
  ) => void;
  resetMessageQueue: (messageId: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  clearCache: () => void;
}

const MAX_CACHE_MESSAGES = 24;
const MUTE_STORAGE_KEY = 'subham-ai-tts-muted';
const TTS_CHUNK_TIMEOUT_MS = 14_000;

function readInitialMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function cleanSpeechText(rawText: string): string {
  return String(rawText || '')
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

function splitIntoSpeechChunks(rawText: string, maxLen = 220): string[] {
  const cleaned = cleanSpeechText(rawText);
  if (!cleaned) return [];

  // Split strictly on complete sentence boundaries across English, Hindi (।), and Odia (।)
  const parts = cleaned.match(/[^.!?।\n]+[.!?।]*/g) || [cleaned];
  const chunks: string[] = [];
  let buf = '';

  for (const raw of parts) {
    const seg = raw.trim();
    if (!seg) continue;
    if (!buf) {
      buf = seg;
    } else if (buf.length + seg.length + 1 <= maxLen) {
      buf = `${buf} ${seg}`;
    } else {
      chunks.push(buf);
      buf = seg;
    }
  }
  if (buf) chunks.push(buf);

  // Split oversized sentences on whitespace boundaries so words are never cut in half
  const finalChunks: string[] = [];
  for (const c of chunks) {
    if (c.length <= 280) {
      finalChunks.push(c);
    } else {
      const words = c.split(/\s+/);
      let line = '';
      for (const word of words) {
        if (!line) line = word;
        else if (line.length + word.length + 1 <= 260) line = `${line} ${word}`;
        else {
          finalChunks.push(line);
          line = word;
        }
      }
      if (line) finalChunks.push(line);
    }
  }
  return finalChunks.filter(Boolean);
}

function pickBrowserVoice(language: AssistantLanguage): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const langPrefs =
    language === 'hi'
      ? ['hi-in', 'hi']
      : language === 'or'
        ? ['or-in', 'or', 'hi-in', 'en-in']
        : ['en-in', 'en-gb', 'en-us', 'en'];

  for (const pref of langPrefs) {
    const exact = voices.find(
      (v) => v.lang.toLowerCase().startsWith(pref) && /natural|google|microsoft|rishi|neerja|heera|veena/i.test(v.name)
    );
    if (exact) return exact;
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(pref));
    if (match) return match;
  }
  return voices[0] || null;
}

/**
 * Manages sequential, non-overlapping sentence-level voice playback.
 * - Uses streaming 24kHz Gemini PCM audio when available
 * - Automatically falls back to chunked browser SpeechSynthesis on failure/rate-limit/static host
 * - Supports instant Pause, Resume, Stop, and zero-cost Replay
 * - Never overlaps utterances or cuts words in half
 */
export function useTtsPlayer(): TtsControls {
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [loadingMessageId, setLoadingMessageId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [muted, setMuted] = useState<boolean>(readInitialMuted);
  const [ttsErrors, setTtsErrors] = useState<Record<string, string>>({});

  const playerRef = useRef<PcmStreamPlayer | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const mutedRef = useRef(muted);
  const activeMsgIdRef = useRef<string | null>(null);
  const activeBackendRef = useRef<'pcm' | 'browser' | null>(null);
  const pausedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const queuedByMsgRef = useRef<Map<string, Set<string>>>(new Map());
  const pcmCacheRef = useRef<Map<string, string[]>>(new Map());
  const browserQueueRef = useRef<Array<{ messageId: string; text: string; language: AssistantLanguage }>>([]);
  const browserSpeakingRef = useRef(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startMeter = useCallback(() => {
    stopMeter();
    const tick = () => {
      if (pausedRef.current) {
        setAudioLevel(0);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const level = playerRef.current?.getLevel() ?? 0;
      setAudioLevel((prev) => prev + (level - prev) * 0.4);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopMeter]);

  const startBrowserPulse = useCallback(
    (gen: number) => {
      stopMeter();
      let phase = 0;
      const tick = () => {
        if (gen !== generationRef.current) return;
        if (pausedRef.current) {
          setAudioLevel(0);
        } else {
          phase += 0.16;
          setAudioLevel(0.24 + Math.abs(Math.sin(phase)) * 0.42);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [stopMeter]
  );

  const ensurePlayer = useCallback((): PcmStreamPlayer => {
    if (!playerRef.current) {
      playerRef.current = new PcmStreamPlayer((speaking) => {
        if (activeBackendRef.current === 'browser') return;
        if (speaking) {
          activeBackendRef.current = 'pcm';
          setPlayingMessageId(activeMsgIdRef.current);
          startMeter();
        } else {
          setPlayingMessageId((curr) => (curr === activeMsgIdRef.current ? null : curr));
          setIsPaused(false);
          pausedRef.current = false;
          stopMeter();
        }
      });
    }
    return playerRef.current;
  }, [startMeter, stopMeter]);

  const stop = useCallback(() => {
    generationRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    browserQueueRef.current = [];
    browserSpeakingRef.current = false;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore synthesis errors
    }
    chainRef.current = Promise.resolve();
    playerRef.current?.stopAll();
    stopMeter();
    activeMsgIdRef.current = null;
    activeBackendRef.current = null;
    pausedRef.current = false;
    setIsPaused(false);
    setPlayingMessageId(null);
    setLoadingMessageId(null);
  }, [stopMeter]);

  const pause = useCallback(() => {
    if (pausedRef.current || !activeMsgIdRef.current) return;
    pausedRef.current = true;
    setIsPaused(true);
    if (activeBackendRef.current === 'pcm') {
      void playerRef.current?.pause();
    } else if (activeBackendRef.current === 'browser') {
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.pause();
        }
      } catch {
        // Ignore pause errors
      }
    }
  }, []);

  const resume = useCallback(() => {
    if (!pausedRef.current || !activeMsgIdRef.current) return;
    pausedRef.current = false;
    setIsPaused(false);
    if (activeBackendRef.current === 'pcm') {
      void playerRef.current?.resume();
    } else if (activeBackendRef.current === 'browser') {
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.resume();
        }
      } catch {
        // Ignore resume errors
      }
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      if (next) stop();
      return next;
    });
  }, [stop]);

  const drainBrowserQueue = useCallback(
    (gen: number) => {
      if (gen !== generationRef.current || mutedRef.current) {
        browserSpeakingRef.current = false;
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        browserSpeakingRef.current = false;
        return;
      }
      const next = browserQueueRef.current.shift();
      if (!next) {
        browserSpeakingRef.current = false;
        stopMeter();
        setIsPaused(false);
        pausedRef.current = false;
        setPlayingMessageId((curr) => (curr === activeMsgIdRef.current ? null : curr));
        activeBackendRef.current = null;
        return;
      }

      browserSpeakingRef.current = true;
      activeBackendRef.current = 'browser';
      activeMsgIdRef.current = next.messageId;

      try {
        const utter = new SpeechSynthesisUtterance(next.text);
        utter.lang = next.language === 'hi' ? 'hi-IN' : next.language === 'or' ? 'or-IN' : 'en-IN';
        const voice = pickBrowserVoice(next.language);
        if (voice) utter.voice = voice;
        utter.rate = next.language === 'en' ? 1.02 : 0.96;
        utter.pitch = 1.0;

        utter.onstart = () => {
          if (gen !== generationRef.current) return;
          setPlayingMessageId(next.messageId);
          setLoadingMessageId((curr) => (curr === next.messageId ? null : curr));
          startBrowserPulse(gen);
        };
        utter.onend = () => {
          if (gen !== generationRef.current) return;
          drainBrowserQueue(gen);
        };
        utter.onerror = () => {
          if (gen !== generationRef.current) return;
          drainBrowserQueue(gen);
        };

        window.speechSynthesis.speak(utter);
      } catch {
        browserSpeakingRef.current = false;
        stopMeter();
        setPlayingMessageId(null);
      }
    },
    [startBrowserPulse, stopMeter]
  );

  const enqueueBrowserFallback = useCallback(
    (messageId: string, text: string, language: AssistantLanguage, gen: number) => {
      if (gen !== generationRef.current || mutedRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const chunks = splitIntoSpeechChunks(text, 210);
      if (chunks.length === 0) return;
      for (const chunk of chunks) {
        browserQueueRef.current.push({ messageId, text: chunk, language });
      }
      if (!browserSpeakingRef.current) {
        drainBrowserQueue(gen);
      }
    },
    [drainBrowserQueue]
  );

  const speakBrowserFallback = useCallback(
    (
      messageId: string,
      fullText: string,
      language: AssistantLanguage,
      options?: { queue?: boolean }
    ) => {
      if (!options?.queue && activeMsgIdRef.current === messageId && playingMessageId) {
        stop();
        return;
      }
      if (mutedRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

      if (!options?.queue) {
        stop();
      }
      const gen = generationRef.current;
      activeMsgIdRef.current = messageId;
      enqueueBrowserFallback(messageId, fullText, language, gen);
    },
    [enqueueBrowserFallback, playingMessageId, stop]
  );

  const storeCacheChunks = useCallback((messageId: string, chunks: string[]) => {
    if (chunks.length === 0) return;
    const cache = pcmCacheRef.current;
    const existing = cache.get(messageId) || [];
    cache.set(messageId, [...existing, ...chunks]);
    while (cache.size > MAX_CACHE_MESSAGES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  }, []);

  const streamChunkToPlayer = useCallback(
    async (
      messageId: string,
      text: string,
      language: AssistantLanguage,
      gen: number,
      recordCache: boolean
    ): Promise<boolean> => {
      if (gen !== generationRef.current || mutedRef.current) return false;
      const trimmed = cleanSpeechText(text);
      if (!trimmed) return true;

      const controller = new AbortController();
      abortRef.current = controller;
      const chunkTimer = window.setTimeout(() => {
        if (abortRef.current === controller) {
          controller.abort();
        }
      }, TTS_CHUNK_TIMEOUT_MS);

      setLoadingMessageId(messageId);
      activeMsgIdRef.current = messageId;

      const player = ensurePlayer();
      try {
        await player.unlock();
      } catch {
        // Ignore unlock error; browser fallback still works
      }

      let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
      try {
        const res = await fetch(buildApiUrl('/api/assistant/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, language }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          return false;
        }

        reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const localChunks: string[] = [];
        let gotAudio = false;

        const processFrame = (frame: string): boolean => {
          if (!frame.trim()) return true;
          let eventName = 'message';
          let dataLine = '';
          for (const line of frame.split(/\r?\n/)) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) return true;
          let parsed: { data?: string; error?: string } = {};
          try {
            parsed = JSON.parse(dataLine);
          } catch {
            return true;
          }
          if (eventName === 'chunk' && parsed.data) {
            if (gen !== generationRef.current) return false;
            gotAudio = true;
            activeBackendRef.current = 'pcm';
            setLoadingMessageId((curr) => (curr === messageId ? null : curr));
            player.enqueue(parsed.data);
            if (recordCache) localChunks.push(parsed.data);
          } else if (eventName === 'error') {
            return false;
          }
          return true;
        };

        while (true) {
          if (gen !== generationRef.current) {
            await reader.cancel().catch(() => {});
            return false;
          }
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (!processFrame(frame)) return false;
          }
        }
        // Flush any final trailing frame
        if (buffer.trim()) {
          processFrame(buffer);
        }

        if (recordCache && localChunks.length > 0 && gen === generationRef.current) {
          storeCacheChunks(messageId, localChunks);
        }
        if (gotAudio && gen === generationRef.current) {
          setTtsErrors((prev) => {
            if (!prev[messageId]) return prev;
            const copy = { ...prev };
            delete copy[messageId];
            return copy;
          });
        }
        return gotAudio;
      } catch {
        return false;
      } finally {
        window.clearTimeout(chunkTimer);
        if (reader) {
          try {
            reader.releaseLock();
          } catch {
            // Ignore lock release errors
          }
        }
        if (abortRef.current === controller) abortRef.current = null;
        if (gen === generationRef.current) {
          setLoadingMessageId((curr) => (curr === messageId ? null : curr));
        }
      }
    },
    [ensurePlayer, storeCacheChunks]
  );

  const resetMessageQueue = useCallback(
    (messageId: string) => {
      stop();
      queuedByMsgRef.current.set(messageId, new Set());
      pcmCacheRef.current.delete(messageId);
      setTtsErrors((prev) => {
        if (!prev[messageId]) return prev;
        const copy = { ...prev };
        delete copy[messageId];
        return copy;
      });
    },
    [stop]
  );

  const enqueueSentenceChunk = useCallback(
    (
      messageId: string,
      sentence: string,
      language: AssistantLanguage,
      options?: { preferBrowser?: boolean }
    ) => {
      if (mutedRef.current) return;
      const trimmed = sentence.trim();
      if (!trimmed || trimmed.length < 3) return;
      let seen = queuedByMsgRef.current.get(messageId);
      if (!seen) {
        seen = new Set();
        queuedByMsgRef.current.set(messageId, seen);
      }
      if (seen.has(trimmed)) return;
      seen.add(trimmed);

      const gen = generationRef.current;
      activeMsgIdRef.current = messageId;

      if (options?.preferBrowser) {
        enqueueBrowserFallback(messageId, trimmed, language, gen);
        return;
      }

      chainRef.current = chainRef.current.then(async () => {
        if (gen !== generationRef.current || mutedRef.current) return;
        const ok = await streamChunkToPlayer(messageId, trimmed, language, gen, true);
        // Seamless automatic fallback to browser SpeechSynthesis if server TTS fails/times out
        if (!ok && gen === generationRef.current && !mutedRef.current) {
          enqueueBrowserFallback(messageId, trimmed, language, gen);
        }
      });
    },
    [enqueueBrowserFallback, streamChunkToPlayer]
  );

  const speakMessage = useCallback(
    async (
      messageId: string,
      fullText: string,
      language: AssistantLanguage,
      options?: { preferBrowser?: boolean }
    ) => {
      if (activeMsgIdRef.current === messageId && (playingMessageId || loadingMessageId)) {
        stop();
        return;
      }

      stop();
      const gen = generationRef.current;
      activeMsgIdRef.current = messageId;
      setTtsErrors((prev) => {
        if (!prev[messageId]) return prev;
        const copy = { ...prev };
        delete copy[messageId];
        return copy;
      });

      if (options?.preferBrowser) {
        enqueueBrowserFallback(messageId, fullText, language, gen);
        return;
      }

      const cached = pcmCacheRef.current.get(messageId);
      if (cached && cached.length > 0) {
        const player = ensurePlayer();
        try {
          await player.unlock();
        } catch {
          // Ignore unlock error
        }
        if (gen !== generationRef.current) return;
        activeBackendRef.current = 'pcm';
        for (const chunk of cached) {
          player.enqueue(chunk);
        }
        return;
      }

      const chunks = splitIntoSpeechChunks(fullText);
      if (chunks.length === 0) return;

      chainRef.current = Promise.resolve();
      let failed = false;
      for (let i = 0; i < chunks.length; i += 1) {
        if (gen !== generationRef.current) break;
        const chunk = chunks[i];
        if (!failed) {
          const ok = await streamChunkToPlayer(messageId, chunk, language, gen, true);
          if (!ok && gen === generationRef.current) {
            failed = true;
            enqueueBrowserFallback(messageId, chunk, language, gen);
          }
        } else {
          enqueueBrowserFallback(messageId, chunk, language, gen);
        }
      }
      if (failed && gen === generationRef.current && !('speechSynthesis' in window)) {
        setTtsErrors((prev) => ({
          ...prev,
          [messageId]: 'Voice playback unavailable right now. Showing full text reply.',
        }));
      }
    },
    [enqueueBrowserFallback, ensurePlayer, loadingMessageId, playingMessageId, stop, streamChunkToPlayer]
  );

  const clearCache = useCallback(() => {
    stop();
    pcmCacheRef.current.clear();
    queuedByMsgRef.current.clear();
    setTtsErrors({});
  }, [stop]);

  // Keep speechSynthesis cleanly paused/resumed/stopped across tab visibility changes
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && activeBackendRef.current === 'browser' && !pausedRef.current) {
        pause();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
      if (playerRef.current) {
        void playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [pause, stop]);

  return {
    playingMessageId,
    loadingMessageId,
    isPlaying: playingMessageId !== null,
    isPaused,
    audioLevel,
    muted,
    ttsErrors,
    toggleMute,
    speakMessage,
    speakBrowserFallback,
    enqueueSentenceChunk,
    resetMessageQueue,
    pause,
    resume,
    stop,
    clearCache,
  };
}
