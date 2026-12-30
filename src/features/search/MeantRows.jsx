import { useState } from 'react';
import { getLocalized } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import EmergencySheet from '../../ui/EmergencySheet';
import { Row } from '../../ui/kit';
import { doctorTypeName } from '../doctors/doctorTypes.js';

/** The lines above the conditions a search found: the emergency number and a first-aid guide (alsoMeant.js). */
export function UrgentRows({ urgent, guide }) {
  const { t, language } = useLang();
  const [calling, setCalling] = useState(false);
  return (
    <>
      {urgent && <Row bold lead="phone" label={t('Call 999')} aria-haspopup="dialog" onClick={() => setCalling(true)} />}
      {guide && <Row lead="aid" label={getLocalized(guide, 'title', language)} sub={t('First aid')} to={`/first-aid/${guide.id}`} />}
      {urgent && <Row lead="pin" label={t('Nearby hospitals')} to="/nearby" />}
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </>
  );
}

/** The kind of doctor to turn to, when Veda has no page on what was typed. */
export function DoctorRow({ doctor }) {
  const { t, language } = useLang();
  if (!doctor) return null;
  return doctor === 'any'
    ? <Row lead="doctor" label={t('Find a doctor')} to="/teleconsultation" />
    : <Row lead="doctor" label={doctorTypeName(doctor, language)} sub={t('Find a doctor')} to={`/teleconsultation?type=${doctor}`} />;
}
