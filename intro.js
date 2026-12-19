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

    // 1. Calm dark background start
    tl.to({}, { duration: 0.1, onStart: () => playTone(150, "sine", 0.5) });

    // 2. Innovation Formation (fade only)
    tl.to({}, {
        duration: 1,
        onStart: () => {
            activatePhase(coreWrap);
            playTone(300, "triangle", 1, 0.03);
        }
    });

    // 3. Identity Reveal (fade only)
    tl.to({}, {
        duration: 1,
        onStart: () => {
            activatePhase(identityWrap);
            playTone(400, "sine", 0.5, 0.04);
        }
    });

    // 4. Portal Transition (calm fade out)
    tl.to({}, {
        duration: 0.8,
        onStart: () => {
            activatePhase(portalWrap);
            playTone(600, "sine", 1.0, 0.05);
            gsap.to(".intro-content-wrap", { opacity: 0, duration: 0.6, delay: 0.2, ease: "power2.out" });
        }
    });

    // Start audio on first user interaction if not already started
    document.addEventListener("click", () => {
        if (!audioCtx) playTone(100, "sine", 0.1);
    }, { once: true });
});
