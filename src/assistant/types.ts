export type AssistantMode = 'voice' | 'text';

export type AssistantLanguage = 'auto' | 'en' | 'hi' | 'or';

export type OrbState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface SectionLink {
  id: string;
  label: string;
}

export interface PortfolioCounts {
  skills: number;
  achievements: number;
  certificates: number;
  journeyPhotos: number;
  educationStages: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  source: AssistantMode;
  streaming?: boolean;
  partial?: boolean;
  sections?: SectionLink[];
  cached?: boolean;
  offTopic?: boolean;
  latencyMs?: number;
  error?: string;
  retryPrompt?: string;
}

export interface AssistantStatusResponse {
  configured: boolean;
  voiceReady: boolean;
  textReady: boolean;
  ttsReady?: boolean;
  streamingSupported?: boolean;
  liveWsSupported?: boolean;
  voiceName?: string;
  avatarUrl?: string;
  models: {
    voice: string;
    text: string;
    tts?: string;
  };
  counts?: PortfolioCounts;
  sections?: SectionLink[];
}
