import { useSearchParams } from 'react-router-dom';
import ConditionFinder from '../../features/conditions/ConditionFinder';
import './SymptomChecker.css';

export default function SymptomChecker({ language = 'en' }) {
  const [searchParams] = useSearchParams();
  const bn = language === 'bn';
  const initialQuery = searchParams.get('q') || '';
  const initialId = searchParams.get('id') || '';

  return (
    <main className="symptom-page" id="symptom-checker-page">
      <div className="symptom-container">
        {/* The page starts with the search; the title is for screen readers only. */}
        <h1 className="sr-only">{bn ? 'লক্ষণ যাচাই' : 'Check symptoms'}</h1>
        <ConditionFinder
          key={`${initialId}|${initialQuery}`}
          language={language}
          variant="page"
          initialQuery={initialQuery}
          initialId={initialId}
          voiceEvents
        />
      </div>
    </main>
  );
}
