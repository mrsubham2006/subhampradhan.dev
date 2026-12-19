const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT_DIR, 'index.html');
const APP_JS_PATH = path.join(ROOT_DIR, 'app.js');

const SECTION_META = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'resume', label: 'Resume' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'community', label: 'Community' },
  { id: 'journey', label: 'My Journey' },
  { id: 'contact', label: 'Contact' },
];

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeHtmlEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSectionHtml(html, sectionId) {
  const regex = new RegExp(
    `<section[^>]*id="${sectionId}"[^>]*>([\\s\\S]*?)<\\/section>`,
    'i'
  );
  const match = html.match(regex);
  return match ? match[1] : '';
}

function extractHero(html) {
  const sec = extractSectionHtml(html, 'home');
  const roles = [...sec.matchAll(/<li>[\s\S]*?<\/i>\s*([\s\S]*?)<\/li>/gi)].map((m) =>
    stripTags(m[1])
  );
  const highlights = [
    ...sec.matchAll(/<div class="achieve-text">([\s\S]*?)<\/div>/gi),
  ].map((m) => stripTags(m[1]));
  const stats = [
    ...sec.matchAll(
      /<span class="stat-num[^"]*">([\s\S]*?)<\/span>\s*<span class="stat-lbl">([\s\S]*?)<\/span>/gi
    ),
  ].map((m) => `${stripTags(m[1])} ${stripTags(m[2])}`);

  return { roles, highlights, stats };
}

function extractAbout(html) {
  const sec = extractSectionHtml(html, 'about');
  const panels = [
    ...sec.matchAll(
      /<span class="panel-label">([\s\S]*?)<\/span>\s*<span class="panel-value">([\s\S]*?)<\/span>/gi
    ),
  ].map((m) => `${stripTags(m[1])}: ${stripTags(m[2])}`);
  const paragraphs = [
    ...sec.matchAll(/<p class="desc-text-3d">([\s\S]*?)<\/p>/gi),
  ].map((m) => stripTags(m[1]));
  const holoBadges = [
    ...sec.matchAll(/<div class="h-card-inner">[\s\S]*?<span>([\s\S]*?)<\/span>/gi),
  ].map((m) => stripTags(m[1]));
  return { panels, paragraphs, holoBadges };
}

function extractSkills(html) {
  const sec = extractSectionHtml(html, 'skills');
  const categories = [];
  const catMatches = [
    ...sec.matchAll(
      /<h3 class="skill-cat-title">[\s\S]*?<\/i>\s*([\s\S]*?)<\/h3>\s*<div class="skill-cards">([\s\S]*?)(?=<\/div>\s*<\/div>\s*(?:<!--|<\/div>\s*<\/section>))/gi
    ),
  ];

  if (catMatches.length > 0) {
    for (const cm of catMatches) {
      const catName = stripTags(cm[1]);
      const items = [
        ...cm[2].matchAll(
          /<div class="skill-card"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>[\s\S]*?--w:\s*(\d+%)[\s\S]*?<\/div>\s*<\/div>/gi
        ),
      ].map((m) => `${stripTags(m[1])} (${m[2]})`);
      if (items.length > 0) categories.push({ category: catName, items });
    }
  } else {
    const blocks = sec.split(/<div class="skill-category[^>]*>/i).slice(1);
    for (const block of blocks) {
      const nameMatch = block.match(/<h3 class="skill-cat-title">[\s\S]*?<\/i>\s*([\s\S]*?)<\/h3>/i);
      const catName = nameMatch ? stripTags(nameMatch[1]) : 'Skills';
      const items = [
        ...block.matchAll(
          /<div class="skill-card"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>[\s\S]*?--w:\s*(\d+%)/gi
        ),
      ].map((m) => `${stripTags(m[1])} (${m[2]})`);
      if (items.length > 0) categories.push({ category: catName, items });
    }
  }

  // Fallback parse per category block if regex stopped early
  if (categories.length < 4) {
    const blocks = sec.split(/<div class="skill-category[^>]*>/i).slice(1);
    const parsed = [];
    for (const block of blocks) {
      const nameMatch = block.match(/<h3 class="skill-cat-title">[\s\S]*?<\/i>\s*([\s\S]*?)<\/h3>/i);
      const catName = nameMatch ? stripTags(nameMatch[1]) : 'Skills';
      const items = [
        ...block.matchAll(
          /<div class="skill-card"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>[\s\S]*?--w:\s*(\d+%)/gi
        ),
      ].map((m) => `${stripTags(m[1])} (${m[2]})`);
      if (items.length > 0) parsed.push({ category: catName, items });
    }
    return parsed;
  }

  return categories;
}

function extractAchievements(html) {
  const sec = extractSectionHtml(html, 'achievements');
  const cards = sec.split(/<div class="achievement-card[^>]*>/i).slice(1);
  return cards
    .map((block) => {
      const badge = stripTags((block.match(/<div class="achievement-badge[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '');
      const title = stripTags((block.match(/<h3>([\s\S]*?)<\/h3>/i) || [])[1] || '');
      const desc = stripTags((block.match(/<p>([\s\S]*?)<\/p>/i) || [])[1] || '');
      const tags = [...block.matchAll(/<span class="ach-tag">[\s\S]*?<\/i>\s*([\s\S]*?)<\/span>/gi)].map((m) =>
        stripTags(m[1])
      );
      if (!title) return null;
      return { badge, title, desc, tags };
    })
    .filter(Boolean);
}

function extractExperience(html) {
  const sec = extractSectionHtml(html, 'experience');
  return [...sec.matchAll(/<div class="holo-item-text">([\s\S]*?)<\/div>/gi)].map((m) =>
    stripTags(m[1])
  );
}

function extractCommunity(html) {
  const sec = extractSectionHtml(html, 'community');
  const cards = sec.split(/<div class="community-card[^>]*>/i).slice(1);
  return cards
    .map((block) => {
      const title = stripTags((block.match(/<h3>([\s\S]*?)<\/h3>/i) || [])[1] || '');
      const desc = stripTags((block.match(/<p>([\s\S]*?)<\/p>/i) || [])[1] || '');
      const badge = stripTags((block.match(/<div class="comm-badge">([\s\S]*?)<\/div>/i) || [])[1] || '');
      if (!title) return null;
      return { title, desc, badge };
    })
    .filter(Boolean);
}

function extractJourney(html) {
  const sec = extractSectionHtml(html, 'journey');
  const itemMatches = [...sec.matchAll(/<div class="journey-item[^"]*"([^>]*)>/gi)];
  const totalPhotos = itemMatches.length;
  const titled = [];
  for (const m of itemMatches) {
    const attrs = m[1] || '';
    const title = (attrs.match(/data-title="([^"]*)"/i) || [])[1];
    const subtitle = (attrs.match(/data-subtitle="([^"]*)"/i) || [])[1];
    const date = (attrs.match(/data-date="([^"]*)"/i) || [])[1];
    if (title) {
      titled.push({
        title: decodeHtmlEntities(title),
        subtitle: decodeHtmlEntities(subtitle || ''),
        date: decodeHtmlEntities(date || ''),
      });
    }
  }
  return { totalPhotos, titled };
}

function extractContact(html) {
  const sec = extractSectionHtml(html, 'contact');
  const email = (sec.match(/mailto:([^"'\s]+)/i) || [])[1] || 'pradhansubham024@gmail.com';
  const phone = (sec.match(/tel:([^"'\s]+)/i) || [])[1] || '+917848049774';
  const links = [];
  for (const m of sec.matchAll(/href="(https?:\/\/[^"]+)"[^>]*title="([^"]+)"/gi)) {
    links.push(`${m[2]}: ${m[1]}`);
  }
  return { email, phone, links };
}

function extractCertificatesFromAppJs(appJs) {
  const blockMatch = appJs.match(/const\s+CERTIFICATES\s*=\s*\[([\s\S]*?)\];/);
  if (!blockMatch) return { totalCount: 0, named: [] };
  const body = blockMatch[1];
  const entries = [
    ...body.matchAll(
      /\{\s*title:\s*"([^"]*)"\s*,\s*org:\s*"([^"]*)"\s*,\s*date:\s*"([^"]*)"\s*,\s*img:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g
    ),
  ];
  const named = [];
  for (const e of entries) {
    const [, title, org, date, , desc] = e;
    if (title && title !== 'Certificate of Achievement') {
      named.push({ title, org, date, desc });
    }
  }
  return { totalCount: entries.length, named };
}

function extractTypedStrings(appJs) {
  const match = appJs.match(/const\s+TYPED_STRINGS\s*=\s*\[([\s\S]*?)\];/);
  if (!match) return [];
  return [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

function extractEducationFromAppJs(appJs) {
  const match = appJs.match(/const\s+EDU_DATA\s*=\s*\{([\s\S]*?)\n\};/);
  if (!match) return [];
  const stages = [];
  const block = match[1];
  const stageRegex = /(\w+):\s*\{([\s\S]*?)\n\s*\}(?:,|$)/g;
  for (const sm of block.matchAll(stageRegex)) {
    const sb = sm[2];
    const title = (sb.match(/title:\s*"([^"]*)"/) || [])[1] || '';
    const subtitle = (sb.match(/subtitle:\s*"([^"]*)"/) || [])[1] || '';
    const school = (sb.match(/school:\s*"([^"]*)"/) || [])[1] || '';
    const date = (sb.match(/date:\s*"([^"]*)"/) || [])[1] || '';
    const grade = (sb.match(/grade:\s*"([^"]*)"/) || [])[1] || '';
    const desc = (sb.match(/desc:\s*"([^"]*)"/) || [])[1] || '';
    const hMatch = sb.match(/highlights:\s*\[([\s\S]*?)\]/);
    const highlights = hMatch ? [...hMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
    if (title) {
      stages.push({ title, subtitle, school, date, grade, desc, highlights });
    }
  }
  return stages;
}

let cachedSnapshot = null;
let cachedKey = '';

function getWebsiteSnapshot() {
  try {
    const indexStat = fs.statSync(INDEX_PATH);
    const appStat = fs.statSync(APP_JS_PATH);
    const nextKey = `${indexStat.mtimeMs}:${appStat.mtimeMs}`;
    if (cachedSnapshot && cachedKey === nextKey) {
      return cachedSnapshot;
    }

    const html = fs.readFileSync(INDEX_PATH, 'utf8');
    const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

    const hero = extractHero(html);
    const about = extractAbout(html);
    const skills = extractSkills(html);
    const achievements = extractAchievements(html);
    const experience = extractExperience(html);
    const community = extractCommunity(html);
    const journey = extractJourney(html);
    const contact = extractContact(html);
    const certificates = extractCertificatesFromAppJs(appJs);
    const typedStrings = extractTypedStrings(appJs);
    const education = extractEducationFromAppJs(appJs);

    const totalSkills = skills.reduce((sum, c) => sum + c.items.length, 0);

    const lines = [
      'WEBSITE STRUCTURE & NAVIGATION SECTIONS (use exact section names so visitors can jump there):',
      SECTION_META.map((s) => `- ${s.label} (#${s.id})`).join('\n'),
      '',
      'HERO SECTION (#home):',
      `- Headline: SUBHAM PRADHAN — Welcome to my Digital Universe`,
      typedStrings.length ? `- Roles shown: ${typedStrings.join(', ')}` : '',
      hero.stats.length ? `- Hero stats: ${hero.stats.join(' | ')}` : '',
      ...hero.roles.map((r) => `- Role: ${r}`),
      ...hero.highlights.map((h) => `- Highlight: ${h}`),
      '',
      'ABOUT SECTION (#about):',
      ...about.panels.map((p) => `- ${p}`),
      ...about.holoBadges.map((b) => `- Highlight badge: ${b}`),
      ...about.paragraphs.map((p) => `- Bio quote: "${p}"`),
      '',
      `SKILLS SECTION (#skills) — ${totalSkills} skills with proficiency bars shown on the website:`,
      ...skills.map((cat) => `- ${cat.category}: ${cat.items.join(', ')}`),
      '',
      `ACHIEVEMENTS SECTION (#achievements) — ${achievements.length} achievement cards on the website:`,
      ...achievements.map(
        (a, i) =>
          `${i + 1}. ${a.title} [${a.badge}] — ${a.desc}${a.tags.length ? ` (Tags: ${a.tags.join(', ')})` : ''}`
      ),
      '',
      'RESUME SECTION (#resume):',
      '- Title: Professional Portfolio Resume — Subham Pradhan | MERN Stack Developer.',
      '- Visitors can click "VIEW RESUME" to preview it inside a modal or "DOWNLOAD PDF" to download Subham_Pradhan_Resume.pdf (also linked in the Hero section and inside this assistant).',
      '',
      `CERTIFICATES SECTION (#certificates) — ${certificates.totalCount} total certificates displayed in the gallery:`,
      ...certificates.named.map((c) => `- ${c.title} | ${c.org} (${c.date}) — ${c.desc}`),
      certificates.totalCount > certificates.named.length
        ? `- Plus ${certificates.totalCount - certificates.named.length} additional Certificates of Achievement shown in the interactive Certificates grid (click any card to view in full screen).`
        : '',
      '',
      'EXPERIENCE SECTION (#experience):',
      ...experience.map((e) => `- ${e}`),
      '',
      `EDUCATION UNIVERSE (#education) — ${education.length} academic stages (interactive orbital cards opening full modals):`,
      ...education.map((ed) => {
        const extra = [
          ed.date ? `Date: ${ed.date}` : '',
          ed.grade ? ed.grade : '',
          ed.desc,
          ed.highlights.length ? `Highlights: ${ed.highlights.join('; ')}` : '',
        ]
          .filter(Boolean)
          .join(' | ');
        return `- ${ed.title} (${ed.subtitle}) — ${ed.school}. ${extra}`;
      }),
      '',
      'COMMUNITY SECTION (#community):',
      ...community.map((c) => `- ${c.title} [${c.badge}]: ${c.desc}`),
      '',
      `INNOVATION JOURNEY / GALLERY SECTION (#journey) — ${journey.totalPhotos} total photos & hackathon moments:`,
      ...journey.titled.map(
        (j) => `- ${j.title}${j.date ? ` (${j.date})` : ''}${j.subtitle ? ` — ${j.subtitle}` : ''}`
      ),
      journey.totalPhotos > journey.titled.length
        ? `- Plus ${journey.totalPhotos - journey.titled.length} more candid hackathon and event photos in the gallery.`
        : '',
      '',
      'CONTACT SECTION (#contact):',
      `- Email: ${contact.email}`,
      `- Phone: ${contact.phone}`,
      ...contact.links.map((l) => `- ${l}`),
      '- Includes an interactive Contact Form (Your Name, Mobile Number, Mail ID, Designation, Why to connect) that sends messages directly to Subham.',
    ];

    const summaryText = lines.filter((line) => line !== undefined).join('\n').trim();

    cachedSnapshot = {
      summaryText,
      counts: {
        skills: totalSkills,
        achievements: achievements.length,
        certificates: certificates.totalCount,
        journeyPhotos: journey.totalPhotos,
        educationStages: education.length,
      },
      sections: SECTION_META,
    };
    cachedKey = nextKey;
    return cachedSnapshot;
  } catch (err) {
    console.error('[websiteExtractor error]', err?.message || err);
    return {
      summaryText: '',
      counts: {
        skills: 13,
        achievements: 6,
        certificates: 44,
        journeyPhotos: 0,
        educationStages: 4,
      },
      sections: SECTION_META,
    };
  }
}

const SECTION_KEYWORDS = [
  { id: 'skills', label: 'View Skills', terms: ['skill', 'tech', 'stack', 'react', 'node', 'express', 'mongo', 'mysql', 'firebase', 'html', 'css', 'javascript', 'typescript', 'python', 'git', 'cloud', 'proficiency'] },
  { id: 'achievements', label: 'View Achievements', terms: ['achievement', 'hackathon', 'runner', 'bhram', 'brahm', 'hackforge', 'rcm', 'odyssey', 'bcet', 'balasore', 'achilles', 'code blaze', 'iit', 'geo hack', 'iiit', 'bput', 'nirmaan', 'trophy', 'prize', 'award', 'finalist'] },
  { id: 'certificates', label: 'View Certificates', terms: ['certificate', 'certification', 'credential', 'badge', 'innovatex', 'world standards', 'space day', 'workshop', 'offer letter', 'innovators', 'google developer program'] },
  { id: 'experience', label: 'View Experience', terms: ['experience', 'intern', 'internship', 'web bocket', 'eduskill', 'cognifyz', 'nidhi', 'co-founder', 'coo', 'work history', 'role'] },
  { id: 'education', label: 'Explore Education', terms: ['education', 'college', 'school', 'degree', 'b.tech', 'btech', 'giet', 'itamati', 'vidwan', 'sv high', 'adal', 'kalinga lotus', 'ranpur', 'scout', 'rajya puraskar', 'olympiad', 'grade', 'academic'] },
  { id: 'community', label: 'View Community', terms: ['community', 'gdg', 'lead', 'mentor', 'study jam', 'open source'] },
  { id: 'journey', label: 'See My Journey', terms: ['journey', 'gallery', 'photo', 'moment', 'passport', 'carnival', 'valedictory', 'ceremony', 'team photo'] },
  { id: 'resume', label: 'Open Resume', terms: ['resume', 'cv', 'pdf', 'download'] },
  { id: 'contact', label: 'Go to Contact', terms: ['contact', 'email', 'mail', 'phone', 'call', 'reach', 'hire', 'collaborat', 'linkedin', 'github', 'instagram', 'facebook', 'connect', 'message'] },
  { id: 'about', label: 'Read About Subham', terms: ['who is', 'about subham', 'tell me about', 'location', 'bhubaneswar', 'odisha', 'biometric'] },
];

function detectRelevantSections(questionText, replyText = '') {
  const combined = `${String(questionText || '')} ${String(replyText || '')}`.toLowerCase();
  const scored = [];
  for (const entry of SECTION_KEYWORDS) {
    let score = 0;
    for (const term of entry.terms) {
      if (combined.includes(term)) score += 1;
    }
    if (score > 0) scored.push({ id: entry.id, label: entry.label, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map(({ id, label }) => ({ id, label }));
}

module.exports = {
  SECTION_META,
  getWebsiteSnapshot,
  detectRelevantSections,
};
