import React from 'react';
import { createRoot } from 'react-dom/client';
import { TalkToSubhamWidget } from './TalkToSubhamWidget';
import './assistant.css';

function mountAssistant() {
  const CONTAINER_ID = 'subham-ai-assistant-mount';
  let mountEl = document.getElementById(CONTAINER_ID);
  if (mountEl?.dataset.mounted === 'true') return;

  if (!mountEl) {
    mountEl = document.createElement('div');
    mountEl.id = CONTAINER_ID;
    document.body.appendChild(mountEl);
  }

  mountEl.dataset.mounted = 'true';
  const root = createRoot(mountEl);
  root.render(
    <React.StrictMode>
      <TalkToSubhamWidget />
    </React.StrictMode>
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountAssistant, { once: true });
} else {
  mountAssistant();
}
