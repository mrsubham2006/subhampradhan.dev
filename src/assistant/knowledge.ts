import type { AssistantLanguage, SectionLink } from './types';

export const PORTFOLIO_NAV_CHIPS: SectionLink[] = [
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'journey', label: 'My Journey' },
  { id: 'resume', label: 'Resume' },
  { id: 'contact', label: 'Contact' },
];

export const PORTFOLIO_NAV_CHIPS_HI: SectionLink[] = [
  { id: 'about', label: 'परिचय' },
  { id: 'skills', label: 'स्किल्स' },
  { id: 'achievements', label: 'उपलब्धियां' },
  { id: 'certificates', label: 'सर्टिफिकेट' },
  { id: 'experience', label: 'अनुभव' },
  { id: 'education', label: 'शिक्षा' },
  { id: 'journey', label: 'मेरी यात्रा' },
  { id: 'resume', label: 'रेज़्यूमे' },
  { id: 'contact', label: 'संपर्क' },
];

export const PORTFOLIO_NAV_CHIPS_OR: SectionLink[] = [
  { id: 'about', label: 'ପରିଚୟ' },
  { id: 'skills', label: 'ସ୍କିଲ୍ସ' },
  { id: 'achievements', label: 'ଉପଲବ୍ଧି' },
  { id: 'certificates', label: 'ସାର୍ଟିଫିକେଟ୍' },
  { id: 'experience', label: 'ଅଭିଜ୍ଞତା' },
  { id: 'education', label: 'ଶିକ୍ଷା' },
  { id: 'journey', label: 'ମୋ ଯାତ୍ରା' },
  { id: 'resume', label: 'ରେଜ୍ୟୁମେ' },
  { id: 'contact', label: 'ଯୋଗାଯୋଗ' },
];

export const SUGGESTED_QUESTIONS: string[] = [
  'Who is Subham Pradhan?',
  'Tell me about his technical skills.',
  'What projects has he built?',
  'What are his hackathon achievements?',
  'Tell me about his internship experience.',
  'What is his role in InnovateX 6.0?',
  'How can I contact him?',
];

export const SUGGESTED_QUESTIONS_HI: string[] = [
  'शुभम प्रधान कौन हैं?',
  'उनके टेक्निकल स्किल्स के बारे में बताएं।',
  'उन्होंने कौन-कौन से प्रोजेक्ट बनाए हैं?',
  'उनकी हैकाथॉन उपलब्धियां क्या हैं?',
  'उनके इंटर्नशिप अनुभव के बारे में बताएं।',
  'InnovateX 6.0 में उनकी भूमिका क्या है?',
  'मैं उनसे संपर्क कैसे कर सकता हूँ?',
];

export const SUGGESTED_QUESTIONS_OR: string[] = [
  'ଶୁଭମ ପ୍ରଧାନ କିଏ?',
  'ତାଙ୍କର ଟେକ୍ନିକାଲ୍ ସ୍କିଲ୍ସ ବିଷୟରେ କୁହନ୍ତୁ।',
  'ସେ କେଉଁ କେଉଁ ପ୍ରୋଜେକ୍ଟ ତିଆରି କରିଛନ୍ତି?',
  'ତାଙ୍କର ହାକାଥନ ଉପଲବ୍ଧି କ’ଣ?',
  'ତାଙ୍କର ଇଣ୍ଟର୍ନସିପ୍ ଅଭିଜ୍ଞତା ବିଷୟରେ କୁହନ୍ତୁ।',
  'InnovateX 6.0 ରେ ତାଙ୍କର ଭୂମିକା କ’ଣ?',
  'ମୁଁ ତାଙ୍କ ସହ ଯୋଗାଯୋଗ କିପରି କରିବି?',
];

export function getNavChips(language: AssistantLanguage): SectionLink[] {
  if (language === 'or') return PORTFOLIO_NAV_CHIPS_OR;
  if (language === 'hi') return PORTFOLIO_NAV_CHIPS_HI;
  return PORTFOLIO_NAV_CHIPS;
}

export function getSuggestedQuestions(language: AssistantLanguage): string[] {
  if (language === 'or') return SUGGESTED_QUESTIONS_OR;
  if (language === 'hi') return SUGGESTED_QUESTIONS_HI;
  return SUGGESTED_QUESTIONS;
}

export function getFollowUpSuggestions(
  lastAssistantText: string,
  language: AssistantLanguage = 'auto'
): string[] {
  const lower = lastAssistantText.toLowerCase();

  if (language === 'or') {
    if (lower.includes('care4u') || lower.includes('nidhisetu') || lower.includes('nidhi setu')) {
      return [
        'CivicNexus AI ଏବଂ EduNex ପ୍ରୋଜେକ୍ଟ ବୁଝାନ୍ତୁ।',
        'ଶୁଭମଙ୍କ ସ୍କିଲ୍ସ ଏବଂ ଦକ୍ଷତା ସ୍ତର କ’ଣ?',
        'ଶୁଭମଙ୍କ ସହ ଯୋଗାଯୋଗ କିପରି କରିବେ?',
      ];
    }
    if (lower.includes('certificate') || lower.includes('ସାର୍ଟିଫିକେଟ') || lower.includes('hackforge')) {
      return [
        'ତାଙ୍କର ହାକାଥନ ଉପଲବ୍ଧି ବିଷୟରେ କୁହନ୍ତୁ।',
        'Innovation Journey ର ଫଟୋ ବିଷୟରେ କୁହନ୍ତୁ।',
        'ତାଙ୍କର ଇଣ୍ଟର୍ନସିପ୍ କ’ଣ କ’ଣ?',
      ];
    }
    if (lower.includes('education') || lower.includes('ଶିକ୍ଷା') || lower.includes('giet')) {
      return [
        'ତାଙ୍କର ଅଭିଜ୍ଞତା ଓ ଭୂମିକା କ’ଣ?',
        'ବ୍ରହ୍ମାସ୍ତ୍ର ଏବଂ ଓଡ଼ିସି ବିଜୟ ବିଷୟରେ କୁହନ୍ତୁ।',
        'ରେଜ୍ୟୁମେ କିପରି ଡାଉନଲୋଡ୍ କରିବେ?',
      ];
    }
    return [
      'ବ୍ରହ୍ମାସ୍ତ୍ର ଏବଂ ଓଡ଼ିସି ହାକାଥନ ବିଜୟ ବିଷୟରେ କୁହନ୍ତୁ।',
      'ୱେବସାଇଟରେ କେଉଁ କେଉଁ ସାର୍ଟିଫିକେଟ୍ ଅଛି?',
      'ଶୁଭମଙ୍କ ଶିକ୍ଷା ବିଷୟରେ କୁହନ୍ତୁ।',
    ];
  }

  if (language === 'hi') {
    if (lower.includes('care4u') || lower.includes('nidhisetu') || lower.includes('nidhi setu')) {
      return [
        'CivicNexus AI और EduNex प्रोजेक्ट समझाइए।',
        'शुभम के स्किल्स और उनका लेवल क्या है?',
        'शुभम से संपर्क कैसे करें?',
      ];
    }
    if (lower.includes('certificate') || lower.includes('सर्टिफिकेट') || lower.includes('hackforge')) {
      return [
        'उनकी हैकाथॉन उपलब्धियों के बारे में बताएं।',
        'Innovation Journey की तस्वीरों के बारे में बताएं।',
        'उनकी इंटर्नशिप क्या-क्या हैं?',
      ];
    }
    if (lower.includes('education') || lower.includes('शिक्षा') || lower.includes('giet')) {
      return [
        'उनके अनुभव और भूमिकाएं क्या हैं?',
        'ब्रह्मास्त्र और ओडिसी जीत के बारे में बताएं।',
        'रेज़्यूमे कैसे डाउनलोड करें?',
      ];
    }
    return [
      'ब्रह्मास्त्र और ओडिसी जीत के बारे में बताएं।',
      'वेबसाइट पर कौन-कौन से सर्टिफिकेट हैं?',
      'शुभम की शिक्षा के बारे में बताएं।',
    ];
  }

  if (lower.includes('care4u') || lower.includes('nidhisetu') || lower.includes('nidhi setu')) {
    return [
      'Explain CivicNexus AI and EduNex.',
      'What are Subham’s skills and proficiency levels?',
      'How can I contact Subham?',
    ];
  }
  if (lower.includes('certificate') || lower.includes('hackforge') || lower.includes('innovatex')) {
    return [
      'Tell me about his hackathon achievements.',
      'Walk me through his Innovation Journey photos.',
      'What internships has he completed?',
    ];
  }
  if (lower.includes('education') || lower.includes('giet') || lower.includes('itamati') || lower.includes('kalinga')) {
    return [
      'What are his roles and experience?',
      'Tell me about his hackathon achievements.',
      'How can I download his resume?',
    ];
  }
  if (lower.includes('hackathon') || lower.includes('odyssey') || lower.includes('bhram') || lower.includes('iit')) {
    return [
      'Which certificates are featured on the site?',
      'Explain CivicNexus AI and EduNex.',
      'Walk me through his Innovation Journey photos.',
    ];
  }
  if (lower.includes('resume') || lower.includes('contact') || lower.includes('email')) {
    return [
      'Give me a quick tour of this portfolio website.',
      'What are Subham’s skills and proficiency levels?',
      'What internships and leadership roles has he held?',
    ];
  }
  return [
    'Tell me about his Bhramhastra and Odyssey wins.',
    'Which certificates are featured on the site?',
    'Walk me through Subham’s Education Universe.',
  ];
}

const LOCAL_SECTION_RULES: Array<{
  id: string;
  label: string;
  labelHi: string;
  labelOr: string;
  terms: string[];
}> = [
  { id: 'skills', label: 'View Skills', labelHi: 'स्किल्स देखें', labelOr: 'ସ୍କିଲ୍ସ ଦେଖନ୍ତୁ', terms: ['skill', 'react', 'node', 'express', 'mongo', 'mysql', 'firebase', 'html', 'css', 'javascript', 'proficiency', 'cloud', 'स्किल', 'कौशल', 'तकनीक', 'ସ୍କିଲ', 'ସ୍କିଲ୍ସ', 'କୌଶଳ'] },
  { id: 'achievements', label: 'View Achievements', labelHi: 'उपलब्धियां देखें', labelOr: 'ଉପଲବ୍ଧି ଦେଖନ୍ତୁ', terms: ['achievement', 'hackathon', 'runner', 'bhram', 'brahm', 'hackforge', 'rcm', 'odyssey', 'bcet', 'balasore', 'achilles', 'iit', 'geo hack', 'bput', 'nirmaan', 'trophy', 'उपलब्धि', 'हैकाथॉन', 'ब्रह्मास्त्र', 'ओडिसी', 'जीत', 'ଉପଲବ୍ଧି', 'ହାକାଥନ', 'ବ୍ରହ୍ମାସ୍ତ୍ର', 'ଓଡ଼ିସି', 'ବିଜୟ'] },
  { id: 'certificates', label: 'View Certificates', labelHi: 'सर्टिफिकेट देखें', labelOr: 'ସାର୍ଟିଫିକେଟ୍ ଦେଖନ୍ତୁ', terms: ['certificate', 'certification', 'innovatex', 'world standards', 'space day', 'workshop', 'offer letter', 'innovators', 'google developer program', 'सर्टिफिकेट', 'प्रमाणपत्र', 'वर्कशॉप', 'ସାର୍ଟିଫିକେଟ', 'ପ୍ରମାଣପତ୍ର'] },
  { id: 'experience', label: 'View Experience', labelHi: 'अनुभव देखें', labelOr: 'ଅଭିଜ୍ଞତା ଦେଖନ୍ତୁ', terms: ['experience', 'intern', 'internship', 'web bocket', 'eduskill', 'cognifyz', 'nidhi', 'co-founder', 'coo', 'अनुभव', 'इंटर्नशिप', 'इंटर्न', 'ଅଭିଜ୍ଞତା', 'ଇଣ୍ଟର୍ନସିପ୍'] },
  { id: 'education', label: 'Explore Education', labelHi: 'शिक्षा देखें', labelOr: 'ଶିକ୍ଷା ଦେଖନ୍ତୁ', terms: ['education', 'b.tech', 'giet', 'itamati', 'vidwan', 'sv high', 'adal', 'kalinga', 'ranpur', 'scout', 'rajya puraskar', 'olympiad', 'शिक्षा', 'पढ़ाई', 'कॉलेज', 'स्कूल', 'ଶିକ୍ଷା', 'ପାଠପଢ଼ା', 'କଲେଜ', 'ସ୍କୁଲ'] },
  { id: 'community', label: 'View Community', labelHi: 'कम्युनिटी देखें', labelOr: 'କମ୍ୟୁନିଟି ଦେଖନ୍ତୁ', terms: ['community', 'gdg', 'lead', 'mentor', 'open source', 'कम्युनिटी', 'समुदाय', 'କମ୍ୟୁନିଟି', 'ସମୁଦାୟ'] },
  { id: 'journey', label: 'See My Journey', labelHi: 'मेरी यात्रा देखें', labelOr: 'ମୋ ଯାତ୍ରା ଦେଖନ୍ତୁ', terms: ['journey', 'gallery', 'photo', 'moment', 'passport', 'carnival', 'valedictory', 'यात्रा', 'गैलरी', 'फोटो', 'तस्वीर', 'ଯାତ୍ରା', 'ଗ୍ୟାଲେରୀ', 'ଫଟୋ'] },
  { id: 'resume', label: 'Open Resume', labelHi: 'रेज़्यूमे खोलें', labelOr: 'ରେଜ୍ୟୁମେ ଖୋଲନ୍ତୁ', terms: ['resume', 'cv', 'pdf', 'download', 'रेज़्यूमे', 'डाउनलोड', 'ରେଜ୍ୟୁମେ', 'ଡାଉନଲୋଡ୍'] },
  { id: 'contact', label: 'Go to Contact', labelHi: 'संपर्क करें', labelOr: 'ଯୋଗାଯୋଗ କରନ୍ତୁ', terms: ['contact', 'email', 'phone', 'linkedin', 'github', 'reach', 'collaborat', 'hire', 'संपर्क', 'ईमेल', 'फोन', 'ଯୋଗାଯୋଗ', 'ଇମେଲ', 'ଫୋନ'] },
  { id: 'about', label: 'Read About Subham', labelHi: 'शुभम के बारे में', labelOr: 'ଶୁଭମଙ୍କ ବିଷୟରେ', terms: ['about subham', 'bhubaneswar', 'odisha', 'परिचय', 'शुभम के बारे', 'ଶୁଭମଙ୍କ ବିଷୟ', 'ପରିଚୟ'] },
];

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const ODIA_RE = /[\u0B00-\u0B7F]/;

export function detectClientSections(
  text: string,
  language: AssistantLanguage = 'auto'
): SectionLink[] {
  const lower = text.toLowerCase();
  const useOdia = language === 'or' || (language === 'auto' && ODIA_RE.test(text));
  const useHindi = !useOdia && (language === 'hi' || (language === 'auto' && DEVANAGARI_RE.test(text)));
  const matches: Array<SectionLink & { score: number }> = [];
  for (const rule of LOCAL_SECTION_RULES) {
    let score = 0;
    for (const term of rule.terms) {
      if (lower.includes(term)) score += 1;
    }
    if (score > 0) {
      matches.push({
        id: rule.id,
        label: useOdia ? rule.labelOr : useHindi ? rule.labelHi : rule.label,
        score,
      });
    }
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 3).map(({ id, label }) => ({ id, label }));
}
