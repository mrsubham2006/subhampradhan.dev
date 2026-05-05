/* =====================================================
   SUBHAM PRADHAN PORTFOLIO — app.js
   ===================================================== */

// ─── DATA ────────────────────────────────────────────



const CERTIFICATES = [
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


// ─── TYPED TEXT ───────────────────────────────────────

const TYPED_STRINGS = [
  "MERN Stack Developer",
  "Tech Innovator",
  "React.js Specialist",
  "Google Cloud Lead",
  "B.Tech CSE Student",
  "National Hackathon Finalist"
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
    this.resize();
    if (window.innerWidth > 1024) {
      this.createParticles();
      this.animate();
    }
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
        color: Math.random() > 0.5 ? "0,245,255" : Math.random() > 0.5 ? "139,92,246" : "34,197,94"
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
          ctx.strokeStyle = `rgba(0,180,255,${0.08 * (1 - dist / 120)})`;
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
  let mx = 0, my = 0, rx = 0, ry = 0;

  document.addEventListener("mousemove", e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + "px";
    dot.style.top = my + "px";
  });

  function animateRing() {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    ring.style.left = rx + "px";
    ring.style.top = ry + "px";
    requestAnimationFrame(animateRing);
  }
  animateRing();

  document.querySelectorAll("a, button, [class*='card'], input, textarea").forEach(el => {
    el.addEventListener("mouseenter", () => ring.classList.add("hovered"));
    el.addEventListener("mouseleave", () => ring.classList.remove("hovered"));
  });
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
  document.querySelectorAll(".stat-num").forEach(el => {
    const target = +el.dataset.target;
    let count = 0;
    const step = target / 40;
    const interval = setInterval(() => {
      count = Math.min(count + step, target);
      el.textContent = Math.floor(count) + (target >= 10 ? "+" : "");
      if (count >= target) clearInterval(interval);
    }, 40);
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

  // Advanced Parallax for Hero Image
  const heroImg = document.querySelector('.hero-image-wrap');
  if (heroImg) {
    document.addEventListener('mousemove', (e) => {
      const x = (window.innerWidth / 2 - e.pageX) / 25;
      const y = (window.innerHeight / 2 - e.pageY) / 25;
      heroImg.style.transform = `translateY(-20px) perspective(1000px) rotateY(${x}deg) rotateX(${y}deg)`;
    });
  }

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
  }, { threshold: 0.5 });
  const statsEl = document.querySelector(".hero-stats");
  if (statsEl) counterObserver.observe(statsEl);
}



// ─── RENDER CERTIFICATES ─────────────────────────────

function renderCertificates() {
  const grid = document.getElementById("certGrid");
  const modal = document.getElementById("certModal");
  const modalImg = document.getElementById("modalCertImg");
  const modalTitle = document.getElementById("modalCertTitle");
  const modalOrg = document.getElementById("modalCertOrg");
  const modalDate = document.getElementById("modalCertDate");
  const modalClose = document.getElementById("modalClose");
  if (!grid) return;

  grid.innerHTML = CERTIFICATES.map((c, i) => `
    <div class="cert-card reveal-up" style="--delay:${0.08 * (i % 4)}s" data-index="${i}">
      <div class="cert-preview">
        <img src="${c.img}" alt="${c.title}" class="cert-real-img" loading="lazy" />
        <div class="cert-preview-overlay"><i class="fas fa-expand-alt"></i> View</div>
      </div>
      <div class="cert-info">
        <div class="cert-title">${c.title}</div>
        <div class="cert-org"><i class="fas fa-building"></i> ${c.org}</div>
        <div class="cert-desc-line">${c.desc}</div>
        <div class="cert-date"><i class="fas fa-calendar-alt"></i> ${c.date}</div>
      </div>
    </div>
  `).join("");

  // Modal open
  grid.querySelectorAll(".cert-card").forEach(card => {
    card.addEventListener("click", () => {
      const idx = +card.dataset.index;
      const cert = CERTIFICATES[idx];
      modalImg.style.display = "block";
      modalImg.src = cert.img;
      modalImg.alt = cert.title;
      modalTitle.textContent = cert.title;
      modalOrg.textContent = cert.org;
      modalDate.textContent = cert.date;
      modal.classList.add("open");
      document.body.style.overflow = "hidden";
    });
  });

  // Journey Gallery Modal open
  document.querySelectorAll(".journey-item").forEach(item => {
    item.addEventListener("click", () => {
      const img = item.querySelector("img");
      if (img) {
        modalImg.style.display = "block";
        modalImg.src = img.src;
        modalImg.alt = "My Journey";
        modalTitle.textContent = "Life Beyond Code";
        modalOrg.textContent = "Gallery Moment";
        modalDate.textContent = "";
        modal.classList.add("open");
        document.body.style.overflow = "hidden";
      }
    });
  });

  function closeModal() {
    modal.classList.remove("open");
    document.body.style.overflow = "";
  }
  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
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
  const btn = document.getElementById("submitBtn");

  if (!form) return;
  form.addEventListener("submit", e => {
    e.preventDefault();
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
    btn.disabled = true;

    const formData = new FormData(form);

    fetch(form.action, {
      method: "POST",
      body: formData,
      headers: {
        'Accept': 'application/json'
      }
    }).then(response => {
      if (response.ok) {
        btn.innerHTML = '<span>Send Message</span><i class="fas fa-paper-plane"></i>';
        btn.disabled = false;
        success.classList.add("show");
        form.reset();

        // Voice Thank You Message
        if ('speechSynthesis' in window) {
          const nameInput = formData.get('name') || "there";
          const msg = new SpeechSynthesisUtterance(`Thank you for reaching out, ${nameInput}. Your message has been successfully sent! I will get back to you as soon as possible.`);
          msg.rate = 1;
          msg.pitch = 1;

          const voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) {
            const enVoice = voices.find(v => v.lang.includes('en') && v.name.includes('Female')) || voices.find(v => v.lang.includes('en')) || voices[0];
            msg.voice = enVoice;
          }
          window.speechSynthesis.speak(msg);
        }

        setTimeout(() => success.classList.remove("show"), 5000);
      } else {
        throw new Error("Form response was not ok");
      }
    }).catch(error => {
      console.error(error);
      btn.innerHTML = '<span>Error sending</span><i class="fas fa-exclamation-triangle"></i>';
      setTimeout(() => {
        btn.innerHTML = '<span>Send Message</span><i class="fas fa-paper-plane"></i>';
        btn.disabled = false;
      }, 4000);
    });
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
  document.getElementById("backToTop")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}



// ─── ABOUT 3D HOLOGRAPHIC LOGIC ───────────────────────

function initAbout3D() {
  const aboutSection = document.querySelector('.about-3d');
  const tiltContainer = document.querySelector('.hologram-tilt-container');
  const particlesContainer = document.getElementById('particles-about');

  if (!aboutSection || !tiltContainer) return;

  // 1. Mouse Tilt Interaction
  aboutSection.addEventListener('mousemove', (e) => {
    const { clientX, clientY } = e;
    const rect = aboutSection.getBoundingClientRect();

    // Calculate mouse position relative to section center
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const moveX = (clientX - centerX) / (rect.width / 2);
    const moveY = (clientY - centerY) / (rect.height / 2);

    // Dynamic 3D rotation based on mouse orientation
    if (window.innerWidth > 1024) {
      gsap.to(tiltContainer, {
        rotationY: moveX * 20, // Max 20deg tilt
        rotationX: -moveY * 20,
        duration: 0.8,
        ease: "power2.out"
      });

      // Parallax for floating panels
      document.querySelectorAll('.floating-panel').forEach((panel, i) => {
        const depth = (i + 1) * 10;
        gsap.to(panel, {
          x: moveX * depth,
          y: moveY * depth,
          duration: 1,
          ease: "power1.out"
        });
      });
    }
  });

  // 3. Achievement Cards Tilt
  if (window.innerWidth > 1024) {
    document.querySelectorAll('.achieve-h-card').forEach(card => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = -(y - centerY) / 8;
        const rotateY = (x - centerX) / 8;

        gsap.to(card, {
          rotationX: rotateX,
          rotationY: rotateY,
          scale: 1.05,
          duration: 0.5,
          ease: "power2.out",
          overwrite: true
        });
      });

      card.addEventListener('mouseleave', () => {
        gsap.to(card, {
          rotationX: 0,
          rotationY: 0,
          scale: 1,
          duration: 0.8,
          ease: "power2.out"
        });
      });
    });
  }

  // 4. Holo List Items & Hero List Tilt
  if (window.innerWidth > 1024) {
    document.querySelectorAll('.holo-list-item, .hero-roles-list li, .achieve-row').forEach(item => {
      item.addEventListener('mousemove', (e) => {
        const rect = item.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        // Subtle tilt for list items
        const rotateX = -(y - centerY) / 10;
        const rotateY = (x - centerX) / 40;

        gsap.to(item, {
          rotationX: rotateX,
          rotationY: rotateY,
          scale: 1.02,
          duration: 0.4,
          ease: "power2.out",
          overwrite: true
        });
      });

      item.addEventListener('mouseleave', () => {
        gsap.to(item, {
          rotationX: 0,
          rotationY: 0,
          scale: 1,
          duration: 0.6,
          ease: "power2.out"
        });
      });
    });
  }

  // Reset on mouse leave
  aboutSection.addEventListener('mouseleave', () => {
    gsap.to(tiltContainer, { rotationY: 0, rotationX: 0, duration: 1.5, ease: "elastic.out(1, 0.5)" });
    document.querySelectorAll('.floating-panel').forEach(panel => {
      gsap.to(panel, { x: 0, y: 0, duration: 1.5, ease: "elastic.out(1, 0.5)" });
    });
  });

  // 2. Technical Particle Generation
  if (particlesContainer) {
    const count = 40;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'tech-dot';
      const size = Math.random() * 3 + 1;
      const x = Math.random() * 100;
      const y = Math.random() * 100;
      const dur = 10 + Math.random() * 20;

      Object.assign(p.style, {
        position: 'absolute',
        width: `${size}px`,
        height: `${size}px`,
        left: `${x}%`,
        top: `${y}%`,
        background: i % 2 === 0 ? 'var(--neon-cyan)' : 'var(--neon-purple)',
        borderRadius: '50%',
        opacity: Math.random() * 0.4 + 0.1,
        boxShadow: `0 0 10px ${i % 2 === 0 ? 'var(--neon-cyan)' : 'var(--neon-purple)'}`
      });

      particlesContainer.appendChild(p);

      // Simple CSS-less animation for better control
      gsap.to(p, {
        y: "-=100",
        x: `+=${(Math.random() - 0.5) * 50}`,
        opacity: 0,
        duration: dur,
        repeat: -1,
        ease: "none",
        delay: Math.random() * -20
      });
    }
  }
}

// Attach all to DOMContentLoaded
document.addEventListener("DOMContentLoaded", () => {
  initVoiceWelcome();
  new ParticleSystem(document.getElementById("particleCanvas"));
  initCursor();
  initNavbar();

  const typedEl = document.getElementById("typedText");
  if (typedEl) new TypeWriter(typedEl, TYPED_STRINGS);

  renderCertificates();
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

  // --- Cinematic Enhancements (Stardust) ---
  const stardustContainer = document.getElementById("stardust");
  if (stardustContainer) {
    const particleCount = 50;
    for (let i = 0; i < particleCount; i++) {
      const dot = document.createElement("div");
      dot.className = "stardust-particle";
      const size = Math.random() * 3 + 1;
      const posX = Math.random() * 100;
      const posY = Math.random() * 100;
      const delay = Math.random() * 10;
      const duration = 15 + Math.random() * 20;

      gsap.set(dot, {
        width: size,
        height: size,
        left: `${posX}%`,
        top: `${posY}%`,
        opacity: 0
      });
      stardustContainer.appendChild(dot);

      gsap.to(dot, {
        y: -150 - Math.random() * 100,
        opacity: Math.random() * 0.6 + 0.2,
        duration: duration,
        repeat: -1,
        delay: delay,
        ease: "none",
        onRepeat: () => {
          gsap.set(dot, { y: 150 + Math.random() * 50, x: (Math.random() - 0.5) * 100 });
        }
      });
    }
  }

  // --- 3D Name Parallax ---
  const megaName = document.querySelector(".hero-massive-name");
  if (megaName) {
    window.addEventListener("mousemove", (e) => {
      const { clientX, clientY } = e;
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      const moveX = (clientX - centerX) / centerX;
      const moveY = (clientY - centerY) / centerY;

      gsap.to(megaName, {
        rotationY: moveX * 15,
        rotationX: -moveY * 15,
        x: moveX * 15,
        y: moveY * 15,
        duration: 0.6,
        ease: "power2.out"
      });
    });
  }

  // --- Resume Hologram 3D Tilt ---
  const resumeCard = document.getElementById('resumeHoloCard');
  if (resumeCard) {
    resumeCard.addEventListener('mousemove', (e) => {
      const rect = resumeCard.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = -(y - centerY) / 20;
      const rotateY = (x - centerX) / 20;

      gsap.to(resumeCard, {
        rotationX: rotateX,
        rotationY: rotateY,
        scale: 1.02,
        duration: 0.5,
        ease: "power2.out",
        overwrite: true
      });
    });

    resumeCard.addEventListener('mouseleave', () => {
      gsap.to(resumeCard, {
        rotationX: 0,
        rotationY: 0,
        scale: 1,
        duration: 1,
        ease: "elastic.out(1, 0.5)"
      });
    });
  }

  // --- Global Section Particles (Holographic Theme) ---
  const particleSections = ['particles-home', 'particles-resume', 'particles-skills', 'particles-achievements', 'particles-certificates', 'particles-contact'];

  particleSections.forEach(sectionId => {
    const container = document.getElementById(sectionId);
    if (container) {
      const pCount = 35;
      for (let i = 0; i < pCount; i++) {
        const p = document.createElement('div');
        p.className = 'tech-dot';
        const size = Math.random() * 3 + 1;

        Object.assign(p.style, {
          position: 'absolute',
          width: `${size}px`,
          height: `${size}px`,
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          background: i % 2 === 0 ? 'var(--neon-cyan)' : 'var(--electric)',
          borderRadius: '50%',
          opacity: Math.random() * 0.5,
          pointerEvents: 'none'
        });

        container.appendChild(p);

        gsap.to(p, {
          y: "-=80",
          x: `+=${(Math.random() - 0.5) * 40}`,
          opacity: 0,
          duration: 10 + Math.random() * 15,
          repeat: -1,
          ease: "none",
          delay: Math.random() * -15
        });
      }
    }
  });

});

// --- Reveal Hero Section (called from intro.js) ---
window.revealHero = () => {
  const tl = gsap.timeline();
  // Force immediate visibility to prevent any "blank" state
  gsap.set(".hero", { opacity: 1, visibility: "visible" });
  gsap.set(".hero-left, .hero-right", { opacity: 1, visibility: "visible" });

  tl.from(".hero-massive-name", { y: 30, opacity: 0, duration: 0.8, ease: "power4.out" })
    .from(".hero-welcome-msg", { y: 20, opacity: 0, duration: 0.6 }, "-=0.4")
    .from(".hero-left", { scale: 0.95, opacity: 0, duration: 0.8, ease: "power2.out" }, "-=0.4")
    .from(".hero-right > *", { y: 20, opacity: 0, duration: 0.5, stagger: 0.1 }, "-=0.6");
};
