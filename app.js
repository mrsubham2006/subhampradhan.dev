/* =====================================================
   SUBHAM PRADHAN PORTFOLIO — app.js
   ===================================================== */

// ─── DATA ────────────────────────────────────────────



const CERTIFICATES = [
  {
    title: "hackFront India: Edition 01, 2026",
    org: "Where U Elevate",
    date: "December 2026",
    img: "/assets/aistudio/image_f1cba77c.png",
    desc: "Certificate of Participation presented to Subham Pradhan of Team CODE BLAZE in hackFront India: A Nationwide Innovation League, Edition 01 | 2026. Certificate No: ywjv076yfuvi (Issued 1st December 2026)."
  },
  {
    title: "TECHVERSE 2026 — IT Conclave",
    org: "GITAM Bhubaneswar & Pinnacle HR",
    date: "November 2026",
    img: "/assets/aistudio/image_d21e5e4e_upright.png",
    desc: "Certificate of Participation for active participation in TECHVERSE 2026 – IT Conclave (Transforming Metrics Into Moves), organized by Gandhi Institute of Technology and Management (GITAM), Bhubaneswar, in association with Pinnacle Human Resource Pvt. Ltd., held on 11th November 2026."
  },
  {
    title: "HackForge 2.0 — 2nd Runners-Up",
    org: "RCM Global BSchool (Brahmastra 2026)",
    date: "April 2026",
    img: "/assets/aistudio/image_cf984957.png",
    desc: "Certificate of Achievement for securing 2nd Runners-Up in HackForge 2.0 at National Annual Fest Brahmastra-2026, Regional College of Management."
  },
  {
    title: "InnovateX 5.0 — Certificate of Co-ordinator",
    org: "GIET Baniatangi (Outreach Lead)",
    date: "March 2026",
    img: "/assets/aistudio/image_c7368f45_upright.png",
    desc: "Awarded for exemplary coordination and organizational support as Outreach Lead during INNOVATE X 5.0 — 30-hour National Hackathon at GIET."
  },
  {
    title: "Google Developer Program",
    org: "Google Cloud Next '25",
    date: "2025",
    img: "certificates/google.png",
    desc: "Recognized as part of the Google Developer Program via Google Cloud Next '25."
  },
  {
    title: "Python Full Stack Internship",
    org: "EduSkills Academy",
    date: "March 2026",
    img: "certificates/python.jpg",
    desc: "Completed 10-week AICTE–EduSkills virtual internship in Python Full Stack development."
  },
  {
    title: "Internship Offer Letter — Python Fullstack",
    org: "EduSkills (AICTE)",
    date: "Jan – Mar 2026",
    img: "certificates/python offer.jpg",
    desc: "Offer letter for AICTE–EduSkills 10-week virtual internship in Python Fullstack at GIET."
  },
  {
    title: "World Standards Day 2025",
    org: "IIT Bhubaneswar & BIS",
    date: "October 2025",
    img: "certificates/1760197315963.jpg",
    desc: "Participated in World Standards Day 2025 (SDG 17) celebration at IIT Bhubaneswar."
  },
  {
    title: "React JS Workshop",
    org: "Web Bocket Software Pvt. Ltd.",
    date: "2025",
    img: "certificates/1754130873744.jpg",
    desc: "Completed 2-day hands-on workshop on Implementation of React JS & Modern Software at GIET."
  },
  {
    title: "GEO Hack 2025 — Finalist",
    org: "IEEE GRSS & IIIT Bhubaneswar",
    date: "September 2025",
    img: "certificates/1759984206719.jpg",
    desc: "Certificate of participation as finalist in GEO Hack (Geospatial Hackathon) at IIIT Bhubaneswar."
  },
  {
    title: "AI Introductory Workshop",
    org: "GIET University & OptimalAgents.ai",
    date: "September 2023",
    img: "certificates/1758716170645.jpg",
    desc: "Certificate of participation in AI Introductory Workshop held at GIET University, Baniatangi."
  },
  {
    title: "InnovateX 4.0 — National Hackathon",
    org: "GIET Baniatangi",
    date: "2025",
    img: "certificates/1754017594304.jpg",
    desc: "Participated in INNOVATE X 4.0 — 30-hour National Hackathon at Gandhi Institute for Education and Technology."
  },
  {
    title: "National Space Day — 2nd Edition",
    org: "Bharat Space Education Research Centre",
    date: "August 2025",
    img: "certificates/1756409071933.jpg",
    desc: "Attended 2nd National Space Day celebration under iSTEM at GIET, Baniatangi on 23/08/2025."
  },
  {
    title: "Google Cloud Innovators",
    org: "Google Cloud",
    date: "2025",
    img: "certificates/1768400852878.png",
    desc: "Joined Google Cloud Innovators program for cloud technology learning and community leadership."
  },
  {
    title: "Google Developer Program Badge",
    org: "Google",
    date: "2025",
    img: "certificates/1746267746983.png",
    desc: "Earned Google Developer Program badge for active participation in developer community events."
  },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1755602125866.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1761580972903.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762041732451.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762134185036.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762184084382.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762184155159.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762966693753.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1762967083839.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1764336833319.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1764336833392.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765253039470.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765526892358.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765541064002.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765626929698.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765627024512.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1765627223357.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1766417965466.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1766423477223.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1766509934647.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1766510853335.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1766591335791.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1770794694956.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771557841682.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771557845689.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771617954976.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771620459559.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771688320968.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771689287094.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771689858438.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771689960245.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." },
  { title: "Certificate of Achievement", org: "Recognized Institution", date: "2025", img: "certificates/1771690032046.jpg", desc: "Awarded for outstanding performance, participation, and dedication to excellence." }
];

// ─── GALLERY DATA (40 UNIQUE EXISTING PHOTOS) ────────
const GALLERY_ITEMS = [
  {
    src: "/assets/aistudio/image_36c368a0.png",
    alt: "BPUT Hackathon 2025 Valedictory Ceremony on stage",
    title: "BPUT Hackathon 2025 — Valedictory Ceremony",
    subtitle: "Biju Patnaik University of Technology, Rourkela",
    date: "2025",
    category: "Hackathons",
    featured: true,
    pos: "center center"
  },
  {
    src: "/assets/aistudio/image_37fb4a3d.png",
    alt: "Subham Pradhan with HackForge 2.0 certificate and bronze medal at Brahmastra 2026",
    title: "Brahmastra 2026 — HackForge 2.0",
    subtitle: "2nd Runners-Up • RCM Global BSchool",
    date: "April 2026",
    category: "Achievements",
    featured: true,
    pos: "center 20%"
  },
  {
    src: "/assets/aistudio/image_fe6d5594.png",
    alt: "INNOVATE X 5.0 organizing team group photo at GIET Baniatangi",
    title: "INNOVATE X 5.0 Organizing Team",
    subtitle: "Outreach Lead • GIET Baniatangi",
    date: "March 2026",
    category: "Team Moments",
    featured: true,
    pos: "center 30%"
  },
  {
    src: "/assets/aistudio/image_1c22cb63.png",
    alt: "Team Code Blaze winning The Shield of Achilles Second Runner-up Prize",
    title: "The Shield of Achilles — 2nd Runner-Up",
    subtitle: "Team Code Blaze • ₹5,000/- Cash Prize",
    date: "2026",
    category: "Achievements",
    featured: true,
    pos: "center center"
  },
  {
    src: "/assets/aistudio/image_fcca4aba.png",
    alt: "Stage award ceremony for The Odyssey and Shield of Achilles",
    title: "The Odyssey — Award Ceremony",
    subtitle: "Receiving The Shield of Achilles on Stage",
    date: "2026",
    category: "Events",
    featured: true,
    pos: "center 25%"
  },
  {
    src: "/assets/aistudio/image_5d9e2640.png",
    alt: "Subham Pradhan holding The Odyssey trophy",
    title: "The Odyssey Trophy",
    subtitle: "Hackathon Winner Moment",
    date: "2026",
    category: "Achievements",
    featured: false,
    pos: "center 20%"
  },
  {
    src: "/assets/aistudio/image_ee32d62d.png",
    alt: "Team holding trophy and merit certificates at GIET",
    title: "GIET Trophy & Merit Certificates",
    subtitle: "Gandhi Institute for Education and Technology",
    date: "2025",
    category: "Achievements",
    featured: false,
    pos: "center center"
  },
  {
    src: "/assets/aistudio/ai-studio-2026-builder-passport-2_71fbde76.png",
    alt: "2026 Builder Passport showing 13 days in build and 11 apps built",
    title: "2026 Builder Passport",
    subtitle: "13 Days in Build • 11 Apps Built",
    date: "2026",
    category: "Achievements",
    featured: false,
    pos: "center center",
    contain: true
  },
  {
    src: "/assets/aistudio/image_5d54303f.png",
    alt: "Team group photo at BPUT Tech Carnival",
    title: "BPUT Tech Carnival",
    subtitle: "Team Group Photo • Odisha",
    date: "2025",
    category: "Team Moments",
    featured: false,
    pos: "center 25%"
  },
  { src: "gallery/1754017582808.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1754017610222.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1754018451234.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1754130876504.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1754329424001.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1754329430243.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1757936191976.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1757936192143.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1757936193635.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1757936195542.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1758715844801.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1759133224309.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1759984215495.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1759984220887.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1760197332984.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1760284463183.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1760284464301.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1761407892280.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1761407911114.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1761580970376.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1761580970957.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1762184092505.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1762184185549.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1762184216940.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1763176917587.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1763176922292.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1763301106241.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1766591336949.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1766591340521.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1769856840667.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" },
  { src: "gallery/1771557845213.jpg", alt: "Captured journey moment", title: "", subtitle: "", date: "", category: "Personal" }
];


// ─── TYPED TEXT ───────────────────────────────────────

const TYPED_STRINGS = [
  "Full-Stack Developer",
  "MERN Stack Developer",
  "Cloud & AI Enthusiast",
  "Hackathon Finalist",
  "Tech Community Leader"
];

class TypeWriter {
  constructor(el, strings, speed = 80, pause = 2000) {
    this.el = el;
    this.strings = strings;
    this.speed = speed;
    this.pause = pause;
    this.idx = 0;
    this.charIdx = 0;
    this.deleting = false;
    this.tick();
  }
  tick() {
    const current = this.strings[this.idx];
    if (this.deleting) {
      this.el.textContent = current.substring(0, --this.charIdx);
    } else {
      this.el.textContent = current.substring(0, ++this.charIdx);
    }
    let speed = this.deleting ? this.speed / 2 : this.speed;
    if (!this.deleting && this.charIdx === current.length) {
      speed = this.pause;
      this.deleting = true;
    } else if (this.deleting && this.charIdx === 0) {
      this.deleting = false;
      this.idx = (this.idx + 1) % this.strings.length;
      speed = 400;
    }
    setTimeout(() => this.tick(), speed);
  }
}

// ─── PARTICLE CANVAS ──────────────────────────────────

class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.particles = [];
    this.resize();
    // Static background: particle motion disabled to eliminate jitter/movement
  }
  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  createParticles() {
    const count = Math.floor(window.innerWidth / 18);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        r: Math.random() * 1.5 + 0.3,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        opacity: Math.random() * 0.5 + 0.1,
        color: Math.random() > 0.5 ? "245,158,11" : Math.random() > 0.5 ? "16,185,129" : "52,211,153"
      });
    }
  }
  draw() {
    const { ctx, canvas, particles } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},${p.opacity})`;
      ctx.fill();
    });

    // Draw connecting lines
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(245,158,11,${0.08 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }
  animate() {
    this.draw();
    requestAnimationFrame(() => this.animate());
  }
}

// ─── CUSTOM CURSOR ────────────────────────────────────

function initCursor() {
  const dot = document.getElementById("cursorDot");
  const ring = document.getElementById("cursorRing");
  if (!dot || !ring) return;

  const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!finePointer || reducedMotion) return;

  let mx = 0, my = 0, rx = 0, ry = 0;

  document.addEventListener("mousemove", e => {
    mx = e.clientX;
    my = e.clientY;
    dot.style.left = mx + "px";
    dot.style.top = my + "px";
  }, { passive: true });

  function animateRing() {
    rx += (mx - rx) * 0.16;
    ry += (my - ry) * 0.16;
    ring.style.left = rx + "px";
    ring.style.top = ry + "px";
    requestAnimationFrame(animateRing);
  }
  animateRing();

  document.addEventListener("mouseover", e => {
    if (e.target.closest("a, button, .sp-project-card, .sp-edu-card, .sp-cert-card, .sp-gallery-tile, .sp-masonry-item, .cert-card, .journey-item, input, textarea")) {
      ring.classList.add("hovered");
    }
  }, { passive: true });
  document.addEventListener("mouseout", e => {
    if (e.target.closest("a, button, .sp-project-card, .sp-edu-card, .sp-cert-card, .sp-gallery-tile, .sp-masonry-item, .cert-card, .journey-item, input, textarea")) {
      ring.classList.remove("hovered");
    }
  }, { passive: true });
}

// ─── NAVBAR ───────────────────────────────────────────

function initNavbar() {
  const navbar = document.getElementById("navbar");
  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("navLinks");

  const heroObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      // If hero is NOT intersecting (scrolled past), set navbar to scrolled
      navbar.classList.toggle("scrolled", !entry.isIntersecting);
      document.getElementById("backToTop").classList.toggle("visible", !entry.isIntersecting);
    });
  }, { threshold: 0.1 });
  const heroSection = document.getElementById("home");
  if (heroSection) heroObserver.observe(heroSection);

  hamburger.addEventListener("click", () => {
    hamburger.classList.toggle("open");
    navLinks.classList.toggle("open");
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      hamburger.classList.remove("open");
      navLinks.classList.remove("open");
    });
  });

  // Active link on scroll using IntersectionObserver
  const sections = document.querySelectorAll("section[id]");
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        document.querySelectorAll(".nav-link").forEach(l => {
          l.classList.toggle("active", l.dataset.section === entry.target.id);
        });
      }
    });
  }, { threshold: 0.3, rootMargin: "-80px 0px -80px 0px" });

  sections.forEach(s => navObserver.observe(s));
}

// ─── ANIMATED COUNTERS ────────────────────────────────

function animateCounters() {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".stat-num[data-target]").forEach(el => {
    const target = Number(el.dataset.target || 0);
    const suffix = el.dataset.suffix !== undefined ? el.dataset.suffix : (target >= 10 ? "+" : "");
    if (!target) return;
    if (reducedMotion) {
      el.textContent = target + suffix;
      return;
    }
    const start = performance.now();
    const duration = 1200;
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target) + (progress >= 1 ? suffix : "");
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ─── SCROLL REVEAL ────────────────────────────────────

function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("active"); // Fixed to active for new CSS reveal-up animations
        // Trigger skill bar fills
        entry.target.querySelectorAll && entry.target.querySelectorAll(".skill-fill").forEach(bar => {
          bar.style.width = bar.style.getPropertyValue("--w") || "0%";
        });
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -60px 0px" });

  document.querySelectorAll(".reveal-up, .reveal-left, .reveal-right").forEach(el => {
    observer.observe(el);
  });

  // Hero mousemove parallax disabled to prevent shaking/tilting

  // Skill bars need a dedicated observer
  const skillObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll(".skill-fill").forEach(bar => {
          const w = getComputedStyle(bar).getPropertyValue("--w").trim();
          bar.style.width = w;
        });
      }
    });
  }, { threshold: 0.3 });

  document.querySelectorAll(".skill-category").forEach(el => skillObserver.observe(el));

  // Counters
  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { animateCounters(); counterObserver.disconnect(); } });
  }, { threshold: 0.35 });
  const statsEl = document.getElementById("aboutStats") || document.querySelector(".hero-stats");
  if (statsEl) counterObserver.observe(statsEl);
}



// ─── HELPERS & UNIFIED LIGHTBOX ───────────────────────

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getCertificateCategory(cert) {
  const hay = `${cert.title || ""} ${cert.org || ""} ${cert.desc || ""}`.toLowerCase();
  if (/hackforge|hackfront|hackathon|geo hack|innovatex|innovate x/.test(hay)) return "Hackathon";
  if (/intern|offer letter|eduskills/.test(hay)) return "Internship";
  if (/google cloud|developer program|cloud/.test(hay)) return "Cloud";
  if (/workshop|react js|ai introductory|techverse|conclave/.test(hay)) return "Technical";
  return "Achievement";
}

function handleImgError(imgEl) {
  if (!imgEl || imgEl.dataset.fallbackApplied) return;
  imgEl.dataset.fallbackApplied = "true";
  imgEl.hidden = true;
  const fallback = imgEl.nextElementSibling;
  if (fallback && fallback.classList.contains("sp-img-fallback")) {
    fallback.hidden = false;
  }
}

const spLightbox = (() => {
  let items = [];
  let currentIndex = 0;
  let lastTrigger = null;
  let touchStartX = null;

  const els = () => ({
    modal: document.getElementById("certModal"),
    img: document.getElementById("modalCertImg"),
    fallback: document.getElementById("lightboxFallback"),
    fallbackText: document.getElementById("lightboxFallbackText"),
    counter: document.getElementById("lightboxCounter"),
    cat: document.getElementById("modalCertCat"),
    sep1: document.getElementById("modalCertMetaSep1"),
    org: document.getElementById("modalCertOrg"),
    sep2: document.getElementById("modalCertMetaSep2"),
    date: document.getElementById("modalCertDate"),
    title: document.getElementById("modalCertTitle"),
    desc: document.getElementById("modalCertDesc"),
    prev: document.getElementById("lightboxPrev"),
    next: document.getElementById("lightboxNext"),
    close: document.getElementById("modalClose")
  });

  function preloadAdjacent() {
    if (items.length <= 1) return;
    [1, -1].forEach((delta) => {
      const nextItem = items[(currentIndex + delta + items.length) % items.length];
      if (nextItem?.img) {
        const pre = new Image();
        pre.referrerPolicy = "no-referrer";
        pre.src = nextItem.img;
      }
    });
  }

  function renderCurrent() {
    const e = els();
    if (!e.modal || !items.length) return;
    const item = items[currentIndex];
    e.img.hidden = false;
    e.img.dataset.fallbackApplied = "";
    e.fallback.hidden = true;
    e.fallbackText.textContent = item.title || "Preview unavailable";

    e.img.classList.add("is-switching");
    const targetSrc = item.img;
    if (e.img.getAttribute("src") !== targetSrc) {
      e.img.onload = () => {
        if (e.img.getAttribute("src") === targetSrc) {
          requestAnimationFrame(() => e.img.classList.remove("is-switching"));
        }
      };
      e.img.src = targetSrc;
      if (e.img.complete && e.img.naturalWidth > 0) {
        requestAnimationFrame(() => e.img.classList.remove("is-switching"));
      }
    } else {
      requestAnimationFrame(() => e.img.classList.remove("is-switching"));
    }
    e.img.alt = item.alt || item.title || "Preview";

    e.counter.textContent = `${currentIndex + 1} / ${items.length}`;

    const catText = item.category || "";
    const orgText = item.org || "";
    const dateText = item.date || "";

    e.cat.textContent = catText;
    e.cat.hidden = !catText;
    e.org.textContent = orgText;
    e.org.hidden = !orgText;
    e.date.textContent = dateText;
    e.date.hidden = !dateText;
    e.sep1.hidden = !(catText && orgText);
    e.sep2.hidden = !((catText || orgText) && dateText);

    e.title.textContent = item.title || "Gallery Moment";
    e.title.hidden = !item.title;
    e.desc.textContent = item.desc || "";
    e.desc.hidden = !item.desc;

    const multi = items.length > 1;
    e.prev.hidden = !multi;
    e.next.hidden = !multi;
    preloadAdjacent();
  }

  function open(nextItems, index = 0, triggerEl = null) {
    const e = els();
    if (!e.modal || !Array.isArray(nextItems) || !nextItems.length) return;
    items = nextItems;
    currentIndex = Math.max(0, Math.min(index, items.length - 1));
    lastTrigger = triggerEl;
    renderCurrent();
    e.modal.classList.add("open");
    e.modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(() => e.close?.focus({ preventScroll: true }), 40);
  }

  function close() {
    const e = els();
    if (!e.modal || !e.modal.classList.contains("open")) return false;
    e.modal.classList.remove("open");
    e.modal.setAttribute("aria-hidden", "true");
    // Only unlock body scroll if no archive overlay is currently open
    const anyArchiveOpen = Boolean(document.querySelector(".sp-archive-overlay.open"));
    if (!anyArchiveOpen) document.body.style.overflow = "";
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus({ preventScroll: true });
    }
    return true;
  }

  function step(delta) {
    if (items.length <= 1) return;
    currentIndex = (currentIndex + delta + items.length) % items.length;
    renderCurrent();
  }

  function init() {
    const e = els();
    if (!e.modal) return;
    e.img.addEventListener("error", () => {
      e.img.hidden = true;
      e.fallback.hidden = false;
    });
    e.prev?.addEventListener("click", (ev) => { ev.stopPropagation(); step(-1); });
    e.next?.addEventListener("click", (ev) => { ev.stopPropagation(); step(1); });
    e.close?.addEventListener("click", close);
    e.modal.addEventListener("click", (ev) => {
      if (ev.target === e.modal || ev.target.classList.contains("sp-lightbox-stage")) {
        close();
      }
    });

    // Touch swipe on mobile
    e.modal.addEventListener("touchstart", (ev) => {
      if (ev.touches.length === 1) touchStartX = ev.touches[0].clientX;
    }, { passive: true });
    e.modal.addEventListener("touchend", (ev) => {
      if (touchStartX === null) return;
      const dx = ev.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function isOpen() {
    return Boolean(document.getElementById("certModal")?.classList.contains("open"));
  }

  return { init, open, close, step, isOpen };
})();

// ─── CERTIFICATES SHOWCASE & FULL ARCHIVE ─────────────

function renderCertificates() {
  const featuredGrid = document.getElementById("certGrid");
  const totalCountEl = document.getElementById("certTotalCount");
  const summaryEl = document.getElementById("certCountSummary");
  const openBtn = document.getElementById("openCertArchiveBtn");
  const archiveView = document.getElementById("certArchiveView");
  const closeBtn = document.getElementById("closeCertArchiveBtn");
  const archiveGrid = document.getElementById("certArchiveGrid");
  const archiveCountEl = document.getElementById("certArchiveCount");
  const archiveEmpty = document.getElementById("certArchiveEmpty");
  const archiveScroll = document.getElementById("certArchiveScroll");
  const filterTabs = document.getElementById("certFilterTabs");
  const searchInput = document.getElementById("certSearchInput");
  const searchClear = document.getElementById("certSearchClear");
  const resetBtn = document.getElementById("certResetFiltersBtn");

  if (!featuredGrid) return;

  const enriched = CERTIFICATES.map((c, idx) => ({
    ...c,
    id: idx,
    category: getCertificateCategory(c),
    alt: `${c.title} — ${c.org}`
  }));

  const featuredItems = enriched.slice(0, 4);
  if (totalCountEl) totalCountEl.textContent = String(enriched.length);
  if (summaryEl) {
    summaryEl.textContent = `${enriched.length} verified credentials · Showing ${featuredItems.length} featured highlights`;
  }

  const getCatSlug = (cat) => String(cat || "achievement").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const bindCardSpotlight = (rootEl) => {
    if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;
    rootEl.querySelectorAll(".sp-cert-card").forEach((card) => {
      card.addEventListener("pointermove", (ev) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--gx", `${ev.clientX - rect.left}px`);
        card.style.setProperty("--gy", `${ev.clientY - rect.top}px`);
      });
    });
  };

  const buildCertCardHtml = (c, idx, isFeatured) => {
    const staggerStyle = isFeatured
      ? ` style="--delay:${0.07 * idx}s"`
      : idx < 12
        ? ` style="--stagger:${idx * 28}ms"`
        : "";
    return `
    <button type="button" class="sp-cert-card${isFeatured ? " reveal-up" : " sp-item-in"}"${staggerStyle} data-idx="${idx}" aria-label="Preview ${escapeHtml(c.title)}">
      <div class="sp-cert-media">
        <img src="${escapeHtml(c.img)}" alt="${escapeHtml(c.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="handleImgError(this)" />
        <div class="sp-img-fallback" hidden>
          <i class="fas fa-certificate" aria-hidden="true"></i>
          <span>${escapeHtml(c.title)}</span>
        </div>
        <div class="sp-cert-hover-veil" aria-hidden="true">
          <span><i class="fas fa-expand-alt"></i> Preview</span>
        </div>
      </div>
      <div class="sp-cert-body">
        <div class="sp-cert-meta">
          <span class="sp-cert-cat sp-cat-${escapeHtml(getCatSlug(c.category))}">${escapeHtml(c.category)}</span>
          <span aria-hidden="true">·</span>
          <span class="sp-tabular">${escapeHtml(c.date)}</span>
        </div>
        <h3 class="sp-cert-title">${escapeHtml(c.title)}</h3>
        <p class="sp-cert-org">${escapeHtml(c.org)}</p>
        <span class="sp-cert-cta">View Certificate <i class="fas fa-arrow-right" aria-hidden="true"></i></span>
      </div>
    </button>
  `;
  };

  // Render ONLY 4 featured certificates initially (saves 40 image requests on initial load)
  featuredGrid.innerHTML = featuredItems.map((c, i) => buildCertCardHtml(c, i, true)).join("");
  featuredGrid.querySelectorAll(".sp-cert-card").forEach((card) => {
    card.addEventListener("click", () => {
      spLightbox.open(featuredItems, Number(card.dataset.idx), card);
    });
  });
  bindCardSpotlight(featuredGrid);

  // Populate live category counts on certificate filter tabs
  if (filterTabs) {
    const certCounts = enriched.reduce((acc, c) => {
      acc[c.category] = (acc[c.category] || 0) + 1;
      return acc;
    }, {});
    filterTabs.querySelectorAll(".sp-filter-tab").forEach((tab) => {
      const f = tab.dataset.filter || "All";
      const n = f === "All" ? enriched.length : (certCounts[f] || 0);
      tab.innerHTML = `${escapeHtml(f)} <span class="sp-tab-count sp-tabular">${n}</span>`;
    });
  }

  if (!archiveView || !archiveGrid) return;

  let activeFilter = "All";
  let searchQuery = "";
  let filteredItems = enriched;
  let hasRenderedArchive = false;

  const renderArchiveList = () => {
    const q = searchQuery.trim().toLowerCase();
    filteredItems = enriched.filter((c) => {
      const catOk = activeFilter === "All" || c.category === activeFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.org.toLowerCase().includes(q) ||
        c.date.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.desc.toLowerCase().includes(q)
      );
    });

    if (archiveCountEl) {
      archiveCountEl.textContent = `Showing ${filteredItems.length} of ${enriched.length}`;
    }

    if (filteredItems.length === 0) {
      archiveGrid.innerHTML = "";
      if (archiveEmpty) archiveEmpty.hidden = false;
      return;
    }

    if (archiveEmpty) archiveEmpty.hidden = true;
    archiveGrid.innerHTML = filteredItems.map((c, i) => buildCertCardHtml(c, i, false)).join("");
    archiveGrid.querySelectorAll(".sp-cert-card").forEach((card) => {
      card.addEventListener("click", () => {
        spLightbox.open(filteredItems, Number(card.dataset.idx), card);
      });
    });
    bindCardSpotlight(archiveGrid);
  };

  const openArchive = () => {
    if (!hasRenderedArchive) {
      renderArchiveList();
      hasRenderedArchive = true;
    }
    archiveView.classList.add("open");
    archiveView.setAttribute("aria-hidden", "false");
    openBtn?.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    if (archiveScroll) archiveScroll.scrollTop = 0;
    setTimeout(() => closeBtn?.focus({ preventScroll: true }), 40);
  };

  const closeArchive = () => {
    if (!archiveView.classList.contains("open")) return false;
    archiveView.classList.remove("open");
    archiveView.setAttribute("aria-hidden", "true");
    openBtn?.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    openBtn?.focus({ preventScroll: true });
    return true;
  };

  openBtn?.addEventListener("click", openArchive);
  closeBtn?.addEventListener("click", closeArchive);

  filterTabs?.querySelectorAll(".sp-filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.dataset.filter || "All";
      filterTabs.querySelectorAll(".sp-filter-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderArchiveList();
      if (archiveScroll) archiveScroll.scrollTop = 0;
    });
  });

  const handleSearch = () => {
    searchQuery = searchInput?.value || "";
    if (searchClear) searchClear.hidden = !searchQuery;
    renderArchiveList();
  };

  searchInput?.addEventListener("input", handleSearch);
  searchInput?.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && searchInput.value) {
      ev.stopPropagation();
      ev.preventDefault();
      searchInput.value = "";
      handleSearch();
    }
  });
  searchClear?.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = "";
    handleSearch();
    searchInput.focus();
  });

  resetBtn?.addEventListener("click", () => {
    activeFilter = "All";
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    if (searchClear) searchClear.hidden = true;
    filterTabs?.querySelectorAll(".sp-filter-tab").forEach((t) => {
      const active = (t.dataset.filter || "All") === "All";
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    renderArchiveList();
  });
}

// ─── GALLERY BENTO SHOWCASE & FULL MASONRY ARCHIVE ────

function initGalleryShowcase() {
  const featuredGrid = document.getElementById("galleryFeaturedGrid");
  const totalCountEl = document.getElementById("galleryTotalCount");
  const summaryEl = document.getElementById("galleryCountSummary");
  const openBtn = document.getElementById("openGalleryArchiveBtn");
  const archiveView = document.getElementById("galleryArchiveView");
  const closeBtn = document.getElementById("closeGalleryArchiveBtn");
  const archiveGrid = document.getElementById("galleryArchiveGrid");
  const archiveCountEl = document.getElementById("galleryArchiveCount");
  const archiveEmpty = document.getElementById("galleryArchiveEmpty");
  const archiveScroll = document.getElementById("galleryArchiveScroll");
  const filterTabs = document.getElementById("galleryFilterTabs");
  const resetBtn = document.getElementById("galleryResetFiltersBtn");

  if (!featuredGrid) return;

  const toLightboxItem = (g) => ({
    img: g.src,
    alt: g.alt || g.title || "Gallery moment",
    title: g.title || "Innovation Journey",
    category: g.category || "",
    org: g.subtitle || "",
    date: g.date || "",
    desc: ""
  });

  const featuredItems = GALLERY_ITEMS.filter((g) => g.featured).slice(0, 5);
  if (totalCountEl) totalCountEl.textContent = String(GALLERY_ITEMS.length);
  if (summaryEl) {
    summaryEl.textContent = `${GALLERY_ITEMS.length} captured moments · Showing ${featuredItems.length} featured highlights`;
  }

  // Render ONLY 5 curated highlight photos in a balanced 4×2 asymmetric Bento grid
  featuredGrid.innerHTML = featuredItems.map((g, idx) => `
    <button type="button" class="sp-gallery-tile${idx === 0 ? " sp-tile-hero" : ""} reveal-up" style="--delay:${0.06 * idx}s" data-idx="${idx}" aria-label="View ${escapeHtml(g.title || g.alt)}">
      <img src="${escapeHtml(g.src)}" alt="${escapeHtml(g.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" style="object-position:${escapeHtml(g.pos || "center center")}" onerror="handleImgError(this)" />
      <div class="sp-img-fallback" hidden>
        <i class="fas fa-camera" aria-hidden="true"></i>
        <span>${escapeHtml(g.title || "Moment")}</span>
      </div>
      <div class="sp-tile-scrim" aria-hidden="true"></div>
      <div class="sp-tile-caption">
        <span class="sp-tile-meta">${escapeHtml(g.category)}${g.date ? ` <span aria-hidden="true">·</span> ${escapeHtml(g.date)}` : ""}</span>
        <h3>${escapeHtml(g.title)}</h3>
      </div>
      <span class="sp-tile-expand" aria-hidden="true"><i class="fas fa-expand-alt"></i></span>
    </button>
  `).join("");

  const featuredLightbox = featuredItems.map(toLightboxItem);
  featuredGrid.querySelectorAll(".sp-gallery-tile").forEach((tile) => {
    tile.addEventListener("click", () => {
      spLightbox.open(featuredLightbox, Number(tile.dataset.idx), tile);
    });
  });

  if (!archiveView || !archiveGrid) return;

  // Populate live category counts on gallery filter tabs
  if (filterTabs) {
    const galCounts = GALLERY_ITEMS.reduce((acc, g) => {
      acc[g.category] = (acc[g.category] || 0) + 1;
      return acc;
    }, {});
    filterTabs.querySelectorAll(".sp-filter-tab").forEach((tab) => {
      const f = tab.dataset.filter || "All";
      const n = f === "All" ? GALLERY_ITEMS.length : (galCounts[f] || 0);
      tab.innerHTML = `${escapeHtml(f)} <span class="sp-tab-count sp-tabular">${n}</span>`;
    });
  }

  let activeFilter = "All";
  let filteredItems = GALLERY_ITEMS;
  let hasRenderedArchive = false;

  const renderArchiveGallery = () => {
    filteredItems = GALLERY_ITEMS.filter(
      (g) => activeFilter === "All" || g.category === activeFilter
    );

    if (archiveCountEl) {
      archiveCountEl.textContent = `Showing ${filteredItems.length} of ${GALLERY_ITEMS.length}`;
    }

    if (filteredItems.length === 0) {
      archiveGrid.innerHTML = "";
      if (archiveEmpty) archiveEmpty.hidden = false;
      return;
    }

    if (archiveEmpty) archiveEmpty.hidden = true;
    archiveGrid.innerHTML = filteredItems.map((g, idx) => `
      <button type="button" class="sp-masonry-item${g.contain ? " sp-masonry-contain" : ""} sp-item-in"${idx < 12 ? ` style="--stagger:${idx * 24}ms"` : ""} data-idx="${idx}" aria-label="View ${escapeHtml(g.title || g.alt)}">
        <img src="${escapeHtml(g.src)}" alt="${escapeHtml(g.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="handleImgError(this)" />
        <div class="sp-img-fallback" hidden>
          <i class="fas fa-camera" aria-hidden="true"></i>
          <span>${escapeHtml(g.title || "Gallery Moment")}</span>
        </div>
        ${g.title ? `
          <div class="sp-masonry-scrim" aria-hidden="true"></div>
          <div class="sp-masonry-caption">
            <span>${escapeHtml(g.category)}${g.date ? ` · ${escapeHtml(g.date)}` : ""}</span>
            <strong>${escapeHtml(g.title)}</strong>
          </div>
        ` : `
          <div class="sp-masonry-scrim sp-masonry-scrim-soft" aria-hidden="true"></div>
          <div class="sp-masonry-hover-icon" aria-hidden="true"><i class="fas fa-expand-alt"></i></div>
        `}
      </button>
    `).join("");

    const lbList = filteredItems.map(toLightboxItem);
    archiveGrid.querySelectorAll(".sp-masonry-item").forEach((item) => {
      item.addEventListener("click", () => {
        spLightbox.open(lbList, Number(item.dataset.idx), item);
      });
    });
  };

  const openArchive = () => {
    if (!hasRenderedArchive) {
      renderArchiveGallery();
      hasRenderedArchive = true;
    }
    archiveView.classList.add("open");
    archiveView.setAttribute("aria-hidden", "false");
    openBtn?.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    if (archiveScroll) archiveScroll.scrollTop = 0;
    setTimeout(() => closeBtn?.focus({ preventScroll: true }), 40);
  };

  const closeArchive = () => {
    if (!archiveView.classList.contains("open")) return false;
    archiveView.classList.remove("open");
    archiveView.setAttribute("aria-hidden", "true");
    openBtn?.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    openBtn?.focus({ preventScroll: true });
    return true;
  };

  openBtn?.addEventListener("click", openArchive);
  closeBtn?.addEventListener("click", closeArchive);

  filterTabs?.querySelectorAll(".sp-filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.dataset.filter || "All";
      filterTabs.querySelectorAll(".sp-filter-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderArchiveGallery();
      if (archiveScroll) archiveScroll.scrollTop = 0;
    });
  });

  resetBtn?.addEventListener("click", () => {
    activeFilter = "All";
    filterTabs?.querySelectorAll(".sp-filter-tab").forEach((t) => {
      const active = (t.dataset.filter || "All") === "All";
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    renderArchiveGallery();
  });

  // Global keyboard handler (Lightbox takes priority over Archive overlays)
  document.addEventListener("keydown", (e) => {
    if (spLightbox.isOpen()) {
      if (e.key === "Escape") { spLightbox.close(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); spLightbox.step(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); spLightbox.step(1); }
      return;
    }
    if (e.key === "Escape") {
      if (closeArchive()) return;
      const certOverlay = document.getElementById("certArchiveView");
      if (certOverlay?.classList.contains("open")) {
        certOverlay.classList.remove("open");
        certOverlay.setAttribute("aria-hidden", "true");
        document.getElementById("openCertArchiveBtn")?.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
        document.getElementById("openCertArchiveBtn")?.focus({ preventScroll: true });
      }
    }
  });
}



// ─── VOICE WELCOME ────────────────────────────────────

function initVoiceWelcome() {
  let hasSpoken = false;

  const speakWelcome = () => {
    if (hasSpoken) return;
    hasSpoken = true;

    if ('speechSynthesis' in window) {
      // Small timeout to ensure voices are loaded
      setTimeout(() => {
        const msg = new SpeechSynthesisUtterance();
        msg.text = "Welcome to Subham Pradhan's digital portfolio! Feel free to explore my journey, skills, and projects.";
        msg.rate = 1;
        msg.pitch = 1;
        msg.volume = 1;

        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const enVoice = voices.find(v => v.lang.includes('en') && v.name.includes('Female')) || voices.find(v => v.lang.includes('en')) || voices[0];
          msg.voice = enVoice;
        }

        window.speechSynthesis.speak(msg);
      }, 500);
    }

    document.removeEventListener("click", speakWelcome);
    document.removeEventListener("scroll", speakWelcome);
    document.removeEventListener("mousemove", speakWelcome);
  };

  // Due to modern browser autoplay policies, audio needs user interaction.
  // We bind to the first interaction to make it feel automatic.
  document.addEventListener("click", speakWelcome, { once: true });
  document.addEventListener("scroll", speakWelcome, { once: true });
  document.addEventListener("mousemove", speakWelcome, { once: true });
}

// ─── CONTACT FORM ─────────────────────────────────────

function initContactForm() {
  const form = document.getElementById("contactForm");
  const success = document.getElementById("formSuccess");
  const successText = document.getElementById("formSuccessText");
  const successWaLink = document.getElementById("successWaLink");
  const errorBox = document.getElementById("formError");
  const fallbackLinks = document.getElementById("formFallbackLinks");
  const fallbackWaLink = document.getElementById("fallbackWaLink");
  const fallbackMailLink = document.getElementById("fallbackMailLink");
  const sendWhatsAppBtn = document.getElementById("sendWhatsAppBtn");
  const btn = document.getElementById("submitBtn");

  if (!form || !btn) return;

  const RECIPIENT_EMAIL = "pradhansubham024@gmail.com";
  const WHATSAPP_NUMBER = "917848049774";

  const readFields = () => ({
    name: (form.querySelector("#name")?.value || "").trim(),
    mobile: (form.querySelector("#mobile")?.value || "").trim(),
    email: (form.querySelector("#email")?.value || "").trim(),
    designation: (form.querySelector("#designation")?.value || "").trim(),
    reason: (form.querySelector("#reason")?.value || "").trim(),
    website: (form.querySelector("#website")?.value || "").trim()
  });

  const buildClientLinks = (data) => {
    const hasAny = data.name || data.mobile || data.email || data.designation || data.reason;
    const waText = hasAny
      ? [
          "Hi Subham! I visited your portfolio and would like to connect:",
          data.name ? `Name: ${data.name}` : "",
          data.mobile ? `Mobile: ${data.mobile}` : "",
          data.email ? `Email: ${data.email}` : "",
          data.designation ? `Designation: ${data.designation}` : "",
          data.reason ? `Message: ${data.reason}` : ""
        ].filter(Boolean).join("\n")
      : "Hi Subham! I visited your portfolio and would like to connect with you.";

    const mailSubject = data.name
      ? `Portfolio Connection Request from ${data.name}`
      : "Portfolio Connection Request";
    const mailBody = [
      data.name ? `Name: ${data.name}` : "",
      data.mobile ? `Mobile: ${data.mobile}` : "",
      data.email ? `Email: ${data.email}` : "",
      data.designation ? `Designation: ${data.designation}` : "",
      "",
      data.reason || ""
    ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== "")).join("\n");

    return {
      whatsappUrl: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`,
      mailtoUrl: `mailto:${encodeURIComponent(RECIPIENT_EMAIL)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`
    };
  };

  const syncWhatsAppButton = () => {
    if (!sendWhatsAppBtn) return;
    sendWhatsAppBtn.href = buildClientLinks(readFields()).whatsappUrl;
  };

  const showError = (msg, links = null) => {
    if (errorBox) {
      errorBox.textContent = msg;
      errorBox.classList.add("show");
    }
    if (fallbackLinks && links) {
      if (fallbackWaLink && links.whatsappUrl) fallbackWaLink.href = links.whatsappUrl;
      if (fallbackMailLink && links.mailtoUrl) fallbackMailLink.href = links.mailtoUrl;
      fallbackLinks.hidden = false;
    }
  };

  const clearFeedback = () => {
    if (errorBox) {
      errorBox.textContent = "";
      errorBox.classList.remove("show");
    }
    if (fallbackLinks) fallbackLinks.hidden = true;
  };

  const resetBtn = () => {
    btn.innerHTML = '<span>Send Message</span><i class="fas fa-paper-plane"></i>';
    btn.disabled = false;
  };

  form.addEventListener("input", () => {
    clearFeedback();
    syncWhatsAppButton();
  });
  syncWhatsAppButton();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFeedback();
    if (success) success.classList.remove("show");

    const data = readFields();
    const clientLinks = buildClientLinks(data);

    if (data.name.length < 2) {
      showError("Please enter your name (at least 2 characters).");
      return;
    }
    const digits = (data.mobile.match(/\d/g) || []).length;
    if (digits < 7 || digits > 15) {
      showError("Please enter a valid mobile number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      showError("Please enter a valid email address.");
      return;
    }
    if (data.designation.length < 2) {
      showError("Please enter your designation or role.");
      return;
    }
    if (data.reason.length < 5) {
      showError("Please share a short message about how we can connect.");
      return;
    }

    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Sending...</span>';
    btn.disabled = true;

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(data)
      });

      const payload = await response.json().catch(() => ({}));
      const finalWaUrl = payload.whatsappUrl || clientLinks.whatsappUrl;
      const finalMailUrl = payload.mailtoUrl || clientLinks.mailtoUrl;

      if (response.ok && payload.delivered) {
        const sentEmail = Boolean(payload.emailDelivered);
        const sentWa = Boolean(payload.whatsappDelivered);

        if (successText) {
          if (sentEmail && sentWa) {
            successText.textContent = `Message sent to both ${RECIPIENT_EMAIL} and WhatsApp (+91 7848049774)!`;
          } else if (sentWa && !sentEmail) {
            successText.textContent = `Message sent to WhatsApp (+91 7848049774)! You can also send it via email below.`;
          } else {
            successText.textContent = `Message sent directly to ${RECIPIENT_EMAIL}! I'll get back to you soon.`;
          }
        }
        if (successWaLink) {
          successWaLink.hidden = sentWa;
          successWaLink.href = finalWaUrl;
        }
        if (success) success.classList.add("show");
        form.reset();
        syncWhatsAppButton();
        resetBtn();

        if ("speechSynthesis" in window) {
          const msg = new SpeechSynthesisUtterance(
            sentEmail && sentWa
              ? `Thank you for reaching out, ${data.name}. Your message has been sent to Subham's email and WhatsApp.`
              : `Thank you for reaching out, ${data.name}. Your message has been sent to Subham Pradhan.`
          );
          msg.rate = 1;
          msg.pitch = 1;
          const voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) {
            msg.voice =
              voices.find((v) => v.lang.includes("en") && v.name.includes("Female")) ||
              voices.find((v) => v.lang.includes("en")) ||
              voices[0];
          }
          window.speechSynthesis.speak(msg);
        }
        return;
      }

      showError(
        payload.error ||
          "Could not send directly via email right now. Please send immediately using WhatsApp or your email app below.",
        { whatsappUrl: finalWaUrl, mailtoUrl: finalMailUrl }
      );
      resetBtn();
    } catch (err) {
      console.error(err);
      showError(
        "Network error while sending email. You can send this exact message immediately via WhatsApp or your email app below.",
        clientLinks
      );
      resetBtn();
    }
  });
}

// ─── BACK TO TOP ─────────────────────────────────────

// ─── RESUME MODAL ─────────────────────────────────────

function initResumeModal() {
  const overlay = document.getElementById("resumeModalOverlay");
  const modalBox = document.querySelector(".resume-modal-box");
  const viewBtn = document.getElementById("viewResumeBtn");
  const closeBtn = document.getElementById("resumeModalClose");

  if (!overlay || !viewBtn) return;

  function openResume() {
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";

    // Play a cinematic sound if audio system is ready
    if (typeof playTone === 'function') {
      playTone(300, "sine", 0.5, 0.05);
      setTimeout(() => playTone(600, "sine", 0.8, 0.05), 100);
    }
  }

  function closeResume() {
    overlay.classList.remove("open");
    document.body.style.overflow = "";

    if (typeof playTone === 'function') {
      playTone(200, "sine", 0.3, 0.03);
    }
  }

  viewBtn.addEventListener("click", openResume);
  closeBtn.addEventListener("click", closeResume);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeResume(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeResume(); });
}

function initBackToTop() {
  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  document.getElementById("backToTop")?.addEventListener("click", scrollTop);
  document.getElementById("footerBackToTop")?.addEventListener("click", scrollTop);
}



// ─── ABOUT 3D HOLOGRAPHIC LOGIC ───────────────────────

function initAbout3D() {
  // 3D mousemove tilt, parallax, elastic bounce, and drifting particles disabled
  // to keep the website completely steady without shaking or jitter.
}

// Attach all to DOMContentLoaded
document.addEventListener("DOMContentLoaded", () => {
  initVoiceWelcome();
  new ParticleSystem(document.getElementById("particleCanvas"));
  initCursor();
  initNavbar();

  const typedEl = document.getElementById("typedText");
  if (typedEl) new TypeWriter(typedEl, TYPED_STRINGS);

  spLightbox.init();
  renderCertificates();
  initGalleryShowcase();
  initScrollReveal();
  initContactForm();
  initResumeModal();
  initBackToTop();

  // Initialize new 3D About Me
  initAbout3D();

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener("click", e => {
      const target = document.querySelector(a.getAttribute("href"));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
});

// ─── EDUCATION 3D MODAL LOGIC ─────────────────────────

const EDU_DATA = {
  btech: {
    title: "Bachelor of Technology (B.Tech)",
    subtitle: "Computer Science & Engineering",
    school: "Gandhi Institute for Education and Technology (GIET), Khurda",
    date: "Aug 2024 – Aug 2028",
    grade: "Grade: A+ | Under BPUT, Rourkela",
    desc: "Currently pursuing B.Tech in Computer Science and Engineering with a strong focus on web development, cloud technologies, and software innovation. Actively participating in technical communities, hackathons, and collaborative learning initiatives.",
    highlights: [
      "Active Member of Google Developer Group (GDG)",
      "Earned Arcade Novice Tier on Google Cloud Skill Boost",
      "Participated in INNOVATIVE X – National Level Hackathon",
      "Member of Hackathon Club, Coding Club, and Elite Club"
    ],
    color: "var(--neon-purple)",
    icon: "fa-graduation-cap"
  },
  hs: {
    title: "Higher Secondary Education",
    subtitle: "+2 Science",
    school: "ITAMATI Higher Secondary School",
    date: "Completed",
    grade: "Coaching: Vidwan Group of Institution",
    desc: "Built strong foundations in Physics, Chemistry, Mathematics, and foundational computer knowledge.",
    highlights: [],
    color: "var(--neon-cyan)",
    icon: "fa-book-open"
  },
  sec: {
    title: "Secondary Education",
    subtitle: "10th Grade",
    school: "SV High School, Adal",
    date: "Completed",
    grade: "Coaching: Excellence Coaching Center",
    desc: "Completed secondary school education while developing core logical and scientific perspectives.",
    highlights: [],
    color: "var(--cyber-green)",
    icon: "fa-school"
  },
  pri: {
    title: "Primary Education",
    subtitle: "Foundational Learning",
    school: "Kalinga Lotus Central Academy, Ranpur",
    date: "Completed",
    grade: "",
    desc: "These early achievements helped develop discipline, leadership, and academic curiosity.",
    highlights: [
      "Scout Cadet",
      "Awarded the Rajya Puraskar Award in scouting",
      "Participated in International Mathematics Olympiad",
      "Participated in International English Olympiad"
    ],
    color: "var(--neon-pink)",
    icon: "fa-seedling"
  }
};

function openEduModal(id) {
  const data = EDU_DATA[id];
  if (!data) return;

  const modal = document.getElementById('eduModalOverlay');
  const body = document.getElementById('eduModalBody');

  let highlightsHTML = '';
  if (data.highlights && data.highlights.length > 0) {
    const listItems = data.highlights.map(h => `<li>${h}</li>`).join('');
    highlightsHTML = `
      <div class="edu-m-highlights">
        <h4>Key Achievements & Activities</h4>
        <ul>${listItems}</ul>
      </div>
    `;
  }

  body.innerHTML = `
    <div class="edu-m-header">
      <div class="edu-m-icon" style="color: ${data.color}; border-color: ${data.color}; box-shadow: 0 0 20px ${data.color}40;">
        <i class="fas ${data.icon}"></i>
      </div>
      <div>
        <h3 class="edu-m-title">${data.title}</h3>
        <p class="edu-m-subtitle">${data.subtitle}</p>
        <span class="edu-m-date">${data.date}</span>
      </div>
    </div>
    <div class="edu-m-content">
      <p style="font-weight:bold; color:var(--text-primary); margin-bottom:8px;"><i class="fas fa-university" style="margin-right:8px; color:${data.color}"></i>${data.school}</p>
      ${data.grade ? `<p class="edu-m-grade">${data.grade}</p>` : ''}
      <p style="margin-top: 15px;">${data.desc}</p>
      ${highlightsHTML}
    </div>
  `;

  modal.classList.add('open');
  // Pause the background 3D orbit system animation when reading
  document.body.classList.add('modal-open-orbit');
}

// Attach modal close handlers
document.addEventListener('DOMContentLoaded', () => {
  const modalOverlay = document.getElementById('eduModalOverlay');
  const closeBtn = document.getElementById('eduModalClose');

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modalOverlay.classList.remove('open');
      document.body.classList.remove('modal-open-orbit');
    });
  }

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      // Close if user clicks the backdrop overlay
      if (e.target === modalOverlay) {
        modalOverlay.classList.remove('open');
        document.body.classList.remove('modal-open-orbit');
      }
    });
  }

  // Stardust, 3D name parallax, resume tilt/elastic bounce, and drifting section particles disabled
  // to keep the website steady without shaking or distracting animations.
});

// --- Reveal Hero Section & Interactive Spotlight ---
(function initHeroEnhancements() {
  const heroSection = document.getElementById("home");

  const triggerEnter = () => {
    const hero = document.getElementById("home");
    if (!hero) return;
    hero.style.opacity = "1";
    hero.style.visibility = "visible";
    requestAnimationFrame(() => hero.classList.add("hx-entered"));
  };

  window.revealHero = () => {
    triggerEnter();
  };

  const setup = () => {
    const hero = document.getElementById("home");
    if (!hero) return;

    // Reveal immediately if no active intro overlay, otherwise also reveal softly as fallback
    const intro = document.getElementById("intro-overlay");
    if (!intro || intro.style.display === "none") {
      triggerEnter();
    } else {
      setTimeout(triggerEnter, 4200);
    }

    // Lightweight mouse-following spotlight (desktop fine pointers only)
    const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return;

    let rafId = null;
    let targetX = 72;
    let targetY = 44;

    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((e.clientX - rect.left) / rect.width) * 100;
      targetY = ((e.clientY - rect.top) / rect.height) * 100;
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        hero.style.setProperty("--hx-mx", `${targetX.toFixed(1)}%`);
        hero.style.setProperty("--hx-my", `${targetY.toFixed(1)}%`);
        rafId = null;
      });
    }, { passive: true });
  };

  if (heroSection && document.readyState !== "loading") {
    setup();
  } else {
    document.addEventListener("DOMContentLoaded", setup, { once: true });
  }
})();

// --- Contact Section Floating WhatsApp Button ---
(function initWhatsAppFloat() {
  const setup = () => {
    const contactSection = document.getElementById('contact');
    const waBtn = document.getElementById('whatsappFloatBtn');
    if (!contactSection || !waBtn) return;

    if (!('IntersectionObserver' in window)) {
      waBtn.classList.add('visible');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.some((entry) => entry.isIntersecting);
        waBtn.classList.toggle('visible', inView);
      },
      { threshold: 0.12 }
    );
    observer.observe(contactSection);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }
})();

// --- Global Award-Grade Interactions (Scroll Progress, Timeline Fill, 3D Tilt, Magnetic Buttons) ---
(function initPortfolioInteractions() {
  const setup = () => {
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

    // 1. Scroll progress bar + timeline progress lines
    const progressBar = document.getElementById("scrollProgressBar");
    const timelines = Array.from(document.querySelectorAll("[data-timeline]"));
    let scrollRaf = null;

    const updateScrollVisuals = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar && docHeight > 0) {
        const pct = Math.min(Math.max(scrollTop / docHeight, 0), 1);
        progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
      }

      const vh = window.innerHeight || 800;
      timelines.forEach((tl) => {
        const bar = tl.querySelector(".sp-timeline-progress");
        if (!bar) return;
        const rect = tl.getBoundingClientRect();
        const start = vh * 0.85;
        const total = rect.height + vh * 0.25;
        const progress = Math.min(Math.max((start - rect.top) / Math.max(total, 1), 0), 1);
        bar.style.transform = `scaleY(${progress.toFixed(4)})`;
      });

      scrollRaf = null;
    };

    window.addEventListener("scroll", () => {
      if (scrollRaf !== null) return;
      scrollRaf = requestAnimationFrame(updateScrollVisuals);
    }, { passive: true });
    updateScrollVisuals();

    // Sync mobile menu aria-expanded
    const hamburger = document.getElementById("hamburger");
    const navLinks = document.getElementById("navLinks");
    if (hamburger && navLinks) {
      hamburger.addEventListener("click", () => {
        const isOpen = navLinks.classList.contains("open");
        hamburger.setAttribute("aria-expanded", String(isOpen));
      });
    }

    if (reducedMotion || !finePointer) return;

    // 2. Subtle 3D tilt on featured cards & portraits
    document.querySelectorAll("[data-tilt]").forEach((card) => {
      let rafId = null;
      let rx = 0, ry = 0;

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        rx = -py * 5;
        ry = px * 5;
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
          rafId = null;
        });
      }, { passive: true });

      card.addEventListener("pointerleave", () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        card.style.transform = "";
      });
    });

    // 3. Subtle magnetic pull on primary buttons
    document.querySelectorAll("[data-magnetic]").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const rect = btn.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.14;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.18;
        btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }, { passive: true });

      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup, { once: true });
  } else {
    setup();
  }
})();
