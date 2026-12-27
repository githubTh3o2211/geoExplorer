import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/stix-two-text';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app/App';
import { ladeNutzer } from './app/store';
import './styles/app.css';
import './styles/geo.css';

await ladeNutzer();
// Ohne Übergänge: Schalter und Regler hängen an der Adresse und müssen im selben Schritt umspringen.
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter useTransitions={false}><App /></BrowserRouter></StrictMode>);
