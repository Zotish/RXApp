/* eslint-disable react-refresh/only-export-components, react-hooks/refs */
/* The voice assistant. It listens, hands what it heard to understand.js, carries the answer out, and says one short
   line back, which is also shown on the screen.

   The recogniser is the browser's own (Chrome's): it needs a connection, hears one sentence at a time and is started
   again after each. It is stopped while the app talks, so the app never hears itself. Voice has its own language,
   Bangla unless the person chooses English: Veda is for Bangladesh, and many people who read English screens speak Bangla. */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DIVISIONS } from '../data/divisions.js';
import { firstAidGuides } from '../data/firstAidGuides.js';
import { agesAvailableFor, getLocalized } from '../data/medicalData.js';
import useChooseLanguage from '../features/account/useChooseLanguage.js';
import { bodyArea } from '../features/conditions/bodyAreas.js';
import { ageLabel, conditionById, conditionKey, conditionName } from '../features/conditions/conditionSearch.js';
import { useClinicContent } from '../features/content/useClinicContent.js';
import { doctorTypeShort, kindOfDoctor } from '../features/doctors/doctorTypes.js';
import { doctorsNamed } from '../features/doctors/spoken.js';
import { knownDoctors } from '../features/doctors/useDoctors';
import { chooseArea, chooseQuery, namedPlace, retryLocation, showNamed } from '../features/nearby/useHospitals.js';
import { reply } from '../features/voice/replies.js';
import { pickHeard, placeOf, understand } from '../features/voice/understand.js';
import { translate } from '../i18n/translate.js';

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

/* The questions the assistant asks itself and waits on: the line for each, and what counts as its answer. */
const QUESTIONS = { logout: 'logoutAsk', language: 'languageAsk', age: 'ageUnclear' };
const ANSWERS = { logout: ['logout-yes', 'logout-no'], language: ['language'], age: ['age', 'age-child', 'age-unclear'] };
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
const recogniser = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const tell = (name, detail = {}) => { window.dispatchEvent(new CustomEvent(name, { detail })); return detail; };

export function VoiceProvider({ children }) {
  const [voiceEnabled, setVoiceEnabledState] = useState(false);
  const [speaking, setSpeakingState] = useState(false);
  const [listening, setListeningState] = useState(false);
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
  const askedRef = useRef(null); // 'logout' | 'language' | 'age': a question of the assistant's own that waits for its answer
  const childAgeRef = useRef(''); // for the question "a child or an adult?": the children's age that was heard
  const waitingRef = useRef(null); // a screen asked for one answer itself (a name on the sign-up form): the function that takes it
  const activeRef = useRef(0); // when something was last understood
  const lostRef = useRef(0); // how many times in a row nothing was understood
  const failsRef = useRef(0); // how many times in a row the recogniser failed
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
    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => handlers.current.result(event);
    recognition.onerror = (event) => handlers.current.error(event);
    recognition.onend = () => { setListening(false); handlers.current.ended(); };
    recognitionRef.current = recognition;
    try { recognition.start(); } catch { setListening(false); }
  }, [stopListening]);

  const listenSoon = useCallback((ms) => {
    setTimeout(() => { if (enabledRef.current && !speakingRef.current && !listeningRef.current) listen(); }, ms);
  }, [listen]);

  /* ---------- speaking ---------- */
  /** Shows a line and says it. Listening starts again when it is over, if voice is on. */
  const speak = useCallback((text) => new Promise((resolve) => {
    show(text);
    stopListening();
    turnRef.current += 1;
    const turn = turnRef.current;
    const finish = () => {
      if (turn === turnRef.current) { setSpeaking(false); if (enabledRef.current) listenSoon(350); }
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
    handlers.current.announce(true);
  }, [speak, turnOff]);

  const setVoiceLanguage = useCallback((language) => {
    const next = language === 'en' ? 'en' : 'bn';
    languageRef.current = next;
    setVoiceLanguageState(next);
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* kept until the app is closed */ }
    if (listeningRef.current) listen(); // the next sentence is heard in the new language
  }, [listen]);

  /* ---------- what was meant, carried out ---------- */
  const where = () => ({ path: location.pathname, search: location.search, asked: askedRef.current, added: clinic.conditions, guides: clinic.guides });
  const here = `${location.pathname}${location.search}`;
  const conditionOnScreen = () => (location.pathname === '/symptom-checker' ? conditionById(new URLSearchParams(location.search).get('id')) : null);
  /** Goes to a screen whose line the assistant says itself, so the screen's own question is not asked on top of it. */
  const go = (to, options) => { announcedRef.current = keyOf(to); if (to !== here) navigate(to, options); };

  /** A first-aid guide just opened: its name and its first step, which is what the person needs to hear. "Next" reads on from there. */
  const guideLine = (guide, language) => {
    const name = getLocalized(guide, 'title', language);
    const first = getLocalized(guide, 'steps', language)?.[0];
    if (!first) return reply('guide', language, { name });
    return `${name}${language === 'bn' ? '।' : '.'} ${translate('Step {n}: {text}', language, { n: 1, text: first })}`;
  };

  /** Opens a condition: its guidance when the age is known and Veda has it, otherwise the age question. `named`: it was just named, so its name is said. */
  const openCondition = (condition, age, named) => {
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
      return respond(reply('guidance', language, { name, age: ageLabel(age, language) }));
    }
    go(`/symptom-checker?id=${encodeURIComponent(key)}`);
    const line = age === 'which-child' ? 'whichChild' : age === 'which-baby' ? 'whichBaby' : age === 'newborn' ? 'newborn' : age ? 'noGuidanceForAge' : '';
    if (!line) return respond(reply(named ? 'age' : 'noAge', language, { name }));
    const about = reply(line, language, { ages: ages.map((id) => ageLabel(id, language)).join(', ') });
    return respond(named ? `${name}${language === 'bn' ? '।' : '.'} ${about}` : about);
  };

  /** Carries out what understand.js made of the words. Returns its kind, so a typed command can say when nothing was understood. */
  const act = (action, { typed = false } = {}) => {
    const language = languageRef.current;
    const say = (key, values) => respond(reply(key, language, values));
    const place = placeOf(where());
    const onNearby = location.pathname === '/nearby';
    const onDoctors = location.pathname === '/teleconsultation';

    /* Nothing understood: the line for this screen. A typed command gets a toast instead (VoiceControl). */
    const lost = (key) => {
      lostRef.current += 1;
      if (typed) return;
      const line = reply(key, language);
      if (lostRef.current > SAID_WHEN_LOST) show(line); else respond(line);
    };
    const nothing = () => lost({ age: 'noAge', 'first-aid': 'firstAidUnknown', hospitals: 'hospitalsUnknown', body: 'bodyUnknown' }[place] || 'nothing');

    const unclear = action.kind === 'nothing' || action.kind === 'chat';
    // A question that waits ("log out?") is asked again after a word that answers nothing, and dropped by a real command.
    if (askedRef.current && !ANSWERS[askedRef.current].includes(action.kind)) {
      if (unclear) { say(QUESTIONS[askedRef.current]); return action.kind; }
      askedRef.current = null;
    }
    if (!unclear) { activeRef.current = Date.now(); lostRef.current = 0; }

    switch (action.kind) {
      case 'stop': { const line = reply('stop', language); turnOff(); speak(line); break; }
      case 'emergency': setCalling(true); say('call'); break;
      case 'repeat': if (saidRef.current) respond(saidRef.current); else say('nothingToRepeat'); break;
      case 'help': say('help'); break;
      case 'menu': say('menu'); break;
      case 'here': handlers.current.announce(true); break;

      case 'ask-language':
        // Typed while voice is off: the Language screen answers it better than a question in writing.
        if (typed && !enabledRef.current) go('/profile/language');
        else { askedRef.current = 'language'; say('languageAsk'); }
        break;
      case 'language':
        askedRef.current = null;
        chooseLanguage(action.language); // the screens too: "change the language" means all of it
        setVoiceLanguage(action.language);
        respond(reply('languageSet', action.language));
        break;
      case 'logout':
        if (!localStorage.getItem('veda_token')) say('notSignedIn');
        else { askedRef.current = 'logout'; say('logoutAsk'); }
        break;
      case 'logout-yes': { askedRef.current = null; const line = reply('logoutDone', language); tell('veda-logout'); speak(line); break; }
      case 'logout-no': askedRef.current = null; say('logoutNo'); break;

      case 'screen':
        if (action.path === '/') { go('/'); say('menu'); } else if (action.path === '/login' || PLACE_LINES[placeOf({ path: action.path })]) navigate(action.path); // these ask their own question
        else { go(action.path); say('opened'); }
        break;
      case 'condition': openCondition(action.condition, action.age, true); break;
      case 'age':
      case 'age-child': {
        const condition = conditionOnScreen();
        askedRef.current = null;
        if (condition) openCondition(condition, action.kind === 'age' ? action.age : childAgeRef.current, false); else nothing();
        break;
      }
      // The recogniser's guesses were a child's age and an adult's: the doses differ too much to take either.
      case 'age-unclear': askedRef.current = 'age'; childAgeRef.current = action.child; say('ageUnclear'); break;
      case 'temperature': say('temperature'); break;
      case 'reminder': tell('voice-set-reminder'); say('reminder'); break;
      case 'search': go(`/symptom-checker?q=${encodeURIComponent(action.words)}`); say('search', { words: action.words }); break;

      case 'guide': {
        const guide = [...firstAidGuides, ...clinic.guides].find((g) => g.id === action.id);
        go(`/first-aid/${action.id}`);
        respond(guideLine(guide, language));
        break;
      }
      case 'step': tell('voice-first-aid-step', { action: action.action }); break; // the guide reads the step aloud

      case 'hospital-near':
        chooseQuery('');
        chooseArea('near-5');
        retryLocation();
        if (!onNearby) go('/nearby');
        say('hospitalsNear');
        break;
      case 'hospital-division': {
        const division = DIVISIONS.find((d) => d.id === action.division);
        chooseQuery('');
        chooseArea(division.id);
        if (!onNearby) go('/nearby');
        say('hospitalsDivision', { name: language === 'bn' ? division.bn : division.en });
        break;
      }
      case 'hospital-place':
        // A hospital was plainly asked for ("… মেডিকেল"), or the words are a name Veda has. Anything else on this screen is not a search.
        if (!action.sure && !namedPlace(action.words)) { nothing(); break; }
        go('/nearby?view=list', { replace: onNearby });
        say('hospitalsNamed', { words: showNamed(action.words) });
        break;
      case 'hospital-view': go(action.view === 'list' ? '/nearby?view=list' : '/nearby', { replace: true }); say(action.view === 'list' ? 'hospitalList' : 'hospitalMap'); break;
      case 'hospital-open': { const { name } = tell('voice-hospital-open'); if (name) say('hospitalOpened', { name }); else say('hospitalNone'); break; }
      case 'hospital-call': say('hospitalCall'); break;

      case 'doctor-kind': {
        tell('voice-doctor-filter'); // the screen drops what was typed or chosen before
        go(action.id ? `/teleconsultation?type=${action.id}` : '/teleconsultation', { replace: onDoctors });
        const doctors = knownDoctors();
        if (!action.id) say('doctorAll');
        else say(doctors && !doctors.some((d) => kindOfDoctor(d) === action.id) ? 'doctorKindNone' : 'doctorKind', { name: doctorTypeShort(action.id, language) });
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
      case 'book': { const { name } = tell('voice-book-appointment'); if (name) say('book', { name }); else say('bookNone'); break; }

      case 'body-area': tell('voice-body-area', { area: action.area }); say('bodyArea', { name: translate(bodyArea(action.area).label, language) }); break;
      case 'body-continue': tell('voice-body-continue'); break;

      case 'chat': lost(action.about); break;
      default: nothing();
    }
    return action.kind;
  };

  /** A command that was typed, or tapped on the voice bar. Returns what was made of it ('nothing' when not understood). */
  const executeCommand = (text, options) => {
    const words = String(text || '').trim();
    if (!words) return 'nothing';
    setHeard(words);
    return act(understand(words, where()), options);
  };

  /* ---------- the recogniser's events ---------- */
  handlers.current.result = (event) => {
    const list = event?.results?.[event.resultIndex ?? event.results.length - 1];
    const guesses = Array.from({ length: list?.length || 0 }, (_, i) => (list[i]?.transcript || '').trim()).filter(Boolean);
    if (!guesses.length) return;
    failsRef.current = 0;
    const waiting = waitingRef.current;
    // A screen asked for this answer itself. A call for help, or "stop", is still never taken for a name.
    if (waiting && !['stop', 'emergency'].includes(understand(guesses[0], where()).kind)) {
      waitingRef.current = null;
      activeRef.current = Date.now();
      setHeard(guesses[0]);
      waiting(guesses[0]);
      return;
    }
    const { text, action } = pickHeard(guesses, where());
    setHeard(text);
    act(action);
  };

  handlers.current.error = (event) => {
    const error = event?.error;
    if (error === 'no-speech' || error === 'aborted') return; // silence, or stopped on purpose: `ended` listens again
    if (error === 'network') { turnOff('offline'); return; }
    if (error === 'not-allowed') { turnOff('micBlocked'); return; }
    if (error === 'audio-capture') { turnOff('noMic'); return; }
    failsRef.current += 1;
    if (failsRef.current >= 3 || error === 'service-not-allowed' || error === 'language-not-supported') turnOff('broken');
  };

  handlers.current.ended = () => {
    if (!enabledRef.current || speakingRef.current) return;
    const limit = placeOf({ path: location.pathname, search: location.search }) === 'guide' ? QUIET_ON_A_GUIDE_MS : QUIET_MS;
    if (Date.now() - activeRef.current > limit) { turnOff('quiet'); return; }
    listenSoon(400);
  };

  /** Says what this screen asks. `first`: voice was just turned on, so a screen with no question of its own gets the opening one. */
  handlers.current.announce = (first = false) => {
    const language = languageRef.current;
    const place = placeOf({ path: location.pathname, search: location.search });
    announcedRef.current = keyOf(here);
    if (location.pathname === '/login') return; // the sign-in form says its own line
    const condition = conditionOnScreen();
    if (condition) {
      const name = conditionName(condition, language);
      const age = new URLSearchParams(location.search).get('age');
      speak(age ? reply('guidance', language, { name, age: ageLabel(age, language) }) : reply('age', language, { name }));
    } else if (place === 'guide') {
      const guide = [...firstAidGuides, ...clinic.guides].find((g) => g.id === location.pathname.split('/').pop());
      if (guide) speak(guideLine(guide, language));
    } else if (PLACE_LINES[place]) speak(reply(PLACE_LINES[place], language));
    else if (first) speak(reply('menu', language));
  };

  // A screen opened by a tap asks its question too. One the assistant opened itself has been answered for already.
  const screenKey = keyOf(here);
  useEffect(() => {
    if (!voiceEnabled) { announcedRef.current = screenKey; return; }
    if (announcedRef.current !== screenKey) handlers.current.announce();
  }, [screenKey, voiceEnabled]);

  useEffect(() => () => { stopSpeaking(); stopListening(); }, [stopListening, stopSpeaking]);

  /* ---------- for the screens ---------- */
  /** The microphone was tapped: listen now. */
  const startListening = useCallback(() => { activeRef.current = Date.now(); listen(); }, [listen]);

  /** A screen asks one thing itself and gets the answer: listenForResponse('Your name?', (text) => …). */
  const listenForResponse = useCallback((prompt, callback) => {
    waitingRef.current = typeof callback === 'function' ? callback : null;
    return speak(prompt);
  }, [speak]);

  /** Drops a question that is waiting for its answer, when the screen that asked it closes. */
  const stopAsking = useCallback(() => { askedRef.current = null; waitingRef.current = null; }, []);
  const setVoiceEnabled = useCallback((on) => { if (!on) turnOff(); else if (!enabledRef.current) toggleVoice(); }, [toggleVoice, turnOff]);
  const announce = useCallback((text) => speak(text), [speak]);

  const value = {
    voiceEnabled, speaking, listening, heard, said, notice, voiceLanguage, calling,
    toggleVoice, setVoiceEnabled, setVoiceLanguage, setCalling,
    speak: announce, startListening, stopListening, stopSpeaking, listenForResponse, stopAsking, executeCommand,
  };

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used within VoiceProvider');
  return ctx;
}
