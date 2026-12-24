/* On a condition's page: which kind of doctor to see, and the way to the doctors of that kind in Veda. */
import { doctorTypeName } from '../doctors/doctorTypes.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Section } from '../../ui/kit';

/** `kinds`: the kind to start with first, then at most one more. `forChild`: another kind for a child, when the page asks no age. */
export default function DoctorToSee({ kinds, forChild = null }) {
  const { t, language } = useLang();
  const [first, second] = kinds.map((id) => doctorTypeName(id, language));
  const wanted = [...new Set([...kinds, forChild].filter(Boolean))];
  return (
    <>
      {wanted.length > 0 && (
        <Section title={t('Doctor to see')}>
          {first && <p>{second ? t('{a} or {b}', { a: first, b: second }) : first}</p>}
          {forChild && <p>{t('For a child: {kind}', { kind: doctorTypeName(forChild, language) })}</p>}
        </Section>
      )}
      <div className="sp18" />
      <Button to={wanted.length ? `/teleconsultation?type=${wanted.join(',')}` : '/teleconsultation'}>{t('Find a doctor')}</Button>
    </>
  );
}
