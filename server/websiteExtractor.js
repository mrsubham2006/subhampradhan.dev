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
    ...sec.matchAll(/<p class="(?:desc-text-3d|sp-about-lead|sp-about-text|sp-subtitle)">([\s\S]*?)<\/p>/gi),
  ].map((m) => stripTags(m[1]));
  const holoBadges = [
    ...sec.matchAll(/<div class="h-card-inner">[\s\S]*?<span>([\s\S]*?)<\/span>/gi),
  ].map((m) => stripTags(m[1]));
  const metaLabels = [
    ...sec.matchAll(/<span class="sp-fact-label">([\s\S]*?)<\/span>\s*<span class="sp-fact-value">([\s\S]*?)<\/span>/gi),
  ].map((m) => `${stripTags(m[1])}: ${stripTags(m[2])}`);
  return {
    panels: panels.length > 0 ? panels : metaLabels,
    paragraphs,
    holoBadges,
  };
}

function extractSkills(html) {
  const sec = extractSectionHtml(html, 'skills');
  const categories = [];

  // Primary: redesigned Bento skill groups (.sp-skill-group / .sp-skill-tile)
  const bentoGroups = sec.split(/<div class="sp-skill-group[^>]*>/i).slice(1);
  if (bentoGroups.length > 0) {
    for (const block of bentoGroups) {
      const nameMatch = block.match(/<h3 class="sp-skill-group-title">([\s\S]*?)<\/h3>/i);
      const catName = nameMatch ? stripTags(nameMatch[1]) : 'Skills';
      const items = [
        ...block.matchAll(/<div class="sp-skill-tile"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/gi),
      ].map((m) => stripTags(m[1]));
      if (items.length > 0) categories.push({ category: catName, items });
    }
    if (categories.length > 0) return categories;
  }

  // Fallback: legacy skill-category cards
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
  const modern = [...sec.matchAll(/<div class="sp-tl-text">([\s\S]*?)<\/div>/gi)].map((m) =>
    stripTags(m[1])
  );
  if (modern.length > 0) return modern;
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

function extractJourney(html, appJs = '') {
  if (appJs) {
    const blockMatch = appJs.match(/const\s+GALLERY_ITEMS\s*=\s*\[([\s\S]*?)\];/);
    if (blockMatch) {
      const body = blockMatch[1];
      const objects = [...body.matchAll(/\{([^{}]+)\}/g)];
      const titled = [];
      for (const obj of objects) {
        const chunk = obj[1];
        const title = (chunk.match(/title:\s*"([^"]*)"/) || [])[1] || '';
        const subtitle = (chunk.match(/subtitle:\s*"([^"]*)"/) || [])[1] || '';
        const date = (chunk.match(/date:\s*"([^"]*)"/) || [])[1] || '';
        if (title) {
          titled.push({
            title: decodeHtmlEntities(title),
            subtitle: decodeHtmlEntities(subtitle),
            date: decodeHtmlEntities(date),
          });
        }
      }
      if (objects.length > 0) {
        return { totalPhotos: objects.length, titled };
      }
    }
  }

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
    const journey = extractJourney(html, appJs);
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
      structured: {
        hero,
        about,
        skills,
        achievements,
        experience,
        community,
        journey,
        contact,
        certificates,
        typedStrings,
        education,
      },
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
      structured: null,
      counts: {
        skills: 13,
        achievements: 6,
        certificates: 46,
        journeyPhotos: 0,
        educationStages: 4,
      },
      sections: SECTION_META,
    };
  }
}

const SECTION_KEYWORDS = [
  { id: 'skills', label: 'View Skills', labelHi: 'स्किल्स देखें', labelOr: 'ସ୍କିଲ୍ସ ଦେଖନ୍ତୁ', terms: ['skill', 'tech', 'stack', 'react', 'node', 'express', 'mongo', 'mysql', 'firebase', 'html', 'css', 'javascript', 'typescript', 'python', 'git', 'cloud', 'proficiency', 'next.js', 'nextjs', 'tailwind', 'expo', 'java', 'sql', 'postman', 'स्किल', 'कौशल', 'तकनीक', 'टेक्नोलॉजी', 'ସ୍କିଲ', 'ସ୍କିଲ୍ସ', 'କୌଶଳ', 'ଟେକ୍ନୋଲୋଜି', 'kya aata'] },
  { id: 'achievements', label: 'View Achievements', labelHi: 'उपलब्धियां देखें', labelOr: 'ଉପଲବ୍ଧି ଦେଖନ୍ତୁ', terms: ['achievement', 'hackathon', 'runner', 'bhram', 'brahm', 'hackforge', 'rcm', 'odyssey', 'bcet', 'balasore', 'achilles', 'code blaze', 'iit', 'geo hack', 'iiit', 'bput', 'nirmaan', 'trophy', 'prize', 'award', 'finalist', 'competition', 'win', 'won', 'उपलब्धि', 'हैकाथॉन', 'पुरस्कार', 'ट्रॉफी', 'जीत', 'रनर', 'अवार्ड', 'ଉପଲବ୍ଧି', 'ହାକାଥନ', 'ହାକାଥନ୍', 'ପୁରସ୍କାର', 'ଟ୍ରଫି', 'ଜିତି', 'ରନର', 'jeet'] },
  { id: 'certificates', label: 'View Certificates', labelHi: 'सर्टिफिकेट देखें', labelOr: 'ସାର୍ଟିଫିକେଟ୍ ଦେଖନ୍ତୁ', terms: ['certificate', 'certification', 'credential', 'badge', 'innovatex', 'hackfront', 'techverse', 'where u elevate', 'gitam', 'world standards', 'space day', 'workshop', 'offer letter', 'innovators', 'google developer program', 'सर्टिफिकेट', 'प्रमाणपत्र', 'बैज', 'वर्कशॉप', 'ସାର୍ଟିଫିକେଟ', 'ସାର୍ଟିଫିକେଟ୍', 'ପ୍ରମାଣପତ୍ର', 'ବ୍ୟାଜ', 'pramanpatra'] },
  { id: 'experience', label: 'View Experience', labelHi: 'अनुभव देखें', labelOr: 'ଅଭିଜ୍ଞତା ଦେଖନ୍ତୁ', terms: ['experience', 'intern', 'internship', 'web bocket', 'eduskill', 'cognifyz', 'nidhi', 'co-founder', 'coo', 'work history', 'role', 'career', 'job', 'cybersecurity', 'अनुभव', 'इंटर्नशिप', 'इंटर्न', 'भूमिका', 'ଅଭିଜ୍ଞତା', 'ଇଣ୍ଟର୍ଣ୍ଣସିପ', 'ଇଣ୍ଟର୍ନସିପ୍', 'ଇଣ୍ଟର୍ନ', 'kaam', 'anubhav'] },
  { id: 'education', label: 'Explore Education', labelHi: 'शिक्षा देखें', labelOr: 'ଶିକ୍ଷା ଦେଖନ୍ତୁ', terms: ['education', 'college', 'school', 'degree', 'b.tech', 'btech', 'giet', 'itamati', 'vidwan', 'sv high', 'adal', 'kalinga lotus', 'ranpur', 'scout', 'rajya puraskar', 'olympiad', 'grade', 'academic', 'study', 'student', 'year', 'शिक्षा', 'पढ़ाई', 'कॉलेज', 'स्कूल', 'डिग्री', 'ଶିକ୍ଷା', 'ପାଠପଢ଼ା', 'କଲେଜ', 'ସ୍କୁଲ', 'ଡିଗ୍ରୀ', 'padhai', 'shiksha'] },
  { id: 'community', label: 'View Community', labelHi: 'कम्युनिटी देखें', labelOr: 'କମ୍ୟୁନିଟି ଦେଖନ୍ତୁ', terms: ['community', 'gdg', 'lead', 'mentor', 'study jam', 'open source', 'outreach', 'innovatex', 'pr & outreach', 'leadership', 'कम्युनिटी', 'समुदाय', 'नेतृत्व', 'କମ୍ୟୁନିଟି', 'ସମୁଦାୟ', 'ନେତୃତ୍ୱ'] },
  { id: 'journey', label: 'See My Journey', labelHi: 'मेरी यात्रा देखें', labelOr: 'ମୋ ଯାତ୍ରା ଦେଖନ୍ତୁ', terms: ['journey', 'gallery', 'photo', 'moment', 'passport', 'carnival', 'valedictory', 'ceremony', 'team photo', 'यात्रा', 'गैलरी', 'फोटो', 'तस्वीर', 'पल', 'ଯାତ୍ରା', 'ଗ୍ୟାଲେରୀ', 'ଫଟୋ', 'safar'] },
  { id: 'resume', label: 'Open Resume', labelHi: 'रेज़्यूमे खोलें', labelOr: 'ରେଜ୍ୟୁମେ ଖୋଲନ୍ତୁ', terms: ['resume', 'cv', 'pdf', 'download', 'रेज़्यूमे', 'बायोडाटा', 'रिज्यूमे', 'डाउनलोड', 'ରେଜ୍ୟୁମେ', 'ଡାଉନଲୋଡ', 'ଡାଉନଲୋଡ୍'] },
  { id: 'contact', label: 'Go to Contact', labelHi: 'संपर्क करें', labelOr: 'ଯୋଗାଯୋଗ କରନ୍ତୁ', terms: ['contact', 'email', 'mail', 'phone', 'call', 'reach', 'hire', 'collaborat', 'linkedin', 'github', 'instagram', 'facebook', 'connect', 'message', 'portfolio', 'website', 'link', 'संपर्क', 'ईमेल', 'फोन', 'नंबर', 'बात', 'संदेश', 'ଯୋଗାଯୋଗ', 'ଇମେଲ', 'ଫୋନ', 'ନମ୍ବର', 'ସନ୍ଦେଶ', 'sampark', 'baat'] },
  { id: 'about', label: 'Read About Subham', labelHi: 'शुभम के बारे में', labelOr: 'ଶୁଭମଙ୍କ ବିଷୟରେ', terms: ['who is', 'about subham', 'tell me about', 'introduce', 'introduction', 'background', 'location', 'bhubaneswar', 'odisha', 'biometric', 'goal', 'interest', 'tour', 'overview', 'शुभम कौन', 'शुभम के बारे', 'परिचय', 'ଶୁଭମ କିଏ', 'ଶୁଭମଙ୍କ ବିଷୟ', 'ପରିଚୟ', 'kaun hai', 'bare me', 'bisayare'] },
];

const PROJECT_KEYWORDS = [
  'project', 'care4u', 'nidhisetu', 'nidhi setu', 'edunex', 'civicnexus', 'civic nexus',
  'police', 'smart policing', 'calling agent', 'ai calling', 'saarathi', 'aisaarathi',
  'built', 'build', 'app', 'platform', 'github', 'code',
  'प्रोजेक्ट', 'ऐप', 'ପ୍ରୋଜେକ୍ଟ', 'ଆପ୍',
];

const PORTFOLIO_ANCHOR_TERMS = [
  'subham', 'pradhan', 'portfolio', 'website', 'this site',
  'gdg', 'innovatex', 'hackforge', 'bhramhastra', 'brahmastra', 'odyssey', 'bput',
  'geo hack', 'nirmaan', 'giet', 'web bocket', 'eduskill', 'cognifyz', 'care4u',
  'nidhisetu', 'nidhi setu', 'edunex', 'civicnexus', 'civic nexus', 'resume',
  'hackathon', 'certificate', 'internship', 'intern', 'achievement', 'education',
  'outreach', 'cloud lead', 'mern', 'skill', 'project', 'contact', 'hire',
  'collaborat', 'linkedin', 'github', 'email', 'phone', 'journey', 'gallery',
  'career', 'background', 'introduce', 'who is', 'your name',
  'react', 'node', 'express', 'mongo', 'mysql', 'firebase', 'python', 'javascript',
  'typescript', 'html', 'gemini', 'google cloud', 'tailwind', 'expo',
  'शुभम', 'प्रधान', 'प्रोजेक्ट', 'स्किल', 'हैकाथॉन', 'सर्टिफिकेट', 'शिक्षा', 'इंटर्नशिप',
  'उपलब्धि', 'अनुभव', 'रेज़्यूमे', 'संपर्क', 'परिचय', 'यात्रा', 'इनके', 'इनका', 'इनकी', 'उनके', 'उनका', 'उनकी',
  'ଶୁଭମ', 'ପ୍ରଧାନ', 'ପ୍ରୋଜେକ୍ଟ', 'ସ୍କିଲ', 'ହାକାଥନ', 'ସାର୍ଟିଫିକେଟ', 'ଶିକ୍ଷା', 'ଇଣ୍ଟର୍ନସିପ',
  'ଉପଲବ୍ଧି', 'ଅଭିଜ୍ଞତା', 'ରେଜ୍ୟୁମେ', 'ଯୋଗାଯୋଗ', 'ପରିଚୟ', 'ଯାତ୍ରା', 'ତାଙ୍କ', 'ତାଙ୍କର',
];

const PORTFOLIO_ANCHOR_WORD_RE = /\b(his|him|he|cv|git|css|sql|java|goal|stack)\b/i;

const CLEAR_OFF_TOPIC_PATTERNS = [
  /\b(weather|forecast|temperature|rain today|climate in)\b/i,
  /\b(tell (me )?a joke|make me laugh|funny story|riddle|poem about|write a poem|sing a song|lyrics)\b/i,
  /\b(prime minister|president of|election|politics|political party|parliament|modi|trump|biden|government policy)\b/i,
  /\b(cricket|ipl|football|soccer|fifa|nba|match score|world cup|virat|dhoni|messi|ronaldo|badminton|tennis)\b/i,
  /\b(movie|film|bollywood|hollywood|netflix|actor|actress|celebrity|song recommendation|web series|anime)\b/i,
  /\b(recipe|how to cook|biryani|pizza|pasta|cake recipe|diet plan|weight loss)\b/i,
  /\b(stock price|bitcoin|crypto|sensex|nifty|share market|forex|exchange rate)\b/i,
  /\b(capital of|population of|who invented|when was .* born|tallest mountain|speed of light|photosynthesis|quadratic|integral of|derivative of|solve for x|history of rome|world war)\b/i,
  /\b(horoscope|zodiac|astrology|tarot|love advice|dating tips|relationship advice)\b/i,
  /\b(what time is it|current date|today's date|news today|breaking news|latest news)\b/i,
  /(मौसम|जोक|चुटकुला|क्रिकेट|आईपीएल|राजनीति|प्रधानमंत्री|राष्ट्रपति|फिल्म|गाना|रेसिपी|खाना|बिरयानी|शेयर बाजार|बिटकॉइन|राशिफल|राजधानी)/i,
  /(ପାଣିପାଗ|ଜୋକ|କୌତୁକ|କ୍ରିକେଟ|ରାଜନୀତି|ପ୍ରଧାନମନ୍ତ୍ରୀ|ରାଷ୍ଟ୍ରପତି|ଫିଲ୍ମ|ଗୀତ|ରେସିପି|ରୋଷେଇ|ବିରିୟାନୀ|ରାଶିଫଳ|ରାଜଧାନୀ)/i,
];

const GREETING_ONLY_RE = /^(hi|hii+|hello|hey|namaste|namaskar|good morning|good afternoon|good evening|hlo|yo|sup|नमस्ते|नमस्कार|हेलो|हाय|ନମସ୍କାର|ହାଏ|ହେଲୋ)[!.?\s]*$/i;

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const ODIA_RE = /[\u0B00-\u0B7F]/;

function isClearlyOffTopic(questionText) {
  const text = String(questionText || '').trim();
  if (!text) return false;
  if (GREETING_ONLY_RE.test(text)) return false;

  const lower = text.toLowerCase();
  // Always catch unambiguous off-topic questions unless explicitly naming Subham/portfolio
  const namesSubham = /\b(subham|pradhan|portfolio|giet|innovatex|gdg|care4u|nidhisetu|edunex|civicnexus)\b/i.test(text) ||
    lower.includes('शुभम') || lower.includes('ଶୁଭମ');
  if (namesSubham) return false;

  if (CLEAR_OFF_TOPIC_PATTERNS.some((re) => re.test(text))) {
    return true;
  }

  const hasPortfolioAnchor =
    PORTFOLIO_ANCHOR_TERMS.some((term) => lower.includes(term)) ||
    PORTFOLIO_ANCHOR_WORD_RE.test(text);
  if (hasPortfolioAnchor) return false;

  return false;
}

function classifyQueryIntent(questionText, history = []) {
  const text = String(questionText || '').trim();
  const lower = text.toLowerCase();

  if (GREETING_ONLY_RE.test(text)) {
    return { type: 'greeting', topics: ['about'] };
  }

  if (isClearlyOffTopic(text)) {
    return { type: 'off_topic', topics: [] };
  }

  const topics = new Set();
  for (const entry of SECTION_KEYWORDS) {
    if (entry.terms.some((term) => lower.includes(term))) {
      topics.add(entry.id);
    }
  }
  if (PROJECT_KEYWORDS.some((term) => lower.includes(term))) {
    topics.add('projects');
  }

  // Broad overview queries
  if (
    /\b(tour|overview|everything|all about|summarize|summary|who is|tell me about subham|about subham|introduce|परिचय|ଟୁର|ପରିଚୟ)\b/i.test(
      lower
    )
  ) {
    topics.add('overview');
  }

  // If no explicit topic but short follow-up with active history, keep it as portfolio follow-up
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  if (topics.size === 0 && history.length > 0 && wordCount <= 8) {
    return { type: 'followup', topics: ['overview'] };
  }

  return {
    type: topics.size > 0 ? 'portfolio' : 'general_check',
    topics: [...topics],
  };
}

const VERIFIED_PROJECTS_LIST = [
  {
    keys: ['care4u', 'healthcare', 'patient', 'doctor', 'pharmacy', 'lab'],
    text: `- Care4U: Digital healthcare platform solving fragmented coordination by connecting patients, doctors, laboratories, and pharmacies on one platform. (Note: Specific tech stack and user metrics are not listed in Subham's portfolio.)`,
  },
  {
    keys: ['nidhi', 'nidhisetu', 'fintech', 'savings', 'financial'],
    text: `- NidhiSetu (Nidhi Setu): Student-focused savings and financial habit-building FinTech platform. Subham's role: Co-Founder & COO. (Note: Specific tech stack and user metrics are not listed in Subham's portfolio.)`,
  },
  {
    keys: ['edunex', 'education platform', 'ai education', 'bput'],
    text: `- EduNex: AI-powered digital education platform making learning interactive, accessible, and technology-driven. Tech (resume): Next.js, React.js, TypeScript, Firebase, Google Gemini AI, Tailwind CSS. Recognition: Top 5 Finalist at BPUT Hackathon.`,
  },
  {
    keys: ['civicnexus', 'civic nexus', 'grievance', 'smart-city', 'smart city', 'odyssey', 'bhramhastra', 'hackforge', 'code blaze'],
    text: `- CivicNexus AI: AI-powered public grievance management & smart-city citizen-service platform streamlining reporting, categorization, prioritization, and resolution. Recognition: Runners-Up at Bhramhastra Hackathon (HackForge 2.0, RCM Bhubaneswar) & 2nd Runner-Up at Odyssey Hackathon (BCET Balasore, Team Code Blaze, ₹5,000 prize, "The Shield of Achilles"). GitHub: https://github.com/The-Odyssey-2026/Code_Blaze.git`,
  },
  {
    keys: ['police', 'smart policing', 'cyber hackathon', 'iit bhubaneswar'],
    text: `- Police Digital Platform (Smart Policing Website): Improves access to police services and smart policing. Recognition: Smart Good Work Recognition from Police Department & 1st Runner-Up at Cyber Hackathon, IIT Bhubaneswar (with Odisha Police).`,
  },
  {
    keys: ['calling agent', 'ai calling', 'voice agent', 'saarathi', 'aisaarathi'],
    text: `- AI Calling Agent: AI-powered conversational voice calling agent for automated phone interactions and call assistance. Live: https://aisaarathi.netlify.app | GitHub: https://github.com/mrsubham2006/Ai-calling-Agent.git`,
  },
];

const VERIFIED_RESUME_SKILLS_LINE = `Additional Resume Skills: Mobile (React Native, Expo) | Programming (Python, Java, C, SQL) | Web & Tools (TypeScript, Tailwind CSS, VS Code, Postman) | Soft Skills (Leadership, Public Speaking, Community Building, Problem Solving)`;

const VERIFIED_LEADERSHIP_NOTES = [
  '- GDG On Campus GIET: Cloud Lead (organizing cloud workshops, Google Cloud Study Jams, mentoring peers).',
  '- InnovateX 6.0: PR & Outreach Lead.',
  '- InnovateX 5.0 (30-hour National Hackathon, GIET Baniatangi): Outreach Lead / Co-ordinator (verified certificate on site).',
];

function retrieveRelevantContext(questionText, history = []) {
  const snapshot = getWebsiteSnapshot();
  const s = snapshot.structured;
  const intent = classifyQueryIntent(questionText, history);
  const lower = String(questionText || '').toLowerCase();

  // If clearly off-topic, skip injecting portfolio context completely
  if (intent.type === 'off_topic') {
    return { intent, contextText: '', counts: snapshot.counts };
  }

  const topics = new Set(intent.topics);
  const includeAllBrief = topics.has('overview') || intent.type === 'general_check';
  const chunks = [
    `CORE: Subham Pradhan — 3rd-year B.Tech CSE student at GIET Autonomous (Khurda, Bhubaneswar, Odisha), MERN Stack Developer. Email: pradhansubham024@gmail.com | Phone: +91 7848049774 | GitHub: github.com/mrsubham2006 | LinkedIn: linkedin.com/in/subham2006.`,
  ];

  if (!s) {
    return { intent, contextText: snapshot.summaryText.slice(0, 2200), counts: snapshot.counts };
  }

  if (intent.type === 'greeting') {
    chunks.push(
      `Sections: Skills (${snapshot.counts.skills}), Projects (6: Care4U, NidhiSetu, EduNex, CivicNexus AI, Police Digital Platform, AI Calling Agent), Achievements (${snapshot.counts.achievements}), Experience, Education (${snapshot.counts.educationStages} stages), Certificates (${snapshot.counts.certificates}), Community, Resume, Contact.`
    );
    return { intent, contextText: chunks.join('\n'), counts: snapshot.counts };
  }

  // Fast compact overview (~2KB instead of ~7.5KB) for broad intro questions
  const isPureOverview =
    includeAllBrief &&
    topics.size <= 2 &&
    !topics.has('certificates') &&
    !topics.has('journey') &&
    !topics.has('education');

  if (isPureOverview) {
    const compactSkills = s.skills.map((cat) => `${cat.category}: ${cat.items.join(', ')}`).join(' | ');
    const compactAchievements = [
      'Internal Smart India Hackathon 2025 Winner',
      'Internal Smart India Hackathon 2026 Runners-Up',
      '1st Runner-Up Cyber Hackathon (IIT Bhubaneswar & Odisha Police)',
      'Runners-Up Bhramhastra Hackathon (HackForge 2.0, RCM BBSR)',
      '2nd Runner-Up Odyssey Hackathon (BCET Balasore, Team Code Blaze, ₹5,000)',
      'Finalist: GEO Hack (IIIT BBSR), BPUT Hackathon, Nirmaan Hackathon (Amity Mumbai)',
    ].join('; ');
    chunks.push(
      `SKILLS: ${compactSkills}.`,
      `PROJECTS (6): CivicNexus AI (bcet.netlify.app), EduNex (Next.js/TypeScript/Firebase/Gemini AI), Police Digital Platform, Care4U (healthaibput.netlify.app), NidhiSetu (Co-Founder & COO), AI Calling Agent (aisaarathi.netlify.app).`,
      `HACKATHONS: ${compactAchievements}.`,
      `EXPERIENCE & LEADERSHIP: GDG On Campus GIET Cloud Lead; InnovateX 5.0 & 6.0 PR & Outreach Lead (National-Level Hackathon, GIET Autonomous); Web Development Intern at Web Bocket; Cybersecurity & Python Full Stack Intern at EduSkills Academy; Cognifyz Intern; NVIDIA community member.`,
      `ARCHIVE: ${snapshot.counts.certificates} certificates, ${snapshot.counts.journeyPhotos} gallery photos, downloadable Resume PDF in #resume, contact form in #contact.`
    );
    return { intent, contextText: chunks.join('\n'), counts: snapshot.counts };
  }

  if (includeAllBrief || topics.has('about')) {
    const aboutLines = [
      ...s.hero.stats.slice(0, 4),
      ...s.about.panels.slice(0, 6),
      ...s.about.paragraphs.slice(0, 2),
    ].filter(Boolean);
    if (aboutLines.length > 0) {
      chunks.push(`ABOUT (#about): ${aboutLines.join(' | ')}`);
    }
  }

  if (includeAllBrief || topics.has('skills') || topics.has('projects')) {
    const skillLines = s.skills.map((cat) => `- ${cat.category}: ${cat.items.join(', ')}`);
    chunks.push(
      `SKILLS (#skills — ${snapshot.counts.skills} skills):\n${skillLines.join('\n')}\n${VERIFIED_RESUME_SKILLS_LINE}`
    );
  }

  if (includeAllBrief || topics.has('projects')) {
    const specificMatches = VERIFIED_PROJECTS_LIST.filter((p) =>
      p.keys.some((k) => lower.includes(k))
    );
    const chosen = specificMatches.length > 0 && !includeAllBrief ? specificMatches : VERIFIED_PROJECTS_LIST;
    chunks.push(`PROJECTS:\n${chosen.map((p) => p.text).join('\n')}`);
  }

  if (includeAllBrief || topics.has('achievements') || topics.has('projects')) {
    const achLines = s.achievements.map(
      (a, i) => `${i + 1}. ${a.title} [${a.badge}] — ${a.desc}`
    );
    chunks.push(
      `ACHIEVEMENTS & HACKATHONS (#achievements):\n${achLines.join('\n')}\n- Internal Smart India Hackathon 2025: Winner\n- Internal Smart India Hackathon 2026: Runners-Up`
    );
  }

  if (includeAllBrief || topics.has('experience') || topics.has('community')) {
    chunks.push(
      `EXPERIENCE (#experience):\n${s.experience.map((e) => `- ${e}`).join('\n')}`
    );
    chunks.push(
      `LEADERSHIP & COMMUNITY (#community):\n${VERIFIED_LEADERSHIP_NOTES.join('\n')}`
    );
  }

  if (includeAllBrief || topics.has('education')) {
    const eduLines = s.education.map((ed) => {
      const meta = [ed.date, ed.grade].filter(Boolean).join(' | ');
      return `- ${ed.title} (${ed.subtitle}) — ${ed.school}${meta ? ` [${meta}]` : ''}`;
    });
    chunks.push(`EDUCATION (#education):\n${eduLines.join('\n')}`);
  }

  if (topics.has('certificates')) {
    const certLines = s.certificates.named.slice(0, 20).map(
      (c) => `- ${c.title} | ${c.org} (${c.date})`
    );
    chunks.push(
      `CERTIFICATES (#certificates — ${s.certificates.totalCount} total):\n${certLines.join('\n')}${
        s.certificates.totalCount > certLines.length
          ? `\n- Plus ${s.certificates.totalCount - certLines.length} more Certificates of Achievement in the gallery.`
          : ''
      }`
    );
  } else if (includeAllBrief) {
    chunks.push(
      `CERTIFICATES (#certificates): ${s.certificates.totalCount} verified certificates in the interactive gallery.`
    );
  }

  if (topics.has('journey')) {
    const titled = s.journey.titled
      .slice(0, 10)
      .map((j) => `- ${j.title}${j.date ? ` (${j.date})` : ''}`);
    chunks.push(
      `MY JOURNEY GALLERY (#journey — ${s.journey.totalPhotos} photos):\n${titled.join('\n')}`
    );
  }

  if (includeAllBrief || topics.has('resume')) {
    chunks.push(
      `RESUME (#resume): Subham_Pradhan_Resume.pdf — available via VIEW RESUME / DOWNLOAD PDF buttons.`
    );
  }

  if (includeAllBrief || topics.has('contact')) {
    chunks.push(
      `CONTACT (#contact): Email ${s.contact.email} | Phone ${s.contact.phone} | ${s.contact.links.join(' | ')} | On-page Contact Form available.`
    );
  }

  return {
    intent,
    contextText: chunks.join('\n\n'),
    counts: snapshot.counts,
  };
}

function detectRelevantSections(questionText, replyText = '', language = 'auto') {
  const combined = `${String(questionText || '')} ${String(replyText || '')}`.toLowerCase();
  const sample = `${questionText || ''} ${replyText || ''}`;
  const useOdia = language === 'or' || (language === 'auto' && ODIA_RE.test(sample));
  const useHindi =
    !useOdia && (language === 'hi' || (language === 'auto' && DEVANAGARI_RE.test(sample)));
  const scored = [];
  for (const entry of SECTION_KEYWORDS) {
    let score = 0;
    for (const term of entry.terms) {
      if (combined.includes(term)) score += 1;
    }
    if (score > 0) {
      scored.push({
        id: entry.id,
        label: useOdia ? entry.labelOr : useHindi ? entry.labelHi : entry.label,
        score,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map(({ id, label }) => ({ id, label }));
}

module.exports = {
  SECTION_META,
  getWebsiteSnapshot,
  detectRelevantSections,
  classifyQueryIntent,
  retrieveRelevantContext,
  isClearlyOffTopic,
  VERIFIED_PROJECTS_LIST,
  VERIFIED_LEADERSHIP_NOTES,
  VERIFIED_RESUME_SKILLS_LINE,
};
