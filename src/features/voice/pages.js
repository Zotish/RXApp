/* What a page is for, said in one line when somebody asks ("এইটা কিসের খাতা, এইখানে কি লেখে?", "kichui to nai, ekhane rakhe kemne").
   The lines themselves are in replies.js, under "page" + the name given here. Plain data, no React. */
export const PAGES = [
  [/^\/$/, 'Home'],
  [/^\/my-health$/, 'MyHealth'],
  [/^\/my-health\/today$/, 'Today'],
  [/^\/my-health\/journal/, 'Journal'],
  [/^\/my-health\/visit/, 'Visit'],
  [/^\/history$/, 'History'],
  [/^\/report$/, 'Report'],
  [/^\/reminders/, 'Reminders'],
  [/^\/documents/, 'Documents'],
  [/^\/saved$/, 'Saved'],
  [/^\/family/, 'Family'],
  [/^\/appointments/, 'Appointments'],
  [/^\/follow-ups/, 'FollowUps'],
  [/^\/first-aid\/readiness$/, 'Readiness'],
  [/^\/first-aid/, 'FirstAid'],
  [/^\/body-map$/, 'BodyMap'],
  [/^\/nearby$/, 'Nearby'],
  [/^\/nearby\//, 'Place'],
  [/^\/teleconsultation/, 'Doctors'],
  [/^\/symptom-checker$/, 'Symptoms'],
  [/^\/settings\/voice-alerts/, 'VoiceAlerts'],
];
/** The key in replies.js of the line about a page, or '' when there is none for it. */
export const pageLine = (path) => { const page = PAGES.find(([address]) => address.test(path)); return page ? `page${page[1]}` : ''; };
