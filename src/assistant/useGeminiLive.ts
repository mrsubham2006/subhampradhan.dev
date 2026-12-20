import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PcmStreamPlayer,
  computeRmsLevel,
  float32ToPcm16Base64,
} from './audioUtils';
import { buildWsUrl } from './apiBase';
import type { AssistantLanguage, ChatMessage, ConnectionState, OrbState } from './types';

interface UseGeminiLiveOptions {
  messages: ChatMessage[];
  language: AssistantLanguage;
  onUpsertTranscript: (role: 'user' | 'assistant', chunk: string, isNewTurn: boolean) => void;
  onFinalizeStreaming: () => void;
}

export interface GeminiLiveControls {
  connectionState: ConnectionState;
  orbState: OrbState;
  micActive: boolean;
  muted: boolean;
  audioLevel: number;
  durationSec: number;
  errorMessage: string | null;
  errorCode: string | null;
  isAiSpeaking: boolean;
  startSession: (
    initialText?: string,
    options?: { listenOnly?: boolean }
  ) => Promise<void>;
  stopSession: () => void;
  toggleMute: () => void;
  interruptSpeaking: () => void;
  sendTextToLive: (text: string) => boolean;
  notifyLanguageChange: (language: AssistantLanguage) => void;
}

export function useGeminiLive({
  messages,
  language,
  onUpsertTranscript,
  onFinalizeStreaming,
}: UseGeminiLiveOptions): GeminiLiveControls {
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [micActive, setMicActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const silenceGainRef = useRef<GainNode | null>(null);
  const playerRef = useRef<PcmStreamPlayer | null>(null);

  const mutedRef = useRef(false);
  const manualStopRef = useRef(false);
  const micLevelRef = useRef(0);
  const speakingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const userTurnOpenRef = useRef(false);
  const aiTurnOpenRef = useRef(false);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const languageRef = useRef<AssistantLanguage>(language);
  const onUpsertRef = useRef(onUpsertTranscript);
  const onFinalizeRef = useRef(onFinalizeStreaming);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);
  useEffect(() => {
    onUpsertRef.current = onUpsertTranscript;
  }, [onUpsertTranscript]);
  useEffect(() => {
    onFinalizeRef.current = onFinalizeStreaming;
  }, [onFinalizeStreaming]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopMeterLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startMeterLoop = useCallback(() => {
    stopMeterLoop();
    const tick = () => {
      const playerLevel = playerRef.current?.getLevel() ?? 0;
      const micLevel = mutedRef.current ? 0 : micLevelRef.current;
      const target = speakingRef.current ? Math.max(playerLevel, 0.12) : micLevel;
      setAudioLevel((prev) => prev + (target - prev) * 0.35);
      micLevelRef.current *= 0.88;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopMeterLoop]);

  const stopDurationTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseAudioResources = useCallback(() => {
    if (processorNodeRef.current) {
      try {
        processorNodeRef.current.onaudioprocess = null;
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    if (silenceGainRef.current) {
      try {
        silenceGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      silenceGainRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      if (inputCtxRef.current.state !== 'closed') {
        void inputCtxRef.current.close().catch(() => {});
      }
      inputCtxRef.current = null;
    }
    if (playerRef.current) {
      void playerRef.current.dispose();
      playerRef.current = null;
    }
    micLevelRef.current = 0;
    speakingRef.current = false;
    setMicActive(false);
    setIsAiSpeaking(false);
    setIsThinking(false);
    userTurnOpenRef.current = false;
    aiTurnOpenRef.current = false;
  }, []);

  const stopSession = useCallback(() => {
    manualStopRef.current = true;
    stopMeterLoop();
    stopDurationTimer();
    onFinalizeRef.current();

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'end' }));
        } catch {
          // Ignore
        }
      }
      try {
        ws.close();
      } catch {
        // Ignore
      }
    }

    releaseAudioResources();
    setConnectionState('disconnected');
  }, [releaseAudioResources, stopDurationTimer, stopMeterLoop]);

  const interruptSpeaking = useCallback(() => {
    playerRef.current?.stopAll();
    aiTurnOpenRef.current = false;
    onFinalizeRef.current();
    setIsThinking(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (micStreamRef.current) {
        micStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
      }
      return next;
    });
  }, []);

  const sendTextToLive = useCallback((text: string): boolean => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;

    playerRef.current?.stopAll();
    userTurnOpenRef.current = false;
    aiTurnOpenRef.current = false;
    onUpsertRef.current('user', trimmed, true);
    onFinalizeRef.current();
    setIsThinking(true);
    try {
      ws.send(JSON.stringify({ type: 'text', text: trimmed }));
      return true;
    } catch {
      setIsThinking(false);
      return false;
    }
  }, []);

  const notifyLanguageChange = useCallback((nextLang: AssistantLanguage) => {
    languageRef.current = nextLang;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'language', language: nextLang }));
      } catch {
        // Ignore send error
      }
    }
  }, []);

  const startSession = useCallback(
    async (initialText?: string, options?: { listenOnly?: boolean }) => {
      const listenOnly = Boolean(options?.listenOnly);
      stopSession();
      manualStopRef.current = false;
      setErrorMessage(null);
      setErrorCode(null);
      setDurationSec(0);
      setMuted(listenOnly);
      mutedRef.current = listenOnly;
      setConnectionState('connecting');

      // Initialize & unlock 24kHz output audio player inside the user gesture
      const player = new PcmStreamPlayer((speaking) => {
        speakingRef.current = speaking;
        setIsAiSpeaking(speaking);
        if (speaking) {
          setIsThinking(false);
        }
      });
      playerRef.current = player;
      try {
        await player.unlock();
      } catch {
        // Browser may unlock on next interaction
      }

      // 1. Request microphone permission (unless running in listen-only mode)
      if (!listenOnly) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          releaseAudioResources();
          setConnectionState('error');
          setErrorCode('MIC_UNSUPPORTED');
          setErrorMessage(
            'Your browser does not support live microphone access here. You can continue in Listen-Only Voice or switch to Text Mode.'
          );
          return;
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
            },
          });
        } catch (err) {
          releaseAudioResources();
          setConnectionState('error');
          const name = err instanceof Error ? err.name : '';
          const inIframe = (() => {
            try {
              return window.self !== window.top;
            } catch {
              return true;
            }
          })();
          const isOr = languageRef.current === 'or';
          const isHi = languageRef.current === 'hi';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setErrorCode('MIC_DENIED');
            setErrorMessage(
              isOr
                ? inIframe
                  ? 'ଏହି ବ୍ରାଉଜର୍ ବା ପ୍ରିଭ୍ୟୁ ଫ୍ରେମରେ ମାଇକ୍ରୋଫୋନ୍ ଅନୁମତି ବ୍ଲକ୍ ଅଛି। ଦୟାକରି ଏଡ୍ରେସ୍ ବାର୍‌ରୁ Microphone ଅନୁମତି ଦିଅନ୍ତୁ, Listen-Only Voice ବ୍ୟବହାର କରନ୍ତୁ, ବା Text Mode ବାଛନ୍ତୁ।'
                  : 'ମାଇକ୍ରୋଫୋନ୍ ଅନୁମତି ମିଳିଲା ନାହିଁ। ଦୟାକରି ବ୍ରାଉଜର୍ ସେଟିଂରୁ Microphone ଅନୁମତି ଦିଅନ୍ତୁ, Listen-Only Voice ବ୍ୟବହାର କରନ୍ତୁ, ବା Text Mode ବାଛନ୍ତୁ।'
                : isHi
                  ? inIframe
                    ? 'ब्राउज़र या प्रीव्यू फ़्रेम में माइक्रोफ़ोन की अनुमति ब्लॉक है। कृपया एड्रेस बार से Microphone अनुमति दें, Listen-Only Voice इस्तेमाल करें, या Text Mode चुनें।'
                    : 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र सेटिंग में Microphone अनुमति दें, Listen-Only Voice इस्तेमाल करें, या Text Mode चुनें।'
                  : inIframe
                    ? 'Microphone access was blocked in this browser or preview frame. Click the lock/camera icon in your address bar to allow Microphone, open the app in a new tab, use Listen-Only Voice, or switch to Text Mode.'
                    : 'Microphone access was denied. Please allow Microphone permission in your browser settings, use Listen-Only Voice, or switch to Text Mode.'
            );
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setErrorCode('MIC_NOT_FOUND');
            setErrorMessage(
              isOr
                ? 'ଏହି ଡିଭାଇସରେ କୌଣସି ମାଇକ୍ରୋଫୋନ୍ ମିଳିଲା ନାହିଁ। ଆପଣ Listen-Only Voice ବା Text Mode ବ୍ୟବହାର କରିପାରିବେ।'
                : isHi
                  ? 'इस डिवाइस पर कोई माइक्रोफ़ोन नहीं मिला। आप Listen-Only Voice या Text Mode का उपयोग कर सकते हैं।'
                  : 'No microphone was detected on this device. You can use Listen-Only Voice or switch to Text Mode.'
            );
          } else {
            setErrorCode('MIC_ERROR');
            setErrorMessage(
              isOr
                ? 'ମାଇକ୍ରୋଫୋନ୍ ଚାଲୁ ହୋଇପାରିଲା ନାହିଁ। ଦୟାକରି ଡିଭାଇସ୍ ସେଟିଂ ଯାଞ୍ଚ କରନ୍ତୁ ବା Text Mode କୁ ଯାଆନ୍ତୁ।'
                : isHi
                  ? 'माइक्रोफ़ोन चालू नहीं हो सका। कृपया डिवाइस सेटिंग जांचें या Text Mode में स्विच करें।'
                  : 'Could not access the microphone. Check your device settings, use Listen-Only Voice, or switch to Text Mode.'
            );
          }
          return;
        }

        if (manualStopRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          releaseAudioResources();
          return;
        }
        micStreamRef.current = stream;
      }

      // 2. Open WebSocket to server-side Gemini Live proxy
      const wsUrl = buildWsUrl(`/api/assistant/live?lang=${encodeURIComponent(languageRef.current)}`);

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        releaseAudioResources();
        setConnectionState('error');
        setErrorCode('WS_INIT_FAILED');
        setErrorMessage('Could not establish a real-time connection. Please try reconnecting.');
        return;
      }
      wsRef.current = ws;

      const startMicStreaming = async () => {
        if (!micStreamRef.current || manualStopRef.current) return;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        let inputCtx: AudioContext;
        try {
          inputCtx = new AudioCtx({ sampleRate: 16000 });
        } catch {
          inputCtx = new AudioCtx();
        }
        inputCtxRef.current = inputCtx;
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume();
        }
        const source = inputCtx.createMediaStreamSource(micStreamRef.current);
        sourceNodeRef.current = source;

        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorNodeRef.current = processor;

        // Route through a zero-gain node to keep onaudioprocess active without echoing mic audio
        const silentGain = inputCtx.createGain();
        silentGain.gain.value = 0;
        silenceGainRef.current = silentGain;

        processor.onaudioprocess = (event) => {
          if (manualStopRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
          }
          const samples = event.inputBuffer.getChannelData(0);
          if (mutedRef.current) {
            micLevelRef.current = 0;
            return;
          }
          micLevelRef.current = computeRmsLevel(samples);
          const base64 = float32ToPcm16Base64(samples, inputCtx.sampleRate, 16000);
          try {
            wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
          } catch {
            // Socket closing
          }
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(inputCtx.destination);
        setMicActive(true);
      };

      ws.onopen = () => {
        if (manualStopRef.current || wsRef.current !== ws) return;
        // Carry over compact recent context (last 4 turns, max 450 chars each)
        const prior = messagesRef.current
          .filter((m) => !m.error && !m.partial && m.text.trim().length > 0)
          .slice(-4);
        if (prior.length > 0) {
          ws.send(
            JSON.stringify({
              type: 'context',
              history: prior.map((m) => ({ role: m.role, text: m.text.slice(0, 450) })),
            })
          );
        }
      };

      ws.onmessage = async (event) => {
        if (manualStopRef.current) return;
        let msg: {
          type?: string;
          data?: string;
          text?: string;
          code?: string;
          message?: string;
        };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (msg.type) {
          case 'ready': {
            setConnectionState('connected');
            setErrorMessage(null);
            setErrorCode(null);
            await startMicStreaming();
            startMeterLoop();
            stopDurationTimer();
            const startedAt = Date.now();
            timerRef.current = window.setInterval(() => {
              setDurationSec(Math.floor((Date.now() - startedAt) / 1000));
            }, 1000);

            if (initialText && initialText.trim()) {
              sendTextToLive(initialText);
            }
            break;
          }

          case 'inputTranscript': {
            if (msg.text) {
              aiTurnOpenRef.current = false;
              const isNew = !userTurnOpenRef.current;
              userTurnOpenRef.current = true;
              onUpsertRef.current('user', msg.text, isNew);
            }
            break;
          }

          case 'outputTranscript': {
            if (msg.text) {
              userTurnOpenRef.current = false;
              setIsThinking(false);
              const isNew = !aiTurnOpenRef.current;
              aiTurnOpenRef.current = true;
              onUpsertRef.current('assistant', msg.text, isNew);
            }
            break;
          }

          case 'audio': {
            if (msg.data) {
              setIsThinking(false);
              playerRef.current?.enqueue(msg.data);
            }
            break;
          }

          case 'interrupted': {
            playerRef.current?.stopAll();
            aiTurnOpenRef.current = false;
            setIsThinking(false);
            onFinalizeRef.current();
            break;
          }

          case 'turnComplete': {
            userTurnOpenRef.current = false;
            aiTurnOpenRef.current = false;
            setIsThinking(false);
            onFinalizeRef.current();
            break;
          }

          case 'error': {
            stopMeterLoop();
            stopDurationTimer();
            releaseAudioResources();
            setConnectionState('error');
            setErrorCode(msg.code || 'LIVE_ERROR');
            setErrorMessage(
              msg.message || 'Voice session encountered an issue. Please reconnect or use Text Mode.'
            );
            break;
          }

          case 'closed': {
            if (!manualStopRef.current) {
              stopMeterLoop();
              stopDurationTimer();
              onFinalizeRef.current();
              releaseAudioResources();
              setConnectionState('disconnected');
            }
            break;
          }
        }
      };

      ws.onerror = () => {
        if (manualStopRef.current) return;
        stopMeterLoop();
        stopDurationTimer();
        releaseAudioResources();
        setConnectionState('error');
        setErrorCode('WS_ERROR');
        setErrorMessage(
          'Live Gemini WebSocket server is unavailable on this static host. Use Portfolio Guide voice/chat instead, or deploy server.js for Gemini Live.'
        );
      };

      ws.onclose = () => {
        if (manualStopRef.current) return;
        stopMeterLoop();
        stopDurationTimer();
        onFinalizeRef.current();
        releaseAudioResources();
        setConnectionState((prev) => (prev === 'error' ? 'error' : 'disconnected'));
      };
    },
    [releaseAudioResources, sendTextToLive, startMeterLoop, stopDurationTimer, stopSession]
  );

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  let orbState: OrbState = 'idle';
  if (connectionState === 'error') orbState = 'error';
  else if (connectionState === 'connecting') orbState = 'connecting';
  else if (isAiSpeaking) orbState = 'speaking';
  else if (isThinking) orbState = 'thinking';
  else if (connectionState === 'connected' && micActive) orbState = 'listening';

  return {
    connectionState,
    orbState,
    micActive,
    muted,
    audioLevel,
    durationSec,
    errorMessage,
    errorCode,
    isAiSpeaking,
    startSession,
    stopSession,
    toggleMute,
    interruptSpeaking,
    sendTextToLive,
    notifyLanguageChange,
  };
}
