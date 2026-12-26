window.COTA = window.COTA || {};

COTA.lore = (function () {
  let allCharacters = [];
  let comingSoonCharacters = [];
  let selectedCode = null;
  let openCharacterId = null;
  let initialized = false;
  let equippedAlt = {};
  let outfitIndex = 0;
  let introTimer = null;

  const BG_BY_GEN = {
    2: "assets/images/nijigasaki_bg.png",
    1: "assets/images/irregular_hunter_base_bg.png",
    0: "assets/images/seniors_bg.png",
  };

  function luminance(r, g, b) {
    const parts = [r, g, b].map((v) => {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  }

  function readableStop(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return [255, 255, 255];
    let r = parseInt(hex.slice(1, 3), 16);
    let g = parseInt(hex.slice(3, 5), 16);
    let b = parseInt(hex.slice(5, 7), 16);
    let tries = 0;
    while (luminance(r, g, b) < 0.18 && tries < 40) {
      r = r + (255 - r) * 0.08;
      g = g + (255 - g) * 0.08;
      b = b + (255 - b) * 0.08;
      tries++;
    }
    return [Math.round(r), Math.round(g), Math.round(b)];
  }

  function nameStyle(c) {
    if (!c.nameGradient) return "";
    const stops = c.nameGradient.map(readableStop);
    const css = stops.map((s) => `rgb(${s[0]}, ${s[1]}, ${s[2]})`);
    const mid = stops[Math.floor(stops.length / 2)];
    const grad = `linear-gradient(180deg, ${css.join(", ")})`;
    return ` style="--name-grad:${grad};--name-glow:rgba(${mid[0]}, ${mid[1]}, ${mid[2]}, 0.55)"`;
  }

  function cardTemplate(c) {
    const defaultBoxart = `boxart_${c.code}.png`;
    const boxart = c.altArt && equippedAlt[c.id] ? c.altArt.boxart : defaultBoxart;
    return `
      <button class="select-card" data-id="${c.id}" style="--char-color:${c.color}">
        <span class="select-card-clip">
          <img src="assets/images/${boxart}" alt="${c.name}" class="select-card-img" onerror="this.onerror=null;this.src='assets/images/${defaultBoxart}'" />
          <span class="select-card-nameplate"><span class="select-card-name"${nameStyle(c)}>${c.name}</span></span>
        </span>
      </button>
    `;
  }

  function comingSoonCardTemplate(c) {
    return `
      <div class="select-card coming-soon-card" style="--char-color:${c.color}">
        <span class="select-card-clip">
          <img src="assets/images/boxart_${c.code}.png" alt="${c.name}" class="select-card-img" />
          <span class="coming-soon-ribbon">Coming Soon</span>
          <span class="select-card-nameplate">${c.name}</span>
        </span>
      </div>
    `;
  }

  function renderComingSoonGrids() {
    const gen2Wrap = document.getElementById("lore-select-comingsoon-2nd");
    const gen1Wrap = document.getElementById("lore-select-comingsoon-1st");
    const seniorsWrap = document.getElementById("lore-select-comingsoon-seniors");
    if (!gen2Wrap || !seniorsWrap) return;
    gen2Wrap.innerHTML = comingSoonCharacters
      .filter((c) => c.comingSoonGroup === "2nd Gen")
      .map(comingSoonCardTemplate)
      .join("");
    if (gen1Wrap) {
      gen1Wrap.innerHTML = comingSoonCharacters
        .filter((c) => c.comingSoonGroup === "1st Gen")
        .map(comingSoonCardTemplate)
        .join("");
    }
    seniorsWrap.innerHTML = comingSoonCharacters
      .filter((c) => c.comingSoonGroup === "Seniors")
      .map(comingSoonCardTemplate)
      .join("");

    const authorGodsWrap = document.getElementById("lore-select-authorgods");
    if (authorGodsWrap) {
      authorGodsWrap.innerHTML = comingSoonCharacters
        .filter((c) => c.comingSoonGroup === "Author Gods")
        .map(comingSoonCardTemplate)
        .join("");
    }
  }

  function renderGrids() {
    const gen2Wrap = document.getElementById("lore-select-gen2");
    const gen1Wrap = document.getElementById("lore-select-gen1");
    const seniorsWrap = document.getElementById("lore-select-seniors");
    gen2Wrap.innerHTML = allCharacters.filter((c) => c.gen === 2).map(cardTemplate).join("");
    gen1Wrap.innerHTML = allCharacters.filter((c) => c.gen === 1).map(cardTemplate).join("");
    seniorsWrap.innerHTML = allCharacters.filter((c) => c.gen === 0).map(cardTemplate).join("");

    [gen2Wrap, gen1Wrap, seniorsWrap].forEach((wrap) => {
      wrap.querySelectorAll(".select-card").forEach((cardEl) => {
        cardEl.addEventListener("click", () => onCardClick(cardEl.dataset.id));
        cardEl.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "mouse") onCardHover(cardEl.dataset.id);
        });
      });
    });
    highlightSelectedCard();
  }

  function highlightSelectedCard() {
    document.querySelectorAll(".select-card:not(.coming-soon-card)").forEach((el) => {
      el.classList.toggle("is-highlighted", el.dataset.id === selectedCode);
    });
  }

  function onCardHover(id) {
    if (id === selectedCode) return;
    selectedCode = id;
    highlightSelectedCard();
    COTA.audio.playSfx("char_switch.mp3");
  }

  function onCardClick(id) {
    const character = COTA.data.findCharacter(allCharacters, id);
    if (id === selectedCode) {
      confirmSelection(character);
      return;
    }
    selectedCode = id;
    highlightSelectedCard();
    COTA.audio.playSfx("char_switch.mp3");
  }

  function confirmSelection(character) {
    COTA.audio.playSfx("char_confirm.mp3");
    COTA.audio.playSfx(`char_announce_${character.code}.mp3`);
    openCharacterId = character.id;
    COTA.audio.playMusic(character.bgm.file, character.bgm.title);
    showIndexScreen(character);
  }

  function playSelectIntro() {
    const selectScreen = document.getElementById("lore-select-screen");
    selectScreen.querySelectorAll(".select-grid").forEach((grid) => {
      Array.from(grid.children).forEach((card, i) => {
        card.style.setProperty("--wave", i % 3);
      });
    });
    selectScreen.classList.remove("select-anim");
    void selectScreen.offsetWidth;
    selectScreen.classList.add("select-anim");
    window.clearTimeout(introTimer);
    introTimer = window.setTimeout(() => selectScreen.classList.remove("select-anim"), 3000);
  }

  function rememberProfile(id) {
    try {
      if (id) sessionStorage.setItem("cota-profile", id);
      else sessionStorage.removeItem("cota-profile");
    } catch (e) {}
  }

  // ---- Voice lines (three slots per character; empty slots are disabled) ----
  let voiceUi = 0;

  // File names follow one rule: voice_fum.mp3, voice_fum2.mp3, voice_fum3.mp3 (in assets/audio).
  function voiceFileName(character, index) {
    return `voice_${character.code}${index === 0 ? "" : index + 1}.mp3`;
  }

  const voiceFileCache = new Map();

  function voiceFileExists(fileName) {
    if (!voiceFileCache.has(fileName)) {
      voiceFileCache.set(
        fileName,
        fetch(`assets/audio/${fileName}`, { method: "HEAD" })
          .then((res) => res.ok && /audio|octet-stream/.test(res.headers.get("content-type") || ""))
          .catch(() => false)
      );
    }
    return voiceFileCache.get(fileName);
  }

  function voiceLinesOf(character) {
    const lines = Array.isArray(character.voicelines) ? character.voicelines : [];
    return [0, 1, 2].map((i) => ({
      quote: (lines[i] && lines[i].quote) || "",
      file: voiceFileName(character, i),
    }));
  }

  // A number is only clickable when its audio file exists.
  async function setupVoiceLines(character) {
    const mine = ++voiceUi;
    COTA.audio.stopVoice();
    const buttons = document.querySelectorAll(".index-voice-btn");
    buttons.forEach((btn) => {
      btn.classList.remove("is-playing");
      btn.disabled = true;
    });
    const quoteEl = document.getElementById("lore-index-quote");
    quoteEl.hidden = true;
    quoteEl.textContent = "";
    document.getElementById("lore-index-voice-bar").classList.remove("is-visible");
    document.getElementById("lore-index-voice-fill").style.width = "0%";
    const row = document.getElementById("lore-index-voice");
    row.hidden = true;

    const exists = await Promise.all(voiceLinesOf(character).map((l) => voiceFileExists(l.file)));
    if (mine !== voiceUi) return;
    buttons.forEach((btn, i) => {
      btn.disabled = !exists[i];
    });
    row.hidden = !exists.some(Boolean);
  }

  function playVoiceLine(index) {
    const character = allCharacters.find((c) => c.id === openCharacterId);
    if (!character) return;
    const line = voiceLinesOf(character)[index];
    if (!line.file) return;

    const mine = ++voiceUi;
    const buttons = document.querySelectorAll(".index-voice-btn");
    const bar = document.getElementById("lore-index-voice-bar");
    const fill = document.getElementById("lore-index-voice-fill");
    const quoteEl = document.getElementById("lore-index-quote");

    buttons.forEach((btn, i) => btn.classList.toggle("is-playing", i === index));
    quoteEl.textContent = `\u201C${line.quote}\u201D`;
    quoteEl.hidden = !line.quote;
    quoteEl.classList.remove("quote-in");
    void quoteEl.offsetWidth;
    quoteEl.classList.add("quote-in");
    fill.style.width = "0%";
    bar.classList.add("is-visible");

    function tick() {
      if (mine !== voiceUi) return;
      const progress = COTA.audio.getVoiceProgress();
      if (progress !== null) fill.style.width = `${(progress * 100).toFixed(1)}%`;
      window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);

    COTA.audio.playVoice(line.file, () => {
      if (mine !== voiceUi) return;
      voiceUi++;
      buttons[index].classList.remove("is-playing");
      fill.style.width = "100%";
      window.setTimeout(() => {
        if (!buttons[index].classList.contains("is-playing")) bar.classList.remove("is-visible");
      }, 400);
    });
  }

  function showSelectScreen() {
    rememberProfile(null);
    window.scrollTo(0, 0);
    document.getElementById("lore-index-screen").classList.remove("active");
    const selectScreen = document.getElementById("lore-select-screen");
    selectScreen.classList.add("active", "slide-in-bottom");
    selectedCode = openCharacterId || selectedCode;
    renderGrids();
    playSelectIntro();
    window.setTimeout(() => selectScreen.classList.remove("slide-in-bottom"), 500);
  }

  function showIndexScreen(character) {
    window.scrollTo(0, 0);
    const selectScreen = document.getElementById("lore-select-screen");
    const indexScreen = document.getElementById("lore-index-screen");
    selectScreen.classList.remove("active");
    indexScreen.classList.add("active", "fade-in");
    window.setTimeout(() => indexScreen.classList.remove("fade-in"), 400);
    renderIndexContent(character);
  }

  function setImageWithFallback(img, src, fallback) {
    img.onerror = () => {
      img.onerror = null;
      img.src = fallback;
    };
    img.src = src;
  }

  function getOutfits(character) {
    const list = [
      {
        name: character.altArt ? "Default" : character.name,
        boxart: `boxart_${character.code}.png`,
        render: `render_${character.code}.png`,
      },
    ];
    if (character.altArt) {
      list.push({
        name: character.altArt.name,
        boxart: character.altArt.boxart,
        render: character.altArt.render,
      });
    }
    return list;
  }

  function currentCharacter() {
    return allCharacters.find((c) => c.id === openCharacterId);
  }

  function closeOutfitModal() {
    document.getElementById("outfit-modal").hidden = true;
    document.getElementById("lore-index-outfit-btn").classList.remove("is-open");
  }

  function renderOutfitModal() {
    const character = currentCharacter();
    if (!character) return;
    const outfits = getOutfits(character);
    const defaults = outfits[0];
    const strip = document.getElementById("outfit-strip");
    strip.innerHTML = "";
    outfits.forEach((outfit, i) => {
      const panel = document.createElement("button");
      panel.type = "button";
      panel.className = "outfit-panel" + (i === outfitIndex ? " is-active" : "");
      const img = document.createElement("img");
      img.alt = outfit.name;
      setImageWithFallback(img, `assets/images/${outfit.boxart}`, `assets/images/${defaults.boxart}`);
      const label = document.createElement("span");
      label.className = "outfit-panel-name";
      label.textContent = outfit.name;
      panel.appendChild(img);
      panel.appendChild(label);
      panel.addEventListener("click", () => {
        if (i === outfitIndex) return;
        outfitIndex = i;
        COTA.audio.playSfx("alt_switch.mp3");
        renderOutfitModal();
      });
      strip.appendChild(panel);
    });
    document.getElementById("outfit-tag-name").textContent = outfits[outfitIndex].name;
    document.getElementById("outfit-owner-name").textContent = character.name;
    const equippedIndex = equippedAlt[character.id] ? 1 : 0;
    const equipBtn = document.getElementById("outfit-equip-btn");
    equipBtn.disabled = outfitIndex === equippedIndex;
    document.getElementById("outfit-equip-label").textContent =
      outfitIndex === equippedIndex ? "Equipped" : "Equip";
  }

  function openOutfitModal() {
    const character = currentCharacter();
    if (!character || !character.altArt) return;
    outfitIndex = equippedAlt[character.id] ? 1 : 0;
    document.getElementById("lore-index-outfit-btn").classList.add("is-open");
    document.getElementById("outfit-modal").hidden = false;
    renderOutfitModal();
  }

  function stepOutfit(delta) {
    const character = currentCharacter();
    if (!character) return;
    const total = getOutfits(character).length;
    outfitIndex = (outfitIndex + delta + total) % total;
    COTA.audio.playSfx("alt_switch.mp3");
    renderOutfitModal();
  }

  function equipOutfit() {
    const character = currentCharacter();
    if (!character) return;
    equippedAlt[character.id] = outfitIndex === 1;
    COTA.audio.playSfx("alt_confirm.mp3");
    closeOutfitModal();
    renderIndexContent(character);
  }

  function renderIndexContent(character) {
    rememberProfile(character.id);
    closeOutfitModal();
    const outfits = getOutfits(character);
    const activeOutfit = equippedAlt[character.id] ? outfits[1] : outfits[0];
    const renderImg = document.getElementById("lore-index-render");
    setImageWithFallback(renderImg, `assets/images/${activeOutfit.render}`, `assets/images/${outfits[0].render}`);
    renderImg.alt = activeOutfit.name;
    document.getElementById("lore-index-outfit-btn").hidden = !character.altArt;
    const indexBadge = document.getElementById("lore-index-franchise-badge");
    if (character.franchiseLogo) {
      indexBadge.src = `assets/images/${character.franchiseLogo}`;
      indexBadge.style.display = "";
    } else {
      indexBadge.style.display = "none";
    }
    const graffitiImg = document.getElementById("lore-index-graffiti-name");
    graffitiImg.src = `assets/images/graffiti_${character.code}.png`;
    graffitiImg.alt = character.name;
    graffitiImg.dataset.code = character.code;
    document.getElementById("lore-index-fullname").textContent =
      character.nickname && character.nickname !== "NOT REGISTERED YET"
        ? character.nickname
        : character.name;
    setupVoiceLines(character);
    document.getElementById("lore-index-bio").textContent = character.bio;
    document.getElementById("lore-index-birthdate-label").textContent = character.birthdateLabel || "Birthdate";
    document.getElementById("lore-index-birthdate").textContent = character.birthdate;
    document.getElementById("lore-index-occupation").textContent = character.occupation;
    document.getElementById("lore-index-cherishes").textContent = character.cherishes.join(", ");
    document.getElementById("lore-index-dislikes").textContent = character.dislikes.join(", ");

    const abilitiesList = document.getElementById("lore-index-abilities");
    abilitiesList.innerHTML = character.abilities
      .map((a) => `<li><strong>${a.name}</strong> — ${a.desc}</li>`)
      .join("");

    const bg = document.getElementById("lore-index-bg");
    const bgFile = character.bg ? `assets/images/${character.bg}` : BG_BY_GEN[character.gen];
    bg.style.backgroundImage = `url('${bgFile}')`;
    const overlay = document.getElementById("lore-index-color-overlay");
    overlay.style.setProperty("--overlay-color", character.color);
  }

  function step(delta) {
    COTA.audio.playSfx("switch.mp3");
    const idx = allCharacters.findIndex((c) => c.id === openCharacterId);
    const nextIdx = (idx + delta + allCharacters.length) % allCharacters.length;
    const nextChar = allCharacters[nextIdx];

    const content = document.getElementById("lore-index-content");
    content.classList.add("index-swap-out");
    window.setTimeout(() => {
      openCharacterId = nextChar.id;
      selectedCode = nextChar.id;
      window.scrollTo(0, 0);
      COTA.audio.playMusic(nextChar.bgm.file, nextChar.bgm.title);
      renderIndexContent(nextChar);
      content.classList.remove("index-swap-out");
    }, 180);
  }

  async function init() {
    if (initialized) return;
    initialized = true;
    const fetched = await COTA.data.getCharacters();
    allCharacters = fetched.filter((c) => !c.comingSoon);
    comingSoonCharacters = fetched.filter((c) => c.comingSoon);
    const defaultChar = allCharacters.find((c) => c.isDefault) || allCharacters[0];
    selectedCode = defaultChar.id;
    renderGrids();
    renderComingSoonGrids();

    await COTA.outfitSets.load();
    COTA.outfitSets.createSelect("select", document.getElementById("lore-select-set"), applySelectSet);

    document.querySelectorAll(".index-voice-btn").forEach((btn) => {
      btn.addEventListener("click", () => playVoiceLine(Number(btn.dataset.line)));
    });
    document.getElementById("lore-index-outfit-btn").addEventListener("click", () => {
      COTA.audio.playSfx("outfit_select.mp3");
      openOutfitModal();
    });
    document.getElementById("outfit-prev-btn").addEventListener("click", () => stepOutfit(-1));
    document.getElementById("outfit-next-btn").addEventListener("click", () => stepOutfit(1));
    document.getElementById("outfit-equip-btn").addEventListener("click", equipOutfit);
    document.getElementById("outfit-close-btn").addEventListener("click", () => {
      COTA.audio.playSfx("ui_click.mp3");
      closeOutfitModal();
    });
    document.getElementById("outfit-modal").addEventListener("click", (e) => {
      if (e.target.id === "outfit-modal") closeOutfitModal();
    });
    document.getElementById("lore-prev-btn").addEventListener("click", () => step(-1));
    document.getElementById("lore-next-btn").addEventListener("click", () => step(1));
    document.getElementById("lore-back-to-select-btn").addEventListener("click", () => {
      COTA.audio.playSfx("ui_click.mp3");
      COTA.audio.stopVoice();
      closeOutfitModal();
      showSelectScreen();
    });
  }

  function playSelectMusic() {
    const music = COTA.outfitSets.musicFor("select");
    COTA.audio.playMusic(music.file, music.title);
  }

  function applySelectSet(setId) {
    const set = COTA.outfitSets.findSet(setId);
    const members = COTA.outfitSets.memberCodes();
    allCharacters.forEach((c) => {
      if (!c.altArt || !members.includes(c.code)) return;
      equippedAlt[c.id] = !!(set && set.characters && set.characters.includes(c.code));
    });
    renderGrids();
    playSelectMusic();
  }

  async function enter() {
    await init();
    showSelectScreen();
    playSelectMusic();
  }

  async function openCharacterById(id) {
    await init();
    const character = COTA.data.findCharacter(allCharacters, id);
    if (!character) return;
    openCharacterId = character.id;
    selectedCode = character.id;
    COTA.audio.playMusic(character.bgm.file, character.bgm.title);
    showIndexScreen(character);
  }

  return { init, enter, openCharacterById, showSelectScreen };
})();
