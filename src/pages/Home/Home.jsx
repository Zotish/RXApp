import ConditionFinder from '../../features/conditions/ConditionFinder';
import './Home.css';

export default function Home({ language = 'en' }) {
  return (
    <main className="home-page" id="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-shell">
          <h1 id="home-title" className="sr-only">{language === 'bn' ? 'রোগ বা লক্ষণ খুঁজুন' : 'Search symptoms'}</h1>
          <div className="home-finder">
            <ConditionFinder language={language} variant="hero" />
          </div>
        </div>
      </section>
    </main>
  );
}
