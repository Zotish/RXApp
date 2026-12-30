/* eslint-disable react-refresh/only-export-components, react-hooks/refs */
/* The voice assistant. It listens, hands what it heard to understand.js, carries the answer out, and says one short
   line back, which is also shown on the screen.

   The recogniser is the browser's own (Chrome's): it needs a connection, hears one sentence at a time and is started
   again after each. It is stopped while the app talks, so the app never hears itself. Voice has its own language,
   Bangla unless the person chooses English: Veda is for Bangladesh, and many people who read English screens speak Bangla. */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { firstAidGuides } from '../data/firstAidGuides.js';
import { agesAvailableFor, getLocalized } from '../data/medicalData.js';
import useChooseLanguage from '../features/account/useChooseLanguage.js';
import { bodyArea } from '../features/conditions/bodyAreas.js';
import { ageLabel, conditionById, conditionKey, conditionName } from '../features/conditions/conditionSearch.js';
import { useClinicContent } from '../features/content/useClinicContent.js';
import { doctorTypeShort, kindOfDoctor } from '../features/doctors/doctorTypes.js';
import { doctorsNamed } from '../features/doctors/spoken.js';
import { knownDoctors } from '../features/doctors/useDoctors';
import { boxToWriteIn, controlFor, valueFor } from '../features/voice/controls.js';
import { DEEDS, afterWriting } from '../features/voice/deeds.js';
import { nameTold, takesAName } from '../features/voice/forms.js';
import { reply } from '../features/voice/replies.js';
import { formError, closeSheet, goBack, lookAtScreen, openSheetTitle, screenText, screenTitle, scrollScreen, tap, textBehind, toastText, write } from '../features/voice/screen.js';
import { dayAheadSaid, timeSaid, weekdaySaid } from '../features/voice/times.js';
import { pickHeard, placeOf, understand } from '../features/voice/understand.js';
import { formatDay, formatTime, translate } from '../i18n/translate.js';

const VoiceContext = createContext(null);

const LANGUAGE_KEY = 'veda_voice_language';
const readVoiceLanguage = () => {
  try { return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'bn'; } catch { return 'bn'; }
};

/* Voice turns itself off after this long with nothing understood, so the microphone is not left open by mistake.
   Longer on a first-aid guide: between two steps a person may be busy with their hands for minutes. */
const QUIET_MS = 3 * 60_000;
const QUIET_ON_A_GUIDE_MS = 10 * 60_000;
/* "I didn't get that" is said this many times in a row and then only shown: by then it is other people talking, or a television. */
const SAID_WHEN_LOST = 2;

/* The questions the assistant asks itself and waits on, and what counts as an answer to each. */
const ANSWERS = {
  logout: ['logout-yes', 'logout-no'], language: ['language'], age: ['age', 'age-child', 'age-unclear'],
  tap: ['tap-yes', 'tap-no'], write: ['write', 'write-no', 'remind'], time: ['remind', 'write-no'], gone: ['line-gone', 'no-line', 'write-no'],
};
/* What the talk is about goes on for this long: "ar calcium dupur 2 tay" a minute after a reminder is one more reminder.
   These leave it as it is; anything else the person asks for ends it. */
const TOPIC_MS = 3 * 60_000;
const SAME_TOPIC = ['tap-yes', 'tap-no', 'write', 'write-no', 'fill', 'repeat', 'read', 'scroll', 'help', 'back', 'close'];
/* The recogniser first reaches its server, and reports nothing until it has. On a slow connection that takes long, or
   never happens: after this long the person is told, and it is tried again; after a few tries voice turns itself off
   and says why. Without this the microphone looks on and nothing is heard, with no word of explanation. */
const SLOW_START_MS = 7000;
const SLOW_TRIES = 4;
/* "Connecting…" is shown only when it takes longer than this: between two sentences the recogniser starts again in a blink. */
const SHOW_STARTING_MS = 900;
/* A network error of the recogniser is tried again this many times before voice gives up: one hiccup is not "no internet". */
const NET_RETRIES = 2;
/* After the app has spoken, how soon it listens again. */
const LISTEN_AFTER_SPEECH_MS = 150;
/* How long the app waits for a screen it has just opened to be there, before it does the next thing on it. */
const SCREEN_OPENS_MS = 2500;
/* How long the app waits to see what a tap did (a message, another screen, a sheet) before it says so. */
const AFTER_A_TAP_MS = 450;
/* How long a form takes to draw what it was told, before its button is tapped. */
const REDRAWN_MS = 120;
/* How much of a screen is read aloud at once: the microphone is off meanwhile. */
const READ_AT_ONCE = 380;
/* Why a box could not be written in (controls.js valueFor), as the line that says so. */
const NOT_WRITTEN = { typed: 'fieldTyped', time: 'notATime', date: 'notADate', number: 'notANumber', choice: 'notAChoice' };
/* The screens that ask their own question when they open, and the line for each (replies.js). */
const PLACE_LINES = { symptoms: 'symptoms', 'first-aid': 'firstAid', hospitals: 'hospitals', doctors: 'doctors', body: 'body' };
/* A screen is "the same" for the assistant while its condition and age are: only then is its question not asked again. */
const keyOf = (address) => {
  const [path, search = ''] = address.split('?');
  const params = new URLSearchParams(search);
  return `${path}|${params.get('id') || ''}|${params.get('age') || ''}`;
};

/** Whether the phone can say this language aloud. An empty list means the browser has not told yet: then it is tried. */
const hasVoice = (language) => {
  try {
    const voices = window.speechSynthesis.getVoices();
    return !voices.length || voices.some((voice) => voice.lang.toLowerCase().startsWith(language));
  } catch { return true; }
};
/** Whether the phone is still asking the person to allow the microphone. Browsers that cannot tell are taken as "no". */
const askingForTheMic = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'prompt'; } catch { return false; } };
const recogniser = () => window.SpeechRecognition || window.webkitSpeechRecognition;
/* The doctors' screen fetches its list when it opens. The assistant waits a moment for it before it speaks, so that
   it does not ask "what kind of doctor?" or say "showing…" when there are none. `then` gets the list, or null when
   it has not come in time. */
const DOCTORS_WAIT_MS = 1500;
const DOCTORS_NEEDED_MS = 5000; // when the answer is about the doctors themselves (a fee, a booking)
function whenDoctorsKnown(then, ms = DOCTORS_WAIT_MS) {
  const until = Date.now() + ms;
  const look = () => {
    const doctors = knownDoctors();
    if (doctors || Date.now() >= until) then(doctors);
    else setTimeout(look, 150);
  };
  look();
}
const tell = (name, detail = {}) => { window.dispatchEvent(new CustomEvent(name, { detail })); return detail; };

export function VoiceProvider({ children }) {
  const [voiceEnabled, setVoiceEnabledState] = useState(false);
  const [speaking, setSpeakingState] = useState(false);
  const [listening, setListeningState] = useState(false);
  const [starting, setStarting] = useState(false); // the recogniser has been started and has not answered yet
  const [heard, setHeard] = useState(''); // the last thing the person said
  const [said, setSaidState] = useState(''); // the last thing the app answered
  const [notice, setNotice] = useState(''); // why voice turned itself off; it stays until voice is turned on again
  const [voiceLanguage, setVoiceLanguageState] = useState(readVoiceLanguage);
  const [calling, setCalling] = useState(false); // the "Call 999" sheet

  const enabledRef = useRef(false);
  const speakingRef = useRef(false);
  const listeningRef = useRef(false);
  const languageRef = useRef(voiceLanguage);
  const recognitionRef = useRef(null);
  const turnRef = useRef(0); // which sentence the app is saying: one that was cut off must not end the next
  const saidRef = useRef('');
  const heardRef = useRef(''); // the last thing the person said, as it was acted on
  const askedRef = useRef(null); // 'logout' | 'language' | 'age' | 'tap' | 'write': a question of the assistant's own that waits for its answer
  const askedLineRef = useRef(''); // that question, to ask it again after a word that answers nothing
  const askedAtRef = useRef(0); // when it was asked
  const movedRef = useRef(0); // when another screen last opened
  const childAgeRef = useRef(''); // for the question "a child or an adult?": the children's age that was heard
  const pendingRef = useRef(null); // for "really tap this?" and "what goes into this box?": the button or the box
  const topicRef = useRef(null); // what the talk is about: { kind: 'remind', at }
  const readingRef = useRef({ of: '', lines: [], at: 0 }); // a screen being read aloud, and how far
  const waitingRef = useRef(null); // the sign-up form asked for a name itself: the function that takes it
  const activeRef = useRef(0); // when something was last understood
  const lostRef = useRef(0); // how many times in a row nothing was understood
  const failsRef = useRef(0); // how many times in a row the recogniser failed
  const netFailsRef = useRef(0); // how many times in a row it failed for the network
  const slowRef = useRef(0); // the timer that waits for the recogniser to start
  const startingRef = useRef(0); // the timer that shows "connecting"
  const slowTriesRef = useRef(0); // how many times in a row it did not start in time
  const announcedRef = useRef(''); // the screen whose question has been asked
  const handlers = useRef({}); // the latest of what the recogniser's events call, so they always see the current screen

  const navigate = useNavigate();
  const location = useLocation();
  const clinic = useClinicContent();
  const chooseLanguage = useChooseLanguage();

  const setEnabled = (on) => { enabledRef.current = on; setVoiceEnabledState(on); };
  const setSpeaking = (on) => { speakingRef.current = on; setSpeakingState(on); };
  const setListening = (on) => { listeningRef.current = on; setListeningState(on); };
  const show = (text) => { saidRef.current = text; setSaidState(text); };

  /* ---------- hearing ---------- */
  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onstart = null;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      try { recognition.abort(); } catch { /* it may already have stopped */ }
    }
    clearTimeout(slowRef.current);
    setStarting(false);
    setListening(false);
  }, []);

  const listen = useCallback(() => {
    const Recognition = recogniser();
    if (!Recognition || speakingRef.current) return; // never while the app is talking
    stopListening();
    const recognition = new Recognition();
    recognition.lang = languageRef.current === 'bn' ? 'bn-BD' : 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.onstart = () => { clearTimeout(slowRef.current); slowTriesRef.current = 0; setStarting(false); setListening(true); };
    recognition.onresult = (event) => handlers.current.result(event);
    recognition.onerror = (event) => { clearTimeout(slowRef.current); setStarting(false); handlers.current.error(event); };
    recognition.onend = () => { clearTimeout(slowRef.current); setStarting(false); setListening(false); handlers.current.ended(); };
    recognitionRef.current = recognition;
    clearTimeout(startingRef.current);
    if (slowTriesRef.current > 0) setStarting(true); // trying again after a slow start: it goes on saying so, without a blink of "tap the microphone"
    startingRef.current = setTimeout(() => { if (recognitionRef.current === recognition && !listeningRef.current) setStarting(true); }, SHOW_STARTING_MS);
    slowRef.current = setTimeout(() => handlers.current.slow(recognition), SLOW_START_MS);
    try { recognition.start(); } catch { clearTimeout(slowRef.current); setStarting(false); setListening(false); }
  }, [stopListening]);

  const listenSoon = useCallback((ms) => {
    setTimeout(() => { if (enabledRef.current && !speakingRef.current && !listeningRef.current) listen(); }, ms);
  }, [listen]);

  /* ---------- speaking ---------- */
  /** Shows a line and says it. Listening starts again when it is over, if voice is on. */
  const speakAloud = useCallback((text) => new Promise((resolve) => {
    show(text);
    stopListening();
    turnRef.current += 1;
    const turn = turnRef.current;
    const finish = () => {
      if (turn === turnRef.current) { setSpeaking(false); if (enabledRef.current) listenSoon(LISTEN_AFTER_SPEECH_MS); }
      resolve();
    };
    const language = /[\u0980-\u09ff]/.test(text) ? 'bn' : 'en';
    const synth = window.speechSynthesis;
    // A phone with no voice for the language: the words are on the screen, and the microphone is not kept waiting.
    if (!synth || !('SpeechSynthesisUtterance' in window) || !hasVoice(language)) { setTimeout(finish, 300); return; }
    try { synth.cancel(); } catch { /* nothing was being said */ }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    utterance.rate = 0.95;
    // Some phones never report the end of a sentence, and some never begin one: neither may keep the microphone off.
    const tooLong = setTimeout(finish, Math.max(3000, text.length * 120));
    const neverBegan = setTimeout(() => { if (!synth.speaking && !synth.pending) finish(); }, 2000);
    const over = () => { clearTimeout(tooLong); clearTimeout(neverBegan); finish(); };
    utterance.onend = over;
    utterance.onerror = over;
    setSpeaking(true); // at once, so that listening cannot begin before the first word
    synth.speak(utterance);
  }), [listenSoon, stopListening]);
  const speak = speakAloud;

  const stopSpeaking = useCallback(() => {
    turnRef.current += 1;
    try { window.speechSynthesis?.cancel(); } catch { /* speech may be unavailable */ }
    setSpeaking(false);
  }, []);

  /** An answer: said aloud while voice is on, only shown for a typed command while it is off. */
  const respond = (text) => {
    if (enabledRef.current) return speak(text);
    show(text);
    return Promise.resolve();
  };

  /* ---------- on and off ---------- */
  /** `why`: a line of replies.js when voice turns itself off ('offline', 'micBlocked', 'quiet'…). It is shown, and said unless it was silence. */
  const turnOff = useCallback((why = '') => {
    setEnabled(false);
    stopListening();
    stopSpeaking();
    askedRef.current = null;
    pendingRef.current = null;
    waitingRef.current = null;
    if (!why) return;
    const line = reply(why, languageRef.current);
    setNotice(line);
    // Silence is not answered aloud. The last question goes from the screen too, or it would look as if it were still being asked.
    if (why === 'quiet') { show(''); setHeard(''); } else speak(line);
  }, [speak, stopListening, stopSpeaking]);

  const toggleVoice = useCallback(() => {
    if (enabledRef.current) { turnOff(); return; }
    if (!recogniser()) return;
    setNotice('');
    setHeard('');
    // The recogniser sends the sound to a server: without a connection it would only fail again and again.
    if (navigator.onLine === false) { const line = reply('offline', languageRef.current); setNotice(line); speak(line); return; }
    setEnabled(true);
    activeRef.current = Date.now();
    lostRef.current = 0;
    failsRef.current = 0;
    netFailsRef.current = 0;
    slowTriesRef.current = 0;
    // A phone lets a page speak only after a tap. This tap is the one: a sentence with no sound in it opens the way
    // for every answer that follows.
    try { const quiet = new SpeechSynthesisUtterance(' '); quiet.volume = 0; window.speechSynthesis.speak(quiet); } catch { /* no speech on this phone: the answers are shown */ }
    // The person tapped the microphone to speak, so the app listens at once. Its question is on the screen, not said:
    // while the app talks it cannot hear, and the first sentence used to be lost to that.
    handlers.current.announce(true, true);
  }, [speak, turnOff]);

  const setVoiceLanguage = useCallback((language) => {
    const next = language === 'en' ? 'en' : 'bn';
    languageRef.current = next;
    setVoiceLanguageState(next);
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* kept until the app is closed */ }
    if (listeningRef.current) listen(); // the next sentence is heard in the new language
  }, [listen]);

  /* ---------- what was meant, carried out ---------- */
  /** Where the person is and what is in front of them, read once for each thing they say. */
  const where = () => {
    const screen = lookAtScreen();
    // A question belongs to the screen it was asked on. Once the person has moved on by hand, a "yes" is no answer to it any more.
    if (askedRef.current && movedRef.current - askedAtRef.current > AFTER_A_TAP_MS) { askedRef.current = null; pendingRef.current = null; }
    const asked = askedRef.current;
    const waiting = pendingRef.current?.names && ['tap', 'write'].includes(asked) ? pendingRef.current : null;
    return {
      path: location.pathname, search: location.search, asked, added: clinic.conditions, guides: clinic.guides, screen,
      doctors: knownDoctors() || [], sheetTitle: openSheetTitle(), behind: screen.sheet ? textBehind() : '',
      topic: topicRef.current && Date.now() - topicRef.current.at < TOPIC_MS ? topicRef.current : null,
      // "Really tap this?": naming it again is a yes. "What goes into this box?": which box that is.
      pending: waiting && { names: waiting.names, index: asked === 'write' ? screen.fields.findIndex((field) => field.el === waiting.el) : -1 },
    };
  };
  const here = `${location.pathname}${location.search}`;
  const addressNow = () => `${window.location.pathname}${window.location.search}`;
  /** Whether the screen that is open now says its own line when it opens (the effect below), so nothing is said on top of it. */
  const speaksForItself = () => {
    const place = placeOf({ path: window.location.pathname, search: window.location.search });
    return window.location.pathname === '/login' || (place !== 'menu' && place !== 'hospital');
  };
  /** Asks something and waits for its answer. */
  const ask = (about, line) => { askedRef.current = about; askedAtRef.current = Date.now(); askedLineRef.current = line; return respond(line); };
  const forget = () => { askedRef.current = null; pendingRef.current = null; };

  /** A name said back as the answer: "পরিবার।". One that ends a sentence itself ("ইতিহাস মুছবেন?") is said as it is. */
  const named = (name) => (/[?!।.]$/.test(name) ? name : reply('tapped', languageRef.current, { name }));

  /** Taps something for the person, then says what came of it: the app's own message, the screen or sheet that opened, or its name. */
  const press = (control) => {
    const language = languageRef.current;
    const from = addressNow();
    const sheet = openSheetTitle();
    const messageBefore = toastText(); // a message of an earlier tap may still be up: only a new one answers this tap
    tap(control.el);
    setTimeout(() => {
      const message = toastText();
      const state = control.kind === 'switch' ? 'aria-checked' : 'aria-pressed';
      if (message && message !== messageBefore) respond(message);
      else if (addressNow() !== from) {
        // Home asks what the person needs; a screen with its own question asks it itself; any other is named.
        if (window.location.pathname === '/') respond(reply('menu', language));
        else if (!speaksForItself()) respond(named(screenTitle() || control.name));
        // The same screen under another address (its tab tapped while a kind of doctor was chosen): to the assistant
        // nothing has opened, so the screen will not ask by itself. Its tab gets the question again, anything else its name.
        else if (keyOf(addressNow()) === keyOf(from)) { if (control.kind === 'link') handlers.current.announce(true); else respond(named(control.name)); }
      }
      else if (openSheetTitle() && openSheetTitle() !== sheet) respond(named(openSheetTitle()));
      else if (control.kind === 'button' && formError()) respond(formError()); // "write something first": why the button did nothing
      else if ((control.kind === 'switch' || control.kind === 'check') && control.el.isConnected) {
        const on = control.el.getAttribute(state) === 'true';
        respond(reply(control.kind === 'switch' ? (on ? 'switchedOn' : 'switchedOff') : (on ? 'checked' : 'unchecked'), language, { name: control.name }));
      } else if (control.kind === 'link' && speaksForItself()) handlers.current.announce(true); // the screen that is already open: its question again
      else respond(named(control.name));
    }, AFTER_A_TAP_MS);
  };

  /** Writes what was said into a box, as the kind of value the box takes. Returns the line that says so, or why it was not written. `more`: it is added to what the box already has. */
  const put = (field, said, { more = false } = {}) => {
    const language = languageRef.current;
    if (field.disabled) return reply('cannotUse', language, { name: field.name });
    const made = valueFor(field, (takesAName(field) && nameTold(said)) || said);
    if (made.why) return reply(NOT_WRITTEN[made.why], language, { name: field.name, choices: field.options.slice(0, 6).map((option) => option.names[0]).join(', ') });
    // What is dictated is added to a note; a box of one line is replaced, also when it came with something in it.
    const before = more && field.type === 'textarea' ? field.el.value.trim() : '';
    write(field.el, before ? `${before} ${made.value}` : made.value);
    const shown = field.type === 'date' ? formatDay(made.value, language) : field.type === 'time' ? formatTime(made.value, language) : made.shown || made.value;
    return reply('filled', language, { name: field.name, value: shown });
  };
  /** Turns a switch on or off, and says how it stands. */
  const flip = (control, wanted) => {
    const isOn = () => control.el.getAttribute('aria-checked') === 'true';
    const say = (key) => respond(reply(key, languageRef.current, { name: control.name }));
    if (control.disabled) { say('cannotUse'); return; }
    if (isOn() !== wanted) tap(control.el);
    setTimeout(() => {
      // Some switches ask the phone for a permission, and a phone gives that only to a finger.
      if (control.el.isConnected) say(isOn() !== wanted ? 'tapYourself' : wanted ? 'switchedOn' : 'switchedOff');
    }, AFTER_A_TAP_MS);
  };
  /** The index of the box that has the cursor, for "write …" with no box named. */
  const focusedBox = (fields) => fields.findIndex((field) => field.el === document.activeElement);
  /** Does `then` once the screen at `path` is open and has something on it, or gives up quietly. */
  const onceOpen = (path, then) => {
    const until = Date.now() + SCREEN_OPENS_MS;
    const look = () => {
      const there = window.location.pathname === path.split('?')[0];
      const screen = there ? lookAtScreen() : null;
      if (screen && (screen.controls.length || screen.fields.length) && document.querySelector('.screen')) { setTimeout(() => then(lookAtScreen()), 250); return; }
      if (Date.now() < until) setTimeout(look, 120);
    };
    setTimeout(look, 150);
  };
  const conditionOnScreen = () => (location.pathname === '/symptom-checker' ? conditionById(new URLSearchParams(location.search).get('id')) : null);
  /** Goes to a screen whose line the assistant says itself, so the screen's own question is not asked on top of it. */
  const go = (to, options) => { announcedRef.current = keyOf(to); if (to !== addressNow()) navigate(to, options); };

  /** A first-aid guide just opened: its name and its first step, which is what the person needs to hear. "Next" reads on from there. */
  const guideLine = (guide, language) => {
    const name = getLocalized(guide, 'title', language);
    const first = getLocalized(guide, 'steps', language)?.[0];
    if (!first) return reply('guide', language, { name });
    return `${name}${language === 'bn' ? '।' : '.'} ${translate('Step {n}: {text}', language, { n: 1, text: first })}`;
  };

  /** Opens a condition: its guidance when the age is known and Veda has it, otherwise the age question. `named`: it was just named, so its name is said. */
  const openCondition = (condition, age, named, also = null) => {
    const language = languageRef.current;
    const name = conditionName(condition, language);
    const key = conditionKey(condition);
    if (!conditionById(key)) { // one the clinic added: it is found on the search screen
      go(`/symptom-checker?q=${encodeURIComponent(name)}`);
      return respond(reply('search', language, { words: name }));
    }
    const ages = agesAvailableFor(condition);
    if (ages.includes(age)) {
      go(`/symptom-checker?id=${encodeURIComponent(key)}&age=${age}`);
      const line = reply('guidance', language, { name, age: ageLabel(age, language) });
      return respond(also ? `${line} ${reply('thenSay', language, { also: conditionName(also, language) })}` : line);
    }
    go(`/symptom-checker?id=${encodeURIComponent(key)}`);
    const line = age === 'which-child' ? 'whichChild' : age === 'which-baby' ? 'whichBaby' : age === 'newborn' ? 'newborn' : age ? 'noGuidanceForAge' : '';
    if (!line && named && also) return respond(reply('ageAndThen', language, { name, also: conditionName(also, language) }));
    if (!line) return respond(reply(named ? 'age' : 'noAge', language, { name }));
    const about = reply(line, language, { ages: ages.map((id) => ageLabel(id, language)).join(', ') });
    return respond(named ? `${name}${language === 'bn' ? '।' : '.'} ${about}` : about);
  };

  /** "সকাল ৮:০০ ও রাত ৯:০০". */
  const timesShown = (times, language) => {
    const shown = times.map((time) => formatTime(time, language));
    return shown.length < 2 ? shown.join('') : `${shown.slice(0, -1).join(', ')} ${language === 'bn' ? 'ও' : 'and'} ${shown.at(-1)}`;
  };
  /**
   * "Remind me to take Napa at 8": the reminder form is opened and filled, and asks for what is missing. The person is asked
   * before it is saved, because a time that was misheard is worse than one more "yes", unless they said "save it" themselves.
   * `before`: what is said first, about the reminder before this one.
   */
  const remind = (action, before = '') => {
    const language = languageRef.current;
    const about = ({ name, times }) => ({ name, time: timesShown(times, language) });
    const fillIn = () => {
      const { now, kept } = tell('voice-reminder', { name: action.name, times: action.times, also: action.also, instead: action.instead });
      if (!now) return; // the form did not open
      const start = kept ? `${reply('remindSaved', language, about(kept))} ` : before ? `${before} ` : '';
      if (!now.name) { ask('write', start + reply(now.times.length ? 'remindWhat' : 'remindWhatFor', language, about(now))); return; }
      if (!now.times.length) { ask('time', start + reply('remindWhen', language, about(now))); return; }
      const done = () => {
        const line = reply('remindSaved', language, about(now));
        const [next, ...more] = action.more || [];
        // "কমেট সকাল আটটায় আর নাপা রাত নয়টায়": the second one of the sentence, now that the first is saved.
        if (next) remind({ ...next, more, save: action.save }, line); else respond(line);
      };
      setTimeout(() => {
        const { controls } = lookAtScreen();
        const save = controlFor('save', controls, '');
        if (!save) return;
        if (action.save) { forget(); tap(controls[save.index].el); setTimeout(done, AFTER_A_TAP_MS); return; }
        pendingRef.current = { ...controls[save.index], done };
        ask('tap', `${start}${action.long ? `${reply('remindNoEnd', language)} ` : ''}${reply('remindAsk', language, about(now))}`);
      }, REDRAWN_MS);
    };
    if (window.location.pathname === '/reminders/new') { fillIn(); return; }
    // The list is what the form goes back to once the reminder is saved: there the person sees it.
    if (!window.location.pathname.startsWith('/reminders')) go('/reminders');
    go('/reminders/new');
    onceOpen('/reminders/new', fillIn);
  };

  /** Carries out what understand.js made of the words. `on`: where they were said (`where()`). Returns the kind, so a typed command can say when nothing was understood. */
  const act = (action, { typed = false, follow = false, on = where() } = {}) => {
    const language = languageRef.current;
    const say = (key, values) => respond(reply(key, language, values));
    const place = placeOf(on);
    const onDoctors = location.pathname === '/teleconsultation';

    /* Nothing understood: the line for this screen. A typed command gets a toast instead (VoiceControl). */
    const lost = (key) => {
      if (follow) return; // the second half of a sentence that the first half already answered
      lostRef.current += 1;
      const beyond = on.topic?.kind === 'beyond' && key !== 'thanks' && key !== 'greeting' ? on.topic.line : '';
      const line = reply(beyond || key, language);
      // A typed command is answered in writing, like a spoken one: a bare "not understood" tells the person nothing.
      if (typed || lostRef.current > SAID_WHEN_LOST) show(line); else respond(line);
    };
    const nothing = () => lost({ age: 'noAge', 'first-aid': 'firstAidUnknown', hospitals: 'hospitalsUnknown', body: 'bodyUnknown' }[place] || 'nothing');

    /** What the screen says. "Read on" (`more`) goes on where the last reading stopped, as long as the same screen is open. */
    const readOut = (more = false) => {
      if (!more || readingRef.current.of !== addressNow()) readingRef.current = { of: addressNow(), lines: screenText(), at: 0 };
      const reading = readingRef.current;
      let text = '';
      while (reading.at < reading.lines.length && (!text || text.length + reading.lines[reading.at].length <= READ_AT_ONCE)) {
        const line = reading.lines[reading.at];
        text += `${line}${/[।.!?:,]$/.test(line) ? '' : /[\u0980-\u09ff]/.test(line) ? '।' : '.'} `;
        reading.at += 1;
      }
      if (!text) say(more && reading.lines.length ? 'readEnd' : 'nothingToRead');
      else respond(reading.at < reading.lines.length ? `${text}${reply('readOn', language)}` : text.trim());
    };

    /** What deeds.js works with. */
    const kit = {
      language, on, say, respond, ask, nothing, go, press, put, flip, onceOpen, tell, named, speaksForItself, addressNow,
      follow: (text) => handlers.current.follow(text),
      wait: (control) => { pendingRef.current = control; },
      later: (then) => setTimeout(then, AFTER_A_TAP_MS),
      /** The doctors, or [] when Veda has none. Only the doctors' screens load them, so elsewhere that screen is opened first. */
      withDoctors: (then) => {
        if (!knownDoctors() && !location.pathname.startsWith('/teleconsultation')) go('/teleconsultation');
        whenDoctorsKnown((doctors) => { if (doctors) then(doctors); else say('doctorsNotLoaded'); }, DOCTORS_NEEDED_MS);
      },
      contact: import.meta.env.VITE_SUPPORT_CONTACT || '',
      /** What the talk was about until now, and what it is about from here on: the doctor whose fee was asked, so that "the last time tomorrow" is that doctor's. */
      talk: on.topic || null,
      about: (topic) => { topicRef.current = { ...topicRef.current, ...topic, at: Date.now() }; },
    };

    const unclear = action.kind === 'nothing' || action.kind === 'chat';
    // A question that waits ("log out?") is asked again after a word that answers nothing, and dropped by a real command.
    if (askedRef.current && !ANSWERS[askedRef.current].includes(action.kind)) {
      if (unclear) { respond(askedLineRef.current); return action.kind; }
      forget();
    }
    if (!unclear) {
      activeRef.current = Date.now();
      lostRef.current = 0;
      if (action.kind === 'remind') topicRef.current = { kind: 'remind', at: Date.now() };
      // "robibar khali ase?" – "12 tar ta den": the day holds for the hour that is said next.
      else if (action.kind === 'doctor-hours' || (action.kind === 'book' && action.only)) {
        const words = action.text || action.words;
        topicRef.current = { kind: 'visit', doctor: on.topic?.doctor || '', weekday: weekdaySaid(words), date: dayAheadSaid(words), at: Date.now() };
      }
      // What is told further about something Veda has nothing for gets the same answer, and not "I didn't get that".
      else if (action.kind === 'hospital-near' && !action.about) topicRef.current = { kind: 'nearest', clinic: Boolean(action.clinic), at: Date.now() }; // named next: "the first one, phone it"
      else if (action.kind === 'not-in-veda') topicRef.current = { kind: 'beyond', line: action.urgent ? 'notInVedaUrgent' : 'notInVeda', at: Date.now() };
      else if (!SAME_TOPIC.includes(action.kind)) topicRef.current = null;
    }

    switch (action.kind) {
      case 'stop': { const line = reply('stop', language); turnOff(); speak(line); break; }
      case 'emergency': setCalling(true); say('call'); break;
      case 'repeat': if (saidRef.current) respond(saidRef.current); else say('nothingToRepeat'); break;
      case 'help': say('help'); break;
      case 'menu': say('menu'); break;
      // The page that is asked for is open. One with a question of its own asks it again; any other is read out.
      case 'here':
        if (on.path !== '/' && !PLACE_LINES[place] && place !== 'guide' && !conditionOnScreen()) readOut(); else handlers.current.announce(true);
        break;

      case 'ask-language':
        // Typed while voice is off: the Language screen answers it better than a question in writing.
        if (typed && !enabledRef.current) go('/profile/language');
        else ask('language', reply('languageAsk', language));
        break;
      case 'language':
        askedRef.current = null;
        chooseLanguage(action.language); // the screens too: "change the language" means all of it
        setVoiceLanguage(action.language);
        respond(reply('languageSet', action.language));
        break;
      case 'logout':
        if (!localStorage.getItem('veda_token')) say('notSignedIn');
        else ask('logout', reply('logoutAsk', language));
        break;
      case 'logout-yes': { askedRef.current = null; const line = reply('logoutDone', language); tell('veda-logout'); speak(line); break; }
      case 'logout-no': askedRef.current = null; say('logoutNo'); break;

      case 'screen':
        if (action.path === '/') { go('/'); say('menu'); } else if (action.path === '/login' || PLACE_LINES[placeOf({ path: action.path })]) {
          // These ask their own question when they open. One that is open already (perhaps with a kind of doctor chosen) does not open again, so it is asked here.
          const open = keyOf(action.path) === keyOf(here);
          navigate(action.path, { replace: open });
          if (open) handlers.current.announce(true);
        } else { go(action.path); if (!action.then && !action.quiet) say('opened'); } // with something to do there, that is what is said
        // What was asked for on that screen, once it is open: to add something there, or the rest of the sentence.
        if (action.then) {
          onceOpen(action.path, (screen) => {
            // Never something the person has to tap themselves, or would be asked about first.
            const controls = screen.controls.filter((control) => !control.disabled && !control.byHand && !control.careful);
            const button = controlFor(action.then, controls, '');
            if (button) press(controls[button.index]); else say('opened');
          });
        } else if (action.next) {
          onceOpen(action.path, () => {
            const kind = handlers.current.follow(action.next);
            // Nothing there to do it with: an empty page says so itself ("nothing saved yet"), instead of silence.
            if (action.quiet && ['nothing', 'chat'].includes(kind)) { if (document.querySelector('.screen .empty')) readOut(); else say('opened'); }
          });
        }
        break;
      case 'condition': openCondition(action.condition, action.age, true, action.also); break;
      case 'age-mine': say('whichMine'); break;
      case 'age':
      case 'age-child': {
        const condition = conditionOnScreen();
        askedRef.current = null;
        if (condition) openCondition(condition, action.kind === 'age' ? action.age : childAgeRef.current, false); else nothing();
        break;
      }
      // The recogniser's guesses were a child's age and an adult's: the doses differ too much to take either.
      case 'age-unclear': childAgeRef.current = action.child; ask('age', reply('ageUnclear', language)); break;
      case 'temperature': say('temperature'); break;
      case 'reminder': tell('voice-set-reminder'); say('reminder'); break;
      case 'search': go(`/symptom-checker?q=${encodeURIComponent(action.words)}`); say('search', { words: action.words }); break;

      case 'guide': {
        const guide = [...firstAidGuides, ...clinic.guides].find((g) => g.id === action.id);
        go(`/first-aid/${action.id}`);
        respond(guideLine(guide, language));
        break;
      }
      case 'step': tell('voice-first-aid-step', { action: action.action, at: action.at }); break; // the guide reads the step aloud

      case 'hospital-view': go(action.view === 'list' ? '/nearby?view=list' : '/nearby', { replace: true }); say(action.view === 'list' ? 'hospitalList' : 'hospitalMap'); break;
      case 'directions':
        if (place !== 'hospital' && location.pathname !== '/nearby') go('/nearby');
        say('directionsHow');
        break;

      case 'doctor-kind': {
        tell('voice-doctor-filter'); // the screen drops what was typed or chosen before
        go(action.id ? `/teleconsultation?type=${action.id}` : '/teleconsultation', { replace: onDoctors });
        const name = doctorTypeShort(action.id, language);
        // Only what is true is said: that kind is shown, there is none of it, or Veda has no doctors at all yet.
        whenDoctorsKnown((doctors) => {
          if (doctors && !doctors.length) say('doctorsNone');
          else if (action.near) say('factOnlyVideo'); // "near me": the doctors here are seen by video
          else if (!action.id) say('doctorAll');
          else if (!doctors) say('doctorKindShown', { name });
          else say(doctors.some((d) => kindOfDoctor(d) === action.id) ? 'doctorKind' : 'doctorKindNone', { name });
        });
        break;
      }
      case 'doctor-name': {
        const found = doctorsNamed(action.words, knownDoctors() || []);
        if (!found.length) { lost('doctorUnknown'); break; }
        tell('voice-doctor-filter', { ids: found.map((d) => d.id) });
        go('/teleconsultation', { replace: true });
        say(found.length === 1 ? 'doctorNamed' : 'doctorSeveral', { name: found[0].name });
        break;
      }

      case 'body-area': tell('voice-body-area', { area: action.area }); say('bodyArea', { name: translate(bodyArea(action.area).label, language) }); break;
      case 'body-continue': tell('voice-body-continue'); break;

      /* ---------- anything on the screen (controls.js) ---------- */
      case 'tap': {
        const control = on.screen.controls[action.index];
        if (!control?.el.isConnected) nothing();
        else if (control.disabled) say('cannotUse', { name: control.name });
        else if (control.byHand) say('tapYourself', { name: control.name });
        else if (action.tick && control.el.getAttribute('aria-pressed') === 'true') say('checked', { name: control.name }); // "the first one is done": it is, already
        // Before something that deletes, sends or ends, the person is asked, as anyone tapping for them would ask. A sheet that asks it already ("Clear history?") has asked.
        else if ((control.careful || action.ask) && !(on.screen.sheet && /\?$/.test(on.sheetTitle))) { pendingRef.current = control; ask('tap', reply('tapAsk', language, { name: control.name })); } else press(control);
        break;
      }
      case 'tap-yes': {
        const control = pendingRef.current;
        forget();
        if (!control?.el.isConnected) nothing();
        else if (control.run) control.run();
        else if (control.done) { tap(control.el); setTimeout(control.done, AFTER_A_TAP_MS); } else press(control);
        break;
      }
      case 'tap-no': forget(); say('tapNo'); break;
      case 'no-line': say('noSuchLine'); break;
      case 'switch': flip(on.screen.controls[action.index], action.on); break;
      case 'fill': { const field = on.screen.fields[action.index]; afterWriting(kit, put(field, action.value), { field, value: action.value }); break; }
      // Several boxes in one sentence: each is written, and all of it is said back together.
      case 'fill-many': {
        const note = action.fills.find(({ index }) => on.screen.fields[index].type === 'textarea');
        afterWriting(kit, action.fills.map(({ index, value }) => put(on.screen.fields[index], value)).join(' '), { press: action.press !== undefined, ...(note ? { field: on.screen.fields[note.index], value: note.value } : {}) });
        break;
      }
      case 'remind': remind(action); break;
      case 'quiet': {
        const path = '/settings/voice-alerts';
        go(path);
        onceOpen(path, () => {
          const { now } = tell('voice-quiet-hours', { from: action.from, to: action.to });
          if (now) say(now.spoken ? 'quietSet' : 'quietOff', { from: formatTime(now.from, language), to: formatTime(now.to, language) });
        });
        break;
      }
      case 'focus': {
        const field = on.screen.fields[action.index];
        if (field.disabled) say('cannotUse', { name: field.name });
        else if (valueFor(field, '').why === 'typed') say('fieldTyped', { name: field.name });
        else { pendingRef.current = field; ask('write', reply('fieldAsk', language, { name: field.name })); }
        break;
      }
      case 'write': {
        const field = pendingRef.current?.el?.isConnected && pendingRef.current.type ? pendingRef.current : boxToWriteIn(on.screen.fields, focusedBox(on.screen.fields));
        forget();
        if (field) afterWriting(kit, put(field, action.value, { more: true }), { field, value: action.value }); else say('noField'); // dictation adds to a note; a box of one line is replaced
        break;
      }
      case 'write-no': forget(); say(action.of === 'gone' ? 'goneNo' : 'writeNo'); break;
      case 'back': {
        const from = addressNow();
        goBack();
        setTimeout(() => { if (addressNow() !== from && !speaksForItself() && screenTitle()) respond(named(screenTitle())); }, AFTER_A_TAP_MS);
        break;
      }
      case 'scroll': scrollScreen(action.to); break;
      case 'close': if (closeSheet()) say('closed'); else nothing(); break;
      case 'read': readOut(action.more); break;

      // Said for two conditions alike: the person says which, and that is then understood on its own.
      case 'either': { const [a, b] = action.options.map((id) => conditionName(conditionById(id), language)); say('either', { a, b }); break; }
      // A complaint Veda has nothing for. When Veda has a doctor of the kind for it, that doctor is shown.
      case 'not-in-veda': {
        if (action.urgent) { say('notInVedaUrgent'); break; }
        const doctors = knownDoctors();
        if (action.doctor && doctors?.some((d) => kindOfDoctor(d) === action.doctor)) {
          tell('voice-doctor-filter');
          go(`/teleconsultation?type=${action.doctor}`, { replace: onDoctors });
          say('notInVedaDoctor', { name: doctorTypeShort(action.doctor, language) });
        } else say('notInVeda');
        break;
      }
      case 'which-complaint': say('whichComplaint'); break;
      case 'which-trouble': say('whichTrouble'); break;
      // A time that the screen does not offer: the person hears which it does, instead of "I didn't get that".
      case 'time-not-offered': {
        const offered = on.screen.controls.filter((control) => /^\d{1,2}:\d{2}/.test(control.name) && !control.disabled).slice(0, 5).map((control) => control.name).join(', ');
        // The one that is chosen meanwhile is said too: "go on" would book that one.
        const chosen = on.screen.controls.find((control) => /^\d{1,2}:\d{2}/.test(control.name) && control.el.getAttribute('aria-pressed') === 'true')?.name;
        const line = reply('notOffered', language, { value: formatTime(timeSaid(heardRef.current) || '', language) || heardRef.current, choices: offered });
        respond(chosen ? `${line} ${reply('chosenNow', language, { chosen })}` : line);
        break;
      }

      case 'chat': lost(action.about); break;
      default: if (DEEDS[action.kind]) DEEDS[action.kind](action, kit); else nothing();
    }
    return action.kind;
  };

  /** A command that was typed, or tapped on the voice bar. Returns what was made of it ('nothing' when not understood). */
  const executeCommand = (text, options) => {
    const words = String(text || '').trim();
    if (!words) return 'nothing';
    setHeard(words);
    heardRef.current = words;
    const on = where();
    return act(understand(words, on), { ...options, on });
  };
  /** The rest of a sentence, once the screen its first half asked for is open. Nothing is said when it means nothing there. */
  handlers.current.follow = (text) => { const on = where(); return act(understand(text, on), { follow: true, on }); };

  /* ---------- the recogniser's events ---------- */
  handlers.current.result = (event) => {
    const list = event?.results?.[event.resultIndex ?? event.results.length - 1];
    const guesses = Array.from({ length: list?.length || 0 }, (_, i) => (list[i]?.transcript || '').trim()).filter(Boolean);
    if (!guesses.length) return;
    failsRef.current = 0;
    const on = where();
    const waiting = waitingRef.current;
    // The sign-up form asked for a name itself, and gets the name alone. Anything else that was said is done, and the form goes on waiting.
    const name = waiting ? nameTold(guesses[0], understand(guesses[0], on).kind) : '';
    if (name) {
      waitingRef.current = null;
      activeRef.current = Date.now();
      setHeard(guesses[0]);
      waiting(name);
      return;
    }
    const { text, action } = pickHeard(guesses, on);
    setHeard(text);
    heardRef.current = text;
    netFailsRef.current = 0;
    act(action, { on });
  };

  handlers.current.error = (event) => {
    const error = event?.error;
    if (error === 'no-speech' || error === 'aborted') return; // silence, or stopped on purpose: `ended` listens again
    // One hiccup is not "no internet": it is tried again (`ended` listens again), and the person sees why there is a pause.
    if (error === 'network') {
      netFailsRef.current += 1;
      if (netFailsRef.current > NET_RETRIES) turnOff('netLost'); else show(reply('netRetry', languageRef.current));
      return;
    }
    if (error === 'not-allowed') { turnOff('micBlocked'); return; }
    if (error === 'audio-capture') { turnOff('noMic'); return; }
    failsRef.current += 1;
    if (failsRef.current >= 3 || error === 'service-not-allowed' || error === 'language-not-supported') turnOff('broken');
  };

  /* The recogniser was started and has said nothing since: not that it listens, not that it cannot. */
  handlers.current.slow = async (recognition) => {
    const asking = await askingForTheMic();
    if (recognitionRef.current !== recognition || !enabledRef.current || listeningRef.current) return;
    // The first time, the phone asks whether the microphone may be used, and that waits for the person, not for the
    // network: stopping now would take the question away from under their finger.
    if (asking) { slowRef.current = setTimeout(() => handlers.current.slow(recognition), SLOW_START_MS); return; }
    slowTriesRef.current += 1;
    stopListening();
    if (slowTriesRef.current >= SLOW_TRIES) { turnOff('netLost'); return; }
    setStarting(true);
    const line = reply('slow', languageRef.current);
    // Said once, so that someone who is not looking knows; after that only shown, and tried again.
    if (slowTriesRef.current === 1) speak(line); else { show(line); listenSoon(300); }
  };

  handlers.current.ended = () => {
    if (!enabledRef.current || speakingRef.current) return;
    const limit = placeOf({ path: location.pathname, search: location.search }) === 'guide' ? QUIET_ON_A_GUIDE_MS : QUIET_MS;
    if (Date.now() - activeRef.current > limit) { turnOff('quiet'); return; }
    listenSoon(400);
  };

  /** Says what this screen asks. `first`: voice was just turned on, so a screen with no question of its own gets the opening one. */
  handlers.current.announce = (first = false, quiet = false) => {
    const language = languageRef.current;
    // `quiet`: the microphone was just tapped. The question is put on the screen and the app listens at once. Not on a
    // first-aid guide, where the step itself is what the person needs to hear.
    const speak = quiet ? show : speakAloud;
    const place = placeOf({ path: location.pathname, search: location.search });
    announcedRef.current = keyOf(here);
    if (location.pathname === '/login') return; // the sign-in form says its own line
    if (quiet && place !== 'guide') listenSoon(0);
    const condition = conditionOnScreen();
    if (condition) {
      const name = conditionName(condition, language);
      const age = new URLSearchParams(location.search).get('age');
      speak(age ? reply('guidance', language, { name, age: ageLabel(age, language) }) : reply('age', language, { name }));
    } else if (place === 'guide') {
      const guide = [...firstAidGuides, ...clinic.guides].find((g) => g.id === location.pathname.split('/').pop());
      if (guide) speakAloud(guideLine(guide, language)); else if (quiet) listenSoon(0);
    } else if (place === 'doctors') {
      whenDoctorsKnown((doctors) => {
        if (!enabledRef.current || window.location.pathname !== '/teleconsultation') return; // the person has moved on meanwhile
        speak(reply(doctors && !doctors.length ? 'doctorsNone' : 'doctors', language));
      });
    } else if (PLACE_LINES[place]) speak(reply(PLACE_LINES[place], language));
    else if (first) speak(reply('menu', language));
  };

  // A screen opened by a tap asks its question too. One the assistant opened itself has been answered for already.
  const screenKey = keyOf(here);
  useEffect(() => { movedRef.current = Date.now(); }, [screenKey]);
  useEffect(() => {
    if (!voiceEnabled) { announcedRef.current = screenKey; return; }
    if (announcedRef.current !== screenKey) handlers.current.announce();
  }, [screenKey, voiceEnabled]);

  useEffect(() => () => { stopSpeaking(); stopListening(); }, [stopListening, stopSpeaking]);

  /* ---------- for the screens ---------- */
  /** The microphone was tapped: listen now. */
  const startListening = useCallback(() => { activeRef.current = Date.now(); listen(); }, [listen]);

  /** A form asks for somebody's name itself and gets the name alone: listenForResponse('Your name?', (name) => …). */
  const listenForResponse = useCallback((prompt, callback) => {
    waitingRef.current = typeof callback === 'function' ? callback : null;
    return speak(prompt);
  }, [speak]);

  /** Drops a question that is waiting for its answer, when the screen that asked it closes. */
  const stopAsking = useCallback(() => { askedRef.current = null; pendingRef.current = null; waitingRef.current = null; }, []);
  const setVoiceEnabled = useCallback((on) => { if (!on) turnOff(); else if (!enabledRef.current) toggleVoice(); }, [toggleVoice, turnOff]);
  const announce = useCallback((text) => speak(text), [speak]);

  const value = {
    voiceEnabled, speaking, listening, starting, heard, said, notice, voiceLanguage, calling,
    toggleVoice, setVoiceEnabled, setVoiceLanguage, setCalling, clearNotice: () => setNotice(''),
    speak: announce, startListening, stopListening, stopSpeaking, listenForResponse, stopAsking, executeCommand,
  };

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used within VoiceProvider');
  return ctx;
}
