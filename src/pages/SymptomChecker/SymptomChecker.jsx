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
        <header className="page-head">
          <h1>{bn ? 'লক্ষণ যাচাই' : 'Check symptoms'}</h1>
          <p>
            {bn
              ? 'রোগ বা লক্ষণ খুঁজুন অথবা তালিকা থেকে বেছে নিন। তারপর রোগীর বয়স নির্বাচন করুন।'
              : 'Search for a condition or pick one from the list, then choose the patient’s age.'}
          </p>
        </header>
        <ConditionFinder
          key={`${initialId}|${initialQuery}`}
          language={language}
          variant="page"
          initialQuery={initialQuery}
          initialId={initialId}
          voiceEvents
          showBrowse
        />
      </div>
    </main>
  );
}
