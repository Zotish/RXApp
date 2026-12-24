/* First aid: the guide list, one guide step by step, saved guides, and a readiness checklist. */
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { READINESS_ITEMS, toggleGuide, toggleReadiness } from '../../care/careStore.js';
import { useVoice } from '../../context/VoiceContext';
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { splitStep } from '../../data/guideSteps.js';
import { getLocalized } from '../../data/medicalData';
import { useClinicContent } from '../../features/content/useClinicContent.js';
import { useLang } from '../../i18n/LanguageContext';
import EmergencySheet from '../../ui/EmergencySheet';
import { Button, CheckRow, Empty, IconButton, Row, SearchBar, Title } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';

const FIRST_SHOWN = 6;
/** Veda's own guides, then the ones the clinic added in the admin panel. */
const useGuides = () => {
  const { guides: added } = useClinicContent();
  return useMemo(() => [...firstAidGuides, ...added], [added]);
};
const isEmergencyWord = (said) => ['999', '৯৯৯', 'জরুরী', 'জরুরি'].some((w) => said.includes(w));

export function FirstAid() {
  const { t, language } = useLang();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [calling, setCalling] = useState(false);
  const guides = useGuides();

  const titleOf = (g) => getLocalized(g, 'title', language);
  const typed = query.trim().toLowerCase();
  const matches = guides.filter((g) => !typed || `${g.title} ${g.translations.bn.title}`.toLowerCase().includes(typed));
  const visible = showAll || typed ? matches : matches.slice(0, FIRST_SHOWN);

  // Voice: "burns", "choking", "call 999".
  useEffect(() => {
    const onSelect = (e) => { if (firstAidGuides.some((g) => g.id === e.detail?.type)) navigate(`/first-aid/${e.detail.type}`); };
    const onCommand = (e) => { if (isEmergencyWord(e.detail?.lower || '')) setCalling(true); };
    window.addEventListener('voice-first-aid-select', onSelect);
    window.addEventListener('voice-page-command', onCommand);
    return () => {
      window.removeEventListener('voice-first-aid-select', onSelect);
      window.removeEventListener('voice-page-command', onCommand);
    };
  }, [navigate]);

  return (
    <>
      <h1 className="sr-only">{t('First aid')}</h1>
      <div className="searchrow">
        <SearchBar label={t('Search guides')} value={query} onChange={setQuery} />
        <IconButton name="phone" className="green" label={t('Emergency call')} onClick={() => setCalling(true)} />
      </div>
      <div className="list">
        {visible.map((g) => <Row key={g.id} label={titleOf(g)} to={`/first-aid/${g.id}`} />)}
        {!visible.length && <Empty>{t('No matching guide')}</Empty>}
      </div>
      {!showAll && !typed && <Button variant="plainlink" onClick={() => setShowAll(true)}>{t('View all')}</Button>}
      <div className="list">
        <Row lead="download" label={t('Offline library')} to="/first-aid/library" />
        <Row lead="clipboard" label={t('First-aid readiness')} to="/first-aid/readiness" />
      </div>
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </>
  );
}

function GuideSteps({ guide }) {
  const { t, bn, num, language } = useLang();
  const { care, change } = useCare();
  const { speak } = useVoice();
  const showToast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [calling, setCalling] = useState(false);

  const steps = useMemo(() => getLocalized(guide, 'steps', language), [guide, language]);
  const { headline, detail } = splitStep(steps[step]);
  const last = step === steps.length - 1;
  const saved = care.savedGuides.includes(guide.id);

  const toggleSaved = () => {
    change(toggleGuide, guide.id);
    showToast(saved ? t('Guide removed') : t('Guide saved'));
  };

  // Voice: "next", "previous" reads the step aloud; "999" opens the call sheet.
  useEffect(() => {
    const onStep = (e) => {
      const action = e.detail?.action;
      if (action === 'emergency') { setCalling(true); return; }
      const next = action === 'next' ? Math.min(step + 1, steps.length - 1) : Math.max(step - 1, 0);
      setStep(next);
      speak(bn ? `ধাপ ${num(next + 1)}: ${steps[next]}` : `Step ${next + 1}: ${steps[next]}`);
    };
    const onCommand = (e) => { if (isEmergencyWord(e.detail?.lower || '')) setCalling(true); };
    window.addEventListener('voice-first-aid-step', onStep);
    window.addEventListener('voice-page-command', onCommand);
    return () => {
      window.removeEventListener('voice-first-aid-step', onStep);
      window.removeEventListener('voice-page-command', onCommand);
    };
  }, [step, steps, bn, num, speak]);

  return (
    <>
      <div className="inlinebar">
        <Title>{getLocalized(guide, 'title', language)}</Title>
        <IconButton name="phone" className="green" label={t('Emergency call')} onClick={() => setCalling(true)} />
      </div>
      <div className="inlinebar mini">
        <span>{t('Step {n} of {total}', { n: step + 1, total: steps.length })} · {t(guide.urgency === 'critical' ? 'Critical' : 'Moderate')}</span>
        <IconButton name="bookmark" className="green" label={saved ? t('Remove saved guide') : t('Save guide')} aria-pressed={saved} onClick={toggleSaved} />
      </div>
      <div aria-live="polite">
        <h2 className="stepname">{headline}</h2>
        {detail && <p className="stepbody">{detail}</p>}
      </div>
      <div className="stepnav">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>{t('Previous')}</Button>
        <Button onClick={() => (last ? navigate('/first-aid') : setStep((s) => s + 1))}>{last ? t('Done') : t('Next')}</Button>
      </div>
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </>
  );
}

export function Guide() {
  const { id } = useParams();
  const guide = useGuides().find((g) => g.id === id);
  if (!guide) return <Navigate to="/first-aid" replace />;
  return <GuideSteps key={guide.id} guide={guide} />;
}

export function OfflineLibrary() {
  const { t, language } = useLang();
  const { care } = useCare();
  const saved = useGuides().filter((g) => care.savedGuides.includes(g.id));
  return (
    <>
      <Title>{t('Offline library')}</Title>
      <p className="mutedline">{t('Your saved guides')}</p>
      <div className="list">
        {saved.map((g) => <Row key={g.id} lead="bookmark" label={getLocalized(g, 'title', language)} to={`/first-aid/${g.id}`} />)}
        {!saved.length && <Empty>{t('No saved guides')}</Empty>}
      </div>
      <Button to="/first-aid">{t('Browse guides')}</Button>
      <p className="mutedline">{t('All first-aid guides open without internet once Veda has loaded. The hospital map needs a connection.')}</p>
    </>
  );
}

export function Readiness() {
  const { t } = useLang();
  const { care, change } = useCare();
  return (
    <>
      <Title>{t('First-aid readiness')}</Title>
      <div className="inlinebar">
        <strong>{t('Preparation checklist')}</strong>
        <span className="mini">{t('{done}/{total}', { done: care.readiness.filter(Boolean).length, total: READINESS_ITEMS.length })}</span>
      </div>
      <div className="list">
        {READINESS_ITEMS.map((item, i) => (
          <CheckRow key={item} label={t(item)} checked={care.readiness[i]} onClick={() => change(toggleReadiness, i)} />
        ))}
      </div>
      <Button to="/first-aid">{t('Done')}</Button>
    </>
  );
}
