import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '../i18n/LanguageContext';
import { IconButton } from './kit';

/** A dialog that slides over the bottom of the phone. Escape or a tap outside closes it. */
export default function Sheet({ title, onClose, children }) {
  const { t } = useLang();
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const opener = document.activeElement;
    const behind = document.querySelectorAll('.phone > .phone-header, .phone > .screen, .phone > .bottom');
    behind.forEach((el) => { el.inert = true; });
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      behind.forEach((el) => { el.inert = false; });
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="sheetback" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="inlinebar"><h2>{title}</h2><IconButton name="close" label={t('Close')} onClick={onClose} /></div>
        {children}
      </section>
    </div>,
    document.getElementById('sheet-root'),
  );
}
