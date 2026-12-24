/* The app's icon set: thin outline icons drawn on a 24px grid. */
const SHAPES = {
  home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
  aid: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V4h8v3M12 11v6m-3-3h6" /></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z" /><circle cx="12" cy="10" r="2.5" /></>,
  doctor: <><path d="M4 3v7a5 5 0 0 0 10 0V3m-12 0h4m6 0h4M9 15v2a4 4 0 0 0 8 0v-3" /><circle cx="18" cy="12" r="2" /></>,
  user: <><circle cx="12" cy="7.5" r="4" /><path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2z" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.4 4.4" /></>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6" /></>,
  phone: <path d="M7 3 4 4a2 2 0 0 0-1 2c1 8 7 14 15 15a2 2 0 0 0 2-1l1-3-5-3-2 2a13 13 0 0 1-6-6l2-2z" />,
  chev: <path d="m9 18 6-6-6-6" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="M19 12H5m7-7-7 7 7 7" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></>,
  file: <path d="M6 3h8l4 4v14H6zm8 0v5h4M9 13h6m-6 4h6" />,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m10 3-.7 2.5-2 .9L5 5l-2 3 2 2v3l-2 2 2 3 2.3-1.4 2 .9L10 21h4l.7-3.5 2-.9L19 18l2-3-2-2v-3l2-2-2-3-2.3 1.4-2-.9L14 3z" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10h.01" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  locate: <><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2.5v3m0 13v3M2.5 12h3m13 0h3" /></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
  directions: <path d="m3 11 18-8-8 18-2-8z" />,
  bell: <path d="M5 18h14l-2-3V9a5 5 0 0 0-10 0v6zm5 3h4" />,
  logout: <path d="M9 4H4v16h5m5-12 4 4-4 4M8 12h10" />,
  body: <><circle cx="12" cy="4" r="2" /><path d="M5 8h14M12 6v8m-3 7 3-7 3 7" /></>,
  shield: <><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z" /><path d="m8 12 3 3 5-6" /></>,
  heart: <path d="M20.8 8.5c0 4.6-8.8 10-8.8 10s-8.8-5.4-8.8-10a4.6 4.6 0 0 1 8.8-2 4.6 4.6 0 0 1 8.8 2z" />,
  users: <><circle cx="9" cy="8" r="3" /><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m3 3a5 5 0 0 1 3 5" /></>,
  folder: <path d="M3 6h7l2 2h9v12H3z" />,
  notebook: <><rect x="5" y="3" width="15" height="18" rx="2" /><path d="M3 7h5M3 12h5M3 17h5M11 8h5m-5 5h5" /></>,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />,
  building: <><rect x="5" y="3" width="14" height="18" rx="1" /><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3" /></>,
  clipboard: <><rect x="5" y="5" width="14" height="16" rx="2" /><rect x="9" y="3" width="6" height="4" rx="1" /><path d="m8 13 2 2 5-5" /></>,
  inbox: <path d="M3 4h18v16H3zM3 13h5l2 3h4l2-3h5" />,
  volume: <path d="M3 9v6h4l5 4V5L7 9zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12" />,
  // Used by app features the prototype does not have (password fields, account, network state).
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <path d="M4 4l16 16M9.9 5.3A9.6 9.6 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-2.8 3.5M6.3 6.9A16.6 16.6 0 0 0 2 12s4 7 10 7a9.5 9.5 0 0 0 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6" />,
  refresh: <path d="M20 5v5h-5M4 19v-5h5M19 10a8 8 0 0 0-14-3m0 7a8 8 0 0 0 14 3" />,
  offline: <path d="M3 3l18 18M5 12.5a10 10 0 0 1 4-2.4m5.5.1a10 10 0 0 1 4.5 2.3M8.5 16a5 5 0 0 1 7 0M12 20h.01" />,
};

export default function Icon({ name, size = 21, className }) {
  return (
    <svg
      aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"
    >
      {SHAPES[name] || SHAPES.chev}
    </svg>
  );
}
