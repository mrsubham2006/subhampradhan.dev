import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { AssistantLanguage, OrbState } from './types';

interface AiOrbProps {
  state: OrbState;
  audioLevel: number;
  compact?: boolean;
  language?: AssistantLanguage;
}

const STATE_LABELS_EN: Record<OrbState, string> = {
  idle: 'Ready to talk',
  connecting: 'Connecting to Gemini Live...',
  listening: 'Listening...',
  thinking: 'Thinking...',
  speaking: 'SUBHAM AI is speaking',
  error: 'Connection issue',
};

const STATE_LABELS_HI: Record<OrbState, string> = {
  idle: 'बात करने के लिए तैयार',
  connecting: 'Gemini Live से जुड़ रहा है...',
  listening: 'सुन रहा है...',
  thinking: 'सोच रहा है...',
  speaking: 'SUBHAM AI बोल रहा है',
  error: 'कनेक्शन समस्या',
};

const STATE_LABELS_OR: Record<OrbState, string> = {
  idle: 'କଥା ହେବାକୁ ପ୍ରସ୍ତୁତ',
  connecting: 'Gemini Live ସହ ଯୋଡ଼ୁଛି...',
  listening: 'ଶୁଣୁଛି...',
  thinking: 'ଚିନ୍ତା କରୁଛି...',
  speaking: 'SUBHAM AI କହୁଛି',
  error: 'ସଂଯୋଗ ସମସ୍ୟା',
};

const BAR_WEIGHTS = [0.42, 0.7, 0.92, 0.65, 1.0, 0.78, 0.95, 0.6, 0.45];

export const AiOrb: React.FC<AiOrbProps> = ({
  state,
  audioLevel,
  compact = false,
  language = 'auto',
}) => {
  const labels =
    language === 'or'
      ? STATE_LABELS_OR
      : language === 'hi'
        ? STATE_LABELS_HI
        : STATE_LABELS_EN;
  const clamped = Math.max(0, Math.min(1, audioLevel));
  const scale =
    state === 'listening' || state === 'speaking'
      ? 1 + clamped * 0.14
      : 1;

  return (
    <div
      className={`sai-orb-stage sai-orb-${state}${compact ? ' sai-orb-compact' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={labels[state]}
    >
      <div className="sai-orb-wrap">
        {/* Outer rotating particle orbit rings */}
        <svg
          className="sai-orb-ring-svg"
          viewBox="0 0 220 220"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="saiVioletGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#c4b5fd" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <circle
            className="sai-ring-outer"
            cx="110"
            cy="110"
            r="96"
            fill="none"
            stroke="url(#saiVioletGrad)"
            strokeWidth="1.2"
            strokeDasharray="6 10"
          />
          <circle
            className="sai-ring-inner"
            cx="110"
            cy="110"
            r="80"
            fill="none"
            stroke="rgba(167, 139, 250, 0.35)"
            strokeWidth="1"
            strokeDasharray="24 14 4 14"
          />
          {/* Orbiting dots for connecting/thinking states */}
          <g className="sai-orbit-particles">
            <circle cx="110" cy="14" r="3" fill="#e9d5ff" />
            <circle cx="202" cy="110" r="2.2" fill="#a78bfa" />
            <circle cx="110" cy="206" r="2.8" fill="#818cf8" />
            <circle cx="18" cy="110" r="2" fill="#c4b5fd" />
          </g>
        </svg>

        {/* Ambient halo */}
        <div
          className="sai-orb-halo"
          style={{ transform: `scale(${scale})` }}
          aria-hidden="true"
        />

        {/* Core glassmorphic orb */}
        <div
          className="sai-orb-core"
          style={{ transform: `scale(${scale})` }}
        >
          <div className="sai-orb-sheen" aria-hidden="true" />
          {state === 'error' ? (
            <AlertCircle size={compact ? 26 : 38} strokeWidth={1.8} className="sai-orb-err-icon" />
          ) : (
            <div className="sai-waveform" aria-hidden="true">
              {BAR_WEIGHTS.map((weight, idx) => {
                const isActive = state === 'listening' || state === 'speaking';
                const dynamicHeight = isActive
                  ? Math.max(18, Math.round((0.25 + clamped * 0.85) * weight * 100))
                  : state === 'thinking'
                    ? 24 + ((idx * 17) % 24)
                    : 18;
                return (
                  <span
                    key={idx}
                    className={`sai-wave-bar${isActive ? ' sai-wave-live' : ''}`}
                    style={{
                      height: `${dynamicHeight}%`,
                      animationDelay: `${idx * 0.09}s`,
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {!compact && (
        <div className="sai-orb-caption">
          <span className="sai-state-dot" />
          <span>{labels[state]}</span>
        </div>
      )}
    </div>
  );
};
