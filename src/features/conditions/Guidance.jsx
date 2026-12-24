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
import { chosenDoctorsFor, seekCareFor } from '../content/clinicShape.js';
import { useClinicContent } from '../content/useClinicContent.js';
import { ageLabel, checkEntry, conditionName } from './conditionSearch.js';
import { doctorKinds } from './doctorFor.js';
import DoctorToSee from './DoctorToSee';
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
  // Warning signs the clinic typed for this condition in the admin panel. Veda's own data has none.
  const clinic = useClinicContent();
  const seekCare = seekCareFor(clinic, output.name, language);
  // Veda's own suggestion, unless the clinic's doctor chose another kind for this condition.
  const doctors = doctorKinds({ family: output.family, age, chosen: chosenDoctorsFor(clinic, output.name) });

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
  // "As needed · As needed" says it once: the notebook sometimes has the same words for how much and when.
  const doseLine = (m) => {
    const when = [localized(m, 'timing'), localized(m, 'duration')].filter((part) => part && part !== m.dose);
    return [m.dose && `${t('Dose')}: ${m.dose}`, ...new Set(when)].filter(Boolean).join(' · ');
  };
  // The clinic's notebook is in Bangla, and not every dose has been put into English yet.
  const dosesInBangla = language === 'en' && shown.some((m) => /[\u0980-\u09ff]/.test(`${m.dose} ${localized(m, 'timing')} ${localized(m, 'duration')}`));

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
          {dosesInBangla && <p className="smallnote">{t('Some doses are written in Bangla. If you cannot read them, ask a doctor or pharmacist before taking any of these.')}</p>}
          {shown.map((m, i) => (
            <div className="med" key={`${m.name}-${i}`}>
              <b>{m.name}</b>
              <span>{doseLine(m)}</span>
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

      <Section title={seekCare.length ? t('When to seek care') : t('Before you take any medicine')}>
        {seekCare.length > 0 && <ul className="plainlist">{seekCare.map((line) => <li key={line}>{line}</li>)}</ul>}
        <p>{t('This is general guidance, not a prescription. Check with a registered doctor before taking any medicine.')}</p>
      </Section>
      <DoctorToSee kinds={doctors} />
      <div className="sp12" />
      <Button variant="secondary" icon="bookmark" aria-pressed={saved} onClick={save}>{saved ? t('Saved to history') : t('Save to history')}</Button>
      <div className="list"><Row lead="pin" label={t('Nearby hospitals')} to="/nearby" /></div>

      {reminderOpen && shown.length > 0 && (
        <MedicineReminderSheet medicines={shown} condition={conditionName(output, language)} onClose={() => setReminderOpen(false)} />
      )}
    </>
  );
}
