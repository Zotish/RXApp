/* A pill button for the right side of a list header that opens a small menu.
   Options may have sub-options (`children`): tapping the parent opens them
   in place. The button turns green whenever the value is not `defaultValue`,
   so it is clear a filter is on. Used on Check symptoms and Hospitals. */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import './FilterMenu.css';

export default function FilterMenu({ id, label, value, options, onChange, defaultValue }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const ref = useRef(null);

  const flat = options.flatMap((o) => (o.children ? o.children.map((c) => ({ ...c, parent: o.id })) : [o]));
  const current = flat.find((o) => o.id === value) || flat[0];
  const isDefault = current.id === (defaultValue ?? flat[0].id);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    // Re-open with the current choice's group already expanded.
    if (!open) setExpanded(current.parent || null);
    setOpen((o) => !o);
  };

  const choose = (optionId) => {
    setOpen(false);
    if (optionId !== value) onChange(optionId);
  };

  return (
    <div className="filter-menu" ref={ref}>
      <button
        type="button"
        className={`filter-menu-btn ${isDefault ? '' : 'is-filtered'}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${current.buttonLabel || current.label}`}
        onClick={toggle}
      >
        {current.buttonLabel || current.label}
        <ChevronDown size={16} className="filter-menu-chevron" aria-hidden="true" />
      </button>

      {open && (
        <ul className="filter-menu-list anim-drop" id={id}>
          {options.map((o) => (o.children ? (
            <li key={o.id}>
              <button
                type="button"
                className="filter-menu-group"
                aria-expanded={expanded === o.id}
                onClick={() => setExpanded((e) => (e === o.id ? null : o.id))}
              >
                {o.label}
                <ChevronDown size={15} className="filter-menu-group-chevron" aria-hidden="true" />
              </button>
              {expanded === o.id && (
                <ul className="filter-menu-sub anim-drop">
                  {o.children.map((c) => (
                    <li key={c.id}>
                      <button type="button" aria-pressed={c.id === current.id} onClick={() => choose(c.id)}>
                        {c.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ) : (
            <li key={o.id}>
              <button type="button" aria-pressed={o.id === current.id} onClick={() => choose(o.id)}>
                {o.label}
              </button>
            </li>
          )))}
        </ul>
      )}
    </div>
  );
}
