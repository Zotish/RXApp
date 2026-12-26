/* Guidance for a condition the clinic added in the admin panel: what to do and when to see a doctor.
   It has no medicines, so it asks for no age. It can be saved to the history like any other check. */
import { useCare } from '../../care/CareContext';
import { isCheckSaved, newId, saveCheck } from '../../care/careStore.js';
import { getLocalized } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Info, Row, Section, Title } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import { conditionName } from './conditionSearch.js';
import DoctorToSee from './DoctorToSee';

export default function ClinicGuidance({ condition }) {
  const { t, language } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const saved = isCheckSaved(care, condition.id, '');
  const save = () => {
    if (saved) return;
    change(saveCheck, { id: newId('check'), condition: condition.id, name: condition.name, age: '', at: new Date().toISOString() });
    showToast(t('Saved to history'));
  };
  const description = getLocalized(condition, 'description', language);
  const advice = getLocalized(condition, 'advice', language);
  const seekCare = getLocalized(condition, 'seekCare', language);
  return (
    <>
      <Title>{conditionName(condition, language)}</Title>
      {description && <p className="section-copy">{description}</p>}
      <div className="sp12" />
      {advice.length > 0 && (
        <Info title={t('General guidance')}>
          <ul>{advice.map((line) => <li key={line}>{line}</li>)}</ul>
        </Info>
      )}
      <Section title={seekCare.length ? t('When to seek care') : t('Before you take any medicine')}>
        {seekCare.length > 0 && <ul className="plainlist">{seekCare.map((line) => <li key={line}>{line}</li>)}</ul>}
        <p>{t('This is general guidance, not a prescription. Check with a registered doctor before taking any medicine.')}</p>
      </Section>
      <DoctorToSee kinds={[condition.doctors?.adult].filter(Boolean)} forChild={condition.doctors?.child !== condition.doctors?.adult ? condition.doctors?.child : null} />
      <div className="sp12" />
      <Button variant="secondary" icon="bookmark" aria-pressed={saved} onClick={save}>{saved ? t('Saved to history') : t('Save to history')}</Button>
      <div className="list"><Row lead="pin" label={t('Nearby hospitals')} to="/nearby" /></div>
    </>
  );
}
