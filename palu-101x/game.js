// PALU: Planeta 101X — On-Rails House of the Dead-style Pixel FPS
// Built for iPhone Safari (tap to shoot) & PC (mouse aim & click)
(() => {
  const W = 384;
  const H = 216;
  const VIEW_H = 180; // 3D viewport height; bottom 36px is the Doom HUD
  const HORIZON = 98; // Low eye-level horizon so trees, grass & enemies tower over tiny Palu!
  const CAM_H = 0.68; // Tiny Palu camera height close to the forest floor!
  const HUD_Y = VIEW_H;
  const MAX_HEARTS = 3;
  const MAX_AMMO = 6;
  const RELOAD_TIME = 0.85;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  const S = window.PaluSprites;
  const A = window.PaluAudio;

  // Offscreen buffer for fast scanline floor rendering (full height down to H for title screen too!)
  const groundH = H - HORIZON;
  const groundImg = ctx.createImageData(W, groundH);
  const groundBuf = groundImg.data;

  // Precompute deterministic chunky pixel dirt & grass textures
  const TEX = 64;
  const dirtTex = new Uint8Array(TEX * TEX * 3);
  const grassTex = new Uint8Array(TEX * TEX * 3);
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
    for (let i = 0; i < TEX * TEX; i++) {
      const r = rand();
      const dCol = r > 0.95 ? dirtPal[5] : dirtPal[Math.floor(rand() * 5)];
      dirtTex[i * 3] = dCol[0];
      dirtTex[i * 3 + 1] = dCol[1];
      dirtTex[i * 3 + 2] = dCol[2];

      const gCol = grassPal[Math.floor(rand() * grassPal.length)];
      grassTex[i * 3] = gCol[0];
      grassTex[i * 3 + 1] = gCol[1];
      grassTex[i * 3 + 2] = gCol[2];
    }
  })();

  const KILL_QUIPS = [
    "ERROR 404: ALMA NO ENCONTRADA",
    "RESPAWN DENEGADO, AMIGO.",
    "OTRO OBSERVADOR CIEGO.",
    "CONCIENCIA DESINSTALADA.",
    "BOB NI SE ENTERO DE ESTA.",
    "SISTEMA: ESO DOLIO EN 16-BIT.",
    "NIETZSCHE APROBARIA ESE TIRO.",
    "POLVO DE PIXELES.",
    "BUEN ESMOQUIN, MAL DIA."
  ];
  const HURT_QUIPS = [
    "ASTILLAS EN EL ESMOQUIN!",
    "ESO DEJO MARCA EN LA MADERA.",
    "CUIDADO CON EL BARNIZ!",
    "LA SIMULACION PEGA DURO."
  ];

  const SECTORS = [
    { name: "SECTOR 1: SENDERO 101X", count: 8, spawnRate: 1.85, speed: 5.6 },
    { name: "SECTOR 2: CLARO CORRUPTO", count: 12, spawnRate: 1.45, speed: 6.2 },
    { name: "SECTOR 3: NUCLEO OBSERVADOR", count: 16, spawnRate: 1.18, speed: 6.8 }
  ];

  function pathCenter(z) {
    return Math.sin(z * 0.055) * 3.4 + Math.sin(z * 0.021) * 1.9;
  }

  let state = "title";
  let time = 0;
  let camZ = 0;
  let stepPhase = 0;
  let lastStepHalf = 0;

  let hearts = MAX_HEARTS;
  let ammo = MAX_AMMO;
  let reloading = false;
  let reloadTimer = 0;
  let score = 0;
  let shotsFired = 0;
  let shotsHit = 0;

  let sectorIdx = 0;
  let sectorSpawned = 0;
  let sectorCleared = 0;
  let spawnTimer = 0.8;
  let bannerText = "";
  let bannerTimer = 0;
  let quipText = "";
  let quipTimer = 0;

  let aimX = W * 0.46;
  let aimY = VIEW_H * 0.46;
  let gunX = W * 0.46;
  let gunY = VIEW_H * 0.46;
  let fireAnim = 0;
  let recoil = 0;
  let hurtFlash = 0;
  let invulnTimer = 0;
  let shakeTimer = 0;
  let glitchFlicker = 0;
  let faceMood = "normal";
  let faceMoodTimer = 0;
  let faceGlanceTimer = 2.0;

  let touchStartY = null;
  let isTouchDevice = false;

  let scenery = [];
  let enemies = [];
  let orbs = [];
  let beams = [];
  let particles = [];

  const RELOAD_BTN = { x: 84, y: HUD_Y + 7, w: 66, h: 22 };
  const MUTE_BTN = { x: W - 26, y: 6, w: 20, h: 16 };

  function initScenery() {
    scenery = [];
    for (let z = 3.5; z < 96; z += 2.1) {
      spawnSceneryRow(z);
    }
  }

  function spawnSceneryRow(z) {
    const pc = pathCenter(z);
    scenery.push({
      kind: "tree",
      x: pc - (3.4 + Math.random() * 6.0),
      z: z + (Math.random() - 0.5) * 1.3,
      variant: Math.floor(Math.random() * 3),
      scale: 1.08 + Math.random() * 0.35
    });
    scenery.push({
      kind: "tree",
      x: pc + (3.4 + Math.random() * 6.0),
      z: z + (Math.random() - 0.5) * 1.3,
      variant: Math.floor(Math.random() * 3),
      scale: 1.08 + Math.random() * 0.35
    });
    if (Math.random() < 0.68) {
      const side = Math.random() < 0.5 ? -1 : 1;
      scenery.push({
        kind: "tree",
        x: pc + side * (7.2 + Math.random() * 6.2),
        z: z + Math.random() * 1.5,
        variant: Math.floor(Math.random() * 3),
        scale: 1.15 + Math.random() * 0.35
      });
    }
    // Tall grass tufts right along the dirt path edges (towering near tiny Palu!)
    for (const side of [-1, 1]) {
      scenery.push({
        kind: "grass",
        x: pc + side * (1.85 + Math.random() * 1.4),
        z: z + Math.random() * 1.1,
        variant: Math.floor(Math.random() * 2),
        scale: 1.15 + Math.random() * 0.4
      });
    }
  }

  function resetGame() {
    camZ = 0;
    stepPhase = 0;
    lastStepHalf = 0;
    hearts = MAX_HEARTS;
    ammo = MAX_AMMO;
    reloading = false;
    reloadTimer = 0;
    score = 0;
    shotsFired = 0;
    shotsHit = 0;
    sectorIdx = 0;
    sectorSpawned = 0;
    sectorCleared = 0;
    spawnTimer = 0.7;
    bannerText = SECTORS[0].name;
    bannerTimer = 2.4;
    quipText = "ERES PEQUENO, PERO TU PISTOLA NO.";
    quipTimer = 2.6;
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

  function startGame() {
    A.ensure();
    resetGame();
    state = "playing";
    A.playSectorClear();
  }

  function startReload() {
    if (reloading || ammo >= MAX_AMMO || state !== "playing") return;
    reloading = true;
    reloadTimer = RELOAD_TIME;
    A.playReload();
  }

  function spawnThreat() {
    const z = camZ + 38 + Math.random() * 10;
    const pc = pathCenter(z);
    const r = Math.random();

    if (hearts < MAX_HEARTS && Math.random() < 0.16 && !enemies.some(e => e.type === "heart")) {
      enemies.push({
        type: "heart",
        x: pc + (Math.random() - 0.5) * 3.0,
        y: 1.0,
        z: camZ + 34,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        bob: Math.random() * 6
      });
    }

    if (r < 0.44) {
      enemies.push({
        type: "glitch",
        x: pc + (Math.random() - 0.5) * 3.2,
        y: 0,
        z,
        vx: (Math.random() - 0.5) * 1.4,
        vz: -(1.9 + sectorIdx * 0.65 + Math.random() * 0.8),
        hp: sectorIdx >= 2 ? 2 : 1,
        maxHp: sectorIdx >= 2 ? 2 : 1,
        hitFlash: 0,
        anim: Math.random() * 10
      });
    } else if (r < 0.78) {
      enemies.push({
        type: "observer",
        x: pc + (Math.random() - 0.5) * 4.0,
        y: 1.85 + Math.random() * 1.1,
        z: camZ + 30 + Math.random() * 10,
        hoverZ: 11 + Math.random() * 6.5,
        baseX: (Math.random() - 0.5) * 3.1,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        shootTimer: 1.4 + Math.random() * 1.1,
        charging: false,
        anim: Math.random() * 10
      });
    } else {
      enemies.push({
        type: "obstacle",
        x: pc + (Math.random() - 0.5) * 1.4,
        y: 0,
        z: camZ + 36,
        hp: 2,
        maxHp: 2,
        hitFlash: 0,
        anim: 0
      });
    }
    sectorSpawned++;
  }

  function project(wx, wy, wz) {
    const dz = wz - camZ;
    if (dz <= 0.6) return null;
    const camX = pathCenter(camZ);
    const focal = 178;
    const scale = focal / dz;
    const sx = W * 0.5 + (wx - camX) * scale;
    const bobOffset = Math.sin(stepPhase) * 1.8;
    const sy = HORIZON + (CAM_H - wy) * scale + bobOffset;
    return { sx, sy, scale, dz };
  }

  function spawnDissolve(sx, sy, scale, colors, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: sx + (Math.random() - 0.5) * Math.max(10, scale * 0.9),
        y: sy - Math.random() * Math.max(12, scale * 1.2),
        vx: (Math.random() - 0.5) * 90,
        vy: -25 - Math.random() * 85,
        size: Math.random() < 0.5 ? 2 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function damagePlayer(reason) {
    if (invulnTimer > 0 || state !== "playing") return;
    hearts = Math.max(0, hearts - 1);
    hurtFlash = 0.55;
    invulnTimer = 0.75;
    shakeTimer = 0.28;
    glitchFlicker = 0.22;
    faceMood = "hurt";
    faceMoodTimer = 0.75;
    quipText = reason || HURT_QUIPS[Math.floor(Math.random() * HURT_QUIPS.length)];
    quipTimer = 2.0;
    A.playHurt();

    if (hearts <= 0) {
      state = "lose";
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
    const bobX = Math.cos(stepPhase * 0.5) * 2.6;
    const bobY = Math.abs(Math.sin(stepPhase)) * 3.4;
    let reloadDip = 0;
    if (reloading) {
      const p = 1 - reloadTimer / RELOAD_TIME;
      reloadDip = Math.sin(p * Math.PI) * 52;
    }
    const baseX = W * 0.5 + 14 + normX * 42 + bobX;
    const baseY = VIEW_H - 86 + normY * 12 + bobY + recoil * 9 + reloadDip;
    return { baseX, baseY, normX };
  }

  function shootAt(tx, ty) {
    A.ensure();

    if (tx >= MUTE_BTN.x && tx <= MUTE_BTN.x + MUTE_BTN.w && ty >= MUTE_BTN.y && ty <= MUTE_BTN.y + MUTE_BTN.h) {
      A.toggleMute();
      return;
    }

    if (state === "title") {
      startGame();
      return;
    }
    if (state === "win" || state === "lose") {
      if (ty > 125 && ty < 178) {
        startGame();
      }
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

    const pad = isTouchDevice ? 13 : 8;
    let hitSomething = false;

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const p = project(o.x, o.y, o.z);
      if (!p) continue;
      const rad = Math.max(10, p.scale * 0.45) + pad;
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
        .map((e, idx) => ({ e, idx, p: project(e.x, e.y, e.z) }))
        .filter(item => item.p && item.p.dz > 1.2 && item.p.dz < 55)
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
        } else if (e.type === "obstacle") {
          hw = p.scale * 1.12 + pad;
          hh = p.scale * 0.72 + pad;
          cy = p.sy - hh * 0.42;
        } else {
          hw = p.scale * 0.58 + pad;
          hh = p.scale * 0.58 + pad;
          cy = p.sy;
        }

        if (Math.abs(tx - p.sx) <= hw && Math.abs(ty - cy) <= hh) {
          shotsHit++;
          hitSomething = true;
          e.hp--;
          e.hitFlash = 0.14;

          if (e.type === "heart") {
            hearts = Math.min(MAX_HEARTS, hearts + 1);
            score += 75;
            spawnDissolve(p.sx, cy, p.scale, ["#ff4d4d", "#ffb3b3", "#a87c49"], 14);
            quipText = "+1 CORAZON DE MADERA!";
            quipTimer = 1.6;
            A.playHeal();
            enemies.splice(enemies.indexOf(e), 1);
          } else if (e.hp <= 0) {
            const pts = e.type === "observer" ? 150 : e.type === "obstacle" ? 80 : 100;
            score += pts;
            const cols = e.type === "observer"
              ? ["#a855f7", "#e879f9", "#2ce6d2", "#ffffff"]
              : e.type === "obstacle"
              ? ["#754d2b", "#ff2a6d", "#00f5d4", "#3a2210"]
              : ["#00f0d8", "#ff2a85", "#7afce8", "#1a1c28"];
            spawnDissolve(p.sx, cy, p.scale, cols, 20);
            glitchFlicker = 0.08;
            A.playDissolve();
            if (Math.random() < 0.65) showQuip();
            enemies.splice(enemies.indexOf(e), 1);
            sectorCleared++;
          } else {
            e.z += 1.4;
            spawnDissolve(p.sx, cy, p.scale * 0.5, ["#4dffb8", "#ffffff"], 8);
            A.playHit();
          }
          break;
        }
      }
    }

    if (ammo === 0) {
      startReload();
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

    gunX += (aimX - gunX) * Math.min(1, dt * 16);
    gunY += (aimY - gunY) * Math.min(1, dt * 16);

    if (Math.random() < dt * 0.22) {
      glitchFlicker = 0.06;
    }

    const walkSpeed = state === "playing" ? SECTORS[sectorIdx].speed : 3.0;
    camZ += walkSpeed * dt;

    if (state === "playing") {
      stepPhase += dt * walkSpeed * 1.55;
      const half = Math.floor(stepPhase / Math.PI);
      if (half !== lastStepHalf) {
        lastStepHalf = half;
        A.playStep(half % 2 === 0);
      }
    } else {
      stepPhase += dt * 3.0;
    }

    let maxZ = 0;
    for (let i = scenery.length - 1; i >= 0; i--) {
      if (scenery[i].z < camZ - 1.5) {
        scenery.splice(i, 1);
      } else if (scenery[i].z > maxZ) {
        maxZ = scenery[i].z;
      }
    }
    while (maxZ < camZ + 92) {
      maxZ += 2.1;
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

    if (reloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloading = false;
        ammo = MAX_AMMO;
      }
    }

    if (faceMoodTimer > 0) {
      faceMoodTimer -= dt;
      if (faceMoodTimer <= 0) {
        faceMood = hearts === 1 ? "low" : "normal";
      }
    } else if (hearts > 1) {
      faceGlanceTimer -= dt;
      if (faceGlanceTimer <= 0) {
        faceGlanceTimer = 1.6 + Math.random() * 2.0;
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
        spawnTimer = sec.spawnRate * (0.75 + Math.random() * 0.5);
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.anim = (e.anim || 0) + dt;

      if (e.type === "glitch") {
        e.z += e.vz * dt;
        const targetX = pathCenter(e.z);
        e.x += (targetX - e.x) * dt * 0.8 + Math.sin(e.anim * 7) * dt * 1.3;
        if (e.z <= camZ + 2.4) {
          enemies.splice(i, 1);
          sectorCleared++;
          damagePlayer("UN GLITCH TE MORDIO EL ESMOQUIN!");
        }
      } else if (e.type === "observer") {
        const targetZ = camZ + e.hoverZ;
        if (e.z < targetZ) {
          e.z += (targetZ - e.z) * Math.min(1, dt * 4);
        } else {
          e.z -= 2.4 * dt;
        }
        e.x = pathCenter(e.z) + e.baseX + Math.sin(e.anim * 2.1) * 1.3;
        e.y = 1.85 + Math.sin(e.anim * 3.0) * 0.35;

        e.shootTimer -= dt;
        e.charging = e.shootTimer < 0.55;
        if (e.shootTimer <= 0) {
          e.shootTimer = Math.max(1.3, 2.35 - sectorIdx * 0.25) + Math.random() * 0.6;
          e.charging = false;
          orbs.push({
            x: e.x,
            y: e.y,
            z: e.z - 0.5,
            speed: 5.5 + sectorIdx * 0.8,
            anim: 0
          });
        }
      } else if (e.type === "obstacle") {
        if (e.z <= camZ + 2.3) {
          enemies.splice(i, 1);
          sectorCleared++;
          damagePlayer("CHOCASTE CON UN TRONCO GLITCH!");
        }
      } else if (e.type === "heart") {
        e.y = 1.0 + Math.sin(time * 4 + e.bob) * 0.22;
        if (e.z <= camZ + 1.5) {
          enemies.splice(i, 1);
        }
      }
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.anim += dt;
      o.z -= o.speed * dt;
      const camX = pathCenter(camZ);
      o.x += (camX - o.x) * dt * 0.7;
      o.y += (CAM_H + 0.1 - o.y) * dt * 0.75;
      if (o.z <= camZ + 1.9) {
        orbs.splice(i, 1);
        damagePlayer("IMPACTO DE ORBE OBSERVADOR!");
      }
    }

    const activeHostiles = enemies.filter(e => e.type !== "heart").length;
    if (sectorSpawned >= sec.count && activeHostiles === 0 && orbs.length === 0) {
      if (sectorIdx < SECTORS.length - 1) {
        sectorIdx++;
        sectorSpawned = 0;
        sectorCleared = 0;
        spawnTimer = 1.6;
        bannerText = SECTORS[sectorIdx].name;
        bannerTimer = 2.5;
        A.playSectorClear();
      } else {
        state = "win";
        faceMood = "win";
        A.playSectorClear();
      }
    }
  }

  // --- RENDERING ---

  function drawSky() {
    // Rich turquoise sky with glowing turquoise aura
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON);
    skyGrad.addColorStop(0, "#0b5260");
    skyGrad.addColorStop(0.42, "#15909d");
    skyGrad.addColorStop(0.78, "#2ed9d0");
    skyGrad.addColorStop(1, "#85fff0");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HORIZON);

    // Radiant turquoise glowing aura halo pulsing gently in the sky
    const auraPulse = 1 + Math.sin(time * 1.8) * 0.06;
    const auraX = W * 0.5 - Math.sin(camZ * 0.03) * 26;
    const auraY = HORIZON - 34;
    const aura = ctx.createRadialGradient(auraX, auraY, 8, auraX, auraY, 150 * auraPulse);
    aura.addColorStop(0, "rgba(215, 255, 250, 0.88)");
    aura.addColorStop(0.25, "rgba(92, 252, 232, 0.55)");
    aura.addColorStop(0.58, "rgba(32, 210, 204, 0.22)");
    aura.addColorStop(1, "rgba(11, 82, 96, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, HORIZON);

    // Soft chunky pixel clouds bathed in turquoise light
    ctx.fillStyle = "rgba(225, 255, 252, 0.42)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 84 - camZ * 2.2) % (W + 80) + (W + 80)) % (W + 80) - 40;
      const cy = 14 + (i % 3) * 18;
      ctx.fillRect(Math.floor(cx), cy, 36, 8);
      ctx.fillRect(Math.floor(cx) + 6, cy - 4, 24, 4);
      ctx.fillRect(Math.floor(cx) - 4, cy + 4, 44, 4);
    }

    // Subtle simulation grid & faint scanlines
    ctx.fillStyle = "rgba(150, 255, 244, 0.09)";
    for (let y = 4; y < HORIZON; y += 6) {
      ctx.fillRect(0, y, W, 1);
    }
    const gridShift = (camZ * 4) % 32;
    for (let x = -32; x < W + 32; x += 32) {
      ctx.fillRect(Math.floor(x - gridShift), 0, 1, HORIZON);
    }

    // Distant turquoise-mist treeline silhouette
    ctx.fillStyle = "#16504e";
    for (let x = 0; x < W; x += 8) {
      const h = 10 + Math.floor(Math.abs(Math.sin(x * 0.09 + camZ * 0.04)) * 14);
      ctx.fillRect(x, HORIZON - h, 8, h);
    }
    ctx.fillStyle = "#1f685d";
    for (let x = 4; x < W; x += 12) {
      const h = 6 + Math.floor(Math.abs(Math.cos(x * 0.13 + camZ * 0.06)) * 10);
      ctx.fillRect(x, HORIZON - h, 10, h);
    }
  }

  function drawGround() {
    const camX = pathCenter(camZ);
    const focal = 178;
    const fogR = 66, fogG = 212, fogB = 204;
    const rowsToDraw = state === "title" ? groundH : (VIEW_H - HORIZON);

    for (let row = 0; row < rowsToDraw; row++) {
      const dy = row + 1;
      const dz = (CAM_H * focal) / dy;
      const wz = camZ + dz;
      const pc = pathCenter(wz);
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
          r = dirtTex[ti];
          g = dirtTex[ti + 1];
          b = dirtTex[ti + 2];
          if (distFromPath > 1.62) {
            r = (r * 0.78) | 0;
            g = (g * 0.85) | 0;
            b = (b * 0.75) | 0;
          }
        } else {
          r = grassTex[ti];
          g = grassTex[ti + 1];
          b = grassTex[ti + 2];
          if (simPulse && (Math.abs(Math.floor(wx)) % 4 === 0)) {
            g = Math.min(255, g + 26);
            b = Math.min(255, b + 30);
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
          // Giant towering trees relative to tiny Palu!
          const h = p.scale * 6.4 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.96), Math.ceil(w), Math.ceil(h));
        } else {
          const spr = S.grass[sc.variant];
          // Tall grass blades towering up around tiny Palu!
          const h = p.scale * 1.25 * sc.scale;
          const w = h * (spr.width / spr.height);
          ctx.drawImage(spr, Math.floor(p.sx - w * 0.5), Math.floor(p.sy - h * 0.9), Math.ceil(w), Math.ceil(h));
        }
      } else if (item.kind === "enemy") {
        const e = item.obj;
        let spr, w, h, dx, dy;
        if (e.type === "glitch") {
          spr = S.glitch[Math.floor(time * 9 + e.anim) % 2];
          // Towering Glitch creature over tiny Palu!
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
          // Smooth circular glowing purple aura when charging!
          if (e.charging) {
            const g = ctx.createRadialGradient(p.sx, p.sy, w * 0.15, p.sx, p.sy, w * 0.72);
            g.addColorStop(0, "rgba(232, 121, 249, 0.55)");
            g.addColorStop(1, "rgba(168, 85, 247, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, w * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (e.type === "obstacle") {
          spr = S.obstacle;
          h = p.scale * 1.35;
          w = h * (spr.width / spr.height);
          dx = Math.floor(p.sx - w * 0.5);
          dy = Math.floor(p.sy - h * 0.92);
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

    // LEFT: 3 RED WOODEN HEARTS
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SALUD", 8, HUD_Y + 10);
    for (let i = 0; i < MAX_HEARTS; i++) {
      const hSpr = i < hearts ? S.heartFull : S.heartEmpty;
      ctx.drawImage(hSpr, 7 + i * 22, HUD_Y + 13, 20, 18);
    }

    // LEFT-MID: TAPPABLE RELOAD BUTTON
    const lowAmmo = ammo <= 1 || reloading;
    ctx.fillStyle = reloading ? "#2b3d3c" : lowAmmo && Math.floor(time * 6) % 2 === 0 ? "#186b63" : "#1f2a33";
    ctx.fillRect(RELOAD_BTN.x, RELOAD_BTN.y, RELOAD_BTN.w, RELOAD_BTN.h);
    ctx.strokeStyle = reloading ? "#5effbd" : lowAmmo ? "#4dffb8" : "#4b5a6b";
    ctx.lineWidth = 1;
    ctx.strokeRect(RELOAD_BTN.x + 0.5, RELOAD_BTN.y + 0.5, RELOAD_BTN.w - 1, RELOAD_BTN.h - 1);
    ctx.fillStyle = reloading ? "#5effbd" : "#e2f8f5";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText(reloading ? "RECARGA.." : "RELOAD [R]", RELOAD_BTN.x + RELOAD_BTN.w * 0.5, RELOAD_BTN.y + 14);

    // CENTER: PALU DOOM FACE
    const faceBoxX = Math.floor(W * 0.5 - 16);
    const faceBoxY = HUD_Y + 4;
    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(faceBoxX - 2, faceBoxY - 1, 36, 32);
    ctx.strokeStyle = "#5c3d1e";
    ctx.strokeRect(faceBoxX - 1.5, faceBoxY - 0.5, 35, 31);
    const faceSpr = S.paluFace[faceMood] || S.paluFace.normal;
    ctx.drawImage(faceSpr, faceBoxX + 2, faceBoxY + 1, 28, 28);

    // RIGHT-MID: AMMO CELLS
    const ammoX = 220;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "left";
    ctx.fillText("AMMO " + ammo + "/" + MAX_AMMO, ammoX, HUD_Y + 10);
    for (let i = 0; i < MAX_AMMO; i++) {
      const filled = i < ammo;
      ctx.fillStyle = filled ? "#18a89e" : "#1c232b";
      ctx.fillRect(ammoX + i * 11, HUD_Y + 14, 8, 15);
      if (filled) {
        ctx.fillStyle = "#5effbd";
        ctx.fillRect(ammoX + i * 11 + 2, HUD_Y + 16, 4, 11);
      }
      ctx.strokeStyle = filled ? "#7afce8" : "#34414f";
      ctx.strokeRect(ammoX + i * 11 + 0.5, HUD_Y + 14.5, 7, 14);
    }

    // FAR RIGHT: SCORE & SECTOR
    ctx.textAlign = "right";
    ctx.fillStyle = "#7afce8";
    ctx.font = "bold 10px monospace";
    ctx.fillText(String(score).padStart(5, "0"), W - 8, HUD_Y + 16);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 7px monospace";
    ctx.fillText("SEC " + (sectorIdx + 1) + "/3", W - 8, HUD_Y + 28);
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
      ctx.fillStyle = "rgba(10, 26, 30, 0.78)";
      ctx.fillRect(W * 0.5 - 108, 12, 216, 18);
      ctx.strokeStyle = "#4dffb8";
      ctx.strokeRect(W * 0.5 - 107.5, 12.5, 215, 17);
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, W * 0.5, 24);
    }

    if (state === "playing" && quipTimer > 0) {
      ctx.fillStyle = "rgba(10, 14, 20, 0.74)";
      ctx.fillRect(W * 0.5 - 125, VIEW_H - 18, 250, 13);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillText(quipText, W * 0.5, VIEW_H - 9);
    }

    if (state === "title") {
      ctx.fillStyle = "rgba(7, 22, 26, 0.45)";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(12, 26, 32, 0.88)";
      ctx.fillRect(42, 20, W - 84, H - 40);
      ctx.strokeStyle = "#2ce6d2";
      ctx.lineWidth = 2;
      ctx.strokeRect(43, 21, W - 86, H - 42);
      ctx.lineWidth = 1;

      ctx.drawImage(S.paluFull, 60, 46, 64, 96);

      ctx.textAlign = "left";
      ctx.fillStyle = "#083033";
      ctx.font = "bold 28px monospace";
      ctx.fillText("PALU", 140, 68);
      ctx.fillStyle = "#5effbd";
      ctx.fillText("PALU", 138, 66);

      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 12px monospace";
      ctx.fillText("PLANETA 101X", 139, 84);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "8px monospace";
      ctx.fillText("SIMULACION EN MARCHA · ON-RAILS", 139, 100);
      ctx.fillText("TOCA O HAZ CLIC PARA DISPARAR", 139, 113);
      ctx.fillText("RELOAD: BOTON / SWIPE ABAJO / [R]", 139, 125);

      const pulse = Math.floor(time * 3) % 2 === 0;
      ctx.fillStyle = pulse ? "#18a89e" : "#127a75";
      ctx.fillRect(139, 138, 176, 26);
      ctx.strokeStyle = "#7afce8";
      ctx.strokeRect(139.5, 138.5, 175, 25);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("TAP TO START", 139 + 88, 155);

      for (let i = 0; i < 3; i++) {
        ctx.drawImage(S.heartFull, 65 + i * 19, 150, 16, 14);
      }
    }

    if (state === "win" || state === "lose") {
      ctx.fillStyle = "rgba(8, 14, 18, 0.72)";
      ctx.fillRect(0, 0, W, VIEW_H);

      ctx.fillStyle = "#121d24";
      ctx.fillRect(58, 26, W - 116, 138);
      ctx.strokeStyle = state === "win" ? "#5effbd" : "#ff4d5a";
      ctx.lineWidth = 2;
      ctx.strokeRect(59, 27, W - 118, 136);
      ctx.lineWidth = 1;

      ctx.textAlign = "center";
      ctx.fillStyle = state === "win" ? "#5effbd" : "#ff5c6c";
      ctx.font = "bold 16px monospace";
      ctx.fillText(state === "win" ? "SIMULACION SUPERADA!" : "DESCONECTADO", W * 0.5, 52);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "9px monospace";
      const sub = state === "win"
        ? "Palu salio del bosque sin despeinar el esmoquin."
        : "Volviste a ser lena. Los Observadores sonrien.";
      ctx.fillText(sub, W * 0.5, 70);

      const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
      ctx.fillStyle = "#7afce8";
      ctx.font = "bold 10px monospace";
      ctx.fillText("SCORE: " + score + "   PRECISION: " + acc + "%", W * 0.5, 96);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "8px monospace";
      ctx.fillText("SECTOR ALCANZADO: " + (sectorIdx + 1) + "/3", W * 0.5, 112);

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
      const mag = shakeTimer * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawSky();
    drawGround();
    drawWorldSprites();
    drawBeamsAndParticles();
    if (state === "playing") {
      drawFirstPersonWeapon();
      drawCrosshair();
    }
    ctx.restore();

    if (state !== "title") {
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
    if (t && touchStartY !== null) {
      if (t.clientY - touchStartY > 55) {
        startReload();
      }
    }
    touchStartY = null;
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") {
      startReload();
    } else if ((e.key === " " || e.key === "Enter") && state !== "playing") {
      startGame();
    }
  });

  const rotatePrompt = document.getElementById("rotate-prompt");
  const dismissRotate = document.getElementById("dismiss-rotate");
  if (dismissRotate && rotatePrompt) {
    dismissRotate.addEventListener("click", () => {
      rotatePrompt.classList.add("dismissed");
    });
  }

  window.__paluDebug = {
    getState: () => ({ state, hearts, ammo, score, sectorIdx, enemies: enemies.length, orbs: orbs.length }),
    startGame,
    spawnShowcase: () => {
      if (state !== "playing") startGame();
      enemies = [
        { type: "glitch", x: pathCenter(camZ + 11) - 1.1, y: 0, z: camZ + 11, vx: 0, vz: -1.5, hp: 1, maxHp: 1, hitFlash: 0, anim: 0 },
        { type: "observer", x: pathCenter(camZ + 15) + 1.8, y: 2.1, z: camZ + 15, hoverZ: 15, baseX: 1.8, hp: 2, maxHp: 2, hitFlash: 0, shootTimer: 0.4, charging: true, anim: 0 },
        { type: "obstacle", x: pathCenter(camZ + 20) + 0.3, y: 0, z: camZ + 20, hp: 2, maxHp: 2, hitFlash: 0, anim: 0 }
      ];
      orbs = [
        { x: pathCenter(camZ + 8.5) + 0.7, y: 1.45, z: camZ + 8.5, speed: 3.5, anim: 0 }
      ];
      aimX = W * 0.43;
      aimY = VIEW_H * 0.47;
      gunX = aimX;
      gunY = aimY;
      fireAnim = 0.0; // idle shot so pistol & stick hand read super crisply!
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
