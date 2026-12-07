import './services/pdf-worker.js';
import React from 'react';
import {createRoot} from 'react-dom/client';
import './styles/index.css';
window.__APP_CONFIG__={url:import.meta.env.VITE_SUPABASE_URL||'',anon:import.meta.env.VITE_SUPABASE_ANON_KEY||''};
import('./App.jsx').then(({default:App})=>createRoot(document.getElementById('root')).render(<App/>));
