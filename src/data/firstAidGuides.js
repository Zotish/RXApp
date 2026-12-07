/* =============================================
   First-aid guides shown on the First aid page.

   Standard first-aid steps, NOT from the clinic notebook. They follow widely
   published guidance (IFRC International First Aid Guidelines, WHO, Red Cross)
   and are adapted for Bangladesh: 999, government hospitals for antivenom, and
   common harmful practices to avoid (ojha, tight bandh, holding a drowned
   child upside down, smelling a shoe during a fit).

   This file replaces firstAidActions in medicalData.js, whose choking and
   bleeding steps were incomplete (bleeding began with rinsing the wound).

   A registered doctor should review these before launch.
   Keep English and Bangla steps in the same order: voice reads them by number.
   ============================================= */

const GUIDES = [
  {
    id: 'choking',
    title: 'Choking',
    urgency: 'critical',
    steps: [
      'Ask "Are you choking?" If they can cough, tell them to keep coughing.',
      'If they cannot cough, speak or breathe: lean them forward and give up to 5 firm back blows between the shoulder blades with the heel of your hand.',
      'If that does not work, give up to 5 abdominal thrusts: stand behind them, put a fist just above the navel, and pull sharply inwards and upwards.',
      'Keep alternating 5 back blows and 5 abdominal thrusts until the object comes out. Call 999 if it does not.',
      'If they become unconscious, lay them down, call 999 and start CPR.',
      'Baby under 1 year: lay the baby face down along your forearm and give 5 back blows, then turn over and give 5 chest thrusts with two fingers. Never give abdominal thrusts to a baby.',
      'Anyone who was given abdominal thrusts should see a doctor afterwards.',
    ],
    translations: {
      bn: {
        title: 'শ্বাসরোধ',
        steps: [
          'জিজ্ঞেস করুন "গলায় কিছু আটকেছে?" কাশতে পারলে কাশি চালিয়ে যেতে বলুন।',
          'কাশতে, কথা বলতে বা শ্বাস নিতে না পারলে: সামনে ঝুঁকিয়ে হাতের তালুর গোড়া দিয়ে দুই কাঁধের মাঝখানে জোরে ৫ বার চাপড় দিন।',
          'তাতে না হলে ৫ বার পেটে চাপ দিন: পিছনে দাঁড়িয়ে নাভির একটু উপরে মুঠি রেখে জোরে ভেতরে ও উপরের দিকে টানুন।',
          'বস্তু বের না হওয়া পর্যন্ত ৫ বার পিঠে চাপড় ও ৫ বার পেটে চাপ পালাক্রমে দিন। বের না হলে ৯৯৯-এ কল করুন।',
          'অজ্ঞান হয়ে গেলে শুইয়ে দিন, ৯৯৯-এ কল করুন এবং সিপিআর শুরু করুন।',
          '১ বছরের কম শিশু: হাতের উপর উপুড় করে শুইয়ে পিঠে ৫ বার চাপড় দিন, তারপর চিত করে দুই আঙুলে বুকে ৫ বার চাপ দিন। শিশুর পেটে কখনো চাপ দেবেন না।',
          'পেটে চাপ দেওয়া হলে পরে অবশ্যই ডাক্তার দেখান।',
        ],
      },
    },
  },
  {
    id: 'bleeding',
    title: 'Heavy Bleeding',
    urgency: 'critical',
    steps: [
      'Right away, press firmly on the wound with a clean cloth or your hand.',
      'Call 999, or ask someone else to call.',
      'Keep pressing hard for at least 10 minutes. Do not lift the cloth to check.',
      'If blood soaks through, do not remove the cloth — put another on top and keep pressing.',
      'Lay the person down. If they feel faint, raise their legs and keep them warm.',
      'If something is stuck in the wound, do not pull it out — press around it.',
    ],
    translations: {
      bn: {
        title: 'অতিরিক্ত রক্তক্ষরণ',
        steps: [
          'দেরি না করে পরিষ্কার কাপড় বা হাত দিয়ে ক্ষতস্থানে জোরে চেপে ধরুন।',
          '৯৯৯-এ কল করুন, অথবা অন্য কাউকে কল করতে বলুন।',
          'কমপক্ষে ১০ মিনিট টানা জোরে চেপে রাখুন। দেখার জন্য কাপড় তুলবেন না।',
          'কাপড় রক্তে ভিজে গেলে সরাবেন না — উপরে আরেকটি দিয়ে চাপ চালিয়ে যান।',
          'রোগীকে শুইয়ে দিন। মাথা ঘোরালে পা উঁচু করে দিন এবং শরীর গরম রাখুন।',
          'ক্ষতে কিছু গেঁথে থাকলে টেনে বের করবেন না — তার চারপাশে চাপ দিন।',
        ],
      },
    },
  },
  {
    id: 'drowning',
    title: 'Drowning',
    urgency: 'critical',
    steps: [
      'Call 999. Pull the person out of the water only if it is safe for you.',
      'Lay them on their back and check if they are breathing.',
      'Not breathing: give 5 rescue breaths, then CPR — 30 chest compressions and 2 breaths, repeated until help arrives.',
      'Breathing: turn them onto their side and keep them warm.',
      'Do not hold them upside down or press the stomach to drain water.',
      'Always go to hospital, even if they seem fine.',
    ],
    translations: {
      bn: {
        title: 'পানিতে ডোবা',
        steps: [
          '৯৯৯-এ কল করুন। নিজে নিরাপদ থাকলে তবেই ব্যক্তিকে পানি থেকে তুলুন।',
          'চিত করে শুইয়ে দেখুন শ্বাস নিচ্ছে কি না।',
          'শ্বাস না নিলে: মুখে ৫ বার শ্বাস দিন, তারপর সিপিআর — বুকে ৩০ বার চাপ ও ২ বার শ্বাস, সাহায্য না আসা পর্যন্ত বারবার।',
          'শ্বাস নিলে: এক পাশে কাত করে শুইয়ে দিন এবং শরীর গরম রাখুন।',
          'পানি বের করতে উল্টো করে ধরবেন না বা পেটে চাপ দেবেন না।',
          'ভালো দেখালেও অবশ্যই হাসপাতালে নিন।',
        ],
      },
    },
  },
  {
    id: 'electric_shock',
    title: 'Electric Shock',
    urgency: 'critical',
    steps: [
      'Do not touch the person until the power is off.',
      'Switch off the main power, or push them away from the source with dry wood or plastic.',
      'Call 999.',
      'Not breathing: start CPR — 30 chest compressions and 2 breaths, repeated.',
      'Cool any burns with clean running water and cover them loosely.',
    ],
    translations: {
      bn: {
        title: 'বৈদ্যুতিক শক',
        steps: [
          'বিদ্যুৎ বন্ধ না হওয়া পর্যন্ত ব্যক্তিকে ছোঁবেন না।',
          'মেইন সুইচ বন্ধ করুন, অথবা শুকনো কাঠ বা প্লাস্টিক দিয়ে তাকে উৎস থেকে সরান।',
          '৯৯৯-এ কল করুন।',
          'শ্বাস না নিলে সিপিআর দিন — বুকে ৩০ বার চাপ ও ২ বার শ্বাস, বারবার।',
          'পোড়া জায়গা পরিষ্কার চলমান পানিতে ঠান্ডা করে আলগাভাবে ঢেকে দিন।',
        ],
      },
    },
  },
  {
    id: 'snake_bite',
    title: 'Snake Bite',
    urgency: 'critical',
    steps: [
      'Keep the person calm and still — walking or running spreads the venom faster.',
      'Remove rings, bangles and tight clothing near the bite.',
      'Keep the bitten arm or leg still with a stick or board, tied loosely.',
      'Go to the nearest government hospital (Upazila or district) at once — antivenom is given there.',
      'Do not cut or suck the bite, tie a tight band, or go to an ojha.',
    ],
    translations: {
      bn: {
        title: 'সাপের কামড়',
        steps: [
          'রোগীকে শান্ত ও স্থির রাখুন — হাঁটা বা দৌড়ালে বিষ দ্রুত ছড়ায়।',
          'কামড়ের কাছ থেকে আংটি, চুড়ি ও আঁটসাঁট কাপড় খুলে ফেলুন।',
          'কাঠি বা বোর্ড দিয়ে আক্রান্ত হাত বা পা আলগাভাবে বেঁধে নড়াচড়া বন্ধ রাখুন।',
          'দেরি না করে নিকটস্থ সরকারি হাসপাতালে (উপজেলা বা জেলা) নিন — সেখানে অ্যান্টিভেনম দেওয়া হয়।',
          'কাটবেন না, চুষবেন না, শক্ত বাঁধন দেবেন না, ওঝার কাছে যাবেন না।',
        ],
      },
    },
  },
  {
    id: 'heatstroke',
    title: 'Heat Stroke',
    urgency: 'critical',
    steps: [
      'Call 999 — heat stroke is an emergency.',
      'Move the person to a cool, shaded place.',
      'Remove extra clothing.',
      'Cool them fast: pour cool water over the body and fan them; put wet cloths on the neck, armpits and groin.',
      'If awake and able to swallow, give sips of cool water. Give nothing by mouth if they are confused or unconscious.',
    ],
    translations: {
      bn: {
        title: 'হিট স্ট্রোক',
        steps: [
          '৯৯৯-এ কল করুন — হিট স্ট্রোক জরুরি অবস্থা।',
          'রোগীকে ঠান্ডা, ছায়াযুক্ত জায়গায় নিন।',
          'বাড়তি কাপড় খুলে দিন।',
          'দ্রুত ঠান্ডা করুন: শরীরে ঠান্ডা পানি ঢালুন ও বাতাস করুন; ঘাড়, বগল ও কুঁচকিতে ভেজা কাপড় দিন।',
          'জ্ঞান থাকলে ও গিলতে পারলে অল্প অল্প ঠান্ডা পানি দিন। এলোমেলো বা অজ্ঞান হলে মুখে কিছু দেবেন না।',
        ],
      },
    },
  },
  {
    id: 'seizure',
    title: 'Seizure (Fits)',
    urgency: 'critical',
    steps: [
      'Stay calm. Move hard or sharp objects away and put something soft under the head.',
      'Do not hold them down, put anything in their mouth, or make them smell a shoe.',
      'Note the time the seizure started.',
      'When it stops, turn them onto their side and stay with them until they are fully awake.',
      'Call 999 if it lasts more than 5 minutes, happens again, they are injured, or it is their first seizure.',
    ],
    translations: {
      bn: {
        title: 'খিঁচুনি',
        steps: [
          'শান্ত থাকুন। আশপাশের শক্ত বা ধারালো জিনিস সরান এবং মাথার নিচে নরম কিছু দিন।',
          'চেপে ধরবেন না, মুখে কিছু দেবেন না, জুতা শোঁকাবেন না।',
          'খিঁচুনি কখন শুরু হলো সময় দেখে রাখুন।',
          'থেমে গেলে এক পাশে কাত করে শুইয়ে দিন এবং পুরো জ্ঞান না ফেরা পর্যন্ত পাশে থাকুন।',
          '৫ মিনিটের বেশি চললে, আবার হলে, আঘাত পেলে বা প্রথমবার হলে ৯৯৯-এ কল করুন।',
        ],
      },
    },
  },
  {
    id: 'burns',
    title: 'Burns',
    urgency: 'moderate',
    steps: [
      'Cool the burn under cool running water for 20 minutes.',
      'Remove rings, watches and clothing near the burn, unless stuck to the skin.',
      'Cover loosely with clean plastic wrap or a clean cloth.',
      'Do not put toothpaste, oil, ice or butter on it, and do not burst blisters.',
      'Go to hospital or call 999 for large or deep burns, burns on the face, hands or genitals, or burns in a child.',
    ],
    translations: {
      bn: {
        title: 'পুড়ে যাওয়া',
        steps: [
          'পোড়া জায়গা ২০ মিনিট ঠান্ডা চলমান পানির নিচে রাখুন।',
          'চামড়ায় লেগে না থাকলে আংটি, ঘড়ি ও কাপড় খুলে নিন।',
          'পরিষ্কার পলিথিন বা কাপড় দিয়ে আলগাভাবে ঢেকে দিন।',
          'টুথপেস্ট, তেল, বরফ বা মাখন লাগাবেন না; ফোসকা ফাটাবেন না।',
          'বড় বা গভীর পোড়া, মুখ, হাত বা যৌনাঙ্গে পোড়া, অথবা শিশু হলে হাসপাতালে নিন বা ৯৯৯-এ কল করুন।',
        ],
      },
    },
  },
  {
    id: 'fracture',
    title: 'Broken Bone',
    urgency: 'moderate',
    steps: [
      'Keep the injured part still and do not try to straighten it.',
      'Support it as you found it, with a sling or a splint (a board or rolled newspaper).',
      'If the bone is through the skin, cover the wound with a clean cloth. Do not push the bone back in.',
      'Put ice wrapped in a cloth on it to reduce swelling.',
      'Go to hospital. For a neck, back or thigh injury, do not move the person — call 999.',
    ],
    translations: {
      bn: {
        title: 'হাড় ভাঙা',
        steps: [
          'আঘাতের অংশ নড়াচড়া করবেন না এবং সোজা করার চেষ্টা করবেন না।',
          'যে অবস্থায় আছে সেভাবেই স্লিং বা স্প্লিন্ট (বোর্ড বা মোড়ানো খবরের কাগজ) দিয়ে সাপোর্ট দিন।',
          'হাড় চামড়া ফুঁড়ে বের হলে পরিষ্কার কাপড়ে ঢেকে দিন। হাড় ভেতরে ঠেলবেন না।',
          'ফোলা কমাতে কাপড়ে মোড়ানো বরফ দিন।',
          'হাসপাতালে নিন। ঘাড়, পিঠ বা ঊরুতে আঘাত হলে রোগীকে সরাবেন না — ৯৯৯-এ কল করুন।',
        ],
      },
    },
  },
  {
    id: 'fainting',
    title: 'Fainting',
    urgency: 'moderate',
    steps: [
      'Lay the person on their back and raise their legs about a foot (on a chair or pillow).',
      'Loosen tight clothing and let fresh air in.',
      'They should wake within a minute. Then help them sit up slowly.',
      'If they do not wake within a minute, check breathing and call 999. Not breathing: start CPR.',
      'Give nothing to eat or drink until they are fully awake.',
    ],
    translations: {
      bn: {
        title: 'অজ্ঞান হওয়া',
        steps: [
          'চিত করে শুইয়ে পা দুটো প্রায় এক ফুট উঁচু করে দিন (চেয়ার বা বালিশে)।',
          'আঁটসাঁট কাপড় ঢিলা করুন, বাতাস চলাচল করতে দিন।',
          'এক মিনিটের মধ্যে জ্ঞান ফেরা উচিত। তারপর ধীরে ধীরে উঠে বসতে সাহায্য করুন।',
          'এক মিনিটে জ্ঞান না ফিরলে শ্বাস দেখুন ও ৯৯৯-এ কল করুন। শ্বাস না নিলে সিপিআর দিন।',
          'পুরোপুরি সজাগ না হওয়া পর্যন্ত কিছু খাওয়াবেন না।',
        ],
      },
    },
  },
];

/** Every guide, most urgent first (critical before moderate, otherwise in the order above). */
export const firstAidGuides = GUIDES
  .map((guide, index) => ({ guide, index }))
  .sort((a, b) => (a.guide.urgency === 'critical' ? 0 : 1) - (b.guide.urgency === 'critical' ? 0 : 1) || a.index - b.index)
  .map(({ guide }) => guide);
