/* Check symptoms, step 2: whose age is it for? */
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { agesAvailableFor } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Choice, Info, Row, Title } from '../../ui/kit';
import { AGE_GROUPS, conditionName } from './conditionSearch.js';

/** Under 7 months: Veda has no guidance, so this choice leads to a doctor and never to medicines. */
const BABY = 'baby';

export default function AgeStep({ condition, onContinue }) {
  const { t, bn, language } = useLang();
  const { user } = useAuth();
  const available = agesAvailableFor(condition);
  // Doses depend on the age, so none is chosen for the person, except the one in their own profile.
  const [age, setAge] = useState(() => (available.includes(user?.age_group) ? user.age_group : ''));

  return (
    <>
      <Title>{conditionName(condition, language)}</Title>
      <div className="options" role="group" aria-label={t('Age group')}>
        <Choice label={t('Under 7 months')} active={age === BABY} onClick={() => setAge(BABY)} />
        {AGE_GROUPS.map((g) => {
          const offered = available.includes(g.id);
          return (
            <Choice
              key={g.id} label={bn ? g.bn : g.en} active={age === g.id} onClick={() => setAge(g.id)}
              disabled={!offered} title={offered ? undefined : t('Not available for this age')}
            />
          );
        })}
      </div>
      {available.length < AGE_GROUPS.length && age !== BABY && (
        <p className="smallnote">{t('There is no guidance here for the ages shown in grey. Please see a doctor.')}</p>
      )}
      {age === BABY ? (
        <>
          <Info title={t('Under 7 months')}>
            <p>{t('There is no guidance here for babies under 7 months. Please take the baby to a doctor.')}</p>
          </Info>
          <div className="sp18" />
          <Button to="/teleconsultation">{t('Find a doctor')}</Button>
          <div className="list"><Row lead="pin" label={t('Nearby hospitals')} to="/nearby" /></div>
        </>
      ) : (
        <div className="pinned"><Button disabled={!age} onClick={() => onContinue(age)}>{t('Continue')}</Button></div>
      )}
    </>
  );
}
