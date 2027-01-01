// Procedural pixel-art sprite generator for PALU: Planeta 101X
// Styled closely after Palu's chunky pixelated forest & wooden-plank tuxedo look.
window.PaluSprites = (() => {
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // 1. Big Chunky Pixel Oak Tree (tall, towering over tiny Palu!)
  function createTree(variant) {
    const w = 68, h = 112;
    const { c, ctx } = makeCanvas(w, h);
    const rng = seededRand(101 + variant * 777);

    const trunkW = variant === 1 ? 15 : variant === 2 ? 11 : 13;
    const cx = 34;
    for (let y = 38; y < 110; y++) {
      const flare = y > 90 ? Math.floor((y - 90) * 0.65) : 0;
      const half = Math.floor(trunkW / 2) + flare;
      for (let x = cx - half; x <= cx + half; x++) {
        if (y > 104 && Math.abs(x - cx) < 2 && variant !== 1) continue;
        const norm = (x - (cx - half)) / Math.max(1, half * 2);
        const ridge = ((x + Math.floor(y / 6) * (variant === 0 ? 1 : 0)) % 3 === 0);
        let col = "#4d321c";
        if (norm < 0.22 || norm > 0.82) col = "#26160b";
        else if (norm < 0.38) col = ridge ? "#3a2312" : "#5c3c22";
        else if (norm > 0.65) col = "#352010";
        else col = ridge ? "#6b4728" : "#4d321c";
        if (rng() < 0.14) col = "#2e1b0d";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // Thick side branches
    ctx.fillStyle = "#3a2312";
    for (let i = 0; i < 11; i++) {
      ctx.fillRect(cx - 5 - i, 48 - Math.floor(i * 0.6), 3, 3);
      ctx.fillRect(cx + 3 + i, 50 - Math.floor(i * 0.55), 3, 3);
    }

    // Layered leafy canopy clusters
    const clusters = variant === 0
      ? [
          { x: 34, y: 28, rx: 27, ry: 21 },
          { x: 18, y: 37, rx: 15, ry: 13 },
          { x: 50, y: 36, rx: 15, ry: 13 },
          { x: 34, y: 14, rx: 18, ry: 12 }
        ]
      : variant === 1
      ? [
          { x: 34, y: 30, rx: 29, ry: 20 },
          { x: 16, y: 40, rx: 14, ry: 12 },
          { x: 52, y: 39, rx: 14, ry: 12 },
          { x: 27, y: 16, rx: 16, ry: 11 },
          { x: 42, y: 17, rx: 15, ry: 11 }
        ]
      : [
          { x: 34, y: 26, rx: 24, ry: 19 },
          { x: 21, y: 36, rx: 14, ry: 12 },
          { x: 47, y: 37, rx: 14, ry: 12 },
          { x: 34, y: 12, rx: 15, ry: 10 }
        ];

    const palette = ["#172d10", "#223f16", "#2f541d", "#416c25", "#56852f", "#6ca03a"];
    for (let y = 2; y < 60; y++) {
      for (let x = 2; x < 66; x++) {
        let inside = false;
        let edgeDist = 99;
        for (const cl of clusters) {
          const dx = (x - cl.x) / cl.rx;
          const dy = (y - cl.y) / cl.ry;
          const d = dx * dx + dy * dy;
          if (d < 1.0) {
            inside = true;
            edgeDist = Math.min(edgeDist, 1.0 - d);
          }
        }
        if (!inside) continue;
        if (edgeDist < 0.16 && rng() < 0.45) continue;
        const light = (1 - y / 60) * 0.65 + (1 - Math.abs(x - 30) / 38) * 0.35 + (rng() - 0.5) * 0.35;
        let idx = Math.max(0, Math.min(palette.length - 1, Math.floor(light * palette.length)));
        if (edgeDist < 0.12 && y > 32) idx = 0;
        if (y < 14 && edgeDist < 0.25 && rng() < 0.32) {
          ctx.fillStyle = "#5fd4b0";
        } else {
          ctx.fillStyle = palette[idx];
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }

    return c;
  }

  // 2. Tall Grass Tuft (lush & tall relative to tiny Palu!)
  function createGrass(variant) {
    const { c, ctx } = makeCanvas(32, 28);
    const rng = seededRand(500 + variant * 91);
    const colors = ["#1c3812", "#2b521a", "#3f6e24", "#578c30", "#72aa3f"];
    const blades = 11 + variant * 2;
    for (let i = 0; i < blades; i++) {
      const bx = 4 + Math.floor((i / (blades - 1)) * 24);
      const bh = 12 + Math.floor(rng() * 15);
      const lean = (rng() - 0.5) * 8;
      for (let step = 0; step < bh; step++) {
        const t = step / bh;
        const x = Math.round(bx + lean * t * t);
        const y = 27 - step;
        const ci = Math.min(colors.length - 1, Math.floor(t * (colors.length - 1)) + (rng() < 0.3 ? 1 : 0));
        ctx.fillStyle = colors[Math.max(0, Math.min(colors.length - 1, ci))];
        ctx.fillRect(x, y, step < 4 ? 2 : 1, 1);
      }
    }
    return c;
  }

  // 3. Simulation Glitch Enemy
  function createGlitchEnemy(frame) {
    const { c, ctx } = makeCanvas(36, 44);
    const rng = seededRand(900 + frame * 1337);
    const shift = frame === 0 ? 0 : 1;

    for (let y = 6; y < 40; y++) {
      const halfW = y < 14 ? 7 + (y - 6) : y < 30 ? 13 : 13 - Math.floor((y - 30) * 0.6);
      const rowJitter = (y % 5 === frame * 2) ? (frame === 0 ? 2 : -2) : 0;
      for (let x = 18 - halfW; x <= 18 + halfW; x++) {
        if (rng() < 0.12) continue;
        const r = rng();
        let col = "#14161e";
        if (r < 0.22) col = "#00f0d8";
        else if (r < 0.38) col = "#ff2a85";
        else if (r < 0.52) col = "#2a2d3d";
        else if (r < 0.60) col = "#7afce8";
        if (x === 18 - halfW) col = "#ff2a85";
        if (x === 18 + halfW) col = "#00f0d8";
        ctx.fillStyle = col;
        ctx.fillRect(x + rowJitter, y, 1, 1);
      }
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(11 + shift, 15, 5, 5);
    ctx.fillRect(20 - shift, 14, 5, 5);
    ctx.fillStyle = "#ff1e6b";
    ctx.fillRect(13 + shift, 17, 2, 2);
    ctx.fillRect(21 - shift, 16, 2, 2);

    ctx.fillStyle = "#00ffcf";
    for (let x = 12; x <= 24; x += 2) {
      ctx.fillRect(x, 26 + ((x / 2 + frame) % 2) * 2, 2, 2);
    }

    ctx.fillStyle = "#00f0d8";
    ctx.fillRect(3, 12 + frame * 3, 3, 2);
    ctx.fillRect(30, 22 - frame * 2, 3, 2);
    ctx.fillStyle = "#ff2a85";
    ctx.fillRect(4, 29 - frame * 2, 2, 3);
    ctx.fillRect(31, 10 + frame * 2, 2, 2);
    return c;
  }

  // 4. Observer Drone (purple eye — LEO lore)
  function createObserverDrone(charging) {
    const { c, ctx } = makeCanvas(40, 40);
    const cx = 20, cy = 20;

    ctx.fillStyle = charging ? "#e879f9" : "#6c4b91";
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      const rx = Math.round(cx + Math.cos(ang) * 18);
      const ry = Math.round(cy + Math.sin(ang) * 7);
      ctx.fillRect(rx, ry, 2, 1);
    }

    for (let y = 5; y <= 35; y++) {
      for (let x = 5; x <= 35; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > 13.5) continue;
        let col = "#1e1b29";
        if (d > 11.8) col = "#0d0b14";
        else if (y < 14 && x < 22) col = "#3b3552";
        else if (y > 26) col = "#13101c";
        else col = "#2a243d";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    ctx.fillStyle = "#483f66";
    ctx.fillRect(19, 1, 2, 5);
    ctx.fillRect(19, 34, 2, 5);
    ctx.fillStyle = charging ? "#f0abfc" : "#9d4edd";
    ctx.fillRect(19, 0, 2, 2);

    for (let y = 12; y <= 28; y++) {
      for (let x = 11; x <= 29; x++) {
        const d = Math.hypot((x - cx) * 0.9, (y - cy) * 1.05);
        if (d > 7.5) continue;
        if (d > 6) ctx.fillStyle = charging ? "#f5d0fe" : "#6b21a8";
        else if (d > 3.4) ctx.fillStyle = charging ? "#e879f9" : "#a855f7";
        else if (d > 1.8) ctx.fillStyle = charging ? "#ffffff" : "#e879f9";
        else ctx.fillStyle = "#240046";
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(17, 16, 2, 2);
    return c;
  }

  // 5. Purple Energy Orb
  function createPurpleOrb(frame) {
    const { c, ctx } = makeCanvas(20, 20);
    const cx = 10, cy = 10;
    for (let y = 1; y < 19; y++) {
      for (let x = 1; x < 19; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > 8.5) continue;
        if (d > 6.5) ctx.fillStyle = frame ? "#7e22ce" : "#9333ea";
        else if (d > 4) ctx.fillStyle = frame ? "#c084fc" : "#d946ef";
        else ctx.fillStyle = "#fdf4ff";
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // 6. Corrupted Glitch Barricade / Log
  function createObstacle() {
    const { c, ctx } = makeCanvas(48, 28);
    const rng = seededRand(4040);
    for (let y = 8; y < 26; y++) {
      for (let x = 2; x < 46; x++) {
        if ((x < 5 || x > 42) && (y < 11 || y > 23)) continue;
        const bark = ((x + y * 2) % 4 === 0);
        let col = bark ? "#3a2210" : "#5e3c20";
        if (y < 12) col = "#754d2b";
        if (y > 22) col = "#241409";
        if ((x > 14 && x < 20 && y > 10 && y < 24) || (x > 29 && x < 34 && y > 11 && y < 23)) {
          col = rng() < 0.5 ? "#ff2a6d" : "#00f5d4";
        }
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = "#ff2a6d";
    for (let sx = 8; sx <= 38; sx += 10) {
      ctx.fillRect(sx, 5, 2, 4);
      ctx.fillRect(sx - 1, 7, 4, 2);
    }
    return c;
  }

  // 7. Red Wooden Heart (mode: "full" | "half" | "empty")
  function createWoodHeart(mode) {
    const { c, ctx } = makeCanvas(18, 16);
    const mask = [
      "000111000011100000",
      "001111100111110000",
      "011111111111111000",
      "011111111111111000",
      "011111111111111000",
      "011111111111111000",
      "001111111111110000",
      "000111111111100000",
      "000011111111000000",
      "000001111110000000",
      "000000111100000000",
      "000000011000000000"
    ];
    for (let y = 0; y < mask.length; y++) {
      for (let x = 0; x < 16; x++) {
        if (mask[y][x] !== "1") continue;
        const up = y === 0 || mask[y - 1][x] !== "1";
        const dn = y === mask.length - 1 || mask[y + 1][x] !== "1";
        const lt = x === 0 || mask[y][x - 1] !== "1";
        const rt = x === 15 || mask[y][x + 1] !== "1";
        const isEdge = up || dn || lt || rt;
        const isFilledSide = mode === "full" || (mode === "half" && x <= 7);

        if (isFilledSide) {
          if (isEdge) ctx.fillStyle = "#3b1b0e";
          else if (x === 7 && y > 1 && y < 11) ctx.fillStyle = mode === "half" ? "#4a2514" : "#7a231b";
          else if ((x === 4 || x === 11) && y % 3 === 1) ctx.fillStyle = "#b82424";
          else if (y < 4 && (x === 3 || x === 4 || x === 10 || x === 11)) ctx.fillStyle = "#ff786e";
          else if (y > 7) ctx.fillStyle = "#a81d1d";
          else ctx.fillStyle = "#de2a2a";
          if (mode === "full" && y === 2 && x === 13) ctx.fillStyle = "#a87c49";
        } else {
          if (isEdge) ctx.fillStyle = "#523822";
          else if ((x === 7 || x === 8) && y > 2 && y < 9) ctx.fillStyle = "#2b1c11";
          else ctx.fillStyle = "#241912";
        }
        ctx.fillRect(x + 1, y + 2, 1, 1);
      }
    }
    return c;
  }

  // 7b. Desert Saguaro Cactus (chunky pixel art)
  function createCactus(variant) {
    const { c, ctx } = makeCanvas(40, 72);
    const cx = 20;
    // Main column
    for (let y = 10; y < 70; y++) {
      for (let x = cx - 5; x <= cx + 5; x++) {
        if (y < 13 && (x < cx - 3 || x > cx + 3)) continue;
        let col = "#3b7532";
        if (x === cx - 5 || x === cx + 5 || y === 10) col = "#193616";
        else if (x === cx - 2 || x === cx + 2) col = "#2a5724"; // vertical cactus ribs
        else if (x === cx - 3) col = "#599e48";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Left arm
    const ly = variant === 0 ? 34 : 42;
    for (let x = 7; x <= 15; x++) {
      ctx.fillStyle = "#193616"; ctx.fillRect(x, ly - 1, 1, 9);
      ctx.fillStyle = "#3b7532"; ctx.fillRect(x, ly, 1, 7);
    }
    for (let y = ly - 16; y <= ly + 6; y++) {
      ctx.fillStyle = "#193616"; ctx.fillRect(6, y, 8, 1);
      ctx.fillStyle = "#3b7532"; ctx.fillRect(7, y, 6, 1);
      ctx.fillStyle = "#599e48"; ctx.fillRect(8, y, 2, 1);
    }
    // Right arm
    const ry = variant === 0 ? 28 : 24;
    for (let x = 25; x <= 33; x++) {
      ctx.fillStyle = "#193616"; ctx.fillRect(x, ry - 1, 1, 9);
      ctx.fillStyle = "#3b7532"; ctx.fillRect(x, ry, 1, 7);
    }
    for (let y = ry - 14; y <= ry + 6; y++) {
      ctx.fillStyle = "#193616"; ctx.fillRect(27, y, 8, 1);
      ctx.fillStyle = "#3b7532"; ctx.fillRect(28, y, 6, 1);
      ctx.fillStyle = "#2a5724"; ctx.fillRect(31, y, 2, 1);
    }
    return c;
  }

  // 7c. Desert Sandstone Rock
  function createDesertRock() {
    const { c, ctx } = makeCanvas(38, 24);
    for (let y = 5; y < 23; y++) {
      const half = Math.min(17, Math.floor((y - 3) * 1.15));
      for (let x = 19 - half; x <= 19 + half; x++) {
        let col = "#a8794c";
        if (x === 19 - half || x === 19 + half || y === 5 || y === 22) col = "#4f3219";
        else if (y < 11 && x < 21) col = "#d1a16d";
        else if (y > 17 || x > 26) col = "#7a522e";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // 7d. Dry Desert Grass / Scrub
  function createDryShrub() {
    const { c, ctx } = makeCanvas(28, 20);
    const cols = ["#6e5a2b", "#967a3b", "#b89a50", "#c9ad63"];
    for (let i = 0; i < 9; i++) {
      const bx = 4 + i * 2;
      const bh = 6 + ((i * 5) % 9);
      const lean = (i - 4) * 1.2;
      for (let s = 0; s < bh; s++) {
        ctx.fillStyle = cols[Math.min(3, Math.floor((s / bh) * 4))];
        ctx.fillRect(Math.round(bx + lean * (s / bh)), 19 - s, 1, 1);
      }
    }
    return c;
  }

  // 7e. Ammo Magazine Pickup (glowing turquoise raygun power cell)
  function createAmmoMag() {
    const { c, ctx } = makeCanvas(22, 26);
    ctx.fillStyle = "#14181f";
    ctx.fillRect(4, 3, 14, 20);
    ctx.fillStyle = "#6c7682";
    ctx.fillRect(5, 4, 12, 18);
    ctx.fillStyle = "#aeb8c2";
    ctx.fillRect(6, 5, 3, 16);
    // Glowing turquoise energy core window
    ctx.fillStyle = "#08292c";
    ctx.fillRect(7, 7, 8, 12);
    ctx.fillStyle = "#29f5e0";
    ctx.fillRect(8, 8, 6, 10);
    ctx.fillStyle = "#d9fffb";
    ctx.fillRect(10, 9, 2, 8);
    // Top metallic cap
    ctx.fillStyle = "#2a3038";
    ctx.fillRect(6, 1, 10, 3);
    ctx.fillStyle = "#48fff0";
    ctx.fillRect(8, 2, 6, 1);
    return c;
  }

  // 7f. Torn Notebook Clue Page (Bob's notebook with scribbled symbols)
  function createCluePage() {
    const { c, ctx } = makeCanvas(24, 26);
    // Torn cream paper silhouette
    for (let y = 2; y < 24; y++) {
      const tornL = (y % 4 === 0) ? 4 : 3;
      const tornR = (y % 5 === 0) ? 19 : 21;
      for (let x = tornL; x <= tornR; x++) {
        let col = "#f2e5c6";
        if (x === tornL || x === tornR || y === 2 || y === 23) col = "#6b5435";
        else if (y > 19 || x > 18) col = "#d9c59c";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Faint notebook lines
    ctx.fillStyle = "#b5c7d4";
    for (let y = 6; y < 21; y += 4) ctx.fillRect(5, y, 13, 1);
    // Mysterious scribbled symbols (spiral + "101" + eye!)
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(6, 5, 5, 1);
    ctx.fillRect(10, 6, 1, 4);
    ctx.fillRect(7, 9, 4, 1);
    ctx.fillRect(7, 7, 1, 2);
    ctx.fillStyle = "#0ea5a4";
    ctx.fillRect(13, 7, 4, 3);
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(6, 13, 10, 1);
    ctx.fillRect(6, 17, 7, 1);
    ctx.fillRect(14, 16, 3, 3);
    return c;
  }

  // 7g. Stick Bob's LEFT Wooden 4-Finger Hand (for his stretchy-arm pickup superpower!)
  function createLeftHand(closed) {
    const { c, ctx } = makeCanvas(28, 28);
    // Wooden palm
    ctx.fillStyle = "#472d14";
    ctx.fillRect(8, 12, 12, 12);
    ctx.fillStyle = "#9c713f";
    ctx.fillRect(9, 13, 10, 10);
    ctx.fillStyle = "#b88a52";
    ctx.fillRect(10, 14, 3, 8);
    // EXACTLY 4 WOODEN FINGERS (thumb on right + 3 fingers on top!)
    if (closed) {
      // Grabbing pose — 4 curled wooden fingers
      ctx.fillStyle = "#472d14";
      ctx.fillRect(7, 8, 4, 6);
      ctx.fillRect(12, 7, 4, 7);
      ctx.fillRect(17, 8, 4, 6);
      ctx.fillRect(19, 14, 6, 5); // thumb
      ctx.fillStyle = "#9c713f";
      ctx.fillRect(8, 9, 2, 4);
      ctx.fillRect(13, 8, 2, 5);
      ctx.fillRect(18, 9, 2, 4);
      ctx.fillRect(20, 15, 4, 3);
    } else {
      // Open reaching pose — 4 outstretched wooden fingers!
      ctx.fillStyle = "#472d14";
      ctx.fillRect(6, 3, 4, 10);  // finger 1
      ctx.fillRect(11, 1, 4, 12); // finger 2
      ctx.fillRect(16, 3, 4, 10); // finger 3
      ctx.fillRect(20, 12, 7, 5); // finger 4 (thumb)
      ctx.fillStyle = "#9c713f";
      ctx.fillRect(7, 4, 2, 8);
      ctx.fillRect(12, 2, 2, 10);
      ctx.fillRect(17, 4, 2, 8);
      ctx.fillRect(21, 13, 5, 3);
      ctx.fillStyle = "#b88a52";
      ctx.fillRect(7, 4, 1, 4);
      ctx.fillRect(12, 2, 1, 5);
      ctx.fillRect(17, 4, 1, 4);
    }
    return c;
  }

  // 8. STICK BOB (AGENT B / AGENT 014) DOOM HUD FACE
  // Wooden plank head with smug half-lidded secret-agent eyes + raised left eyebrow,
  // black tuxedo, white shirt, bow tie, carved "B" peek & turquoise Agent 014 badge!
  function createPaluFace(mood) {
    const { c, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = "#161d22";
    ctx.fillRect(0, 0, 28, 28);

    // Tuxedo shoulders + white shirt + black bow tie
    ctx.fillStyle = "#1b1d22";
    ctx.fillRect(4, 21, 20, 7);
    ctx.fillStyle = "#2b2f38";
    ctx.fillRect(5, 22, 4, 6);
    ctx.fillRect(19, 22, 4, 6);
    ctx.fillStyle = "#eceff4";
    ctx.fillRect(10, 21, 8, 7);
    ctx.fillStyle = "#111216";
    ctx.fillRect(10, 22, 3, 3);
    ctx.fillRect(15, 22, 3, 3);
    ctx.fillRect(13, 23, 2, 1);
    ctx.fillRect(13, 26, 2, 1);
    // Turquoise AGENT 014 badge on right lapel
    ctx.fillStyle = "#22d3c5";
    ctx.fillRect(18, 24, 4, 3);
    ctx.fillStyle = "#e0fffb";
    ctx.fillRect(19, 25, 2, 1);

    // Textured oak wooden plank head
    for (let y = 2; y <= 21; y++) {
      for (let x = 7; x <= 20; x++) {
        let col = "#9c713f";
        if (x === 7 || x === 20 || y === 2) col = "#5c3d1e";
        else if (x === 8 || x === 19) col = "#7d562d";
        else if (x === 10 || x === 15 || (x === 13 && y % 3 === 0)) col = "#825a2e";
        else if (y === 3 || x === 12 || x === 17) col = "#b48750";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    if (mood === "low" || mood === "dead") {
      ctx.fillStyle = "#3a2310";
      ctx.fillRect(15, 3, 1, 4);
      ctx.fillRect(16, 6, 1, 2);
      ctx.fillRect(14, 7, 1, 2);
    }

    ctx.fillStyle = "#0e0c0a";
    const lookOffset = mood === "left" ? -1 : mood === "right" ? 1 : 0;

    if (mood === "dead") {
      ctx.fillRect(9, 10, 1, 1); ctx.fillRect(11, 10, 1, 1); ctx.fillRect(10, 11, 1, 1); ctx.fillRect(9, 12, 1, 1); ctx.fillRect(11, 12, 1, 1);
      ctx.fillRect(16, 10, 1, 1); ctx.fillRect(18, 10, 1, 1); ctx.fillRect(17, 11, 1, 1); ctx.fillRect(16, 12, 1, 1); ctx.fillRect(18, 12, 1, 1);
      ctx.fillRect(12, 16, 4, 1);
    } else if (mood === "hurt") {
      ctx.fillRect(9, 9, 3, 4);
      ctx.fillRect(16, 9, 3, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(10, 10, 1, 1);
      ctx.fillRect(17, 10, 1, 1);
      ctx.fillStyle = "#0e0c0a";
      ctx.fillRect(12, 15, 4, 3);
      ctx.fillStyle = "#b48750";
      ctx.fillRect(22, 6, 3, 1);
      ctx.fillRect(3, 10, 2, 1);
    } else if (mood === "shoot") {
      // Extra smug squint + raised eyebrow + grin
      ctx.fillRect(9, 8, 3, 1);
      ctx.fillRect(9, 11, 4, 2);
      ctx.fillRect(15, 11, 4, 2);
      ctx.fillRect(11, 16, 6, 1);
      ctx.fillRect(10, 15, 1, 1);
      ctx.fillRect(17, 15, 1, 1);
    } else if (mood === "win") {
      ctx.fillStyle = "#0e0c0a";
      ctx.fillRect(8, 10, 12, 3);
      ctx.fillStyle = "#29f0d8";
      ctx.fillRect(9, 11, 4, 1);
      ctx.fillRect(15, 11, 4, 1);
      ctx.fillStyle = "#0e0c0a";
      ctx.fillRect(11, 16, 6, 1);
      ctx.fillRect(10, 15, 1, 1);
      ctx.fillRect(17, 15, 1, 1);
    } else {
      // Official Stick Bob half-lidded smug secret-agent eyes + raised left eyebrow!
      ctx.fillRect(9 + lookOffset, 8, 4, 1); // raised smug left eyebrow
      // Half-lidded dark eyes (flat top lid, rounded lower eye)
      ctx.fillRect(9 + lookOffset, 10, 4, 2);
      ctx.fillRect(10 + lookOffset, 12, 2, 1);
      ctx.fillRect(15 + lookOffset, 10, 4, 2);
      ctx.fillRect(16 + lookOffset, 12, 2, 1);
      // Smug smile
      ctx.fillRect(12, 16, 4, 1);
      ctx.fillRect(11, 15, 1, 1);
      ctx.fillRect(16, 15, 1, 1);
    }

    return c;
  }

  // 9. STICK BOB FULL-BODY PIXEL SPRITE (Title & Intro — smug half-lid eyes, tuxedo + carved B + Agent 014 + Concept A raygun!)
  function createPaluFull() {
    const { c, ctx } = makeCanvas(36, 48);
    for (let y = 4; y < 22; y++) {
      for (let x = 10; x < 22; x++) {
        let col = "#9c713f";
        if (x === 10 || x === 21 || y === 4) col = "#5c3d1e";
        else if (x === 11 || x === 20) col = "#7d562d";
        else if (x === 13 || x === 17) col = "#875f32";
        else if (x === 15) col = "#b48750";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Smug half-lidded eyes + raised eyebrow + smile
    ctx.fillStyle = "#0d0b09";
    ctx.fillRect(11, 9, 3, 1);  // raised eyebrow
    ctx.fillRect(11, 11, 4, 2); // half-lid left eye
    ctx.fillRect(16, 11, 4, 2); // half-lid right eye
    ctx.fillRect(14, 16, 4, 1);
    ctx.fillRect(13, 15, 1, 1);
    ctx.fillRect(18, 15, 1, 1);

    // Black tuxedo
    for (let y = 22; y < 37; y++) {
      for (let x = 9; x < 23; x++) {
        ctx.fillStyle = (x === 9 || x === 22) ? "#111216" : (x + y) % 5 === 0 ? "#2a2d36" : "#1c1e24";
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(13, 22, 6, 12);
    ctx.fillStyle = "#111216";
    ctx.fillRect(12, 23, 3, 2);
    ctx.fillRect(17, 23, 3, 2);
    ctx.fillRect(15, 24, 2, 1);
    ctx.fillRect(15, 27, 2, 1);
    ctx.fillRect(15, 30, 2, 1);
    // Turquoise AGENT 014 badge
    ctx.fillStyle = "#22d3c5";
    ctx.fillRect(19, 26, 4, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(20, 27, 2, 2);

    // Thin wooden stick arms
    ctx.fillStyle = "#7d562d";
    ctx.fillRect(7, 24, 2, 8);
    ctx.fillRect(5, 30, 3, 3);
    ctx.fillRect(23, 25, 4, 2);
    ctx.fillRect(26, 24, 2, 4);
    // Mini Concept A silver egg raygun
    ctx.fillStyle = "#7c8590";
    ctx.fillRect(25, 20, 7, 4);
    ctx.fillStyle = "#2ef2df";
    ctx.fillRect(27, 21, 3, 2);
    ctx.fillStyle = "#9aa3ad";
    ctx.fillRect(32, 21, 3, 2);
    ctx.fillStyle = "#5effeb";
    ctx.fillRect(34, 21, 1, 2);

    ctx.fillStyle = "#7d562d";
    ctx.fillRect(12, 37, 2, 8);
    ctx.fillRect(11, 44, 4, 2);
    ctx.fillRect(18, 37, 2, 8);
    ctx.fillRect(18, 44, 4, 2);
    return c;
  }

  // 10. FIRST-PERSON COSMO CONCEPT A RAYGUN + 4-FINGER WOODEN STICK HAND + TUXEDO SLEEVE
  // All parts computed in unified rotated gun-local coordinates (lx: negative=front muzzle, positive=rear tail;
  // ly: negative=top fin, positive=bottom grip) so every piece joins seamlessly with zero gaps!
  function createFirstPersonWeapon(firing) {
    const { c, ctx } = makeCanvas(128, 96);

    const bodyCx = 66, bodyCy = 40;
    const ang = 0.32; // +0.32 rad in screen coords -> front (-lx) points UP-LEFT, rear (+lx) points DOWN-RIGHT!
    const cosA = Math.cos(ang), sinA = Math.sin(ang);

    function toScreen(lx, ly) {
      return {
        x: Math.round(bodyCx + lx * cosA - ly * sinA),
        y: Math.round(bodyCy + lx * sinA + ly * cosA)
      };
    }

    // --- A. SLIM BLACK TUXEDO SLEEVE (bottom-right) ---
    for (let y = 60; y < 96; y++) {
      const xStart = Math.floor(80 + (y - 60) * 0.62);
      const xEnd = Math.min(127, xStart + 18);
      for (let x = xStart; x <= xEnd; x++) {
        const d = x - xStart;
        let col = "#191b22";
        if (d <= 1 || x >= xEnd - 1) col = "#090a0d";
        else if (d <= 5) col = "#2a2e38";
        else if ((x + y) % 5 === 0) col = "#22252f";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // --- B. CRISP WHITE SHIRT CUFF ---
    for (let y = 55; y < 64; y++) {
      const xStart = Math.floor(76 + (y - 55) * 0.62);
      const xEnd = xStart + 15;
      for (let x = xStart; x <= xEnd; x++) {
        let col = "#eff3f7";
        if (y === 55 || y === 63 || x === xStart || x === xEnd) col = "#64748b";
        else if (y > 60) col = "#cbd5e1";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = "#26e8d8";
    ctx.fillRect(88, 60, 2, 2);

    // --- C. THIN WOODEN STICK FOREARM (from white cuff to grip) ---
    for (let y = 49; y < 60; y++) {
      const xStart = Math.floor(67 + (y - 49) * 1.05);
      const xEnd = xStart + 6;
      for (let x = xStart; x <= xEnd; x++) {
        let col = "#9c713f";
        if (x === xStart || x === xEnd) col = "#4a2f15";
        else if (x === xStart + 1) col = "#b88a52";
        else if (x === xEnd - 1) col = "#734e26";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // --- D. THICK ROBUST RIBBED GUNMETAL GRIP + TRIGGER GUARD ---
    for (let y = 45; y < 78; y++) {
      const gx = Math.floor(57 + (y - 45) * 0.25);
      const gw = y > 74 ? 11 : 13;
      const isGroove = (y % 5 === 0);
      for (let dx = 0; dx < gw; dx++) {
        let col = isGroove ? "#22262d" : "#646d77";
        if (dx === 0 || dx === gw - 1 || y === 77) col = "#14171c";
        else if (!isGroove && dx >= 2 && dx <= 5) col = "#a4aeb9";
        else if (!isGroove && dx >= gw - 3) col = "#383e46";
        ctx.fillStyle = col;
        ctx.fillRect(gx + dx, y, 1, 1);
      }
    }

    // Trigger guard + trigger blade
    ctx.fillStyle = "#16191e";
    ctx.fillRect(44, 46, 15, 11);
    ctx.fillStyle = "#6b747e";
    ctx.fillRect(45, 47, 13, 9);
    ctx.clearRect(47, 48, 9, 6);
    ctx.fillStyle = "#a3adb8";
    ctx.fillRect(52, 48, 2, 5);

    // --- E. UNIFIED GUN-SPACE PIXEL RENDERER FOR BODY, FIN, RINGS, SHAFT & EYE MUZZLE ---
    const rx = 24, ry = 14;
    const glowCore = firing ? "#ffffff" : "#c8fff9";
    const glowMid = firing ? "#85fff2" : "#2ff5e2";
    const glowDim = "#0f7072";

    for (let y = 4; y <= 70; y++) {
      for (let x = 4; x <= 104; x++) {
        const dx = x - bodyCx;
        const dy = y - bodyCy;
        // Inverse rotation into local gun coordinates
        const lx = dx * cosA + dy * sinA;
        const ly = -dx * sinA + dy * cosA;

        // 1. TOP DORSAL FIN (lx: -14..18, ly: -23..-11)
        if (lx >= -14 && lx <= 18 && ly >= -23 && ly <= -11) {
          const finTop = -13 - Math.sin(((lx + 14) / 32) * Math.PI) * 7.5;
          if (ly >= finTop && ly <= -11.5) {
            const edge = ly < finTop + 1.3 || lx < -12.8 || lx > 16.8;
            ctx.fillStyle = edge ? "#181b21" : ly < finTop + 2.6 ? "#cfd7e0" : ly < finTop + 4.5 ? "#8b95a0" : "#4b525b";
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // 2. BULLET-SHAPED TOP SIGHT ON FIN (lx: -21..-4, ly: -24..-18)
        if (lx >= -21 && lx <= -4 && ly >= -24 && ly <= -18) {
          const sy = ly + 21;
          const sh = lx < -17 ? Math.max(0, 2.5 * (1 - (-17 - lx) / 4)) : 2.3;
          if (Math.abs(sy) <= sh) {
            if (lx < -17.5) ctx.fillStyle = "#48fff0"; // glowing turquoise bullet tip!
            else if (Math.abs(sy) > sh - 0.9 || lx > -5) ctx.fillStyle = "#181b21";
            else ctx.fillStyle = sy < 0 ? "#d6dfe8" : "#6c7580";
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // 3. DARK TEAL BARREL SHAFT (lx: -44..-31, ly: -3.5..3.5)
        if (lx >= -44 && lx <= -31 && Math.abs(ly) <= 3.3) {
          if (Math.abs(ly) > 2.3) ctx.fillStyle = "#122629";
          else if (ly < -0.5) ctx.fillStyle = "#489ea0";
          else if (ly > 1.0) ctx.fillStyle = "#194347";
          else ctx.fillStyle = "#296d70";
          ctx.fillRect(x, y, 1, 1);
        }

        // 4. RIBBED BARREL COLLAR RINGS (lx: -32..-21, 3 distinct stepped rings)
        if (lx >= -32 && lx <= -21) {
          const ringStep = Math.floor((lx + 32) / 3.6); // 0 (front) .. 2 (rear)
          const halfH = 6.2 + ringStep * 2.1;
          const localInRing = (lx + 32) - ringStep * 3.6;
          if (Math.abs(ly) <= halfH) {
            if (localInRing < 0.95 || Math.abs(ly) > halfH - 1.1) ctx.fillStyle = "#16191f";
            else if (ly < -halfH * 0.35) ctx.fillStyle = "#d1dae3";
            else if (ly > halfH * 0.4) ctx.fillStyle = "#343a43";
            else ctx.fillStyle = "#7a8490";
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // 5. POINTED REAR TAIL CAP WITH TURQUOISE RING (lx: 23..30)
        if (lx >= 23 && lx <= 30) {
          const capH = Math.max(0, 4.6 * (1 - (lx - 23) / 7.5));
          if (Math.abs(ly) <= capH) {
            if (lx < 25.0) ctx.fillStyle = "#30f5e2"; // glowing turquoise rear ring!
            else if (Math.abs(ly) > capH - 1.1) ctx.fillStyle = "#181b21";
            else ctx.fillStyle = ly < 0 ? "#b8c2cc" : "#4b525b";
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // 6. MAIN BRUSHED GUNMETAL EGG-SHAPED BODY
        const taper = lx > 0 ? 1 - (lx / rx) * 0.2 : 1;
        const norm = (lx * lx) / (rx * rx) + (ly * ly) / ((ry * taper) * (ry * taper));
        if (norm <= 1.0) {
          let col = "#636c76";
          if (norm > 0.87) col = "#171a20";
          else if (ly < -ry * 0.45) col = "#cfd8e2";
          else if (ly < -ry * 0.14) col = "#97a1ac";
          else if (ly > ry * 0.48) col = "#292e36";
          else if (ly > ry * 0.20) col = "#434a53";
          else col = ((Math.floor(ly) + Math.floor(lx / 4)) % 2 === 0) ? "#757f8a" : "#5e6772";
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);

          // Tiny turquoise vent notches on upper-rear of egg
          if (lx >= 12 && lx <= 18 && ly >= -10 && ly <= -5) {
            if (Math.floor(lx) === 13 || Math.floor(lx) === 16) {
              ctx.fillStyle = "#48f7e6";
              ctx.fillRect(x, y, 1, 1);
            } else {
              ctx.fillStyle = "#174247";
              ctx.fillRect(x, y, 1, 1);
            }
          }

          // HEXAGONAL TURQUOISE SIDE PLATE WITH 3 CONVERGING RAYS + GLOWING CIRCLE
          let inPlate = false;
          let isBorder = false;
          if (lx >= -16 && lx <= 2) {
            const hexH = 9.0 - Math.abs(lx + 7) * 0.42;
            if (Math.abs(ly) <= hexH) {
              inPlate = true;
              if (Math.abs(ly) > hexH - 1.3 || lx < -14.7) isBorder = true;
            }
          } else if (lx > 2 && lx <= 17.5) {
            const chH = Math.max(1.8, 3.6 - (lx - 2) * 0.11);
            if (Math.abs(ly) <= chH) {
              inPlate = true;
              if (Math.abs(ly) > chH - 1.1 || lx > 16.4) isBorder = true;
            }
          }
          if (inPlate) {
            ctx.fillStyle = isBorder ? "#232830" : "#072024";
            ctx.fillRect(x, y, 1, 1);
            if (!isBorder) {
              const dOrb = Math.hypot(lx + 9, ly);
              const onCenterRay = (lx > -7 && lx < 16 && Math.abs(ly) < 1.15);
              const upperArcY = -3.6 - Math.sin(((lx + 11) / 14) * Math.PI) * 3.0;
              const onUpperRay = (lx >= -12 && lx <= 1 && Math.abs(ly - upperArcY) < 1.15);
              const lowerArcY = 3.6 + Math.sin(((lx + 11) / 14) * Math.PI) * 3.0;
              const onLowerRay = (lx >= -12 && lx <= 1 && Math.abs(ly - lowerArcY) < 1.15);

              if (dOrb < 1.9) ctx.fillStyle = glowCore;
              else if (dOrb < 3.6 || onCenterRay || onUpperRay || onLowerRay) ctx.fillStyle = glowMid;
              else if (dOrb < 5.3) ctx.fillStyle = glowDim;
              else ctx.fillStyle = "#072024";
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }

        // 7. EYE-SHAPED MUZZLE WITH GLOWING TURQUOISE IRIS (lx: -58..-38)
        const ex = lx + 48; // centered at lx = -48, ly = 0
        if (Math.abs(ex) <= 10.5 && Math.abs(ly) <= 7.5) {
          const almondH = Math.max(0, 7.0 * (1 - Math.abs(ex) / 10.5));
          if (Math.abs(ly) <= almondH) {
            const isEdge = Math.abs(ly) > almondH - 1.4 || Math.abs(ex) > 9.0;
            if (isEdge) {
              ctx.fillStyle = ly < 0 ? "#c2cbd4" : "#1d2128";
            } else if (Math.abs(ly) > almondH - 2.6) {
              ctx.fillStyle = ly < 0 ? "#7d8792" : "#3a404a";
            } else {
              const dIris = Math.hypot(ex * 0.85, ly * 1.15);
              if (dIris < 1.6) ctx.fillStyle = "#ffffff";
              else if (dIris < 3.3) ctx.fillStyle = firing ? "#c8fff9" : "#38f7e4";
              else if (dIris < 4.7) ctx.fillStyle = "#129e96";
              else ctx.fillStyle = "#061e22";
            }
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // --- F. PALU'S WOODEN HAND WITH EXACTLY FOUR (4) CLEARLY COUNTABLE WOODEN FINGERS ---
    // Finger 1 (Thumb) — upper-right side of grip
    ctx.fillStyle = "#472d14";
    ctx.fillRect(66, 47, 8, 5);
    ctx.fillStyle = "#9c713f";
    ctx.fillRect(67, 48, 6, 3);
    ctx.fillStyle = "#b88a52";
    ctx.fillRect(68, 48, 4, 1);

    // Finger 2 (Index) — top front of grip / toward trigger
    ctx.fillStyle = "#472d14";
    ctx.fillRect(52, 51, 14, 5);
    ctx.fillStyle = "#9c713f";
    ctx.fillRect(53, 52, 12, 3);
    ctx.fillStyle = "#b88a52";
    ctx.fillRect(54, 52, 5, 1);
    ctx.fillStyle = "#6e4923";
    ctx.fillRect(59, 52, 1, 3);

    // Finger 3 (Middle) — middle of ribbed grip
    ctx.fillStyle = "#472d14";
    ctx.fillRect(54, 57, 14, 5);
    ctx.fillStyle = "#9c713f";
    ctx.fillRect(55, 58, 12, 3);
    ctx.fillStyle = "#b88a52";
    ctx.fillRect(56, 58, 5, 1);
    ctx.fillStyle = "#6e4923";
    ctx.fillRect(61, 58, 1, 3);

    // Finger 4 (Ring/Lower) — lower ribbed grip
    ctx.fillStyle = "#472d14";
    ctx.fillRect(56, 63, 13, 5);
    ctx.fillStyle = "#9c713f";
    ctx.fillRect(57, 64, 11, 3);
    ctx.fillStyle = "#b88a52";
    ctx.fillRect(58, 64, 5, 1);
    ctx.fillStyle = "#6e4923";
    ctx.fillRect(62, 64, 1, 3);

    // --- G. MUZZLE FLASH ERUPTING DIRECTLY FROM THE EYE MUZZLE ---
    if (firing) {
      const m = toScreen(-57, 0);
      ctx.fillStyle = "rgba(46, 255, 224, 0.48)";
      ctx.fillRect(m.x - 11, m.y - 6, 24, 12);
      ctx.fillRect(m.x - 5, m.y - 12, 10, 24);
      ctx.fillStyle = "#3ef7e4";
      ctx.fillRect(m.x - 9, m.y - 3, 18, 6);
      ctx.fillRect(m.x - 3, m.y - 9, 6, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(m.x - 4, m.y - 2, 8, 4);
    }

    return c;
  }

  return {
    trees: [createTree(0), createTree(1), createTree(2)],
    grass: [createGrass(0), createGrass(1)],
    glitch: [createGlitchEnemy(0), createGlitchEnemy(1)],
    observer: [createObserverDrone(false), createObserverDrone(true)],
    orb: [createPurpleOrb(0), createPurpleOrb(1)],
    obstacle: createObstacle(),
    cactus: [createCactus(0), createCactus(1)],
    desertRock: createDesertRock(),
    dryShrub: createDryShrub(),
    ammoMag: createAmmoMag(),
    cluePage: createCluePage(),
    leftHandOpen: createLeftHand(false),
    leftHandGrab: createLeftHand(true),
    heartFull: createWoodHeart("full"),
    heartHalf: createWoodHeart("half"),
    heartEmpty: createWoodHeart("empty"),
    paluFace: {
      normal: createPaluFace("normal"),
      left: createPaluFace("left"),
      right: createPaluFace("right"),
      shoot: createPaluFace("shoot"),
      hurt: createPaluFace("hurt"),
      low: createPaluFace("low"),
      dead: createPaluFace("dead"),
      win: createPaluFace("win")
    },
    paluFull: createPaluFull(),
    weaponIdle: createFirstPersonWeapon(false),
    weaponFire: createFirstPersonWeapon(true)
  };
})();
