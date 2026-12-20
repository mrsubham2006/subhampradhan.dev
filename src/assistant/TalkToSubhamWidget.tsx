import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Compass,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AiOrb } from './AiOrb';
import { buildApiUrl } from './apiBase';
import {
  detectClientSections,
  getFollowUpSuggestions,
  getNavChips,
  getSuggestedQuestions,
} from './knowledge';
import { answerFromPortfolio } from './staticResponder';
import { useGeminiLive } from './useGeminiLive';
import { useTtsPlayer } from './useTtsPlayer';
import type {
  AssistantLanguage,
  AssistantMode,
  AssistantStatusResponse,
  ChatMessage,
  SectionLink,
} from './types';

const LANG_STORAGE_KEY = 'subham-ai-lang';
const AVATAR_SRC = '/subham.jpeg';

interface SpeechRecognitionResultEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function readInitialLanguage(): AssistantLanguage {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'or' || saved === 'auto') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getSpeechLang(language: AssistantLanguage): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'or') return 'or-IN';
  return 'en-IN';
}

/**
 * Extracts completed sentence chunks from a streaming reply so TTS can start
 * speaking early while the rest of the text keeps streaming.
 */
function extractReadySentences(
  fullText: string,
  spokenCursor: number
): { sentences: string[]; nextCursor: number } {
  const remainder = fullText.slice(spokenCursor);
  const sentences: string[] = [];
  let cursor = spokenCursor;

  // Match sentence endings across English (.!?) and Devanagari/Odia (।)
  const boundaryRe = /[^.!?।\n]+[.!?।](?=\s|$)/g;
  let match: RegExpExecArray | null;
  while ((match = boundaryRe.exec(remainder)) !== null) {
    const candidate = match[0].trim();
    if (candidate.length >= 16) {
      sentences.push(candidate);
      cursor = spokenCursor + match.index + match[0].length;
    }
  }
  return { sentences, nextCursor: cursor };
}

export const TalkToSubhamWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AssistantMode>('text');
  const [language, setLanguage] = useState<AssistantLanguage>(readInitialLanguage);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<AssistantStatusResponse | null>(null);
  const [staticHostMode, setStaticHostMode] = useState<boolean>(false);
  const [dictating, setDictating] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launchBtnRef = useRef<HTMLButtonElement | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const inFlightPromptRef = useRef<string>('');
  const activeStreamIdRef = useRef<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const dictatingRef = useRef<boolean>(false);
  const silenceTimerRef = useRef<number | null>(null);
  const maxListenTimerRef = useRef<number | null>(null);
  const finalTranscriptRef = useRef<string>('');
  const messagesRef = useRef<ChatMessage[]>(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const tts = useTtsPlayer();

  const upsertTranscript = useCallback(
    (role: 'user' | 'assistant', chunk: string, isNewTurn: boolean) => {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (!isNewTurn && last && last.role === role && last.streaming) {
          const needsSpace =
            last.text.length > 0 &&
            !/\s$/.test(last.text) &&
            !/^[\s.,!?;:)'"]/.test(chunk);
          return [
            ...prev.slice(0, -1),
            { ...last, text: `${last.text}${needsSpace ? ' ' : ''}${chunk}` },
          ];
        }
        const cleaned = prev.map((m) => (m.streaming ? { ...m, streaming: false } : m));
        return [
          ...cleaned,
          {
            id: createId(),
            role,
            text: chunk.trimStart(),
            timestamp: Date.now(),
            source: 'voice',
            streaming: true,
          },
        ];
      });
    },
    []
  );

  const finalizeStreaming = useCallback(() => {
    setMessages((prev) =>
      prev.map((m) => {
        if (!m.streaming) return m;
        const sections =
          m.role === 'assistant' && !m.sections?.length
            ? detectClientSections(m.text, language)
            : m.sections;
        return { ...m, streaming: false, sections };
      })
    );
  }, [language]);

  const live = useGeminiLive({
    messages,
    language,
    onUpsertTranscript: upsertTranscript,
    onFinalizeStreaming: finalizeStreaming,
  });

  const handleLanguageChange = useCallback(
    (nextLang: AssistantLanguage) => {
      setLanguage(nextLang);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      } catch {
        // Ignore storage errors
      }
      live.notifyLanguageChange(nextLang);
    },
    [live]
  );

  const clearDictationTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (maxListenTimerRef.current !== null) {
      window.clearTimeout(maxListenTimerRef.current);
      maxListenTimerRef.current = null;
    }
  }, []);

  const stopDictation = useCallback(() => {
    clearDictationTimers();
    dictatingRef.current = false;
    finalTranscriptRef.current = '';
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore
      }
    }
    setDictating(false);
    setInterimTranscript('');
  }, [clearDictationTimers]);

  const cancelActiveChatRequest = useCallback(() => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
    }
    const prevId = activeStreamIdRef.current;
    activeStreamIdRef.current = null;
    inFlightPromptRef.current = '';
    setStreamingMsgId(null);
    setTextLoading(false);
    if (prevId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === prevId && m.streaming ? { ...m, streaming: false } : m))
      );
    }
  }, []);

  const stopGeneration = useCallback(() => {
    cancelActiveChatRequest();
    tts.stop();
  }, [cancelActiveChatRequest, tts]);

  // Check server configuration status when opening modal
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch(buildApiUrl('/api/assistant/status'), {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        return (await res.json()) as AssistantStatusResponse;
      })
      .then((data: AssistantStatusResponse | null) => {
        if (!active) return;
        if (data && typeof data.configured === 'boolean') {
          setServiceStatus(data);
          setStaticHostMode(false);
        } else {
          setServiceStatus(null);
          setStaticHostMode(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setServiceStatus(null);
        setStaticHostMode(true);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Auto-scroll conversation transcript
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, textLoading, live.isAiSpeaking]);

  const handleClose = useCallback(() => {
    stopDictation();
    cancelActiveChatRequest();
    tts.stop();
    live.stopSession();
    setIsOpen(false);
    window.setTimeout(() => launchBtnRef.current?.focus(), 0);
  }, [cancelActiveChatRequest, live, stopDictation, tts]);

  // Safety cleanup on unmount (no dangling timers, speech recognition, or requests)
  useEffect(() => {
    return () => {
      clearDictationTimers();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      if (chatAbortRef.current) {
        chatAbortRef.current.abort();
        chatAbortRef.current = null;
      }
    };
  }, [clearDictationTimers]);

  // Keyboard Escape handler & body scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleClose, isOpen]);

  // On Vercel serverless, liveWsSupported is false — voice mode smoothly uses
  // browser SpeechRecognition -> Gemini SSE streaming -> sentence-level TTS/browser voice.
  const usesGeminiLiveWs = Boolean(
    !staticHostMode && serviceStatus?.liveWsSupported === true
  );

  const handleModeSwitch = useCallback(
    (nextMode: AssistantMode) => {
      if (nextMode === mode) return;
      stopDictation();
      tts.stop();
      if (nextMode === 'text' && live.connectionState !== 'disconnected') {
        live.stopSession();
      }
      if (nextMode === 'voice' && usesGeminiLiveWs) {
        cancelActiveChatRequest();
      }
      setMode(nextMode);
      setTextError(null);
      setLastFailedPrompt(null);
      if (nextMode === 'text') {
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    },
    [cancelActiveChatRequest, live, mode, stopDictation, tts, usesGeminiLiveWs]
  );

  const sendTextMessage = useCallback(
    async (rawText: string, options?: { isRetry?: boolean }) => {
      const prompt = rawText.trim();
      if (!prompt) return;

      // Prevent duplicate accidental submissions of the exact same prompt while in flight
      if (!options?.isRetry && inFlightPromptRef.current === prompt.toLowerCase() && textLoading) {
        return;
      }

      // Cancel any previous ongoing request & outdated audio before starting the new turn
      stopDictation();
      cancelActiveChatRequest();
      tts.stop();

      setTextError(null);
      setLastFailedPrompt(null);
      setDraft('');

      // On static hosts (like Netlify without server.js), respond immediately from verified portfolio data + browser speech
      if (staticHostMode) {
        const local = answerFromPortfolio(prompt, language);
        const userMsg: ChatMessage = {
          id: createId(),
          role: 'user',
          text: prompt,
          timestamp: Date.now(),
          source: mode,
        };
        const assistantMsgId = createId();
        const assistantMsg: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          text: local.reply,
          timestamp: Date.now(),
          source: mode,
          sections: local.sections,
          offTopic: local.offTopic,
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        if (!tts.muted) {
          tts.speakBrowserFallback(assistantMsgId, local.reply, language);
        }
        return;
      }

      // Compact recent context (last 4 turns, max 450 chars each) keeps latency low
      const historyPayload = messagesRef.current
        .filter((m) => !m.error && !m.partial && m.text.trim().length > 0)
        .slice(-4)
        .map((m) => ({ role: m.role, text: m.text.slice(0, 450) }));

      const assistantMsgId = createId();
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text: prompt,
        timestamp: Date.now(),
        source: mode,
      };
      const placeholderAssistant: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        timestamp: Date.now(),
        source: mode,
        streaming: true,
      };

      setMessages((prev) =>
        options?.isRetry
          ? [...prev.filter((m) => !m.error), placeholderAssistant]
          : [...prev, userMsg, placeholderAssistant]
      );

      const controller = new AbortController();
      chatAbortRef.current = controller;
      inFlightPromptRef.current = prompt.toLowerCase();
      activeStreamIdRef.current = assistantMsgId;
      setStreamingMsgId(assistantMsgId);
      setTextLoading(true);
      tts.resetMessageQueue(assistantMsgId);

      let accumulatedText = '';
      let spokenCursor = 0;
      let latestSections: SectionLink[] = [];
      let receivedMeta = false;
      let receivedDone = false;
      let streamFailed = false;
      let timedOutByClient = false;

      // Safety client timeout (26s — safely above server's 22s timeout) so the UI never freezes
      const clientTimeout = window.setTimeout(() => {
        if (chatAbortRef.current === controller) {
          timedOutByClient = true;
          controller.abort();
        }
      }, 26_000);

      try {
        const res = await fetch(buildApiUrl('/api/assistant/chat'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify({
            message: prompt,
            history: historyPayload,
            language,
            stream: true,
            voiceMode: mode === 'voice',
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg =
            errData?.error ||
            (language === 'or'
              ? 'ବର୍ତ୍ତମାନ SUBHAM AI ରୁ ଉତ୍ତର ମିଳିପାରିଲା ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
              : language === 'hi'
                ? 'अभी SUBHAM AI से जवाब नहीं मिल सका। कृपया दोबारा प्रयास करें।'
                : 'Could not get a response from SUBHAM AI right now. Please try again.');
          streamFailed = true;
          setTextError(errMsg);
          setLastFailedPrompt(prompt);
          setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
          return;
        }

        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          const shouldSpeak = !tts.muted;

          const handleSseFrame = (frame: string) => {
            if (!frame.trim() || frame.trim().startsWith(':')) return;
            let eventName = 'message';
            let dataLine = '';
            for (const line of frame.split(/\r?\n/)) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) return;

            let parsed: {
              text?: string;
              reply?: string;
              sections?: SectionLink[];
              cached?: boolean;
              offTopic?: boolean;
              incomplete?: boolean;
              latencyMs?: number;
              error?: string;
              partial?: boolean;
            } = {};
            try {
              parsed = JSON.parse(dataLine);
            } catch {
              return;
            }

            if (eventName === 'meta') {
              receivedMeta = true;
              if (Array.isArray(parsed.sections)) {
                latestSections = parsed.sections;
              }
            } else if (eventName === 'delta' && parsed.text) {
              accumulatedText += parsed.text;
              const snapshot = accumulatedText;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, text: snapshot, streaming: true }
                    : m
                )
              );

              // Speak each completed sentence immediately while text keeps streaming
              if (shouldSpeak && !parsed.offTopic) {
                const { sentences, nextCursor } = extractReadySentences(
                  snapshot,
                  spokenCursor
                );
                if (sentences.length > 0) {
                  spokenCursor = nextCursor;
                  for (const sentence of sentences) {
                    tts.enqueueSentenceChunk(assistantMsgId, sentence, language, {
                      preferBrowser: serviceStatus?.ttsReady === false,
                    });
                  }
                }
              }
            } else if (eventName === 'done') {
              receivedDone = true;
              const finalText = (parsed.reply || accumulatedText).trim();
              const finalSections = Array.isArray(parsed.sections)
                ? parsed.sections
                : latestSections.length > 0
                  ? latestSections
                  : parsed.offTopic
                    ? []
                    : detectClientSections(`${prompt} ${finalText}`, language);

              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: finalText,
                        streaming: false,
                        partial: Boolean(parsed.incomplete),
                        sections: finalSections,
                        cached: Boolean(parsed.cached),
                        offTopic: Boolean(parsed.offTopic),
                        latencyMs: parsed.latencyMs,
                      }
                    : m
                )
              );

              if (shouldSpeak && !parsed.offTopic) {
                const trailing = finalText.slice(spokenCursor).trim();
                if (trailing.length >= 3) {
                  tts.enqueueSentenceChunk(assistantMsgId, trailing, language, {
                    preferBrowser: serviceStatus?.ttsReady === false,
                  });
                }
              }
            } else if (eventName === 'error') {
              streamFailed = true;
              setTextError(
                parsed.error || 'Could not complete the response. Please try again.'
              );
              setLastFailedPrompt(prompt);
              if (!accumulatedText.trim()) {
                setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
              } else {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, streaming: false, partial: true }
                      : m
                  )
                );
              }
            }
          };

          try {
            while (true) {
              if (activeStreamIdRef.current !== assistantMsgId) {
                await reader.cancel().catch(() => {});
                return;
              }
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const frames = buffer.split(/\r?\n\r?\n/);
              buffer = frames.pop() || '';
              for (const frame of frames) {
                handleSseFrame(frame);
              }
            }
            // Flush any trailing SSE frame left without a double newline
            if (buffer.trim()) {
              handleSseFrame(buffer);
            }
          } finally {
            try {
              reader.releaseLock();
            } catch {
              // Ignore lock release errors
            }
          }

          // Detect clean completion vs unexpected mid-stream cutoff
          if (!streamFailed && !receivedDone && activeStreamIdRef.current === assistantMsgId) {
            if (!accumulatedText.trim() && !receivedMeta) {
              setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
              setTextError('SUBHAM AI returned an empty response. Please try again.');
              setLastFailedPrompt(prompt);
            } else {
              const trimmedText = accumulatedText.trim();
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: trimmedText,
                        streaming: false,
                        partial: true,
                        sections:
                          m.sections?.length
                            ? m.sections
                            : detectClientSections(`${prompt} ${trimmedText}`, language),
                      }
                    : m
                )
              );
              setTextError('The connection ended before the reply finished. Tap Retry for a complete answer.');
              setLastFailedPrompt(prompt);
              if (shouldSpeak && trimmedText.length > spokenCursor) {
                const trailing = trimmedText.slice(spokenCursor).trim();
                if (trailing.length >= 3) {
                  tts.enqueueSentenceChunk(assistantMsgId, trailing, language, {
                    preferBrowser: serviceStatus?.ttsReady === false,
                  });
                }
              }
            }
          }
        } else {
          // Non-SSE JSON fallback
          const data = await res.json().catch(() => ({}));
          const replyText = typeof data?.reply === 'string' ? data.reply.trim() : '';
          if (!replyText) {
            setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
            setTextError('SUBHAM AI returned an empty reply. Please try again.');
            setLastFailedPrompt(prompt);
            return;
          }
          const sections: SectionLink[] = Array.isArray(data?.sections)
            ? data.sections
            : detectClientSections(`${prompt} ${replyText}`, language);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: replyText,
                    streaming: false,
                    sections,
                    cached: Boolean(data?.cached),
                    offTopic: Boolean(data?.offTopic),
                    latencyMs: data?.latencyMs,
                  }
                : m
            )
          );
          if (!tts.muted && serviceStatus?.ttsReady !== false) {
            void tts.speakMessage(assistantMsgId, replyText, language);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          if (activeStreamIdRef.current === assistantMsgId) {
            if (timedOutByClient) {
              setTextError(
                language === 'or'
                  ? 'ଉତ୍ତର ମିଳିବାକୁ ଅଧିକ ସମୟ ଲାଗିଲା। ଦୟାକରି Retry କରନ୍ତୁ।'
                  : language === 'hi'
                    ? 'जवाब आने में बहुत समय लगा। कृपया Retry करें।'
                    : 'The response took too long and timed out. Please tap Retry to try again.'
              );
              setLastFailedPrompt(prompt);
            }
            if (!accumulatedText.trim()) {
              setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
            } else {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, streaming: false, partial: timedOutByClient }
                    : m
                )
              );
            }
          }
          return;
        }
        setTextError(
          language === 'or'
            ? 'SUBHAM AI ସହ ଯୋଗାଯୋଗ ବେଳେ ନେଟୱାର୍କ ସମସ୍ୟା ଆସିଲା। ଦୟାକରି କନେକ୍ସନ୍ ଯାଞ୍ଚ କରନ୍ତୁ।'
            : language === 'hi'
              ? 'SUBHAM AI से संपर्क करते समय नेटवर्क समस्या आई। कृपया कनेक्शन जांचें।'
              : 'Network issue while contacting SUBHAM AI. Please check your connection and retry.'
        );
        setLastFailedPrompt(prompt);
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
      } finally {
        window.clearTimeout(clientTimeout);
        if (chatAbortRef.current === controller) {
          chatAbortRef.current = null;
        }
        if (activeStreamIdRef.current === assistantMsgId) {
          activeStreamIdRef.current = null;
          inFlightPromptRef.current = '';
          setStreamingMsgId(null);
          setTextLoading(false);
        }
      }
    },
    [
      cancelActiveChatRequest,
      language,
      mode,
      serviceStatus?.ttsReady,
      staticHostMode,
      stopDictation,
      textLoading,
      tts,
    ]
  );

  const handleToggleDictation = useCallback(() => {
    if (dictatingRef.current || dictating) {
      const spoken = finalTranscriptRef.current.trim();
      stopDictation();
      if (spoken) {
        void sendTextMessage(spoken);
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      if (usesGeminiLiveWs) {
        handleModeSwitch('voice');
      } else {
        setTextError(
          language === 'or'
            ? 'ଏହି ବ୍ରାଉଜର୍‌ରେ ଭଏସ୍ ଇନପୁଟ୍ ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ଟାଇପ୍ କରି ପଚାରନ୍ତୁ।'
            : language === 'hi'
              ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया टाइप करके पूछें।'
              : 'Voice input is not supported in this browser. Please type your question below (Chrome & Edge support voice input).'
        );
      }
      return;
    }

    // Cancel active TTS & previous request before listening to avoid mic echo
    setTextError(null);
    cancelActiveChatRequest();
    tts.stop();
    stopDictation();

    try {
      const rec = new SpeechRec();
      rec.lang = getSpeechLang(language);
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      recognitionRef.current = rec;
      dictatingRef.current = true;
      finalTranscriptRef.current = '';
      setDictating(true);
      setInterimTranscript('');

      // Silence / max listen guard so microphone never gets stuck open
      maxListenTimerRef.current = window.setTimeout(() => {
        const spoken = finalTranscriptRef.current.trim();
        stopDictation();
        if (spoken) {
          void sendTextMessage(spoken);
        }
      }, 22_000);

      rec.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res?.[0]?.transcript || '';
          if (res?.isFinal) finalText += `${text} `;
          else interimText += text;
        }
        if (finalText.trim()) {
          finalTranscriptRef.current = finalText.trim();
        }
        setInterimTranscript((finalText + interimText).trim());

        // Reset silence timer whenever user keeps speaking
        if (silenceTimerRef.current !== null) {
          window.clearTimeout(silenceTimerRef.current);
        }
        silenceTimerRef.current = window.setTimeout(() => {
          const readyText = finalTranscriptRef.current.trim();
          stopDictation();
          if (readyText) {
            void sendTextMessage(readyText);
          }
        }, 1600);
      };

      rec.onerror = (event) => {
        const code = event?.error || '';
        stopDictation();
        if (code === 'aborted') return;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setTextError(
            language === 'or'
              ? 'ମାଇକ୍ରୋଫୋନ୍ ଅନୁମତି ମିଳିଲା ନାହିଁ। ଦୟାକରି ବ୍ରାଉଜର୍ ସେଟିଂ ଯାଞ୍ଚ କରନ୍ତୁ ବା ଟାଇପ୍ କରି ପଚାରନ୍ତୁ।'
              : language === 'hi'
                ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र सेटिंग जांचें या टाइप करके पूछें।'
                : 'Microphone permission was denied. Allow microphone access in your browser settings or type your question.'
          );
        } else if (code === 'audio-capture') {
          setTextError(
            language === 'or'
              ? 'କୌଣସି ମାଇକ୍ରୋଫୋନ୍ ମିଳିଲା ନାହିଁ। ଦୟାକରି ଟାଇପ୍ କରି ପଚାରନ୍ତୁ।'
              : language === 'hi'
                ? 'कोई माइक्रोफ़ोन नहीं मिला। कृपया टाइप करके पूछें।'
                : 'No microphone was detected on this device. Please type your question below.'
          );
        } else if (code === 'no-speech') {
          setTextError(
            language === 'or'
              ? 'କୌଣସି ସ୍ୱର ଶୁଣାଗଲା ନାହିଁ। ପୁଣି ମାଇକ୍ ଟ୍ୟାପ୍ କରି କହନ୍ତୁ।'
              : language === 'hi'
                ? 'कोई आवाज़ नहीं सुनाई दी। कृपया दोबारा माइक दबाकर बोलें।'
                : "Didn't catch any speech. Tap the mic to try again or type your question."
          );
        } else if (code === 'network') {
          setTextError('Speech recognition hit a network issue. Please retry or type your question.');
        }
      };

      rec.onend = () => {
        const spoken = finalTranscriptRef.current.trim();
        const wasActive = dictatingRef.current;
        stopDictation();
        if (wasActive && spoken) {
          void sendTextMessage(spoken);
        }
      };

      rec.start();
    } catch {
      stopDictation();
      setTextError('Could not start voice input right now. Please type your question below.');
    }
  }, [cancelActiveChatRequest, dictating, handleModeSwitch, language, sendTextMessage, stopDictation, tts, usesGeminiLiveWs]);

  const handleSuggestionClick = useCallback(
    (question: string) => {
      if (mode === 'voice' && usesGeminiLiveWs) {
        if (live.connectionState === 'connected') {
          live.sendTextToLive(question);
        } else {
          const useListenOnly =
            live.errorCode === 'MIC_DENIED' ||
            live.errorCode === 'MIC_NOT_FOUND' ||
            live.errorCode === 'MIC_UNSUPPORTED';
          void live.startSession(question, useListenOnly ? { listenOnly: true } : undefined);
        }
      } else {
        void sendTextMessage(question);
      }
    },
    [live, mode, sendTextMessage, usesGeminiLiveWs]
  );

  const handleClearConversation = useCallback(() => {
    stopDictation();
    cancelActiveChatRequest();
    tts.clearCache();
    setMessages([]);
    setTextError(null);
    setLastFailedPrompt(null);
  }, [cancelActiveChatRequest, stopDictation, tts]);

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  }, []);

  const handleNavigateSection = useCallback(
    (sectionId: string) => {
      handleClose();
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    },
    [handleClose]
  );

  const handleNavigateContact = useCallback(() => {
    handleNavigateSection('contact');
  }, [handleNavigateSection]);

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && !messages[i].streaming && !messages[i].error) {
        return messages[i].text;
      }
    }
    return '';
  }, [messages]);

  const isHi = language === 'hi';
  const isOr = language === 'or';
  const navChips = useMemo(() => getNavChips(language), [language]);
  const suggestedQuestions = useMemo(() => getSuggestedQuestions(language), [language]);

  const followUps = useMemo(
    () => (lastAssistantMessage ? getFollowUpSuggestions(lastAssistantMessage, language) : []),
    [language, lastAssistantMessage]
  );

  const statusLabel =
    live.connectionState === 'connected'
      ? isOr
        ? 'ଲାଇଭ୍'
        : isHi
          ? 'लाइव'
          : 'Live'
      : live.connectionState === 'connecting'
        ? isOr
          ? 'ଯୋଡ଼ୁଛି'
          : isHi
            ? 'जुड़ रहा है'
            : 'Connecting'
        : live.connectionState === 'error'
          ? isOr
            ? 'ଅଫଲାଇନ୍'
            : isHi
              ? 'ऑफ़लाइन'
              : 'Offline'
          : isOr
            ? 'ପ୍ରସ୍ତୁତ'
            : isHi
              ? 'तैयार'
              : 'Online';

  const statusTone =
    live.connectionState === 'connected'
      ? 'ok'
      : live.connectionState === 'connecting'
        ? 'warn'
        : live.connectionState === 'error'
          ? 'err'
          : 'ok';

  const displayOrbState =
    mode === 'text' || !usesGeminiLiveWs
      ? tts.isPlaying && !tts.isPaused
        ? 'speaking'
        : textLoading
          ? 'thinking'
          : dictating
            ? 'listening'
            : 'idle'
      : live.orbState;

  const avatarUrl = serviceStatus?.avatarUrl || AVATAR_SRC;

  return (
    <div className="subham-ai-root">
      {/* Floating launcher button */}
      {!isOpen && (
        <button
          ref={launchBtnRef}
          type="button"
          className="sai-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open Talk to Subham AI voice assistant"
        >
          <span className="sai-launcher-glow" aria-hidden="true" />
          <span className="sai-launcher-avatar" aria-hidden="true">
            <img src={avatarUrl} alt="" />
            <span className="sai-online-dot" />
          </span>
          <span className="sai-launcher-text">Talk to Subham</span>
        </button>
      )}

      {/* Full-screen / responsive glassmorphic modal */}
      {isOpen && (
        <div
          className="sai-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Talk to Subham — Your AI Portfolio Companion"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="sai-modal">
            {/* Ambient decorative violet blooms */}
            <div className="sai-ambient-a" aria-hidden="true" />
            <div className="sai-ambient-b" aria-hidden="true" />

            {/* Header */}
            <header className="sai-header">
              <div className="sai-brand">
                <div className="sai-avatar-wrap" aria-hidden="true">
                  <img src={avatarUrl} alt="Subham Pradhan" className="sai-avatar-img" />
                  <span
                    className={`sai-avatar-status${
                      textLoading || live.connectionState === 'connecting'
                        ? ' busy'
                        : tts.isPlaying || live.isAiSpeaking
                          ? ' speaking'
                          : ''
                    }`}
                  />
                </div>
                <div>
                  <div className="sai-brand-title">SUBHAM AI</div>
                  <div className="sai-brand-sub">
                    {isOr
                      ? 'ଶୁଭମଙ୍କ ବ୍ୟକ୍ତିଗତ ପୋର୍ଟଫୋଲିଓ ଆସିଷ୍ଟାଣ୍ଟ'
                      : isHi
                        ? 'शुभम का पर्सनल पोर्टफोलियो असिस्टेंट'
                        : "Subham Pradhan's Personal Portfolio Assistant"}
                  </div>
                </div>
              </div>

              <div className="sai-header-controls">
                {/* Language switcher (Auto / English / Hindi / Odia) */}
                <div className="sai-lang-switch" role="group" aria-label="Language">
                  {([
                    { id: 'auto', label: 'Auto' },
                    { id: 'en', label: 'EN' },
                    { id: 'hi', label: 'हिं' },
                    { id: 'or', label: 'ଓଡ଼ି' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`sai-lang-btn${language === opt.id ? ' active' : ''}`}
                      onClick={() => handleLanguageChange(opt.id)}
                      aria-pressed={language === opt.id}
                      title={
                        opt.id === 'auto'
                          ? 'Auto (English / Hindi / Odia)'
                          : opt.id === 'hi'
                            ? 'हिन्दी (Hindi)'
                            : opt.id === 'or'
                              ? 'ଓଡ଼ିଆ (Odia)'
                              : 'English'
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Mode switcher */}
                <div className="sai-mode-switch" role="tablist" aria-label="Conversation mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'text'}
                    className={`sai-mode-btn${mode === 'text' ? ' active' : ''}`}
                    onClick={() => handleModeSwitch('text')}
                  >
                    <MessageSquare size={14} />
                    <span>{isOr ? 'ଚାଟ୍' : isHi ? 'चैट' : 'Chat'}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'voice'}
                    className={`sai-mode-btn${mode === 'voice' ? ' active' : ''}`}
                    onClick={() => handleModeSwitch('voice')}
                  >
                    <Mic size={14} />
                    <span>{isOr ? 'ଭଏସ୍' : isHi ? 'आवाज़' : 'Live Voice'}</span>
                  </button>
                </div>

                {/* Voice playback mute/unmute toggle in Chat mode */}
                {mode === 'text' && (
                  <button
                    type="button"
                    className={`sai-icon-btn sai-voice-toggle${tts.muted ? ' muted' : ''}`}
                    onClick={tts.toggleMute}
                    aria-label={tts.muted ? 'Unmute AI voice replies' : 'Mute AI voice replies'}
                    title={tts.muted ? 'Voice replies muted — click to enable' : 'Mute voice replies'}
                  >
                    {tts.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                )}

                {/* Status pill */}
                <div className="sai-status-pills" aria-live="polite">
                  <span
                    className={`sai-status-pill sai-tone-${
                      staticHostMode
                        ? 'ok'
                        : mode === 'text'
                          ? serviceStatus?.configured === false
                            ? 'err'
                            : 'ok'
                          : statusTone
                    }`}
                  >
                    <span className="sai-pill-dot" />
                    {staticHostMode
                      ? isOr
                        ? 'ଗାଇଡ୍ ମୋଡ୍'
                        : isHi
                          ? 'गाइड मोड'
                          : 'Guide Mode'
                      : mode === 'voice'
                        ? statusLabel
                        : serviceStatus?.configured === false
                          ? isOr
                            ? 'ଅଫଲାଇନ୍'
                            : isHi
                              ? 'ऑफ़लाइन'
                              : 'Offline'
                          : isOr
                            ? 'ପ୍ରସ୍ତୁତ'
                            : isHi
                              ? 'तैयार'
                              : 'Online'}
                  </span>
                  {mode === 'voice' && live.connectionState === 'connected' && (
                    <span className="sai-timer" aria-label="Conversation duration">
                      {formatDuration(live.durationSec)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="sai-icon-btn"
                  onClick={handleClose}
                  aria-label="Close assistant"
                  title="Close (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            {/* Notice when static host has no Node Gemini server */}
            {staticHostMode && (
              <div className="sai-notice" role="status">
                <span>
                  {isOr ? (
                    <>
                      ଏହା <strong>Portfolio Guide Mode</strong> (ବ୍ରାଉଜର୍ ଭଏସ୍ ଏବଂ ତୁରନ୍ତ ପୋର୍ଟଫୋଲିଓ ଉତ୍ତର) ରେ
                      ଚାଲୁଛି। ଲାଇଭ୍ Gemini AI ପାଇଁ <strong>server.js</strong> ହୋଷ୍ଟ କରନ୍ତୁ।
                    </>
                  ) : isHi ? (
                    <>
                      यह <strong>Portfolio Guide Mode</strong> (ब्राउज़र वॉइस और त्वरित पोर्टफोलियो उत्तर) में
                      चल रहा है। लाइव Gemini AI के लिए <strong>server.js</strong> होस्ट करें।
                    </>
                  ) : (
                    <>
                      Running in <strong>Portfolio Guide Mode</strong> (browser voice &amp; instant verified answers) because this static host does not run the Node Gemini server.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Server key notice if unconfigured */}
            {!staticHostMode && serviceStatus && !serviceStatus.configured && (
              <div className="sai-notice" role="alert">
                <span>
                  {isOr ? (
                    <>
                      ସର୍ଭରରେ Gemini କ୍ରେଡେନସିଆଲ୍ ଏପର୍ଯ୍ୟନ୍ତ ସେଟ୍ ହୋଇନାହିଁ। ଲାଇଭ୍ ଭଏସ୍ ଏବଂ ଚାଟ୍ ଉତ୍ତର ଚାଲୁ
                      କରିବା ପାଇଁ <strong>Settings &gt; Secrets</strong> ରେ{' '}
                      <strong>GEMINI_API_KEY</strong> ଯୋଡ଼ନ୍ତୁ।
                    </>
                  ) : isHi ? (
                    <>
                      सर्वर पर Gemini क्रेडेंशियल अभी सेट नहीं हैं। लाइव वॉइस और चैट उत्तर चालू करने
                      के लिए <strong>Settings &gt; Secrets</strong> में{' '}
                      <strong>GEMINI_API_KEY</strong> जोड़ें।
                    </>
                  ) : (
                    <>
                      Gemini credentials are not yet configured on the server. Add{' '}
                      <strong>GEMINI_API_KEY</strong> in your Vercel or server environment variables
                      to activate live voice and chat responses.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Main body */}
            <div className={`sai-body sai-body-${mode}`}>
              {mode === 'voice' ? (
                <div className="sai-voice-layout">
                  {/* Left: Orb Stage + Primary Voice Controls */}
                  <div className="sai-voice-stage">
                    <AiOrb
                      state={displayOrbState}
                      audioLevel={usesGeminiLiveWs ? live.audioLevel : tts.audioLevel}
                      language={language}
                    />

                    <div className="sai-mic-indicator" aria-live="polite">
                      {!usesGeminiLiveWs ? (
                        dictating ? (
                          <span className="sai-mic-on">
                            <Mic size={14} />{' '}
                            {isOr ? 'ଶୁଣୁଛି... କହନ୍ତୁ' : isHi ? 'सुन रहा है... बोलिए' : 'Listening... speak now'}
                          </span>
                        ) : textLoading ? (
                          <span className="sai-mic-idle">
                            <Sparkles size={14} />{' '}
                            {isOr ? 'ଉତ୍ତର ତିଆରି ହେଉଛି...' : isHi ? 'जवाब तैयार हो रहा है...' : 'Thinking...'}
                          </span>
                        ) : tts.isPlaying ? (
                          <span className="sai-mic-on">
                            <Volume2 size={14} />{' '}
                            {tts.isPaused
                              ? isOr ? 'ବିରାମ' : isHi ? 'रुका हुआ' : 'Paused'
                              : isOr ? 'କହୁଛି...' : isHi ? 'बोल रहा है...' : 'Speaking...'}
                          </span>
                        ) : (
                          <span className="sai-mic-idle">
                            <Volume2 size={14} />{' '}
                            {staticHostMode
                              ? isOr
                                ? 'ବ୍ରାଉଜର୍ ଭଏସ୍ ଗାଇଡ୍'
                                : isHi
                                  ? 'ब्राउज़र वॉइस गाइड'
                                  : 'Browser voice guide (static host)'
                              : isOr
                                ? 'ଦ୍ରୁତ AI ଭଏସ୍ (Streaming)'
                                : isHi
                                  ? 'फ़ास्ट AI वॉइस (Streaming)'
                                  : 'Fast AI voice (streaming)'}
                          </span>
                        )
                      ) : live.connectionState === 'connected' ? (
                        !live.micActive ? (
                          <span className="sai-mic-idle">
                            <Volume2 size={14} />{' '}
                            {isOr
                              ? 'ଶୁଣିବା ମୋଡ୍ — ଯେକୌଣସି ପ୍ରଶ୍ନ ଟ୍ୟାପ୍ କରନ୍ତୁ'
                              : isHi
                                ? 'लिसन-ओनली मोड — किसी भी प्रश्न पर टैप करें'
                                : 'Listen-only mode — tap any prompt'}
                          </span>
                        ) : live.muted ? (
                          <span className="sai-mic-off">
                            <MicOff size={14} />{' '}
                            {isOr
                              ? 'ମାଇକ୍ରୋଫୋନ୍ ମ୍ୟୁଟ୍ ଅଛି'
                              : isHi
                                ? 'माइक्रोफ़ोन म्यूट है'
                                : 'Microphone muted'}
                          </span>
                        ) : (
                          <span className="sai-mic-on">
                            <Mic size={14} />{' '}
                            {isOr
                              ? 'ମାଇକ୍ରୋଫୋନ୍ ଲାଇଭ୍ ଅଛି'
                              : isHi
                                ? 'माइक्रोफ़ोन लाइव है'
                                : 'Microphone live'}
                          </span>
                        )
                      ) : (
                        <span className="sai-mic-idle">
                          <Volume2 size={14} />{' '}
                          {isOr
                            ? 'ରିଅଲ୍-ଟାଇମ୍ Gemini Live ଭଏସ୍'
                            : isHi
                              ? 'रियल-टाइम Gemini Live वॉइस'
                              : 'Real-time Gemini Live voice'}
                        </span>
                      )}
                    </div>

                    {!usesGeminiLiveWs && interimTranscript && (
                      <div className="sai-interim-banner" aria-live="polite">
                        “{interimTranscript}”
                      </div>
                    )}

                    {!usesGeminiLiveWs && textError && (
                      <div className="sai-error-banner" role="alert">
                        <p>{textError}</p>
                        <div className="sai-error-actions">
                          {lastFailedPrompt && (
                            <button
                              type="button"
                              className="sai-btn-secondary"
                              onClick={() => void sendTextMessage(lastFailedPrompt, { isRetry: true })}
                            >
                              <RefreshCw size={14} /> {isOr ? 'ପୁଣି ଚେଷ୍ଟା' : isHi ? 'दोबारा प्रयास' : 'Retry'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="sai-btn-ghost"
                            onClick={() => handleModeSwitch('text')}
                          >
                            {isOr ? 'ଚାଟ୍‌କୁ ଯାଆନ୍ତୁ' : isHi ? 'चैट पर जाएं' : 'Switch to Chat'}
                          </button>
                        </div>
                      </div>
                    )}

                    {usesGeminiLiveWs && live.errorMessage && (
                      <div className="sai-error-banner" role="alert">
                        <p>{live.errorMessage}</p>
                        <div className="sai-error-actions">
                          <button
                            type="button"
                            className="sai-btn-secondary"
                            onClick={() => void live.startSession()}
                          >
                            <RefreshCw size={14} />{' '}
                            {isOr ? 'ପୁଣି ଯୋଡ଼ନ୍ତୁ' : isHi ? 'दोबारा जुड़ें' : 'Reconnect'}
                          </button>
                          {(live.errorCode === 'MIC_DENIED' ||
                            live.errorCode === 'MIC_NOT_FOUND' ||
                            live.errorCode === 'MIC_UNSUPPORTED' ||
                            live.errorCode === 'MIC_ERROR') && (
                            <button
                              type="button"
                              className="sai-btn-ghost"
                              onClick={() => void live.startSession(undefined, { listenOnly: true })}
                            >
                              <Volume2 size={14} /> Listen-Only Voice
                            </button>
                          )}
                          <button
                            type="button"
                            className="sai-btn-ghost"
                            onClick={() => handleModeSwitch('text')}
                          >
                            {isOr ? 'ଚାଟ୍‌କୁ ଯାଆନ୍ତୁ' : isHi ? 'चैट पर जाएं' : 'Switch to Chat'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Voice controls */}
                    <div className="sai-voice-controls">
                      {!usesGeminiLiveWs ? (
                        <>
                          <button
                            type="button"
                            className="sai-btn-primary"
                            onClick={handleToggleDictation}
                          >
                            {dictating ? <MicOff size={18} /> : <Mic size={18} />}
                            <span>
                              {dictating
                                ? isOr
                                  ? 'ଶୁଣୁଛି... ବନ୍ଦ କରନ୍ତୁ'
                                  : isHi
                                    ? 'सुन रहा है... रोकें'
                                    : 'Listening... Stop'
                                : isOr
                                  ? 'କହି ପଚାରନ୍ତୁ'
                                  : isHi
                                    ? 'बोलकर पूछें'
                                    : 'Speak a Question'}
                            </span>
                          </button>
                          {tts.isPlaying && (
                            <>
                              <button
                                type="button"
                                className="sai-circle-btn"
                                onClick={tts.isPaused ? tts.resume : tts.pause}
                                aria-label={tts.isPaused ? 'Resume speaking' : 'Pause speaking'}
                                title={tts.isPaused ? 'Resume' : 'Pause'}
                              >
                                {tts.isPaused ? <Play size={16} /> : <Pause size={16} />}
                              </button>
                              <button
                                type="button"
                                className="sai-circle-btn sai-interrupt-btn"
                                onClick={tts.stop}
                                aria-label="Stop speaking"
                                title="Stop speaking"
                              >
                                <Square size={16} />
                              </button>
                            </>
                          )}
                        </>
                      ) : live.connectionState === 'disconnected' ||
                      live.connectionState === 'error' ? (
                        <button
                          type="button"
                          className="sai-btn-primary"
                          onClick={() => void live.startSession()}
                        >
                          <Mic size={18} />
                          <span>
                            {live.connectionState === 'error'
                              ? isOr
                                ? 'ପୁଣି ଯୋଡ଼ନ୍ତୁ'
                                : isHi
                                  ? 'दोबारा जुड़ें'
                                  : 'Reconnect Voice'
                              : isOr
                                ? 'ଭଏସ୍ କଥାବାର୍ତ୍ତା ଆରମ୍ଭ କରନ୍ତୁ'
                                : isHi
                                  ? 'वॉइस बातचीत शुरू करें'
                                  : 'Start Voice Conversation'}
                          </span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`sai-circle-btn${live.muted || !live.micActive ? ' muted' : ''}`}
                            onClick={live.toggleMute}
                            aria-label={live.muted ? 'Unmute microphone' : 'Mute microphone'}
                            title={
                              !live.micActive
                                ? 'Microphone inactive (listen-only)'
                                : live.muted
                                  ? 'Unmute microphone'
                                  : 'Mute microphone'
                            }
                            disabled={live.connectionState !== 'connected' || !live.micActive}
                          >
                            {live.muted || !live.micActive ? <MicOff size={19} /> : <Mic size={19} />}
                          </button>

                          {live.isAiSpeaking && (
                            <button
                              type="button"
                              className="sai-circle-btn sai-interrupt-btn"
                              onClick={live.interruptSpeaking}
                              aria-label="Stop AI speaking"
                              title="Stop speaking"
                            >
                              <Square size={16} />
                            </button>
                          )}

                          <button
                            type="button"
                            className="sai-end-btn"
                            onClick={live.stopSession}
                            aria-label="End voice conversation"
                          >
                            <PhoneOff size={17} />
                            <span>
                              {isOr
                                ? 'କଥାବାର୍ତ୍ତା ବନ୍ଦ କରନ୍ତୁ'
                                : isHi
                                  ? 'बातचीत बंद करें'
                                  : 'End Conversation'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Quick portfolio actions */}
                    <div className="sai-quick-links">
                      <a
                        href="/assets/aistudio/subham_pradhan_Resume_bcb13f62.pdf"
                        download="Subham_Pradhan_Resume.pdf"
                        className="sai-link-chip"
                      >
                        <Download size={13} />{' '}
                        {isOr ? 'ରେଜ୍ୟୁମେ ଡାଉନଲୋଡ୍' : isHi ? 'रेज़्यूमे डाउनलोड' : 'Download Resume'}
                      </a>
                      <button
                        type="button"
                        className="sai-link-chip"
                        onClick={handleNavigateContact}
                      >
                        <Mail size={13} />{' '}
                        {isOr ? 'ଯୋଗାଯୋଗ କରନ୍ତୁ' : isHi ? 'संपर्क करें' : 'Contact Subham'}
                      </button>
                    </div>
                  </div>

                  {/* Right: Live Transcript & Conversation Starters */}
                  <div className="sai-transcript-panel">
                    <div className="sai-panel-bar">
                      <span className="sai-panel-title">
                        {isOr ? 'ଲାଇଭ୍ ଟ୍ରାନ୍ସକ୍ରିପ୍ଟ' : isHi ? 'लाइव ट्रांसक्रिप्ट' : 'Live Transcript'}
                      </span>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          className="sai-clear-btn"
                          onClick={handleClearConversation}
                          aria-label="Clear conversation"
                        >
                          <Trash2 size={13} /> {isOr ? 'ସଫା କରନ୍ତୁ' : isHi ? 'साफ़ करें' : 'Clear'}
                        </button>
                      )}
                    </div>

                    <div className="sai-transcript-scroll">
                      {messages.length === 0 ? (
                        <div className="sai-empty-state">
                          <p className="sai-empty-lead">
                            {isOr
                              ? 'ଶୁଭମଙ୍କ ପ୍ରୋଜେକ୍ଟ, ସ୍କିଲ୍ସ, ଇଣ୍ଟର୍ନସିପ୍, ହାକାଥନ ଉପଲବ୍ଧି ଏବଂ InnovateX 6.0 ଭୂମିକା ବିଷୟରେ ଓଡ଼ିଆ, ହିନ୍ଦୀ ବା ଇଂରାଜୀରେ କଥା ହୁଅନ୍ତୁ।'
                              : isHi
                                ? 'शुभम के प्रोजेक्ट्स, स्किल्स, इंटर्नशिप, हैकाथॉन उपलब्धियों और InnovateX 6.0 भूमिका के बारे में हिन्दी, ओडिया या अंग्रेज़ी में बात करें।'
                                : "Ask about Subham's projects, skills, internships, hackathon wins, InnovateX 6.0 role, education, or contact details in English, Hindi, or Odia."}
                          </p>
                          <div className="sai-suggestions-grid">
                            {suggestedQuestions.map((q) => (
                              <button
                                key={q}
                                type="button"
                                className="sai-suggestion-chip"
                                onClick={() => handleSuggestionClick(q)}
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                          <div className="sai-section-jump">
                            <span className="sai-section-jump-label">
                              <Compass size={13} />{' '}
                              {isOr
                                ? 'ଏକ ସେକ୍ସନ୍‌କୁ ଯାଆନ୍ତୁ'
                                : isHi
                                  ? 'किसी सेक्शन पर जाएं'
                                  : 'Jump to a section'}
                            </span>
                            <div className="sai-section-chips">
                              {navChips.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  className="sai-nav-chip"
                                  onClick={() => handleNavigateSection(s.id)}
                                >
                                  {s.label}
                                  <ArrowUpRight size={12} />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          {messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`sai-msg sai-msg-${msg.role}`}
                            >
                              <div className="sai-msg-meta">
                                <span className="sai-msg-author">
                                  {msg.role === 'assistant' && (
                                    <img src={avatarUrl} alt="" className="sai-msg-avatar" />
                                  )}
                                  {msg.role === 'user'
                                    ? isOr
                                      ? 'ଆପଣ'
                                      : isHi
                                        ? 'आप'
                                        : 'You'
                                    : 'SUBHAM AI'}
                                </span>
                                {msg.role === 'assistant' && !msg.streaming && (
                                  <button
                                    type="button"
                                    className="sai-copy-btn"
                                    onClick={() => void handleCopy(msg.id, msg.text)}
                                    aria-label="Copy AI response"
                                    title="Copy response"
                                  >
                                    {copiedId === msg.id ? (
                                      <>
                                        <Check size={12} />{' '}
                                        {isOr ? 'କପି ହେଲା' : isHi ? 'कॉपी हुआ' : 'Copied'}
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={12} />{' '}
                                        {isOr ? 'କପି' : isHi ? 'कॉपी' : 'Copy'}
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                              <p className="sai-msg-text">{msg.text}</p>
                              {msg.role === 'assistant' &&
                                !msg.streaming &&
                                msg.sections &&
                                msg.sections.length > 0 && (
                                  <div className="sai-msg-sections">
                                    {msg.sections.map((sec) => (
                                      <button
                                        key={sec.id}
                                        type="button"
                                        className="sai-msg-section-btn"
                                        onClick={() => handleNavigateSection(sec.id)}
                                      >
                                        {sec.label}
                                        <ArrowUpRight size={12} />
                                      </button>
                                    ))}
                                  </div>
                                )}
                            </div>
                          ))}

                          {followUps.length > 0 && !live.isAiSpeaking && (
                            <div className="sai-followups">
                              {followUps.map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  className="sai-followup-chip"
                                  onClick={() => handleSuggestionClick(f)}
                                >
                                  {f}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                      <div ref={scrollEndRef} />
                    </div>
                  </div>
                </div>
              ) : (
                /* FAST STREAMING CHAT + CHUNKED VOICE MODE */
                <div className="sai-text-layout">
                  <div className="sai-panel-bar">
                    <span className="sai-panel-title">
                      <Sparkles size={13} className="sai-title-spark" />{' '}
                      {isOr
                        ? 'ପୋର୍ଟଫୋଲିଓ ଆସିଷ୍ଟାଣ୍ଟ'
                        : isHi
                          ? 'पोर्टफोलियो असिस्टेंट'
                          : 'Portfolio Representative'}
                    </span>
                    <div className="sai-panel-bar-actions">
                      {tts.isPlaying && (
                        <button
                          type="button"
                          className="sai-clear-btn sai-stop-audio-btn"
                          onClick={tts.stop}
                          aria-label="Stop audio playback"
                        >
                          <Square size={11} /> {isOr ? 'ବନ୍ଦ' : isHi ? 'रोकें' : 'Stop Audio'}
                        </button>
                      )}
                      <a
                        href="/assets/aistudio/subham_pradhan_Resume_bcb13f62.pdf"
                        download="Subham_Pradhan_Resume.pdf"
                        className="sai-clear-btn"
                      >
                        <Download size={13} /> {isOr ? 'ରେଜ୍ୟୁମେ' : isHi ? 'रेज़्यूमे' : 'Resume'}
                      </a>
                      <button
                        type="button"
                        className="sai-clear-btn"
                        onClick={handleNavigateContact}
                      >
                        <Mail size={13} /> {isOr ? 'ଯୋଗାଯୋଗ' : isHi ? 'संपर्क' : 'Contact'}
                      </button>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          className="sai-clear-btn"
                          onClick={handleClearConversation}
                          aria-label="Clear conversation"
                        >
                          <Trash2 size={13} /> {isOr ? 'ସଫା' : isHi ? 'साफ़' : 'Clear'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="sai-chat-scroll">
                    {messages.length === 0 ? (
                      <div className="sai-empty-state sai-empty-centered">
                        <AiOrb state={displayOrbState} audioLevel={tts.audioLevel} compact language={language} />
                        <p className="sai-empty-lead">
                          {isOr ? (
                            <>
                              ନମସ୍କାର! ମୁଁ <strong>SUBHAM AI</strong> — ଶୁଭମ ପ୍ରଧାନଙ୍କ ବ୍ୟକ୍ତିଗତ ପୋର୍ଟଫୋଲିଓ
                              ଆସିଷ୍ଟାଣ୍ଟ। ତାଙ୍କ ପ୍ରୋଜେକ୍ଟ, ସ୍କିଲ୍ସ, ହାକାଥନ ବିଜୟ, ଇଣ୍ଟର୍ନସିପ୍ ବା InnovateX 6.0
                              ଭୂମିକା ବିଷୟରେ ପଚାରନ୍ତୁ।
                            </>
                          ) : isHi ? (
                            <>
                              नमस्ते! मैं <strong>SUBHAM AI</strong> हूँ — शुभम प्रधान का पर्सनल पोर्टफोलियो
                              असिस्टेंट। उनके प्रोजेक्ट्स, स्किल्स, हैकाथॉन जीत, इंटर्नशिप या InnovateX 6.0
                              भूमिका के बारे में पूछें।
                            </>
                          ) : (
                            <>
                              Hi! I&apos;m <strong>SUBHAM AI</strong> — Subham Pradhan&apos;s personal
                              portfolio assistant. Ask about his projects, technical skills, hackathon
                              wins, internships, or InnovateX 6.0 role.
                            </>
                          )}
                        </p>
                        <div className="sai-suggestions-grid">
                          {suggestedQuestions.map((q) => (
                            <button
                              key={q}
                              type="button"
                              className="sai-suggestion-chip"
                              onClick={() => handleSuggestionClick(q)}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                        <div className="sai-section-jump sai-section-jump-centered">
                          <span className="sai-section-jump-label">
                            <Compass size={13} />{' '}
                            {isOr
                              ? 'ଏକ ସେକ୍ସନ୍‌କୁ ଯାଆନ୍ତୁ'
                              : isHi
                                ? 'किसी सेक्शन पर जाएं'
                                : 'Jump to a section'}
                          </span>
                          <div className="sai-section-chips">
                            {navChips.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                className="sai-nav-chip"
                                onClick={() => handleNavigateSection(s.id)}
                              >
                                {s.label}
                                <ArrowUpRight size={12} />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((msg) => {
                          const isThisPlaying = tts.playingMessageId === msg.id;
                          const isThisAudioLoading = tts.loadingMessageId === msg.id;
                          const thisTtsError = tts.ttsErrors[msg.id];
                          const isThisStreaming = streamingMsgId === msg.id && msg.streaming;

                          return (
                            <div key={msg.id} className={`sai-msg sai-msg-${msg.role}`}>
                              <div className="sai-msg-meta">
                                <span className="sai-msg-author">
                                  {msg.role === 'assistant' && (
                                    <img src={avatarUrl} alt="" className="sai-msg-avatar" />
                                  )}
                                  {msg.role === 'user'
                                    ? isOr
                                      ? 'ଆପଣ'
                                      : isHi
                                        ? 'आप'
                                        : 'You'
                                    : 'SUBHAM AI'}
                                  {isThisPlaying && (
                                    <span className="sai-inline-wave" aria-label="Playing audio">
                                      <i />
                                      <i />
                                      <i />
                                      <i />
                                    </span>
                                  )}
                                </span>

                                {msg.role === 'assistant' && msg.text && !msg.streaming && (
                                  <div className="sai-msg-actions">
                                    {isThisPlaying && (
                                      <button
                                        type="button"
                                        className="sai-copy-btn"
                                        onClick={tts.isPaused ? tts.resume : tts.pause}
                                        aria-label={tts.isPaused ? 'Resume voice playback' : 'Pause voice playback'}
                                        title={tts.isPaused ? 'Resume' : 'Pause'}
                                      >
                                        {tts.isPaused ? (
                                          <>
                                            <Play size={11} /> {isOr ? 'ଚାଲୁ' : isHi ? 'जारी' : 'Resume'}
                                          </>
                                        ) : (
                                          <>
                                            <Pause size={11} /> {isOr ? 'ବିରାମ' : isHi ? 'रोकें' : 'Pause'}
                                          </>
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className={`sai-copy-btn${isThisPlaying ? ' active' : ''}`}
                                      onClick={() => {
                                        if (isThisPlaying || isThisAudioLoading) {
                                          tts.stop();
                                        } else if (staticHostMode) {
                                          tts.speakBrowserFallback(msg.id, msg.text, language);
                                        } else {
                                          void tts.speakMessage(msg.id, msg.text, language);
                                        }
                                      }}
                                      aria-label={isThisPlaying ? 'Stop voice playback' : 'Play or replay voice response'}
                                      title={isThisPlaying ? 'Stop' : 'Play / Replay voice'}
                                    >
                                      {isThisPlaying ? (
                                        <>
                                          <Square size={11} /> {isOr ? 'ବନ୍ଦ' : isHi ? 'बंद' : 'Stop'}
                                        </>
                                      ) : isThisAudioLoading ? (
                                        <>
                                          <RefreshCw size={11} className="sai-spin-icon" />{' '}
                                          {isOr ? 'ଲୋଡ୍...' : isHi ? 'लोड...' : 'Audio...'}
                                        </>
                                      ) : (
                                        <>
                                          {tts.muted ? <Play size={11} /> : <RotateCcw size={11} />}{' '}
                                          {isOr ? 'ଶୁଣନ୍ତୁ' : isHi ? 'सुनें' : 'Replay'}
                                        </>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      className="sai-copy-btn"
                                      onClick={() => void handleCopy(msg.id, msg.text)}
                                      aria-label="Copy AI response"
                                      title="Copy response"
                                    >
                                      {copiedId === msg.id ? (
                                        <>
                                          <Check size={12} />{' '}
                                          {isOr ? 'କପି ହେଲା' : isHi ? 'कॉपी हुआ' : 'Copied'}
                                        </>
                                      ) : (
                                        <>
                                          <Copy size={12} />{' '}
                                          {isOr ? 'କପି' : isHi ? 'कॉपी' : 'Copy'}
                                        </>
                                      )}
                                    </button>
                                  </div>
                                )}
                              </div>

                              {isThisStreaming && !msg.text ? (
                                <div className="sai-typing-dots" aria-label="Thinking">
                                  <span />
                                  <span />
                                  <span />
                                </div>
                              ) : (
                                <p className="sai-msg-text">
                                  {msg.text}
                                  {isThisStreaming && (
                                    <span className="sai-stream-cursor" aria-hidden="true" />
                                  )}
                                </p>
                              )}

                              {thisTtsError && !msg.streaming && (
                                <div className="sai-tts-fallback" role="status">
                                  <VolumeX size={12} />
                                  <span>{thisTtsError}</span>
                                </div>
                              )}

                              {msg.role === 'assistant' &&
                                !msg.streaming &&
                                !msg.offTopic &&
                                msg.sections &&
                                msg.sections.length > 0 && (
                                  <div className="sai-msg-sections">
                                    {msg.sections.map((sec) => (
                                      <button
                                        key={sec.id}
                                        type="button"
                                        className="sai-msg-section-btn"
                                        onClick={() => handleNavigateSection(sec.id)}
                                      >
                                        {sec.label}
                                        <ArrowUpRight size={12} />
                                      </button>
                                    ))}
                                  </div>
                                )}
                            </div>
                          );
                        })}

                        {followUps.length > 0 && !textLoading && (
                          <div className="sai-followups">
                            {followUps.map((f) => (
                              <button
                                key={f}
                                type="button"
                                className="sai-followup-chip"
                                onClick={() => handleSuggestionClick(f)}
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                    <div ref={scrollEndRef} />
                  </div>

                  {textError && (
                    <div className="sai-error-inline" role="alert">
                      <span>{textError}</span>
                      {lastFailedPrompt && (
                        <button
                          type="button"
                          className="sai-retry-btn"
                          onClick={() => void sendTextMessage(lastFailedPrompt, { isRetry: true })}
                        >
                          <RefreshCw size={12} /> {isOr ? 'ପୁଣି ଚେଷ୍ଟା' : isHi ? 'दोबारा प्रयास' : 'Retry'}
                        </button>
                      )}
                    </div>
                  )}

                  <form
                    className="sai-composer"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendTextMessage(draft);
                    }}
                  >
                    <button
                      type="button"
                      className={`sai-mic-composer-btn${dictating ? ' active' : ''}`}
                      onClick={handleToggleDictation}
                      aria-label={dictating ? 'Stop voice input' : 'Speak a question'}
                      title={dictating ? 'Listening — tap to stop' : 'Speak your question'}
                    >
                      {dictating ? <MicOff size={17} /> : <Mic size={17} />}
                    </button>

                    <textarea
                      ref={inputRef}
                      className="sai-input"
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void sendTextMessage(draft);
                        }
                      }}
                      placeholder={
                        dictating
                          ? interimTranscript ||
                            (isOr
                              ? 'ଶୁଣୁଛି... କହନ୍ତୁ'
                              : isHi
                                ? 'सुन रहा हूँ... बोलिए'
                                : 'Listening... speak your question')
                          : isOr
                            ? 'ଶୁଭମଙ୍କ ପ୍ରୋଜେକ୍ଟ, ସ୍କିଲ୍ସ, ହାକାଥନ ବା ଯୋଗାଯୋଗ ବିଷୟରେ ପଚାରନ୍ତୁ...'
                            : isHi
                              ? 'शुभम के प्रोजेक्ट्स, स्किल्स, हैकाथॉन या संपर्क के बारे में पूछें...'
                              : "Ask about Subham's projects, skills, hackathons, or contact..."
                      }
                      maxLength={1500}
                      aria-label="Message SUBHAM AI"
                    />

                    {textLoading ? (
                      <button
                        type="button"
                        className="sai-send-btn sai-stop-btn"
                        onClick={stopGeneration}
                        aria-label="Stop generating"
                        title="Stop generation"
                      >
                        <Square size={15} />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        className="sai-send-btn"
                        disabled={!draft.trim()}
                        aria-label="Send message"
                      >
                        <Send size={17} />
                      </button>
                    )}
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
