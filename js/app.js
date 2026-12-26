window.COTA = window.COTA || {};

COTA.app = (function () {
  let currentTab = "home";
  let ready = false;
  let introActive = true;
  let skipRequested = false;
  const HOME_MUSIC = "home_bgm.mp3";
  const HOME_MUSIC_TITLE = "Planet Wisp - Area (Sonic Colors)";

  const TABS = ["home", "lore", "relationship", "stories"];

  function savedTab() {
    try {
      const tab = sessionStorage.getItem("cota-tab");
      return TABS.includes(tab) ? tab : "home";
    } catch (e) {
      return "home";
    }
  }

  function saveTab(tabName) {
    try {
      sessionStorage.setItem("cota-tab", tabName);
    } catch (e) {}
  }

  function savedProfile() {
    try {
      return sessionStorage.getItem("cota-profile");
    } catch (e) {
      return null;
    }
  }

  // After a refresh: go straight back to the screen the visitor was on, with no home intro.
  function startOnTab(tabName) {
    if (tabName === "home") return;
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    currentTab = tabName;
    stopListeningForIntroSkip();
    showHeaderNow();

    if (tabName === "lore") {
      const profile = savedProfile();
      profile ? COTA.lore.openCharacterById(profile) : COTA.lore.enter();
    }
    if (tabName === "stories") COTA.stories.enter();
    if (tabName === "relationship") {
      COTA.relationship.enter();
      COTA.relationship.playMusic();
    }
  }

  function showInspiredScreen() {
    const screen = document.getElementById("inspired-screen");
    if (screen) screen.hidden = false;
  }

  function hideInspiredScreen() {
    const screen = document.getElementById("inspired-screen");
    if (!screen || screen.hidden) return;
    screen.classList.add("is-leaving");
    window.setTimeout(() => {
      screen.hidden = true;
    }, 700);
  }

  function showHeaderNow() {
    const header = document.getElementById("site-header");
    header.classList.add("header-pop");
    header.classList.remove("header-hold");
  }

  function onIntroSkip() {
    if (!introActive) return;
    skipRequested = true;
    if (ready) {
      showHeaderNow();
      if (startHomeIntro) startHomeIntro();
    }
  }

  function listenForIntroSkip() {
    ["pointerdown", "keydown"].forEach((type) => {
      document.addEventListener(type, onIntroSkip, true);
    });
  }

  function stopListeningForIntroSkip() {
    introActive = false;
    ["pointerdown", "keydown"].forEach((type) => {
      document.removeEventListener(type, onIntroSkip, true);
    });
  }

  // The song always plays from its very start. The opening animation waits until the song has
  // played "lead" seconds, so that everything reveals itself exactly at MUSIC_REVEAL_POSITION.
  let startHomeIntro = null;

  function homeMusicPlan() {
    const rest = COTA.home.restDelaySeconds();
    const reveal = COTA.home.MUSIC_REVEAL_POSITION;
    return { lead: Math.max(0, reveal - rest), delayMs: Math.max(0, (rest - reveal) * 1000) };
  }

  function goToTab(tabName, opts = {}) {
    if (!ready) return;
    const resetView = opts.resetView !== false;
    if (tabName === currentTab && !opts.force) return;
    const overlay = document.getElementById("transition-overlay");
    overlay.classList.add("active");

    window.setTimeout(() => {
      COTA.audio.stopVoice();
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === `tab-${tabName}`);
      });
      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabName);
      });
      currentTab = tabName;
      saveTab(tabName);
      window.scrollTo(0, 0);

      if (tabName === "home") {
        COTA.home.play();
        COTA.audio.playMusic("home_bgm.mp3", "Planet Wisp - Area (Sonic Colors)");
      }
      if (tabName === "lore") {
        resetView ? COTA.lore.enter() : COTA.lore.init();
      }
      if (tabName === "stories") {
        COTA.stories.enter();
      }
      if (tabName === "relationship") {
        resetView ? COTA.relationship.enter() : COTA.relationship.init();
        COTA.relationship.playMusic();
      }

      window.setTimeout(() => overlay.classList.remove("active"), 250);
    }, 250);
  }

  function waitFor(promise, ms) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(resolve, ms);
      Promise.resolve(promise).then(
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        () => {
          window.clearTimeout(timer);
          resolve();
        }
      );
    });
  }

  function pageLoaded() {
    return new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
        return;
      }
      window.addEventListener("load", resolve, { once: true });
    });
  }

  function videoLoaded(video) {
    return new Promise((resolve) => {
      if (!video || video.readyState >= 2) {
        resolve();
        return;
      }
      video.addEventListener("loadeddata", resolve, { once: true });
      video.addEventListener("error", resolve, { once: true });
    });
  }

  function imageLoaded(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = resolve;
      img.src = src;
    });
  }

  async function loadEverything() {
    const bar = document.getElementById("loading-bar");
    const pending = [];
    let total = 0;
    let done = 0;
    let shown = 0;

    function track(promise) {
      total += 1;
      pending.push(
        promise.then(() => {
          done += 1;
          shown = Math.max(shown, Math.round((done / total) * 100));
          if (bar) bar.style.width = `${shown}%`;
        })
      );
    }

    track(waitFor(pageLoaded(), 20000));
    track(waitFor(document.fonts ? document.fonts.ready : null, 8000));
    track(waitFor(videoLoaded(document.querySelector(".home-lore-bg")), 8000));
    track(waitFor(imageLoaded("assets/images/home_bg.png"), 8000));
    // The song buffers while we load, but loading never waits for it.
    if (savedTab() === "home") COTA.audio.prepareMusic(HOME_MUSIC, 0);

    const dataPromise = Promise.all([COTA.data.getCharacters(), COTA.data.getRelationships()]);
    track(waitFor(dataPromise, 15000));

    // Only what the home screen needs is waited for. The rest loads quietly in the background.
    await waitFor(Promise.all(pending), 25000);

    try {
      const characters = await COTA.data.getCharacters();
      characters.forEach((c) => {
        imageLoaded(`assets/images/boxart_${c.code}.png`);
        if (!c.comingSoon) {
          imageLoaded(`assets/images/render_${c.code}.png`);
          imageLoaded(`assets/images/graffiti_${c.code}.png`);
        }
      });
    } catch (err) {}
  }

  function finishLoading() {
    const screen = document.getElementById("loading-screen");
    const bar = document.getElementById("loading-bar");
    if (bar) bar.style.width = "100%";
    ready = true;
    document.getElementById("site-header").inert = false;
    document.getElementById("app-root").inert = false;
    if (screen) {
      screen.classList.add("is-done");
      window.setTimeout(() => screen.remove(), 700);
    }
    if (skipRequested) showHeaderNow();
    const startTab = savedTab();
    if (startTab !== "home") {
      window.setTimeout(() => startOnTab(startTab), 300);
      return;
    }
    if (!skipRequested) showInspiredScreen();
    window.setTimeout(() => {
      const plan = homeMusicPlan();
      let introStarted = false;
      startHomeIntro = () => {
        if (introStarted) return;
        introStarted = true;
        hideInspiredScreen();
        COTA.home.play(() => {
          stopListeningForIntroSkip();
          showHeaderNow();
        });
      };

      window.setTimeout(() => {
        COTA.audio.playMusic(HOME_MUSIC, HOME_MUSIC_TITLE, { usePrepared: true });
        if (plan.lead <= 0 || skipRequested) {
          startHomeIntro();
          return;
        }
        // Let the song play on its own, and start the opening when it reaches the right second.
        const startedAt = performance.now();
        let songStartedAt = null;
        const wait = window.setInterval(() => {
          if (introStarted) {
            window.clearInterval(wait);
            return;
          }
          const now = performance.now();
          const songTime = COTA.audio.getMusicTime();
          if (songTime !== null && songStartedAt === null) songStartedAt = now;
          const songReady = songTime !== null && songTime >= plan.lead;
          // Sound blocked, or the song never started: do not leave people waiting.
          const songBlocked = songStartedAt === null && (now - startedAt) / 1000 >= plan.lead + 1;
          // The song started but is stuttering: do not wait forever.
          const songStalled = songStartedAt !== null && (now - songStartedAt) / 1000 >= plan.lead + 1.5;
          if (songReady || songBlocked || songStalled) {
            window.clearInterval(wait);
            startHomeIntro();
          }
        }, 16);
      }, plan.delayMs);
    }, 100);

    // Safety net: if the Home intro somehow never started, start it.
    window.setTimeout(() => {
      const panel = document.getElementById("tab-home");
      hideInspiredScreen();
      if (currentTab === "home" && !panel.classList.contains("home-play")) {
        COTA.home.play(() => {
          stopListeningForIntroSkip();
          showHeaderNow();
        });
        COTA.audio.playMusic(HOME_MUSIC, HOME_MUSIC_TITLE);
      }
    }, (homeMusicPlan().lead + 4) * 1000);
  }

  function init() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        COTA.audio.playSfx("ui_click.mp3");
        goToTab(btn.dataset.tab);
      });
    });
    document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        COTA.audio.playSfx("ui_click.mp3");
        goToTab(btn.dataset.gotoTab);
      });
    });

    COTA.audio.init();
    COTA.home.render();
    listenForIntroSkip();

    loadEverything().then(finishLoading, finishLoading);
  }

  function prepareLoading() {
    const header = document.getElementById("site-header");
    header.inert = true;
    header.classList.add("header-hold");
    document.getElementById("app-root").inert = true;
    document.getElementById("tab-home").classList.add("home-hold");
  }

  prepareLoading();

  return { init, goToTab };
})();

document.addEventListener("DOMContentLoaded", COTA.app.init);
