import type { SectionLink } from './types';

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

export const SUGGESTED_QUESTIONS: string[] = [
  'Give me a quick tour of this portfolio website.',
  'What are Subham’s skills and proficiency levels?',
  'Tell me about his Bhramhastra and Odyssey wins.',
  'Which certificates are featured on the site?',
  'Walk me through Subham’s Education Universe.',
  'Explain his projects like Care4U and CivicNexus AI.',
  'What internships and leadership roles has he held?',
  'How can I download his resume or contact him?',
];

export function getFollowUpSuggestions(lastAssistantText: string): string[] {
  const lower = lastAssistantText.toLowerCase();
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

const LOCAL_SECTION_RULES: Array<{ id: string; label: string; terms: string[] }> = [
  { id: 'skills', label: 'View Skills', terms: ['skill', 'react', 'node', 'express', 'mongo', 'mysql', 'firebase', 'html', 'css', 'javascript', 'proficiency', 'cloud'] },
  { id: 'achievements', label: 'View Achievements', terms: ['achievement', 'hackathon', 'runner', 'bhram', 'brahm', 'hackforge', 'rcm', 'odyssey', 'bcet', 'balasore', 'achilles', 'iit', 'geo hack', 'bput', 'nirmaan', 'trophy'] },
  { id: 'certificates', label: 'View Certificates', terms: ['certificate', 'certification', 'innovatex', 'world standards', 'space day', 'workshop', 'offer letter', 'innovators', 'google developer program'] },
  { id: 'experience', label: 'View Experience', terms: ['experience', 'intern', 'internship', 'web bocket', 'eduskill', 'cognifyz', 'nidhi', 'co-founder', 'coo'] },
  { id: 'education', label: 'Explore Education', terms: ['education', 'b.tech', 'giet', 'itamati', 'vidwan', 'sv high', 'adal', 'kalinga', 'ranpur', 'scout', 'rajya puraskar', 'olympiad'] },
  { id: 'community', label: 'View Community', terms: ['community', 'gdg', 'lead', 'mentor', 'open source'] },
  { id: 'journey', label: 'See My Journey', terms: ['journey', 'gallery', 'photo', 'moment', 'passport', 'carnival', 'valedictory'] },
  { id: 'resume', label: 'Open Resume', terms: ['resume', 'cv', 'pdf', 'download'] },
  { id: 'contact', label: 'Go to Contact', terms: ['contact', 'email', 'phone', 'linkedin', 'github', 'reach', 'collaborat', 'hire'] },
  { id: 'about', label: 'Read About Subham', terms: ['about subham', 'bhubaneswar', 'odisha'] },
];

export function detectClientSections(text: string): SectionLink[] {
  const lower = text.toLowerCase();
  const matches: Array<SectionLink & { score: number }> = [];
  for (const rule of LOCAL_SECTION_RULES) {
    let score = 0;
    for (const term of rule.terms) {
      if (lower.includes(term)) score += 1;
    }
    if (score > 0) matches.push({ id: rule.id, label: rule.label, score });
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 3).map(({ id, label }) => ({ id, label }));
}
