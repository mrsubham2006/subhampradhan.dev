/* =====================================================
   SUBHAM PRADHAN - ULTRA-FAST 4S INTRO LOGIC (GSAP)
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    // Register GSAP Plugins
    if (typeof gsap !== 'undefined') {
        gsap.registerPlugin(TextPlugin);
    }

    const introOverlay = document.getElementById("intro-overlay");
    const coreWrap = document.getElementById("intro-core-wrap");
    const identityWrap = document.getElementById("intro-identity");
    const portalWrap = document.getElementById("intro-portal-full");

    // --- Audio setup ---
    let audioCtx = null;
    const playTone = (freq, type, duration, vol = 0.05) => {
        try {
            if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime(vol, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + duration);
        } catch (e) { /* Audio fallback */ }
    };

    // --- Phase Switcher ---
    const activatePhase = (el) => {
        [coreWrap, identityWrap, portalWrap].forEach(p => p.classList.remove('active'));
        if (el) el.classList.add('active');
    };

    // --- MAIN 4S TIMELINE ---
    const tl = gsap.timeline({
        onComplete: () => {
            // Auto Transition after 4 seconds
            gsap.to(introOverlay, {
                opacity: 0,
                duration: 0.8,
                ease: "power2.inOut",
                onComplete: () => {
                    introOverlay.style.display = "none";
                    if (window.revealHero) window.revealHero();
                }
            });
        }
    });

    // 1. Digital Spark (0-1s)
    tl.to({}, { duration: 0.1, onStart: () => playTone(150, "sine", 0.5) });
    // Spark animation handled by CSS/Particle logic if any, otherwise just a flash
    tl.fromTo(introOverlay, { backgroundColor: "#fff" }, { backgroundColor: "#03060f", duration: 0.4, ease: "power4.out" });

    // 2. Innovation Formation (1-2s)
    tl.to({}, {
        duration: 1,
        onStart: () => {
            activatePhase(coreWrap);
            playTone(300, "triangle", 1, 0.03);
            gsap.from(".intro-welcome", { y: 20, opacity: 0, duration: 0.5 });
            gsap.from(".intro-name", { scale: 0.8, opacity: 0, duration: 0.6, delay: 0.2 });
        }
    });

    // 3. Identity Reveal (2-3s)
    tl.to({}, {
        duration: 1,
        onStart: () => {
            activatePhase(identityWrap);
            playTone(400, "sine", 0.5, 0.04);
            gsap.from(".holo-scan-box", { rotationY: 45, opacity: 0, duration: 0.5 });
            gsap.from(".intro-identity-tag", { y: 10, opacity: 0, duration: 0.4, delay: 0.3 });
        }
    });

    // 4. Portal Transition (3-4s)
    tl.to({}, {
        duration: 1,
        onStart: () => {
            activatePhase(portalWrap);
            playTone(600, "sine", 1.5, 0.08);
            gsap.from(".portal-rings", { scale: 0.5, opacity: 0, duration: 0.5 });
            // Final Zoom start
            gsap.to(".intro-content-wrap", { scale: 3, opacity: 0, duration: 1.2, delay: 0.5, ease: "power4.in" });
        }
    });

    // Start audio on first user interaction if not already started
    document.addEventListener("click", () => {
        if (!audioCtx) playTone(100, "sine", 0.1);
    }, { once: true });
});
