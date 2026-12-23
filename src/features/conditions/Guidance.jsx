/* Check symptoms, step 3: the clinic's advice and medicines for one condition and age. */
import { useEffect, useMemo, useState } from 'react';
import { useCare } from '../../care/CareContext';
import { isCheckSaved, newId, saveCheck } from '../../care/careStore.js';
import { getLocalized, resolveConditionForAge } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { publicAPI } from '../../services/api';
import Icon from '../../ui/Icon';
import { Button, Info, Row, Section, Title } from '../../ui/kit';
import { useToast } from '../../ui/ToastContext';
import { ageLabel, checkEntry, conditionName } from './conditionSearch.js';
import MedicineReminderSheet from './MedicineReminderSheet';
import { splitMedicines } from './prescriptionOnly.js';

export default function Guidance({ condition, age }) {
  const { t, language } = useLang();
  const { care, change } = useCare();
  const showToast = useToast();
  const output = useMemo(() => resolveConditionForAge(condition, age), [condition, age]);
  // Antibiotics are never shown with doses: they need a registered doctor's prescription.
  const { shown, antibiotics } = useMemo(() => splitMedicines(output.medicines || []), [output]);
  const saved = isCheckSaved(care, output.id, age);
  const [reminderOpen, setReminderOpen] = useState(false);

  // Counted without saying who looked; it joins a person's history only when they save it.
  useEffect(() => { publicAPI.countCheck(checkEntry({ condition: output.id, name: output.name, age })); }, [output, age]);

  // Voice assistant: "set reminder".
  useEffect(() => {
    const onReminder = () => setReminderOpen(true);
    window.addEventListener('voice-set-reminder', onReminder);
    return () => window.removeEventListener('voice-set-reminder', onReminder);
  }, []);

  const save = () => {
    if (saved) return;
    change(saveCheck, { id: newId('check'), condition: output.id, name: output.name, age, at: new Date().toISOString() });
    showToast(t('Saved to history'));
  };

  const advice = getLocalized(output, 'advice', language);
  const instructions = getLocalized(output, 'general_instructions', language);
  const localized = (medicine, field) => medicine.translations?.[language]?.[field] || medicine[field];

  return (
    <>
      <Title>{conditionName(output, language)}</Title>
      <div className="mini">{ageLabel(age, language)}</div>
      <div className="sp12" />
      <Info title={t('General guidance')}>
        {Array.isArray(advice) && advice.length
          ? <ul>{advice.map((line) => <li key={line}>{line}</li>)}</ul>
          : <p>{instructions}</p>}
      </Info>

      {(shown.length > 0 || antibiotics.length > 0) && (
        <Section title={t('Medicines')}>
          {shown.map((m, i) => (
            <div className="med" key={`${m.name}-${i}`}>
              <b>{m.name}</b>
              <span>{[m.dose && `${t('Dose')}: ${m.dose}`, localized(m, 'timing'), localized(m, 'duration')].filter(Boolean).join(' · ')}</span>
            </div>
          ))}
          {antibiotics.length > 0 && (
            <div className="med med-rx" role="note">
              <Icon name="shield" size={19} />
              <div><b>{t('Antibiotic')}</b><span>{t('Needs a registered doctor’s prescription')}</span></div>
            </div>
          )}
        </Section>
      )}
      {shown.length > 0 && <Row lead="bell" label={t('Set a medicine reminder')} onClick={() => setReminderOpen(true)} />}

      <Section title={t('When to seek care')}>
        <p>{t('This is general guidance, not a prescription. Check with a registered doctor before taking any medicine.')}</p>
      </Section>
      <div className="sp18" />
      <Button to="/teleconsultation">{t('Find a doctor')}</Button>
      <div className="sp12" />
      <Button variant="secondary" icon="bookmark" aria-pressed={saved} onClick={save}>{saved ? t('Saved to history') : t('Save to history')}</Button>
      <div className="list"><Row lead="pin" label={t('Nearby hospitals')} to="/nearby" /></div>

      {reminderOpen && shown.length > 0 && (
        <MedicineReminderSheet medicines={shown} condition={conditionName(output, language)} onClose={() => setReminderOpen(false)} />
      )}
    </>
  );
}
