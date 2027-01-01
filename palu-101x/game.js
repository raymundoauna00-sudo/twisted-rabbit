// STICK BOB (Agente B / Agente 014) — Planeta 101X
// 16-bit On-Rails Light-Gun Shooter (640x360) for iPhone Safari & PC
(() => {
  const W = 640;
  const H = 360;
  const VIEW_H = 300; // 3D viewport; bottom 60px is the 16-bit Doom HUD
  const HORIZON = 162; // Low eye-level horizon so grass, trees & enemies tower over tiny Stick Bob
  const CAM_H = 0.68;
  const HUD_Y = VIEW_H;

  const MAX_HP = 6;        // 3 red wooden hearts = 6 half-hearts (6 hits total)
  const MAX_AMMO = 19;     // 19 shots per magazine
  const MAX_RESERVE = 2;   // Max 2 reserve magazines
  const RELOAD_TIME = 3.0; // 3-second reload with visible countdown bar

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  const S = window.PaluSprites;
  const A = window.PaluAudio;

  // High-resolution smooth Stick Bob character art & oak wood-grain texture
  const studioLogoImg = new Image();
  studioLogoImg.src = "assets/logo-twisted-rabbit-studios.png?v=20270101f";
  const stickBobFrontImg = new Image();
  stickBobFrontImg.src = "assets/stick-bob-front.png?v=20270101f";
  const stickBobWoodImg = new Image();
  let stickBobWoodPattern = null;
  stickBobWoodImg.onload = () => {
    try { stickBobWoodPattern = ctx.createPattern(stickBobWoodImg, "repeat"); } catch {}
  };
  stickBobWoodImg.src = "assets/stick-bob-wood.png?v=20270101f";

  function drawSmoothStickBob(dx, dy, dw, dh) {
    if (stickBobFrontImg.complete && stickBobFrontImg.naturalWidth > 0) {
      const ar = stickBobFrontImg.naturalWidth / stickBobFrontImg.naturalHeight;
      let rw = dw, rh = dh;
      if (rw / rh > ar) rw = rh * ar;
      else rh = rw / ar;
      const rx = dx + (dw - rw) * 0.5;
      const ry = dy + (dh - rh) * 0.5;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(stickBobFrontImg, rx, ry, rw, rh);
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.drawImage(S.paluFull, dx, dy, dw, dh);
    }
  }

  // Procedural 16-bit pixel-art power-up sprites (shield, speed boost, rapid fire)
  function makePixelSprite(w, h, fn) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    fn(g, w, h);
    return c;
  }
  const PWR_SPRITES = {
    shield: makePixelSprite(20, 20, (g) => {
      // Glowing turquoise hexagonal energy shield
      g.fillStyle = "#0e545c"; g.fillRect(4, 2, 12, 16); g.fillRect(2, 5, 16, 10);
      g.fillStyle = "#2ce6d2"; g.fillRect(5, 3, 10, 14); g.fillRect(3, 6, 14, 8);
      g.fillStyle = "#9effeb"; g.fillRect(6, 4, 8, 5); g.fillRect(4, 7, 3, 4);
      g.fillStyle = "#ffffff"; g.fillRect(7, 5, 4, 2);
      g.fillStyle = "#0b3b42"; g.fillRect(7, 9, 6, 5);
      g.fillStyle = "#4dffb8"; g.fillRect(8, 10, 4, 3);
    }),
    speed: makePixelSprite(20, 20, (g) => {
      // Golden-cyan lightning speed chevron
      g.fillStyle = "#162d36"; g.fillRect(2, 2, 16, 16);
      g.fillStyle = "#2ce6d2"; g.fillRect(3, 3, 14, 14);
      g.fillStyle = "#0f242c"; g.fillRect(4, 4, 12, 12);
      g.fillStyle = "#ffd166";
      g.fillRect(10, 4, 4, 3); g.fillRect(8, 7, 5, 3); g.fillRect(6, 10, 8, 2);
      g.fillRect(8, 12, 4, 3); g.fillRect(7, 15, 3, 2);
      g.fillStyle = "#fff7cc"; g.fillRect(10, 5, 2, 2); g.fillRect(8, 10, 3, 1);
    }),
    rapid: makePixelSprite(20, 20, (g) => {
      // Neon twin plasma rapid-fire badge
      g.fillStyle = "#2a1236"; g.fillRect(2, 2, 16, 16);
      g.fillStyle = "#e066ff"; g.fillRect(3, 3, 14, 14);
      g.fillStyle = "#1b0d26"; g.fillRect(4, 4, 12, 12);
      g.fillStyle = "#4dffb8";
      g.fillRect(5, 6, 10, 3); g.fillRect(5, 11, 10, 3);
      g.fillStyle = "#ffffff";
      g.fillRect(12, 6, 3, 2); g.fillRect(12, 11, 3, 2);
    })
  };

  // Fast 32-bit ground floor-casting buffer (640 x (H - HORIZON))
  const groundH = H - HORIZON;
  const groundImg = ctx.createImageData(W, groundH);
  const groundU32 = new Uint32Array(groundImg.data.buffer);

  // Higher-detail 128x128 procedural textures for finer 16-bit forest & desert ground
  const TEX = 128;
  const dirtTex = new Uint8Array(TEX * TEX * 3);
  const grassTex = new Uint8Array(TEX * TEX * 3);
  const sandPathTex = new Uint8Array(TEX * TEX * 3);
  const desertTex = new Uint8Array(TEX * TEX * 3);
  (() => {
    let seed = 10101;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const dirtPal = [
      [126, 93, 57], [112, 82, 48], [142, 107, 68],
      [98, 70, 42], [134, 100, 62], [108, 113, 116]
    ];
    const grassPal = [
      [38, 70, 24], [48, 86, 28], [60, 102, 34],
      [31, 58, 20], [72, 116, 40]
    ];
    const sandPathPal = [
      [186, 148, 96], [170, 132, 82], [202, 164, 110],
      [156, 120, 72], [178, 140, 88], [140, 116, 88]
    ];
    const desertPal = [
      [216, 178, 116], [200, 162, 102], [228, 192, 130],
      [184, 146, 88], [208, 170, 108]
    ];
    for (let i = 0; i < TEX * TEX; i++) {
      const r = rand();
      const dCol = r > 0.96 ? dirtPal[5] : dirtPal[Math.floor(rand() * 5)];
      dirtTex[i * 3] = dCol[0]; dirtTex[i * 3 + 1] = dCol[1]; dirtTex[i * 3 + 2] = dCol[2];

      const gCol = grassPal[Math.floor(rand() * grassPal.length)];
      grassTex[i * 3] = gCol[0]; grassTex[i * 3 + 1] = gCol[1]; grassTex[i * 3 + 2] = gCol[2];

      const spCol = r > 0.95 ? sandPathPal[5] : sandPathPal[Math.floor(rand() * 5)];
      sandPathTex[i * 3] = spCol[0]; sandPathTex[i * 3 + 1] = spCol[1]; sandPathTex[i * 3 + 2] = spCol[2];

      const dsCol = desertPal[Math.floor(rand() * desertPal.length)];
      desertTex[i * 3] = dsCol[0]; desertTex[i * 3 + 1] = dsCol[1]; desertTex[i * 3 + 2] = dsCol[2];
    }
  })();

  // Expanded 6-panel Spanish Intro Story — Capítulo 1: Agente B (100% lore-consistent, proper accents & punctuation)
  const INTRO_PANELS = [
    {
      title: "Capítulo 1: Agente B",
      lines: [
        "En LEO: A Space Experiment, Bob, un adolescente,",
        "escapó de la nave alienígena de los observadores",
        "de ojos morados junto a Leo, su oso de peluche cosido."
      ],
      art: "ship"
    },
    {
      title: "El palito del pasatiempo",
      lines: [
        "En sus ratos libres, Bob había tallado un pequeño",
        "palito de madera: Stick Bob, con una «B» grabada",
        "en el pecho y un diminuto tatuaje: «I love tree»."
      ],
      art: "carved"
    },
    {
      title: "La pistola de conciencia",
      lines: [
        "Durante la huida, una pistola de conciencia se",
        "disparó dentro de la mochila de Bob llena de palitos…",
        "y en un destello de historia humana, Stick Bob despertó."
      ],
      art: "gun"
    },
    {
      title: "Las escrituras del cuaderno",
      lines: [
        "Los palitos hallaron el cuaderno de Bob y veneraron",
        "sus garabatos como escrituras. Stick Bob tomó esos",
        "símbolos como órdenes secretas: es el Agente 014, Agente B."
      ],
      art: "notebook"
    },
    {
      title: "En busca del Planeta 101",
      lines: [
        "Con su esmoquin impecable y su arma de ojo turquesa,",
        "los palitos buscan el Planeta 101: el mundo simulado",
        "de donde vinieron Bob y Leo."
      ],
      art: "search"
    },
    {
      title: "Misión: Planeta 101X",
      lines: [
        "Ahora Stick Bob camina solo por el bosque simulado",
        "del Planeta 101X, siguiendo las pistas del cuaderno.",
        "«Esta misión es parte de la historia de LEO.»"
      ],
      art: "path"
    }
  ];

  // Story beats / radio thoughts between sectors
  const SECTOR_DIALOGS = [
    "Agente B: «El bosque parece real, pero el cielo parpadea. Sigo el rastro del cuaderno.»",
    "Agente B: «Los árboles se secan… la simulación cambia de escenario. Los observadores me vigilan.»",
    "Agente B: «Arena hasta el horizonte. Si las notas de Bob son ciertas, el Planeta 101 está más allá.»"
  ];

  // 5 Notebook Clues in clean, accented Spanish
  const CLUE_TEXTS = [
    "Página 1/5: «Símbolos en espiral… Bob los trazó en su cuaderno antes de huir de la nave.»",
    "Página 2/5: «‘No mires a los ojos morados.’ Stick Bob la guarda como orden de campo.»",
    "Página 3/5: «Mapa rasgado: donde se seca el bosque, empieza la arena del Planeta 101X.»",
    "Página 4/5: «Coordenadas tachadas: ‘Planeta 101 — mundo simulado de conciencia.’»",
    "Página 5/5: «Última nota de Bob: ‘Si algo despierta en la mochila, sigue el rastro hacia el 101.’»"
  ];

  const KILL_QUIPS = [
    "Error 404: alma no encontrada.",
    "El Agente B siempre cumple.",
    "Otro observador ciego.",
    "Conciencia desinstalada.",
    "Bob ni se enteró de esta.",
    "Sistema: eso dolió en 16 bits.",
    "Polvo de píxeles.",
    "Sin despeinar el esmoquin."
  ];
  const HURT_QUIPS = [
    "¡Astillas en el esmoquin!",
    "¡Medio corazón menos!",
    "¡Cuidado con el barniz!",
    "La simulación pega duro."
  ];

  // 3 Progressive Missions (unlock in order, persisted in localStorage)
  const MISSIONS = [
    {
      id: 0,
      title: "MISIÓN 1: EL BOSQUE",
      shortTitle: "El Bosque",
      biome: 0.0,
      count: 14,
      spawnRate: 3.1,
      speed: 4.9,
      orbSpeed: 2.65,
      invuln: 1.5,
      goalLabel: "Cruza el bosque y avista la nave de Bob y Leo",
      dialog: "Agente B: «Camino del bosque 101X. Algo grande cruza el cielo más adelante…»",
      storyAfter: "Viste la nave de Bob y Leo volar sobre los árboles. Su señal te guía directo hacia el desierto."
    },
    {
      id: 1,
      title: "MISIÓN 2: EL DESIERTO",
      shortTitle: "El Desierto",
      biome: 1.0,
      count: 16,
      spawnRate: 2.35,
      speed: 5.5,
      orbSpeed: 3.15,
      invuln: 1.2,
      goalLabel: "Recoge pistas del cuaderno entre las dunas",
      dialog: "Agente B: «Arena simulada y cactus falsos… pero las hojas del cuaderno son reales.»",
      storyAfter: "Las pistas revelan la verdad: una horda de palitos corrompidos viene hacia ti. No son enemigos… solo duermen."
    },
    {
      id: 2,
      title: "MISIÓN 3: LA HORDA DE PALITOS",
      shortTitle: "La Horda",
      biome: 0.42,
      count: 16,
      spawnRate: 1.55,
      speed: 5.1,
      orbSpeed: 3.3,
      invuln: 1.1,
      isHorde: true,
      goalLabel: "Despierta y libera a 16 palitos corrompidos",
      dialog: "Agente B: «¡No quieren destruirme, están corrompidos! Mi arma de conciencia los despertará.»",
      storyAfter: "Los palitos despertaron libres de la simulación y celebran a tu lado. La fuga hacia el Planeta 101 apenas comienza… Continuará…"
    }
  ];
  const SECTORS = MISSIONS; // Alias for compatibility

  function loadUnlockedMission() {
    try {
      const v = parseInt(localStorage.getItem("palu101x_unlocked") || "0", 10);
      return Number.isFinite(v) ? Math.max(0, Math.min(MISSIONS.length - 1, v)) : 0;
    } catch { return 0; }
  }
  function saveUnlockedMission(idx) {
    try { localStorage.setItem("palu101x_unlocked", String(Math.max(0, Math.min(MISSIONS.length - 1, idx)))); } catch {}
  }

  let unlockedMission = loadUnlockedMission();
  let currentMissionIdx = 0;
  let sticksAwakened = 0;

  function pathCenter(z) {
    return Math.sin(z * 0.046) * 3.2 + Math.sin(z * 0.019) * 1.8;
  }
  function pathSlope(z) {
    return Math.cos(z * 0.046) * 3.2 * 0.046 + Math.cos(z * 0.019) * 1.8 * 0.019;
  }

  let biomeOverride = null;
  function getBiomeT(zVal) {
    if (biomeOverride !== null) return biomeOverride;
    const m = MISSIONS[currentMissionIdx];
    if (m) return m.biome;
    const z = zVal === undefined ? camZ : zVal;
    return Math.max(0, Math.min(1, (z - 55) / 180));
  }

  // Game State: "splash" -> "title" -> "missions" -> ("intro") -> "playing" -> "win" | "lose"
  let state = "splash";
  let splashTimer = 0;
  let splashJinglePlayed = false;
  let introIdx = 0;
  let introFade = 0;
  let time = 0;
  let camZ = 0;
  let camBank = 0;
  let playerStrafe = 0;
  let strafeVel = 0;
  const CENTER_AIM_X = W * 0.5;
  const CENTER_AIM_Y = VIEW_H * 0.48;
  let fireCooldown = 0;
  let aimStickTouchId = null;
  let aimStickX = 0; // -1..1 right stick look X
  let aimStickY = 0; // -1..1 right stick look Y
  let aimStickMoved = false;
  let aimStickDoubleTap = false;
  let lastFireTapTs = 0;
  let mouseTargetX = CENTER_AIM_X;
  let mouseTargetY = CENTER_AIM_Y;
  let mouseTargetYaw = 0;
  let camYawPx = 0; // smooth camera horizontal look (-110..+110 px)
  let crouching = false;
  let crouchLerp = 0; // 0 = standing, 1 = crouched low under high orbs
  let shieldTimer = 0;
  let speedTimer = 0;
  let rapidTimer = 0;
  let lockedTarget = null;
  let playElapsed = 0;
  let shipEvent = { triggered: false, active: false, t: 0, duration: 26 };
  const ctrl = { left: false, right: false, up: false, down: false, fire: false };
  let stepPhase = 0;

  function setGameState(next) {
    state = next;
    document.body.classList.toggle("playing", state === "playing");
    document.body.classList.toggle("has-hud", state === "playing" || state === "win" || state === "lose");
    const isNativeApp = Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    document.body.classList.toggle("show-apk", !isNativeApp && (state === "title" || state === "missions"));
  }
  let lastStepHalf = 0;

  let hp = MAX_HP;
  let ammo = MAX_AMMO;
  let reserve = MAX_RESERVE;
  let reloading = false;
  let reloadTimer = 0;
  let score = 0;
  let shotsFired = 0;
  let shotsHit = 0;

  // Alternating 5 / 7 kill ammo drops
  let killsSinceDrop = 0;
  let nextDropThreshold = 5;

  // Notebook Clues
  let cluesFound = 0;
  let cluesSpawned = 0;
  let nextClueZ = 38;
  let clueCardText = "";
  let clueCardTimer = 0;

  let sectorIdx = 0;
  let sectorSpawned = 0;
  let sectorCleared = 0;
  let spawnTimer = 1.0;
  let bannerText = "";
  let bannerTimer = 0;
  let dialogText = "";
  let dialogTimer = 0;
  let quipText = "";
  let quipTimer = 0;

  // Smooth spring-damped aim & weapon state (CoD Mobile centered crosshair)
  let aimX = CENTER_AIM_X;
  let aimY = CENTER_AIM_Y;
  let gunX = CENTER_AIM_X;
  let gunY = CENTER_AIM_Y;
  let gunVelX = 0;
  let gunVelY = 0;
  let fireAnim = 0;
  let recoil = 0;
  let hurtFlash = 0;
  let invulnTimer = 0;
  let shakeTimer = 0;
  let glitchFlicker = 0;
  let faceMood = "normal";
  let faceMoodTimer = 0;
  let faceGlanceTimer = 2.0;

  // Stick Bob's Stretchy LEFT 4-Finger Wooden Hand animation
  let grabAnim = null;

  let touchStartY = null;
  let isTouchDevice = false;

  let scenery = [];
  let enemies = [];
  let orbs = [];
  let beams = [];
  let particles = [];

  // Crisp 640x360 HUD button hitboxes
  const RELOAD_BTN = { x: 136, y: HUD_Y + 12, w: 100, h: 36 };
  const MUTE_BTN = { x: W - 46, y: 10, w: 36, h: 24 };
  const SKIP_BTN = { x: W - 156, y: 36, w: 104, h: 26 };

  function initScenery() {
    scenery = [];
    for (let z = 3.5; z < 98; z += 2.2) {
      spawnSceneryRow(z);
    }
  }

  function spawnSceneryRow(z) {
    const pc = pathCenter(z);
    const bt = getBiomeT(z);

    for (const side of [-1, 1]) {
      const dist = 3.4 + Math.random() * 6.0;
      const sx = pc + side * dist;
      const r = Math.random();
      if (r > bt * 0.92) {
        scenery.push({
          kind: "tree",
          x: sx,
          z: z + (Math.random() - 0.5) * 1.3,
          variant: Math.floor(Math.random() * 3),
          scale: 1.05 + Math.random() * 0.35
        });
      } else if (Math.random() < 0.55) {
        scenery.push({
          kind: "cactus",
          x: sx,
          z: z + (Math.random() - 0.5) * 1.3,
          variant: Math.floor(Math.random() * 2),
          scale: 0.95 + Math.random() * 0.35
        });
      } else if (Math.random() < 0.45) {
        scenery.push({
          kind: "rock",
          x: pc + side * (2.7 + Math.random() * 4.5),
          z: z + (Math.random() - 0.5) * 1.2,
          variant: 0,
          scale: 0.85 + Math.random() * 0.45
        });
      }

      if (Math.random() < (1 - bt * 0.42)) {
        scenery.push({
          kind: Math.random() < bt ? "dryShrub" : "grass",
          x: pc + side * (1.85 + Math.random() * 1.4),
          z: z + Math.random() * 1.1,
          variant: Math.floor(Math.random() * 2),
          scale: 1.1 + Math.random() * 0.35
        });
      }
    }
  }

  function resetGame() {
    biomeOverride = null;
    camZ = 0;
    camBank = 0;
    playerStrafe = 0;
    strafeVel = 0;
    fireCooldown = 0;
    ctrl.left = ctrl.right = ctrl.up = ctrl.down = ctrl.fire = false;
    stepPhase = 0;
    lastStepHalf = 0;
    hp = MAX_HP;
    ammo = MAX_AMMO;
    reserve = MAX_RESERVE;
    reloading = false;
    reloadTimer = 0;
    score = 0;
    shotsFired = 0;
    shotsHit = 0;
    killsSinceDrop = 0;
    nextDropThreshold = 5;
    cluesFound = 0;
    cluesSpawned = 0;
    nextClueZ = 38;
    clueCardText = "";
    clueCardTimer = 0;
    const m = MISSIONS[currentMissionIdx] || MISSIONS[0];
    sectorIdx = currentMissionIdx;
    sectorSpawned = 0;
    sectorCleared = 0;
    sticksAwakened = 0;
    spawnTimer = currentMissionIdx === 0 ? 1.8 : 1.2;
    bannerText = m.title;
    bannerTimer = 2.8;
    dialogText = m.dialog;
    dialogTimer = 4.8;
    quipText = "";
    quipTimer = 0;
    grabAnim = null;
    enemies = [];
    orbs = [];
    beams = [];
    particles = [];
    hurtFlash = 0;
    invulnTimer = 0;
    shakeTimer = 0;
    fireAnim = 0;
    recoil = 0;
    faceMood = "normal";
    faceMoodTimer = 0;
    aimX = CENTER_AIM_X;
    aimY = CENTER_AIM_Y;
    gunX = CENTER_AIM_X;
    gunY = CENTER_AIM_Y;
    lockedTarget = null;
    aimStickTouchId = null;
    aimStickX = 0;
    aimStickY = 0;
    aimStickMoved = false;
    aimStickDoubleTap = false;
    mouseTargetX = CENTER_AIM_X;
    mouseTargetY = CENTER_AIM_Y;
    mouseTargetYaw = 0;
    camYawPx = 0;
    crouching = false;
    crouchLerp = 0;
    shieldTimer = 0;
    speedTimer = 0;
    rapidTimer = 0;
    playElapsed = 0;
    shipEvent = { triggered: false, active: false, t: 0, duration: 26 };
    document.getElementById("btn-crouch")?.classList.remove("active");
    document.getElementById("joy-aim")?.classList.remove("firing", "aiming");
    initScenery();
  }

  function beginIntro() {
    A.ensure();
    introIdx = 0;
    introFade = 0;
    setGameState("intro");
    A.playUi();
  }

  function startMission(idx) {
    currentMissionIdx = Math.max(0, Math.min(MISSIONS.length - 1, idx || 0));
    A.ensure();
    resetGame();
    setGameState("playing");
    A.playSectorClear();
  }

  function startGame() {
    startMission(currentMissionIdx);
  }

  function startReload() {
    if (reloading || ammo >= MAX_AMMO || state !== "playing") return;
    if (reserve <= 0) {
      quipText = "¡Sin cargadores! Recoge munición con tu mano izquierda.";
      quipTimer = 2.2;
      A.playEmptyClick();
      return;
    }
    reloading = true;
    reloadTimer = RELOAD_TIME;
    A.playReload();
  }

  function spawnThreat() {
    const z = camZ + 40 + Math.random() * 9;
    const pc = pathCenter(z);
    const r = Math.random();

    const curM = MISSIONS[currentMissionIdx] || MISSIONS[0];
    // Balanced power-up spawns along the path (more generous in Misión 1 so players reach 1:10!)
    const hasPowerup = enemies.some(e => e.type === "heart" || e.type === "shield" || e.type === "speed" || e.type === "rapid");
    const pwrChance = currentMissionIdx === 0 ? 0.36 : 0.28;
    if (!hasPowerup && Math.random() < pwrChance) {
      const pool = hp <= MAX_HP - 2 ? ["heart", "heart", "shield", "speed", "rapid"] : ["shield", "speed", "rapid", "heart"];
      const pType = pool[Math.floor(Math.random() * pool.length)];
      enemies.push({
        type: pType,
        x: pc + (Math.random() - 0.5) * 2.2,
        y: 0.78,
        z: camZ + 34,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
    }

    // Misión 3: La Horda de Palitos — crowd of corrupted sticks rushing toward Stick Bob to be awakened!
    if (curM.isHorde) {
      const crowdCount = Math.random() < 0.45 && sectorSpawned + 1 < curM.count ? 2 : 1;
      for (let k = 0; k < crowdCount; k++) {
        const laneOffset = crowdCount === 2 ? (k === 0 ? -1.15 : 1.15) : (Math.random() - 0.5) * 2.6;
        enemies.push({
          type: "corrupted_stick",
          x: pc + laneOffset,
          y: 0,
          z: z + k * 3.5,
          vz: -(1.35 + Math.random() * 0.35),
          swayOffset: Math.random() * Math.PI * 2,
          hp: 2,
          maxHp: 2,
          hitFlash: 0,
          anim: Math.random() * 10
        });
        sectorSpawned++;
      }
      return;
    }

    if (r < 0.48) {
      enemies.push({
        type: "glitch",
        x: pc + (Math.random() - 0.5) * 2.8,
        y: 0,
        z,
        vz: -(1.25 + sectorIdx * 0.25),
        swayOffset: Math.random() * Math.PI * 2,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        anim: Math.random() * 10
      });
    } else if (r < 0.78) {
      enemies.push({
        type: "observer",
        x: pc + (Math.random() - 0.5) * 3.4,
        y: 1.85 + Math.random() * 0.8,
        z: camZ + 32 + Math.random() * 8,
        hoverZ: 12.5 + Math.random() * 5.5,
        baseX: (Math.random() - 0.5) * 2.6,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        shootTimer: 2.0 + Math.random() * 0.9,
        charging: false,
        anim: Math.random() * 10
      });
    } else {
      enemies.push({
        type: "obstacle",
        x: pc + (Math.random() - 0.5) * 1.3,
        y: 0,
        z: camZ + 38,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        anim: 0
      });
    }
    sectorSpawned++;
  }

  function spawnClueOnPath() {
    if (cluesSpawned >= CLUE_TEXTS.length) return;
    const z = camZ + 34;
    const pc = pathCenter(z);
    enemies.push({
      type: "clue",
      clueIdx: cluesSpawned,
      x: pc + (cluesSpawned % 2 === 0 ? -0.9 : 0.9),
      y: 0.5,
      z,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      bob: Math.random() * 6
    });
    cluesSpawned++;
    nextClueZ = camZ + 52;
  }

  function getEffectiveCamH() {
    return CAM_H * (1 - crouchLerp * 0.58);
  }

  function project(wx, wy, wz) {
    const dz = wz - camZ;
    if (dz <= 0.6) return null;
    const camX = pathCenter(camZ) + playerStrafe;
    const focal = 296; // Scaled cleanly for 640x360
    const scale = focal / dz;
    const bobX = Math.cos(stepPhase * 0.5) * (2.6 * (1 - crouchLerp * 0.5));
    const bobY = Math.sin(stepPhase) * (3.0 * (1 - crouchLerp * 0.5));
    const curCamH = getEffectiveCamH();
    const sx = W * 0.5 + (wx - camX) * scale + bobX - camYawPx;
    const sy = HORIZON + (curCamH - wy) * scale + bobY;
    return { sx, sy, scale, dz };
  }

  function spawnDissolve(sx, sy, scale, colors, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: sx + (Math.random() - 0.5) * Math.max(16, scale * 0.9),
        y: sy - Math.random() * Math.max(18, scale * 1.2),
        vx: (Math.random() - 0.5) * 140,
        vy: -40 - Math.random() * 130,
        size: Math.random() < 0.5 ? 3 : 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function damagePlayer(reason) {
    if (invulnTimer > 0 || state !== "playing") return;
    if (shieldTimer > 0) {
      invulnTimer = 0.65;
      shakeTimer = 0.14;
      quipText = "¡Escudo turquesa absorbió el impacto!";
      quipTimer = 1.6;
      A.playHit();
      return;
    }
    hp = Math.max(0, hp - 1);
    hurtFlash = 0.52;
    invulnTimer = (MISSIONS[currentMissionIdx]?.invuln) || 1.25;
    shakeTimer = 0.25;
    glitchFlicker = 0.20;
    faceMood = "hurt";
    faceMoodTimer = 0.75;
    quipText = reason || HURT_QUIPS[Math.floor(Math.random() * HURT_QUIPS.length)];
    quipTimer = 2.1;
    A.playHurt();

    if (hp <= 0) {
      setGameState("lose");
      faceMood = "dead";
    }
  }

  function showQuip() {
    quipText = KILL_QUIPS[Math.floor(Math.random() * KILL_QUIPS.length)];
    quipTimer = 1.9;
  }

  function getWeaponAnchor() {
    const normX = (gunX - W * 0.5) / (W * 0.5);
    const normY = (gunY - VIEW_H * 0.5) / (VIEW_H * 0.5);
    const bobX = Math.cos(stepPhase * 0.5) * 5.0;
    const bobY = Math.abs(Math.sin(stepPhase)) * 6.5;
    let reloadDip = 0;
    if (reloading) {
      const p = 1 - reloadTimer / RELOAD_TIME;
      reloadDip = Math.sin(p * Math.PI) * 76;
    }
    // 128x96 weapon sprite rendered crisply at 1.65x (211x158) in 640x360!
    const baseX = W * 0.5 + 24 + normX * 72 + bobX;
    const baseY = VIEW_H - 142 + normY * 22 + bobY + recoil * 16 + reloadDip + crouchLerp * 18;
    return { baseX, baseY, normX };
  }

  function triggerStretchyGrab(tx, ty, spr, label) {
    grabAnim = { tx, ty, t: 0, duration: 0.48, sprite: spr, label: label || "" };
    A.playGrab();
  }

  function handleEnemyKilled(e, p, cy) {
    const pts = e.type === "observer" ? 150 : e.type === "obstacle" ? 80 : 100;
    score += pts;
    const cols = e.type === "observer"
      ? ["#a855f7", "#e879f9", "#2ce6d2", "#ffffff"]
      : e.type === "obstacle"
      ? ["#754d2b", "#ff2a6d", "#00f5d4", "#3a2210"]
      : ["#00f0d8", "#ff2a85", "#7afce8", "#1a1c28"];
    spawnDissolve(p.sx, cy, p.scale, cols, 24);
    glitchFlicker = 0.07;
    A.playKill(e.type);
    if (Math.random() < 0.6) showQuip();

    // Alternating 5 / 7 kill ammo drop
    killsSinceDrop++;
    if (killsSinceDrop >= nextDropThreshold) {
      killsSinceDrop = 0;
      nextDropThreshold = nextDropThreshold === 5 ? 7 : 5;
      enemies.push({
        type: "ammo",
        x: e.x,
        y: 0.65,
        z: Math.max(camZ + 9, e.z),
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
      quipText = "¡Cartucho caído! Tócalo para atraparlo con tu mano izquierda.";
      quipTimer = 2.2;
    }

    enemies.splice(enemies.indexOf(e), 1);
    sectorCleared++;
  }

  function collectPickup(e, sx, sy) {
    const idx = enemies.indexOf(e);
    if (e.type === "ammo") {
      if (reserve >= MAX_RESERVE) {
        triggerStretchyGrab(sx, sy, S.ammoMag, "FULL");
        quipText = "Reserva llena (FULL — máximo 2x).";
        quipTimer = 1.8;
      } else {
        reserve++;
        score += 50;
        triggerStretchyGrab(sx, sy, S.ammoMag, "+1 CARTUCHO");
        quipText = "¡+1 cartucho recogido! (" + ammo + " | " + reserve + "x)";
        quipTimer = 1.9;
        if (idx >= 0) enemies.splice(idx, 1);
        if (ammo === 0 && !reloading) startReload();
      }
      return true;
    }
    if (e.type === "clue") {
      cluesFound = Math.min(CLUE_TEXTS.length, cluesFound + 1);
      score += 120;
      triggerStretchyGrab(sx, sy, S.cluePage, "¡PISTA!");
      clueCardText = CLUE_TEXTS[e.clueIdx] || CLUE_TEXTS[cluesFound - 1];
      clueCardTimer = 4.8;
      A.playClue();
      if (idx >= 0) enemies.splice(idx, 1);
      return true;
    }
    if (e.type === "heart") {
      hp = Math.min(MAX_HP, hp + 2);
      score += 75;
      triggerStretchyGrab(sx, sy, S.heartFull, "+1 CORAZÓN");
      quipText = "¡+1 corazón de madera restaurado!";
      quipTimer = 1.9;
      A.playHeal();
      if (idx >= 0) enemies.splice(idx, 1);
      return true;
    }
    if (e.type === "shield") {
      shieldTimer = 8.0;
      score += 90;
      triggerStretchyGrab(sx, sy, PWR_SPRITES.shield, "¡ESCUDO!");
      quipText = "¡Escudo turquesa activo (8 s)!";
      quipTimer = 2.0;
      A.playHeal();
      if (idx >= 0) enemies.splice(idx, 1);
      return true;
    }
    if (e.type === "speed") {
      speedTimer = 7.0;
      score += 80;
      triggerStretchyGrab(sx, sy, PWR_SPRITES.speed, "¡VELOCIDAD!");
      quipText = "¡Impulso de velocidad para esquivar (7 s)!";
      quipTimer = 2.0;
      A.playClue();
      if (idx >= 0) enemies.splice(idx, 1);
      return true;
    }
    if (e.type === "rapid") {
      rapidTimer = 7.0;
      score += 85;
      triggerStretchyGrab(sx, sy, PWR_SPRITES.rapid, "¡FUEGO RÁPIDO!");
      quipText = "¡Fuego rápido activado (7 s)!";
      quipTimer = 2.0;
      A.playClue();
      if (idx >= 0) enemies.splice(idx, 1);
      return true;
    }
    return false;
  }

  // Partial auto-lock (gentle aim assist): finds visible enemy near current crosshair
  function findAimAssistTarget(maxRadius) {
    let best = null;
    let bestDist = maxRadius;
    for (const e of enemies) {
      if (e.type !== "glitch" && e.type !== "observer" && e.type !== "obstacle" && e.type !== "corrupted_stick") continue;
      const p = project(e.x, e.y, e.z);
      if (!p || p.dz <= 1.2 || p.dz >= 44) continue;
      if (p.sx < 20 || p.sx > W - 20 || p.sy < 14 || p.sy > VIEW_H + 10) continue;

      let tx = p.sx;
      let ty = p.sy;
      let bw = p.scale * 1.1;
      let bh = p.scale * 1.3;
      if (e.type === "glitch" || e.type === "corrupted_stick") {
        ty = p.sy - p.scale * 0.56;
        bw = p.scale * 1.2;
        bh = p.scale * 1.55;
      } else if (e.type === "observer") {
        ty = p.sy;
        bw = p.scale * 1.15;
        bh = p.scale * 1.15;
      } else {
        ty = p.sy - p.scale * 0.30;
        bw = p.scale * 1.6;
        bh = p.scale * 0.95;
      }
      ty = Math.max(16, Math.min(VIEW_H - 8, ty));
      const d = Math.hypot(tx - aimX, ty - aimY);
      if (d < bestDist) {
        bestDist = d;
        best = {
          e,
          tx,
          ty,
          dist: d,
          bx: tx - bw * 0.5,
          by: ty - bh * 0.5,
          bw,
          bh,
          dz: p.dz
        };
      }
    }
    return best;
  }

  function shootAt(tx, ty) {
    A.ensure();

    if (tx >= MUTE_BTN.x && tx <= MUTE_BTN.x + MUTE_BTN.w && ty >= MUTE_BTN.y && ty <= MUTE_BTN.y + MUTE_BTN.h) {
      A.toggleMute();
      return;
    }

    if (state === "splash") {
      if (!splashJinglePlayed) { splashJinglePlayed = true; A.playStudioJingle(); }
      setGameState("title");
      return;
    }

    if (state === "title") {
      if (!splashJinglePlayed) { splashJinglePlayed = true; A.playUi(); }
      setGameState("missions");
      return;
    }

    if (state === "missions") {
      // Check bottom "VER HISTORIA (INTRO)" button
      if (ty >= 290 && ty <= 330 && tx >= W * 0.5 - 120 && tx <= W * 0.5 + 120) {
        beginIntro();
        return;
      }
      // Check the 3 mission cards
      const cardW = 180, gap = 16;
      const startX = Math.floor((W - (cardW * 3 + gap * 2)) * 0.5);
      for (let i = 0; i < MISSIONS.length; i++) {
        const cx = startX + i * (cardW + gap);
        if (tx >= cx && tx <= cx + cardW && ty >= 80 && ty <= 284) {
          if (i <= unlockedMission) {
            currentMissionIdx = i;
            if (i === 0 && unlockedMission === 0 && !sessionStorage.getItem("palu_intro_seen")) {
              try { sessionStorage.setItem("palu_intro_seen", "1"); } catch {}
              beginIntro();
            } else {
              startMission(i);
            }
          } else {
            A.playEmptyClick();
          }
          return;
        }
      }
      return;
    }

    if (state === "intro") {
      if (tx >= SKIP_BTN.x && tx <= SKIP_BTN.x + SKIP_BTN.w && ty >= SKIP_BTN.y && ty <= SKIP_BTN.y + SKIP_BTN.h) {
        startGame();
        return;
      }
      introIdx++;
      introFade = 0;
      if (introIdx >= INTRO_PANELS.length) {
        startGame();
      } else {
        A.playUi();
      }
      return;
    }

    if (state === "win" || state === "lose") {
      if (ty >= 174 && ty <= 220) {
        if (state === "win" && currentMissionIdx < MISSIONS.length - 1) {
          startMission(currentMissionIdx + 1);
        } else if (state === "win") {
          setGameState("missions");
        } else {
          startMission(currentMissionIdx);
        }
      } else if (ty >= 224 && ty <= 262) {
        setGameState("missions");
      }
      return;
    }

    if (
      tx >= RELOAD_BTN.x - 6 && tx <= RELOAD_BTN.x + RELOAD_BTN.w + 6 &&
      ty >= RELOAD_BTN.y - 6 && ty <= RELOAD_BTN.y + RELOAD_BTN.h + 6
    ) {
      startReload();
      return;
    }

    if (ty >= HUD_Y) {
      if (ammo <= 0) startReload();
      return;
    }

    const pad = isTouchDevice ? 24 : 15;

    // FIRST: Check tappable pickups (ammo, clue, heart, shield, speed, rapid)
    const pickups = enemies
      .filter(e => e.type === "ammo" || e.type === "clue" || e.type === "heart" || e.type === "shield" || e.type === "speed" || e.type === "rapid")
      .map(e => ({ e, p: project(e.x, e.y, e.z) }))
      .filter(it => it.p && it.p.dz > 1.0 && it.p.dz < 52)
      .sort((a, b) => a.p.dz - b.p.dz);

    for (const item of pickups) {
      const { e, p } = item;
      const rad = Math.max(24, p.scale * 0.72) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        collectPickup(e, p.sx, p.sy);
        return;
      }
    }

    // OTHERWISE: Aim & shoot Concept A Raygun
    aimX = tx;
    aimY = ty;

    if (reloading) {
      A.playEmptyClick();
      return;
    }
    if (ammo <= 0) {
      A.playEmptyClick();
      startReload();
      return;
    }

    ammo--;
    shotsFired++;
    fireAnim = 0.14;
    recoil = 1.0;
    faceMood = "shoot";
    faceMoodTimer = 0.25;
    A.playShoot();
    if (ammo <= 0 && reserve > 0 && !reloading) {
      startReload();
    }

    const anchor = getWeaponAnchor();
    const muzzleX = anchor.baseX + 20;
    const muzzleY = anchor.baseY + 36;
    beams.push({ x1: muzzleX, y1: muzzleY, x2: tx, y2: ty, life: 0.12 });
    spawnDissolve(tx, ty + 6, 12, ["#4dffb8", "#2ce6d2", "#e8fff7"], 8);

    let hitSomething = false;

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const p = project(o.x, o.y, o.z);
      if (!p) continue;
      const rad = Math.max(18, p.scale * 0.48) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        orbs.splice(i, 1);
        score += 50;
        shotsHit++;
        hitSomething = true;
        spawnDissolve(p.sx, p.sy, p.scale * 0.6, ["#d946ef", "#f0abfc", "#ffffff"], 14);
        A.playHit();
        break;
      }
    }

    if (!hitSomething) {
      const sorted = enemies
        .filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle" || e.type === "corrupted_stick")
        .map(e => ({ e, p: project(e.x, e.y, e.z) }))
        .filter(it => it.p && it.p.dz > 1.2 && it.p.dz < 56)
        .sort((a, b) => a.p.dz - b.p.dz);

      for (const item of sorted) {
        const { e, p } = item;
        let hw, hh, cy;
        if (e.type === "glitch" || e.type === "corrupted_stick") {
          hw = p.scale * 0.78 + pad;
          hh = p.scale * 1.15 + pad;
          cy = p.sy - hh * 0.48;
        } else if (e.type === "observer") {
          hw = p.scale * 0.78 + pad;
          hh = p.scale * 0.78 + pad;
          cy = p.sy;
        } else {
          hw = p.scale * 1.12 + pad;
          hh = p.scale * 0.72 + pad;
          cy = p.sy - hh * 0.42;
        }

        if (Math.abs(tx - p.sx) <= hw && Math.abs(ty - cy) <= hh) {
          shotsHit++;
          hitSomething = true;
          e.hp--;
          e.hitFlash = 0.14;
          if (e.hp <= 0) {
            if (e.type === "corrupted_stick") {
              // Consciousness gun AWAKENS & FREES corrupted sticks instead of killing them!
              e.type = "awakened_stick";
              e.awakeTimer = 3.2;
              e.cheerSide = e.x >= pathCenter(e.z) ? 1 : -1;
              sticksAwakened++;
              sectorCleared++;
              score += 110;
              spawnDissolve(p.sx, cy, p.scale, ["#4dffb8", "#7afce8", "#ffffff", "#ffe88a"], 20);
              A.playAwaken();
              quipText = "¡Palito liberado y despierto! (" + sticksAwakened + "/" + MISSIONS[currentMissionIdx].count + ")";
              quipTimer = 1.7;
              killsSinceDrop++;
              if (killsSinceDrop >= nextDropThreshold) {
                killsSinceDrop = 0;
                nextDropThreshold = nextDropThreshold === 5 ? 7 : 5;
                spawnAmmoDropAt(e.x, e.z);
              }
            } else {
              handleEnemyKilled(e, p, cy);
            }
          } else {
            e.z += 1.2;
            spawnDissolve(p.sx, cy, p.scale * 0.5, ["#4dffb8", "#ffffff"], 10);
            A.playHit();
          }
          break;
        }
      }
    }

    if (ammo === 0 && reserve > 0) {
      startReload();
    } else if (ammo === 0 && reserve === 0) {
      quipText = "¡Sin munición! Recoge cartuchos en el camino.";
      quipTimer = 2.4;
    }
  }

  function update(dt) {
    time += dt;
    introFade = Math.min(1, introFade + dt * 4.5);
    if (state === "splash") {
      splashTimer += dt;
      if (splashTimer >= 2.8) {
        setGameState("title");
      }
      return;
    }

    if (glitchFlicker > 0) glitchFlicker = Math.max(0, glitchFlicker - dt);
    if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (fireAnim > 0) fireAnim = Math.max(0, fireAnim - dt);
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 7.2);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (dialogTimer > 0) dialogTimer = Math.max(0, dialogTimer - dt);
    if (quipTimer > 0) quipTimer = Math.max(0, quipTimer - dt);
    if (clueCardTimer > 0) clueCardTimer = Math.max(0, clueCardTimer - dt);

    if (grabAnim) {
      grabAnim.t += dt;
      if (grabAnim.t >= grabAnim.duration) grabAnim = null;
    }

    // Smooth spring-damped weapon sway & tracking
    const stiff = 160, damp = 18;
    gunVelX += ((aimX - gunX) * stiff - gunVelX * damp) * dt;
    gunVelY += ((aimY - gunY) * stiff - gunVelY * damp) * dt;
    gunX += gunVelX * dt;
    gunY += gunVelY * dt;

    // Twin-stick movement, camera yaw, crouch, power-up timers & partial aim assist
    if (state === "playing") {
      playElapsed += dt;
      if (shieldTimer > 0) shieldTimer = Math.max(0, shieldTimer - dt);
      if (speedTimer > 0) speedTimer = Math.max(0, speedTimer - dt);
      if (rapidTimer > 0) rapidTimer = Math.max(0, rapidTimer - dt);

      // Smooth crouch transition
      const targetCrouch = crouching ? 1 : 0;
      crouchLerp += (targetCrouch - crouchLerp) * Math.min(1, dt * 13);

      // Story beat at ~1:10 (70s): Bob & Leo's spaceship flies slowly overhead in the sky (no pause)
      if (!shipEvent.triggered && playElapsed >= 70) {
        shipEvent.triggered = true;
        shipEvent.active = true;
        shipEvent.t = 0;
        quipText = "¡La nave… Bob y Leo están ahí arriba!";
        quipTimer = 5.5;
        A.playClue();
      }
      if (shipEvent.active) {
        shipEvent.t += dt;
        if (shipEvent.t >= shipEvent.duration) {
          shipEvent.active = false;
        }
      }

      // LEFT buttons (◀ ▶) + keyboard A/D strafe (no backward movement, auto-walk only!)
      const speedMult = speedTimer > 0 ? 1.55 : 1.0;
      const moveX = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
      const targetStrafeVel = moveX * 5.4 * speedMult;
      strafeVel += (targetStrafeVel - strafeVel) * Math.min(1, dt * 14);
      playerStrafe = Math.max(-2.15, Math.min(2.15, playerStrafe + strafeVel * dt));

      // RIGHT FIRE stick: ~45% lower sensitivity, smooth look & aim!
      if (aimStickTouchId !== null) {
        const slow = lockedTarget ? 0.68 : 1.0;
        const smooth = Math.min(1, dt * 10);
        camYawPx = Math.max(-96, Math.min(96, camYawPx + aimStickX * 98 * slow * dt));
        const desiredAimX = Math.max(24, Math.min(W - 24, CENTER_AIM_X + aimStickX * 68));
        const desiredAimY = Math.max(24, Math.min(VIEW_H - 14, CENTER_AIM_Y + aimStickY * 58));
        aimX += (desiredAimX - aimX) * smooth;
        aimY += (desiredAimY - aimY) * smooth;
      } else if (isTouchDevice) {
        camYawPx += (0 - camYawPx) * Math.min(1, dt * 4.2);
        aimX += (CENTER_AIM_X - aimX) * Math.min(1, dt * 6.0);
        aimY += (CENTER_AIM_Y - aimY) * Math.min(1, dt * 6.0);
      } else {
        // Smoothed, lowered desktop mouse sensitivity
        const ms = Math.min(1, dt * 11);
        camYawPx += (mouseTargetYaw - camYawPx) * ms;
        aimX += (mouseTargetX - aimX) * ms;
        aimY += (mouseTargetY - aimY) * ms;
      }

      // Partial auto-lock (gentle magnetism when crosshair is near an enemy — player stays in control!)
      lockedTarget = findAimAssistTarget(94);
      if (lockedTarget) {
        const pullRate = ctrl.fire ? 6.8 : 3.8;
        const pull = Math.min(1, dt * pullRate);
        aimX += (lockedTarget.tx - aimX) * pull;
        aimY += (lockedTarget.ty - aimY) * pull;
      }

      // Repeat fire while double-tap holding FIRE joystick / clicking / Space
      const curFireRate = rapidTimer > 0 ? 0.105 : 0.21;
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
      if (ctrl.fire && fireCooldown <= 0) {
        fireCooldown = curFireRate;
        shootAt(aimX, aimY);
      }
    } else {
      strafeVel = 0;
      lockedTarget = null;
      crouchLerp = 0;
    }

    // Gentle camera banking into curves + responsive strafe lean
    const targetBank = -pathSlope(camZ) * 0.08 - strafeVel * 0.008;
    camBank += (targetBank - camBank) * Math.min(1, dt * 6);

    if (Math.random() < dt * 0.18) glitchFlicker = 0.06;

    // Forward progression is strictly smooth auto-walk (no backward walking!)
    const baseWalk = state === "playing" ? SECTORS[sectorIdx].speed : 2.8;
    const walkSpeed = state === "playing" ? baseWalk * (speedTimer > 0 ? 1.22 : 1.0) : baseWalk;
    camZ += walkSpeed * dt;

    if (state === "playing") {
      const absWalk = Math.abs(walkSpeed);
      if (absWalk > 0.2 && !(ctrl.down && camZ <= 0.01)) {
        stepPhase += dt * absWalk * 1.45;
        const half = Math.floor(stepPhase / Math.PI);
        if (half !== lastStepHalf) {
          lastStepHalf = half;
          A.playStep(half % 2 === 0);
        }
      }
    } else {
      stepPhase += dt * 2.6;
    }

    let maxZ = 0;
    for (let i = scenery.length - 1; i >= 0; i--) {
      if (scenery[i].z < camZ - 1.5) scenery.splice(i, 1);
      else if (scenery[i].z > maxZ) maxZ = scenery[i].z;
    }
    while (maxZ < camZ + 96) {
      maxZ += 2.2;
      spawnSceneryRow(maxZ);
    }

    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 240 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (state !== "playing") return;

    const reloadBtnEl = document.getElementById("btn-reload");
    if (reloading) {
      reloadTimer -= dt;
      if (reloadBtnEl) reloadBtnEl.textContent = Math.max(0, reloadTimer).toFixed(1) + "s";
      if (reloadTimer <= 0) {
        reloading = false;
        reloadTimer = 0;
        if (reserve > 0) {
          reserve--;
          ammo = MAX_AMMO;
        }
        if (reloadBtnEl) reloadBtnEl.textContent = "RELOAD";
      }
    } else if (reloadBtnEl && reloadBtnEl.textContent !== "RELOAD") {
      reloadBtnEl.textContent = "RELOAD";
    }

    if (cluesSpawned < CLUE_TEXTS.length && camZ >= nextClueZ) {
      spawnClueOnPath();
    }

    if (faceMoodTimer > 0) {
      faceMoodTimer -= dt;
      if (faceMoodTimer <= 0) faceMood = hp <= 2 ? "low" : "normal";
    } else if (hp > 2) {
      faceGlanceTimer -= dt;
      if (faceGlanceTimer <= 0) {
        faceGlanceTimer = 1.8 + Math.random() * 2.0;
        const r = Math.random();
        faceMood = r < 0.35 ? "left" : r < 0.7 ? "right" : "normal";
      }
    } else {
      faceMood = "low";
    }

    const sec = SECTORS[sectorIdx];
    if (sectorSpawned < sec.count) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnThreat();
        spawnTimer = sec.spawnRate * (0.8 + Math.random() * 0.4);
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.anim = (e.anim || 0) + dt;

      if (e.type === "glitch") {
        e.z += e.vz * dt;
        const targetX = pathCenter(e.z) + Math.sin(e.anim * 2.1 + (e.swayOffset || 0)) * 1.1;
        e.x += (targetX - e.x) * dt * 1.8;
        if (e.z <= camZ + 2.4) {
          const curCamX = pathCenter(camZ) + playerStrafe;
          enemies.splice(i, 1);
          sectorCleared++;
          if (Math.abs(e.x - curCamX) < 1.15) {
            damagePlayer("¡Un glitch te rasgó el esmoquin!");
          } else {
            score += 25;
            quipText = "¡Glitch esquivado!";
            quipTimer = 1.3;
          }
        }
      } else if (e.type === "observer") {
        const targetZ = camZ + e.hoverZ;
        if (e.z < targetZ) e.z += (targetZ - e.z) * Math.min(1, dt * 4.0);
        else e.z -= 1.8 * dt;
        e.x = pathCenter(e.z) + e.baseX + Math.sin(e.anim * 1.5) * 1.15;
        e.y = 1.85 + Math.sin(e.anim * 2.2) * 0.28;

        e.shootTimer -= dt;
        e.charging = e.shootTimer < 0.85;
        if (e.shootTimer <= 0) {
          e.shootTimer = Math.max(1.8, 2.65 - sectorIdx * 0.25) + Math.random() * 0.5;
          e.charging = false;
          const isHighOrb = Math.random() < 0.65;
          orbs.push({
            x: e.x,
            y: e.y,
            z: e.z - 0.5,
            targetX: pathCenter(camZ) + playerStrafe,
            targetY: isHighOrb ? 0.92 : 0.46,
            high: isHighOrb,
            speed: (MISSIONS[currentMissionIdx]?.orbSpeed) || 2.8,
            anim: 0
          });
        }
      } else if (e.type === "corrupted_stick") {
        e.z += e.vz * dt;
        e.x = pathCenter(e.z) + Math.sin(e.anim * 2.2 + e.swayOffset) * 1.45;
        if (e.z <= camZ + 2.3) {
          const curCamX = pathCenter(camZ) + playerStrafe;
          enemies.splice(i, 1);
          sectorCleared++;
          if (Math.abs(e.x - curCamX) < 1.05) {
            damagePlayer("¡Un palito corrompido chocó contigo!");
          } else {
            score += 20;
          }
        }
      } else if (e.type === "awakened_stick") {
        // Awakened stick cheers, glows turquoise, and steps joyfully beside the path!
        e.awakeTimer -= dt;
        e.x += (e.cheerSide || 1) * 1.4 * dt;
        e.y = Math.abs(Math.sin(time * 9 + e.anim)) * 0.25;
        if (e.awakeTimer <= 0 || e.z <= camZ + 1.0) {
          enemies.splice(i, 1);
        }
      } else if (e.type === "obstacle") {
        if (e.z <= camZ + 2.3) {
          const curCamX = pathCenter(camZ) + playerStrafe;
          enemies.splice(i, 1);
          sectorCleared++;
          if (Math.abs(e.x - curCamX) < 1.2) {
            damagePlayer("¡Chocaste con un tronco glitch!");
          } else {
            score += 25;
            quipText = "¡Tronco esquivado!";
            quipTimer = 1.3;
          }
        }
      } else {
        e.y = (e.type === "clue" ? 0.5 : 0.75) + Math.sin(time * 3.8 + e.bob) * 0.16;
        // Collect power-ups / pickups by walking right into them along the path!
        if (e.z <= camZ + 2.3) {
          const curCamX = pathCenter(camZ) + playerStrafe;
          if (Math.abs(e.x - curCamX) < 1.35) {
            const p = project(e.x, e.y, e.z) || { sx: W * 0.5, sy: VIEW_H * 0.6 };
            collectPickup(e, p.sx, p.sy);
            continue;
          }
        }
        if (e.z <= camZ + 1.2) enemies.splice(i, 1);
      }
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.anim += dt;
      o.z -= o.speed * dt;
      const aimAtX = o.targetX !== undefined ? o.targetX : pathCenter(camZ);
      o.x += (aimAtX - o.x) * dt * 0.9;
      const desiredY = o.targetY !== undefined ? o.targetY : 0.88;
      o.y += (desiredY - o.y) * dt * 0.9;
      if (o.z <= camZ + 1.8) {
        const curCamX = pathCenter(camZ) + playerStrafe;
        orbs.splice(i, 1);
        if (o.high && crouchLerp > 0.45) {
          score += 30;
          quipText = "¡Agachado! Orbe esquivado por arriba";
          quipTimer = 1.5;
        } else if (Math.abs(o.x - curCamX) < 1.05) {
          damagePlayer("¡Impacto de orbe observador!");
        } else {
          score += 25;
          quipText = "¡Orbe esquivado!";
          quipTimer = 1.3;
        }
      }
    }

    const activeHostiles = enemies.filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle" || e.type === "corrupted_stick").length;
    if (sectorSpawned >= sec.count && activeHostiles === 0 && orbs.length === 0) {
      // Unlock next mission and save progress in localStorage!
      if (currentMissionIdx + 1 > unlockedMission && currentMissionIdx + 1 < MISSIONS.length) {
        unlockedMission = currentMissionIdx + 1;
        saveUnlockedMission(unlockedMission);
      }
      setGameState("win");
      faceMood = "win";
      A.playSectorClear();
    }
  }

  // --- RENDERING (640x360 crisp 16-bit style) ---

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function wrapLines(text, maxChars) {
    const words = text.split(" ");
    const out = [];
    let cur = "";
    for (const w of words) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= maxChars) cur += " " + w;
      else {
        out.push(cur);
        cur = w;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function drawSky() {
    const bt = getBiomeT();
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON);
    skyGrad.addColorStop(0, bt > 0.5 ? "#0d5764" : "#0b5260");
    skyGrad.addColorStop(0.45, bt > 0.5 ? "#1b989e" : "#15909d");
    skyGrad.addColorStop(0.80, bt > 0.5 ? "#48decb" : "#2ed9d0");
    skyGrad.addColorStop(1, bt > 0.5 ? "#c8fae2" : "#85fff0");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HORIZON);

    // Radiant turquoise aura halo
    const auraPulse = 1 + Math.sin(time * 1.8) * 0.05;
    const auraX = W * 0.5 - Math.sin(camZ * 0.03) * 40;
    const auraY = HORIZON - 56;
    const aura = ctx.createRadialGradient(auraX, auraY, 12, auraX, auraY, 250 * auraPulse);
    aura.addColorStop(0, bt > 0.5 ? "rgba(248, 255, 236, 0.90)" : "rgba(218, 255, 250, 0.88)");
    aura.addColorStop(0.28, "rgba(92, 252, 232, 0.54)");
    aura.addColorStop(0.62, "rgba(32, 210, 204, 0.20)");
    aura.addColorStop(1, "rgba(11, 82, 96, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, HORIZON);

    // Soft 16-bit layered clouds
    ctx.fillStyle = "rgba(225, 255, 252, 0.36)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 140 - camZ * 3.0) % (W + 140) + (W + 140)) % (W + 140) - 70;
      const cy = 22 + (i % 3) * 28;
      ctx.fillRect(Math.floor(cx), cy, 62, 12);
      ctx.fillRect(Math.floor(cx) + 12, cy - 6, 38, 6);
      ctx.fillRect(Math.floor(cx) - 8, cy + 6, 76, 6);
    }

    // Fine simulation grid & scanlines
    ctx.fillStyle = "rgba(150, 255, 244, 0.08)";
    for (let y = 8; y < HORIZON; y += 10) ctx.fillRect(0, y, W, 1);
    const gridShift = (camZ * 6) % 48;
    for (let x = -48; x < W + 48; x += 48) ctx.fillRect(Math.floor(x - gridShift), 0, 1, HORIZON);

    // Story beat (~1:10): Bob & Leo's alien observers' spaceship flying slowly overhead
    if (shipEvent.active) {
      drawSpaceship();
    }

    // Horizon silhouette: forest treeline transitioning smoothly to rolling sand dunes
    if (bt < 0.72) {
      ctx.globalAlpha = Math.max(0, 1 - bt * 1.4);
      ctx.fillStyle = "#16504e";
      for (let x = 0; x < W; x += 10) {
        const h = 16 + Math.floor(Math.abs(Math.sin(x * 0.055 + camZ * 0.035)) * 22);
        ctx.fillRect(x, HORIZON - h, 10, h);
      }
      ctx.globalAlpha = 1;
    }
    if (bt > 0.22) {
      ctx.globalAlpha = Math.min(1, (bt - 0.22) * 1.35);
      ctx.fillStyle = "#9c875e";
      for (let x = 0; x < W; x += 8) {
        const duneH = 10 + Math.floor((Math.sin(x * 0.02 + camZ * 0.014) * 0.5 + 0.5) * 24);
        ctx.fillRect(x, HORIZON - duneH, 8, duneH);
      }
      ctx.fillStyle = "#c2a670";
      for (let x = 0; x < W; x += 8) {
        const duneH = 5 + Math.floor((Math.cos(x * 0.028 - camZ * 0.018) * 0.5 + 0.5) * 14);
        ctx.fillRect(x, HORIZON - duneH, 8, duneH);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSpaceship() {
    const p = Math.max(0, Math.min(1, shipEvent.t / shipEvent.duration));
    const sx = Math.floor(-100 + p * (W + 200));
    const sy = Math.floor(58 - Math.sin(p * Math.PI) * 10 + Math.sin(time * 2.0) * 2.0);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1.25, 1.25);
    ctx.translate(-sx, -sy);
    // Faint glowing turquoise exhaust wake behind the cruiser
    for (let i = 1; i <= 7; i++) {
      ctx.fillStyle = "rgba(92, 252, 232," + (0.28 - i * 0.035).toFixed(3) + ")";
      ctx.fillRect(sx - 38 - i * 11, sy + 5 + (i % 2), 10, 2);
      if (i <= 4) {
        ctx.fillStyle = "rgba(218, 255, 250," + (0.22 - i * 0.045).toFixed(3) + ")";
        ctx.fillRect(sx - 36 - i * 9, sy + 3, 7, 1);
      }
    }

    // Soft under-hull anti-gravity turquoise glow
    const glow = ctx.createRadialGradient(sx, sy + 11, 4, sx, sy + 11, 34);
    glow.addColorStop(0, "rgba(77, 255, 184, 0.55)");
    glow.addColorStop(0.55, "rgba(44, 230, 210, 0.18)");
    glow.addColorStop(1, "rgba(44, 230, 210, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 36, sy - 6, 72, 34);

    // Pixel-art alien observers' cruiser (2px crisp pixel grid)
    // Upper glowing observation glass dome (where Bob & Leo are)
    ctx.fillStyle = "#186b73";
    ctx.fillRect(sx - 16, sy - 10, 32, 10);
    ctx.fillStyle = "#36d9cc";
    ctx.fillRect(sx - 14, sy - 12, 28, 10);
    ctx.fillStyle = "#8fffe9";
    ctx.fillRect(sx - 10, sy - 13, 20, 4);
    ctx.fillStyle = "#e6fffb";
    ctx.fillRect(sx - 8, sy - 12, 8, 2);

    // Subtle tiny silhouettes of Bob (wooden stick head) & Leo inside the lit dome
    ctx.fillStyle = "#1a2a33";
    ctx.fillRect(sx - 6, sy - 9, 4, 6); // Bob
    ctx.fillRect(sx + 2, sy - 8, 4, 5); // Leo
    ctx.fillStyle = "#b87a42";
    ctx.fillRect(sx - 5, sy - 9, 2, 3); // Bob wooden head glint
    ctx.fillStyle = "#d9c2a3";
    ctx.fillRect(sx + 3, sy - 8, 2, 2); // Leo glint

    // Main brushed gunmetal saucer/cruiser hull
    ctx.fillStyle = "#7b95ad";
    ctx.fillRect(sx - 28, sy - 2, 56, 3);
    ctx.fillStyle = "#4a5f75";
    ctx.fillRect(sx - 38, sy + 1, 76, 5);
    ctx.fillStyle = "#2b3948";
    ctx.fillRect(sx - 32, sy + 6, 64, 4);
    ctx.fillStyle = "#16202b";
    ctx.fillRect(sx - 20, sy + 10, 40, 3);

    // Rear thruster nozzle glow
    ctx.fillStyle = "#4dffb8";
    ctx.fillRect(sx - 40, sy + 2, 4, 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx - 39, sy + 3, 2, 1);

    // Hull accent lights (blinking cyan + amber observer beacons)
    const blink = Math.floor(time * 5) % 2 === 0;
    ctx.fillStyle = blink ? "#4dffb8" : "#1c9c8c";
    ctx.fillRect(sx - 24, sy + 3, 4, 2);
    ctx.fillRect(sx - 8, sy + 3, 4, 2);
    ctx.fillRect(sx + 8, sy + 3, 4, 2);
    ctx.fillRect(sx + 24, sy + 3, 4, 2);
    ctx.fillStyle = blink ? "#ffd166" : "#a37b2c";
    ctx.fillRect(sx + 34, sy + 2, 3, 2);

    // Bottom anti-gravity emitter core
    ctx.fillStyle = "#4dffb8";
    ctx.fillRect(sx - 10, sy + 11, 20, 2);
    ctx.fillStyle = "#e8fff7";
    ctx.fillRect(sx - 5, sy + 11, 10, 1);
    ctx.restore();
  }

  function drawGround() {
    const camX = pathCenter(camZ) + playerStrafe;
    const focal = 296;
    const btNow = getBiomeT();
    const fogR = lerp(66, 156, btNow);
    const fogG = lerp(212, 228, btNow);
    const fogB = lerp(204, 198, btNow);
    const rowsToDraw = (state === "title" || state === "intro") ? groundH : (VIEW_H - HORIZON);

    const curCamH = getEffectiveCamH();
    for (let row = 0; row < rowsToDraw; row++) {
      const dy = row + 1;
      const dz = (curCamH * focal) / dy;
      const wz = camZ + dz;
      const pc = pathCenter(wz);
      const bt = getBiomeT(wz);
      const invBt = 1 - bt;
      const fog = Math.min(0.84, Math.max(0, (dz - 12) / 44));
      const invFog = 1 - fog;
      const invScale = dz / focal;
      const v = (Math.floor(wz * 14) & (TEX - 1)) * TEX;
      const simPulse = (Math.floor(wz * 0.5) % 8 === 0) ? 1 : 0;

      let idx = row * W;
      for (let x = 0; x < W; x++) {
        const wx = camX + (x - W * 0.5 + camYawPx) * invScale;
        const distFromPath = Math.abs(wx - pc);
        const u = Math.floor(wx * 14) & (TEX - 1);
        const ti = (v + u) * 3;

        let r, g, b;
        if (distFromPath < 1.95) {
          r = dirtTex[ti] * invBt + sandPathTex[ti] * bt;
          g = dirtTex[ti + 1] * invBt + sandPathTex[ti + 1] * bt;
          b = dirtTex[ti + 2] * invBt + sandPathTex[ti + 2] * bt;
          if (distFromPath > 1.65) {
            r *= 0.84; g *= 0.87; b *= 0.82;
          }
        } else {
          r = grassTex[ti] * invBt + desertTex[ti] * bt;
          g = grassTex[ti + 1] * invBt + desertTex[ti + 1] * bt;
          b = grassTex[ti + 2] * invBt + desertTex[ti + 2] * bt;
          if (simPulse && (Math.abs(Math.floor(wx)) % 4 === 0)) {
            g = Math.min(255, g + 20);
            b = Math.min(255, b + 24);
          }
        }

        const fr = (r * invFog + fogR * fog) | 0;
        const fg = (g * invFog + fogG * fog) | 0;
        const fb = (b * invFog + fogB * fog) | 0;
        groundU32[idx++] = (255 << 24) | (fb << 16) | (fg << 8) | fr;
      }
    }
    ctx.putImageData(groundImg, 0, HORIZON, 0, 0, W, rowsToDraw);
  }

  function drawWorldSprites() {
    const drawList = [];

    for (const sc of scenery) {
      const p = project(sc.x, 0, sc.z);
      if (!p || p.dz > 78 || p.sx < -220 || p.sx > W + 220) continue;
      drawList.push({ kind: "scenery", obj: sc, p });
    }
    for (const e of enemies) {
      const p = project(e.x, e.y, e.z);
      if (!p || p.dz > 68) continue;
      drawList.push({ kind: "enemy", obj: e, p });
    }
    for (const o of orbs) {
      const p = project(o.x, o.y, o.z);
      if (!p || p.dz > 68) continue;
      drawList.push({ kind: "orb", obj: o, p });
    }

    drawList.sort((a, b) => b.p.dz - a.p.dz);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, VIEW_H);
    ctx.clip();

    for (const item of drawList) {
      const { p } = item;
      if (item.kind === "scenery") {
        const sc = item.obj;
        if (sc.kind === "tree") {
          const spr = S.trees[sc.variant];
          const h = Math.min(VIEW_H * 1.15, p.scale * 5.8 * sc.scale);
          const w = h * (spr.width / spr.height);
          const topY = Math.max(-18, Math.floor(p.sy - h * 0.96));
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), topY, Math.ceil(w), Math.ceil(h));
        } else if (sc.kind === "cactus") {
          const spr = S.cactus[sc.variant];
          const h = Math.min(VIEW_H * 0.95, p.scale * 3.6 * sc.scale);
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.95), Math.ceil(w), Math.ceil(h));
        } else if (sc.kind === "rock") {
          const spr = S.desertRock;
          const h = p.scale * 1.35 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.9), Math.ceil(w), Math.ceil(h));
        } else {
          // Reduce near-grass height & fade alpha smoothly so foreground grass never obscures enemies
          if (p.dz < 2.6) continue;
          const spr = sc.kind === "dryShrub" ? S.dryShrub : S.grass[sc.variant];
          const nearAlpha = p.dz < 6.5 ? Math.max(0.18, (p.dz - 2.6) / 3.9) : 1.0;
          const h = Math.min(58, p.scale * 0.78 * sc.scale);
          const w = h * (spr.width / spr.height);
          ctx.globalAlpha = nearAlpha;
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.88), Math.ceil(w), Math.ceil(h));
          ctx.globalAlpha = 1;
        }
      } else if (item.kind === "enemy") {
        const e = item.obj;
        let spr, w, h, dx, dy;
        if (e.type === "corrupted_stick" || e.type === "awakened_stick") {
          const isAwake = e.type === "awakened_stick";
          h = Math.min(VIEW_H * 0.78, p.scale * 2.35);
          w = h * 0.52;
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.95);
          // Aura behind stick: glitchy crimson-purple when corrupted, warm glowing turquoise when awakened!
          const ag = ctx.createRadialGradient(p.sx, dy + h * 0.45, w * 0.15, p.sx, dy + h * 0.45, w * 1.1);
          ag.addColorStop(0, isAwake ? "rgba(77, 255, 184, 0.78)" : "rgba(255, 42, 110, 0.62)");
          ag.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(p.sx, dy + h * 0.45, w * 1.1, 0, Math.PI * 2);
          ctx.fill();
          // Ground shadow
          ctx.fillStyle = "rgba(12, 18, 16, 0.36)";
          ctx.fillRect(Math.floor(p.sx - w * 0.36), Math.floor(p.sy - 3), Math.ceil(w * 0.72), 6);
          // Draw smooth Stick character body
          drawSmoothStickBob(dx, dy, w, h);
          // Corrupted red-glitch visor/eyes vs happy glowing cyan eyes + cheer tag
          if (!isAwake) {
            const jx = (Math.floor(time * 18 + e.anim) % 2 === 0 ? 1 : -1);
            ctx.fillStyle = "#ff2a6d";
            ctx.fillRect(Math.floor(dx + w * 0.30 + jx), Math.floor(dy + h * 0.22), Math.max(3, Math.floor(w * 0.16)), Math.max(3, Math.floor(h * 0.05)));
            ctx.fillRect(Math.floor(dx + w * 0.56 + jx), Math.floor(dy + h * 0.22), Math.max(3, Math.floor(w * 0.16)), Math.max(3, Math.floor(h * 0.05)));
            ctx.fillStyle = "rgba(255, 42, 133, 0.30)";
            ctx.fillRect(dx + 2, dy + Math.floor(h * 0.38), w - 4, 3);
          } else {
            ctx.fillStyle = "#5effbd";
            ctx.font = "bold 10px monospace";
            ctx.textAlign = "center";
            ctx.fillText("¡DESPIERTO!", Math.floor(p.sx), Math.max(14, dy - 5));
          }
          continue;
        }
        if (e.type === "glitch") {
          spr = S.glitch[Math.floor(time * 8 + e.anim) % 2];
          h = p.scale * 2.25;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.95);
        } else if (e.type === "observer") {
          spr = S.observer[e.charging ? 1 : 0];
          h = p.scale * 1.65;
          w = h;
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          if (e.charging) {
            const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.15, p.sx, p.sy, w * 0.78);
            g.addColorStop(0, "rgba(232, 121, 249, 0.65)");
            g.addColorStop(1, "rgba(168, 85, 247, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, w * 0.78, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (e.type === "obstacle") {
          spr = S.obstacle;
          h = p.scale * 1.35;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.92);
        } else if (e.type === "ammo") {
          spr = S.ammoMag;
          h = p.scale * 1.1;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.1, p.sx, p.sy, w * 0.92);
          g.addColorStop(0, "rgba(46, 255, 224, 0.62)");
          g.addColorStop(1, "rgba(46, 255, 224, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, w * 0.92, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === "clue") {
          spr = S.cluePage;
          h = p.scale * 1.15;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.1, p.sx, p.sy, w * 0.95);
          g.addColorStop(0, "rgba(255, 232, 140, 0.65)");
          g.addColorStop(1, "rgba(255, 232, 140, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, w * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === "shield" || e.type === "speed" || e.type === "rapid") {
          spr = PWR_SPRITES[e.type];
          h = p.scale * 1.08;
          w = h;
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          const auraColor = e.type === "shield" ? "rgba(77, 255, 184, 0.52)" : e.type === "speed" ? "rgba(255, 209, 102, 0.52)" : "rgba(224, 102, 255, 0.52)";
          const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.1, p.sx, p.sy, w * 0.95);
          g.addColorStop(0, auraColor);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, w * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else {
          spr = S.heartFull;
          h = p.scale * 0.95;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          ctx.fillStyle = "rgba(77, 255, 184, 0.35)";
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, w * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }

        if (e.type === "glitch" || e.type === "obstacle") {
          ctx.fillStyle = "rgba(12, 18, 16, 0.36)";
          ctx.fillRect(Math.floor(p.sx - w * 0.38), Math.floor(p.sy - 3), Math.ceil(w * 0.76), 6);
        }

        ctx.drawImage(spr, dx, dy, Math.ceil(w), Math.ceil(h));

        const nearGrab = grabAnim && Math.hypot(grabAnim.tx - p.sx, grabAnim.ty - p.sy) < 90;
        const pwrLabels = { ammo: ["MUNICIÓN", "#5effeb"], clue: ["PISTA", "#ffe88a"], shield: ["ESCUDO", "#5effbd"], speed: ["VELOCIDAD", "#ffd166"], rapid: ["FUEGO RÁPIDO", "#f0abfc"], heart: ["+VIDA", "#ff7a7a"] };
        if (pwrLabels[e.type] && p.dz < 24 && !nearGrab) {
          ctx.fillStyle = pwrLabels[e.type][1];
          ctx.font = "bold 10px monospace";
          ctx.textAlign = "center";
          ctx.fillText(pwrLabels[e.type][0], Math.floor(p.sx), Math.floor(dy - 4));
        }

        if (e.hitFlash > 0) {
          ctx.fillStyle = "rgba(210, 255, 245, 0.65)";
          ctx.fillRect(dx, dy, Math.ceil(w), Math.ceil(h));
        }
      } else if (item.kind === "orb") {
        const o = item.obj;
        const spr = S.orb[Math.floor(time * 12 + o.anim) % 2];
        const sz = Math.min(64, Math.max(12, p.scale * 0.85));
        ctx.drawImage(spr, Math.floor(p.sx - sz * 0.5), Math.floor(p.sy - sz * 0.5), Math.ceil(sz), Math.ceil(sz));
      }
    }
    ctx.restore();
  }
  function drawBeamsAndParticles() {
    for (const b of beams) {
      const alpha = b.life / 0.12;
      ctx.strokeStyle = "rgba(44, 230, 210, " + (alpha * 0.85) + ")";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();

      ctx.strokeStyle = "rgba(232, 255, 247, " + alpha + ")";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    }

    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  // FIXED & ENLARGED: Stick Bob's Stretchy LEFT 4-Finger Wooden Hand (NO stray white square!)
  function drawStretchyLeftHand() {
    if (!grabAnim) return;
    const u = grabAnim.t / grabAnim.duration;
    // Smooth ease-out reach, brief hold, snappy retract
    const reach = u < 0.42
      ? 1 - Math.pow(1 - u / 0.42, 2)
      : u < 0.62
      ? 1.0
      : Math.max(0, 1 - Math.pow((u - 0.62) / 0.38, 1.6));
    const closed = u >= 0.40;

    // Origin tucked off-screen bottom-left so sleeve aligns seamlessly along the arm!
    const sx = 22, sy = VIEW_H + 18;
    const hx = lerp(sx + 24, grabAnim.tx, reach);
    const hy = lerp(sy - 20, grabAnim.ty, reach);
    const angle = Math.atan2(hy - sy, hx - sx);

    // 1. Thick articulated wooden stick arm stretching out cleanly
    ctx.lineCap = "round";
    ctx.strokeStyle = "#3f2610";
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();

    ctx.strokeStyle = stickBobWoodPattern || "#9c713f";
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();

    ctx.strokeStyle = "#b88a52";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 2, sy - 2); ctx.lineTo(hx - 2, hy - 2); ctx.stroke();

    // 2. Fitted angled black tuxedo sleeve + crisp white cuff aligned right along the arm (zero stray box!)
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);
    // Sleeve
    ctx.fillStyle = "#111319";
    ctx.fillRect(-10, -14, 54, 28);
    ctx.fillStyle = "#232732";
    ctx.fillRect(-6, -10, 48, 10);
    // Crisp white cuff wrapping cleanly around the wooden arm
    ctx.fillStyle = "#64748b";
    ctx.fillRect(42, -12, 14, 24);
    ctx.fillStyle = "#eef2f6";
    ctx.fillRect(44, -10, 10, 20);
    ctx.restore();

    // 3. Grabbed item held in Stick Bob's 4-finger wooden hand
    if (closed && grabAnim.sprite && grabAnim.label !== "FULL") {
      ctx.drawImage(grabAnim.sprite, Math.floor(hx - 16), Math.floor(hy - 18), 32, 36);
    }

    // 4. BIG, crystal-clear 4-finger left wooden hand (54x54!)
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle + Math.PI * 0.5);
    const handSpr = closed ? S.leftHandGrab : S.leftHandOpen;
    ctx.drawImage(handSpr, -27, -27, 54, 54);
    ctx.restore();

    // 5. Crisp floating pickup label (elevated with dark shadow so it never overlaps pickup text)
    if (grabAnim.label) {
      const lx = Math.floor(grabAnim.tx);
      const ly = Math.floor(grabAnim.ty - 46 - u * 20);
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#06161a";
      ctx.fillText(grabAnim.label, lx + 1, ly + 1);
      ctx.fillStyle = grabAnim.label === "FULL" ? "#ffb347" : "#5effeb";
      ctx.fillText(grabAnim.label, lx, ly);
    }
  }

  function drawFirstPersonWeapon() {
    const spr = fireAnim > 0 ? S.weaponFire : S.weaponIdle;
    const { baseX, baseY, normX } = getWeaponAnchor();
    const scale = 1.65;
    const drawW = Math.round(spr.width * scale);
    const drawH = Math.round(spr.height * scale);

    ctx.save();
    const pivotX = baseX + Math.round(74 * scale);
    const pivotY = baseY + Math.round(72 * scale);
    ctx.translate(pivotX, pivotY);
    ctx.rotate(normX * 0.18 - recoil * 0.09);
    ctx.drawImage(spr, -Math.round(74 * scale), -Math.round(72 * scale), drawW, drawH);
    ctx.restore();

    // Visible 3-second reload countdown bar
    if (reloading) {
      const pct = Math.max(0, Math.min(1, 1 - reloadTimer / RELOAD_TIME));
      const bx = W * 0.5 - 84, by = VIEW_H - 54;
      ctx.fillStyle = "rgba(8, 20, 24, 0.88)";
      ctx.fillRect(bx, by, 168, 22);
      ctx.strokeStyle = "#48fff0";
      ctx.strokeRect(bx + 0.5, by + 0.5, 167, 21);
      ctx.fillStyle = "#18a89e";
      ctx.fillRect(bx + 2, by + 2, Math.floor(164 * pct), 18);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("RECARGANDO " + reloadTimer.toFixed(1) + "s", W * 0.5, by + 15);
    }
  }

  function drawCrosshair() {
    if (state !== "playing") return;

    // Active turquoise shield energy bubble rim around viewport
    if (shieldTimer > 0) {
      const pulse = 0.24 + Math.sin(time * 7) * 0.08;
      const sg = ctx.createRadialGradient(W * 0.5, VIEW_H * 0.5, VIEW_H * 0.36, W * 0.5, VIEW_H * 0.5, W * 0.58);
      sg.addColorStop(0, "rgba(77, 255, 184, 0)");
      sg.addColorStop(0.82, "rgba(44, 230, 210, " + (pulse * 0.55).toFixed(3) + ")");
      sg.addColorStop(1, "rgba(122, 255, 223, " + pulse.toFixed(3) + ")");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, VIEW_H);
      ctx.strokeStyle = "rgba(122, 255, 223, 0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, W - 4, VIEW_H - 4);
      ctx.lineWidth = 1;
    }

    // Active status badges (top-left): CROUCH + active power-up timers
    let badgeY = 10;
    const drawBadge = (label, border, fg) => {
      ctx.fillStyle = "rgba(6, 18, 22, 0.78)";
      ctx.fillRect(10, badgeY, 118, 17);
      ctx.strokeStyle = border;
      ctx.strokeRect(10.5, badgeY + 0.5, 117, 16);
      ctx.fillStyle = fg;
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillText(label, 16, badgeY + 12);
      badgeY += 21;
    };
    if (crouchLerp > 0.45) drawBadge("AGACHADO [C]", "#4dffb8", "#9effeb");
    if (shieldTimer > 0) drawBadge("ESCUDO " + shieldTimer.toFixed(1) + "s", "#2ce6d2", "#5effeb");
    if (speedTimer > 0) drawBadge("VELOCIDAD " + speedTimer.toFixed(1) + "s", "#ffd166", "#ffe89e");
    if (rapidTimer > 0) drawBadge("FUEGO 2x " + rapidTimer.toFixed(1) + "s", "#e066ff", "#f5c2ff");

    // Subtle 16-bit partial auto-lock corner brackets when crosshair is near an enemy
    if (lockedTarget) {
      const pulse = Math.floor(Math.sin(time * 14) * 1.5);
      const x1 = Math.floor(lockedTarget.bx) - pulse;
      const y1 = Math.floor(lockedTarget.by) - pulse;
      const x2 = Math.floor(lockedTarget.bx + lockedTarget.bw) + pulse;
      const y2 = Math.floor(lockedTarget.by + lockedTarget.bh) + pulse;
      const br = Math.max(6, Math.min(12, Math.floor(lockedTarget.bw * 0.22)));

      ctx.fillStyle = "rgba(77, 255, 184, 0.92)";
      // Top-left bracket
      ctx.fillRect(x1, y1, br, 2);
      ctx.fillRect(x1, y1, 2, br);
      // Top-right bracket
      ctx.fillRect(x2 - br, y1, br, 2);
      ctx.fillRect(x2 - 2, y1, 2, br);
      // Bottom-left bracket
      ctx.fillRect(x1, y2 - 2, br, 2);
      ctx.fillRect(x1, y2 - br, 2, br);
      // Bottom-right bracket
      ctx.fillRect(x2 - br, y2 - 2, br, 2);
      ctx.fillRect(x2 - 2, y2 - br, 2, br);

      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(7, 18, 22, 0.72)";
      ctx.fillRect(Math.floor(lockedTarget.tx - 18), Math.max(6, y1 - 13), 36, 11);
      ctx.fillStyle = "#5effbd";
      ctx.fillText("LOCK", Math.floor(lockedTarget.tx), Math.max(14, y1 - 5));
    }

    const cx = Math.floor(aimX);
    const cy = Math.floor(aimY);
    if (cy >= HUD_Y) return;
    const isLocked = Boolean(lockedTarget);
    ctx.fillStyle = reloading ? "#ff9f43" : isLocked ? "#7affdf" : "#4dffb8";
    ctx.fillRect(cx - 10, cy - 1, 7, 2);
    ctx.fillRect(cx + 4, cy - 1, 7, 2);
    ctx.fillRect(cx - 1, cy - 10, 2, 7);
    ctx.fillRect(cx - 1, cy + 4, 2, 7);
    if (isLocked) {
      // Subtle diagonal lock ticks around crosshair
      ctx.fillRect(cx - 7, cy - 7, 2, 2);
      ctx.fillRect(cx + 5, cy - 7, 2, 2);
      ctx.fillRect(cx - 7, cy + 5, 2, 2);
      ctx.fillRect(cx + 5, cy + 5, 2, 2);
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }

  function drawHUD() {
    ctx.fillStyle = "#161920";
    ctx.fillRect(0, HUD_Y, W, H - HUD_Y);
    ctx.fillStyle = "#3c4654";
    ctx.fillRect(0, HUD_Y, W, 3);
    ctx.fillStyle = "#2ce6d2";
    ctx.fillRect(0, HUD_Y + 3, W, 1);

    // LEFT: 3 RED WOODEN HEARTS (half-heart precision, 6 hits total)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SALUD", 14, HUD_Y + 17);
    for (let i = 0; i < 3; i++) {
      const heartVal = hp - i * 2;
      const hSpr = heartVal >= 2 ? S.heartFull : heartVal === 1 ? S.heartHalf : S.heartEmpty;
      ctx.drawImage(hSpr, 12 + i * 36, HUD_Y + 22, 32, 28);
    }

    // LEFT-MID: TAPPABLE RELOAD BUTTON
    const lowAmmo = ammo <= 3 || reloading;
    ctx.fillStyle = reloading ? "#2b3d3c" : lowAmmo && Math.floor(time * 6) % 2 === 0 ? "#186b63" : "#1f2a33";
    ctx.fillRect(RELOAD_BTN.x, RELOAD_BTN.y, RELOAD_BTN.w, RELOAD_BTN.h);
    ctx.strokeStyle = reloading ? "#5effbd" : lowAmmo ? "#4dffb8" : "#4b5a6b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(RELOAD_BTN.x + 0.5, RELOAD_BTN.y + 0.5, RELOAD_BTN.w - 1, RELOAD_BTN.h - 1);
    ctx.lineWidth = 1;
    ctx.fillStyle = reloading ? "#5effbd" : "#e2f8f5";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(reloading ? "RECARGANDO" : "RELOAD [R]", RELOAD_BTN.x + RELOAD_BTN.w * 0.5, RELOAD_BTN.y + 22);

    // CENTER: STICK BOB (AGENTE B) DOOM PORTRAIT
    const faceBoxX = Math.floor(W * 0.5 - 26);
    const faceBoxY = HUD_Y + 6;
    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(faceBoxX - 3, faceBoxY - 1, 58, 52);
    ctx.strokeStyle = "#6e4a26";
    ctx.lineWidth = 2;
    ctx.strokeRect(faceBoxX - 2, faceBoxY, 56, 50);
    ctx.lineWidth = 1;
    // Sync smooth native-res HTML #hud-portrait overlay with mood (canvas fallback if image not ready)
    const hudPortraitEl = document.getElementById("hud-portrait");
    if (hudPortraitEl) {
      hudPortraitEl.classList.toggle("hurt", faceMood === "hurt" || faceMood === "low");
      hudPortraitEl.classList.toggle("shoot", faceMood === "shoot");
    } else {
      const faceSpr = S.paluFace[faceMood] || S.paluFace.normal;
      ctx.drawImage(faceSpr, faceBoxX + 2, faceBoxY + 2, 48, 46);
    }

    // RIGHT-MID: AMMO "19 | 2x" + crisp 19-round bar
    const ammoX = 362;
    ctx.fillStyle = ammo === 0 && reserve === 0 ? "#ff5c6c" : "#7afce8";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "left";
    ctx.fillText(ammo + " | " + reserve + "x", ammoX, HUD_Y + 22);

    ctx.fillStyle = "#1c232b";
    ctx.fillRect(ammoX, HUD_Y + 29, 134, 16);
    ctx.strokeStyle = "#3c4c5c";
    ctx.strokeRect(ammoX + 0.5, HUD_Y + 29.5, 133, 15);
    const fillW = reloading
      ? Math.floor(130 * (1 - reloadTimer / RELOAD_TIME))
      : Math.floor(130 * (ammo / MAX_AMMO));
    ctx.fillStyle = reloading ? "#ff9f43" : "#2ef5df";
    ctx.fillRect(ammoX + 2, HUD_Y + 31, fillW, 12);

    // FAR RIGHT: CLUES & SCORE
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe88a";
    ctx.font = "bold 12px monospace";
    ctx.fillText("PISTAS " + cluesFound + "/5", W - 14, HUD_Y + 22);
    ctx.fillStyle = "#7afce8";
    ctx.font = "bold 14px monospace";
    ctx.fillText(String(score).padStart(5, "0"), W - 14, HUD_Y + 44);
  }

  function drawIntroPanelArt(kind, x, y, w, h) {
    ctx.fillStyle = "#08181c";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#1d6e73";
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const cx = x + w * 0.5, cy = y + h * 0.5;
    if (kind === "ship") {
      ctx.fillStyle = "#262238";
      ctx.fillRect(cx - 70, cy - 14, 140, 28);
      ctx.fillStyle = "#483f66";
      ctx.fillRect(cx - 42, cy - 28, 84, 16);
      ctx.drawImage(S.observer[1], cx - 22, cy - 22, 44, 44);
      ctx.fillStyle = "#48fff0";
      ctx.fillRect(cx + 74, cy - 4, 28, 7);
    } else if (kind === "carved") {
      drawSmoothStickBob(cx - 42, cy - 46, 68, 92);
      ctx.fillStyle = "#b48750";
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "left";
      ctx.fillText("B", cx + 38, cy + 2);
      ctx.fillStyle = "#e2c799";
      ctx.font = "bold 10px monospace";
      ctx.fillText("«I love tree»", cx + 34, cy + 22);
    } else if (kind === "gun") {
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 68);
      g.addColorStop(0, "rgba(120, 255, 240, 0.85)");
      g.addColorStop(1, "rgba(12, 40, 44, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.drawImage(S.weaponFire, cx - 72, cy - 46, 138, 102);
    } else if (kind === "notebook") {
      ctx.drawImage(S.cluePage, cx - 74, cy - 38, 66, 74);
      ctx.fillStyle = "#22d3c5";
      ctx.fillRect(cx + 12, cy - 26, 78, 48);
      ctx.strokeStyle = "#ffffff";
      ctx.strokeRect(cx + 12.5, cy - 25.5, 77, 47);
      ctx.fillStyle = "#082024";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText("AGENTE", cx + 51, cy - 6);
      ctx.fillText("014 · B", cx + 51, cy + 12);
    } else if (kind === "search") {
      // Glowing Planeta 101 sphere + turquoise rings + Stick Bob silhouette
      const g = ctx.createRadialGradient(cx + 30, cy, 6, cx + 30, cy, 46);
      g.addColorStop(0, "#7afce8");
      g.addColorStop(0.5, "#199499");
      g.addColorStop(1, "rgba(8, 24, 28, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx + 30, cy, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#062026";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText("101", cx + 30, cy + 5);
      drawSmoothStickBob(cx - 74, cy - 44, 64, 86);
    } else {
      ctx.fillStyle = "#18949e";
      ctx.fillRect(x + 1, y + 1, w - 2, h * 0.45);
      ctx.fillStyle = "#2e5c1f";
      ctx.fillRect(x + 1, y + h * 0.45, w * 0.5, h * 0.55 - 1);
      ctx.fillStyle = "#c9a462";
      ctx.fillRect(x + w * 0.5, y + h * 0.45, w * 0.5 - 1, h * 0.55 - 1);
      ctx.drawImage(S.trees[0], x + 22, y + 12, 48, 76);
      ctx.drawImage(S.cactus[0], x + w - 68, y + 24, 38, 66);
      drawSmoothStickBob(cx - 28, y + 20, 56, 74);
    }
  }

  function drawOverlays() {
    // Mute / SFX+Music button top-right
    ctx.fillStyle = "rgba(15, 23, 30, 0.78)";
    ctx.fillRect(MUTE_BTN.x, MUTE_BTN.y, MUTE_BTN.w, MUTE_BTN.h);
    ctx.strokeStyle = "#2ce6d2";
    ctx.strokeRect(MUTE_BTN.x + 0.5, MUTE_BTN.y + 0.5, MUTE_BTN.w - 1, MUTE_BTN.h - 1);
    ctx.fillStyle = "#e2f8f5";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(A.isMuted() ? "OFF" : "SFX", MUTE_BTN.x + MUTE_BTN.w * 0.5, MUTE_BTN.y + 16);

    if (hurtFlash > 0) {
      ctx.fillStyle = "rgba(220, 30, 45, " + (hurtFlash * 0.62) + ")";
      ctx.fillRect(0, 0, W, VIEW_H);
    }

    if (glitchFlicker > 0) {
      const gy = Math.floor(Math.random() * (VIEW_H - 18));
      ctx.fillStyle = "rgba(44, 230, 210, 0.24)";
      ctx.fillRect(0, gy, W, 4);
      ctx.fillStyle = "rgba(217, 70, 239, 0.18)";
      ctx.fillRect(0, gy + 6, W, 3);
    }

    if (state === "playing" && bannerTimer > 0) {
      ctx.globalAlpha = Math.min(1, bannerTimer * 2);
      ctx.fillStyle = "rgba(10, 26, 30, 0.84)";
      ctx.fillRect(W * 0.5 - 170, 14, 340, 28);
      ctx.strokeStyle = "#4dffb8";
      ctx.strokeRect(W * 0.5 - 169.5, 14.5, 339, 27);
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, W * 0.5, 33);
      ctx.globalAlpha = 1;
    }

    // Notebook Clue Card overlay (crisp wrapped Spanish text)
    if (state === "playing" && clueCardTimer > 0 && clueCardText) {
      const lines = wrapLines(clueCardText, 58);
      const boxH = 34 + lines.length * 16;
      ctx.globalAlpha = Math.min(1, clueCardTimer * 2);
      ctx.fillStyle = "rgba(24, 20, 14, 0.92)";
      ctx.fillRect(36, 50, W - 72, boxH);
      ctx.strokeStyle = "#ffe88a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(36.5, 50.5, W - 73, boxH - 1);
      ctx.lineWidth = 1;
      ctx.drawImage(S.cluePage, 46, 58, 28, 32);
      ctx.fillStyle = "#ffe88a";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("CUADERNO DE BOB", 84, 67);
      ctx.fillStyle = "#f8f1dc";
      ctx.font = "11px monospace";
      lines.forEach((ln, i) => ctx.fillText(ln, 84, 83 + i * 16));
      ctx.globalAlpha = 1;
    } else if (state === "playing" && dialogTimer > 0 && dialogText) {
      // Story beat / Agent B radio transmission between sectors
      const lines = wrapLines(dialogText, 60);
      const boxH = 22 + lines.length * 16;
      ctx.globalAlpha = Math.min(1, dialogTimer * 1.8);
      ctx.fillStyle = "rgba(8, 22, 28, 0.88)";
      ctx.fillRect(42, 48, W - 84, boxH);
      ctx.strokeStyle = "#2ce6d2";
      ctx.strokeRect(42.5, 48.5, W - 85, boxH - 1);
      ctx.fillStyle = "#dffef9";
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      lines.forEach((ln, i) => ctx.fillText(ln, W * 0.5, 67 + i * 16));
      ctx.globalAlpha = 1;
    }

    if (state === "playing" && quipTimer > 0 && quipText) {
      ctx.fillStyle = "rgba(10, 14, 20, 0.78)";
      ctx.fillRect(W * 0.5 - 220, VIEW_H - 26, 440, 20);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(quipText, W * 0.5, VIEW_H - 12);
    }

    // --- INTRO STORY PANELS (6 panels, Capítulo 1: Agente B) ---
    if (state === "intro") {
      const panel = INTRO_PANELS[introIdx] || INTRO_PANELS[0];
      ctx.fillStyle = "rgba(5, 16, 20, 0.74)";
      ctx.fillRect(0, 0, W, H);

      ctx.globalAlpha = introFade;
      ctx.fillStyle = "rgba(10, 24, 30, 0.95)";
      ctx.fillRect(36, 24, W - 72, H - 48);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(37, 25, W - 74, H - 50);
      ctx.lineWidth = 1;

      // Skip button cleanly inside top-right of intro card
      ctx.fillStyle = "#19353c";
      ctx.fillRect(SKIP_BTN.x, SKIP_BTN.y, SKIP_BTN.w, SKIP_BTN.h);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(SKIP_BTN.x + 0.5, SKIP_BTN.y + 0.5, SKIP_BTN.w - 1, SKIP_BTN.h - 1);
      ctx.fillStyle = "#e2fffb";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("SALTAR »", SKIP_BTN.x + SKIP_BTN.w * 0.5, SKIP_BTN.y + 17);

      ctx.textAlign = "left";
      ctx.fillStyle = "#5effbd";
      ctx.font = "bold 19px monospace";
      ctx.fillText(panel.title, 58, 56);

      drawIntroPanelArt(panel.art, 58, 70, W - 116, 114);

      ctx.fillStyle = "#e8f4f2";
      ctx.font = "14px monospace";
      panel.lines.forEach((line, idx) => {
        ctx.fillText(line, 58, 212 + idx * 22);
      });

      const blink = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = blink ? "#7afce8" : "#3aaea6";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "right";
      ctx.fillText(
        (introIdx < INTRO_PANELS.length - 1 ? "Toca para continuar " : "Toca para iniciar misión ") +
        "(" + (introIdx + 1) + "/" + INTRO_PANELS.length + ")",
        W - 58, H - 38
      );
      ctx.globalAlpha = 1;
    }

    // --- TWISTED RABBIT STUDIOS OPENING SPLASH (2.8s, skippable) ---
    if (state === "splash") {
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.45, W * 0.65);
      bg.addColorStop(0, "#103238");
      bg.addColorStop(0.65, "#061418");
      bg.addColorStop(1, "#020709");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const fadeIn = Math.min(1, splashTimer / 0.55);
      const fadeOut = splashTimer > 2.3 ? Math.max(0, 1 - (splashTimer - 2.3) / 0.5) : 1;
      const alpha = fadeIn * fadeOut;
      const scale = 0.88 + fadeIn * 0.12;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (studioLogoImg.complete && studioLogoImg.naturalWidth > 0) {
        const lw = Math.floor(215 * scale);
        const lh = Math.floor(lw * (studioLogoImg.naturalHeight / studioLogoImg.naturalWidth));
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(studioLogoImg, Math.floor(W * 0.5 - lw * 0.5), Math.floor(H * 0.44 - lh * 0.5), lw, lh);
        ctx.imageSmoothingEnabled = false;
      } else {
        ctx.fillStyle = "#d9b45a";
        ctx.font = "bold 28px monospace";
        ctx.textAlign = "center";
        ctx.fillText("TWISTED RABBIT STUDIOS", W * 0.5, H * 0.45);
      }
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("PRESENTA", W * 0.5, H - 56);
      ctx.fillStyle = "rgba(180, 230, 224, 0.55)";
      ctx.font = "10px monospace";
      ctx.fillText("Toca para saltar", W * 0.5, H - 22);
      ctx.restore();
      return;
    }

    // --- UNIFIED TITLE SCREEN ("PALU: PLANETA 101X" / "Stick Bob — Agente B") ---
    if (state === "title") {
      ctx.fillStyle = "rgba(7, 22, 26, 0.48)";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(12, 26, 32, 0.92)";
      ctx.fillRect(46, 24, W - 92, H - 52);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(47, 25, W - 94, H - 54);
      ctx.lineWidth = 1;

      drawSmoothStickBob(68, 58, 114, 156);

      ctx.textAlign = "left";
      ctx.fillStyle = "#083033";
      ctx.font = "bold 30px monospace";
      ctx.fillText("PALU: PLANETA 101X", 204, 86);
      ctx.fillStyle = "#5effbd";
      ctx.fillText("PALU: PLANETA 101X", 202, 84);

      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 15px monospace";
      ctx.fillText("Stick Bob — Agente B", 202, 110);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "12px monospace";
      ctx.fillText("3 Misiones: El Bosque · El Desierto · La Horda", 202, 138);
      ctx.fillText("◀ ▶ (A/D): esquivar · ▼ (S/C): agacharse", 202, 158);
      ctx.fillText("FIRE: toca dispara · arrastra mira · 2x ráfaga", 202, 178);
      ctx.fillText("Recarga (3 s): RELOAD [R] · Power-ups en ruta", 202, 198);

      const pulse = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = pulse ? "#18a89e" : "#127a75";
      ctx.fillRect(202, 222, 310, 42);
      ctx.strokeStyle = "#7afce8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(202.5, 222.5, 309, 41);
      ctx.lineWidth = 1;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 17px monospace";
      ctx.textAlign = "center";
      ctx.fillText("ELEGIR MISIÓN", 202 + 155, 249);

      for (let i = 0; i < 3; i++) {
        ctx.drawImage(S.heartFull, 78 + i * 32, 228, 26, 23);
      }
    }

    // --- MISSION SELECT SCREEN (3 Unlockable Missions) ---
    if (state === "missions") {
      ctx.fillStyle = "rgba(6, 18, 22, 0.86)";
      ctx.fillRect(0, 0, W, H);

      ctx.textAlign = "center";
      ctx.fillStyle = "#5effbd";
      ctx.font = "bold 22px monospace";
      ctx.fillText("PALU: PLANETA 101X — MISIONES", W * 0.5, 42);
      ctx.fillStyle = "#94d9d2";
      ctx.font = "12px monospace";
      ctx.fillText("Stick Bob — Agente B · Toca una misión desbloqueada para jugar", W * 0.5, 62);

      const cardW = 180, cardH = 196, gap = 16;
      const startX = Math.floor((W - (cardW * 3 + gap * 2)) * 0.5);
      const cardY = 82;

      MISSIONS.forEach((m, i) => {
        const cx = startX + i * (cardW + gap);
        const locked = i > unlockedMission;
        const completed = i < unlockedMission;

        ctx.fillStyle = locked ? "rgba(18, 24, 30, 0.88)" : "rgba(12, 34, 40, 0.94)";
        ctx.fillRect(cx, cardY, cardW, cardH);
        ctx.strokeStyle = locked ? "#3b4854" : completed ? "#ffe88a" : "#4dffb8";
        ctx.lineWidth = locked ? 1.5 : 2;
        ctx.strokeRect(cx + 0.5, cardY + 0.5, cardW - 1, cardH - 1);
        ctx.lineWidth = 1;

        // Mini biome preview banner
        ctx.fillStyle = i === 0 ? "#166b66" : i === 1 ? "#8c6d3b" : "#3a224d";
        ctx.fillRect(cx + 8, cardY + 8, cardW - 16, 46);
        if (i === 0) {
          ctx.drawImage(S.trees[0], cx + 22, cardY + 10, 30, 42);
          ctx.drawImage(S.trees[1], cx + cardW - 52, cardY + 12, 28, 40);
        } else if (i === 1) {
          ctx.drawImage(S.cactus[0], cx + 26, cardY + 14, 24, 38);
          ctx.drawImage(S.cluePage, cx + cardW - 52, cardY + 20, 24, 28);
        } else {
          drawSmoothStickBob(cx + cardW * 0.5 - 16, cardY + 10, 32, 42);
        }

        ctx.textAlign = "center";
        ctx.fillStyle = locked ? "#64748b" : "#5effbd";
        ctx.font = "bold 12px monospace";
        ctx.fillText("MISIÓN " + (i + 1), cx + cardW * 0.5, cardY + 72);

        ctx.fillStyle = locked ? "#94a3b8" : "#ffffff";
        ctx.font = "bold 13px monospace";
        ctx.fillText(m.shortTitle.toUpperCase(), cx + cardW * 0.5, cardY + 90);

        ctx.fillStyle = locked ? "#64748b" : "#cbd5e1";
        ctx.font = "10px monospace";
        const glines = wrapLines(m.goalLabel, 24);
        glines.slice(0, 3).forEach((ln, li) => {
          ctx.fillText(ln, cx + cardW * 0.5, cardY + 112 + li * 13);
        });

        // Action button inside card
        ctx.fillStyle = locked ? "#25303a" : "#158f86";
        ctx.fillRect(cx + 16, cardY + cardH - 36, cardW - 32, 26);
        ctx.strokeStyle = locked ? "#475569" : "#7afce8";
        ctx.strokeRect(cx + 16.5, cardY + cardH - 35.5, cardW - 33, 25);
        ctx.fillStyle = locked ? "#94a3b8" : "#ffffff";
        ctx.font = "bold 11px monospace";
        ctx.fillText(locked ? "🔒 BLOQUEADA" : completed ? "★ JUGAR DE NUEVO" : "▶ JUGAR", cx + cardW * 0.5, cardY + cardH - 19);
      });

      // Bottom story intro replay button
      ctx.fillStyle = "#102d33";
      ctx.fillRect(W * 0.5 - 110, 294, 220, 30);
      ctx.strokeStyle = "#4dffb8";
      ctx.strokeRect(W * 0.5 - 109.5, 294.5, 219, 29);
      ctx.fillStyle = "#c8fff6";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("VER HISTORIA (INTRO)", W * 0.5, 313);
    }

    // --- MISSION COMPLETE / GAME OVER SCREEN ---
    if (state === "win" || state === "lose") {
      const m = MISSIONS[currentMissionIdx] || MISSIONS[0];
      ctx.fillStyle = "rgba(8, 14, 18, 0.78)";
      ctx.fillRect(0, 0, W, VIEW_H);

      ctx.fillStyle = "#121d24";
      ctx.fillRect(68, 24, W - 136, 252);
      ctx.strokeStyle = state === "win" ? "#5effbd" : "#ff4d5a";
      ctx.lineWidth = 2;
      ctx.strokeRect(69, 25, W - 138, 250);
      ctx.lineWidth = 1;

      ctx.textAlign = "center";
      ctx.fillStyle = state === "win" ? "#5effbd" : "#ff5c6c";
      ctx.font = "bold 22px monospace";
      ctx.fillText(state === "win" ? "¡" + m.title + " COMPLETADA!" : "AGENTE B CAÍDO", W * 0.5, 58);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "12px monospace";
      const msg = state === "win" ? m.storyAfter : "Volviste a ser leña. ¡Inténtalo de nuevo, Agente B!";
      const lines = wrapLines(msg, 56);
      lines.slice(0, 3).forEach((ln, li) => {
        ctx.fillText(ln, W * 0.5, 86 + li * 16);
      });

      const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 15px monospace";
      const extraStat = m.isHorde ? ("   LIBERADOS: " + sticksAwakened + "/" + m.count) : ("   PISTAS: " + cluesFound + "/5");
      ctx.fillText("PUNTOS: " + score + "   PRECISIÓN: " + acc + "%" + extraStat, W * 0.5, 152);

      // Primary button: Next Mission / Replay
      ctx.fillStyle = "#18a89e";
      ctx.fillRect(W * 0.5 - 126, 178, 252, 38);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(W * 0.5 - 125.5, 178.5, 251, 37);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px monospace";
      const btnLbl = state === "win" && currentMissionIdx < MISSIONS.length - 1
        ? "SIGUIENTE: MISIÓN " + (currentMissionIdx + 2)
        : state === "win"
        ? "VOLVER A MISIONES"
        : "REINTENTAR MISIÓN";
      ctx.fillText(btnLbl, W * 0.5, 202);

      // Secondary button: Mission Select
      ctx.fillStyle = "#162b33";
      ctx.fillRect(W * 0.5 - 96, 226, 192, 30);
      ctx.strokeStyle = "#4b7b7d";
      ctx.strokeRect(W * 0.5 - 95.5, 226.5, 191, 29);
      ctx.fillStyle = "#b8ece6";
      ctx.font = "bold 12px monospace";
      ctx.fillText("MENÚ DE MISIONES", W * 0.5, 245);
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    if (state === "playing" && Math.abs(camBank) > 0.0005) {
      ctx.translate(W * 0.5, VIEW_H * 0.5);
      ctx.rotate(camBank);
      ctx.translate(-W * 0.5, -VIEW_H * 0.5);
    }
    drawSky();
    drawGround();
    drawWorldSprites();
    drawBeamsAndParticles();
    if (state === "playing") {
      drawStretchyLeftHand();
      drawFirstPersonWeapon();
      drawCrosshair();
    }
    ctx.restore();

    if (state === "playing" || state === "win" || state === "lose") {
      drawHUD();
    }
    drawOverlays();
  }

  // --- INPUT HANDLING (iOS Safari Multi-Touch Hardened: ◀ ▼ ▶ + FIRE Stick + Desktop) ---
  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W, ((clientX - rect.left) / rect.width) * W)),
      y: Math.max(0, Math.min(H, ((clientY - rect.top) / rect.height) * H))
    };
  }

  function tryTapPickupAt(tx, ty) {
    const pad = isTouchDevice ? 26 : 18;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.type !== "ammo" && e.type !== "clue" && e.type !== "heart" && e.type !== "shield" && e.type !== "speed" && e.type !== "rapid") continue;
      const p = project(e.x, e.y, e.z);
      if (!p || p.dz <= 0.6 || p.dz >= 48) continue;
      const rad = Math.max(22, p.scale * 0.72) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        return collectPickup(e, p.sx, p.sy);
      }
    }
    return false;
  }

  function setCrouch(next) {
    crouching = Boolean(next);
    document.getElementById("btn-crouch")?.classList.toggle("active", crouching);
  }

  // Desktop mouse: lowered smooth look/aim sensitivity, left-click fires, right-click reloads
  canvas.addEventListener("mousemove", (e) => {
    if (isTouchDevice) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    mouseTargetX = CENTER_AIM_X + (pt.x - CENTER_AIM_X) * 0.78;
    mouseTargetY = Math.max(20, Math.min(VIEW_H - 6, CENTER_AIM_Y + (pt.y - CENTER_AIM_Y) * 0.78));
    const normX = (pt.x - CENTER_AIM_X) / (W * 0.5);
    mouseTargetYaw = Math.max(-56, Math.min(56, normX * 56));
  });

  canvas.addEventListener("mousedown", (e) => {
    if (isTouchDevice) return;
    if (e.button === 2) {
      startReload();
      return;
    }
    const pt = clientToCanvas(e.clientX, e.clientY);
    if (state !== "playing") {
      shootAt(pt.x, pt.y);
      return;
    }
    if (pt.y >= HUD_Y || (pt.x >= MUTE_BTN.x && pt.y <= MUTE_BTN.y + MUTE_BTN.h)) {
      shootAt(pt.x, pt.y);
      return;
    }
    if (tryTapPickupAt(pt.x, pt.y)) return;
    ctrl.fire = true;
    if (fireCooldown <= 0) {
      fireCooldown = rapidTimer > 0 ? 0.105 : 0.21;
      shootAt(aimX, aimY);
    }
  });

  window.addEventListener("mouseup", () => {
    ctrl.fire = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Touch on canvas: advances title/intro/end, mute/HUD reload, or taps pickups (NO aiming on canvas!)
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    isTouchDevice = true;
    A.ensure();
    for (const t of e.changedTouches) {
      const pt = clientToCanvas(t.clientX, t.clientY);
      if (state !== "playing") {
        shootAt(pt.x, pt.y);
        return;
      }
      if (
        (pt.x >= MUTE_BTN.x && pt.x <= MUTE_BTN.x + MUTE_BTN.w && pt.y >= MUTE_BTN.y && pt.y <= MUTE_BTN.y + MUTE_BTN.h) ||
        (pt.x >= RELOAD_BTN.x - 6 && pt.x <= RELOAD_BTN.x + RELOAD_BTN.w + 6 && pt.y >= RELOAD_BTN.y - 6 && pt.y <= RELOAD_BTN.y + RELOAD_BTN.h + 6)
      ) {
        shootAt(pt.x, pt.y);
        continue;
      }
      tryTapPickupAt(pt.x, pt.y);
    }
  }, { passive: false });

  canvas.addEventListener("touchmove", (e) => { e.preventDefault(); }, { passive: false });

  // 1. LEFT multi-touch buttons: ◀ (left), ▶ (right), ▼ (hold to crouch) — tracked per touch identifier!
  function bindMultiTouchButton(id, onStateChange) {
    const el = document.getElementById(id);
    if (!el) return;
    const activeTouchIds = new Set();
    let mouseDown = false;
    const sync = () => {
      const on = activeTouchIds.size > 0 || mouseDown;
      el.classList.toggle("active", on);
      onStateChange(on);
    };
    el.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      isTouchDevice = true;
      A.ensure();
      for (const t of e.changedTouches) activeTouchIds.add(t.identifier);
      sync();
    }, { passive: false });
    const onTouchRelease = (e) => {
      let changed = false;
      for (const t of e.changedTouches) {
        if (activeTouchIds.delete(t.identifier)) changed = true;
      }
      if (changed) {
        e.preventDefault();
        sync();
      }
    };
    el.addEventListener("touchend", onTouchRelease, { passive: false });
    el.addEventListener("touchcancel", onTouchRelease, { passive: false });
    document.addEventListener("touchend", onTouchRelease, { passive: false });
    document.addEventListener("touchcancel", onTouchRelease, { passive: false });
    el.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      A.ensure();
      mouseDown = true;
      sync();
    });
    const onMouseUp = () => { if (mouseDown) { mouseDown = false; sync(); } };
    el.addEventListener("mouseup", onMouseUp);
    el.addEventListener("mouseleave", onMouseUp);
    window.addEventListener("mouseup", onMouseUp);
  }

  bindMultiTouchButton("btn-left",   (on) => { ctrl.left = on; });
  bindMultiTouchButton("btn-right",  (on) => { ctrl.right = on; });
  bindMultiTouchButton("btn-crouch", (on) => { setCrouch(on); });

  // 2. RIGHT FIRE / AIM Stick (#joy-aim) — iOS Safari multi-touch hardened + friendly fallback!
  // - Plain tap on FIRE = fires a single shot
  // - Hold FIRE (without dragging > 10px) = fires continuously with soft aim assist
  // - Single touch + drag (> 10px) = looks/aims smoothly (no firing)
  // - Double-tap + hold (within 360ms) = fires continuously even while dragging to aim!
  const joyAimEl = document.getElementById("joy-aim");
  const joyAimKnob = document.getElementById("joy-aim-knob");
  let aimStartX = 0, aimStartY = 0;

  function updateAimStick(clientX, clientY) {
    if (!joyAimEl || !joyAimKnob) return;
    const rect = joyAimEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    aimStickX = dx / maxR;
    aimStickY = dy / maxR;
    joyAimKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    // Detect if thumb dragged past 10px from touchstart
    if (!aimStickMoved && Math.hypot(clientX - aimStartX, clientY - aimStartY) > 10) {
      aimStickMoved = true;
      // Single-touch drag switches to aim-only; double-tap hold stays firing!
      if (!aimStickDoubleTap) {
        ctrl.fire = false;
        joyAimEl.classList.remove("firing");
      }
    }
  }

  function resetAimStick() {
    aimStickTouchId = null;
    aimStickX = 0;
    aimStickY = 0;
    aimStickMoved = false;
    aimStickDoubleTap = false;
    ctrl.fire = false;
    joyAimEl?.classList.remove("aiming", "firing");
    if (joyAimKnob) joyAimKnob.style.transform = "translate(0px, 0px)";
  }

  if (joyAimEl) {
    joyAimEl.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      isTouchDevice = true;
      A.ensure();
      const t = e.changedTouches[0];
      if (!t) return;
      const now = performance.now();
      aimStickDoubleTap = (now - lastFireTapTs) <= 360;
      lastFireTapTs = now;
      aimStickTouchId = t.identifier;
      aimStartX = t.clientX;
      aimStartY = t.clientY;
      aimStickMoved = false;
      joyAimEl.classList.add("aiming", "firing");
      // Fallback: holding FIRE without drag fires immediately & continuously; dragging on single-touch switches to aim-only
      ctrl.fire = true;
      if (state === "playing" && fireCooldown <= 0) {
        fireCooldown = rapidTimer > 0 ? 0.105 : 0.21;
        shootAt(aimX, aimY);
      }
      updateAimStick(t.clientX, t.clientY);
    }, { passive: false });

    const findTrackedTouch = (touchList) => {
      if (aimStickTouchId === null) return null;
      for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === aimStickTouchId) return touchList[i];
      }
      return null;
    };

    const onAimMove = (e) => {
      const t = findTrackedTouch(e.touches) || findTrackedTouch(e.changedTouches);
      if (!t) return;
      e.preventDefault();
      updateAimStick(t.clientX, t.clientY);
    };

    const onAimEnd = (e) => {
      const t = findTrackedTouch(e.changedTouches);
      if (!t) return;
      e.preventDefault();
      resetAimStick();
    };

    joyAimEl.addEventListener("touchmove", onAimMove, { passive: false });
    joyAimEl.addEventListener("touchend", onAimEnd, { passive: false });
    joyAimEl.addEventListener("touchcancel", onAimEnd, { passive: false });
    document.addEventListener("touchmove", onAimMove, { passive: false });
    document.addEventListener("touchend", onAimEnd, { passive: false });
    document.addEventListener("touchcancel", onAimEnd, { passive: false });
  }

  // 3. RELOAD button (#btn-reload)
  const reloadBtn = document.getElementById("btn-reload");
  if (reloadBtn) {
    const doReload = (e) => {
      e.preventDefault();
      e.stopPropagation();
      A.ensure();
      reloadBtn.classList.add("active");
      startReload();
      setTimeout(() => reloadBtn.classList.remove("active"), 160);
    };
    reloadBtn.addEventListener("touchstart", doReload, { passive: false });
    reloadBtn.addEventListener("mousedown", doReload);
  }

  // Desktop keyboard controls: A/D or ◀/▶ strafe, S/▼/C/Ctrl hold crouch, Space fire, R reload (no W/▲ speed boost, no backward!)
  window.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "r" || k === "R") {
      startReload();
    } else if (k === "ArrowLeft" || k === "a" || k === "A") {
      ctrl.left = true;
    } else if (k === "ArrowRight" || k === "d" || k === "D") {
      ctrl.right = true;
    } else if (k === "ArrowDown" || k === "s" || k === "S" || k === "c" || k === "C" || k === "Control") {
      setCrouch(true);
    } else if (k === " " || k === "Enter") {
      e.preventDefault();
      if (state !== "playing") {
        if (state === "splash") {
          setGameState("title");
        } else if (state === "title") {
          setGameState("missions");
        } else if (state === "missions") {
          startMission(unlockedMission);
        } else if (state === "intro") {
          introIdx++;
          introFade = 0;
          if (introIdx >= INTRO_PANELS.length) startMission(currentMissionIdx);
        } else if (state === "win" && currentMissionIdx < MISSIONS.length - 1) {
          startMission(currentMissionIdx + 1);
        } else {
          startMission(currentMissionIdx);
        }
      } else if (k === " " && !ctrl.fire) {
        ctrl.fire = true;
        if (fireCooldown <= 0) {
          fireCooldown = rapidTimer > 0 ? 0.105 : 0.21;
          shootAt(aimX, aimY);
        }
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") ctrl.left = false;
    else if (k === "ArrowRight" || k === "d" || k === "D") ctrl.right = false;
    else if (k === "ArrowDown" || k === "s" || k === "S" || k === "c" || k === "C" || k === "Control") setCrouch(false);
    else if (k === " ") ctrl.fire = false;
  });

  const rotatePrompt = document.getElementById("rotate-prompt");
  const dismissRotate = document.getElementById("dismiss-rotate");
  if (dismissRotate && rotatePrompt) {
    dismissRotate.addEventListener("click", () => {
      rotatePrompt.classList.add("dismissed");
    });
  }

  // Headless verification & screenshot showcase helpers
  window.__paluDebug = {
    getState: () => ({
      state, hp, ammo, reserve, reloading, reloadTimer, crouching, crouchLerp,
      ctrlLeft: ctrl.left, ctrlRight: ctrl.right, ctrlFire: ctrl.fire,
      aimStickX, aimStickY, aimStickDoubleTap, camYawPx, playerStrafe, camZ, score
    }),
    startPlaying: () => { startMission(0); render(); },
    showcaseSplash: () => {
      setGameState("splash");
      splashTimer = 1.1;
      render();
    },
    showcaseMissions: () => {
      unlockedMission = 2;
      setGameState("missions");
      render();
    },
    showcaseMission3: () => {
      unlockedMission = 2;
      startMission(2);
      biomeOverride = 0.42;
      initScenery();
      hp = 6;
      ammo = 16;
      reserve = 2;
      dialogTimer = 0;
      bannerTimer = 2.0;
      sticksAwakened = 7;
      enemies = [
        { type: "corrupted_stick", x: pathCenter(camZ + 10.5) - 0.8, y: 0, z: camZ + 10.5, vz: 0, swayOffset: 0, hp: 2, maxHp: 2, hitFlash: 0, anim: 0.3 },
        { type: "corrupted_stick", x: pathCenter(camZ + 13.5) + 0.9, y: 0, z: camZ + 13.5, vz: 0, swayOffset: 1, hp: 2, maxHp: 2, hitFlash: 0, anim: 0.7 },
        { type: "corrupted_stick", x: pathCenter(camZ + 16.5) - 0.1, y: 0, z: camZ + 16.5, vz: 0, swayOffset: 2, hp: 2, maxHp: 2, hitFlash: 0, anim: 1.2 },
        { type: "awakened_stick", x: pathCenter(camZ + 8.5) + 1.55, y: 0.18, z: camZ + 8.5, awakeTimer: 2.5, cheerSide: 1, anim: 0.4 }
      ];
      aimX = CENTER_AIM_X - 24; aimY = CENTER_AIM_Y; gunX = aimX; gunY = aimY;
      fireAnim = 0.11;
      const anchor = getWeaponAnchor();
      beams = [{ x1: anchor.baseX + 20, y1: anchor.baseY + 36, x2: aimX, y2: aimY, life: 0.10 }];
      quipText = "¡Palito liberado y despierto! (7/16)";
      quipTimer = 3.0;
      render();
    },
    showcaseBotones: () => {
      startGame();
      biomeOverride = 0.0;
      initScenery();
      hp = 6;
      ammo = 17;
      reserve = 2;
      dialogTimer = 0;
      bannerTimer = 0;
      setCrouch(true);
      crouchLerp = 1.0;
      camYawPx = 12;
      const orbZ = camZ + 4.3;
      orbs = [
        { x: pathCenter(orbZ) + 0.08, y: 1.0, z: orbZ, targetX: pathCenter(camZ), targetY: 0.96, high: true, speed: 3.6, anim: 0.3 }
      ];
      enemies = [
        { type: "observer", x: pathCenter(camZ + 14.5) + 0.25, y: 1.9, z: camZ + 14.5, hoverZ: 14.5, baseX: 0.25, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 1.4, charging: false, anim: 0 },
        { type: "glitch", x: pathCenter(camZ + 11.5) - 0.9, y: 0, z: camZ + 11.5, vz: 0, hp: 2, maxHp: 2, hitFlash: 0, anim: 0.2 }
      ];
      aimX = CENTER_AIM_X + 10; aimY = CENTER_AIM_Y; gunX = aimX; gunY = aimY;
      quipText = "◀ ▶ esquivar · ▼ agacharse · FIRE mirar / 2x ráfaga";
      quipTimer = 3.0;
      render();
    }
  };

  initScenery();
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
