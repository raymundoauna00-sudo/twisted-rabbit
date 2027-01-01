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

  // Lively, smooth auto-walk across 3 sectors (Forest -> Drying Edge -> Desert)
  const SECTORS = [
    { name: "SECTOR 1: BOSQUE 101X", count: 8, spawnRate: 2.15, speed: 5.2 },
    { name: "SECTOR 2: FRONTERA SECA", count: 11, spawnRate: 1.85, speed: 5.8 },
    { name: "SECTOR 3: DESIERTO 101X", count: 13, spawnRate: 1.65, speed: 6.4 }
  ];

  function pathCenter(z) {
    return Math.sin(z * 0.046) * 3.2 + Math.sin(z * 0.019) * 1.8;
  }
  function pathSlope(z) {
    return Math.cos(z * 0.046) * 3.2 * 0.046 + Math.cos(z * 0.019) * 1.8 * 0.019;
  }

  let biomeOverride = null;
  function getBiomeT(zVal) {
    if (biomeOverride !== null) return biomeOverride;
    const z = zVal === undefined ? camZ : zVal;
    return Math.max(0, Math.min(1, (z - 55) / 180));
  }

  // Game State
  let state = "title"; // "title" | "intro" | "playing" | "win" | "lose"
  let introIdx = 0;
  let introFade = 0;
  let time = 0;
  let camZ = 0;
  let camBank = 0;
  let playerStrafe = 0;
  let strafeVel = 0;
  let fireCooldown = 0;
  let aimTouchId = null;
  const ctrl = { left: false, right: false, up: false, down: false, fire: false };
  let stepPhase = 0;

  function setGameState(next) {
    state = next;
    document.body.classList.toggle("playing", state === "playing");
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

  // Smooth spring-damped aim & weapon state
  let aimX = W * 0.45;
  let aimY = VIEW_H * 0.48;
  let gunX = W * 0.45;
  let gunY = VIEW_H * 0.48;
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
    sectorIdx = 0;
    sectorSpawned = 0;
    sectorCleared = 0;
    spawnTimer = 1.0;
    bannerText = SECTORS[0].name;
    bannerTimer = 2.6;
    dialogText = SECTOR_DIALOGS[0];
    dialogTimer = 4.4;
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
    initScenery();
  }

  function beginIntro() {
    A.ensure();
    introIdx = 0;
    introFade = 0;
    setGameState("intro");
    A.playUi();
  }

  function startGame() {
    A.ensure();
    resetGame();
    setGameState("playing");
    A.playSectorClear();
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

    if (hp <= MAX_HP - 2 && Math.random() < 0.14 && !enemies.some(e => e.type === "heart")) {
      enemies.push({
        type: "heart",
        x: pc + (Math.random() - 0.5) * 2.8,
        y: 0.9,
        z: camZ + 35,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
    }

    if (r < 0.44) {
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

  function project(wx, wy, wz) {
    const dz = wz - camZ;
    if (dz <= 0.6) return null;
    const camX = pathCenter(camZ) + playerStrafe;
    const focal = 296; // Scaled cleanly for 640x360
    const scale = focal / dz;
    const bobX = Math.cos(stepPhase * 0.5) * 2.6;
    const bobY = Math.sin(stepPhase) * 3.0;
    const sx = W * 0.5 + (wx - camX) * scale + bobX;
    const sy = HORIZON + (CAM_H - wy) * scale + bobY;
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
    hp = Math.max(0, hp - 1);
    hurtFlash = 0.52;
    invulnTimer = 0.85;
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
    const baseY = VIEW_H - 142 + normY * 22 + bobY + recoil * 16 + reloadDip;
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
    A.playDissolve();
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

  function shootAt(tx, ty) {
    A.ensure();

    if (tx >= MUTE_BTN.x && tx <= MUTE_BTN.x + MUTE_BTN.w && ty >= MUTE_BTN.y && ty <= MUTE_BTN.y + MUTE_BTN.h) {
      A.toggleMute();
      return;
    }

    if (state === "title") {
      beginIntro();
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
      if (ty > 210 && ty < 290) startGame();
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

    // FIRST: Check tappable pickups (ammo magazine, notebook clue, wooden heart)
    const pickups = enemies
      .filter(e => e.type === "ammo" || e.type === "clue" || e.type === "heart")
      .map(e => ({ e, p: project(e.x, e.y, e.z) }))
      .filter(it => it.p && it.p.dz > 1.0 && it.p.dz < 52)
      .sort((a, b) => a.p.dz - b.p.dz);

    for (const item of pickups) {
      const { e, p } = item;
      const rad = Math.max(24, p.scale * 0.72) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        if (e.type === "ammo") {
          if (reserve >= MAX_RESERVE) {
            triggerStretchyGrab(p.sx, p.sy, S.ammoMag, "FULL");
            quipText = "Reserva llena (FULL — máximo 2x).";
            quipTimer = 1.8;
          } else {
            reserve++;
            score += 50;
            triggerStretchyGrab(p.sx, p.sy, S.ammoMag, "+1 CARTUCHO");
            quipText = "¡+1 cartucho recogido! (" + ammo + " | " + reserve + "x)";
            quipTimer = 1.9;
            enemies.splice(enemies.indexOf(e), 1);
            if (ammo === 0 && !reloading) startReload();
          }
          return;
        }
        if (e.type === "clue") {
          cluesFound = Math.min(CLUE_TEXTS.length, cluesFound + 1);
          score += 120;
          triggerStretchyGrab(p.sx, p.sy, S.cluePage, "¡PISTA!");
          clueCardText = CLUE_TEXTS[e.clueIdx] || CLUE_TEXTS[cluesFound - 1];
          clueCardTimer = 4.8;
          A.playClue();
          enemies.splice(enemies.indexOf(e), 1);
          return;
        }
        if (e.type === "heart") {
          hp = Math.min(MAX_HP, hp + 2);
          score += 75;
          triggerStretchyGrab(p.sx, p.sy, S.heartFull, "+1 CORAZÓN");
          quipText = "¡+1 corazón de madera restaurado!";
          quipTimer = 1.8;
          A.playHeal();
          enemies.splice(enemies.indexOf(e), 1);
          return;
        }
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
        .filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle")
        .map(e => ({ e, p: project(e.x, e.y, e.z) }))
        .filter(it => it.p && it.p.dz > 1.2 && it.p.dz < 56)
        .sort((a, b) => a.p.dz - b.p.dz);

      for (const item of sorted) {
        const { e, p } = item;
        let hw, hh, cy;
        if (e.type === "glitch") {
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
            handleEnemyKilled(e, p, cy);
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

    // Sideways strafe/dodge within the path (-2.15 .. +2.15)
    if (state === "playing") {
      const moveDir = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
      const targetStrafeVel = moveDir * 5.2;
      strafeVel += (targetStrafeVel - strafeVel) * Math.min(1, dt * 14);
      playerStrafe = Math.max(-2.15, Math.min(2.15, playerStrafe + strafeVel * dt));

      // Repeat fire while holding FIRE button / Space / mouse
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
      if (ctrl.fire && fireCooldown <= 0) {
        fireCooldown = 0.21;
        shootAt(aimX, aimY);
      }
    } else {
      strafeVel = 0;
    }

    // Gentle camera banking into curves + responsive strafe lean
    const targetBank = -pathSlope(camZ) * 0.08 - strafeVel * 0.008;
    camBank += (targetBank - camBank) * Math.min(1, dt * 6);

    if (Math.random() < dt * 0.18) glitchFlicker = 0.06;

    const baseWalk = state === "playing" ? SECTORS[sectorIdx].speed : 2.8;
    let walkSpeed = baseWalk;
    if (state === "playing") {
      if (ctrl.up && !ctrl.down) walkSpeed = baseWalk * 1.65;
      else if (ctrl.down && !ctrl.up) walkSpeed = -baseWalk * 0.72;
    }
    camZ = Math.max(0, camZ + walkSpeed * dt);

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

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        if (reserve > 0) {
          reserve--;
          ammo = MAX_AMMO;
        }
      }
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
          orbs.push({
            x: e.x,
            y: e.y,
            z: e.z - 0.5,
            targetX: pathCenter(camZ) + playerStrafe,
            speed: 3.6 + sectorIdx * 0.45,
            anim: 0
          });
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
        if (e.z <= camZ + 1.2) enemies.splice(i, 1);
      }
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.anim += dt;
      o.z -= o.speed * dt;
      const aimAtX = o.targetX !== undefined ? o.targetX : pathCenter(camZ);
      o.x += (aimAtX - o.x) * dt * 0.9;
      o.y += (CAM_H + 0.1 - o.y) * dt * 0.65;
      if (o.z <= camZ + 1.8) {
        const curCamX = pathCenter(camZ) + playerStrafe;
        orbs.splice(i, 1);
        if (Math.abs(o.x - curCamX) < 1.05) {
          damagePlayer("¡Impacto de orbe observador!");
        } else {
          score += 25;
          quipText = "¡Orbe esquivado!";
          quipTimer = 1.3;
        }
      }
    }

    const activeHostiles = enemies.filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle").length;
    if (sectorSpawned >= sec.count && activeHostiles === 0 && orbs.length === 0) {
      if (sectorIdx < SECTORS.length - 1) {
        sectorIdx++;
        sectorSpawned = 0;
        sectorCleared = 0;
        spawnTimer = 1.8;
        bannerText = SECTORS[sectorIdx].name;
        bannerTimer = 2.8;
        dialogText = SECTOR_DIALOGS[sectorIdx];
        dialogTimer = 4.6;
        A.playSectorClear();
      } else {
        setGameState("win");
        faceMood = "win";
        A.playSectorClear();
      }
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

  function drawGround() {
    const camX = pathCenter(camZ) + playerStrafe;
    const focal = 296;
    const btNow = getBiomeT();
    const fogR = lerp(66, 156, btNow);
    const fogG = lerp(212, 228, btNow);
    const fogB = lerp(204, 198, btNow);
    const rowsToDraw = (state === "title" || state === "intro") ? groundH : (VIEW_H - HORIZON);

    for (let row = 0; row < rowsToDraw; row++) {
      const dy = row + 1;
      const dz = (CAM_H * focal) / dy;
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
        const wx = camX + (x - W * 0.5) * invScale;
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

    for (const item of drawList) {
      const { p } = item;
      if (item.kind === "scenery") {
        const sc = item.obj;
        if (sc.kind === "tree") {
          const spr = S.trees[sc.variant];
          const h = p.scale * 6.4 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.96), Math.ceil(w), Math.ceil(h));
        } else if (sc.kind === "cactus") {
          const spr = S.cactus[sc.variant];
          const h = p.scale * 3.8 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.95), Math.ceil(w), Math.ceil(h));
        } else if (sc.kind === "rock") {
          const spr = S.desertRock;
          const h = p.scale * 1.45 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.9), Math.ceil(w), Math.ceil(h));
        } else {
          const spr = sc.kind === "dryShrub" ? S.dryShrub : S.grass[sc.variant];
          const h = p.scale * 1.2 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.9), Math.ceil(w), Math.ceil(h));
        }
      } else if (item.kind === "enemy") {
        const e = item.obj;
        let spr, w, h, dx, dy;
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
        if ((e.type === "ammo" || e.type === "clue") && p.dz < 24 && !nearGrab) {
          ctx.fillStyle = e.type === "ammo" ? "#5effeb" : "#ffe88a";
          ctx.font = "bold 11px monospace";
          ctx.textAlign = "center";
          ctx.fillText(e.type === "ammo" ? "MUNICIÓN" : "PISTA", Math.floor(p.sx), Math.floor(dy - 5));
        }

        if (e.hitFlash > 0) {
          ctx.fillStyle = "rgba(210, 255, 245, 0.65)";
          ctx.fillRect(dx, dy, Math.ceil(w), Math.ceil(h));
        }
      } else if (item.kind === "orb") {
        const o = item.obj;
        const spr = S.orb[Math.floor(time * 12 + o.anim) % 2];
        const sz = Math.max(12, p.scale * 0.9);
        ctx.drawImage(spr, Math.floor(p.sx - sz * 0.5), Math.floor(p.sy - sz * 0.5), Math.ceil(sz), Math.ceil(sz));
      }
    }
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

    ctx.strokeStyle = "#9c713f";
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
    const cx = Math.floor(aimX);
    const cy = Math.floor(aimY);
    if (cy >= HUD_Y) return;
    ctx.fillStyle = reloading ? "#ff9f43" : "#4dffb8";
    ctx.fillRect(cx - 10, cy - 1, 7, 2);
    ctx.fillRect(cx + 4, cy - 1, 7, 2);
    ctx.fillRect(cx - 1, cy - 10, 2, 7);
    ctx.fillRect(cx - 1, cy + 4, 2, 7);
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
    const faceSpr = S.paluFace[faceMood] || S.paluFace.normal;
    ctx.drawImage(faceSpr, faceBoxX + 2, faceBoxY + 2, 48, 46);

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
      ctx.drawImage(S.paluFull, cx - 42, cy - 46, 68, 92);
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
      ctx.drawImage(S.paluFull, cx - 74, cy - 44, 64, 86);
    } else {
      ctx.fillStyle = "#18949e";
      ctx.fillRect(x + 1, y + 1, w - 2, h * 0.45);
      ctx.fillStyle = "#2e5c1f";
      ctx.fillRect(x + 1, y + h * 0.45, w * 0.5, h * 0.55 - 1);
      ctx.fillStyle = "#c9a462";
      ctx.fillRect(x + w * 0.5, y + h * 0.45, w * 0.5 - 1, h * 0.55 - 1);
      ctx.drawImage(S.trees[0], x + 22, y + 12, 48, 76);
      ctx.drawImage(S.cactus[0], x + w - 68, y + 24, 38, 66);
      ctx.drawImage(S.paluFull, cx - 28, y + 20, 56, 74);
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

    // --- TITLE SCREEN ---
    if (state === "title") {
      ctx.fillStyle = "rgba(7, 22, 26, 0.45)";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(12, 26, 32, 0.90)";
      ctx.fillRect(54, 28, W - 108, H - 56);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(55, 29, W - 110, H - 58);
      ctx.lineWidth = 1;

      ctx.drawImage(S.paluFull, 78, 66, 114, 152);

      ctx.textAlign = "left";
      ctx.fillStyle = "#083033";
      ctx.font = "bold 36px monospace";
      ctx.fillText("STICK BOB", 220, 96);
      ctx.fillStyle = "#5effbd";
      ctx.fillText("STICK BOB", 218, 94);

      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 16px monospace";
      ctx.fillText("AGENTE B · PLANETA 101X", 218, 120);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "12px monospace";
      ctx.fillText("Capítulo 1: Parte de la historia de LEO", 218, 148);
      ctx.fillText("Arrastra para apuntar · Botón FIRE dispara", 218, 168);
      ctx.fillText("Flechas ◀ ▶ ▲ ▼ (o WASD): mover y esquivar", 218, 188);
      ctx.fillText("Recarga (3 s): botón RELOAD o [R] (19 | 2x)", 218, 208);

      const pulse = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = pulse ? "#18a89e" : "#127a75";
      ctx.fillRect(218, 232, 300, 42);
      ctx.strokeStyle = "#7afce8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(218.5, 232.5, 299, 41);
      ctx.lineWidth = 1;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 18px monospace";
      ctx.textAlign = "center";
      ctx.fillText("TOCA PARA EMPEZAR", 218 + 150, 259);

      for (let i = 0; i < 3; i++) {
        ctx.drawImage(S.heartFull, 88 + i * 32, 238, 26, 23);
      }
    }

    // --- WIN / LOSE SCREEN ---
    if (state === "win" || state === "lose") {
      ctx.fillStyle = "rgba(8, 14, 18, 0.74)";
      ctx.fillRect(0, 0, W, VIEW_H);

      ctx.fillStyle = "#121d24";
      ctx.fillRect(86, 36, W - 172, 230);
      ctx.strokeStyle = state === "win" ? "#5effbd" : "#ff4d5a";
      ctx.lineWidth = 2;
      ctx.strokeRect(87, 37, W - 174, 228);
      ctx.lineWidth = 1;

      ctx.textAlign = "center";
      ctx.fillStyle = state === "win" ? "#5effbd" : "#ff5c6c";
      ctx.font = "bold 24px monospace";
      ctx.fillText(state === "win" ? "¡MISIÓN COMPLETADA!" : "AGENTE B CAÍDO", W * 0.5, 76);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "13px monospace";
      const sub = state === "win"
        ? "Stick Bob cruzó del bosque al desierto rumbo al Planeta 101."
        : "Volviste a ser leña. Los observadores sonríen.";
      ctx.fillText(sub, W * 0.5, 108);

      const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 16px monospace";
      ctx.fillText("PUNTOS: " + score + "   PRECISIÓN: " + acc + "%", W * 0.5, 148);

      ctx.fillStyle = "#ffe88a";
      ctx.font = "bold 13px monospace";
      ctx.fillText("PISTAS DEL CUADERNO: " + cluesFound + "/5   SECTOR: " + (sectorIdx + 1) + "/3", W * 0.5, 178);

      ctx.fillStyle = "#18a89e";
      ctx.fillRect(W * 0.5 - 120, 204, 240, 40);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(W * 0.5 - 119.5, 204.5, 239, 39);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px monospace";
      ctx.fillText("JUGAR DE NUEVO", W * 0.5, 230);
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

    if (state !== "title" && state !== "intro") {
      drawHUD();
    }
    drawOverlays();
  }

  // --- INPUT HANDLING (Multi-touch iPhone + Desktop WASD/Mouse/Space) ---
  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W, ((clientX - rect.left) / rect.width) * W)),
      y: Math.max(0, Math.min(H, ((clientY - rect.top) / rect.height) * H))
    };
  }

  canvas.addEventListener("mousemove", (e) => {
    if (isTouchDevice) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    aimX = pt.x;
    aimY = Math.min(VIEW_H - 4, pt.y);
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
    // Check HUD Reload or Mute button first
    if (pt.y >= HUD_Y || (pt.x >= MUTE_BTN.x && pt.y <= MUTE_BTN.y + MUTE_BTN.h)) {
      shootAt(pt.x, pt.y);
      return;
    }
    aimX = pt.x;
    aimY = Math.min(VIEW_H - 4, pt.y);
    ctrl.fire = true;
    fireCooldown = 0.21;
    shootAt(aimX, aimY);
  });

  window.addEventListener("mouseup", () => {
    ctrl.fire = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Touch on canvas: drag to AIM crosshair & gun (separate FIRE button shoots!)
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
      // Mute or HUD Reload tap
      if (
        (pt.x >= MUTE_BTN.x && pt.x <= MUTE_BTN.x + MUTE_BTN.w && pt.y >= MUTE_BTN.y && pt.y <= MUTE_BTN.y + MUTE_BTN.h) ||
        (pt.x >= RELOAD_BTN.x - 6 && pt.x <= RELOAD_BTN.x + RELOAD_BTN.w + 6 && pt.y >= RELOAD_BTN.y - 6 && pt.y <= RELOAD_BTN.y + RELOAD_BTN.h + 6)
      ) {
        shootAt(pt.x, pt.y);
        continue;
      }
      if (aimTouchId === null) {
        aimTouchId = t.identifier;
        aimX = pt.x;
        aimY = Math.min(VIEW_H - 6, pt.y);
      }
    }
  }, { passive: false });

  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (state !== "playing") return;
    for (const t of e.changedTouches) {
      if (t.identifier === aimTouchId) {
        const pt = clientToCanvas(t.clientX, t.clientY);
        aimX = pt.x;
        aimY = Math.min(VIEW_H - 6, pt.y);
      }
    }
  }, { passive: false });

  function releaseAimTouch(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === aimTouchId) aimTouchId = null;
    }
  }
  canvas.addEventListener("touchend", releaseAimTouch, { passive: false });
  canvas.addEventListener("touchcancel", releaseAimTouch, { passive: false });

  // Bind multi-touch HTML thumb buttons (arrows + FIRE + RELOAD)
  function bindHoldButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    const press = (e) => {
      e.preventDefault();
      e.stopPropagation();
      A.ensure();
      el.classList.add("active");
      onDown();
    };
    const release = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove("active");
      if (onUp) onUp();
    };
    el.addEventListener("touchstart", press, { passive: false });
    el.addEventListener("touchend", release, { passive: false });
    el.addEventListener("touchcancel", release, { passive: false });
    el.addEventListener("mousedown", press);
    el.addEventListener("mouseup", release);
    el.addEventListener("mouseleave", release);
  }

  bindHoldButton("btn-left",  () => { ctrl.left = true; },  () => { ctrl.left = false; });
  bindHoldButton("btn-right", () => { ctrl.right = true; }, () => { ctrl.right = false; });
  bindHoldButton("btn-up",    () => { ctrl.up = true; },    () => { ctrl.up = false; });
  bindHoldButton("btn-down",  () => { ctrl.down = true; },  () => { ctrl.down = false; });
  bindHoldButton("btn-fire",  () => {
    ctrl.fire = true;
    if (state === "playing") {
      fireCooldown = 0.21;
      shootAt(aimX, aimY);
    }
  }, () => { ctrl.fire = false; });
  bindHoldButton("btn-reload", () => { startReload(); }, null);

  // Desktop keyboard controls (WASD / Arrow keys, Space to fire, R to reload)
  window.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "r" || k === "R") {
      startReload();
    } else if (k === "ArrowLeft" || k === "a" || k === "A") {
      ctrl.left = true;
    } else if (k === "ArrowRight" || k === "d" || k === "D") {
      ctrl.right = true;
    } else if (k === "ArrowUp" || k === "w" || k === "W") {
      ctrl.up = true;
    } else if (k === "ArrowDown" || k === "s" || k === "S") {
      ctrl.down = true;
    } else if (k === " " || k === "Enter") {
      e.preventDefault();
      if (state !== "playing") {
        if (state === "intro") {
          introIdx++;
          introFade = 0;
          if (introIdx >= INTRO_PANELS.length) startGame();
        } else {
          beginIntro();
        }
      } else if (k === " " && !ctrl.fire) {
        ctrl.fire = true;
        fireCooldown = 0.21;
        shootAt(aimX, aimY);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") ctrl.left = false;
    else if (k === "ArrowRight" || k === "d" || k === "D") ctrl.right = false;
    else if (k === "ArrowUp" || k === "w" || k === "W") ctrl.up = false;
    else if (k === "ArrowDown" || k === "s" || k === "S") ctrl.down = false;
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
    getState: () => ({ state, introIdx, hp, ammo, reserve, cluesFound, score, sectorIdx, playerStrafe, camZ, biomeT: getBiomeT() }),
    showIntro: (idx = 0) => {
      setGameState("intro");
      introIdx = idx;
      introFade = 1;
      render();
    },
    showcaseControls: () => {
      startGame();
      biomeOverride = 0.0;
      initScenery();
      hp = 6;
      ammo = 17;
      reserve = 2;
      dialogTimer = 0;
      playerStrafe = 0;
      enemies = [
        { type: "glitch", x: pathCenter(camZ + 13) - 0.6, y: 0, z: camZ + 13, vz: -1.1, hp: 2, maxHp: 2, hitFlash: 0, anim: 0 },
        { type: "observer", x: pathCenter(camZ + 17) + 1.5, y: 1.9, z: camZ + 17, hoverZ: 17, baseX: 1.5, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 0.4, charging: true, anim: 0 }
      ];
      aimX = W * 0.46; aimY = VIEW_H * 0.47; gunX = aimX; gunY = aimY;
      quipText = "Arrastra para apuntar · FIRE para disparar · ◀ ▶ para esquivar";
      quipTimer = 2.0;
      render();
    },
    showcaseDodge: () => {
      startGame();
      biomeOverride = 0.35;
      initScenery();
      hp = 5;
      ammo = 15;
      reserve = 2;
      dialogTimer = 0;
      // Stick Bob strafing hard LEFT while a glowing purple orb whizzes past on the right!
      playerStrafe = -1.65;
      strafeVel = -4.5;
      camBank = 0.036;
      const orbZ = camZ + 5.2;
      orbs = [
        { x: pathCenter(orbZ) + 0.85, y: 1.0, z: orbZ, targetX: pathCenter(camZ) + 0.85, speed: 3.6, anim: 0 }
      ];
      enemies = [
        { type: "observer", x: pathCenter(camZ + 15) + 1.1, y: 1.9, z: camZ + 15, hoverZ: 15, baseX: 1.1, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 1.5, charging: false, anim: 0 },
        { type: "glitch", x: pathCenter(camZ + 12) + 0.9, y: 0, z: camZ + 12, vz: -1.1, hp: 2, maxHp: 2, hitFlash: 0, anim: 0 }
      ];
      aimX = W * 0.58; aimY = VIEW_H * 0.44; gunX = aimX; gunY = aimY;
      quipText = "¡Orbe esquivado!";
      quipTimer = 2.0;
      document.getElementById("btn-left")?.classList.add("active");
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
