/* Check symptoms, step 1: search or filter the conditions and pick one. */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conditionDatabase } from '../../data/medicalData';
import { useLang } from '../../i18n/LanguageContext';
import { Empty, FilterButton, Row, SearchBar } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { bodyArea } from './bodyAreas.js';
import { CATEGORIES, categoryOf } from './categories.js';
import { conditionName, searchConditions } from './conditionSearch.js';

export default function ConditionList({ initialQuery = '', initialCategory = 'all', initialArea = '' }) {
  const { t, bn, language } = useLang();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(CATEGORIES.some((c) => c.id === initialCategory) ? initialCategory : 'all');
  const [area, setArea] = useState(bodyArea(initialArea));
  const [choosing, setChoosing] = useState(false);

  const everything = useMemo(
    () => conditionDatabase
      .filter((c) => !c.family || c.familyPrimary)
      .sort((a, b) => conditionName(a, language).localeCompare(conditionName(b, language), language)),
    [language],
  );
  const found = query.trim() ? searchConditions(query, { limit: everything.length }) : everything;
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
    navigate(`/symptom-checker?id=${encodeURIComponent(condition.id)}`);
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
        <SearchBar label={t('Search symptoms')} value={query} onChange={setQuery} onSubmit={() => query.trim() && visible.length === 1 && open(visible[0])} />
        <FilterButton name={t('Category')} label={filterLabel} onClick={() => setChoosing(true)} />
      </div>
      <div className="list">
        {visible.map((c) => <Row key={c.id} label={conditionName(c, language)} onClick={() => open(c)} />)}
        {!visible.length && <Empty>{t('No matching conditions')}</Empty>}
      </div>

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
