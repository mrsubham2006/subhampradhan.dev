export type AssistantMode = 'voice' | 'text';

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
  sections?: SectionLink[];
}

export interface AssistantStatusResponse {
  configured: boolean;
  voiceReady: boolean;
  textReady: boolean;
  models: {
    voice: string;
    text: string;
  };
  counts?: PortfolioCounts;
  sections?: SectionLink[];
}
