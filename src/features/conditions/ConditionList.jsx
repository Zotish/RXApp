/* Check symptoms, step 1: search or filter the conditions and pick one. */
import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conditionDatabase } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Empty, FilterButton, Row, SearchBar } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useClinicContent } from '../content/useClinicContent.js';
import { DoctorRow, UrgentRows } from '../search/MeantRows';
import { alsoMeant } from '../search/alsoMeant.js';
import { bodyArea } from './bodyAreas.js';
import { CATEGORIES, categoryOf } from './categories.js';
import { conditionKey, conditionName, findExactCondition } from './conditionSearch.js';

export default function ConditionList({ initialQuery = '', initialCategory = 'all', initialArea = '' }) {
  const { t, bn, language } = useLang();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(CATEGORIES.some((c) => c.id === initialCategory) ? initialCategory : 'all');
  const [area, setArea] = useState(bodyArea(initialArea));
  const [choosing, setChoosing] = useState(false);

  // Veda's own conditions, and the ones the clinic added in the admin panel.
  const { conditions: added, guides: addedGuides } = useClinicContent();
  const everything = useMemo(
    () => [...conditionDatabase.filter((c) => !c.family || c.familyPrimary), ...added]
      .sort((a, b) => conditionName(a, language).localeCompare(conditionName(b, language), language)),
    [language, added],
  );
  const asked = useDeferredValue(query.trim());
  const also = useMemo(() => alsoMeant(asked, { database: everything, added: addedGuides }), [asked, everything, addedGuides]);
  const found = asked ? also.conditions : everything;
  const visible = found.filter((c) => (area
    ? area.conditions.includes(c.name)
    : category === 'all' || categoryOf(c)?.id === category));

  const categoryLabel = (c) => (bn ? c.bn : c.en);
  const filterLabel = area
    ? t(area.label)
    : category === 'all' ? t('All') : categoryLabel(CATEGORIES.find((c) => c.id === category));

  // Remember the search in this history entry, so going back shows the same list.
  const open = (condition) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (area) params.set('area', area.id);
    else if (category !== 'all') params.set('cat', category);
    navigate({ search: params.toString() }, { replace: true });
    navigate(`/symptom-checker?id=${encodeURIComponent(conditionKey(condition))}`);
  };

  // Enter opens the condition that was named, or the only one left.
  const submit = () => {
    const named = query.trim() && findExactCondition(query, everything);
    const target = visible.includes(named) ? named : visible.length === 1 ? visible[0] : null;
    if (query.trim() && target) open(target);
    else if (!visible.length && !also.urgent && also.guide) navigate(`/first-aid/${also.guide.id}`);
  };

  const pick = (id) => {
    setArea(null);
    setCategory(id);
    setChoosing(false);
  };

  return (
    <>
      <h1 className="sr-only">{t('Symptoms')}</h1>
      <div className="searchrow">
        <SearchBar label={t('Search symptoms')} value={query} onChange={setQuery} onSubmit={submit} />
        <FilterButton name={t('Category')} label={filterLabel} onClick={() => setChoosing(true)} />
      </div>
      <div className="list">
        {asked && <UrgentRows {...also} />}
        {visible.map((c) => <Row key={c.id} label={conditionName(c, language)} onClick={() => open(c)} />)}
        {asked && <DoctorRow {...also} />}
        {!visible.length && !also.guide && !also.urgent && !also.doctor && <Empty>{t('No matching conditions')}</Empty>}
      </div>
      {!visible.length && !also.doctor && <Button variant="secondary" to="/teleconsultation">{t('Find a doctor')}</Button>}

      {choosing && (
        <Sheet title={t('Category')} onClose={() => setChoosing(false)}>
          {[{ id: 'all', en: 'All', bn: 'সব' }, ...CATEGORIES].map((c) => (
            <Row key={c.id} label={categoryLabel(c)} tail={!area && category === c.id ? 'check' : ''} onClick={() => pick(c.id)} />
          ))}
        </Sheet>
      )}
    </>
  );
}
