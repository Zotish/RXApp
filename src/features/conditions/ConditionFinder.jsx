/* =============================================
   VEDA - Condition finder
   Search a condition → choose an age group → see the clinic protocol.
   Used by the home page (hero) and the symptom checker page.
   ============================================= */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Bell, Building2, Mic, MicOff, Search, Stethoscope, X } from 'lucide-react';
import { conditionDatabase, agesAvailableFor, getLocalized, resolveConditionForAge } from '../../data/medicalData';
import { useVoice } from '../../context/VoiceContext';
import { useAuth } from '../../context/AuthContext';
import { publicAPI } from '../../services/api';
import {
  AGE_GROUPS, ageLabel, conditionName, findExactCondition, recordCheck, searchConditions,
} from './conditionSearch';
import ReminderDialog from './ReminderDialog';
import './ConditionFinder.css';

const POPULAR = ['Fever', 'Cough', 'Diarrhoea', 'Gastritis / Acidity', 'Headache', 'Dengue Fever'];

export default function ConditionFinder({
  language = 'en',
  variant = 'page',
  initialQuery = '',
  initialId = '',
  voiceEvents = false,
  showBrowse = false,
}) {
  const bn = language === 'bn';
  const navigate = useNavigate();
  const { user } = useAuth();
  const { speaking, listening, startListening, transcript } = useVoice();
  const listboxId = useId();

  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selected, setSelected] = useState(null);
  const [ageId, setAgeId] = useState(null);
  const [reminderOpen, setReminderOpen] = useState(false);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const resultRef = useRef(null);
  // Mirrors ageId synchronously so repeated voice events in one tick record a check only once.
  const ageRef = useRef(null);
  // True only while the mic button in *this* search box is dictating.
  const dictatingRef = useRef(false);

  const applyAge = useCallback((id) => {
    ageRef.current = id;
    setAgeId(id);
  }, []);

  const results = useMemo(() => (selected ? [] : searchConditions(query)), [query, selected]);
  const ageOptions = useMemo(() => (selected ? agesAvailableFor(selected) : []), [selected]);
  const output = useMemo(
    () => (selected && ageId ? resolveConditionForAge(selected, ageId) : null),
    [selected, ageId],
  );

  const popular = useMemo(
    () => POPULAR.map((name) => conditionDatabase.find((c) => c.name === name && (!c.family || c.familyPrimary))).filter(Boolean),
    [],
  );
  const allConditions = useMemo(
    () => conditionDatabase
      .filter((c) => !c.family || c.familyPrimary)
      .sort((a, b) => conditionName(a, language).localeCompare(conditionName(b, language), language === 'bn' ? 'bn' : 'en')),
    [language],
  );

  const selectCondition = useCallback((condition) => {
    setSelected(condition);
    setQuery(conditionName(condition, language));
    setOpen(false);
    setActiveIndex(-1);
    // Skip the age step when there is only one option.
    const ages = agesAvailableFor(condition);
    applyAge(null);
    if (ages.length === 1) {
      const resolved = resolveConditionForAge(condition, ages[0]);
      applyAge(ages[0]);
      recordCheck(resolved, ages[0], language, publicAPI.logSymptomCheck);
    }
  }, [language, applyAge]);

  const selectAge = useCallback((id) => {
    if (!selected || !agesAvailableFor(selected).includes(id)) return;
    if (ageRef.current === id) return; // already showing this result
    applyAge(id);
    recordCheck(resolveConditionForAge(selected, id), id, language, publicAPI.logSymptomCheck);
  }, [selected, language, applyAge]);

  const reset = useCallback(() => {
    setSelected(null);
    applyAge(null);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  }, [applyAge]);

  // Deep links: /symptom-checker?id=… or ?q=…
  useEffect(() => {
    const match = initialId
      ? conditionDatabase.find((c) => c.id === initialId)
      : findExactCondition(initialQuery);
    if (match) {
      // Resolve family members (deep links may point at an age-specific entry).
      const primary = match.family
        ? conditionDatabase.find((c) => c.family === match.family && c.familyPrimary) || match
        : match;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      selectCondition(primary);
    } else if (initialQuery) {
      setOpen(true);
    }
    // Only on first render / when the link changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId, initialQuery]);

  // Live transcript while dictating into this search box (not voice-dialog answers like "yes").
  // The final result is handled by the startListening callback, so this only previews the text.
  useEffect(() => {
    if (!listening) dictatingRef.current = false;
    if (dictatingRef.current && listening && transcript?.trim()) {
      setQuery(transcript);
      setOpen(true);
    }
  }, [listening, transcript]);

  // Close the dropdown on outside click.
  useEffect(() => {
    const onDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Bring the result into view on small screens.
  useEffect(() => {
    if (output && resultRef.current && window.innerWidth < 760) {
      resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [output]);

  // Voice assistant integration (symptom checker page only).
  useEffect(() => {
    if (!voiceEvents) return undefined;

    const onSymptomsSelected = (e) => {
      const symptoms = e.detail?.symptoms || [];
      const match = conditionDatabase.find((c) => (!c.family || c.familyPrimary)
        && symptoms.some((s) => (c.matchSymptoms || []).includes(s)));
      if (match) selectCondition(match);
    };
    const onSearch = (e) => {
      const q = e.detail?.query;
      if (!q) return;
      const exact = findExactCondition(q) || searchConditions(q, { limit: 1 })[0];
      if (exact) selectCondition(exact);
      else { setSelected(null); applyAge(null); setQuery(q); setOpen(true); }
    };
    const onComplete = (e) => {
      if (!selected) return;
      const wanted = e.detail?.ageGroup || user?.age_group || 'adult';
      const ages = agesAvailableFor(selected);
      selectAge(ages.includes(wanted) ? wanted : ages[ages.length - 1]);
    };
    const onAge = (e) => { if (e.detail?.ageGroup) selectAge(e.detail.ageGroup); };
    const onReminder = () => { if (output?.medicines?.length) setReminderOpen(true); };
    const onCommand = (e) => {
      const lower = e.detail?.lower || '';
      if (lower.includes('নবজাতক') || lower.includes('infant')) selectAge('infant');
      else if (lower.includes('ছোট বাচ্চা') || lower.includes('young child')) selectAge('child_s');
      else if (lower.includes('কিশোর') || lower.includes('teen')) selectAge('teen');
      else if (lower.includes('প্রাপ্তবয়স্ক') || lower.includes('adult')) selectAge('adult');
      else if (lower.includes('শিশু') || lower.includes('child')) selectAge('child');
      else if (lower.includes('রিমাইন্ডার') || lower.includes('reminder')) onReminder();
    };

    const handlers = {
      'voice-symptoms-selected': onSymptomsSelected,
      'voice-symptom-search': onSearch,
      'voice-symptom-complete': onComplete,
      'voice-age-selected': onAge,
      'voice-set-reminder': onReminder,
      'voice-page-command': onCommand,
    };
    Object.entries(handlers).forEach(([name, fn]) => window.addEventListener(name, fn));
    return () => Object.entries(handlers).forEach(([name, fn]) => window.removeEventListener(name, fn));
  }, [voiceEvents, selected, output, user, selectAge, selectCondition, applyAge]);

  const handleVoice = (e) => {
    e.preventDefault();
    dictatingRef.current = true;
    if (selected) { setSelected(null); applyAge(null); }
    startListening((text) => {
      dictatingRef.current = false;
      if (!text?.trim()) return;
      const exact = findExactCondition(text);
      if (exact) selectCondition(exact);
      else { setSelected(null); applyAge(null); setQuery(text); setOpen(true); }
    });
  };

  const onKeyDown = (e) => {
    if (!open || results.length === 0) {
      if (e.key === 'ArrowDown' && results.length) { setOpen(true); setActiveIndex(0); e.preventDefault(); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => (i + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1)); }
    else if (e.key === 'Escape') setOpen(false);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const pick = results[activeIndex] || results[0] || findExactCondition(query);
    if (pick) selectCondition(pick);
  };

  const showDropdown = open && !selected && query.trim().length > 0;
  const advice = output ? getLocalized(output, 'advice', language) : null;
  const instructions = output ? getLocalized(output, 'general_instructions', language) : '';
  const adviceList = Array.isArray(advice) && advice.length ? advice : null;
  const name = selected ? conditionName(selected, language) : '';

  return (
    <div className={`cf cf-${variant}`}>
      <div className="cf-search-wrap" ref={wrapperRef}>
        <form className="cf-search" role="search" onSubmit={onSubmit}>
          <Search size={20} className="cf-search-icon" aria-hidden="true" />
          <label className="sr-only" htmlFor={`${listboxId}-input`}>
            {bn ? 'রোগ বা লক্ষণ খুঁজুন' : 'Search a condition or symptom'}
          </label>
          <input
            ref={inputRef}
            id={`${listboxId}-input`}
            className="cf-input"
            type="search"
            value={query}
            placeholder={bn ? 'যেমন: জ্বর, কাশি, পেটে ব্যথা' : 'e.g. fever, cough, stomach pain'}
            autoComplete="off"
            enterKeyHint="search"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
              applyAge(null);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onFocus={() => query.trim() && setOpen(true)}
            onKeyDown={onKeyDown}
          />
          {query && (
            <button type="button" className="cf-icon-btn" onClick={reset} aria-label={bn ? 'মুছুন' : 'Clear'}>
              <X size={17} />
            </button>
          )}
          <button
            type="button"
            className={`cf-icon-btn cf-mic ${listening ? 'listening' : ''}`}
            onClick={handleVoice}
            disabled={speaking}
            aria-label={listening ? (bn ? 'শুনছি…' : 'Listening…') : (bn ? 'ভয়েসে বলুন' : 'Search by voice')}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        </form>

        {showDropdown && (
          <div className="cf-dropdown">
            {results.length > 0 ? (
              <ul id={listboxId} role="listbox" aria-label={bn ? 'মিলে যাওয়া রোগ' : 'Matching conditions'}>
                {results.map((c, i) => {
                  const primary = conditionName(c, language);
                  const secondary = bn ? c.name : c.translations?.bn?.name;
                  return (
                    <li key={c.id} role="option" id={`${listboxId}-opt-${i}`} aria-selected={i === activeIndex}>
                      <button
                        type="button"
                        className={`cf-option ${i === activeIndex ? 'active' : ''}`}
                        onMouseEnter={() => setActiveIndex(i)}
                        onClick={() => selectCondition(c)}
                      >
                        <span>{primary}</span>
                        {secondary && secondary !== primary && <small>{secondary}</small>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="cf-empty">
                {bn ? 'কিছু পাওয়া যায়নি। অন্য নামে খুঁজুন বা নিচের তালিকা দেখুন।' : 'No match. Try another word, or pick from the list.'}
              </p>
            )}
          </div>
        )}
      </div>

      {!selected && (
        <div className="cf-chips" aria-label={bn ? 'সাধারণ সমস্যা' : 'Common conditions'}>
          {(showBrowse ? allConditions : popular).map((c) => (
            <button key={c.id} type="button" className="cf-chip" onClick={() => selectCondition(c)}>
              {conditionName(c, language)}
            </button>
          ))}
        </div>
      )}

      {selected && !output && (
        <section className="cf-panel" aria-labelledby={`${listboxId}-age`}>
          <div className="cf-panel-head">
            <div>
              <p className="cf-kicker">{name}</p>
              <h2 id={`${listboxId}-age`}>{bn ? 'রোগীর বয়স কত?' : 'How old is the patient?'}</h2>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
              {bn ? 'পরিবর্তন' : 'Change'}
            </button>
          </div>
          <div className="cf-ages" role="group">
            {AGE_GROUPS.map((g) => {
              const enabled = ageOptions.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  className="cf-age"
                  onClick={() => selectAge(g.id)}
                  disabled={!enabled}
                  title={enabled ? undefined : (bn ? 'এই বয়সের জন্য তথ্য নেই' : 'Not available for this age')}
                >
                  {g[bn ? 'bn' : 'en']}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {output && (
        <section className="cf-result" ref={resultRef} aria-live="polite">
          <header className="cf-result-head">
            <div>
              <h2>{conditionName(output, language)}</h2>
              <p>{ageLabel(ageId, language)}</p>
            </div>
            <div className="cf-result-nav">
              {ageOptions.length > 1 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyAge(null)}>
                  <ArrowLeft size={15} /> {bn ? 'বয়স বদলান' : 'Change age'}
                </button>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>
                {bn ? 'নতুন খোঁজ' : 'New search'}
              </button>
            </div>
          </header>

          {output.medicines?.length > 0 && (
            <div className="cf-block">
              <div className="cf-block-head">
                <h3>{bn ? 'ওষুধ' : 'Medicines'}</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReminderOpen(true)}>
                  <Bell size={15} /> {bn ? 'রিমাইন্ডার' : 'Reminder'}
                </button>
              </div>
              <div className="cf-meds" role="table" aria-label={bn ? 'ওষুধের তালিকা' : 'Medicines'}>
                <div className="cf-med cf-med-head" role="row">
                  <span role="columnheader">{bn ? 'ওষুধ' : 'Medicine'}</span>
                  <span role="columnheader">{bn ? 'মাত্রা' : 'Dose'}</span>
                  <span role="columnheader">{bn ? 'নিয়ম' : 'When'}</span>
                  <span role="columnheader">{bn ? 'কতদিন' : 'Duration'}</span>
                </div>
                {output.medicines.map((m, i) => {
                  const tr = m.translations?.[language];
                  return (
                    <div className="cf-med" role="row" key={`${m.name}-${i}`}>
                      <span role="cell" className="cf-med-name">{m.name}</span>
                      <span role="cell" data-label={bn ? 'মাত্রা' : 'Dose'}>{m.dose || '—'}</span>
                      <span role="cell" data-label={bn ? 'নিয়ম' : 'When'}>{tr?.timing || m.timing || '—'}</span>
                      <span role="cell" data-label={bn ? 'কতদিন' : 'Duration'}>{tr?.duration || m.duration || '—'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(adviceList || instructions) && (
            <div className="cf-block">
              <h3>{bn ? 'পরামর্শ' : 'Advice'}</h3>
              {adviceList ? (
                <ul className="cf-advice">
                  {adviceList.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              ) : (
                <p className="cf-advice-text">{instructions}</p>
              )}
            </div>
          )}

          <div className="notice notice-warning cf-safety" role="note">
            <AlertTriangle size={17} aria-hidden="true" />
            <p>
              {bn
                ? 'এটি একজন চিকিৎসকের ক্লিনিক নোট থেকে নেওয়া সাধারণ নির্দেশনা, ব্যক্তিগত প্রেসক্রিপশন নয়। ওষুধ খাওয়ার আগে রেজিস্টার্ড ডাক্তার বা ফার্মাসিস্টের সাথে নিশ্চিত হোন — বিশেষ করে অ্যান্টিবায়োটিক, শিশু, গর্ভাবস্থা বা দীর্ঘমেয়াদি অসুখের ক্ষেত্রে।'
                : 'This is general guidance from a doctor’s clinic notes, not a personal prescription. Check with a registered doctor or pharmacist before taking any medicine — especially antibiotics, for children, during pregnancy, or with a long-term illness.'}
            </p>
          </div>

          <div className="cf-next">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/teleconsultation')}>
              <Stethoscope size={17} /> {bn ? 'ডাক্তারের পরামর্শ নিন' : 'Talk to a doctor'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/nearby')}>
              <Building2 size={17} /> {bn ? 'কাছের হাসপাতাল' : 'Nearby hospitals'}
            </button>
          </div>
        </section>
      )}

      {reminderOpen && output && (
        <ReminderDialog
          language={language}
          conditionName={conditionName(output, language)}
          medicines={output.medicines || []}
          onClose={() => setReminderOpen(false)}
        />
      )}
    </div>
  );
}
