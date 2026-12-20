import { detectClientSections } from './knowledge';
import type { AssistantLanguage, SectionLink } from './types';

export interface StaticPortfolioReply {
  reply: string;
  sections: SectionLink[];
  offTopic: boolean;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const ODIA_RE = /[\u0B00-\u0B7F]/;

function detectReplyLanguage(query: string, preferred: AssistantLanguage): 'en' | 'hi' | 'or' {
  if (preferred === 'or') return 'or';
  if (preferred === 'hi') return 'hi';
  if (preferred === 'en') return 'en';
  if (ODIA_RE.test(query)) return 'or';
  if (DEVANAGARI_RE.test(query)) return 'hi';
  return 'en';
}

export function answerFromPortfolio(
  rawQuery: string,
  preferredLanguage: AssistantLanguage = 'auto'
): StaticPortfolioReply {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();
  const lang = detectReplyLanguage(query, preferredLanguage);
  const sections = detectClientSections(query, lang);

  // About / Who is Subham
  if (/\b(who is|about|introduce|tell me about subham|bio|profile|background)\b|ଶୁଭମ.*କିଏ|ପରିଚୟ|शुभम.*कौन|परिचय/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'about', label: lang === 'or' ? 'ପରିଚୟ' : lang === 'hi' ? 'परिचय' : 'Read About Subham' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମ ପ୍ରଧାନ GIET Autonomous (ଖୋର୍ଦ୍ଧା, ଭୁବନେଶ୍ୱର) ର B.Tech Computer Science Engineering ଛାତ୍ର ଏବଂ ଜଣେ Full-Stack MERN Developer। ସେ React.js, Node.js, Express.js, MongoDB, Firebase ଏବଂ Google Cloud ରେ ୱେବ୍ ପ୍ଲାଟଫର୍ମ ତିଆରି କରନ୍ତି। ସେ GDG On Campus ର Cloud Lead ଏବଂ InnovateX 5.0 & 6.0 ର PR & Outreach Lead ଅଟନ୍ତି।'
          : lang === 'hi'
            ? 'शुभम प्रधान GIET Autonomous (खुर्दा, भुवनेश्वर) में B.Tech Computer Science Engineering के छात्र और Full-Stack MERN Developer हैं। वे React.js, Node.js, Express.js, MongoDB, Firebase और Google Cloud से वेब प्लेटफ़ॉर्म बनाते हैं। वे GDG On Campus में Cloud Lead और InnovateX 5.0 & 6.0 के PR & Outreach Lead हैं।'
            : 'Subham Pradhan is a B.Tech Computer Science Engineering student at GIET Autonomous (Khurda, Bhubaneswar) and a Full-Stack MERN Developer. He builds scalable web applications with React.js, Node.js, Express.js, MongoDB, Firebase, and Google Cloud, serves as GDG On Campus Cloud Lead, and leads PR & Outreach for InnovateX 5.0 & 6.0.',
    };
  }

  // InnovateX / Leadership / Roles
  if (/innovatex|gdg|cloud lead|pr\s*&?\s*outreach|leader|role|community|nvidia/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'experience', label: lang === 'or' ? 'ଅଭିଜ୍ଞତା ଦେଖନ୍ତୁ' : lang === 'hi' ? 'अनुभव देखें' : 'View Experience' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମ GIET Autonomous ଦ୍ୱାରା ଆୟୋଜିତ ଜାତୀୟ ସ୍ତରର ହାକାଥନ InnovateX 5.0 & 6.0 ରେ PR & Outreach Lead ଅଟନ୍ତି। ଏହାସହ ସେ GDG On Campus GIET ର Cloud Lead ଏବଂ NVIDIA କମ୍ୟୁନିଟି ସଦସ୍ୟ ଭାବରେ ସକ୍ରିୟ ଅଛନ୍ତି।'
          : lang === 'hi'
            ? 'शुभम GIET Autonomous द्वारा आयोजित राष्ट्रीय स्तर के हैकाथॉन InnovateX 5.0 & 6.0 में PR & Outreach Lead हैं। इसके साथ ही वे GDG On Campus GIET के Cloud Lead और NVIDIA कम्युनिटी के सदस्य हैं।'
            : 'Subham serves as PR & Outreach Lead for InnovateX 5.0 & 6.0, a national-level hackathon organised by GIET Autonomous. He is also the Cloud Lead for GDG On Campus GIET and holds a community membership with NVIDIA.',
    };
  }

  // Hackathons / Achievements / SIH / Odyssey / IIT BBSR
  if (/hackathon|achievement|award|prize|winner|runner|sih|smart india|odyssey|bhram|brahm|hackforge|nirmaan|geo hack|bput|iit|achilles|ହାକାଥନ|ଉପଲବ୍ଧି|हैकाथॉन|उपलब्धि|जीत/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'achievements', label: lang === 'or' ? 'ଉପଲବ୍ଧି ଦେଖନ୍ତୁ' : lang === 'hi' ? 'उपलब्धियां देखें' : 'View Achievements' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମଙ୍କ ପ୍ରମୁଖ ହାକାଥନ ଉପଲବ୍ଧି: IIT Bhubaneswar ଓ Odisha Police Cyber Hackathon ରେ 1st Runner-Up, Internal Smart India Hackathon 2025 Winner ଏବଂ 2026 Runners-Up, Bhramhastra Hackathon (HackForge 2.0, RCM BBSR) Runners-Up, Odyssey Hackathon (BCET Balasore) 2nd Runner-Up (₹5,000 ପୁରସ୍କାର), GEO Hack (IIIT BBSR), BPUT Hackathon ଏବଂ Nirmaan Hackathon (Amity Mumbai) Finalist।'
          : lang === 'hi'
            ? 'शुभम की प्रमुख हैकाथॉन उपलब्धियां: IIT Bhubaneswar और Odisha Police Cyber Hackathon में 1st Runner-Up, Internal Smart India Hackathon 2025 Winner और 2026 Runners-Up, Bhramhastra Hackathon (HackForge 2.0, RCM BBSR) Runners-Up, Odyssey Hackathon (BCET Balasore) 2nd Runner-Up (₹5,000 पुरस्कार), GEO Hack (IIIT BBSR), BPUT Hackathon और Nirmaan Hackathon (Amity Mumbai) Finalist।'
            : 'Subham’s hackathon highlights include: 1st Runner-Up at IIT Bhubaneswar & Odisha Police Cyber Hackathon, Winner of Internal Smart India Hackathon 2025, Runners-Up at Internal Smart India Hackathon 2026, Runners-Up at Bhramhastra Hackathon (HackForge 2.0, RCM Bhubaneswar), 2nd Runner-Up at Odyssey Hackathon (BCET, Balasore with Team Code Blaze & ₹5,000 prize), and Finalist at GEO Hack (IIIT BBSR), BPUT Hackathon, and Nirmaan Hackathon (Amity University Mumbai).',
    };
  }

  // Projects
  if (/project|build|civicnexus|edunex|care4u|nidhisetu|nidhi setu|police|calling agent|ai agent|portfolio|app|ପ୍ରୋଜେକ୍ଟ|प्रोजेक्ट/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'projects', label: lang === 'or' ? 'ପ୍ରୋଜେକ୍ଟ ଦେଖନ୍ତୁ' : lang === 'hi' ? 'प्रोजेक्ट देखें' : 'View Projects' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମଙ୍କ 6ଟି ପ୍ରମୁଖ ପ୍ରୋଜେକ୍ଟ: (1) CivicNexus AI — ସ୍ମାର୍ଟ-ସିଟି ଅଭିଯୋଗ ପରିଚାଳନା ପ୍ଲାଟଫର୍ମ (bcet.netlify.app), (2) EduNex — Next.js ଓ Gemini AI ଆଧାରିତ ଶିକ୍ଷା ପ୍ଲାଟଫର୍ମ, (3) Police Digital Platform — ସ୍ମାର୍ଟ ପୁଲିସିଂ ୱେବ୍ ପ୍ଲାଟଫର୍ମ, (4) Care4U — ଡିଜିଟାଲ୍ ସ୍ୱାସ୍ଥ୍ୟ ପ୍ଲାଟଫର୍ମ (healthaibput.netlify.app), (5) NidhiSetu — ଛାତ୍ର ସଞ୍ଚୟ FinTech ପ୍ଲାଟଫର୍ମ (Co-Founder & COO), ଏବଂ (6) AI Calling Agent — ଭଏସ୍ କଲିଂ ଏଜେଣ୍ଟ (aisaarathi.netlify.app)।'
          : lang === 'hi'
            ? 'शुभम के 6 प्रमुख प्रोजेक्ट्स: (1) CivicNexus AI — स्मार्ट-सिटी शिकायत प्रबंधन प्लेटफ़ॉर्म (bcet.netlify.app), (2) EduNex — Next.js और Gemini AI आधारित शिक्षा प्लेटफ़ॉर्म, (3) Police Digital Platform — स्मार्ट पुलिसिंग वेब प्लेटफ़ॉर्म, (4) Care4U — डिजिटल हेल्थकेयर प्लेटफ़ॉर्म (healthaibput.netlify.app), (5) NidhiSetu — स्टूडेंट सेविंग्स FinTech प्लेटफ़ॉर्म (Co-Founder & COO), और (6) AI Calling Agent — वॉइस कॉलिंग एजेंट (aisaarathi.netlify.app)।'
            : 'Subham has built 6 featured projects: (1) CivicNexus AI — smart-city grievance routing platform (bcet.netlify.app), (2) EduNex — Next.js, TypeScript, Firebase & Gemini AI education platform (BPUT Top 5 Finalist), (3) Police Digital Platform — smart policing web app (IIT BBSR 1st Runner-Up), (4) Care4U — unified healthcare platform (healthaibput.netlify.app), (5) NidhiSetu — student savings FinTech platform (Co-Founder & COO), and (6) AI Calling Agent — conversational voice AI app (aisaarathi.netlify.app).',
    };
  }

  // Skills / Tech stack
  if (/skill|tech|stack|mern|react|node|express|mongo|mysql|python|firebase|cloud|html|css|javascript|typescript|ସ୍କିଲ|କୌଶଳ|स्किल|कौशल/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'skills', label: lang === 'or' ? 'ସ୍କିଲ୍ସ ଦେଖନ୍ତୁ' : lang === 'hi' ? 'स्किल्स देखें' : 'View Skills' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମଙ୍କ ଟେକ୍ନିକାଲ୍ ସ୍କିଲ୍ସ: Frontend (HTML5, CSS3, JavaScript, React.js), Backend & APIs (Node.js, Express.js, REST APIs, Python, Firebase), Databases (MongoDB, MySQL), ଏବଂ Tools/Cloud/AI (Git, GitHub, Google Cloud, Gemini AI)।'
          : lang === 'hi'
            ? 'शुभम के टेक्निकल स्किल्स: Frontend (HTML5, CSS3, JavaScript, React.js), Backend & APIs (Node.js, Express.js, REST APIs, Python, Firebase), Databases (MongoDB, MySQL), और Tools/Cloud/AI (Git, GitHub, Google Cloud, Gemini AI)।'
            : 'Subham’s technical toolkit includes Frontend (HTML5, CSS3, JavaScript, React.js), Backend & APIs (Node.js, Express.js, REST APIs, Python, Firebase), Databases (MongoDB, MySQL), and Tools, Cloud & AI (Git, GitHub, Google Cloud, Gemini AI).',
    };
  }

  // Internships / Experience
  if (/intern|experience|web bocket|eduskill|cognifyz|work|job|company|ଇଣ୍ଟର୍ନ|ଅଭିଜ୍ଞତା|इंटर्न|अनुभव/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'experience', label: lang === 'or' ? 'ଅଭିଜ୍ଞତା ଦେଖନ୍ତୁ' : lang === 'hi' ? 'अनुभव देखें' : 'View Experience' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମ Web Bocket (Web Development Intern), EduSkills Academy (Cybersecurity & Python Full Stack Intern), ଏବଂ Cognifyz ରେ ଇଣ୍ଟର୍ନସିପ୍ ସମ୍ପୂର୍ଣ୍ଣ କରିଛନ୍ତି। ଏହାସହ ସେ GDG On Campus Cloud Lead ଏବଂ InnovateX 5.0 & 6.0 PR & Outreach Lead ଭାବରେ କାମ କରୁଛନ୍ତି।'
          : lang === 'hi'
            ? 'शुभम ने Web Bocket (Web Development Intern), EduSkills Academy (Cybersecurity & Python Full Stack Intern), और Cognifyz में इंटर्नशिप पूरी की है। इसके अलावा वे GDG On Campus Cloud Lead और InnovateX 5.0 & 6.0 PR & Outreach Lead हैं।'
            : 'Subham completed internships at Web Bocket (Web Development Intern), EduSkills Academy (Cybersecurity & Python Full Stack Intern), and Cognifyz. He also serves as Cloud Lead at GDG On Campus GIET and PR & Outreach Lead for InnovateX 5.0 & 6.0.',
    };
  }

  // Education
  if (/education|study|college|university|school|giet|itamati|vidwan|adal|kalinga|degree|b\.?tech|cse|ଶିକ୍ଷା|କଲେଜ|ସ୍କୁଲ|शिक्षा|कॉलेज|स्कूल/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'education', label: lang === 'or' ? 'ଶିକ୍ଷା ଦେଖନ୍ତୁ' : lang === 'hi' ? 'शिक्षा देखें' : 'Explore Education' }],
      reply:
        lang === 'or'
          ? 'ଶୁଭମ GIET Autonomous, Khurda (BPUT) ରେ B.Tech Computer Science Engineering (2024–2028) ପଢ଼ୁଛନ୍ତି। ପୂର୍ବ ଶିକ୍ଷା: +2 Science — ITAMATI Higher Secondary School (Vidwan), Secondary — SV High School, Adal, ଏବଂ Primary — Kalinga Lotus Central Academy (Scout Cadet, Rajya Puraskar)।'
          : lang === 'hi'
            ? 'शुभम GIET Autonomous, Khurda (BPUT) से B.Tech Computer Science Engineering (2024–2028) कर रहे हैं। पिछली शिक्षा: +2 Science — ITAMATI Higher Secondary School (Vidwan), Secondary — SV High School, Adal, और Primary — Kalinga Lotus Central Academy (Scout Cadet, Rajya Puraskar)।'
            : 'Subham is pursuing B.Tech in Computer Science Engineering at GIET Autonomous, Khurda (BPUT, 2024–2028). Earlier education: Higher Secondary (+2 Science) at ITAMATI Higher Secondary School (Vidwan Group of Institution), Secondary at SV High School, Adal, and Primary at Kalinga Lotus Central Academy (Scout Cadet, Rajya Puraskar).',
    };
  }

  // Certificates
  if (/certificat|credential|badge|ସାର୍ଟିଫିକେଟ|सर्टिफिकेट|प्रमाणपत्र/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'certificates', label: lang === 'or' ? 'ସାର୍ଟିଫିକେଟ୍ ଦେଖନ୍ତୁ' : lang === 'hi' ? 'सर्टिफिकेट देखें' : 'View Certificates' }],
      reply:
        lang === 'or'
          ? 'ଏହି ପୋର୍ଟଫୋଲିଓରେ 46ଟି ଯାଞ୍ଚିତ ସାର୍ଟିଫିକେଟ୍ ଅଛି (ହାକାଥନ, କ୍ଲାଉଡ୍, ଇଣ୍ଟର୍ନସିପ୍, ଟେକ୍ନିକାଲ୍ ଓ ଉପଲବ୍ଧି)। Certificates ସେକ୍ସନ୍‌ରେ “View All Certificates” କ୍ଲିକ୍ କରି ସବୁ ଦେଖି ଓ ସର୍ଚ୍ଚ କରିପାରିବେ।'
          : lang === 'hi'
            ? 'इस पोर्टफोलियो में 46 सत्यापित सर्टिफिकेट शामिल हैं (हैकाथॉन, क्लाउड, इंटर्नशिप, टेक्निकल और उपलब्धियां)। Certificates सेक्शन में “View All Certificates” पर क्लिक करके आप सभी देख और खोज सकते हैं।'
            : 'This portfolio showcases 46 verified certificates spanning hackathons, cloud programs, internships, technical workshops, and achievements. Open the Certificates section and click “View All Certificates” to filter or search the full archive.',
    };
  }

  // Gallery / Journey
  if (/gallery|photo|journey|moment|picture|pic|ଗ୍ୟାଲେରୀ|ଫଟୋ|ଯାତ୍ରା|गैलरी|फोटो|यात्रा/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'journey', label: lang === 'or' ? 'ମୋ ଯାତ୍ରା ଦେଖନ୍ତୁ' : lang === 'hi' ? 'मेरी यात्रा देखें' : 'See My Journey' }],
      reply:
        lang === 'or'
          ? 'Innovation Journey ଗ୍ୟାଲେରୀରେ 40ଟି କ୍ୟାପ୍ଚର୍ ହୋଇଥିବା ମୁହୂର୍ତ୍ତ ଅଛି — ହାକାଥନ, ପୁରସ୍କାର, ଇଭେଣ୍ଟ, ଟିମ୍ ଏବଂ ବ୍ୟକ୍ତିଗତ ଫଟୋ। “Explore Full Gallery” କ୍ଲିକ୍ କରି ସବୁ ଦେଖିପାରିବେ।'
          : lang === 'hi'
            ? 'Innovation Journey गैलरी में 40 यादगार पल शामिल हैं — हैकाथॉन, पुरस्कार, इवेंट्स, टीम और व्यक्तिगत फ़ोटो। “Explore Full Gallery” पर क्लिक करके सभी देख सकते हैं।'
            : 'The Innovation Journey gallery features 40 captured moments across Hackathons, Achievements, Events, Team Moments, and Personal photos. Click “Explore Full Gallery” in the Innovation Journey section to browse by category.',
    };
  }

  // Resume / CV
  if (/resume|cv|pdf|download|ରେଜ୍ୟୁମେ|ଡାଉନଲୋଡ|रेज़्यूमे|डाउनलोड/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'resume', label: lang === 'or' ? 'ରେଜ୍ୟୁମେ ଖୋଲନ୍ତୁ' : lang === 'hi' ? 'रेज़्यूमे खोलें' : 'Open Resume' }],
      reply:
        lang === 'or'
          ? 'ଆପଣ ଏହି ୱେବସାଇଟ୍‌ର Resume ସେକ୍ସନ୍‌ରୁ ଶୁଭମଙ୍କ ଲାଟେଷ୍ଟ PDF ରେଜ୍ୟୁମେ ପ୍ରିଭ୍ୟୁ ଏବଂ ଡାଉନଲୋଡ୍ କରିପାରିବେ, ବା ଏଠାରେ ଥିବା Resume ବଟନ୍ ବ୍ୟବହାର କରନ୍ତୁ।'
          : lang === 'hi'
            ? 'आप वेबसाइट के Resume सेक्शन से शुभम का नवीनतम PDF रेज़्यूमे देख और डाउनलोड कर सकते हैं, या यहीं ऊपर दिए गए Resume बटन पर क्लिक करें।'
            : 'You can preview or download Subham’s latest PDF resume directly from the Resume section on the page or by clicking the Download Resume button right inside this assistant.',
    };
  }

  // Contact / Email / Phone / WhatsApp / Social
  if (/contact|email|mail|phone|number|whatsapp|linkedin|github|instagram|hire|collaborat|reach|ଯୋଗାଯୋଗ|ଇମେଲ|ଫୋନ|संपर्क|ईमेल|फोन/.test(lower)) {
    return {
      offTopic: false,
      sections: sections.length ? sections : [{ id: 'contact', label: lang === 'or' ? 'ଯୋଗାଯୋଗ କରନ୍ତୁ' : lang === 'hi' ? 'संपर्क करें' : 'Go to Contact' }],
      reply:
        lang === 'or'
          ? 'ଆପଣ ଶୁଭମଙ୍କ ସହ ଏହି ମାଧ୍ୟମରେ ଯୋଗାଯୋଗ କରିପାରିବେ — Email: pradhansubham024@gmail.com | Phone/WhatsApp: +91 7848049774 | GitHub: github.com/mrsubham2006 | LinkedIn: linkedin.com/in/subham2006 | Instagram: @mr_subham024।'
          : lang === 'hi'
            ? 'आप शुभम से इन माध्यमों से संपर्क कर सकते हैं — Email: pradhansubham024@gmail.com | Phone/WhatsApp: +91 7848049774 | GitHub: github.com/mrsubham2006 | LinkedIn: linkedin.com/in/subham2006 | Instagram: @mr_subham024।'
            : 'You can reach Subham via Email (pradhansubham024@gmail.com), Phone / WhatsApp (+91 7848049774), GitHub (github.com/mrsubham2006), LinkedIn (linkedin.com/in/subham2006), or Instagram (@mr_subham024). You can also use the Contact section form.',
    };
  }

  // Greeting / Tour
  if (/^(hi|hello|hey|namaste|namaskar|tour|help|guide|start)\b|ନମସ୍କାର|नमस्ते/.test(lower)) {
    return {
      offTopic: false,
      sections: [
        { id: 'about', label: lang === 'or' ? 'ପରିଚୟ' : lang === 'hi' ? 'परिचय' : 'About' },
        { id: 'projects', label: lang === 'or' ? 'ପ୍ରୋଜେକ୍ଟ' : lang === 'hi' ? 'प्रोजेक्ट्स' : 'Projects' },
        { id: 'achievements', label: lang === 'or' ? 'ଉପଲବ୍ଧି' : lang === 'hi' ? 'उपलब्धियां' : 'Achievements' },
      ],
      reply:
        lang === 'or'
          ? 'ନମସ୍କାର! ମୁଁ ଶୁଭମ ପ୍ରଧାନଙ୍କ ପୋର୍ଟଫୋଲିଓ ଗାଇଡ୍। ଆପଣ ତାଙ୍କର ପ୍ରୋଜେକ୍ଟ, ସ୍କିଲ୍ସ, ହାକାଥନ ଉପଲବ୍ଧି, ଇଣ୍ଟର୍ନସିପ୍, InnovateX 5.0 & 6.0 ଭୂମିକା, ଶିକ୍ଷା, ସାର୍ଟିଫିକେଟ୍, ରେଜ୍ୟୁମେ ବା ଯୋଗାଯୋଗ ବିଷୟରେ ପଚାରିପାରିବେ।'
          : lang === 'hi'
            ? 'नमस्ते! मैं शुभम प्रधान का पोर्टफोलियो गाइड हूँ। आप उनके प्रोजेक्ट्स, स्किल्स, हैकाथॉन उपलब्धियों, इंटर्नशिप, InnovateX 5.0 & 6.0 भूमिका, शिक्षा, सर्टिफिकेट, रेज़्यूमे या संपर्क के बारे में पूछ सकते हैं।'
            : 'Hi! I’m Subham Pradhan’s Portfolio Guide. Ask me about his featured projects, MERN & cloud skills, hackathon achievements, internships, InnovateX 5.0 & 6.0 role, education, certificates, resume, or contact details.',
    };
  }

  // Polite off-topic / fallback
  return {
    offTopic: true,
    sections: [],
    reply:
      lang === 'or'
        ? 'ମୁଁ ଶୁଭମଙ୍କ ପୋର୍ଟଫୋଲିଓ ଗାଇଡ୍। ମୁଁ ତାଙ୍କର ପ୍ରୋଜେକ୍ଟ, ସ୍କିଲ୍ସ, ଉପଲବ୍ଧି, ଶିକ୍ଷା, ଇଣ୍ଟର୍ନସିପ୍, ସାର୍ଟିଫିକେଟ୍, ରେଜ୍ୟୁମେ ଏବଂ ଯୋଗାଯୋଗ ବିଷୟରେ ସଠିକ୍ ସୂଚନା ଦେଇପାରିବି। ଆପଣ କ’ଣ ଜାଣିବାକୁ ଚାହୁଁଛନ୍ତି?'
        : lang === 'hi'
          ? 'मैं शुभम का पोर्टफोलियो गाइड हूँ। मैं उनके प्रोजेक्ट्स, स्किल्स, उपलब्धियों, शिक्षा, इंटर्नशिप, सर्टिफिकेट, रेज़्यूमे और संपर्क के बारे में सटीक जानकारी दे सकता हूँ। आप क्या जानना चाहेंगे?'
          : "I'm Subham's portfolio guide. I can answer questions about his projects, technical skills, hackathon achievements, education, internships, certificates, resume, and contact details. What would you like to explore?",
  };
}
