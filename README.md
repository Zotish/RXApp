# Veda — The Ultimate Care

A bilingual (English / বাংলা) health companion: look up a condition, choose the patient's age, and see the clinic's
medicines and advice — plus first aid, nearby hospitals and online doctor appointments. Installable as a PWA.

- **Frontend:** React 19 + Vite, React Router, PWA (vite-plugin-pwa)
- **API:** Express 5, JWT auth
- **Database:** a SQLite file on your computer, a [Turso](https://turso.tech) database online (same SQL, `@libsql/client`)
- **Hosting:** Vercel (static frontend + `/api` serverless function)

## Getting started

Requires **Node 22.13+**.

```bash
npm install
cp .env.example .env        # then fill in the values
npm run server              # API on http://localhost:3001 (restarts on change)
npm run dev                 # app on http://localhost:5173
```

The first API start creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Sign in with it and open **Profile → Admin** to add doctors and manage appointments.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run server` / `npm start` | API server (watch mode / plain) |
| `npm test` | API integration tests + frontend logic tests (`node --test`), then the API tests again as they run online |
| `npm run test:turso` | Only the API tests as they run online |
| `npm run lint` | ESLint |
| `npm run build` | Production build to `dist/` |

Tests run the real API against a throwaway SQLite file, so they never touch `server/veda.db` or your Turso database.
The online run uses a stand-in for Turso (`server/tests/turso.js`), so it needs no account.

## The app at a glance

The interface is a phone screen everywhere: full width on phones, a centred phone-size card on larger screens.

| Folder | What is in it |
| --- | --- |
| `src/ui/` | The phone frame, icons, shared pieces and `veda.css`. `screens.js` lists every screen with its tab and back arrow. |
| `src/pages/` | One file per area (Home, Health, FirstAid, Nearby, Doctors, Family, Documents, FollowUps, Chamber, Profile, Settings…). |
| `src/features/` | Logic shared by pages: conditions, hospitals, booking, voice commands. |
| `src/care/` | What a person keeps **on the device**: notes, documents, reminders, family profiles, saved places, follow-ups, chamber. |
| `src/i18n/bangla.js` | The Bangla text for every phrase. Write `t('English')` on a screen and add its Bangla here; a test lists any that are missing. |

The two web fonts (Inter, Noto Sans Bengali) are asked for without holding the page back (`index.html`): the first
screen is drawn in the phone's own fonts at once, and the web fonts take over when they arrive. Before, a font server
that answered slowly kept the whole app blank for as long as it took.

Where data lives:

- **In the account (API):** profile, appointments with real doctors, and the person's own checks saved while signed in.
  A check that reaches the server twice (the phone did not hear the answer on a weak connection) is kept once: the
  phone sends the check's own id along (`client_id`).
- **On the device only:** everything in `src/care/`, separately for each account. The chamber workspace, clinic link and
  follow-ups are a working preview on one device; they are not connected to a real clinic yet. Reminders and
  Saved care say so on their screens, like notes, documents and family profiles.
- **What is being typed.** A note, a reminder and the note to a doctor in a booking are kept as a draft on the device
  while they are typed (`src/care/useDraft.js`), so Back, another screen or a call coming in does not lose them. The
  form says so when it is opened again, with a button to start afresh.
- **Reminders** ring only while Veda is open, every day. One whose time has come stands in a line at the top of the app
  until it is ticked or put away (`src/care/ReminderBar.jsx`), also when Veda was closed at that time. Reminders set
  from a condition's medicines take their times from the dose the page gives (`src/features/conditions/doseTimes.js`:
  "১+০+১" is 08:00 and 20:00, "রাতে" is 20:00). A medicine that is only for when it is needed is not ticked
  beforehand, and one that is not taken by the clock is not offered.
- **Family profiles.** Reminders, notes, documents and saved checks belong to the profile in use. A family member's
  checks stay on the device with the rest of what is kept for them; Health history and Health report show the
  profile in use, and the report's PDF carries that person's name.
- **A guest's data.** What was saved while nobody was signed in joins the account at sign-in: the first time it
  becomes the account's data on that device, later it is added to it (`mergeCare` in `src/care/careStore.js`), so
  nothing saved while signed out is left behind.
- **A sign-in that ends.** A sign-in lasts `JWT_EXPIRES_IN` (7 days by default) and is renewed whenever Veda is opened
  once it is a day old (`GET /api/auth/me`), so one in use does not run out. When it does end by itself (Veda not
  opened for that long, or the password changed elsewhere), the app is a guest's again and a line under the header
  says so, with a way back in (`src/ui/SignedOutBar.jsx`): the person's reminders and notes are on the device, behind
  their sign-in.
- **Health report (PDF).** The PDF's own fonts only write Latin letters, so a name in Bangla is drawn by the browser
  and placed as a small picture (`src/features/conditions/healthReport.js`).
- **Demo screens.** Because of that, the chamber workspace (**Profile → Chamber workspace**, with its sample plans and
  prices) and **Follow-ups → Clinic access** are offered only where sample data is on, and to the admin, whose Profile
  marks the row *Demo*. Anybody else who opens their address is sent on to Profile or Follow-ups
  (`useDemoScreens` in `src/care/CareContext.jsx`). A doctor's real bookings are under **Appointments**.
  A follow-up is set in that workspace, so **Follow-ups** itself is linked from Home, My health and Profile only
  where the workspace is, or for somebody who has a follow-up (`useFollowUps`): anybody else would find it empty
  for ever.
- **Sample data** (sample patients, follow-ups and doctors) appears in development and when `VITE_SAMPLE_DATA=true`.
  A production build starts empty.

## Bookings

1. A signed-in person books a doctor. It appears as *Pending* under **Admin → Consultations**, with their note and the
   video link.
2. The doctor answers it under **Profile → Appointments**: **Accept** or **Decline**. Their Profile says how many
   bookings wait for an answer. The admin can answer in the doctor's place: change the status to *Confirmed* or
   *Cancelled*. Once it is confirmed, the person and the doctor both see **Join video visit** under
   **Profile → Appointments**, and the person's Home shows it as **Next appointment**, also while it waits. A visit can be
   booked for somebody of the family: the doctor and the admin read whom it is for and who booked it
   (`consultations.for_name`). The fee is kept as it was on the day of booking (`consultations.fee`); no money is taken
   in the app. A doctor the admin added signs in
   with the email and password typed in **Add Doctor**.
3. From the visit's start the doctor can tap **Mark as completed**; before it, **Cancel visit** calls an accepted
   visit off. Each of these is asked once more, because none can be taken back
   (`PUT /api/public/consultations/:id/answer`: only the doctor the visit was booked with). A visit cannot be
   completed before it has begun, by the doctor or in the admin panel: closing tomorrow's visit today would offer
   its time to someone else.
   Until it begins the patient can move a visit to another of the doctor's free times (**Change time**,
   `PUT /api/public/consultations/:id/time`); it then waits for the doctor's answer again.
4. Calls run on meet.jit.si, which starts a call only when someone signs in there: the doctor taps **Log-in** on the call
   page and uses Google. The patient needs no account.

**How a booking ends.** A cancelled booking remembers who called it off (`consultations.closed_by`): the patient, the
doctor (a *decline* of a booking that was still waiting, or a visit called off after it was accepted), the clinic, or
nobody: a booking not answered two hours after its time is closed as *Not answered*, and a confirmed visit counts as
completed a day after its start (`server/utils/bookings.js`; this happens whenever somebody looks at bookings, as
nothing runs on a clock). The patient and the doctor read the reason on the appointment's page, and the patient is
offered **Book another time**. A doctor who deletes their account, or whom the admin turns back into an ordinary
user, takes their open visits along: those are cancelled and each patient is told. **Show** is refused for a doctor
whose account is gone or is no longer a doctor's, because nobody could answer a booking made with them.
A doctor's Home says when bookings wait for their answer.

**Times.** Every screen names a visit by its Bangladesh time. On a phone whose own clock is set to another country
the time is marked "(Bangladesh)" and the same moment on the phone's clock is shown beside it
(`src/features/doctors/useVisitTime.js`).
In **Add Doctor** the admin ticks the days a doctor sees patients and gives a start and an end time
(Bangladesh time). Patients are offered 30-minute visits inside those hours on the doctor's next five days. A doctor with
nothing set is offered every day at 10:00, 10:30, 11:00, 3:00, 3:30 and 4:00. A time belongs to one patient: once it is
requested, nobody else can take it until that booking is cancelled, and the API refuses any time the doctor does not offer
(`src/features/doctors/schedule.js`, shared by the app and the API). A completed or cancelled booking cannot be reopened.

**Hiding.** Doctors, added conditions and added guides are never deleted: **Hide** takes one out of the app, **Show**
brings it back. Making a user a *Doctor* under **Users** gives them a doctor profile; fill it in under **Doctors**.

**Booking alerts** tell admins and the doctor about a new booking, the doctor about a visit the admin confirmed or that
was called off, and patients when the doctor or the clinic confirms or cancels theirs, even while Veda is closed. Each person switches them on once per phone or computer:
admins in **Consultations**, everyone else in **Appointments**. On an iPhone, Veda must be on the Home Screen first. The message itself is empty and the device shows
its own text, so no patient details pass through Google or Apple (`server/utils/alerts.js`, `public/booking-alerts.js`).

## Doctors joining by themselves

A doctor does not need the admin to make their account.

1. They sign up like anyone else.
2. At the bottom of the **Doctors** tab they tap **Are you a doctor? Apply to join** (a guest is sent to sign in
   first) and fill in two short steps: their practice (name patients see, kind of doctor, BMDC registration number,
   qualification, experience), then the days, hours and fee. They read it once more and send it.
3. The request waits under **Admin → Doctors → Asking to join**, and the Doctors entry in the admin's menu shows how
   many are waiting. The admin compares the BMDC number with BMDC's own site and chooses **Approve** or **Reject**
   (with a reason).
4. Approved: the doctor is listed at once, the same account becomes a doctor's, and their page shows the registration
   number. Rejected: they stay an ordinary user, read the reason on the same page and can send the request again.

Until it is approved a request is never listed and cannot be booked, also not through the Show switch. The row in the
Doctors tab always says how the request stands. The rules for the form are in `src/features/doctors/application.js`
and are used by the app and the API alike. No push notice is sent for a request or its answer: the admin sees the
number in the panel, and the doctor sees the answer in the app.

## Doctor to see

A condition's page names the kind of doctor to see (*Medicine specialist*, *Child specialist or ENT specialist*…), and
its **Find a doctor** button opens the Doctors list with the doctors of those kinds. If Veda has none of that kind
yet, everyone is shown and the page says so.

- The kinds, with their Bangla names, are in `src/features/doctors/doctorTypes.js` (shared with the API).
- Veda's suggestion for each of its 29 conditions is in `src/features/conditions/doctorFor.js`. It is a first draft
  from common practice and **a doctor has to check it**. A child under 14 starts with the child specialist.
- The clinic's doctor can change any of them without a developer: **Admin → Conditions** lists every suggestion under
  *Doctor to see*; adding a condition with exactly the same name and choosing a doctor there replaces it, for adults,
  for children, or both. A condition the clinic added itself shows only what was chosen for it.
- A doctor's kind is chosen in **Add Doctor** (*Kind of doctor*). Where none is chosen it is read from the typed
  specialization (`kindOfDoctor`), so "ENT & Head Neck Surgery" still counts as an ENT specialist.
- The **specialization** is typed once, in English or in Bangla. The line under a doctor's name shows it to readers
  of that language; readers of the other one see the name of the doctor's kind instead, which Veda has in both
  ("Child health" is "শিশু বিশেষজ্ঞ" in Bangla), unless the app has its own Bangla for the phrase (`specialityOf`).
  A doctor whose kind is unknown shows what was typed, in either language.

## Symptom search

Home and **Check symptoms** search the same way (`src/features/conditions/conditionSearch.js`):

- A condition's names come first, then the other words people use for it: the clinic's own list
  (`matchSymptoms`), Bangla typed in English letters (`banglish.js`) and plain English for a hard name
  (`plainEnglish.js`: "no sleep" for Insomnia, "itching" for Scabies) and Bangla as it is spoken
  (`spokenBangla.js`: "মাথা ঘুরছে" for Vertigo, "ফিভার" for Fever). Those lists hold what the clinic's own
  Bangla words mean and nothing more; **a doctor should read them once**, and decides where a new symptom belongs.
- A word is found from its start, never from its middle: "bp" is not in "(LBP)", a burn is not heartburn.
- A spelling slip is forgiven only in a word of six letters or more ("hedache", "tonsilitis"). One letter makes
  another word of a short one: "rash" is not "kash" (a cough), "hat betha" is a hand and "hatu betha" a knee. So
  the parts of the body are listed in each form people write, and "pain" may be spelled any of its ways.
- A condition's page is addressed by a plain word, `/symptom-checker?id=fever`. Older links and saved checks, which
  carry the id of one age's entry, still open.

Every search box also shows what the words mean when they are no condition's name (`src/features/search/alsoMeant.js`, with the
voice assistant's own rules): "সাপে কেটেছে" offers the snake bite guide, "বুকে ব্যথা" the emergency number and the nearest
hospitals, "দাঁতের ডাক্তার" the doctors.

## Voice control

Veda is for Bangladesh, so voice is built for Bangla first: Bangla as it is spoken, the English words people mix in
("ডক্টর", "ক্লিনিক"), and Bangla typed in English letters ("daktar", "haspatal").

- **One set of rules.** A spoken sentence, a typed command and a tap on the voice bar all go through
  `understand(text, where)` (`src/features/voice/understand.js`), which is plain data and has no React, so every
  phrase is tested in Node (`understand.test.js`, `ownwords.test.js`, `freelines.test.js`, `safety.test.js`, `reminders.test.js`, `dialect.test.js`, `commands.test.js`,
  `controls.test.js`, `words.test.js`).
  `VoiceContext.jsx` carries the answer out. The word lists are in `commands.js`; **the clinic's doctor should read
  these once**: the words that open the "Call 999" button (`CALL_FOR_HELP`, `SERIOUS`, and `AT_ONCE` in `complaints.js`) and the
  words for each first-aid guide (`GUIDE_WORDS`).
- **The person leads, on every screen.** The app still asks its short question on each screen, but nobody is held
  to the words it suggests. Two ways of understanding work together:
  1. *What Veda is for* (`commands.js`): a complaint, an injury, a call for help, a hospital, a doctor, an age.
  2. *Whatever is on the screen* (`controls.js`, `screen.js`): any button, row or switch is tapped by its name
     ("রিমাইন্ডার যোগ করুন", "সেভ করো", "দ্বিতীয়টা খোলো", "নীরব সময় বন্ধ করো"), a box is written in by its label
     ("নাম রহিম উদ্দিন", "সময় সকাল ৮টা", "তারিখ আগামীকাল", or "নোট" and then the words), and any screen is
     left, scrolled and read aloud ("ফিরে যাও", "নিচে যাও", "পড়ে শোনাও").

  The second way reads the page the way a screen reader does, so **no screen is written for voice**: a new screen
  works by voice the day it is built, as long as its buttons have names and its boxes have labels. The first way
  comes first where it knows better (an age opens the guidance at once, an injury opens its guide from anywhere);
  something on the screen comes before the name of another screen; an open sheet's own lines come before both.
- **People's own words.** On 28 December 2026 the voice was tried with 664 lines written by someone who had not seen
  the code, and a third failed. What came of it, each with its cases in `ownwords.test.js`:
  - A complaint is found with other words in between ("পেটে খুব ব্যথা করছে") and with its English word ("স্টমাক পেইন"):
    `complaints.js`. It adds no symptom to a condition, only other ways of saying the clinic's own words. **The
    clinic's doctor should read it once**, with `SERIOUS` in `commands.js`.
  - What is wanted counts, not only the button's name: "হয়ে গেছে, এটা রেখে দাও" is the Save button (`INTENTS` in
    `controls.js`). A box gets the value without the order around it, and one sentence may fill two boxes.
  - "Remind me to take Napa at 8" fills the reminder form and asks before saving. "সেটিংসে গিয়ে …" does the second part
    once the screen is open.
  - What somebody wants is told by the things the sentence speaks of, in any order (`wishes.js`): "আজকের কোনো মেডিসিন মিস করছি
    নাকি" is the reminders of today. The short forms are filled from one sentence (`forms.js`), a reminder takes every time that
    was said (`times.js`, `reminders.js`: "সকাল আটটায় আর রাত নয়টায়" is two), what takes several steps is done in `deeds.js`, and a
    question on an open first-aid guide is answered with the guide's own step (`steps.js`).
  - A complaint Veda has nothing for is answered as such, with where to turn, instead of "I didn't get that".
  - Regional, old-fashioned and hurriedly typed Bangla ("পুইড়া গেছে", "মুছিয়া দিন", "hsptl kothay") is read a second
    time as standard words: `dialect.js`, mostly a few regular endings. What is dictated into a box is left as it was said.
  - **Never softened:** what cannot wait opens the "Call 999" button at once (`needsHelpNow`, `complaints.js`: pain in the chest
    with sweat or in the arm, no breath, somebody who does not wake, a child that swallowed something, much blood, words of
    ending one's life). Other pain in the chest, an injury or a pregnancy opens no page, also when a complaint that Veda has is
    named with it (`isBeyondVeda`); the answer names the ambulance first. How long something has lasted is never taken for an age
    (`ageIn`), and "জ্বরে গা পুড়ে যাচ্ছে" is a fever and no burn. The cases are in `safety.test.js`. **Both lists are for the clinic's
    doctor to read.** Before something that cannot
    be undone only a plain yes counts (`plainAnswer`, `words.js`).
  - **Write new test lines with someone who does not know the word lists.** Lines by whoever wrote the rules only
    repeat what the rules already know: ours had shown 100%.
- **The connection.** The recogniser needs the network and says nothing while it waits for it. After 7 seconds the app
  says the connection is slow and tries again; one network error is retried twice. When voice does turn itself off,
  the reason stays in the bar with a way to turn it on again, or to type. A line can be typed on every screen.
- **Tapping the microphone listens at once**; the screen's question is shown, not spoken, because the app cannot hear
  while it talks. Only a first-aid guide still reads its step first. Tapping the bar interrupts a spoken answer.
- **Before a tap that deletes, sends or ends something** ("ইতিহাস মুছুন", "বুকিং নিশ্চিত করুন", "Sign out") the app
  asks, and taps only after a clear yes. What a browser opens only for a real finger is left to the finger and
  said so: a phone call, a file chooser, a download, a share sheet, another site.
- **English screens, Bangla voice.** A button's name is known in both languages (`bangla.js`, read both ways). An
  English name read aloud comes back from the recogniser in Bangla letters ("ডকুমেন্টস", "কোয়ায়েট আওয়ার্স"): it is
  told by its sound, consonants only (`words.js` `consonants`).
- **Voice has its own language**, Bangla until the person chooses English on the Voice screen, whatever language the
  screens are in: many people read English screens and speak Bangla. Saying "ভাষা পরিবর্তন করো" changes both.
- **Spelling that means nothing is ignored** (`words.js` `fold`): a chandrabindu left out, ড় heard as র, a long vowel
  for a short one. This is for commands only: two conditions differ by a chandrabindu alone (মুখে ঘা, মুখে ঘাঁ).
- **Ages.** The recogniser writes small numbers as words, so "দুই বছর", "দেড় বছর" and "একবছর" are read as numbers,
  whole words only (সাতাশ is never সাত). A temperature is not an age ("জ্বর 103"). When the recogniser's own
  guesses are a child's age and an adult's ("সাত বছর | 60 বছর", "fifteen | fifty"), the app asks which and takes
  neither.
- **A second guess of the recogniser** is used only for a command, an answer to the app's own question, a first-aid
  guide or the call for help. Never to pick a condition, which leads to medicines.
- **What the app says is short**, because the microphone is off while it talks, and every line is also shown on the
  screen (`replies.js`): a phone may be silent, or have no Bangla voice.
- **It stops by itself**: without a connection (the recogniser needs one), without the microphone, and after three
  minutes with nothing understood (ten on a first-aid guide). The reason is shown.
- **Not by voice:** a password, an email address and a phone number are typed, on every screen. In the test an
  address was heard with a wrong letter and a number lost four digits, and one that is wrong but looks right is
  worse than none.
- **Speed.** Each thing said is compared with every name on the screen, so a name is worked out once and kept, and
  of a long list the first 300 lines are looked at. On the list of places that is under half a second on a phone six
  times slower than a laptop.
- The call itself is never placed by the app: the button opens and the person taps it.

Voice is checked with real speech played into Chrome's own recogniser, and on a real phone by a person: one-word
commands and regional accents can only be judged there.

## Hospitals (Nearby)

**Search by name.** The list has a search field. A name or an area typed there ("square", "ad-din", "mirpur", in
English or Bangla) is looked for among every place that is on the phone, which is at least the person's own
division, however far away, nearest first. When nothing fits, **Search all of Bangladesh** fetches the other
divisions too (`chooseQuery` and `searchEverywhere` in `src/features/nearby/useHospitals.js`). The map shows the same
places and names the search beside their number.

Nearby shows places from three sides (`src/features/nearby`):

1. **The country's places**, `src/data/hospitals/`: about 36,900 hospitals, clinics, union health centres, community
   clinics and diagnostic centres in all 64 districts, each with its kind, district and upazila. About 22,300 have
   a position and a pin on the map; about 14,500 are known by their upazila or union only. An upazila is written one
   way, the registry's (`UPAZILA_NOW` in `scripts/build-hospitals.mjs` has the 47 the map spells differently), and
   the areas have their Bangla names for Bangla readers (below). There is one file for
   each division (380 KB to 1.6 MB); Nearby fetches only the division it needs (`index.js` says which, from the squares
   in `src/features/nearby/cells.js`), and the offline cache keeps all eight, so Nearby also works without a
   connection. The files are made from three sources:
   - **The map**: OpenStreetMap (© OpenStreetMap contributors, Open Database License). About 2,700 places, drawn by
     people looking at the place. Most come from the *Bangladesh Health Facilities (OpenStreetMap Export)* of the
     Humanitarian OpenStreetMap Team. That export only has what is tagged as a hospital or clinic, and many large
     hospitals are drawn as a building instead (Sher-e-Bangla Medical College Hospital in Barishal is one), so
     `scripts/find-on-map.mjs` also asks OpenStreetMap's search for each large hospital of the registry by name.
     The rules for taking an answer are in `scripts/map-names.mjs`, with a short table (`ALSO_CALLED`) of hospitals
     the map knows under another name, each one looked at by hand: add a hospital there when it is on the map but
     the search by its registry name does not find it. A hospital that moved or was renamed is such a case:
     Bashundhara Ad-din Medical College Hospital in Keraniganj stands where the map has "Ad-din Momin Medical
     College". Villages are mapped less well than towns.
   - **The government's list**: the DGHS Facility Registry, <https://hrm.dghs.gov.bd/public/facility-registry>,
     which gives about 31,100 places, most of the Bangla names, and a mobile number for about 22,400 places.
     Its pages state no licence. What is a hospital is read from the registry's type of facility; its "function"
     column is empty for thousands of hospitals.
   - **Overture's places**: Overture Maps Foundation, <https://overturemaps.org>, publishes one list of places for
     the whole world; in Bangladesh nearly all of it comes from Meta's pages, a little from Microsoft (both under
     CDLA Permissive 2.0, <https://cdla.dev/permissive-2-0/>) and from Foursquare (© 2024 Foursquare Labs, Inc.,
     Apache 2.0, <https://www.apache.org/licenses/LICENSE-2.0>).
     `scripts/fetch-overture.mjs` reads Bangladesh's places of care out of it: 15,400 rows in the release of
     16 December 2026. It knows many private hospitals, clinics and diagnostic centres that the other two do not:
     about 3,100 places are listed from it alone, and it says where another 1,000 of the registry's stand.

   **How far the registry's positions can be trusted.** They were typed in by each facility. Of 20 registry places
   looked up by hand on Google Maps on 25 December 2026, Google knew 14 by name, and 5 of those 14 stood a
   kilometre or more from the registry's position. So the script does not use a position that is rough, shared by
   three or more different facilities, in another district or division than the map knows there, or far from the
   rest of its upazila or union (about a third of the positions), and a facility the map has too is listed once, at
   the map's position. "Far" is 10 km or more in a country upazila; in a city, where a thana is a few kilometres
   across, it is 4 km (`inACity`): Labaid Cardiac Hospital of Dhanmondi had its pin 5 km off. What is left is marked `unsure`: the app
   writes "about" before its distance and says on its page that the position and the number are unchecked.
   **Nobody has checked these positions or called these numbers.**

   **Names.** A long name is cut at its first comma, because what follows is mostly the address; a part that says what
   the place is stays (`tidyName` in `placeRules.js`): "Square Hospitals Limited, Diagnostic & Consultation Center" is a
   diagnostic centre and not the hospital. Two houses of one laboratory ("Unit- 1", "Unit- 02") are two places. A
   school or an office that is named after a hospital is not listed.

   **A facility without a usable position is still there.** Leaving such rows out made Nearby miss places people
   know. A facility of the registry that neither the map nor Overture can place is listed as `rough`: known by its
   area only, shown as "in Bhairab, Kishoreganj", without a pin and without a map on its page, after the places
   whose distance is known, and searched for by name.
   - A hospital, clinic or diagnostic centre (about 5,800) is listed by its upazila. Where its typed-in position
     was only rounded, or was the town's centre typed in for everyone, that point decides whether it is within
     reach of the person; otherwise the middle of its upazila does.
   - A village's community clinic or a union's health centre (about 8,800: a third of the union centres and a
     tenth of the community clinics have no position at all in the registry, and 3,000 more have one that is
     plainly wrong) is listed by its union, "in Bahagili, Kishoreganj, Nilphamari", at the middle of the union's
     other facilities. No map service finds such a clinic by its name, so the row only says that it is there,
     in which union, and often gives a number to call.
   - Not listed this way: rows of the NGO types whose name is an organisation's and not a place's ("Swanirvar
     Bangladesh-Bhairab"), and rows whose upazila nothing can place.

   **How far Overture can be trusted.** Its pins were set by whoever made the page. Measured against the map (363
   places that both have under one name): 76 in 100 within 200 m, 80 within 500 m, 14 more than a kilometre off,
   some of those dropped on the wrong town altogether. And a third of what it files as a hospital is none: a
   doctor's own page, an agent's office for hospitals abroad, a shop that mends telephones. So:
   - a row is taken only when its name says hospital, clinic, diagnostic centre or the like, the rules of
     `placeRules.js` let it through, Overture does not file it under something else, and its confidence that the
     place exists is 0.3 or more (places that Google Maps shows too are found down to there). A name that says it
     less plainly ("Epic Health Care", "Rx Point Lab") is taken where Overture files the place under health care
     with a confidence of 0.6 or more. That makes about 5,850 of the 15,400 rows;
   - a pin far from the other pins of both its town and its postcode is left out; so is an upazila health complex
     that is none of the registry's, and a hospital named after one district with its pin in another;
   - a place the map has too is listed once, at the map's position;
   - a place the registry has too stays the registry's entry. Where its own position lies within 350 m of the
     pin, two sources agree and the position counts as confirmed (about 580 places). Where it does not, or the
     registry has none, the entry is moved to the pin, if the pin lies in the upazila the registry names (about
     430 places), and stays `unsure`;
   - what only Overture has (about 3,100 places) is `unsure` as well, and the app says on its page that the
     position is from Overture Maps and unchecked. Its upazila is worked out from the places around the pin, so
     near a border it can name the neighbouring one;
   - a pin that three or more of Overture's rows share is no place's pin. A page whose owner named only the town
     gets the town's point, and so does every other such page: 1,190 of the 15,381 rows stand on 222 such points,
     83 of them on one point in the middle of Dhaka, among them a hospital in Keraniganj and a clinic whose address
     is in Barishal. No registry entry is moved to such a point, and a place that only Overture has there (about
     165) is listed as `rough`, by its district alone, without a pin and without a distance;
   - a registry row without a usable position gives the map's or Overture's place of that name its Bangla name,
     its number and its upazila (about 825 rows).
   Names are matched by spelling and, because a fifth of Overture's names are in Bangla only and the registry
   spells one English word five ways in Bangla, by sound (`scripts/name-sounds.mjs`): "নিউ ঢাকা মডার্ন ক্লিনিক" is
   "New Dhaka Modern Clinic". A phone number from Overture is marked in the files and the app says whose it is.
   **Nobody has checked these pins or called these numbers either.**

   **One place, one entry; one number, one place.** One mobile number and one name in one district is one place
   listed twice (a hospital's second page, or a registry row for a place whose page has its pin elsewhere): it is
   listed once, about 370 times. Village clinics are left alone, because two of one union often give one number. A
   number that then still stands at differently named places in more than one upazila is shown at none of them
   (about 200 places): it cannot be the number of each. Within one upazila it stays (a hospital and its laboratory),
   and so it does for places of one name (two branches).

   **A name has to name a place** (`placeRules.js`). Not listed: a name that only says the kind of place
   ("Hospital", "ক্লিনিক"), a person's name by itself on the map or in Overture, and a place for looks ("… Hair
   Care", "… Aesthetics"). A village clinic whose registry row gives only its village ("Habla Dakshin") is shown as
   "Habla Dakshin Community Clinic", which is what its Bangla name says.

   **What is still missing.** On 25 December 2026 the hospitals, clinics and diagnostic centres that Google Maps
   shows were read off by hand in six places (Hasnabad in South Keraniganj, Mirpur 10, GEC Circle in Chattogram,
   the middle of Bogura, Sreemangal, Bhairab): 201 in all. A script matched them by name and the result was read
   through: 93 are listed within 300 m of where Google has them, about 17 more are listed further off (a typed-in
   position or a pin that is off), about 13 are listed by their upazila only, and about 78 are not listed. Those
   are in none of the three sources. Google's own list may not be copied into a list of places such as this one (its terms forbid
   that), so a place that only Google knows can only come in from somebody who knows the place.

   **Large hospitals** (medical college hospitals, district hospitals, national institutes, upazila health
   complexes: about 830 rows of the registry) are not left out for want of a position. About 145 were found on the
   map by name and stand at the map's position (25 of them compared with Google Maps: all within 140 m). The
   others stand at the registry's position as `unsure`, at Overture's pin, or, when there is none that can be
   used, are listed as `rough` like any other facility without a position (about 270), also where the upazila is
   large or new, or only the district is named. A point that three or more different facilities share is not
   such a position: it is where one of them stands at most. Nine units of the armed forces, which are no
   hospitals a person can walk into, are not listed. All 552 public hospitals of the health directorate's table
   of beds (as copied to Kaggle in June 2024) are in the list. Every health complex, district hospital and
   medical college is in the registry, so Overture only gives these a pin: one of its own that matches none of
   them is not listed. The map can be wrong too: its "Shaheed Tajuddin Ahmad Medical College Hospital" in Gazipur
   stands 2 km from where Google Maps has that hospital, and the registry's position 300 m from it, so both are
   listed.

   **Directions.** For a place at the map's position, for one whose registry position Overture confirms, and for
   a village clinic or union centre of the registry, Directions leads to the position. For any other place it
   opens the map service's *search* for the name: asked for directions to a name it does not know, Google Maps
   quietly led to some other place in three of four tries (a pharmacy for a diagnostic centre, another hospital,
   another village's clinic), and a pin or a typed-in position may be off.

   The data in `src/data/hospitals/` is under the Open Database License as far as it comes from OpenStreetMap, apart
   from the rest of this repository.
2. **Veda's own Dhaka hospitals**, `src/data/bangladeshHospitals.js`: 35 entries. Their positions were taken from
   OpenStreetMap in December 2026; two are not on the map, are placed roughly and are marked in the file (Directions
   searches for them by name). Their phone numbers were read on each hospital's own site, or for four government
   hospitals in the health directorate's registry, on 24 December 2026; each entry names the page in `source` and
   the day in `checked`. Nobody has called them. Three hospitals show no number because none could be confirmed.
   Before changing a number, read it on the official page and update `checked` and `source`.
   Their **Location** line comes from the files of the first source (`OWN_AREAS`): the district, and before it the
   upazila (in the city, the thana) only where the map's entry and a registry row for that hospital name the same
   one. For these hospitals the two differ as often as not, so 22 of the 35 say "Dhaka" and no more.
3. **The live map search** (Overpass), when it answers: it adds phone numbers and places newer than the files.
   When it does not answer, nothing is said, because the places are already shown.

On the map, places that would cover each other share one pin with their number. Touching it zooms in; where the
places stand on one spot (one building, or one point given for several), no zoom would part them, so the pin opens
a list of them instead.

While Nearby is open the app follows the phone's position as exactly as the phone gives it (GPS when it has it) and
shows it as a blue dot above the pins, with a faint circle when the phone is unsure by more than 30 m. The first
position places the list; after that the list is placed again only when the person has moved 150 m. If no position
comes within ten seconds, or it is refused, central Dhaka stands in and the page says so.

The list shows the nearest 300 places and more on request; the person can also choose one kind of place. The places
known by their area only come last, under a line that says so. A whole division has up to 9,300 places.

**Kinds.** A hospital, a clinic or a diagnostic centre is what its name says (`statedKind` in `placeRules.js`); where
the name says nothing, what the map or the registry files it under. Where the registry has one facility twice, as the
hospital and again for its laboratory or its clinic, the entry is shown under the hospital's name. A village clinic
or a union's centre is what the registry's type says.

**Areas in Bangla.** Each file also holds the Bangla names of its districts and upazilas and of about 3,000 of the
4,800 unions (`DISTRICTS_BN`, `UPAZILAS_BN`, `UNIONS_BN`). The districts and the cities' thanas are written out in
`scripts/area-names.mjs`; the rest is read off the registry's own Bangla names: "বাহাগিলী ইউনিয়ন স্বাস্থ্য কেন্দ্র" in
the union the registry calls "Bahagili" says how that union is written. A piece of a name is taken only where it
sounds like the English name and stands where a place name stands, and the spelling most facilities use wins. So a
union's name is spelt as the registry's own facilities spell it, which is not always the official spelling, and a
union none of them spells out stays in English.

A place's page has the division in its address (`/nearby/gov-123?in=dhaka`), so a link sent to somebody fetches that
one file. An address without it looks through the files one after the other, the likeliest first.

To renew the places, download the GeoJSON zip from <https://data.humdata.org/dataset/hotosm_bgd_health_facilities>
and unpack it; export the registry to Excel as `scripts/read-registry.py` describes; then run

```bash
python3 -I scripts/read-registry.py path/to/registry.xlsx path/to/rows.jsonl
npm install --no-save hyparquet hyparquet-compressors
node scripts/fetch-overture.mjs path/to/overture-places.jsonl
node scripts/build-hospitals.mjs --map path/to/health_facilities.geojson --registry path/to/rows.jsonl --overture path/to/overture-places.jsonl --overture-release 2026-12-16.0 --found path/to/found.json --wanted path/to/wanted.json
node scripts/find-on-map.mjs path/to/wanted.json path/to/found.json
node scripts/build-hospitals.mjs --map path/to/health_facilities.geojson --registry path/to/rows.jsonl --overture path/to/overture-places.jsonl --overture-release 2026-12-16.0 --found path/to/found.json --wanted path/to/wanted.json
```

`fetch-overture.mjs` reads Overture's newest release with range requests, about 100 MB of one 810 MB file, and
says which release it read: give that to `--overture-release`. It needs the two packages of the line before it,
which the app itself does not use.

The first build writes the large hospitals the map's export lacks (`wanted.json`); `find-on-map.mjs` looks for them
on the map by name, one search a second (about 1,250 searches the first time, twenty minutes or more), and keeps
every answer in `found.json`, so a later run only asks for what is new; the second build uses the answers. Run the
two again until the build says nothing is left to look for. Read what
the build prints (what was left out and why, what was folded into what, which entries it took for the saved Dhaka
hospitals, and which large hospitals are still without a place), then run `npm test`. What counts as a place of
care, its kind and how names are written is in `src/features/nearby/placeRules.js`. Keep the downloaded files,
`overture-places.jsonl` and `found.json` out of this repository.

## Forgotten passwords

Veda sends no email, so it cannot mail a reset link. **Forgot password?** on the sign-in page tells the person to ask the
Veda team; set `VITE_SUPPORT_CONTACT` to show how to reach you. Under **Admin → Users → New password** the admin types a
new password and passes it on. That signs the person out everywhere, and they change it under **Privacy & settings**.

## What the clinic adds in the admin panel

The 29 conditions with their medicines and the ten first-aid guides are part of the app (`src/data`) and are not listed
in the admin panel. What the admin adds there is fetched when Veda opens and kept on the device for offline use
(`src/features/content`):

- **A condition with a new name** appears in the symptom search (Home, Check symptoms and a typed command) with its
  guidance and warning signs. It has no medicines, and can be saved to the history like any other.
- **A condition named exactly like a built-in one** (for example "Dengue Fever") only lends its "When to see a doctor"
  lines to that condition's page, under *When to seek care*. Without such lines that part of the page only says to
  check with a doctor before taking any medicine.
- **A first-aid guide** appears in the First aid list after the built-in ones. It needs a title of its own: one of
  the ten built-in titles is refused, because the list would show two guides of one name.

A change made in the admin panel is on a phone the next time Veda opens, or comes back to the front after ten minutes:
the server is asked first, and the copy kept on the phone is only for when there is no connection.

Bangla lines are shown as the admin typed them; where they are left empty, Bangla readers see the English lines.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `JWT_SECRET` | **Yes in production** | Random string, 32+ characters. The API refuses to start in production without it. Also signs booking alerts. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | **Yes in production** | Admin account created on first start (no default admin in production). |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | **Yes on Vercel** | The online database. Vercel adds both when you connect Turso to the project. Leave them empty on your computer. |
| `DATABASE_PATH` | No | Where the SQLite file lives when Turso is not used. Default `server/veda.db`. |
| `ALLOWED_ORIGINS` | Only for cross-domain setups | Comma-separated browser origins allowed to call the API. Not needed when the app and API share a domain (the Vercel setup). |
| `JWT_EXPIRES_IN` | No | How long a sign-in lasts without Veda being opened, default `7d`. One in use is renewed. |
| `TRANSLATION_ENABLED` | No | `false` skips machine translation when admins add content. |
| `VITE_API_BASE` | No (frontend) | API base URL if the API is on another domain. Defaults to `/api`. |
| `VITE_SAMPLE_DATA` | No (frontend) | `true` fills a production build with sample patients, follow-ups and doctors, for demos only. |
| `VITE_SUPPORT_CONTACT` | No (frontend) | Shown under **Forgot password?**, for example a phone or WhatsApp number. |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Deploying (Vercel + Turso)

Vercel serves the app and runs the API; Turso keeps the data. `vercel.json` already holds the build settings.

1. In Vercel choose **New Project**, import this repository, add `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`
   under Environment Variables, and press **Deploy**.
2. Add [Turso Cloud](https://vercel.com/marketplace/tursocloud) from the Vercel Marketplace, create a database in
   Mumbai (`aws-ap-south-1`, next to the API) and connect it to the project.
3. Open **Deployments → … → Redeploy** and press **Redeploy** again in the dialog. New variables only reach new
   deployments, so a push to `main` does the same.
4. Open `/api/health` on the live address. It should say `"status":"ok","database":"ok"`; when a setting is missing it
   says which one.
5. Sign in as the admin and add doctors under **Profile → Admin**.

The first request creates the tables and the admin account, so the online database starts empty and nothing is copied
from `server/veda.db`. Every push to `main` goes live.

On a host with its own disk, leave the Turso variables empty and point `DATABASE_PATH` at a file on that disk instead.

Rate limiting is in-memory per instance; put a shared store or an edge rate limiter in front if abuse appears.

### How a new version reaches a phone

The browser looks for a new version whenever Veda is opened and fetches it in the background (`src/pwa.js`). Changing to it
reloads the page, so that waits until nobody is writing, listening or following a first-aid guide: a line at the top of the
next screen offers **Reload**, Veda changes by itself when it is put away from Home or Profile with nothing typed, and
otherwise at the next opening. Versions from before 30 December 2026 reloaded the page as soon as the new one had arrived.

## Android app (APK)

`android/` is a small app that opens the live site full screen in the phone's own Chrome. Sign-in, voice and offline work
as they do on the web, and a push to `main` updates it too. A new APK is only needed when the address, name or icon changes.

```bash
cd android
./gradlew assembleRelease     # build/outputs/apk/release/Veda-release.apk
```

It needs a JDK (17 or newer, `JAVA_HOME`) and the Android SDK (`ANDROID_HOME`). The address, package name and version are in
`build.gradle`; raise `versionCode` for every APK you give out.

- **Keep a backup of `android/veda.jks` and `android/keystore.properties`.** They sign the app and are never committed.
  An APK signed with another key cannot update an installed one; people would have to remove the app first.
- `public/.well-known/assetlinks.json` names that key and package, which is what lets Chrome hide the address bar.

## Security notes
- Passwords are hashed with bcrypt; sessions are signed JWTs. Changing a password signs out other devices.
- Roles are read from the database on every request, so role changes take effect immediately.
- Login/registration are rate limited; inputs are validated server-side; errors never leak internals.
- A password has eight characters or more and is not one anybody would guess (`12345678`, `qwertyui`, `password1`,
  one or two characters repeated); a new password is not the current one again. The forms and the API use the same
  rule (`src/features/account/passwordRules.js`).
- The API answers in English. A Bangla screen shows its messages in Bangla (`src/i18n/serverText.js`); a test fails
  when a message the phone app can be shown has no Bangla.
- No other site can show Veda's pages inside a frame (`vercel.json`). `public/robots.txt` keeps search engines out
  while Veda is being tested; change its last line to `Allow: /` at launch.
- A new email address in the profile needs the current password: whoever holds an unlocked phone could otherwise take
  the account over. An email address and a mobile number are checked by one rule in the forms and the API
  (`src/features/account/contactRules.js`).
- Users can delete their account and saved checks from **Privacy & settings**. Checks are saved only when the person taps
  **Save to history**; otherwise they are counted without saying who looked.

## Medical content
Condition protocols come from a doctor's clinic notebook (`src/data/medicalData.js`). The app always shows a
notice that this is general guidance, not a personal prescription.

Still to be settled by a registered doctor (none of it is decided in code):
- Doses, and some of the conditions for taking a medicine, are written in Bangla only. English readers see a line above
  the medicines telling them to ask a doctor or pharmacist if they cannot read them.
- Fever lists two paracetamol products at every age (for adults *Napa Extend* and *Napa One*). Whether the second
  replaces the first or is added to it is not written down.
- Fever for the two youngest ages had "Supp. Ace … ১টি কাঁচি পায়ুনলে" ("one pair of scissors"), plainly a slip of the pen.
  It says "১টি সাপোজিটরি" since 30 December 2026.
- On that day 14 pairs of advice lines were found where the Bangla said less than the app's own English, or something
  else (dengue's danger signs and painkillers, salt in oedema, an asthma inhaler…). The Bangla now says what the
  English says; no dose was changed.
- Dengue names "danger signs" in both languages without listing them.
- "When to seek care" has no warning signs until the clinic types them in (see *What the clinic adds*).
