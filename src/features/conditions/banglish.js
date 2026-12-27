/* Bangla written in English letters ("jor", "pet betha"), as many people type it.
   Search words only: each list belongs to one condition family in medicalData.js.
   A word that is also everyday English ("dad" for দাদ) is left out, because it would be found in English sentences.
   A part of the body is listed in each form people write ("pet", "pete", "peter"): the search forgives no slip in a
   short word, because one letter makes another part of it ("hat" is a hand, "hatu" a knee). */
export const BANGLISH = {
  fever: ['jor', 'jwor', 'jwar', 'gaye jor'],
  cough: ['kashi', 'kash', 'kasi', 'khushkhushe kashi'],
  common_cold: ['thanda', 'sordi', 'shordi', 'sardi', 'sordi kashi', 'thanda legeche'],
  headache: ['matha betha', 'matha byatha', 'matha batha', 'mathay betha', 'mathar betha', 'mata betha', 'mathabetha', 'matha dhora'],
  vertigo: ['matha ghora', 'matha ghurano', 'matha ghure', 'matha ghurche', 'matha ghurse', 'matha ghurchhe'],
  abdominal_pain: ['pet betha', 'pet byatha', 'pet batha', 'pete betha', 'pete byatha', 'peter betha'],
  diarrhoea: ['patla paykhana', 'patla paikhana', 'dayria', 'loose motion'],
  constipation: ['kosha', 'paykhana kosha', 'paikhana kosha', 'koshthokathinno'],
  nausea_vomiting: ['bomi', 'bomi bomi', 'bomi vab', 'bomi bhab'],
  gastritis: ['gastric', 'gastrik', 'gastriker', 'buk jala', 'bukjala', 'ambol'],
  sore_throat: ['gola betha', 'gola byatha', 'gola batha', 'golay betha', 'golar betha'],
  acute_tonsillitis: ['tonsil fola', 'tonsil betha'],
  dengue_fever: ['dengu jor', 'dengue jor'],
  jaundice: ['jondis', 'jaundis'],
  chicken_pox: ['bosonto', 'jol bosonto', 'jolbosonto'],
  scabies: ['chulkani', 'khujli', 'pachra', 'khos pachra'],
  tenia_corporis: ['daad', 'daud'],
  abscess_boil: ['fora', 'phora'],
  uti: ['prosrabe jala', 'proshabe jala', 'prosrab jala', 'prosrabe infection'],
  nocturnal_enuresis: ['bichanay prosrab', 'bichanay proshab'],
  insomnia: ['ghum hoy na', 'ghum kom', 'ghum ashe na', 'onidra'],
  anxiety_depression: ['dushchinta', 'duschinta', 'tension', 'mon kharap', 'bishonnota'],
  low_back_pain: ['komor betha', 'komor byatha', 'komore betha', 'komorer betha', 'pith betha', 'pithe betha', 'pither betha', 'pite betha'],
  knee_joint_pain: ['hatu betha', 'hatu byatha', 'hatur betha', 'hatute betha'],
  oedema: ['pa fola', 'shorir fola', 'hat pa fola'],
  bronchial_asthma: ['hapani', 'ajma', 'azma', 'shashkoshto', 'shaskosto', 'shash koshto'],
  aphthous_ulcer: ['mukhe gha', 'mukher gha'],
  oral_candidiasis_tongue: ['jibhe gha', 'jihbay gha'],
};
