import { useCallback, useEffect, useRef, useState } from 'react';
import { buildApiUrl } from './apiBase';
import { PcmStreamPlayer } from './audioUtils';
import type { AssistantLanguage } from './types';

export interface TtsControls {
  playingMessageId: string | null;
  loadingMessageId: string | null;
  isPlaying: boolean;
  audioLevel: number;
  muted: boolean;
  ttsErrors: Record<string, string>;
  toggleMute: () => void;
  speakMessage: (messageId: string, fullText: string, language: AssistantLanguage) => Promise<void>;
  speakBrowserFallback: (messageId: string, fullText: string, language: AssistantLanguage) => void;
  enqueueSentenceChunk: (messageId: string, sentence: string, language: AssistantLanguage) => void;
  resetMessageQueue: (messageId: string) => void;
  stop: () => void;
  clearCache: () => void;
}

const MAX_CACHE_MESSAGES = 24;
const MUTE_STORAGE_KEY = 'subham-ai-tts-muted';

function readInitialMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function splitIntoSpeechChunks(rawText: string, maxLen = 240): string[] {
  const cleaned = rawText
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

  if (!cleaned) return [];

  // Split along sentence boundaries across English, Hindi (।), and Odia (।)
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

  // Hard cap any oversized segment safely under server limit (900 chars)
  const finalChunks: string[] = [];
  for (const c of chunks) {
    if (c.length <= 750) {
      finalChunks.push(c);
    } else {
      for (let i = 0; i < c.length; i += 700) {
        finalChunks.push(c.slice(i, i + 700).trim());
      }
    }
  }
  return finalChunks.filter(Boolean);
}

/**
 * Manages sequential, non-overlapping chunked PCM TTS playback.
 * - Plays audio chunks gaplessly through PcmStreamPlayer
 * - Starts speaking the first sentence while later text/audio still streams
 * - Caches synthesized PCM per messageId so Replay is instant with zero extra API calls
 * - Cancels outdated fetches and playback immediately on new question / Stop
 */
export function useTtsPlayer(): TtsControls {
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [loadingMessageId, setLoadingMessageId] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [muted, setMuted] = useState<boolean>(readInitialMuted);
  const [ttsErrors, setTtsErrors] = useState<Record<string, string>>({});

  const playerRef = useRef<PcmStreamPlayer | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const mutedRef = useRef(muted);
  const activeMsgIdRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const queuedByMsgRef = useRef<Map<string, Set<string>>>(new Map());
  const pcmCacheRef = useRef<Map<string, string[]>>(new Map());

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
      const level = playerRef.current?.getLevel() ?? 0;
      setAudioLevel((prev) => prev + (level - prev) * 0.4);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopMeter]);

  const ensurePlayer = useCallback((): PcmStreamPlayer => {
    if (!playerRef.current) {
      playerRef.current = new PcmStreamPlayer((speaking) => {
        if (speaking) {
          setPlayingMessageId(activeMsgIdRef.current);
          startMeter();
        } else {
          setPlayingMessageId((curr) => (curr === activeMsgIdRef.current ? null : curr));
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
    setPlayingMessageId(null);
    setLoadingMessageId(null);
  }, [stopMeter]);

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
      const trimmed = text.trim();
      if (!trimmed) return true;

      const controller = new AbortController();
      abortRef.current = controller;
      setLoadingMessageId(messageId);
      activeMsgIdRef.current = messageId;

      const player = ensurePlayer();
      try {
        await player.unlock();
      } catch {
        // May fail without gesture; fallback cleanly
      }

      try {
        const res = await fetch(buildApiUrl('/api/assistant/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, language }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errData = await res.json().catch(() => ({}));
          if (gen === generationRef.current) {
            setTtsErrors((prev) => ({
              ...prev,
              [messageId]: errData?.error || 'Voice playback unavailable right now.',
            }));
          }
          return false;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const localChunks: string[] = [];
        let gotAudio = false;

        while (true) {
          if (gen !== generationRef.current) {
            await reader.cancel().catch(() => {});
            return false;
          }
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            if (!frame.trim()) continue;
            let eventName = 'message';
            let dataLine = '';
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) continue;
            let parsed: { data?: string; error?: string } = {};
            try {
              parsed = JSON.parse(dataLine);
            } catch {
              continue;
            }
            if (eventName === 'chunk' && parsed.data) {
              if (gen !== generationRef.current) return false;
              gotAudio = true;
              setLoadingMessageId((curr) => (curr === messageId ? null : curr));
              player.enqueue(parsed.data);
              if (recordCache) localChunks.push(parsed.data);
            } else if (eventName === 'error') {
              if (gen === generationRef.current) {
                setTtsErrors((prev) => ({
                  ...prev,
                  [messageId]: parsed.error || 'Voice playback unavailable right now.',
                }));
              }
              return false;
            }
          }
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
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return false;
        if (gen === generationRef.current) {
          setTtsErrors((prev) => ({
            ...prev,
            [messageId]: 'Voice playback unavailable right now.',
          }));
        }
        return false;
      } finally {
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
    (messageId: string, sentence: string, language: AssistantLanguage) => {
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
      chainRef.current = chainRef.current.then(async () => {
        if (gen !== generationRef.current || mutedRef.current) return;
        await streamChunkToPlayer(messageId, trimmed, language, gen, true);
      });
    },
    [streamChunkToPlayer]
  );

  const speakMessage = useCallback(
    async (messageId: string, fullText: string, language: AssistantLanguage) => {
      // If clicking stop/toggle on the currently playing message, stop cleanly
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

      // Instant replay from memory cache without regenerating audio!
      const cached = pcmCacheRef.current.get(messageId);
      if (cached && cached.length > 0) {
        const player = ensurePlayer();
        try {
          await player.unlock();
        } catch {
          // Ignore unlock error
        }
        if (gen !== generationRef.current) return;
        for (const chunk of cached) {
          player.enqueue(chunk);
        }
        return;
      }

      const chunks = splitIntoSpeechChunks(fullText);
      if (chunks.length === 0) return;

      chainRef.current = Promise.resolve();
      for (const chunk of chunks) {
        if (gen !== generationRef.current) break;
        const ok = await streamChunkToPlayer(messageId, chunk, language, gen, true);
        if (!ok) break;
      }
    },
    [ensurePlayer, loadingMessageId, playingMessageId, stop, streamChunkToPlayer]
  );

  const clearCache = useCallback(() => {
    stop();
    pcmCacheRef.current.clear();
    queuedByMsgRef.current.clear();
    setTtsErrors({});
  }, [stop]);

  useEffect(() => {
    return () => {
      stop();
      if (playerRef.current) {
        void playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [stop]);

  const speakBrowserFallback = useCallback(
    (messageId: string, fullText: string, language: AssistantLanguage) => {
      if (activeMsgIdRef.current === messageId && playingMessageId) {
        stop();
        return;
      }
      if (mutedRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const cleaned = fullText
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[*_`#]+/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) return;

      stop();
      const gen = generationRef.current;
      activeMsgIdRef.current = messageId;

      try {
        const utter = new SpeechSynthesisUtterance(cleaned);
        utter.lang = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN';
        utter.rate = 1.0;
        utter.pitch = 1.0;

        let phase = 0;
        const startPulse = () => {
          stopMeter();
          const tick = () => {
            if (gen !== generationRef.current) return;
            phase += 0.18;
            setAudioLevel(0.28 + Math.abs(Math.sin(phase)) * 0.45);
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        };

        utter.onstart = () => {
          if (gen !== generationRef.current) return;
          setPlayingMessageId(messageId);
          startPulse();
        };
        utter.onend = () => {
          if (gen !== generationRef.current) return;
          stopMeter();
          setPlayingMessageId((curr) => (curr === messageId ? null : curr));
        };
        utter.onerror = () => {
          if (gen !== generationRef.current) return;
          stopMeter();
          setPlayingMessageId((curr) => (curr === messageId ? null : curr));
        };

        window.speechSynthesis.speak(utter);
      } catch {
        stopMeter();
        setPlayingMessageId(null);
      }
    },
    [playingMessageId, stop, stopMeter]
  );

  return {
    playingMessageId,
    loadingMessageId,
    isPlaying: playingMessageId !== null,
    audioLevel,
    muted,
    ttsErrors,
    toggleMute,
    speakMessage,
    speakBrowserFallback,
    enqueueSentenceChunk,
    resetMessageQueue,
    stop,
    clearCache,
  };
}
