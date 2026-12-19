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
  PhoneOff,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { AiOrb } from './AiOrb';
import {
  PORTFOLIO_NAV_CHIPS,
  SUGGESTED_QUESTIONS,
  detectClientSections,
  getFollowUpSuggestions,
} from './knowledge';
import { useGeminiLive } from './useGeminiLive';
import type { AssistantMode, AssistantStatusResponse, ChatMessage, SectionLink } from './types';

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const TalkToSubhamWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AssistantMode>('voice');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<AssistantStatusResponse | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launchBtnRef = useRef<HTMLButtonElement | null>(null);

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
            ? detectClientSections(m.text)
            : m.sections;
        return { ...m, streaming: false, sections };
      })
    );
  }, []);

  const live = useGeminiLive({
    messages,
    onUpsertTranscript: upsertTranscript,
    onFinalizeStreaming: finalizeStreaming,
  });

  // Check server configuration status when opening modal
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/assistant/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AssistantStatusResponse | null) => {
        if (active && data) setServiceStatus(data);
      })
      .catch(() => {
        // Non-fatal status probe
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Auto-scroll conversation transcript
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, textLoading, live.isAiSpeaking]);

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
  });

  const handleClose = useCallback(() => {
    live.stopSession();
    setIsOpen(false);
    window.setTimeout(() => launchBtnRef.current?.focus(), 0);
  }, [live]);

  const handleModeSwitch = useCallback(
    (nextMode: AssistantMode) => {
      if (nextMode === mode) return;
      if (nextMode === 'text' && live.connectionState !== 'disconnected') {
        live.stopSession();
      }
      setMode(nextMode);
      setTextError(null);
      if (nextMode === 'text') {
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    },
    [live, mode]
  );

  const sendTextMessage = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || textLoading) return;

      setTextError(null);
      setDraft('');
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text: prompt,
        timestamp: Date.now(),
        source: 'text',
      };

      const historyPayload = messages
        .filter((m) => m.text.trim().length > 0)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setTextLoading(true);

      try {
        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: prompt, history: historyPayload }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setTextError(
            data?.error || 'Could not get a response from SUBHAM AI right now. Please try again.'
          );
          return;
        }
        const replyText = typeof data?.reply === 'string' ? data.reply.trim() : '';
        if (!replyText) {
          setTextError('SUBHAM AI returned an empty reply. Please try again.');
          return;
        }
        const sections: SectionLink[] = Array.isArray(data?.sections)
          ? data.sections.filter(
              (s: unknown): s is SectionLink =>
                Boolean(s && typeof (s as SectionLink).id === 'string' && typeof (s as SectionLink).label === 'string')
            )
          : detectClientSections(`${prompt} ${replyText}`);
        setMessages((prev) => [
          ...prev,
          {
            id: createId(),
            role: 'assistant',
            text: replyText,
            timestamp: Date.now(),
            source: 'text',
            sections,
          },
        ]);
      } catch {
        setTextError('Network issue while contacting SUBHAM AI. Please check your connection.');
      } finally {
        setTextLoading(false);
      }
    },
    [messages, textLoading]
  );

  const handleSuggestionClick = useCallback(
    (question: string) => {
      if (mode === 'voice') {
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
    [live, mode, sendTextMessage]
  );

  const handleClearConversation = useCallback(() => {
    setMessages([]);
    setTextError(null);
  }, []);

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
      if (messages[i].role === 'assistant' && !messages[i].streaming) {
        return messages[i].text;
      }
    }
    return '';
  }, [messages]);

  const followUps = useMemo(
    () => (lastAssistantMessage ? getFollowUpSuggestions(lastAssistantMessage) : []),
    [lastAssistantMessage]
  );

  const statusLabel =
    live.connectionState === 'connected'
      ? 'Live'
      : live.connectionState === 'connecting'
        ? 'Connecting'
        : live.connectionState === 'error'
          ? 'Offline'
          : 'Standby';

  const statusTone =
    live.connectionState === 'connected'
      ? 'ok'
      : live.connectionState === 'connecting'
        ? 'warn'
        : live.connectionState === 'error'
          ? 'err'
          : 'idle';

  const displayOrbState =
    mode === 'text' && textLoading ? 'thinking' : live.orbState;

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
          <span className="sai-launcher-icon" aria-hidden="true">
            <Sparkles size={17} strokeWidth={2.2} />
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
                <div className="sai-brand-mark" aria-hidden="true">
                  <Sparkles size={16} strokeWidth={2.2} />
                </div>
                <div>
                  <div className="sai-brand-title">SUBHAM AI</div>
                  <div className="sai-brand-sub">Talk to Subham · Portfolio Companion</div>
                </div>
              </div>

              <div className="sai-header-controls">
                {/* Mode switcher */}
                <div className="sai-mode-switch" role="tablist" aria-label="Conversation mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'voice'}
                    className={`sai-mode-btn${mode === 'voice' ? ' active' : ''}`}
                    onClick={() => handleModeSwitch('voice')}
                  >
                    <Mic size={14} />
                    <span>Voice</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'text'}
                    className={`sai-mode-btn${mode === 'text' ? ' active' : ''}`}
                    onClick={() => handleModeSwitch('text')}
                  >
                    <MessageSquare size={14} />
                    <span>Text</span>
                  </button>
                </div>

                {/* Live status indicators */}
                <div className="sai-status-pills" aria-live="polite">
                  <span className={`sai-status-pill sai-tone-${statusTone}`}>
                    <span className="sai-pill-dot" />
                    {mode === 'voice' ? statusLabel : serviceStatus?.configured ? 'Ready' : 'Text'}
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

            {/* Server key notice if unconfigured */}
            {serviceStatus && !serviceStatus.configured && (
              <div className="sai-notice" role="alert">
                <span>
                  Gemini credentials are not yet configured on the server. Add{' '}
                  <strong>GEMINI_API_KEY</strong> in <strong>Settings &gt; Secrets</strong> to
                  activate live voice and chat responses.
                </span>
              </div>
            )}

            {/* Main body */}
            <div className={`sai-body sai-body-${mode}`}>
              {mode === 'voice' ? (
                <div className="sai-voice-layout">
                  {/* Left: Orb Stage + Primary Voice Controls */}
                  <div className="sai-voice-stage">
                    <AiOrb state={displayOrbState} audioLevel={live.audioLevel} />

                    <div className="sai-mic-indicator" aria-live="polite">
                      {live.connectionState === 'connected' ? (
                        !live.micActive ? (
                          <span className="sai-mic-idle">
                            <Volume2 size={14} /> Listen-only mode — tap any prompt
                          </span>
                        ) : live.muted ? (
                          <span className="sai-mic-off">
                            <MicOff size={14} /> Microphone muted
                          </span>
                        ) : (
                          <span className="sai-mic-on">
                            <Mic size={14} /> Microphone live
                          </span>
                        )
                      ) : (
                        <span className="sai-mic-idle">
                          <Volume2 size={14} /> Real-time Gemini Live voice
                        </span>
                      )}
                    </div>

                    {live.errorMessage && (
                      <div className="sai-error-banner" role="alert">
                        <p>{live.errorMessage}</p>
                        <div className="sai-error-actions">
                          <button
                            type="button"
                            className="sai-btn-secondary"
                            onClick={() => void live.startSession()}
                          >
                            <RefreshCw size={14} /> Reconnect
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
                            Switch to Text
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Voice controls */}
                    <div className="sai-voice-controls">
                      {live.connectionState === 'disconnected' ||
                      live.connectionState === 'error' ? (
                        <button
                          type="button"
                          className="sai-btn-primary"
                          onClick={() => void live.startSession()}
                        >
                          <Mic size={18} />
                          <span>
                            {live.connectionState === 'error'
                              ? 'Reconnect Voice'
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
                              title="Interrupt AI"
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
                            <span>End Conversation</span>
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
                        <Download size={13} /> Download Resume
                      </a>
                      <button
                        type="button"
                        className="sai-link-chip"
                        onClick={handleNavigateContact}
                      >
                        <Mail size={13} /> Contact Subham
                      </button>
                    </div>
                  </div>

                  {/* Right: Live Transcript & Conversation Starters */}
                  <div className="sai-transcript-panel">
                    <div className="sai-panel-bar">
                      <span className="sai-panel-title">Live Transcript</span>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          className="sai-clear-btn"
                          onClick={handleClearConversation}
                          aria-label="Clear conversation"
                        >
                          <Trash2 size={13} /> Clear
                        </button>
                      )}
                    </div>

                    <div className="sai-transcript-scroll">
                      {messages.length === 0 ? (
                        <div className="sai-empty-state">
                          <p className="sai-empty-lead">
                            Ask anything about this website
                            {serviceStatus?.counts
                              ? ` — synced with ${serviceStatus.counts.skills} skills, ${serviceStatus.counts.achievements} achievements, ${serviceStatus.counts.certificates} certificates, and ${serviceStatus.counts.journeyPhotos} journey moments.`
                              : " — Subham's skills, achievements, certificates, education, projects, and contact info."}
                          </p>
                          <div className="sai-suggestions-grid">
                            {SUGGESTED_QUESTIONS.map((q) => (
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
                              <Compass size={13} /> Jump to a section
                            </span>
                            <div className="sai-section-chips">
                              {PORTFOLIO_NAV_CHIPS.map((s) => (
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
                                <span>{msg.role === 'user' ? 'You' : 'SUBHAM AI'}</span>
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
                                        <Check size={12} /> Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={12} /> Copy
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
                /* TEXT MODE */
                <div className="sai-text-layout">
                  <div className="sai-panel-bar">
                    <span className="sai-panel-title">Chat with SUBHAM AI</span>
                    <div className="sai-panel-bar-actions">
                      <a
                        href="/assets/aistudio/subham_pradhan_Resume_bcb13f62.pdf"
                        download="Subham_Pradhan_Resume.pdf"
                        className="sai-clear-btn"
                      >
                        <Download size={13} /> Resume
                      </a>
                      <button
                        type="button"
                        className="sai-clear-btn"
                        onClick={handleNavigateContact}
                      >
                        <Mail size={13} /> Contact
                      </button>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          className="sai-clear-btn"
                          onClick={handleClearConversation}
                          aria-label="Clear conversation"
                        >
                          <Trash2 size={13} /> Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="sai-chat-scroll">
                    {messages.length === 0 ? (
                      <div className="sai-empty-state sai-empty-centered">
                        <AiOrb state="idle" audioLevel={0} compact />
                        <p className="sai-empty-lead">
                          Hi! I&apos;m <strong>SUBHAM AI</strong> — synced with every section of
                          this portfolio
                          {serviceStatus?.counts
                            ? ` (${serviceStatus.counts.skills} skills, ${serviceStatus.counts.achievements} achievements, ${serviceStatus.counts.certificates} certificates, ${serviceStatus.counts.journeyPhotos} photos).`
                            : '.'}{' '}
                          Ask anything about Subham or jump straight to a section.
                        </p>
                        <div className="sai-suggestions-grid">
                          {SUGGESTED_QUESTIONS.map((q) => (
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
                            <Compass size={13} /> Jump to a section
                          </span>
                          <div className="sai-section-chips">
                            {PORTFOLIO_NAV_CHIPS.map((s) => (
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
                          <div key={msg.id} className={`sai-msg sai-msg-${msg.role}`}>
                            <div className="sai-msg-meta">
                              <span>{msg.role === 'user' ? 'You' : 'SUBHAM AI'}</span>
                              {msg.role === 'assistant' && (
                                <button
                                  type="button"
                                  className="sai-copy-btn"
                                  onClick={() => void handleCopy(msg.id, msg.text)}
                                  aria-label="Copy AI response"
                                  title="Copy response"
                                >
                                  {copiedId === msg.id ? (
                                    <>
                                      <Check size={12} /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} /> Copy
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <p className="sai-msg-text">{msg.text}</p>
                            {msg.role === 'assistant' &&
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

                        {textLoading && (
                          <div className="sai-msg sai-msg-assistant sai-typing">
                            <div className="sai-msg-meta">
                              <span>SUBHAM AI</span>
                            </div>
                            <div className="sai-typing-dots" aria-label="Thinking">
                              <span />
                              <span />
                              <span />
                            </div>
                          </div>
                        )}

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
                    </div>
                  )}

                  <form
                    className="sai-composer"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendTextMessage(draft);
                    }}
                  >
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
                      placeholder="Ask about Care4U, skills, hackathons, or hiring..."
                      maxLength={1500}
                      disabled={textLoading}
                      aria-label="Message SUBHAM AI"
                    />
                    <button
                      type="submit"
                      className="sai-send-btn"
                      disabled={textLoading || !draft.trim()}
                      aria-label="Send message"
                    >
                      <Send size={17} />
                    </button>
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
