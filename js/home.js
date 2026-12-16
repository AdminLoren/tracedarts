window.COTA = window.COTA || {};

COTA.home = (function () {
  const SUBTITLE_START = 1.8;
  const SUBTITLE_STEP = 0.08;
  const REST_GAP = 0.5;
  // The home song should be at this many seconds when everything reveals itself.
  const MUSIC_REVEAL_POSITION = 7.8;
  let letterCount = 0;
  let settleTimer = null;

  function restDelaySeconds() {
    const subtitle = document.querySelector(".home-subtitle");
    const length = letterCount || Array.from(subtitle.textContent.trim()).length;
    return SUBTITLE_START + length * SUBTITLE_STEP + REST_GAP;
  }

  function render() {}

  function splitSubtitle() {
    if (letterCount) return letterCount;
    const subtitle = document.querySelector(".home-subtitle");
    const text = subtitle.textContent.trim();
    subtitle.setAttribute("aria-label", text);
    subtitle.textContent = "";
    Array.from(text).forEach((ch, i) => {
      const span = document.createElement("span");
      span.className = "home-letter";
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--i", i);
      span.textContent = ch;
      subtitle.appendChild(span);
    });
    letterCount = text.length;
    return letterCount;
  }

  function play(onRest) {
    const panel = document.getElementById("tab-home");
    const letters = splitSubtitle();
    const restDelay = SUBTITLE_START + letters * SUBTITLE_STEP + REST_GAP;

    panel.style.setProperty("--home-sub-start", `${SUBTITLE_START}s`);
    panel.style.setProperty("--home-sub-step", `${SUBTITLE_STEP}s`);
    panel.style.setProperty("--home-rest-delay", `${restDelay}s`);
    panel.classList.remove("home-hold", "home-play", "home-settled");
    void panel.offsetWidth;
    panel.classList.add("home-play");

    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => panel.classList.add("home-settled"), (restDelay + 1.2) * 1000);

    if (onRest) window.setTimeout(onRest, restDelay * 1000);
  }

  return { render, play, restDelaySeconds, MUSIC_REVEAL_POSITION };
})();
