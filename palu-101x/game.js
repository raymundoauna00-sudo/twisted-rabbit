// STICK BOB (Agente B / Agente 014) — Planeta 101X
// On-Rails House of the Dead-style Pixel FPS for iPhone Safari & PC
(() => {
  const W = 384;
  const H = 216;
  const VIEW_H = 180;
  const HORIZON = 98;
  const CAM_H = 0.68;
  const HUD_Y = VIEW_H;

  const MAX_HP = 6;        // 3 wooden hearts = 6 half-hearts (6 hits total)
  const MAX_AMMO = 19;     // 19 shots per magazine
  const MAX_RESERVE = 2;   // Up to 2 reserve magazines
  const RELOAD_TIME = 3.0; // 3-second reload with visible bar

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  const S = window.PaluSprites;
  const A = window.PaluAudio;

  // Offscreen buffer for fast scanline floor rendering
  const groundH = H - HORIZON;
  const groundImg = ctx.createImageData(W, groundH);
  const groundBuf = groundImg.data;

  // Deterministic pixel textures: forest dirt/grass AND desert sand/dune trail
  const TEX = 64;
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
      [124, 91, 55], [108, 78, 46], [142, 106, 66],
      [92, 65, 38], [132, 98, 60], [104, 109, 112]
    ];
    const grassPal = [
      [36, 66, 22], [46, 82, 26], [58, 98, 32],
      [28, 54, 18], [70, 112, 38]
    ];
    const sandPathPal = [
      [182, 144, 92], [166, 128, 78], [198, 160, 106],
      [152, 116, 69], [174, 137, 86], [135, 112, 85]
    ];
    const desertPal = [
      [212, 174, 112], [196, 158, 98], [224, 188, 126],
      [180, 142, 86], [204, 166, 104]
    ];
    for (let i = 0; i < TEX * TEX; i++) {
      const r = rand();
      const dCol = r > 0.95 ? dirtPal[5] : dirtPal[Math.floor(rand() * 5)];
      dirtTex[i * 3] = dCol[0]; dirtTex[i * 3 + 1] = dCol[1]; dirtTex[i * 3 + 2] = dCol[2];

      const gCol = grassPal[Math.floor(rand() * grassPal.length)];
      grassTex[i * 3] = gCol[0]; grassTex[i * 3 + 1] = gCol[1]; grassTex[i * 3 + 2] = gCol[2];

      const spCol = r > 0.94 ? sandPathPal[5] : sandPathPal[Math.floor(rand() * 5)];
      sandPathTex[i * 3] = spCol[0]; sandPathTex[i * 3 + 1] = spCol[1]; sandPathTex[i * 3 + 2] = spCol[2];

      const dsCol = desertPal[Math.floor(rand() * desertPal.length)];
      desertTex[i * 3] = dsCol[0]; desertTex[i * 3 + 1] = dsCol[1]; desertTex[i * 3 + 2] = dsCol[2];
    }
  })();

  // Intro story panels — Capítulo 1: Agente B (exact lore facts from Cosmo)
  const INTRO_PANELS = [
    {
      title: "CAPITULO 1: AGENTE B",
      lines: [
        "En LEO: A Space Experiment, Bob, un adolescente,",
        "escapo de la nave alienigena de los observadores",
        "de ojos morados junto a Leo, su oso cosido."
      ],
      art: "ship"
    },
    {
      title: "EL PALITO TALLADO",
      lines: [
        "En su tiempo libre, Bob habia tallado un",
        "pequeno palito de madera: Stick Bob.",
        "Con su 'B' en el pecho y alma de espia."
      ],
      art: "carved"
    },
    {
      title: "EL DESPERTAR",
      lines: [
        "Una pistola de conciencia se disparo dentro de",
        "la mochila de Bob llena de palitos...",
        "y Stick Bob desperto."
      ],
      art: "gun"
    },
    {
      title: "AGENTE 014 · AGENTE B",
      lines: [
        "Encontro el cuaderno de Bob, tomo sus simbolos",
        "garabateados como ordenes secretas y se creyo",
        "un agente secreto: Agente 014, Agente B."
      ],
      art: "notebook"
    },
    {
      title: "RUMBO AL PLANETA 101",
      lines: [
        "Ahora camina solo por el bosque simulado del",
        "Planeta 101X, siguiendo las pistas hacia donde",
        "vino Bob. Esta mision es parte de la historia de LEO."
      ],
      art: "path"
    }
  ];

  // 5 Mysterious Notebook Clues in Spanish
  const CLUE_TEXTS = [
    "Pagina 1/5: Simbolos en espiral... Bob los dibujo en su cuaderno antes de huir.",
    "Pagina 2/5: 'No mires a los ojos morados.' Stick Bob lo tomo como orden directa.",
    "Pagina 3/5: Mapa rasgado: donde se seca el bosque, empieza la arena del 101X.",
    "Pagina 4/5: Coordenadas copiadas: 'Planeta 101 - simulacion de conciencia.'",
    "Pagina 5/5: Ultima nota de Bob: 'Si alguien sigue estas senales, nos vemos en 101.'"
  ];

  const KILL_QUIPS = [
    "ERROR 404: ALMA NO ENCONTRADA",
    "AGENTE B SIEMPRE CUMPLE.",
    "OTRO OBSERVADOR CIEGO.",
    "CONCIENCIA DESINSTALADA.",
    "BOB NI SE ENTERO DE ESTA.",
    "SISTEMA: ESO DOLIO EN 16-BIT.",
    "POLVO DE PIXELES.",
    "SIN DESPEINAR EL ESMOQUIN."
  ];
  const HURT_QUIPS = [
    "ASTILLAS EN EL ESMOQUIN!",
    "MEDIO CORAZON MENOS!",
    "CUIDADO CON EL BARNIZ!",
    "LA SIMULACION PEGA DURO."
  ];

  // Slow, steady auto-walk across 3 sectors (Forest -> Edge -> Desert)
  const SECTORS = [
    { name: "SECTOR 1: BOSQUE 101X", count: 8, spawnRate: 2.35, speed: 3.3 },
    { name: "SECTOR 2: FRONTERA SECA", count: 11, spawnRate: 2.05, speed: 3.6 },
    { name: "SECTOR 3: DESIERTO 101X", count: 13, spawnRate: 1.85, speed: 3.9 }
  ];

  function pathCenter(z) {
    return Math.sin(z * 0.048) * 3.1 + Math.sin(z * 0.019) * 1.7;
  }

  // Smooth forest (0.0) -> desert (1.0) factor based on journey distance
  let biomeOverride = null;
  function getBiomeT(zVal) {
    if (biomeOverride !== null) return biomeOverride;
    const z = zVal === undefined ? camZ : zVal;
    return Math.max(0, Math.min(1, (z - 42) / 135));
  }

  // Game State
  let state = "title"; // "title" | "intro" | "playing" | "win" | "lose"
  let introIdx = 0;
  let time = 0;
  let camZ = 0;
  let stepPhase = 0;
  let lastStepHalf = 0;

  let hp = MAX_HP;           // 6 half-hearts = 3 wooden hearts
  let ammo = MAX_AMMO;       // 19 shots per mag
  let reserve = MAX_RESERVE; // 2 reserve mags max
  let reloading = false;
  let reloadTimer = 0;
  let score = 0;
  let shotsFired = 0;
  let shotsHit = 0;

  // Alternating 5 / 7 kill ammo drop counter
  let killsSinceDrop = 0;
  let nextDropThreshold = 5;

  // Clues
  let cluesFound = 0;
  let cluesSpawned = 0;
  let nextClueZ = 28;
  let clueCardText = "";
  let clueCardTimer = 0;

  let sectorIdx = 0;
  let sectorSpawned = 0;
  let sectorCleared = 0;
  let spawnTimer = 1.1;
  let bannerText = "";
  let bannerTimer = 0;
  let quipText = "";
  let quipTimer = 0;

  // Aim & Weapon state
  let aimX = W * 0.44;
  let aimY = VIEW_H * 0.48;
  let gunX = W * 0.44;
  let gunY = VIEW_H * 0.48;
  let fireAnim = 0;
  let recoil = 0;
  let hurtFlash = 0;
  let invulnTimer = 0;
  let shakeTimer = 0;
  let glitchFlicker = 0;
  let faceMood = "normal";
  let faceMoodTimer = 0;
  let faceGlanceTimer = 2.0;

  // Stick Bob's Stretchy Left 4-Finger Hand animation!
  let grabAnim = null; // { tx, ty, t, duration, grabbedSprite, label }

  let touchStartY = null;
  let isTouchDevice = false;

  let scenery = [];
  let enemies = []; // glitch, observer, obstacle, ammo, clue, heart
  let orbs = [];
  let beams = [];
  let particles = [];

  const RELOAD_BTN = { x: 82, y: HUD_Y + 7, w: 58, h: 22 };
  const MUTE_BTN = { x: W - 26, y: 6, w: 20, h: 16 };
  const SKIP_BTN = { x: W - 104, y: 23, w: 66, h: 17 };

  function initScenery() {
    scenery = [];
    for (let z = 3.5; z < 96; z += 2.2) {
      spawnSceneryRow(z);
    }
  }

  function spawnSceneryRow(z) {
    const pc = pathCenter(z);
    const bt = getBiomeT(z);

    // Trees thin out as desert approaches; cacti & desert boulders appear!
    for (const side of [-1, 1]) {
      const dist = 3.4 + Math.random() * 6.0;
      const sx = pc + side * dist;
      const r = Math.random();
      if (r > bt * 0.92) {
        // Forest oak tree
        scenery.push({
          kind: "tree",
          x: sx,
          z: z + (Math.random() - 0.5) * 1.3,
          variant: Math.floor(Math.random() * 3),
          scale: 1.05 + Math.random() * 0.35
        });
      } else if (Math.random() < 0.52) {
        // Desert saguaro cactus
        scenery.push({
          kind: "cactus",
          x: sx,
          z: z + (Math.random() - 0.5) * 1.3,
          variant: Math.floor(Math.random() * 2),
          scale: 0.95 + Math.random() * 0.35
        });
      } else if (Math.random() < 0.45) {
        // Desert sandstone boulder
        scenery.push({
          kind: "rock",
          x: pc + side * (2.7 + Math.random() * 4.5),
          z: z + (Math.random() - 0.5) * 1.2,
          variant: 0,
          scale: 0.85 + Math.random() * 0.45
        });
      }

      // Grass tufts turn into dry desert shrubs
      if (Math.random() < (1 - bt * 0.45)) {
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
    nextClueZ = 28;
    clueCardText = "";
    clueCardTimer = 0;
    sectorIdx = 0;
    sectorSpawned = 0;
    sectorCleared = 0;
    spawnTimer = 1.0;
    bannerText = SECTORS[0].name;
    bannerTimer = 2.4;
    quipText = "AGENTE B EN MISION. TOCA PISTAS Y MUNICION PARA AGARRARLAS.";
    quipTimer = 2.8;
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
    state = "intro";
    A.playClue();
  }

  function startGame() {
    A.ensure();
    resetGame();
    state = "playing";
    A.playSectorClear();
  }

  function startReload() {
    if (reloading || ammo >= MAX_AMMO || state !== "playing") return;
    if (reserve <= 0) {
      quipText = "SIN CARGADORES! RECOGE MUNICION CON TU MANO IZQUIERDA.";
      quipTimer = 2.0;
      A.playEmptyClick();
      return;
    }
    reloading = true;
    reloadTimer = RELOAD_TIME;
    A.playReload();
  }

  function spawnThreat() {
    const z = camZ + 36 + Math.random() * 8;
    const pc = pathCenter(z);
    const r = Math.random();

    if (hp <= MAX_HP - 2 && Math.random() < 0.14 && !enemies.some(e => e.type === "heart")) {
      enemies.push({
        type: "heart",
        x: pc + (Math.random() - 0.5) * 2.8,
        y: 0.9,
        z: camZ + 32,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
    }

    if (r < 0.44) {
      // Slower, predictable Glitch marching down the path
      enemies.push({
        type: "glitch",
        x: pc + (Math.random() - 0.5) * 2.8,
        y: 0,
        z,
        vz: -(1.15 + sectorIdx * 0.25),
        swayOffset: Math.random() * Math.PI * 2,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        anim: Math.random() * 10
      });
    } else if (r < 0.78) {
      // Predictable Observer Drone with clear 0.85s charge telegraph
      enemies.push({
        type: "observer",
        x: pc + (Math.random() - 0.5) * 3.4,
        y: 1.85 + Math.random() * 0.8,
        z: camZ + 28 + Math.random() * 8,
        hoverZ: 12 + Math.random() * 5.5,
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
        z: camZ + 34,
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
    const z = camZ + 30;
    const pc = pathCenter(z);
    enemies.push({
      type: "clue",
      clueIdx: cluesSpawned,
      x: pc + (cluesSpawned % 2 === 0 ? -0.9 : 0.9),
      y: 0.45,
      z,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      bob: Math.random() * 6
    });
    cluesSpawned++;
    nextClueZ = camZ + 36;
  }

  function project(wx, wy, wz) {
    const dz = wz - camZ;
    if (dz <= 0.6) return null;
    const camX = pathCenter(camZ);
    const focal = 178;
    const scale = focal / dz;
    const sx = W * 0.5 + (wx - camX) * scale;
    const bobOffset = Math.sin(stepPhase) * 1.6;
    const sy = HORIZON + (CAM_H - wy) * scale + bobOffset;
    return { sx, sy, scale, dz };
  }

  function spawnDissolve(sx, sy, scale, colors, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: sx + (Math.random() - 0.5) * Math.max(10, scale * 0.9),
        y: sy - Math.random() * Math.max(12, scale * 1.2),
        vx: (Math.random() - 0.5) * 85,
        vy: -25 - Math.random() * 80,
        size: Math.random() < 0.5 ? 2 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function damagePlayer(reason) {
    if (invulnTimer > 0 || state !== "playing") return;
    hp = Math.max(0, hp - 1); // Each hit removes HALF a wooden heart!
    hurtFlash = 0.52;
    invulnTimer = 0.85;
    shakeTimer = 0.25;
    glitchFlicker = 0.20;
    faceMood = "hurt";
    faceMoodTimer = 0.75;
    quipText = reason || HURT_QUIPS[Math.floor(Math.random() * HURT_QUIPS.length)];
    quipTimer = 2.0;
    A.playHurt();

    if (hp <= 0) {
      state = "lose";
      faceMood = "dead";
    }
  }

  function showQuip() {
    quipText = KILL_QUIPS[Math.floor(Math.random() * KILL_QUIPS.length)];
    quipTimer = 1.8;
  }

  function getWeaponAnchor() {
    const normX = (gunX - W * 0.5) / (W * 0.5);
    const normY = (gunY - VIEW_H * 0.5) / (VIEW_H * 0.5);
    const bobX = Math.cos(stepPhase * 0.5) * 2.2;
    const bobY = Math.abs(Math.sin(stepPhase)) * 2.8;
    let reloadDip = 0;
    if (reloading) {
      const p = 1 - reloadTimer / RELOAD_TIME;
      reloadDip = Math.sin(p * Math.PI) * 44;
    }
    const baseX = W * 0.5 + 14 + normX * 42 + bobX;
    const baseY = VIEW_H - 86 + normY * 12 + bobY + recoil * 9 + reloadDip;
    return { baseX, baseY, normX };
  }

  function triggerStretchyGrab(tx, ty, spr, label) {
    grabAnim = { tx, ty, t: 0, duration: 0.42, sprite: spr, label: label || "" };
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
    spawnDissolve(p.sx, cy, p.scale, cols, 20);
    glitchFlicker = 0.07;
    A.playDissolve();
    if (Math.random() < 0.6) showQuip();

    // Alternating 5 / 7 kill ammo drop!
    killsSinceDrop++;
    if (killsSinceDrop >= nextDropThreshold) {
      killsSinceDrop = 0;
      nextDropThreshold = nextDropThreshold === 5 ? 7 : 5;
      enemies.push({
        type: "ammo",
        x: e.x,
        y: 0.65,
        z: Math.max(camZ + 8, e.z),
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
      quipText = "CARTUCHO CAIDO! TOCALO PARA AGARRARLO.";
      quipTimer = 2.0;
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
      // Skip button
      if (tx >= SKIP_BTN.x && tx <= SKIP_BTN.x + SKIP_BTN.w && ty >= SKIP_BTN.y && ty <= SKIP_BTN.y + SKIP_BTN.h) {
        startGame();
        return;
      }
      introIdx++;
      if (introIdx >= INTRO_PANELS.length) {
        startGame();
      } else {
        A.playClue();
      }
      return;
    }

    if (state === "win" || state === "lose") {
      if (ty > 125 && ty < 178) startGame();
      return;
    }

    if (
      tx >= RELOAD_BTN.x - 4 && tx <= RELOAD_BTN.x + RELOAD_BTN.w + 4 &&
      ty >= RELOAD_BTN.y - 4 && ty <= RELOAD_BTN.y + RELOAD_BTN.h + 4
    ) {
      startReload();
      return;
    }

    if (ty >= HUD_Y) {
      if (ammo <= 0) startReload();
      return;
    }

    const pad = isTouchDevice ? 15 : 10;

    // FIRST: Check tappable pickups (ammo magazine, notebook clue, wooden heart)
    // Pickups use Stick Bob's STRETCHY LEFT 4-FINGER WOODEN HAND and spend NO ammo!
    const pickups = enemies
      .filter(e => e.type === "ammo" || e.type === "clue" || e.type === "heart")
      .map(e => ({ e, p: project(e.x, e.y, e.z) }))
      .filter(it => it.p && it.p.dz > 1.0 && it.p.dz < 50)
      .sort((a, b) => a.p.dz - b.p.dz);

    for (const item of pickups) {
      const { e, p } = item;
      const rad = Math.max(15, p.scale * 0.72) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        if (e.type === "ammo") {
          if (reserve >= MAX_RESERVE) {
            triggerStretchyGrab(p.sx, p.sy, S.ammoMag, "FULL");
            quipText = "RESERVA LLENA (FULL — MAX 2x)";
            quipTimer = 1.6;
          } else {
            reserve++;
            score += 50;
            triggerStretchyGrab(p.sx, p.sy, S.ammoMag, "+1 MAG");
            quipText = "+1 CARTUCHO RECOGIDO! (" + ammo + " | " + reserve + "x)";
            quipTimer = 1.8;
            enemies.splice(enemies.indexOf(e), 1);
            if (ammo === 0 && !reloading) startReload();
          }
          return;
        }
        if (e.type === "clue") {
          cluesFound = Math.min(CLUE_TEXTS.length, cluesFound + 1);
          score += 120;
          triggerStretchyGrab(p.sx, p.sy, S.cluePage, "PISTA!");
          clueCardText = CLUE_TEXTS[e.clueIdx] || CLUE_TEXTS[cluesFound - 1];
          clueCardTimer = 4.2;
          A.playClue();
          enemies.splice(enemies.indexOf(e), 1);
          return;
        }
        if (e.type === "heart") {
          hp = Math.min(MAX_HP, hp + 2);
          score += 75;
          triggerStretchyGrab(p.sx, p.sy, S.heartFull, "+1 CORAZON");
          quipText = "+1 CORAZON DE MADERA!";
          quipTimer = 1.6;
          A.playHeal();
          enemies.splice(enemies.indexOf(e), 1);
          return;
        }
      }
    }

    // OTHERWISE: Aim & shoot Concept A Raygun!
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
    const muzzleX = anchor.baseX + 12;
    const muzzleY = anchor.baseY + 22;
    beams.push({ x1: muzzleX, y1: muzzleY, x2: tx, y2: ty, life: 0.12 });
    spawnDissolve(tx, ty + 4, 8, ["#4dffb8", "#2ce6d2", "#e8fff7"], 6);

    let hitSomething = false;

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const p = project(o.x, o.y, o.z);
      if (!p) continue;
      const rad = Math.max(11, p.scale * 0.48) + pad;
      if (Math.hypot(tx - p.sx, ty - p.sy) <= rad) {
        orbs.splice(i, 1);
        score += 50;
        shotsHit++;
        hitSomething = true;
        spawnDissolve(p.sx, p.sy, p.scale * 0.6, ["#d946ef", "#f0abfc", "#ffffff"], 12);
        A.playHit();
        break;
      }
    }

    if (!hitSomething) {
      const sorted = enemies
        .filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle")
        .map(e => ({ e, p: project(e.x, e.y, e.z) }))
        .filter(it => it.p && it.p.dz > 1.2 && it.p.dz < 55)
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
            spawnDissolve(p.sx, cy, p.scale * 0.5, ["#4dffb8", "#ffffff"], 8);
            A.playHit();
          }
          break;
        }
      }
    }

    if (ammo === 0 && reserve > 0) {
      startReload();
    } else if (ammo === 0 && reserve === 0) {
      quipText = "SIN MUNICION! RECOGE CARTUCHOS EN EL CAMINO.";
      quipTimer = 2.2;
    }
  }

  function update(dt) {
    time += dt;

    if (glitchFlicker > 0) glitchFlicker = Math.max(0, glitchFlicker - dt);
    if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (fireAnim > 0) fireAnim = Math.max(0, fireAnim - dt);
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 6.5);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (quipTimer > 0) quipTimer = Math.max(0, quipTimer - dt);
    if (clueCardTimer > 0) clueCardTimer = Math.max(0, clueCardTimer - dt);

    if (grabAnim) {
      grabAnim.t += dt;
      if (grabAnim.t >= grabAnim.duration) grabAnim = null;
    }

    gunX += (aimX - gunX) * Math.min(1, dt * 15);
    gunY += (aimY - gunY) * Math.min(1, dt * 15);

    if (Math.random() < dt * 0.20) glitchFlicker = 0.06;

    const walkSpeed = state === "playing" ? SECTORS[sectorIdx].speed : 2.2;
    camZ += walkSpeed * dt;

    if (state === "playing") {
      stepPhase += dt * walkSpeed * 1.6;
      const half = Math.floor(stepPhase / Math.PI);
      if (half !== lastStepHalf) {
        lastStepHalf = half;
        A.playStep(half % 2 === 0);
      }
    } else {
      stepPhase += dt * 2.5;
    }

    let maxZ = 0;
    for (let i = scenery.length - 1; i >= 0; i--) {
      if (scenery[i].z < camZ - 1.5) scenery.splice(i, 1);
      else if (scenery[i].z > maxZ) maxZ = scenery[i].z;
    }
    while (maxZ < camZ + 92) {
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
      pt.vy += 150 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (state !== "playing") return;

    // 3-second reload timer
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

    // Spawn torn notebook clues along the forest-to-desert path
    if (cluesSpawned < CLUE_TEXTS.length && camZ >= nextClueZ) {
      spawnClueOnPath();
    }

    // HUD portrait mood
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

    // Spawn threats
    const sec = SECTORS[sectorIdx];
    if (sectorSpawned < sec.count) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnThreat();
        spawnTimer = sec.spawnRate * (0.8 + Math.random() * 0.4);
      }
    }

    // Update entities
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.anim = (e.anim || 0) + dt;

      if (e.type === "glitch") {
        e.z += e.vz * dt;
        const targetX = pathCenter(e.z) + Math.sin(e.anim * 2.2 + (e.swayOffset || 0)) * 1.1;
        e.x += (targetX - e.x) * dt * 1.5;
        if (e.z <= camZ + 2.3) {
          enemies.splice(i, 1);
          sectorCleared++;
          damagePlayer("UN GLITCH TE RASGO EL ESMOQUIN!");
        }
      } else if (e.type === "observer") {
        const targetZ = camZ + e.hoverZ;
        if (e.z < targetZ) e.z += (targetZ - e.z) * Math.min(1, dt * 3.5);
        else e.z -= 1.6 * dt;
        e.x = pathCenter(e.z) + e.baseX + Math.sin(e.anim * 1.4) * 1.1;
        e.y = 1.85 + Math.sin(e.anim * 2.1) * 0.25;

        e.shootTimer -= dt;
        e.charging = e.shootTimer < 0.85; // Clear readable telegraph!
        if (e.shootTimer <= 0) {
          e.shootTimer = Math.max(1.9, 2.75 - sectorIdx * 0.25) + Math.random() * 0.5;
          e.charging = false;
          orbs.push({
            x: e.x,
            y: e.y,
            z: e.z - 0.5,
            speed: 3.4 + sectorIdx * 0.4, // Slow, readable purple orb
            anim: 0
          });
        }
      } else if (e.type === "obstacle") {
        if (e.z <= camZ + 2.2) {
          enemies.splice(i, 1);
          sectorCleared++;
          damagePlayer("CHOCASTE CON UN TRONCO GLITCH!");
        }
      } else {
        // Pickups (ammo, clue, heart) bob gently until passed
        e.y = (e.type === "clue" ? 0.5 : 0.75) + Math.sin(time * 3.8 + e.bob) * 0.16;
        if (e.z <= camZ + 1.2) enemies.splice(i, 1);
      }
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.anim += dt;
      o.z -= o.speed * dt;
      const camX = pathCenter(camZ);
      o.x += (camX - o.x) * dt * 0.65;
      o.y += (CAM_H + 0.1 - o.y) * dt * 0.65;
      if (o.z <= camZ + 1.8) {
        orbs.splice(i, 1);
        damagePlayer("IMPACTO DE ORBE OBSERVADOR!");
      }
    }

    const activeHostiles = enemies.filter(e => e.type === "glitch" || e.type === "observer" || e.type === "obstacle").length;
    if (sectorSpawned >= sec.count && activeHostiles === 0 && orbs.length === 0) {
      if (sectorIdx < SECTORS.length - 1) {
        sectorIdx++;
        sectorSpawned = 0;
        sectorCleared = 0;
        spawnTimer = 1.6;
        bannerText = SECTORS[sectorIdx].name;
        bannerTimer = 2.6;
        A.playSectorClear();
      } else {
        state = "win";
        faceMood = "win";
        A.playSectorClear();
      }
    }
  }

  // --- RENDERING ---

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function drawSky() {
    const bt = getBiomeT();
    // Turquoise sky with glowing aura, warming subtly toward golden-turquoise in the desert!
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON);
    skyGrad.addColorStop(0, bt > 0.5 ? "#0d5764" : "#0b5260");
    skyGrad.addColorStop(0.45, bt > 0.5 ? "#1b989e" : "#15909d");
    skyGrad.addColorStop(0.80, bt > 0.5 ? "#48decb" : "#2ed9d0");
    skyGrad.addColorStop(1, bt > 0.5 ? "#c8fae2" : "#85fff0");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HORIZON);

    // Radiant turquoise aura halo
    const auraPulse = 1 + Math.sin(time * 1.8) * 0.06;
    const auraX = W * 0.5 - Math.sin(camZ * 0.03) * 24;
    const auraY = HORIZON - 34;
    const aura = ctx.createRadialGradient(auraX, auraY, 8, auraX, auraY, 152 * auraPulse);
    aura.addColorStop(0, bt > 0.5 ? "rgba(245, 255, 232, 0.90)" : "rgba(215, 255, 250, 0.88)");
    aura.addColorStop(0.28, "rgba(92, 252, 232, 0.54)");
    aura.addColorStop(0.62, "rgba(32, 210, 204, 0.22)");
    aura.addColorStop(1, "rgba(11, 82, 96, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, HORIZON);

    // Pixel clouds
    ctx.fillStyle = "rgba(225, 255, 252, 0.40)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 84 - camZ * 2.0) % (W + 80) + (W + 80)) % (W + 80) - 40;
      const cy = 14 + (i % 3) * 18;
      ctx.fillRect(Math.floor(cx), cy, 36, 8);
      ctx.fillRect(Math.floor(cx) + 6, cy - 4, 24, 4);
      ctx.fillRect(Math.floor(cx) - 4, cy + 4, 44, 4);
    }

    // Subtle simulation grid & scanlines
    ctx.fillStyle = "rgba(150, 255, 244, 0.09)";
    for (let y = 4; y < HORIZON; y += 6) ctx.fillRect(0, y, W, 1);
    const gridShift = (camZ * 4) % 32;
    for (let x = -32; x < W + 32; x += 32) ctx.fillRect(Math.floor(x - gridShift), 0, 1, HORIZON);

    // Horizon silhouette: transitions smoothly from forest treeline to rolling desert sand dunes!
    if (bt < 0.7) {
      ctx.globalAlpha = Math.max(0, 1 - bt * 1.4);
      ctx.fillStyle = "#16504e";
      for (let x = 0; x < W; x += 8) {
        const h = 10 + Math.floor(Math.abs(Math.sin(x * 0.09 + camZ * 0.04)) * 14);
        ctx.fillRect(x, HORIZON - h, 8, h);
      }
      ctx.globalAlpha = 1;
    }
    if (bt > 0.25) {
      ctx.globalAlpha = Math.min(1, (bt - 0.25) * 1.4);
      ctx.fillStyle = "#9c875e";
      for (let x = 0; x < W; x += 6) {
        const duneH = 6 + Math.floor((Math.sin(x * 0.032 + camZ * 0.015) * 0.5 + 0.5) * 14);
        ctx.fillRect(x, HORIZON - duneH, 6, duneH);
      }
      ctx.fillStyle = "#bfa46f";
      for (let x = 0; x < W; x += 6) {
        const duneH = 3 + Math.floor((Math.cos(x * 0.045 - camZ * 0.02) * 0.5 + 0.5) * 8);
        ctx.fillRect(x, HORIZON - duneH, 6, duneH);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawGround() {
    const camX = pathCenter(camZ);
    const focal = 178;
    const btNow = getBiomeT();
    const fogR = lerp(66, 152, btNow);
    const fogG = lerp(212, 226, btNow);
    const fogB = lerp(204, 198, btNow);
    const rowsToDraw = (state === "title" || state === "intro") ? groundH : (VIEW_H - HORIZON);

    for (let row = 0; row < rowsToDraw; row++) {
      const dy = row + 1;
      const dz = (CAM_H * focal) / dy;
      const wz = camZ + dz;
      const pc = pathCenter(wz);
      const bt = getBiomeT(wz);
      const invBt = 1 - bt;
      const fog = Math.min(0.84, Math.max(0, (dz - 12) / 42));
      const invFog = 1 - fog;
      const invScale = dz / focal;
      const v = (Math.floor(wz * 8) & (TEX - 1)) * TEX;
      const simPulse = (Math.floor(wz * 0.5) % 8 === 0) ? 1 : 0;

      let idx = row * W * 4;
      for (let x = 0; x < W; x++) {
        const wx = camX + (x - W * 0.5) * invScale;
        const distFromPath = Math.abs(wx - pc);
        const u = Math.floor(wx * 8) & (TEX - 1);
        const ti = (v + u) * 3;

        let r, g, b;
        if (distFromPath < 1.95) {
          r = dirtTex[ti] * invBt + sandPathTex[ti] * bt;
          g = dirtTex[ti + 1] * invBt + sandPathTex[ti + 1] * bt;
          b = dirtTex[ti + 2] * invBt + sandPathTex[ti + 2] * bt;
          if (distFromPath > 1.62) {
            r *= 0.82; g *= 0.86; b *= 0.80;
          }
        } else {
          r = grassTex[ti] * invBt + desertTex[ti] * bt;
          g = grassTex[ti + 1] * invBt + desertTex[ti + 1] * bt;
          b = grassTex[ti + 2] * invBt + desertTex[ti + 2] * bt;
          if (simPulse && (Math.abs(Math.floor(wx)) % 4 === 0)) {
            g = Math.min(255, g + 22);
            b = Math.min(255, b + 26);
          }
        }

        groundBuf[idx] = (r * invFog + fogR * fog) | 0;
        groundBuf[idx + 1] = (g * invFog + fogG * fog) | 0;
        groundBuf[idx + 2] = (b * invFog + fogB * fog) | 0;
        groundBuf[idx + 3] = 255;
        idx += 4;
      }
    }
    ctx.putImageData(groundImg, 0, HORIZON, 0, 0, W, rowsToDraw);
  }

  function drawWorldSprites() {
    const drawList = [];

    for (const sc of scenery) {
      const p = project(sc.x, 0, sc.z);
      if (!p || p.dz > 75 || p.sx < -140 || p.sx > W + 140) continue;
      drawList.push({ kind: "scenery", obj: sc, p });
    }
    for (const e of enemies) {
      const p = project(e.x, e.y, e.z);
      if (!p || p.dz > 65) continue;
      drawList.push({ kind: "enemy", obj: e, p });
    }
    for (const o of orbs) {
      const p = project(o.x, o.y, o.z);
      if (!p || p.dz > 65) continue;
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
          h = p.scale * 1.05;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          // Glowing turquoise pickup beacon
          const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.1, p.sx, p.sy, w * 0.9);
          g.addColorStop(0, "rgba(46, 255, 224, 0.60)");
          g.addColorStop(1, "rgba(46, 255, 224, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, w * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === "clue") {
          spr = S.cluePage;
          h = p.scale * 1.1;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.5);
          // Warm golden-turquoise notebook clue aura
          const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.1, p.sx, p.sy, w * 0.95);
          g.addColorStop(0, "rgba(255, 232, 140, 0.62)");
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
          ctx.fillStyle = "rgba(12, 18, 16, 0.38)";
          ctx.fillRect(Math.floor(p.sx - w * 0.38), Math.floor(p.sy - 2), Math.ceil(w * 0.76), 4);
        }

        ctx.drawImage(spr, dx, dy, Math.ceil(w), Math.ceil(h));

        // Tiny floating tap hint over close pickups
        if ((e.type === "ammo" || e.type === "clue") && p.dz < 22) {
          ctx.fillStyle = e.type === "ammo" ? "#5effeb" : "#ffe88a";
          ctx.font = "bold 7px monospace";
          ctx.textAlign = "center";
          ctx.fillText(e.type === "ammo" ? "AMMO" : "PISTA", Math.floor(p.sx), Math.floor(dy - 3));
        }

        if (e.hitFlash > 0) {
          ctx.fillStyle = "rgba(210, 255, 245, 0.65)";
          ctx.fillRect(dx, dy, Math.ceil(w), Math.ceil(h));
        }
      } else if (item.kind === "orb") {
        const o = item.obj;
        const spr = S.orb[Math.floor(time * 12 + o.anim) % 2];
        const sz = Math.max(8, p.scale * 0.9);
        ctx.drawImage(spr, Math.floor(p.sx - sz * 0.5), Math.floor(p.sy - sz * 0.5), Math.ceil(sz), Math.ceil(sz));
      }
    }
  }

  function drawBeamsAndParticles() {
    for (const b of beams) {
      const alpha = b.life / 0.12;
      ctx.strokeStyle = "rgba(44, 230, 210, " + (alpha * 0.85) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(232, 255, 247, " + alpha + ")";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }

    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  // Stick Bob's Superpower: Stretchy LEFT wooden 4-finger arm reaching out from bottom-left to grab pickups!
  function drawStretchyLeftHand() {
    if (!grabAnim) return;
    const u = grabAnim.t / grabAnim.duration; // 0..1
    const reach = u < 0.45 ? (u / 0.45) : u < 0.62 ? 1.0 : Math.max(0, 1 - (u - 0.62) / 0.38);
    const closed = u >= 0.42;

    const sx = 34, sy = VIEW_H + 6;
    const hx = lerp(sx, grabAnim.tx, reach);
    const hy = lerp(sy, grabAnim.ty, reach);

    // Stretchy wooden stick arm (dark bark outline + warm oak fill + highlight)
    ctx.lineCap = "square";
    ctx.strokeStyle = "#472d14";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();

    ctx.strokeStyle = "#9c713f";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();

    ctx.strokeStyle = "#b88a52";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx - 1, sy); ctx.lineTo(hx - 1, hy); ctx.stroke();

    // Black tuxedo left sleeve + crisp white cuff at bottom-left origin
    ctx.fillStyle = "#14161c";
    ctx.fillRect(10, VIEW_H - 18, 28, 22);
    ctx.fillStyle = "#292d38";
    ctx.fillRect(14, VIEW_H - 16, 10, 18);
    ctx.fillStyle = "#eef2f6";
    ctx.fillRect(28, VIEW_H - 18, 12, 10);

    // Drawn grabbed item inside fist while retracting
    if (closed && grabAnim.sprite && grabAnim.label !== "FULL") {
      ctx.drawImage(grabAnim.sprite, Math.floor(hx - 10), Math.floor(hy - 12), 20, 22);
    }

    // Left 4-finger wooden hand rotated along arm direction!
    const angle = Math.atan2(hy - sy, hx - sx) + Math.PI * 0.5;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    const handSpr = closed ? S.leftHandGrab : S.leftHandOpen;
    ctx.drawImage(handSpr, -14, -14, 28, 28);
    ctx.restore();

    // Floating grab feedback ("FULL", "+1 MAG", "PISTA!")
    if (grabAnim.label) {
      ctx.fillStyle = grabAnim.label === "FULL" ? "#ffb347" : "#5effeb";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(grabAnim.label, Math.floor(grabAnim.tx), Math.floor(grabAnim.ty - 16 - u * 12));
    }
  }

  function drawFirstPersonWeapon() {
    const spr = fireAnim > 0 ? S.weaponFire : S.weaponIdle;
    const { baseX, baseY, normX } = getWeaponAnchor();

    ctx.save();
    const pivotX = baseX + 74;
    const pivotY = baseY + 72;
    ctx.translate(pivotX, pivotY);
    ctx.rotate(normX * 0.20 - recoil * 0.09);
    ctx.drawImage(spr, -74, -72);
    ctx.restore();

    // Visible 3-second reload progress bar right above the weapon!
    if (reloading) {
      const pct = Math.max(0, Math.min(1, 1 - reloadTimer / RELOAD_TIME));
      const bx = W * 0.5 - 48, by = VIEW_H - 34;
      ctx.fillStyle = "rgba(8, 20, 24, 0.86)";
      ctx.fillRect(bx, by, 96, 14);
      ctx.strokeStyle = "#48fff0";
      ctx.strokeRect(bx + 0.5, by + 0.5, 95, 13);
      ctx.fillStyle = "#18a89e";
      ctx.fillRect(bx + 2, by + 2, Math.floor(92 * pct), 10);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillText("RECARGANDO " + reloadTimer.toFixed(1) + "s", W * 0.5, by + 10);
    }
  }

  function drawCrosshair() {
    if (state !== "playing" || isTouchDevice) return;
    const cx = Math.floor(aimX);
    const cy = Math.floor(aimY);
    if (cy >= HUD_Y) return;
    ctx.fillStyle = reloading ? "#ff9f43" : "#4dffb8";
    ctx.fillRect(cx - 6, cy, 4, 1);
    ctx.fillRect(cx + 3, cy, 4, 1);
    ctx.fillRect(cx, cy - 6, 1, 4);
    ctx.fillRect(cx, cy + 3, 1, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx, cy, 1, 1);
  }

  function drawHUD() {
    ctx.fillStyle = "#161920";
    ctx.fillRect(0, HUD_Y, W, H - HUD_Y);
    ctx.fillStyle = "#3c4654";
    ctx.fillRect(0, HUD_Y, W, 2);
    ctx.fillStyle = "#2ce6d2";
    ctx.fillRect(0, HUD_Y + 2, W, 1);

    // LEFT: 3 RED WOODEN HEARTS WITH HALF-HEART PRECISION (6 hits total!)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SALUD", 8, HUD_Y + 10);
    for (let i = 0; i < 3; i++) {
      const heartVal = hp - i * 2;
      const hSpr = heartVal >= 2 ? S.heartFull : heartVal === 1 ? S.heartHalf : S.heartEmpty;
      ctx.drawImage(hSpr, 7 + i * 22, HUD_Y + 13, 20, 18);
    }

    // LEFT-MID: TAPPABLE RELOAD BUTTON
    const lowAmmo = ammo <= 3 || reloading;
    ctx.fillStyle = reloading ? "#2b3d3c" : lowAmmo && Math.floor(time * 6) % 2 === 0 ? "#186b63" : "#1f2a33";
    ctx.fillRect(RELOAD_BTN.x, RELOAD_BTN.y, RELOAD_BTN.w, RELOAD_BTN.h);
    ctx.strokeStyle = reloading ? "#5effbd" : lowAmmo ? "#4dffb8" : "#4b5a6b";
    ctx.strokeRect(RELOAD_BTN.x + 0.5, RELOAD_BTN.y + 0.5, RELOAD_BTN.w - 1, RELOAD_BTN.h - 1);
    ctx.fillStyle = reloading ? "#5effbd" : "#e2f8f5";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.fillText(reloading ? "RECARGA" : "RELOAD [R]", RELOAD_BTN.x + RELOAD_BTN.w * 0.5, RELOAD_BTN.y + 13);

    // CENTER: STICK BOB (AGENT B) DOOM PORTRAIT
    const faceBoxX = Math.floor(W * 0.5 - 16);
    const faceBoxY = HUD_Y + 4;
    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(faceBoxX - 2, faceBoxY - 1, 36, 32);
    ctx.strokeStyle = "#5c3d1e";
    ctx.strokeRect(faceBoxX - 1.5, faceBoxY - 0.5, 35, 31);
    const faceSpr = S.paluFace[faceMood] || S.paluFace.normal;
    ctx.drawImage(faceSpr, faceBoxX + 2, faceBoxY + 1, 28, 28);

    // RIGHT-MID: AMMO "19 | 2x" + 19-shot bar
    const ammoX = 216;
    ctx.fillStyle = ammo === 0 && reserve === 0 ? "#ff5c6c" : "#7afce8";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "left";
    ctx.fillText(ammo + " | " + reserve + "x", ammoX, HUD_Y + 13);

    // Compact 19-shot bar + reserve mag icons
    ctx.fillStyle = "#1c232b";
    ctx.fillRect(ammoX, HUD_Y + 17, 78, 10);
    ctx.strokeStyle = "#3c4c5c";
    ctx.strokeRect(ammoX + 0.5, HUD_Y + 17.5, 77, 9);
    const fillW = reloading
      ? Math.floor(76 * (1 - reloadTimer / RELOAD_TIME))
      : Math.floor(76 * (ammo / MAX_AMMO));
    ctx.fillStyle = reloading ? "#ff9f43" : "#2ef5df";
    ctx.fillRect(ammoX + 1, HUD_Y + 18, fillW, 8);

    // FAR RIGHT: SCORE + CLUES COUNTER
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe88a";
    ctx.font = "bold 8px monospace";
    ctx.fillText("PISTAS " + cluesFound + "/5", W - 8, HUD_Y + 13);
    ctx.fillStyle = "#7afce8";
    ctx.font = "bold 9px monospace";
    ctx.fillText(String(score).padStart(5, "0"), W - 8, HUD_Y + 26);
  }

  function drawIntroPanelArt(kind, x, y, w, h) {
    ctx.fillStyle = "#08181c";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#1d6e73";
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const cx = x + w * 0.5, cy = y + h * 0.5;
    if (kind === "ship") {
      // Alien observer ship + purple eye + Bob & Leo escape pod
      ctx.fillStyle = "#262238";
      ctx.fillRect(cx - 40, cy - 8, 80, 16);
      ctx.fillStyle = "#483f66";
      ctx.fillRect(cx - 24, cy - 16, 48, 10);
      ctx.drawImage(S.observer[1], cx - 14, cy - 14, 28, 28);
      ctx.fillStyle = "#48fff0";
      ctx.fillRect(cx + 42, cy - 2, 16, 4);
    } else if (kind === "carved") {
      // Stick Bob with carved B!
      ctx.drawImage(S.paluFull, cx - 24, cy - 28, 42, 56);
      ctx.fillStyle = "#b48750";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "left";
      ctx.fillText("B", cx + 22, cy + 4);
    } else if (kind === "gun") {
      // Consciousness gun glowing flash!
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38);
      g.addColorStop(0, "rgba(120, 255, 240, 0.85)");
      g.addColorStop(1, "rgba(12, 40, 44, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.drawImage(S.weaponFire, cx - 44, cy - 28, 84, 62);
    } else if (kind === "notebook") {
      // Bob's notebook page + Agent 014 badge
      ctx.drawImage(S.cluePage, cx - 42, cy - 24, 40, 44);
      ctx.fillStyle = "#22d3c5";
      ctx.fillRect(cx + 8, cy - 16, 44, 28);
      ctx.strokeStyle = "#ffffff";
      ctx.strokeRect(cx + 8.5, cy - 15.5, 43, 27);
      ctx.fillStyle = "#082024";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("AGENT", cx + 30, cy - 4);
      ctx.fillText("014 · B", cx + 30, cy + 7);
    } else {
      // Forest to desert path preview + Stick Bob
      ctx.fillStyle = "#18949e";
      ctx.fillRect(x + 1, y + 1, w - 2, h * 0.45);
      ctx.fillStyle = "#2e5c1f";
      ctx.fillRect(x + 1, y + h * 0.45, w * 0.5, h * 0.55 - 1);
      ctx.fillStyle = "#c9a462";
      ctx.fillRect(x + w * 0.5, y + h * 0.45, w * 0.5 - 1, h * 0.55 - 1);
      ctx.drawImage(S.trees[0], x + 12, y + 8, 30, 46);
      ctx.drawImage(S.cactus[0], x + w - 40, y + 16, 24, 40);
      ctx.drawImage(S.paluFull, cx - 16, y + 14, 32, 42);
    }
  }

  function drawOverlays() {
    ctx.fillStyle = "rgba(15, 23, 30, 0.7)";
    ctx.fillRect(MUTE_BTN.x, MUTE_BTN.y, MUTE_BTN.w, MUTE_BTN.h);
    ctx.strokeStyle = "#2ce6d2";
    ctx.strokeRect(MUTE_BTN.x + 0.5, MUTE_BTN.y + 0.5, MUTE_BTN.w - 1, MUTE_BTN.h - 1);
    ctx.fillStyle = "#e2f8f5";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText(A.isMuted() ? "OFF" : "SFX", MUTE_BTN.x + MUTE_BTN.w * 0.5, MUTE_BTN.y + 11);

    if (hurtFlash > 0) {
      ctx.fillStyle = "rgba(220, 30, 45, " + (hurtFlash * 0.65) + ")";
      ctx.fillRect(0, 0, W, VIEW_H);
    }

    if (glitchFlicker > 0) {
      const gy = Math.floor(Math.random() * (VIEW_H - 12));
      ctx.fillStyle = "rgba(44, 230, 210, 0.25)";
      ctx.fillRect(0, gy, W, 3);
      ctx.fillStyle = "rgba(217, 70, 239, 0.2)";
      ctx.fillRect(0, gy + 4, W, 2);
    }

    if (state === "playing" && bannerTimer > 0) {
      ctx.fillStyle = "rgba(10, 26, 30, 0.80)";
      ctx.fillRect(W * 0.5 - 112, 10, 224, 18);
      ctx.strokeStyle = "#4dffb8";
      ctx.strokeRect(W * 0.5 - 111.5, 10.5, 223, 17);
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, W * 0.5, 22);
    }

    // Notebook Clue Card overlay (auto-wrapped cleanly inside box!)
    if (state === "playing" && clueCardTimer > 0 && clueCardText) {
      const words = clueCardText.split(" ");
      let line1 = "", line2 = "";
      for (const wd of words) {
        if (!line2 && (line1 + " " + wd).trim().length <= 54) line1 = (line1 + " " + wd).trim();
        else line2 = (line2 + " " + wd).trim();
      }
      const boxH = line2 ? 38 : 30;
      ctx.fillStyle = "rgba(24, 20, 14, 0.92)";
      ctx.fillRect(24, 32, W - 48, boxH);
      ctx.strokeStyle = "#ffe88a";
      ctx.strokeRect(24.5, 32.5, W - 49, boxH - 1);
      ctx.drawImage(S.cluePage, 30, 38, 18, 20);
      ctx.fillStyle = "#ffe88a";
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "left";
      ctx.fillText("CUADERNO DE BOB", 54, 43);
      ctx.fillStyle = "#f8f1dc";
      ctx.font = "7px monospace";
      ctx.fillText(line1, 54, 54);
      if (line2) ctx.fillText(line2, 54, 64);
    }

    if (state === "playing" && quipTimer > 0) {
      ctx.fillStyle = "rgba(10, 14, 20, 0.74)";
      ctx.fillRect(W * 0.5 - 140, VIEW_H - 16, 280, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillText(quipText, W * 0.5, VIEW_H - 8);
    }

    // --- INTRO STORY PANELS (Capítulo 1: Agente B) ---
    if (state === "intro") {
      const panel = INTRO_PANELS[introIdx] || INTRO_PANELS[0];
      ctx.fillStyle = "rgba(5, 16, 20, 0.72)";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(10, 24, 30, 0.94)";
      ctx.fillRect(24, 16, W - 48, H - 32);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(25, 17, W - 50, H - 34);
      ctx.lineWidth = 1;

      // Skip button
      ctx.fillStyle = "#19353c";
      ctx.fillRect(SKIP_BTN.x, SKIP_BTN.y, SKIP_BTN.w, SKIP_BTN.h);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(SKIP_BTN.x + 0.5, SKIP_BTN.y + 0.5, SKIP_BTN.w - 1, SKIP_BTN.h - 1);
      ctx.fillStyle = "#e2fffb";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("SALTAR >>", SKIP_BTN.x + SKIP_BTN.w * 0.5, SKIP_BTN.y + 12);

      // Chapter / Panel title
      ctx.textAlign = "left";
      ctx.fillStyle = "#5effbd";
      ctx.font = "bold 12px monospace";
      ctx.fillText(panel.title, 38, 36);

      // Pixel-art illustration box
      drawIntroPanelArt(panel.art, 38, 44, W - 76, 68);

      // Story lines in Spanish
      ctx.fillStyle = "#e8f4f2";
      ctx.font = "9px monospace";
      panel.lines.forEach((line, idx) => {
        ctx.fillText(line, 38, 130 + idx * 14);
      });

      // Tap to continue prompt
      const blink = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = blink ? "#7afce8" : "#3aaea6";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "right";
      ctx.fillText(
        (introIdx < INTRO_PANELS.length - 1 ? "TOCA PARA CONTINUAR " : "TOCA PARA INICIAR MISION ") +
        "(" + (introIdx + 1) + "/" + INTRO_PANELS.length + ")",
        W - 38, H - 24
      );
    }

    // --- TITLE SCREEN ---
    if (state === "title") {
      ctx.fillStyle = "rgba(7, 22, 26, 0.45)";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(12, 26, 32, 0.88)";
      ctx.fillRect(36, 18, W - 72, H - 36);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(37, 19, W - 74, H - 38);
      ctx.lineWidth = 1;

      ctx.drawImage(S.paluFull, 50, 40, 72, 96);

      ctx.textAlign = "left";
      ctx.fillStyle = "#083033";
      ctx.font = "bold 22px monospace";
      ctx.fillText("STICK BOB", 136, 58);
      ctx.fillStyle = "#5effbd";
      ctx.fillText("STICK BOB", 134, 56);

      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 10px monospace";
      ctx.fillText("AGENTE B · PLANETA 101X", 135, 72);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "8px monospace";
      ctx.fillText("CAPITULO 1: HISTORIA DE LEO", 135, 88);
      ctx.fillText("TOCA ENEMIGOS PARA DISPARAR (19 | 2x)", 135, 101);
      ctx.fillText("TOCA MUNICION/PISTAS PARA AGARRAR", 135, 113);
      ctx.fillText("RELOAD 3s: BOTON / SWIPE / [R]", 135, 125);

      const pulse = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = pulse ? "#18a89e" : "#127a75";
      ctx.fillRect(135, 138, 184, 26);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(135.5, 138.5, 183, 25);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("TAP TO START", 135 + 92, 155);

      for (let i = 0; i < 3; i++) {
        ctx.drawImage(S.heartFull, 58 + i * 19, 148, 16, 14);
      }
    }

    // --- WIN / LOSE SCREEN ---
    if (state === "win" || state === "lose") {
      ctx.fillStyle = "rgba(8, 14, 18, 0.72)";
      ctx.fillRect(0, 0, W, VIEW_H);

      ctx.fillStyle = "#121d24";
      ctx.fillRect(54, 24, W - 108, 142);
      ctx.strokeStyle = state === "win" ? "#5effbd" : "#ff4d5a";
      ctx.lineWidth = 2;
      ctx.strokeRect(55, 25, W - 110, 140);
      ctx.lineWidth = 1;

      ctx.textAlign = "center";
      ctx.fillStyle = state === "win" ? "#5effbd" : "#ff5c6c";
      ctx.font = "bold 15px monospace";
      ctx.fillText(state === "win" ? "MISION COMPLETADA!" : "AGENTE B CAIDO", W * 0.5, 48);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "8px monospace";
      const sub = state === "win"
        ? "Stick Bob cruzo del bosque al desierto rumbo al Planeta 101."
        : "Volviste a ser lena. Los Observadores sonrien.";
      ctx.fillText(sub, W * 0.5, 66);

      const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 10px monospace";
      ctx.fillText("SCORE: " + score + "   PRECISION: " + acc + "%", W * 0.5, 92);

      ctx.fillStyle = "#ffe88a";
      ctx.font = "bold 8px monospace";
      ctx.fillText("PISTAS DEL CUADERNO: " + cluesFound + "/5   SECTOR: " + (sectorIdx + 1) + "/3", W * 0.5, 110);

      ctx.fillStyle = "#18a89e";
      ctx.fillRect(W * 0.5 - 74, 128, 148, 24);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(W * 0.5 - 73.5, 128.5, 147, 23);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px monospace";
      ctx.fillText("JUGAR DE NUEVO", W * 0.5, 144);
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeTimer * 16;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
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

  // --- INPUT HANDLING ---
  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener("mousemove", (e) => {
    if (isTouchDevice) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    aimX = pt.x;
    aimY = pt.y;
  });

  canvas.addEventListener("mousedown", (e) => {
    if (isTouchDevice) return;
    if (e.button === 2) {
      startReload();
      return;
    }
    const pt = clientToCanvas(e.clientX, e.clientY);
    shootAt(pt.x, pt.y);
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    isTouchDevice = true;
    const t = e.changedTouches[0];
    if (!t) return;
    touchStartY = t.clientY;
    const pt = clientToCanvas(t.clientX, t.clientY);
    shootAt(pt.x, pt.y);
  }, { passive: false });

  canvas.addEventListener("touchend", (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    if (t && touchStartY !== null && t.clientY - touchStartY > 55) {
      startReload();
    }
    touchStartY = null;
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") {
      startReload();
    } else if ((e.key === " " || e.key === "Enter") && state !== "playing") {
      if (state === "intro") {
        introIdx++;
        if (introIdx >= INTRO_PANELS.length) startGame();
      } else {
        beginIntro();
      }
    }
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
    getState: () => ({ state, introIdx, hp, ammo, reserve, cluesFound, score, sectorIdx, biomeT: getBiomeT() }),
    showIntro: (idx = 0) => {
      state = "intro";
      introIdx = idx;
      render();
    },
    showcasePickup: () => {
      startGame();
      biomeOverride = 0.0;
      initScenery();
      hp = 5; // Show 2.5 wooden hearts (half-heart damage clearly visible!)
      ammo = 14;
      reserve = 1;
      const targetZ = camZ + 10.5;
      const targetX = pathCenter(targetZ) - 1.1;
      enemies = [
        { type: "ammo", x: targetX, y: 0.65, z: targetZ, hp: 1, maxHp: 1, hitFlash: 0, bob: 0 },
        { type: "glitch", x: pathCenter(camZ + 15) + 1.2, y: 0, z: camZ + 15, vz: -1.1, hp: 2, maxHp: 2, hitFlash: 0, anim: 0 },
        { type: "observer", x: pathCenter(camZ + 19) + 1.8, y: 2.0, z: camZ + 19, hoverZ: 18, baseX: 1.8, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 0.4, charging: true, anim: 0 }
      ];
      const p = project(targetX, 0.65, targetZ);
      grabAnim = { tx: p.sx, ty: p.sy, t: 0.17, duration: 0.42, sprite: S.ammoMag, label: "+1 MAG" };
      aimX = W * 0.52; aimY = VIEW_H * 0.46; gunX = aimX; gunY = aimY;
      quipText = "MANO IZQUIERDA ELASTICA: +1 CARTUCHO!";
      quipTimer = 2.0;
      render();
    },
    showcaseDesert: () => {
      startGame();
      sectorIdx = 2;
      camZ = 210;
      biomeOverride = 1.0;
      initScenery();
      hp = 4; // 2 full hearts
      ammo = 11;
      reserve = 2;
      cluesFound = 3;
      bannerText = SECTORS[2].name;
      bannerTimer = 2.0;
      clueCardText = CLUE_TEXTS[2];
      clueCardTimer = 4.0;
      enemies = [
        { type: "clue", clueIdx: 3, x: pathCenter(camZ + 9.5) - 0.8, y: 0.5, z: camZ + 9.5, hp: 1, maxHp: 1, hitFlash: 0, bob: 0 },
        { type: "observer", x: pathCenter(camZ + 16) + 1.4, y: 2.0, z: camZ + 16, hoverZ: 15, baseX: 1.4, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 0.5, charging: true, anim: 0 }
      ];
      aimX = W * 0.48; aimY = VIEW_H * 0.46; gunX = aimX; gunY = aimY;
      quipTimer = 0;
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
