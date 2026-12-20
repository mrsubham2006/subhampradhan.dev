/* =====================================================
   SUBHAM PRADHAN — FAST CINEMATIC INTRO CONTROLLER
   Zero blocking delays; respects prefers-reduced-motion
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const introOverlay = document.getElementById("intro-overlay");

  const finishIntro = () => {
    if (introOverlay && !introOverlay.classList.contains("is-done")) {
      introOverlay.classList.add("is-done");
      setTimeout(() => {
        introOverlay.style.display = "none";
      }, 700);
    }
    if (typeof window.revealHero === "function") {
      window.revealHero();
    }
  };

  if (!introOverlay) {
    finishIntro();
    return;
  }

  const reducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reducedMotion) {
    finishIntro();
    return;
  }

  // Smooth ~2.1s reveal, never stalls even if external scripts fail
  const timer = setTimeout(finishIntro, 2050);

  // Allow impatient visitors to click/tap to enter instantly
  introOverlay.addEventListener(
    "click",
    () => {
      clearTimeout(timer);
      finishIntro();
    },
    { once: true }
  );
});
