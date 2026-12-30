import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.jsx'
import { startPwa } from './pwa.js'

function savedLanguage() {
  try { return localStorage.getItem('veda_language') === 'bn' ? 'bn' : 'en' } catch { return 'en' }
}

startPwa()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Last line of defence: a crash outside the page area (navbar, providers) shows a reload screen, never a blank page. */}
    <ErrorBoundary language={savedLanguage()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

