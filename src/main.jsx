import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.jsx'

function savedLanguage() {
  try { return localStorage.getItem('veda_language') === 'bn' ? 'bn' : 'en' } catch { return 'en' }
}

// Register PWA Service Worker with automatic updates
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      // Dispatches event so custom banner/toast can notify user or reload
      window.dispatchEvent(new CustomEvent('veda-sw-update-available'))
    },
    onOfflineReady() {
      console.log('Veda health companion is ready for offline use.')
    },
  })
}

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

