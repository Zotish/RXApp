import json
import os

ADVICE_DATA = {
    "constipation": {
        "bn": [
            "পানি খাবেন বেশি বেশি।",
            "নিয়মিত ব্যায়াম করবেন।",
            "অতিরিক্ত শাকসবজি খাবেন।",
            "বাহিরের খাবার খাবেন না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার্ড ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink plenty of water.",
            "Exercise regularly.",
            "Eat extra green leafy vegetables and high-fiber foods.",
            "Avoid outside and processed food.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "oral_candidiasis_mouth": {
        "bn": [
            "চিনিযুক্ত খাবার কম খাবেন।",
            "টক খাবার খাবেন না।",
            "অতিরিক্ত শাক-সবজি খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Reduce intake of sugary and sweet foods.",
            "Avoid sour and acidic foods.",
            "Eat extra fresh green vegetables.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "oral_candidiasis_tongue": {
        "bn": [
            "টক খাবার খাবেন না।",
            "প্রচুর পানি খাবেন।",
            "লবণ পানি দিয়ে কুলি করবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Avoid sour and acidic foods.",
            "Drink plenty of clean water.",
            "Rinse mouth and gargle with warm salt water.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "aphthous_ulcer": {
        "bn": [
            "টক খাবার খাবেন না।",
            "প্রচুর পানি খাবেন।",
            "লবণ পানি দিয়ে কুলি করবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Avoid sour and acidic foods.",
            "Drink plenty of water.",
            "Rinse mouth and gargle with warm salt water.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "jaundice": {
        "bn": [
            "বিশ্রামে থাকবেন।",
            "ঘুমের ঔষধ ও ব্যথার ঔষধ খাবেন না।",
            "পানি খাবেন পর্যাপ্ত পরিমাণ।",
            "ধূমপান থেকে বিরত থাকুন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Get complete bed rest.",
            "Do not take sleeping pills or painkiller medications.",
            "Drink an adequate amount of safe pure water.",
            "Refrain completely from smoking and alcohol.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "bronchial_asthma": {
        "bn": [
            "ধূমপান থেকে বিরত থাকুন।",
            "গরম খাবার খাবেন।",
            "ঠান্ডা খাবার কম খাবেন।",
            "ধুলাবালি থেকে দূরে থাকবেন।",
            "নিয়মিত ঔষধ খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Refrain from smoking and avoid secondhand smoke.",
            "Eat freshly prepared warm food.",
            "Avoid chilled drinks and cold food.",
            "Stay away from dust, smoke, and allergens.",
            "Take prescribed inhalers/medications regularly.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "common_cold": {
        "bn": [
            "ধুলাবালি থেকে দূরে থাকবেন।",
            "ঠান্ডা খাবার খাবেন না।",
            "গরম পানি খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Stay away from dust and cold air.",
            "Do not consume cold food or chilled drinks.",
            "Drink warm water and soothing liquids.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "headache": {
        "bn": [
            "অতিরিক্ত গরম এড়িয়ে চলুন।",
            "টেনশন করবেন না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Avoid excessive heat and direct sun exposure.",
            "Avoid mental stress and excessive screen time.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "vertigo": {
        "bn": [
            "মাথা ও শরীর হঠাৎ নাড়াচড়া করবেন না।",
            "গরম এড়িয়ে চলবেন।",
            "দুশ্চিন্তা করা যাবে না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Avoid sudden head or body movements.",
            "Avoid hot, stuffy environments.",
            "Avoid anxiety and excessive stress.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "oedema": {
        "bn": [
            "পানি কম খাবেন।",
            "৫ দিনের মধ্যে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Restrict excessive water and salt intake.",
            "If swelling does not subside within 5 days, consult a registered doctor."
        ]
    },
    "anxiety_depression": {
        "bn": [
            "প্রেসার চেকআপে রাখবেন।",
            "দুশ্চিন্তা থেকে দূরে থাকুন।",
            "দৈনিক ৭-৮ ঘন্টা ঘুমান।",
            "ঠান্ডা স্থানে থাকুন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Keep regular check on your blood pressure.",
            "Stay away from unnecessary stress and triggers.",
            "Ensure 7-8 hours of sound sleep daily.",
            "Stay in a calm, cool environment.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "insomnia": {
        "bn": [
            "দুশ্চিন্তা করবেন না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Avoid stress, caffeine, and screens before bedtime.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "low_back_pain": {
        "bn": [
            "মেরুদণ্ড বাঁকা করে কাজ করবেন না।",
            "পিঁড়া, মোড়া ইত্যাদিতে বসা নিষেধ।",
            "চেয়ার টেবিলে বসে ভাত খাবেন।",
            "নরম বিছানায় শোয়া নিষেধ।",
            "গরম সেঁক দিবেন দিনে ২ বার।",
            "মালিশ করা নিষেধ।",
            "একটানা বসে কাজ করবেন না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Do not bend your spine while working or lifting weights.",
            "Avoid sitting on low stools or the floor.",
            "Sit at a proper chair and table while eating.",
            "Do not sleep on soft mattresses (use a firm, flat bed).",
            "Apply a warm compress twice daily.",
            "Do not massage the affected back area vigorously.",
            "Do not sit continuously for prolonged periods.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "fever": {
        "bn": [
            "বিশ্রামে থাকবেন।",
            "জ্বর বেশি হলে শরীর মুছবেন।",
            "নরম খাবার খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Get plenty of bed rest.",
            "Sponge body with normal water if fever is high.",
            "Eat soft, easily digestible foods.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "chicken_pox": {
        "bn": [
            "বিশ্রামে থাকবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Rest in isolation until scabs fall off.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "diarrhoea": {
        "bn": [
            "প্রতিবার পায়খানার পর আধা লিটার পানিতে খাবার স্যালাইন গুলে খাবেন।",
            "তেল জাতীয় খাবার খাবেন না।",
            "গ্যাস্ট্রিক এর ঔষধ খাওয়া যাবে না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink 500ml of freshly prepared ORS saline after each loose stool.",
            "Avoid oily, fatty, and spicy foods.",
            "Avoid unnecessary anti-acidity/gastric medications.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "nausea_vomiting": {
        "bn": [
            "তেল ও ঝাল কম খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Eat small, bland meals and avoid oily or spicy items.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "abdominal_pain": {
        "bn": [
            "বিশ্রামে থাকবেন।",
            "বাহিরের খাবার খাবেন না।",
            "পেটে একটু ঠান্ডা সেঁক দিন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Rest in a comfortable position.",
            "Avoid outside, street, and unhygienic food.",
            "You may apply a gentle cool compress on the abdomen.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "cough": {
        "bn": [
            "কুসুম গরম পানি খাবেন।",
            "আদা চা খেতে পারেন।",
            "ধূলা-বালি থেকে দূরে থাকবেন।",
            "ঠান্ডা খাবার খাওয়া নিষেধ।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink warm/lukewarm water.",
            "You may drink warm ginger tea.",
            "Stay away from dust, smoke, and pollution.",
            "Cold food and chilled drinks are strictly prohibited.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "uti": {
        "bn": [
            "প্রচুর পানি খাবেন।",
            "শাকসবজি বেশি বেশি খাবেন।",
            "প্রস্রাবের চাপ ধরে রাখবেন না।",
            "তেল ও ঝাল খাবার নিষেধ।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink plenty of clean water.",
            "Eat lots of fresh green vegetables.",
            "Do not hold urine for extended periods.",
            "Avoid oily and overly spicy foods.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "nocturnal_enuresis": {
        "bn": [
            "সন্ধ্যার পর পানি কম খাবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Restrict fluid and water intake after evening.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "sore_throat": {
        "bn": [
            "গরম পানি খাবেন।",
            "ঠান্ডা খাবার খাওয়া নিষেধ।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink warm water and soothing warm liquids.",
            "Avoid cold food and refrigerated drinks.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "acute_tonsillitis": {
        "bn": [
            "কুসুম গরম পানি খাবেন।",
            "ঠান্ডা পানি ও খাবার খাবেন না।",
            "কুসুম গরম পানিতে লবণ মিশিয়ে গড়গড়া করবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Drink lukewarm water.",
            "Avoid cold water and chilled food items.",
            "Gargle with warm salt water several times a day.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "abscess_boil": {
        "bn": [
            "স্থানটি পরিষ্কার ও জীবাণুমুক্ত রাখুন।",
            "গরম পানির সেঁক দিতে পারেন।",
            "ফোঁড়া টেপাটিপি বা ফাটানোর চেষ্টা করবেন না।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Keep the affected area clean and hygienic.",
            "Apply a warm compress to ease discomfort.",
            "Do not squeeze or attempt to puncture the boil.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "scabies": {
        "bn": [
            "তেল ও সাবান ব্যবহার নিষেধ।",
            "ধূলা-বালি থেকে দূরে থাকবেন।",
            "এলার্জি জনিত খাবার খাবেন না।",
            "ঠান্ডা খাবার নিষেধ।",
            "রাতে ১টি টিউবের সম্পূর্ণ মলম গলা থেকে পা পর্যন্ত মাখবেন। পরের দিন সকালে সাবান দিয়ে গোসল করবেন। ব্যবহার করা কাপড় গরম পানি দিয়ে ধোবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Do not use regular body oil or soap on affected skin.",
            "Stay away from dust, dirty clothes, and unwashed bedding.",
            "Avoid foods that trigger allergies.",
            "Avoid cold items.",
            "Apply entire tube of scabicide medication from neck down at night. Wash next morning with soap. Wash clothes in hot water.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "tenia_corporis": {
        "bn": [
            "তেল ও সাধারণ সাবান ব্যবহার নিষেধ।",
            "এলার্জি জনিত খাবার নিষেধ।",
            "ঠান্ডা খাবার নিষেধ।",
            "পরিষ্কার পরিচ্ছন্ন থাকবেন।",
            "Keto-p soap দিয়ে প্রতিদিন গোসল করবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Do not use regular oil or soap on infected patches.",
            "Avoid allergy-inducing foods.",
            "Avoid cold foods.",
            "Maintain personal hygiene and keep skin dry.",
            "Bathe daily using Keto-p antifungal soap.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "gastritis": {
        "bn": [
            "অতিরিক্ত ঝাল খাবার, চর্বিযুক্ত ও তৈলাক্ত খাবার, কফি ইত্যাদি খাবার কম খাবেন।",
            "বিছানার মাথার দিক উঁচু রাখুন।",
            "খাবার গ্রহণের পর ২০ মিনিট হাঁটুন।",
            "পর্যাপ্ত পরিমাণ পানি পান করুন।",
            "বাহিরের খাবার খাওয়া নিষেধ।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Reduce intake of spicy, greasy, fatty foods, and coffee.",
            "Keep the head of your bed slightly elevated.",
            "Walk for 20 minutes after eating; do not lie down immediately.",
            "Drink plenty of clean, pure water.",
            "Avoid street foods and outside food completely.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "knee_joint_pain": {
        "bn": [
            "হাঁটু ভাঁজ করে কোন কাজ করবেন না।",
            "৩০ মিনিট এর বেশি একইভাবে দাঁড়িয়ে থাকবেন না।",
            "দিনের বেলায় knee cap ব্যবহার করবেন।",
            "হাঁটু বাঁকা বা চাপ পড়ে এ ধরনের কাজ ১ মাস বন্ধ।",
            "সিঁড়ি দিয়ে উঠা ও নামা নিষেধ।",
            "টয়লেটে কমোড ব্যবহার করবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Do not bend your knees during chores or work.",
            "Do not stand continuously in one posture for more than 30 minutes.",
            "Wear a knee cap support during the daytime.",
            "Avoid all knee-bending or high-impact activities for 1 month.",
            "Avoid climbing stairs as much as possible.",
            "Use a high commode for toileting.",
            "If symptoms do not improve, consult a registered doctor."
        ]
    },
    "dengue_fever": {
        "bn": [
            "বিশ্রামে থাকবেন।",
            "তরল খাবার :- ডাবের পানি, ওরস্যালাইন, ফলের জুস এবং সাধারণ পানি বেশি পরিমাণে পান করতে হবে।",
            "ব্যথার ঔষধ খাওয়া যাবে না।",
            "মশারির নিচে থাকবেন।",
            "উক্ত পরামর্শে সুস্থ না হলে রেজিস্টার ডাক্তার এর পরামর্শ নিন।"
        ],
        "en": [
            "Rest completely in bed.",
            "High fluid intake: drink plenty of coconut water, ORS saline, fresh fruit juice, and pure water.",
            "Do NOT take painkiller medications (NSAIDs such as ibuprofen, aspirin).",
            "Sleep under a mosquito net day and night.",
            "If symptoms do not improve or danger signs appear, consult a registered doctor immediately."
        ]
    }
}

def get_fam_key(cond_en):
    cond = cond_en.lower().strip()
    if "constipation" in cond: return "constipation"
    if "candidiasis_mouth" in cond or "candidiasis mouth" in cond: return "oral_candidiasis_mouth"
    if "candidiasis_tongue" in cond or "candidiasis tongue" in cond: return "oral_candidiasis_tongue"
    if "aphthous" in cond: return "aphthous_ulcer"
    if "jaundice" in cond: return "jaundice"
    if "asthma" in cond: return "bronchial_asthma"
    if "cold" in cond: return "common_cold"
    if "headache" in cond: return "headache"
    if "vertigo" in cond: return "vertigo"
    if "oedema" in cond or "edema" in cond: return "oedema"
    if "anxiety" in cond or "depression" in cond: return "anxiety_depression"
    if "insomnia" in cond: return "insomnia"
    if "lbp" in cond or "back pain" in cond: return "low_back_pain"
    if "dengue" in cond: return "dengue_fever"
    if "fever" in cond: return "fever"
    if "pox" in cond: return "chicken_pox"
    if "diarrhoea" in cond or "diarrhea" in cond: return "diarrhoea"
    if "nausea" in cond or "vomiting" in cond: return "nausea_vomiting"
    if "abdominal" in cond or "stomach" in cond: return "abdominal_pain"
    if "cough" in cond: return "cough"
    if "uti" in cond or "urine" in cond: return "uti"
    if "enuresis" in cond: return "nocturnal_enuresis"
    if "tonsillitis" in cond: return "acute_tonsillitis"
    if "sore throat" in cond or "throat" in cond: return "sore_throat"
    if "abscess" in cond or "boil" in cond: return "abscess_boil"
    if "scabies" in cond: return "scabies"
    if "tenia" in cond or "ringworm" in cond: return "tenia_corporis"
    if "gastritis" in cond or "acidity" in cond: return "gastritis"
    if "knee" in cond or "joint" in cond: return "knee_joint_pain"
    return "general"

# Load existing prescriptions
with open("server/notebook_prescriptions.json", "r", encoding="utf-8") as f:
    protocols = json.load(f)

# Filter out any prior dengue or knee if re-running
protocols = [p for p in protocols if p.get("photo_num", 0) <= 87]

# Update existing protocols with general_instructions and advice
for p in protocols:
    fam = get_fam_key(p["condition_en"])
    if fam in ADVICE_DATA:
        p["advice_bn"] = ADVICE_DATA[fam]["bn"]
        p["advice_en"] = ADVICE_DATA[fam]["en"]
        p["general_instructions"] = "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA[fam]["bn"]))

# Add 5 Dengue Fever protocols
dengue_protocols = [
    {
        "photo_num": 88,
        "photo_name": "photo_88_2026-11-14_dengue_6m_2y.png",
        "condition_bn": "ডেঙ্গু জ্বর",
        "condition_en": "Dengue Fever",
        "age_group": "6M-2y",
        "medicines": [
            {
                "form": "Syp.",
                "name": "Ace",
                "strength": "",
                "dosage": "১ চামচ x ৪ বার",
                "duration": "৫ দিন",
                "instructions": "জ্বর থাকলে",
                "is_sos": 1
            },
            {
                "form": "Syp.",
                "name": "Xinc-B",
                "strength": "",
                "dosage": "১/২ চামচ x ২ বার",
                "duration": "১০ দিন",
                "instructions": "খাবারের পর",
                "is_sos": 0
            },
            {
                "form": "Saline",
                "name": "ORS",
                "strength": "",
                "dosage": "প্রয়োজন অনুযায়ী",
                "duration": "৫ দিন",
                "instructions": "প্রয়োজন অনুযায়ী",
                "is_sos": 1
            }
        ],
        "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["dengue_fever"]["bn"])),
        "advice_bn": ADVICE_DATA["dengue_fever"]["bn"],
        "advice_en": ADVICE_DATA["dengue_fever"]["en"]
    },
    {
        "photo_num": 89,
        "photo_name": "photo_89_2026-11-14_dengue_3y_7y.png",
        "condition_bn": "ডেঙ্গু জ্বর",
        "condition_en": "Dengue Fever",
        "age_group": "3y-7y",
        "medicines": [
            {
                "form": "Syp.",
                "name": "Napa",
                "strength": "",
                "dosage": "২ চামচ x ৪ বার",
                "duration": "৫ দিন",
                "instructions": "জ্বর থাকলে",
                "is_sos": 1
            },
            {
                "form": "Syp.",
                "name": "Xinc-B",
                "strength": "",
                "dosage": "১ চামচ x ২ বার",
                "duration": "১০ দিন",
                "instructions": "খাবারের পর",
                "is_sos": 0
            },
            {
                "form": "Saline",
                "name": "ORS",
                "strength": "",
                "dosage": "প্রয়োজন অনুযায়ী",
                "duration": "৫ দিন",
                "instructions": "প্রয়োজন অনুযায়ী",
                "is_sos": 1
            }
        ],
        "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["dengue_fever"]["bn"])),
        "advice_bn": ADVICE_DATA["dengue_fever"]["bn"],
        "advice_en": ADVICE_DATA["dengue_fever"]["en"]
    },
    {
        "photo_num": 90,
        "photo_name": "photo_90_2026-11-14_dengue_8y_13y.png",
        "condition_bn": "ডেঙ্গু জ্বর",
        "condition_en": "Dengue Fever",
        "age_group": "8y-13y",
        "medicines": [
            {
                "form": "Tab.",
                "name": "Napa",
                "strength": "500mg",
                "dosage": "১+১+১+১",
                "duration": "৫ দিন",
                "instructions": "জ্বর থাকলে",
                "is_sos": 1
            },
            {
                "form": "Tab.",
                "name": "Xinc-B",
                "strength": "",
                "dosage": "১+০+১",
                "duration": "১৫ দিন",
                "instructions": "খাবারের পর",
                "is_sos": 0
            },
            {
                "form": "Saline",
                "name": "ORS + NRG saline",
                "strength": "",
                "dosage": "প্রয়োজন অনুযায়ী",
                "duration": "৫ দিন",
                "instructions": "প্রয়োজন অনুযায়ী",
                "is_sos": 1
            }
        ],
        "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["dengue_fever"]["bn"])),
        "advice_bn": ADVICE_DATA["dengue_fever"]["bn"],
        "advice_en": ADVICE_DATA["dengue_fever"]["en"]
    },
    {
        "photo_num": 91,
        "photo_name": "photo_91_2026-11-14_dengue_14_17y.png",
        "condition_bn": "ডেঙ্গু জ্বর",
        "condition_en": "Dengue Fever",
        "age_group": "14-17y",
        "medicines": [
            {
                "form": "Tab.",
                "name": "Napa Extend",
                "strength": "665mg",
                "dosage": "১+১+১+১",
                "duration": "৫ দিন",
                "instructions": "জ্বর থাকলে",
                "is_sos": 1
            },
            {
                "form": "Tab.",
                "name": "Xinc-B",
                "strength": "",
                "dosage": "১+০+১",
                "duration": "১৫ দিন",
                "instructions": "খাবারের পর",
                "is_sos": 0
            },
            {
                "form": "Saline",
                "name": "ORS + NRG saline",
                "strength": "",
                "dosage": "প্রয়োজন অনুযায়ী",
                "duration": "৫ দিন",
                "instructions": "প্রয়োজন অনুযায়ী",
                "is_sos": 1
            }
        ],
        "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["dengue_fever"]["bn"])),
        "advice_bn": ADVICE_DATA["dengue_fever"]["bn"],
        "advice_en": ADVICE_DATA["dengue_fever"]["en"]
    },
    {
        "photo_num": 92,
        "photo_name": "photo_92_2026-11-14_dengue_18plus.png",
        "condition_bn": "ডেঙ্গু জ্বর",
        "condition_en": "Dengue Fever",
        "age_group": "18+",
        "medicines": [
            {
                "form": "Tab.",
                "name": "Napa One",
                "strength": "1000mg",
                "dosage": "১+১+১",
                "duration": "৫-৭ দিন",
                "instructions": "জ্বর থাকলে",
                "is_sos": 1
            },
            {
                "form": "Tab.",
                "name": "Xinc-B",
                "strength": "",
                "dosage": "১+০+১",
                "duration": "১৫ দিন",
                "instructions": "খাবারের পর",
                "is_sos": 0
            },
            {
                "form": "Saline",
                "name": "ORS + NRG saline",
                "strength": "",
                "dosage": "প্রয়োজন অনুযায়ী",
                "duration": "৫ দিন",
                "instructions": "প্রয়োজন অনুযায়ী",
                "is_sos": 1
            }
        ],
        "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["dengue_fever"]["bn"])),
        "advice_bn": ADVICE_DATA["dengue_fever"]["bn"],
        "advice_en": ADVICE_DATA["dengue_fever"]["en"]
    }
]

# Add Knee Joint Pain protocol
knee_protocol = {
    "photo_num": 93,
    "photo_name": "image copy 14.png",
    "condition_bn": "হাঁটুতে ব্যথা",
    "condition_en": "Knee Joint Pain",
    "age_group": "18+",
    "medicines": [
        {
            "form": "Tab.",
            "name": "Algin",
            "strength": "50mg",
            "dosage": "১+১+১",
            "duration": "প্রয়োজন অনুযায়ী",
            "instructions": "ব্যথা হলে",
            "is_sos": 1
        }
    ],
    "general_instructions": "\n".join(f"{i+1}) {pt}" for i, pt in enumerate(ADVICE_DATA["knee_joint_pain"]["bn"])),
    "advice_bn": ADVICE_DATA["knee_joint_pain"]["bn"],
    "advice_en": ADVICE_DATA["knee_joint_pain"]["en"]
}

protocols.extend(dengue_protocols)
protocols.append(knee_protocol)

with open("server/notebook_prescriptions.json", "w", encoding="utf-8") as f:
    json.dump(protocols, f, ensure_ascii=False, indent=2)

print(f"Updated notebook_prescriptions.json successfully! Total protocols: {len(protocols)}")

