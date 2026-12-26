import { startSignatureMotion } from './lib/signature-motion';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'
import './styles/landing.css'
import './styles/studio.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startSignatureMotion({ scene: 'orbit', colors: ['#06b6d4', '#8b5cf6', '#ec4899'], blend: 'normal', strength: 0.5, reveal: 'main section', tilt: 'article' });
