/* Bangla as people say it, for what a condition's own words already mean ("মাথা ঘোরা" → "মাথা ঘুরছে"), and the English
   words Bangla speakers mix in, as the speech recogniser writes them in Bangla letters ("ফিভার", "টেনশন").
   Search words only: each list belongs to one condition family in medicalData.js.
   A list holds other forms of the clinic's own words and nothing more: which condition a new symptom belongs to is
   for the clinic's doctor, who should also read these once. A sentence is searched for these words from the start of
   a word, so a stem covers its endings: "মাথা ঘুর" is in "মাথা ঘুরছে" and in "মাথা ঘুরাচ্ছে". */
export const SPOKEN_BANGLA = {
  fever: ['ফিভার'],
  headache: ['মাথায় ব্যথা', 'মাথার ব্যথা', 'মাথা ধর', 'হেডেক'],
  vertigo: ['মাথা ঘুর', 'মাথা ঘোর', 'মাথাটা ঘুর', 'মাথাটা ঘোর', 'মাথাডা ঘুর', 'মাথাডা ঘোর'],
  abdominal_pain: ['পেটের ব্যথা', 'পেটব্যথা'],
  diarrhoea: ['লুজ মোশন'],
  gastritis: ['বুক জ্বালা', 'বুক জ্বলে', 'অ্যাসিডিটি'],
  insomnia: ['ঘুম আসে না', 'ঘুম আসছে না', 'ঘুম হয় না', 'ঘুম হচ্ছে না'],
  anxiety_depression: ['টেনশন', 'মন খারাপ', 'ডিপ্রেশন'],
  bronchial_asthma: ['শ্বাস কষ্ট', 'অ্যাজমা', 'এজমা'],
  sore_throat: ['গলায় ব্যথা', 'গলার ব্যথা', 'গলাব্যথা'],
  low_back_pain: ['কোমরের ব্যথা', 'পিঠ ব্যথা', 'পিঠের ব্যথা'],
  knee_joint_pain: ['হাঁটুর ব্যথা', 'হাটুতে ব্যথা'],
  uti: ['প্রস্রাবে জ্বালা পোড়া', 'প্রস্রাবের জ্বালা', 'ইউরিন ইনফেকশন'],
  nausea_vomiting: ['বমি বমি'],
  common_cold: ['সর্দি কাশি'],
};
