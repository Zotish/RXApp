/* =============================================
   VEDA UI - building blocks shared by every screen
   Text props are already translated; these only draw.
   ============================================= */
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext';
import { useCare } from '../care/CareContext';
import { followStatus, personOf } from '../care/careStore.js';
import Icon from './Icon';

/* ---------- text ---------- */
export const Title = ({ children }) => <h1 className="screen-title">{children}</h1>;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Loading = ({ children }) => (
  <div className="empty" role="status"><Icon name="refresh" size={20} className="spin loading-icon" />{children}</div>
);
export const FormError = ({ children }) => (children ? <p className="form-error" role="alert">{children}</p> : null);

export function Info({ title, children }) {
  return <div className="info"><h2>{title}</h2>{children}</div>;
}
export function Section({ title, children }) {
  return <div className="section">{title && <h2>{title}</h2>}{children}</div>;
}
export function Detail({ label, children }) {
  return <div className="detailrow"><span>{label}</span><strong>{children}</strong></div>;
}

/* ---------- buttons ---------- */
/** variant: 'primary' | 'secondary' | 'plainlink' | 'text-button', or '' inside .actiongrid */
export function Button({ variant = 'primary', icon, iconSize = 18, to, href, children, ...rest }) {
  const body = <>{icon && <Icon name={icon} size={iconSize} />}{children}</>;
  const className = variant || undefined;
  if (to) return <Link className={className} to={to} {...rest}>{body}</Link>;
  if (href) return <a className={className} href={href} {...rest}>{body}</a>;
  return <button type="button" className={className} {...rest}>{body}</button>;
}

export function IconButton({ name, label, className = '', to, size = 22, ...rest }) {
  const props = { className: `iconbtn ${className}`.trim(), 'aria-label': label, title: label, ...rest };
  return to
    ? <Link to={to} {...props}><Icon name={name} size={size} /></Link>
    : <button type="button" {...props}><Icon name={name} size={size} /></button>;
}

/* ---------- lists ---------- */
/** A tappable line: optional icon on the left, a second line of text, and an arrow (or tick) on the right.
    `lead` names an icon; `mark` is a small picture of the row's own in its place (a kind of place: KindMark). */
export function Row({ label, sub, lead, mark, bold = false, tail = 'chev', to, href, state, ...rest }) {
  const body = (
    <>
      {mark || (lead && <span className="rowlead"><Icon name={lead} size={21} /></span>)}
      <span className="copy">
        {bold ? <b>{label}</b> : label}
        {sub && <span className="sub">{sub}</span>}
      </span>
      {tail && <span className="chev"><Icon name={tail} size={17} /></span>}
    </>
  );
  if (to) return <Link className="listrow" to={to} state={state} {...rest}>{body}</Link>;
  if (href) return <a className="listrow" href={href} {...rest}>{body}</a>;
  return <button type="button" className="listrow" {...rest}>{body}</button>;
}

/** A list line with a picture on the left (people, doctors). */
export function PersonRow({ name, sub, tail = 'chev', to, state, ...rest }) {
  const body = (
    <>
      <span className="avatar"><Icon name="user" size={24} /></span>
      <span className="person-info"><b>{name}</b>{sub && <span>{sub}</span>}</span>
      <Icon name={tail} size={17} />
    </>
  );
  return to
    ? <Link className="listrow person" to={to} state={state} {...rest}>{body}</Link>
    : <button type="button" className="listrow person" {...rest}>{body}</button>;
}

/** Who or what a screen is about. `heading` makes the name the page's title. */
export function PersonTop({ name, sub, icon = 'user', photo, large = false, heading = false }) {
  const Name = heading ? 'h1' : 'b';
  return (
    <div className="person profiletop">
      <div className={`avatar${large ? ' large' : ''}`}>{photo ? <img src={photo} alt="" /> : <Icon name={icon} size={29} />}</div>
      <div className="person-info"><Name>{name}</Name>{sub && <span>{sub}</span>}</div>
    </div>
  );
}

export function RecordRow({ title, sub, to }) {
  return (
    <Link className="record-card" to={to}>
      <span className="record-icon"><Icon name="file" size={20} /></span>
      <span className="copy"><b>{title}</b><small>{sub}</small></span>
      <Icon name="chev" size={15} />
    </Link>
  );
}

export function CheckRow({ label, sub, checked, onClick }) {
  return (
    <button type="button" className="checkrow" aria-pressed={checked} onClick={onClick}>
      <span className="tickbox">{checked && <Icon name="check" size={15} />}</span>
      <span className="copy">
        <span className={checked ? 'done-text' : undefined}>{label}</span>
        {sub && <span className="sub">{sub}</span>}
      </span>
    </button>
  );
}

export function FollowRow({ follow, title, staff = false, to }) {
  const { t, day, time } = useLang();
  const status = followStatus(follow);
  return (
    <Link className="follow-row" to={to}>
      <span className="follow-icon"><Icon name={staff ? 'user' : 'calendar'} size={22} /></span>
      <span className="copy"><b>{title}</b><span className="sub">{day(follow.date)} · {time(follow.time)}</span></span>
      <span className={`plain-status${status === 'Overdue' ? ' overdue' : ''}`}>{t(status)}</span>
      <Icon name="chev" size={15} />
    </Link>
  );
}

/** Whose records are on screen; opens Family to change it. */
export function PersonContext() {
  const { t } = useLang();
  const { care } = useCare();
  return (
    <Link className="person-context" to="/family">
      <Icon name="users" size={18} /><span>{t(personOf(care).name)}</span><Icon name="chev" size={15} />
    </Link>
  );
}

/* ---------- choices ---------- */
export function Choice({ label, active, ...rest }) {
  return (
    <button type="button" className={`choice${active ? ' active' : ''}`} aria-pressed={active} {...rest}>
      <span>{label}</span><span className="radio" />
    </button>
  );
}

/** An on/off switch with its label. `alert` uses the slightly taller voice-alert line. */
export function Toggle({ label, on, onChange, disabled = false, alert = false }) {
  // The words work like the switch, which is small to hit on its own.
  const onLine = (e) => { if (!disabled && !e.target.closest('button')) onChange(!on); };
  return (
    <div className={`switchline${alert ? ' alert-setting' : ''}`} onClick={onLine}>
      <span className={alert ? 'alert-label' : undefined}>{label}</span>
      <button
        type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
        className={`toggle${on ? ' on' : ''}`} onClick={() => onChange(!on)}
      />
    </div>
  );
}

/* ---------- forms ---------- */
/** Over a form that opened with what was typed before and not saved. */
export function DraftLine({ onClear }) {
  const { t } = useLang();
  return (
    <p className="mutedline">
      {t('This was not saved last time.')} <button type="button" className="inline-link" onClick={onClear}>{t('Start again')}</button>
    </p>
  );
}

export function SearchBar({ label, value, onChange, onSubmit }) {
  return (
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}>
      <Icon name="search" size={20} />
      <input
        autoComplete="off" enterKeyHint="search" aria-label={label} placeholder={label}
        value={value} onChange={(e) => onChange(e.target.value)}
      />
    </form>
  );
}

export function FilterButton({ label, name, onClick }) {
  return (
    <button type="button" className="filter" aria-label={`${name}: ${label}`} aria-haspopup="dialog" onClick={onClick}>
      <span>{label}</span><Icon name="down" size={15} />
    </button>
  );
}

/** A labelled input. Pass `as="textarea"` or `as="select"` with <option> children for the other kinds. `action`: a small button inside the box. */
export function Field({ label, as: As = 'input', hint, action, className = '', children, ...rest }) {
  const id = useId();
  const box = <As id={id} {...(As === 'textarea' ? { rows: 2 } : {})} {...rest}>{children}</As>;
  return (
    <div className={`field ${As === 'input' ? '' : 'new-field'} ${className}`.replace(/\s+/g, ' ').trim()}>
      <label htmlFor={id}>{label}</label>
      {action ? <div className="with-button">{box}{action}</div> : box}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function PasswordField({ label, hint, ...rest }) {
  const id = useId();
  const { t } = useLang();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="with-button">
        <input id={id} type={shown ? 'text' : 'password'} {...rest} />
        <IconButton name={shown ? 'eyeOff' : 'eye'} size={20} label={shown ? t('Hide password') : t('Show password')} onClick={() => setShown((s) => !s)} />
      </div>
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
