window.COTA = window.COTA || {};

COTA.relationship = (function () {
  let allCharacters = [];
  let allRelationships = [];
  let slots = [null, null];
  let initialized = false;

  function rosterCardTemplate(c) {
    const boxart = COTA.outfitSets.boxartFile("relationship", c);
    return `
      <button class="rel-roster-card" data-id="${c.id}" style="--char-color:${c.color}">
        <span class="rel-roster-clip">
          <img src="assets/images/${boxart}" alt="${c.name}" class="rel-roster-img" onerror="this.onerror=null;this.src='assets/images/boxart_${c.code}.png'" />
          <span class="rel-roster-nameplate">${c.name}</span>
        </span>
      </button>
    `;
  }

  function renderRoster() {
    const gen2Wrap = document.getElementById("rel-roster-gen2");
    const gen1Wrap = document.getElementById("rel-roster-gen1");
    const seniorsWrap = document.getElementById("rel-roster-seniors");
    gen2Wrap.innerHTML = allCharacters.filter((c) => c.gen === 2).map(rosterCardTemplate).join("");
    gen1Wrap.innerHTML = allCharacters.filter((c) => c.gen === 1).map(rosterCardTemplate).join("");
    seniorsWrap.innerHTML = allCharacters.filter((c) => c.gen === 0).map(rosterCardTemplate).join("");

    document.querySelectorAll(".rel-roster-card").forEach((el) => {
      el.addEventListener("click", () => onRosterPick(el.dataset.id));
    });
    refreshRosterHighlight();
  }

  function hasPairing(idA, idB) {
    return COTA.data.findRelationship(allRelationships, idA, idB) !== undefined;
  }

  function refreshRosterHighlight() {
    const filled = slots.filter(Boolean);
    const firstPick = filled.length === 1 ? filled[0] : null;

    document.querySelectorAll(".rel-roster-card").forEach((el) => {
      const id = el.dataset.id;

      el.classList.toggle("is-picked", slots.includes(id));

      const noPairing = firstPick !== null && id !== firstPick && !hasPairing(firstPick, id);
      el.classList.toggle("is-unavailable", noPairing);
      el.disabled = noPairing;
    });
  }

  function slotTemplate(index) {
    const id = slots[index];
    const slotEl = document.getElementById(`rel-slot-${index}`);
    if (!id) {
      slotEl.innerHTML = `<span class="rel-slot-placeholder">${index + 1}</span>`;
      slotEl.classList.remove("is-filled");
      return;
    }
    const character = COTA.data.findCharacter(allCharacters, id);
    slotEl.classList.add("is-filled");
    slotEl.innerHTML = `
      <button class="rel-slot-remove" data-slot="${index}" aria-label="Remove ${character.name}">&times;</button>
      <img src="assets/images/${COTA.outfitSets.boxartFile("relationship", character)}" alt="${character.name}" class="rel-slot-img" onerror="this.onerror=null;this.src='assets/images/boxart_${character.code}.png'" />
      <span class="rel-slot-name">${character.name}</span>
    `;
  }

  function renderSlots() {
    slotTemplate(0);
    slotTemplate(1);
    document.querySelectorAll(".rel-slot-remove").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeSlot(Number(btn.dataset.slot));
      });
    });
  }

  function updateStatusText() {
    const statusEl = document.getElementById("rel-pick-status");
    const filledCount = slots.filter(Boolean).length;
    if (filledCount === 0) statusEl.textContent = "Choose your first character";
    else if (filledCount === 1) statusEl.textContent = "Choose your second character";
  }

  function removeSlot(index) {
    slots[index] = null;
    renderSlots();
    refreshRosterHighlight();
    updateStatusText();
  }

  function onRosterPick(id) {
    if (slots.includes(id)) return;
    if (document.querySelector(`.rel-roster-card[data-id="${id}"]`).disabled) return;
    const emptyIndex = slots.findIndex((s) => s === null);
    if (emptyIndex === -1) return;
    slots[emptyIndex] = id;
    renderSlots();
    refreshRosterHighlight();

    if (slots[0] && slots[1]) {
      COTA.audio.playSfx("link.mp3");
      showRelationship(slots[0], slots[1]);
    } else {
      COTA.audio.playSfx("switch.mp3");
      updateStatusText();
    }
  }

  const GROUND_LINE = 0.982;

  const TALL_STANDARD_CODE = "col";

  function scaleOf(character) {
    const alt = COTA.outfitSets.usesAlt("relationship", character) ? character.altArt : null;
    return (alt && alt.heightScale) || character.heightScale || 1;
  }

  function standardFor(charA, charB) {
    if (charA.code === TALL_STANDARD_CODE) return scaleOf(charA);
    if (charB.code === TALL_STANDARD_CODE) return scaleOf(charB);
    return 1;
  }

  function setHeight(imgId, character, standard) {
    const alt = COTA.outfitSets.usesAlt("relationship", character) ? character.altArt : null;
    const scale = scaleOf(character) / standard;
    const feet = (alt && alt.feetLine) || character.feetLine || GROUND_LINE;
    const img = document.getElementById(imgId);
    img.style.transformOrigin = `50% ${feet * 100}%`;
    img.style.transform = `translateY(${(GROUND_LINE - feet) * 100}%) scale(${scale})`;
  }

  function setRender(imgId, character) {
    const img = document.getElementById(imgId);
    const fallback = `assets/images/render_${character.code}.png`;
    img.onerror = () => {
      img.onerror = null;
      img.src = fallback;
    };
    img.src = `assets/images/${COTA.outfitSets.renderFile("relationship", character)}`;
  }

  function showRelationship(idA, idB) {
    const charA = COTA.data.findCharacter(allCharacters, idA);
    const charB = COTA.data.findCharacter(allCharacters, idB);
    const rel = COTA.data.findRelationship(allRelationships, idA, idB);

    const standard = standardFor(charA, charB);
    const tallest = Math.max(scaleOf(charA), scaleOf(charB)) / standard;
    const displayScreen = document.getElementById("relationship-display-screen");
    displayScreen.style.setProperty("--rel-extra", Math.max(0, tallest - 1).toFixed(3));

    setRender("rel-char-a-render", charA);
    document.getElementById("rel-char-a-render").alt = charA.name;
    setHeight("rel-char-a-render", charA, standard);
    document.getElementById("rel-char-a-name").src = `assets/images/graffiti_${charA.code}.png`;
    document.getElementById("rel-char-a-name").alt = charA.name;
    document.getElementById("rel-char-a-name").dataset.code = charA.code;

    setRender("rel-char-b-render", charB);
    document.getElementById("rel-char-b-render").alt = charB.name;
    setHeight("rel-char-b-render", charB, standard);
    document.getElementById("rel-char-b-name").src = `assets/images/graffiti_${charB.code}.png`;
    document.getElementById("rel-char-b-name").alt = charB.name;
    document.getElementById("rel-char-b-name").dataset.code = charB.code;

    const type = rel ? rel.type : "N/A";
    const title = rel ? rel.title : "NOT REGISTERED YET";
    const bio = rel ? rel.bio : "This pairing hasn't been registered yet.";

    document.getElementById("rel-title").textContent = title;
    document.getElementById("rel-specific-title").textContent = type;
    document.getElementById("rel-bio").textContent = bio;

    const overlay = document.getElementById("rel-color-overlay");
    overlay.style.backgroundColor = COTA.data.RELATIONSHIP_COLORS[type] || COTA.data.RELATIONSHIP_COLORS["N/A"];

    document.getElementById("relationship-select-screen").classList.remove("active");
    const display = document.getElementById("relationship-display-screen");
    display.classList.add("active", "fade-in");
    window.scrollTo(0, 0);
    window.setTimeout(() => display.classList.remove("fade-in"), 400);
  }

  let introTimer = null;

  function playSelectIntro() {
    const selectScreen = document.getElementById("relationship-select-screen");
    selectScreen.classList.remove("rel-anim");
    void selectScreen.offsetWidth;
    selectScreen.classList.add("rel-anim");
    window.clearTimeout(introTimer);
    introTimer = window.setTimeout(() => selectScreen.classList.remove("rel-anim"), 1700);
  }

  function resetToSelect() {
    slots = [null, null];
    renderSlots();
    refreshRosterHighlight();
    updateStatusText();
    window.scrollTo(0, 0);
    document.getElementById("relationship-display-screen").classList.remove("active");
    document.getElementById("relationship-select-screen").classList.add("active");
    playSelectIntro();
  }

  async function init() {
    if (initialized) return;
    initialized = true;
    allCharacters = await COTA.data.getCharacters();
    allRelationships = await COTA.data.getRelationships();
    await COTA.outfitSets.load();
    renderRoster();
    renderSlots();
    COTA.outfitSets.createSelect("relationship", document.getElementById("rel-set-select"), () => {
      renderRoster();
      renderSlots();
    });
    document.getElementById("rel-link-another-btn").addEventListener("click", () => {
      COTA.audio.playSfx("ui_click.mp3");
      resetToSelect();
    });
  }

  function playMusic() {
    COTA.audio.playMusic("relationship_bgm.mp3", "Menu (Mario Kart: Double Dash!!)");
  }

  async function enter() {
    await init();
    resetToSelect();
  }

  return { init, enter, playMusic };
})();
