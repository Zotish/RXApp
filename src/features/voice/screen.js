/* What is on the screen right now, for the voice assistant: every button, link, switch and box a person could tap
   or write in, with the names they would call it by; and the few things a hand does to a screen (tap, write, scroll,
   go back). controls.js decides what was meant; this only reads the page and acts on it.

   No screen of the app is written for voice. This reads what a screen already shows, the way a screen reader does,
   so a new screen works by voice the day it is built. */
import { bothNames, isConsequential, needsAFinger } from './controls.js';

/* The assistant's own parts are not things to tap by voice, and neither is anything behind an open sheet (which is inert). */
const NOT_FOR_VOICE = '.voice-bar, .voice-top, .voice-command, .toast, [inert], [hidden], [aria-hidden="true"]';
const TAPPABLE = 'button, a[href], [role="button"], summary';
const WRITABLE = 'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, select';
const LINES = '.listrow, .checkrow, .choice, .record-card, .follow-row'; // the lines of a list, for "the first one"
const MOST = 300; // a list can be a thousand hospitals long: the first ones are what a person has seen, and a name further down is found by the search

const clean = (text) => String(text || '').replace(/\s+/g, ' ').trim();
const shown = (el) => el.getClientRects().length > 0 && !el.closest(NOT_FOR_VOICE);
const unusable = (el) => Boolean(el.disabled) || el.getAttribute('aria-disabled') === 'true';
const unique = (list) => [...new Set(list.filter(Boolean))];

/** A row's own words without its second line, its tick or its arrow: "Dr. Eva Rahman", not "Dr. Eva Rahman General medicine". */
function mainText(el) {
  const copy = el.querySelector('.copy, .person-info') || el;
  const bold = [...copy.children].find((child) => child.tagName === 'B');
  if (bold) return clean(bold.textContent);
  let text = '';
  copy.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) text += node.nodeValue;
    else if (node.nodeType === Node.ELEMENT_NODE && !node.matches('.sub, small, svg, .chev, .radio, .tickbox, .rowlead')) text += ` ${node.textContent}`;
  });
  return clean(text);
}

/** The top sheet when one is open, otherwise the whole app: only what a finger could reach. */
const layer = () => document.querySelector('.sheet[role="dialog"]') || document.querySelector('.phone') || document.body;

function controlOf(el) {
  const label = clean(el.getAttribute('aria-label'));
  const main = mainText(el);
  const whole = clean(el.textContent);
  const name = label || main || whole;
  if (!name) return null;
  const href = el.getAttribute('href') || '';
  const link = el.tagName === 'A';
  const outside = link && (/^(tel|sms|mailto):/i.test(href) || el.target === '_blank' || el.hasAttribute('download') || (/^https?:/i.test(href) && new URL(href, window.location.href).origin !== window.location.origin));
  const kind = el.getAttribute('role') === 'switch' ? 'switch' : el.hasAttribute('aria-pressed') ? 'check' : link ? 'link' : 'button';
  return {
    el, name, kind,
    names: unique([label, main, whole.length <= 80 ? whole : '']).flatMap(bothNames),
    row: el.matches(LINES),
    on: el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true', // ticked already
    disabled: unusable(el), // greyed out: it can be named, and the person is told that it cannot be used now
    // A link only goes somewhere; a button may delete, send or end something, and then the person is asked first.
    // One that only opens a window which asks ("Clear history?") needs no question before it as well.
    careful: !link && el.getAttribute('aria-haspopup') !== 'dialog' && isConsequential(name),
    byHand: outside || (!link && needsAFinger(name)),
  };
}

function fieldOf(el) {
  const label = clean((el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || el.getAttribute('aria-label') || el.getAttribute('placeholder'));
  if (!label) return null;
  const type = el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : (el.getAttribute('type') || 'text').toLowerCase();
  const options = type === 'select' ? [...el.options].filter((option) => !option.disabled).map((option) => ({ value: option.value, names: bothNames(clean(option.textContent)) })) : [];
  // What brackets add ("(optional)") is not part of what the box is called.
  return { el, name: clean(label.replace(/\([^)]*\)/g, ' ')) || label, names: bothNames(label), type, options, disabled: unusable(el) };
}

/** { controls, fields, lines, sheet }: everything on the screen that can be tapped or written in, in the order it is shown. */
export function lookAtScreen() {
  const root = layer();
  const controls = [...root.querySelectorAll(TAPPABLE)].filter(shown).slice(0, MOST).map(controlOf).filter(Boolean);
  const fields = [...root.querySelectorAll(WRITABLE)].filter(shown).map(fieldOf).filter(Boolean);
  return { controls, fields, lines: controls.filter((control) => control.row), sheet: root.matches('.sheet') };
}
export const NOTHING_ON_SCREEN = { controls: [], fields: [], lines: [], sheet: false };

/** Taps something the way a finger would: the same handler runs. */
export function tap(el) {
  el.scrollIntoView({ block: 'center' });
  el.click();
}

/** Writes into a box. React keeps its own copy of a box's value, and only learns of a change made this way. */
export function write(el, value) {
  const kind = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** The part of the screen that scrolls: the open sheet, or the first thing under the middle of the screen that has more than fits. */
function scroller() {
  const sheet = document.querySelector('.sheet[role="dialog"]');
  if (sheet) return sheet;
  const phone = (document.querySelector('.phone') || document.body).getBoundingClientRect();
  let el = document.elementFromPoint(phone.left + phone.width / 2, phone.top + phone.height / 2);
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return document.querySelector('.screen') || document.scrollingElement;
}
/** to: 'down' | 'up' | 'top' | 'bottom'. */
export function scrollScreen(to) {
  const el = scroller();
  if (to === 'top' || to === 'bottom') el.scrollTo({ top: to === 'top' ? 0 : el.scrollHeight, behavior: 'smooth' });
  else el.scrollBy({ top: (to === 'down' ? 0.8 : -0.8) * el.clientHeight, behavior: 'smooth' });
}

/** Goes back the way the arrow at the top does, or the way the phone's own back does on a screen without one. */
export function goBack() {
  const arrow = document.querySelector('.phone-header .back');
  if (arrow && shown(arrow) && !unusable(arrow)) arrow.click(); else window.history.back();
}

/** Closes the open sheet with its own close button. False when no sheet is open. */
export function closeSheet() {
  const button = document.querySelector('.sheet[role="dialog"] .inlinebar .iconbtn');
  if (button) button.click();
  return Boolean(button);
}

/** What the screen is called: its heading, or the title of the sheet on top of it. */
export function screenTitle() {
  const sheet = document.querySelector('.sheet[role="dialog"]');
  return clean(sheet ? sheet.getAttribute('aria-label') : document.querySelector('.screen h1')?.textContent);
}
/** What the form on the screen says is wrong with it, or ''. */
export const formError = () => clean(document.querySelector('.screen .form-error')?.textContent);
/** What the page behind an open window is about: its words, and what stands in its boxes. */
export const textBehind = () => { const page = document.querySelector('.screen'); return page ? clean([page.innerText, ...[...page.querySelectorAll('input:not([type="password"]), textarea')].map((el) => el.value)].join(' ')).slice(0, 1500) : ''; };
export const openSheetTitle = () => clean(document.querySelector('.sheet[role="dialog"]')?.getAttribute('aria-label'));
export const toastText = () => clean(document.querySelector('.toast')?.textContent);

/* A medicine and how it is taken, as one line: said apart, the reading could stop between the two. */
const medicineLine = (el) => [...el.querySelectorAll('b, span')].map((part) => clean(part.textContent)).filter(Boolean).join(', ');
/** The medicines on the page of a complaint, each with how it is taken. */
export const medicineLines = () => [...document.querySelectorAll('.screen .med')].filter(shown).map((el) => `${medicineLine(el)}${/[\u0980-\u09ff]/.test(el.textContent) ? '।' : '.'}`);

/** The words on the screen, to read aloud: its lines in order, without a map's numbers, its credit line, the buttons, or a line said twice. */
export function screenText() {
  const root = document.querySelector('.sheet[role="dialog"]') || document.querySelector('.screen') || document.body;
  const linesOf = (text) => String(text || '').split('\n').map(clean).filter((line) => line && !/^[\d০-৯+−\-\s·]+$/.test(line) && !line.startsWith('©'));
  const all = linesOf(root.innerText);
  // What a plain button is called is not read ("Save to history"): it is there to be tapped. The lines of a list are what the screen says.
  const buttons = new Set([...root.querySelectorAll('button, a[href]')].filter((el) => !el.matches(LINES) && !el.closest(LINES)).flatMap((el) => linesOf(el.innerText)));
  const lines = all.filter((line) => !buttons.has(line));
  // Each medicine in one piece, in the place of its name.
  const doses = [...root.querySelectorAll('.med')].filter(shown).map((el) => ({ line: medicineLine(el), parts: linesOf(el.innerText) }));
  const read = lines.flatMap((line) => {
    const dose = doses.find(({ parts }) => parts.includes(line));
    if (!dose) return [line];
    return dose.parts[0] === line ? [dose.line] : [];
  });
  return unique(read.length ? read : all);
}
