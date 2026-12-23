/* Check symptoms, step 2: whose age is it for? */
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { agesAvailableFor } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Choice, Title } from '../../ui/kit';
import { AGE_GROUPS, conditionName } from './conditionSearch.js';

export default function AgeStep({ condition, onContinue }) {
  const { t, bn, language } = useLang();
  const { user } = useAuth();
  const available = agesAvailableFor(condition);
  const [age, setAge] = useState(() => (
    [user?.age_group, 'adult'].find((id) => available.includes(id)) || available[available.length - 1]
  ));

  return (
    <>
      <Title>{conditionName(condition, language)}</Title>
      <div className="options" role="group" aria-label={t('Age group')}>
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
      <div className="pinned"><Button onClick={() => onContinue(age)}>{t('Continue')}</Button></div>
    </>
  );
}
