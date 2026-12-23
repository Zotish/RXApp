/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);
const VISIBLE_MS = 2400;

export function ToastProvider({ children }) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Shows one short message above the tab bar. Longer ones stay up longer. */
  const showToast = useCallback((text) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), Math.max(VISIBLE_MS, String(text).length * 60));
  }, []);

  const value = useMemo(() => ({ message, showToast }), [message, showToast]);
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

const useToastContext = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
export const useToast = () => useToastContext().showToast;

export function ToastHost() {
  const { message } = useToastContext();
  return message ? <div className="toast" role="status">{message}</div> : null;
}
