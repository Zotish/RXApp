import ConditionFinder from '../../features/conditions/ConditionFinder';
import './Home.css';

// The last word is shown in the accent colour; its "?" stays neutral.
const TITLE = {
  en: ['What’s', 'your', 'symptom'],
  bn: ['আপনার', 'কী', 'সমস্যা'],
};

export default function Home({ language = 'en' }) {
  const words = TITLE[language === 'bn' ? 'bn' : 'en'];
  const label = `${words.join(' ')}?`;

  return (
    <main className="home-page" id="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-shell">
          {/* Words rise in one by one; screen readers get the whole sentence. */}
          <h1 id="home-title" className="home-title" aria-label={label}>
            {words.map((word, i) => {
              const last = i === words.length - 1;
              return (
                <span
                  key={word}
                  className={`home-word${last ? ' home-word-accent' : ''}`}
                  style={{ animationDelay: `${60 + i * 90}ms` }}
                  aria-hidden="true"
                >
                  {word}{last && <span className="home-word-mark">?</span>}
                </span>
              );
            })}
          </h1>
          <div className="home-finder">
            <ConditionFinder language={language} variant="hero" />
          </div>
        </div>
      </section>
    </main>
  );
}
