/* What the voice bar offers to tap or say on each screen. Plain data, so a test can check that the app understands
   every one of them, in both languages. */
import { agesAvailableFor } from '../../data/medicalData.js';
import { translate } from '../../i18n/translate.js';
import { ageLabel, conditionById, conditionName } from '../conditions/conditionSearch.js';
import { placeOf } from './understand.js';

/* English as the screens write it; bangla.js has the Bangla of each. */
const BY_PLACE = {
  menu: ['Check symptoms', 'First aid', 'Hospital', 'Doctor'],
  'first-aid': ['Choking', 'Heavy bleeding', 'Fainting', 'Call 999'],
  guide: ['Next', 'Previous', 'Call 999'],
  guidance: ['Set reminder', 'Doctor', 'Hospital'],
  hospitals: ['Dhaka', 'My location', 'List', 'Call'],
  hospital: ['Call', 'Hospital', 'Doctor'],
  doctors: ['Medicine', 'Cardiology', 'Book now'],
  body: ['Head', 'Chest', 'Stomach', 'Back & spine'],
};
const FIRST_CONDITIONS = ['fever', 'cough', 'headache'];

/** The things to tap or say on a screen, in the voice's language. */
export function suggestionsFor({ pathname, search }, language) {
  const place = placeOf({ path: pathname, search });
  if (place === 'symptoms') return FIRST_CONDITIONS.map((id) => conditionName(conditionById(id), language));
  if (place === 'age') {
    const condition = conditionById(new URLSearchParams(search).get('id'));
    if (condition) return agesAvailableFor(condition).map((age) => ageLabel(age, language));
  }
  return (BY_PLACE[place] || BY_PLACE.menu).map((text) => translate(text, language));
}

/** Every screen that has its own suggestions, for the tests. */
export const SUGGESTION_PLACES = {
  menu: '/', 'first-aid': '/first-aid', guide: '/first-aid/burns', hospitals: '/nearby', hospital: '/nearby/x', doctors: '/teleconsultation', body: '/body-map',
};
