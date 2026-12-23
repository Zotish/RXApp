import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { nextFollow } from '../../care/careStore.js';
import { conditionName, findExactCondition, searchConditions } from '../../features/conditions/conditionSearch.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, Empty, Row, SearchBar } from '../../ui/kit';

const COMMON = ['fever', 'cough', 'headache'].map((q) => findExactCondition(q) || searchConditions(q, { limit: 1 })[0]).filter(Boolean);

export default function Home() {
  const { t, language, day, time } = useLang();
  const { care } = useCare();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const typed = query.trim();
  const suggestions = typed ? searchConditions(typed, { limit: 5 }) : COMMON;
  const next = nextFollow(care);
  const search = () => navigate(typed ? `/symptom-checker?q=${encodeURIComponent(typed)}` : '/symptom-checker');

  return (
    <>
      <h1 className="sr-only">{t('Search symptoms')}</h1>
      <SearchBar label={t('Search symptoms')} value={query} onChange={setQuery} onSubmit={search} />
      <div className="sp12" />
      <Button onClick={search}>{t('Continue')}</Button>
      <div className="list">
        {suggestions.map((c) => <Row key={c.id} label={conditionName(c, language)} to={`/symptom-checker?id=${encodeURIComponent(c.id)}`} />)}
        {!suggestions.length && <Empty>{t('No matching conditions')}</Empty>}
      </div>
      {!typed && (
        <div className="home-care">
          <Row
            bold lead="calendar" label={t('Next follow-up')} to="/follow-ups"
            sub={next ? `${day(next.date)} · ${time(next.time)}` : t('No upcoming follow-up')}
          />
          <Row lead="heart" label={t('My health')} to="/my-health" />
          <Row lead="users" label={t('Family')} to="/family" />
          <Row lead="folder" label={t('Documents')} to="/documents" />
        </div>
      )}
    </>
  );
}
