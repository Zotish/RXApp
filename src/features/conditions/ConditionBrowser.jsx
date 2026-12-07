/* Browse conditions on the Check symptoms page: a category filter on the
   right and a grid of condition cards. Picking one hands it to the finder. */
import { useMemo, useState } from 'react';
import { conditionDatabase } from '../../data/medicalData';
import FilterMenu from '../../components/FilterMenu/FilterMenu';
import { CATEGORIES, categoryOf } from './categories';
import { conditionName } from './conditionSearch';
import './ConditionBrowser.css';

export default function ConditionBrowser({ language = 'en', onPick }) {
  const bn = language === 'bn';
  const [category, setCategory] = useState('all');

  const primaries = useMemo(
    () => conditionDatabase
      .filter((c) => !c.family || c.familyPrimary)
      .sort((a, b) => conditionName(a, language).localeCompare(conditionName(b, language), bn ? 'bn' : 'en')),
    [language, bn],
  );
  const visible = category === 'all' ? primaries : primaries.filter((c) => categoryOf(c)?.id === category);
  const options = [
    { id: 'all', label: bn ? 'সব' : 'All' },
    ...CATEGORIES.map((c) => ({ id: c.id, label: bn ? c.bn : c.en })),
  ];

  return (
    <section className="cb" aria-labelledby="cb-title">
      <div className="list-head">
        <h2 id="cb-title" className="list-label">{bn ? 'রোগসমূহ' : 'Conditions'}</h2>
        <FilterMenu
          id="condition-filter"
          label={bn ? 'বিভাগ বেছে নিন' : 'Filter by category'}
          value={category}
          options={options}
          onChange={setCategory}
        />
      </div>

      {/* Keyed by category so the cards animate in on every change. */}
      <div className="cb-grid stagger" key={category}>
        {visible.map((c) => (
          <button key={c.id} type="button" className="cb-card lift" onClick={() => onPick(c)}>
            {conditionName(c, language)}
          </button>
        ))}
      </div>
    </section>
  );
}
