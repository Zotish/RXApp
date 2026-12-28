/* What the voice assistant says, in Bangla and in English. Each line is also shown on the screen, for a phone that
   is silent or has no voice for the language.
   Short on purpose: the microphone is off while the app talks, so a long sentence is time the person cannot speak. */
const REPLIES = {
  /* ---------- what each screen asks ---------- */
  menu: ['বলুন, কী সমস্যা? যেমন: জ্বর, ডাক্তার, হাসপাতাল।', 'What do you need? For example: fever, doctor, hospital.'],
  symptoms: ['রোগের নাম বলুন। যেমন: জ্বর, কাশি।', 'Say the condition. For example: fever, cough.'],
  age: ['{name}। রোগীর বয়স কত?', '{name}. How old is the patient?'],
  guidance: ['{name}, {age}। পরামর্শ স্ক্রিনে দেখুন।', '{name}, {age}. The guidance is on the screen.'],
  firstAid: ['কী হয়েছে বলুন। যেমন: পুড়ে গেছে, সাপে কেটেছে।', 'What happened? For example: a burn, a snake bite.'],
  guide: ['{name}। ধাপ শুনতে বলুন "পরের ধাপ"।', '{name}. Say "next" to hear the steps.'],
  hospitals: ['কাছের হাসপাতাল দেখানো হচ্ছে। অন্য এলাকা চাইলে নাম বলুন।', 'Showing hospitals near you. Say an area for another place.'],
  doctors: ['কোন ধরনের ডাক্তার? যেমন: শিশু, মেডিসিন।', 'What kind of doctor? For example: child, medicine.'],
  body: ['শরীরের কোন অংশে সমস্যা? যেমন: মাথা, পেট।', 'Which part of the body? For example: head, stomach.'],

  /* ---------- a condition and the age ---------- */
  noAge: ['বয়স বুঝিনি। যেমন বলুন: ৫ বছর, বা বড় মানুষ।', "I didn't get the age. Say, for example: 5 years, or adult."],
  temperature: ['এটা জ্বরের মাপ। রোগীর বয়স বলুন, যেমন: ৫ বছর।', "That is a temperature. Say the patient's age, for example: 5 years."],
  ageUnclear: ['বয়স ঠিক শুনিনি। রোগী শিশু, না বড় মানুষ?', 'I am not sure of the age. Is the patient a child or an adult?'],
  whichMine: ['আপনার বয়স কত বছর?', 'How old are you?'],
  thenSay: ['পরে বলুন "{also}"।', 'After that, say "{also}".'],
  ageAndThen: ['আগে {name}। পরে বলুন "{also}"। রোগীর বয়স কত?', 'First {name}. After that, say "{also}". How old is the patient?'],
  whichChild: ['শিশুর বয়স কত বছর?', 'How old is the child, in years?'],
  whichBaby: ['শিশুর বয়স কত? মাস বা বছর বলুন।', 'How old is the baby? Say months or years.'],
  newborn: ['৭ মাসের কম বয়সী শিশুর জন্য এখানে কোনো তথ্য নেই। শিশুকে ডাক্তার দেখান।', 'There is no guidance here for babies under 7 months. Please take the baby to a doctor.'],
  noGuidanceForAge: ['এই বয়সের জন্য তথ্য নেই। যেসব বয়সের তথ্য আছে: {ages}।', 'There is no guidance for that age. Available: {ages}.'],
  reminder: ['রিমাইন্ডার ফর্ম খোলা হয়েছে। সময় বেছে নিয়ে সেভ করুন।', 'The reminder form is open. Choose the times and save it.'],
  search: ['"{words}" নিয়ে যা পেয়েছি স্ক্রিনে দেখুন।', 'Here is what I found for "{words}".'],

  /* ---------- first aid and the emergency call ---------- */
  // A web page cannot place the call itself: the button opens, the person taps it.
  call: ['স্ক্রিনে "৯৯৯-এ কল করুন" বাটনে চাপুন।', 'Tap "Call 999" on the screen.'],
  firstAidUnknown: ['বুঝিনি। যেমন বলুন: পুড়ে গেছে, রক্ত পড়ছে, অজ্ঞান।', "I didn't get that. Say, for example: burn, bleeding, fainted."],

  /* ---------- hospitals ---------- */
  hospitalsNear: ['আপনার কাছের হাসপাতাল দেখানো হচ্ছে।', 'Showing hospitals near you.'],
  hospitalsDivision: ['{name} বিভাগের হাসপাতাল দেখানো হচ্ছে।', 'Showing hospitals in {name} division.'],
  hospitalsNamed: ['"{words}" নামে যা আছে, তালিকায় দেখুন।', 'Places named "{words}" are in the list.'],
  hospitalMap: ['ম্যাপ দেখানো হচ্ছে।', 'Showing the map.'],
  hospitalList: ['তালিকা দেখানো হচ্ছে।', 'Showing the list.'],
  hospitalOpened: ['{name} খোলা হয়েছে। কল করতে ফোন নম্বরে চাপুন।', '{name} is open. Tap the phone number to call.'],
  hospitalNone: ['তালিকায় এখন কোনো হাসপাতাল নেই।', 'There is no hospital in the list yet.'],
  hospitalCall: ['কল করতে স্ক্রিনের ফোন নম্বরে চাপুন।', 'Tap the phone number on the screen to call.'],
  hospitalsUnknown: ['এলাকার নাম বলুন, অথবা: ম্যাপ, তালিকা, কল।', 'Say an area, or: map, list, call.'],

  /* ---------- doctors ---------- */
  doctorKind: ['{name} দেখানো হচ্ছে। বুক করতে বলুন "বুক করো"।', 'Showing: {name}. Say "book" to book a visit.'],
  doctorKindNone: ['{name} এখন নেই। সব ডাক্তার দেখানো হচ্ছে।', 'No {name} yet. All doctors are shown.'],
  doctorKindShown: ['{name}। তালিকা স্ক্রিনে দেখুন।', '{name}. See the list on the screen.'],
  doctorAll: ['সব ডাক্তার দেখানো হচ্ছে।', 'All doctors are shown.'],
  doctorsNone: ['Veda-তে এখনো কোনো ডাক্তার নেই। কাছের হাসপাতালের জন্য বলুন "হাসপাতাল"।', 'There are no doctors on Veda yet. Say "hospital" for hospitals near you.'],
  doctorNamed: ['{name}। বুক করতে বলুন "বুক করো"।', '{name}. Say "book" to book a visit.'],
  doctorSeveral: ['এই নামে কয়েকজন আছেন। স্ক্রিনে দেখুন।', 'Several doctors have this name. See the screen.'],
  doctorUnknown: ['এই নামে কাউকে পাইনি। ধরন বলুন, যেমন: শিশু, মেডিসিন।', 'I found no one by that name. Say a kind, for example: child, medicine.'],
  book: ['{name}। তারিখ ও সময় বেছে নিন।', '{name}. Choose a date and time.'],
  bookNone: ['তালিকায় কোনো ডাক্তার নেই।', 'There is no doctor in the list.'],

  /* ---------- body map ---------- */
  bodyArea: ['{name}। রোগের তালিকা দেখতে বলুন "দেখাও"।', '{name}. Say "show" to see its conditions.'],
  bodyUnknown: ['বুঝিনি। বলুন: মাথা, গলা, বুক, পেট, পিঠ, ত্বক, হাত বা পা।', "I didn't get that. Say: head, neck, chest, stomach, back, skin, arm or leg."],

  /* ---------- language, account, screens ---------- */
  languageAsk: ['কোন ভাষা? বাংলা না ইংরেজি?', 'Which language? Bangla or English?'],
  languageSet: ['এখন থেকে বাংলায়।', 'English from now on.'],
  logoutAsk: ['লগ আউট করবেন? হ্যাঁ বা না বলুন।', 'Log out? Say yes or no.'],
  logoutDone: ['লগ আউট হয়েছে।', 'You are logged out.'],
  logoutNo: ['ঠিক আছে, লগ আউট করিনি।', 'All right, you are still signed in.'],
  notSignedIn: ['আপনি লগইন করা নেই।', 'You are not signed in.'],
  opened: ['খোলা হয়েছে।', 'Opened.'],

  /* ---------- anything on a screen: tapped, switched, written in, read ---------- */
  tapped: ['{name}।', '{name}.'],
  tapAsk: ['"{name}" চাপব? হ্যাঁ বা না বলুন।', 'Tap "{name}"? Say yes or no.'],
  tapNo: ['ঠিক আছে, চাপিনি।', 'All right, not tapped.'],
  cannotUse: ['"{name}" এখন ব্যবহার করা যাচ্ছে না।', '"{name}" cannot be used right now.'],
  // A browser opens a file chooser, a download, a call or another site only for a real tap.
  tapYourself: ['"{name}" নিজে চাপুন। এটা অ্যাপ নিজে থেকে খুলতে পারে না।', 'Please tap "{name}" yourself. The app cannot open it for you.'],
  switchedOn: ['{name}: চালু।', '{name}: on.'],
  switchedOff: ['{name}: বন্ধ।', '{name}: off.'],
  checked: ['{name}: বেছে নেওয়া হয়েছে।', '{name}: selected.'],
  unchecked: ['{name}: বাদ দেওয়া হয়েছে।', '{name}: not selected.'],
  noSuchLine: ['তালিকায় এতগুলো নেই।', 'The list does not have that many.'],
  closed: ['বন্ধ করা হয়েছে।', 'Closed.'],
  filled: ['{name}: {value}।', '{name}: {value}.'],
  fieldAsk: ['{name}: কী লিখব, বলুন।', '{name}: say what to write.'],
  writeNo: ['ঠিক আছে, লিখিনি।', 'All right, nothing written.'],
  noField: ['কোন ঘরে লিখব? ঘরের নাম বলুন।', 'Which box? Say its name.'],
  fieldTyped: ['{name} লিখে দিন। এটা মুখে নেওয়া হয় না।', 'Please type the {name}. It is not taken by voice.'],
  notATime: ['সময়টা বুঝিনি। যেমন বলুন: সকাল ৮টা।', "I didn't get the time. Say, for example: 8 in the morning."],
  notADate: ['তারিখটা বুঝিনি। যেমন বলুন: আজ, আগামীকাল, বা ২৮ ডিসেম্বর।', "I didn't get the date. Say, for example: today, tomorrow, or 28 December."],
  notANumber: ['সংখ্যাটা বুঝিনি। আবার বলুন।', "I didn't get the number. Say it again."],
  notAChoice: ['{name}-এ এটা নেই। আছে: {choices}।', '{name} has no such choice. It has: {choices}.'],
  nothingToRead: ['এই স্ক্রিনে পড়ার মতো কিছু নেই।', 'There is nothing to read on this screen.'],
  readOn: ['আরও শুনতে বলুন "আরও পড়ো"।', 'Say "read on" for more.'],
  readEnd: ['আর কিছু নেই।', 'That is all.'],

  /* ---------- the conversation itself ---------- */
  nothing: ['বুঝিনি। অন্যভাবে বলুন, বা বলুন "সাহায্য"।', "I didn't get that. Say it another way, or say \"help\"."],
  help: ['রোগের নাম বলুন, বা স্ক্রিনে যা দেখছেন তার নাম। জরুরি হলে: অ্যাম্বুলেন্স।', 'Say a complaint, or the name of anything on the screen. In an emergency: ambulance.'],
  greeting: ['বলুন, কী সমস্যা?', 'Hello. What do you need?'],
  thanks: ['আপনাকে ধন্যবাদ।', 'You are welcome.'],
  ok: ['বলুন, আমি শুনছি।', 'Go on, I am listening.'],
  unwell: ['কী সমস্যা হচ্ছে? যেমন: জ্বর, কাশি, পেটে ব্যথা।', 'What is wrong? For example: fever, cough, stomach pain.'],
  nothingToRepeat: ['আবার বলার মতো কিছু নেই।', 'There is nothing to repeat.'],
  stop: ['ভয়েস বন্ধ হলো।', 'Voice is off.'],

  /* ---------- what Veda does not have, and what needs one more word ---------- */
  notInVeda: ['এটার পরামর্শ Veda-তে নেই। বলুন: ডাক্তার, হাসপাতাল, বা অ্যাম্বুলেন্স।', 'Veda has no guidance for that. Say: doctor, hospital, or ambulance.'],
  // Pain in the chest, an injury, something swallowed: the ambulance is named first.
  notInVedaUrgent: ['এটার পরামর্শ Veda-তে নেই। বলুন: অ্যাম্বুলেন্স, হাসপাতাল, বা ডাক্তার।', 'Veda has no guidance for that. Say: ambulance, hospital, or doctor.'],
  notInVedaDoctor: ['এটার পরামর্শ Veda-তে নেই। {name} দেখানো হচ্ছে।', 'Veda has no guidance for that. Showing: {name}.'],
  whichComplaint: ['কোন রোগের জন্য? রোগের নাম বলুন, যেমন: জ্বর।', 'For which complaint? Say it, for example: fever.'],
  either: ['{a}, না {b}? যেটা হচ্ছে সেটা বলুন।', '{a}, or {b}? Say which one.'],
  remindAsk: ['রিমাইন্ডার: {name}, {time}। সেভ করব? হ্যাঁ বা না বলুন।', 'Reminder: {name}, {time}. Save it? Say yes or no.'],
  remindWhat: ['সময়: {time}। কিসের রিমাইন্ডার, বলুন।', 'Time: {time}. Say what the reminder is for.'],
  directionsHow: ['হাসপাতাল বেছে নিয়ে তার পাতায় "দিকনির্দেশনা" চাপুন।', 'Choose a hospital, then tap "Directions" on its page.'],
  noNumber: ['এই জায়গার ফোন নম্বর নেই।', 'No phone number is listed for this place.'],
  chosenNow: ['এখন বাছা আছে: {chosen}।', 'Chosen now: {chosen}.'],
  notOffered: ['{value} নেই। যা আছে: {choices}।', '{value} is not offered. There is: {choices}.'],

  /* ---------- when voice cannot work ---------- */
  slow: ['নেট ধীর, তাই শুনতে দেরি হচ্ছে। একটু অপেক্ষা করুন, বা লিখে দিন।', 'The connection is slow, so listening is delayed. Wait a moment, or type it.'],
  netRetry: ['নেটের সমস্যা। আবার চেষ্টা করছি…', 'A network problem. Trying again…'],
  netLost: ['নেটের সমস্যায় ভয়েস বন্ধ হলো। আবার চালু করতে মাইকে চাপুন, বা লিখে দিন।', 'Voice stopped because of the network. Tap the microphone to start again, or type it.'],
  offline: ['ইন্টারনেট নেই, তাই ভয়েস শুনতে পারছে না। কমান্ড লিখে দিন।', 'There is no internet, so voice cannot listen. Type a command instead.'],
  micBlocked: ['মাইক্রোফোনের অনুমতি নেই। ব্রাউজারের সেটিংসে এই সাইটের জন্য মাইক্রোফোন চালু করুন।',
    "The microphone is not allowed. Turn it on for this site in the browser's settings."],
  noMic: ['মাইক্রোফোন পাওয়া যায়নি।', 'No microphone was found.'],
  broken: ['ভয়েস এখন কাজ করছে না। কমান্ড লিখে দিন।', 'Voice is not working now. Type a command instead.'],
  quiet: ['অনেকক্ষণ কিছু শুনিনি, তাই ভয়েস বন্ধ হলো।', 'Nothing was heard for a while, so voice turned off.'],
};

/** The names of every line, for the tests. */
export const REPLY_KEYS = Object.keys(REPLIES);

/** One line in the voice's language: reply('age', 'bn', { name: 'জ্বর' }). */
export function reply(key, language, values = {}) {
  const line = REPLIES[key]?.[language === 'bn' ? 0 : 1] || '';
  return line.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
}
