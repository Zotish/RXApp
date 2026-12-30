import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCarePlace, isPersonsName, kindOf, KINDS, onlyForSome, plainName, takesAnybody, properName, splitScripts, statedKind, tidyName } from './placeRules.js';

test('names compare without capitals and punctuation', () => {
  assert.equal(plainName('Square Hospitals Ltd.'), plainName('square  hospitals, LTD'));
  assert.equal(plainName('Enam Medical College & Hospital'), 'enam medical college and hospital');
  assert.equal(plainName('স্কয়ার হাসপাতাল'), 'স্কয়ার হাসপাতাল');
  assert.equal(plainName(null), '');
});

test('only places a sick person can be sent to are listed', () => {
  for (const name of ['Dhaka Medical College Hospital', 'Community Clinic', 'Popular Diagnostic Centre', 'কমিউনিটি ক্লিনিক', 'Kriya, Drug Rehabilitation Center', 'Bangladesh Eye Hospital', 'Popular Diagnostic Center Ltd Unit-2',
    '5 No Ward Community Clinic', 'City Hospital, Block E', 'Asgar Ali Hospital Emergency Department', 'School Health Clinic', 'Tulatoly Eye Care, Tulatoli Road', 'BRAC', 'C R P',
    'Dr. M R Khan Shishu Hospital', 'Dr. Sirajul Islam Medical College', 'Dream Hospital', 'Pro Health Clinic', 'ডাঃ আজমল হাসপাতাল']) {
    assert.equal(isCarePlace(name), true, name);
  }
  for (const name of ['', 'ab', null, 'Muktagachha Animal Hospital', 'Upazilla Veterinary Hospital', 'Vet-RX', 'উপজেলা প্রাণী হাসপাতাল', 'Hijama Center Chittagong', 'Internal Hospital, Nilphamari Jail', 'Barakah Homio Clinic', 'A G Homeo Clinic',
    'Medona Dental Clinic', 'Modern Physiotherapy', 'Meherun Homeo Pharmacy', 'Advanced Laser Cosmetic and Skin Care Center', 'D Block, BMU', 'BSMMU Outdoor 1 (Medicine)',
    'Neuro ICU, IBN SINA HOSPITAL', 'IBN Sina (Building 6)', 'Square hospital extension bldg', 'Islami Bank Hospital Buding 5', 'Apollo Hospital Information Center', 'PG Nursing Department', 'Cabin Block',
    'Physical Medicine and Rehabilitation Ward', 'Bunagati High School', 'Icddrb field office', 'road to MC 2', 'Life save Blood bank', 'TOWHID MEDICIN CORNER', 'tyu', 'ghdgn', 'Haji Guest House', 'Hospital Main Gate, Rajshahi', 'City Dentel',
    'Dr. Md. Rezaul Karim', 'Pro.Dr.Md. Mohsin Kawser', 'DR.PRANOB KARMAKER, MD (Cardiology)', 'Dr Nighat Rahman Chamber', 'Chowdury Doctors Chamber', 'ডাঃ রফিকুল ইসলাম',
    'উপজেলা প্রাণিসম্পদ দপ্তর ও ভেটেরিনারি হাসপাতাল', 'Federal Homieopathic Medical College And Hospital', 'সরকারি ইউনানি ও আয়ুর্বেদিক মেডিকেল কলেজ ও হাসপাতাল']) {
    assert.equal(isCarePlace(name), false, String(name));
  }
});

test('a name that names no place, or a place for looks, is not listed', () => {
  // only the kind of place, which nobody could ask for
  for (const name of ['Hospital', 'hospital', 'The Hospital', 'Clinic', 'Clinics', 'Health centre', 'Health Care', 'Diabetics', 'হাসপাতাল', 'ক্লিনিক', 'স্বাস্থ্য কেন্দ্র']) assert.equal(isCarePlace(name), false, name);
  // looks, not illness
  for (const name of ['New Roots Hair Care Private Limited', 'New Roots: Skin, Laser & Hair Transplant Clinic', 'Holy Family Hospital Hair Care Zone-PRP ZONE', 'Laser Aesthetics (PVT) Ltd.',
    'Este Aesthetic Hospital Limited', 'MySkin Aesthetics, unisex salon and clinic', 'নিউ রুটস হেয়ার কেয়ার প্রাইভেট লিমিটেড', 'লেজার এয়েসথেটিকস প্রাইভেট লিমিটেড']) assert.equal(isCarePlace(name), false, name);
  // real names that hold the same letters
  for (const name of ['Medical Centre', 'The Medical Center', 'City Hospital', 'Kamal Hair & Skin Center', 'Green Skin, Hair, Laser & Diagnostic Center', 'Hairmara Union Health Center',
    'Bhairab Upazila Health Complex', 'SALON Community Clinic, rajnagar', 'Islamia Eye & laser centre', 'Anaesthetic Care Hospital', 'Diabetic Somity Gazipur', 'চেয়ারম্যান বাড়ি কমিউনিটি ক্লিনিক']) assert.equal(isCarePlace(name), true, name);
});

test("a person's name alone is told from a place named after a person", () => {
  for (const name of ['Md Khayrul Islam', 'Md. Abdul Hai', 'Mst. Rahima Khatun', 'Mohammad Ali', 'মোঃ করিম উদ্দিন']) assert.equal(isPersonsName(name), true, name);
  for (const name of ['Md. Hasan Memorial Hospital', 'Mst. Rahima Khatun Community Clinic', 'Mohammadpur Fertility Centre', 'Mohammad Ali Hospital', 'MD Diagnostic Centre', 'Mdina Clinic',
    'মোঃ আলী হাসপাতাল', 'Dhaka Medical College Hospital', '', null]) assert.equal(isPersonsName(name), false, String(name));
});

test('an address after a long name is taken off it', () => {
  assert.deepEqual(tidyName('South Point Hospital, Agrabad Access Rd, Chotopool, Chattogram'), { name: 'South Point Hospital', rest: 'Agrabad Access Rd, Chotopool, Chattogram' });
  assert.deepEqual(tidyName('ICDDR, B Tuberculosis Diagnosis and Treatment Centre, Shop-06, Shardar Plaza, Chattogram'), { name: 'ICDDR, B Tuberculosis Diagnosis and Treatment Centre', rest: 'Shop-06, Shardar Plaza, Chattogram' });
  assert.deepEqual(tidyName('Sadar Hospital,  Natore'), { name: 'Sadar Hospital, Natore', rest: '' }, 'a short name keeps its town');
  assert.deepEqual(tidyName('Alpha Clinic, Mohadevpur, Naogaon'), { name: 'Alpha Clinic', rest: 'Mohadevpur, Naogaon' }, 'two commas are an address');
  assert.deepEqual(tidyName('Square Hospitals Limited, Diagnostic & Consultation Center, Gulshan, Dhaka'), { name: 'Square Hospitals Limited, Diagnostic & Consultation Center', rest: 'Gulshan, Dhaka' }, 'what the place is stays');
  assert.equal(tidyName('Chevron Clinical Laboratory (PTE) Ltd, (Patiya Branch), Patiya, Chattogram').name, 'Chevron Clinical Laboratory (PTE) Ltd (Patiya Branch)');
  assert.equal(tidyName('Medinova General Hospital Diagnostic Lab, Medical laboratory').name, 'Medinova General Hospital Diagnostic Lab');
  assert.deepEqual(tidyName('Popular Diagnostic Centre Ltd. (Bogura Branch, Unit- 1)'), { name: 'Popular Diagnostic Centre Ltd. (Bogura Branch, Unit- 1)', rest: '' }, 'no cut inside brackets');
  assert.equal(statedKind('Square Hospitals Limited, Diagnostic & Consultation Center'), 'diagnostic');
  assert.equal(statedKind('Square Hospitals Ltd Consultation & Diagnostic Center'), 'diagnostic');
  assert.equal(statedKind('Square hospital Consultation and Diagnostic centre'), 'diagnostic');
  assert.equal(statedKind('The Green Life (Pvt) Hospital Diagnostic & Consultation Center'), 'hospital');
  assert.equal(statedKind('Insaf Specialized Hospital & Consultation Center'), 'hospital');
  assert.equal(statedKind('Betagi Square Hospital & Diagnostic Center'), 'hospital');
  for (const other of ['Chattogram Medical College Hospital Model Govt. Primary School', 'Rangpur Good Health Nursing College', 'Bumrungrad International Hospital Referral Office-Chattagram', 'Narail Upazilla Office Complex', 'Dhaka Road (East']) assert.equal(isCarePlace(other), false, other);
  for (const care of ['Nursing Home Road Clinic', 'Mahbubur Rahman Memorial Hospital and Nursing Institute', 'Popular Eye Care, Mirpur Road', 'KPJ Specialized Hospital & Nursing College Diagnostic Services', 'Faridpur School Health Clinic', 'BGMEA HEALTH CENTRE And SCHOOL', 'Dhaperhat Sub-District Health Center Office']) assert.equal(isCarePlace(care), true, care);
  assert.deepEqual(tidyName('Alif General Hospital, Hospital'), { name: 'Alif General Hospital', rest: '' }, 'the kind of place is not part of the name');
  assert.deepEqual(tidyName('Dhaka Medical College Hospital, Government hospital, Secretariat Rd, Dhaka'), { name: 'Dhaka Medical College Hospital', rest: 'Secretariat Rd, Dhaka' });
  assert.deepEqual(tidyName('National Institute of Traumatology and Orthopaedic Rehabilitation'), { name: 'National Institute of Traumatology and Orthopaedic Rehabilitation', rest: '' });
});

test('a name written in both scripts gives one name for each language', () => {
  assert.deepEqual(splitScripts('ABC Eye Hospital এবিসি চক্ষু হাসপাতাল'), { latin: 'ABC Eye Hospital', bangla: 'এবিসি চক্ষু হাসপাতাল' });
  assert.deepEqual(splitScripts('বারডেম হাসপাতাল (BIRDEM General Hospital)'), { latin: 'BIRDEM General Hospital', bangla: 'বারডেম হাসপাতাল' });
  assert.deepEqual(splitScripts('Anwara Nursing Home(আনোয়ারা নার্সিং হোম)'), { latin: 'Anwara Nursing Home', bangla: 'আনোয়ারা নার্সিং হোম' });
  assert.deepEqual(splitScripts('Popular Pharmacy পপুলার ফার্মেসী'), { latin: 'Popular Pharmacy', bangla: 'পপুলার ফার্মেসী' });
  assert.deepEqual(splitScripts('Dhaka Clinic'), { latin: 'Dhaka Clinic', bangla: '' });
  assert.deepEqual(splitScripts('একতা ক্লিনিক'), { latin: '', bangla: 'একতা ক্লিনিক' });
  assert.deepEqual(splitScripts('গালিব ডিজিটাল ডায়াগনস্টিক সেন্টার, Gopalpur'), { latin: '', bangla: 'গালিব ডিজিটাল ডায়াগনস্টিক সেন্টার, Gopalpur' }, 'one word is a place, not a second name');
});

test('a place is the kind its own name says it is', () => {
  const cases = {
    'Char Para Community Clinic': 'community-clinic', 'চর পাড়া কমিউনিটি ক্লিনিক': 'community-clinic', 'Rampal Upazila Health Complex': 'hospital', 'Basta Union Health Center': 'health-centre',
    'Manda Union Health Sub Center': 'health-centre', 'Emu General Hospital': 'hospital', 'সিটি হসপিটাল': 'hospital', 'Popular Diagnostic Centre': 'diagnostic',
    'Ama Clinic And Diagnostic Centre': 'clinic', 'Mita Nursing Home': 'clinic', 'Hospital Road Diagnostic Center': 'diagnostic', 'Doctors Lab & Hospital': 'hospital',
  };
  for (const [name, kind] of Object.entries(cases)) for (const tagged of KINDS) assert.equal(kindOf(name, tagged), kind, `${name}, tagged ${tagged}`);
  // A name that says nothing leaves it to the map or the registry.
  assert.equal(kindOf('BRAC', 'clinic'), 'clinic');
  assert.equal(kindOf('Talha Health Care Ltd', 'diagnostic'), 'diagnostic');
  assert.equal(kindOf('Clinical Lab', 'hospital'), 'hospital');
  assert.equal(kindOf('Medinova', 'something else'), 'hospital');
});

test('what a name states is told apart from what it was only tagged as', () => {
  assert.equal(statedKind('Holy Health Hospital and Diagnostic Center'), 'hospital');
  assert.equal(statedKind('Diba Nishi Diagnostic Centre'), 'diagnostic');
  assert.equal(statedKind('Green Health Limited'), null);
  assert.equal(statedKind(''), null);
  assert.equal(statedKind(undefined), null);
  // "Clinical" is not "clinic", in either script: a clinical laboratory is where tests are done.
  for (const name of ['Chevron Clinical Laboratory', 'শেভরন ক্লিনিক্যাল ল্যাবরেটরী', 'Metro Clinical Pathology মেট্রো ক্লিনিক্যাল প্যাথলজি']) assert.equal(statedKind(name), 'diagnostic', name);
  assert.equal(statedKind('মুক্তি ক্লিনিক'), 'clinic');
  assert.equal(statedKind('মা ক্লিনিক এন্ড ক্লিনিক্যাল ল্যাব'), 'clinic', 'a clinic that also has a laboratory is a clinic');
});

test('a name is written as a name', () => {
  const cases = {
    'SUNRISE HOSPITAL': 'Sunrise Hospital', 'MA-BABA DIAGNOSTIC CENTER': 'Ma-Baba Diagnostic Center', 'BRB HOSPITAL LTD.': 'BRB Hospital Ltd.', 'X-RAY AND ECG CENTER': 'X-Ray and ECG Center',
    "CHILDREN'S HOSPITAL & UH & FWC": "Children's Hospital & UH & FWC", 'TMSS MEDICAL COLLEGE HOSPITAL': 'TMSS Medical College Hospital', 'BIRDEM GENERAL HOSPITAL': 'BIRDEM General Hospital',
    'al-amin nursing home': 'Al-Amin Nursing Home', 'THE SHEBA DIAGNOSTIC CENTER': 'The Sheba Diagnostic Center',
    'New Janata Diagnostic Center .': 'New Janata Diagnostic Center', 'Bhaylabuniya Community Clinic , Amtali': 'Bhaylabuniya Community Clinic, Amtali', 'Sadar Hospital,Natore': 'Sadar Hospital, Natore',
    'শহীদ সোহরাওয়ার্দী  মেডিকেল কলেজ হাসপাতাল।': 'শহীদ সোহরাওয়ার্দী মেডিকেল কলেজ হাসপাতাল',
    'DR. FARIDA HAQ MEMORIAL IBRAHIM GENERAL HOSPITAL(An Enterprise of the Diabetic Association of Bangladesh)': 'Dr. Farida Haq Memorial Ibrahim General Hospital',
  };
  for (const [typed, shown] of Object.entries(cases)) assert.equal(properName(typed), shown);
  // Names that are already written as names stay as they are, with their own capitals and their short forms.
  for (const name of ['Square Hospitals Ltd.', 'BRAC', 'CRP', 'Ibn Sina Hospital (Pvt) Ltd.', 'LABAID Specialized Hospital', 'Choto Bashalia C.c.', 'Kurmitola General Hospital (500 beds)']) {
    assert.equal(properName(name), name);
  }
  assert.equal(properName(null), '');
});

test('the nearest hospital is one that takes anybody', () => {
  const some = ['Dhaka Leprosy Hospital', 'Shariatpur Eye Hospital', 'Noor Kidney Dialysis Hospital', 'Pabna Mental Hospital', 'Thakurgaon TB Hospital', 'Reza E.N.T Hospital', 'National Institute Of Cancer Research And Hospital', 'Government Maternity Hospital'];
  for (const name of some) assert.equal(onlyForSome({ name }), true, name);
  for (const name_bn of ['ঢাকা কুষ্ঠ হাসপাতাল', 'আইকন আই হসপিটাল লিঃ', 'সফুরা চক্ষু হাসপাতাল', 'আয়ুর্বেদ হাসপাতাল']) assert.equal(onlyForSome({ name: '', name_bn }), true, name_bn);
  // A district is no illness, and a hospital with a centre of its own for one illness still takes everybody.
  const all = ['Kushtia Medical College Hospital', 'Royal Hospital Kushtia', 'Ahsania Mission Cancer and General Hospital', 'Liberty Modern Hospital & Kidney Centre', 'Pabna Hospital & Dialysis Center', 'Kurmitola General Hospital (500 beds)', 'National Institute of Traumatology and Orthopaedic Rehabilitation'];
  for (const name of all) assert.equal(onlyForSome({ name }), false, name);
  assert.equal(onlyForSome({ name: 'Kushtia Sadar Hospital', name_bn: 'কুষ্টিয়া সদর হাসপাতাল' }), false);
  assert.equal(onlyForSome({ name: null, name_bn: null }), false);
  for (const name of ['Saltha Upazila Health Complex', 'Gopalganj Trauma Center', 'Kushtia Medical College Hospital', 'সিটি হাসপাতাল']) assert.equal(takesAnybody({ name }), true, name);
  for (const name of ['Health Building', 'Health Fair Bangladesh', 'Dhaka Leprosy Hospital', 'C R P']) assert.equal(takesAnybody({ name }), false, name);
});
