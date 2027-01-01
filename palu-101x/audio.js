// 16-bit SNES-style procedural SFX + optional background music slot (assets/music.mp3)
window.PaluAudio = (() => {
  let ctx = null;
  let muted = false;
  let bgm = null;
  let bgmTried = false;
  let bgmAvailable = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    ensureMusic();
    return ctx;
  }

  // Graceful background music slot: drops in cleanly if palu-101x/assets/music.mp3 exists
  function ensureMusic() {
    if (bgmTried) {
      if (bgm && bgmAvailable && !muted && bgm.paused) {
        bgm.play().catch(() => {});
      }
      return;
    }
    bgmTried = true;
    try {
      fetch("assets/music.mp3", { method: "HEAD" })
        .then((res) => {
          if (!res.ok) return;
          bgm = new Audio("assets/music.mp3");
          bgm.loop = true;
          bgm.volume = 0.36;
          bgmAvailable = true;
          if (!muted) {
            bgm.play().catch(() => {});
          }
        })
        .catch(() => {});
    } catch (_) {}
  }

  function noiseBuffer(c, duration) {
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Helper for warm 16-bit SNES-like filtered tone
  function tone(c, type, f1, f2, start, dur, vol, cutoff = 3200) {
    const osc = c.createOscillator();
    const flt = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, start);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dur);
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(cutoff, start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(flt).connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function playUi() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(c, "square", 660, 880, t, 0.055, 0.09, 2600);
    tone(c, "triangle", 990, 1320, t + 0.03, 0.07, 0.08, 3600);
  }

  function playShoot() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // 16-bit layered sci-fi raygun zap + sub punch
    tone(c, "sawtooth", 980, 190, t, 0.14, 0.16, 3000);
    tone(c, "square", 620, 130, t, 0.11, 0.11, 2200);
    tone(c, "triangle", 240, 65, t, 0.08, 0.16, 1200);

    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.05);
    const flt = c.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(2200, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(flt).connect(g).connect(c.destination);
    src.start(t);
  }

  function playEmptyClick() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(c, "square", 380, 140, t, 0.04, 0.10, 1800);
  }

  function playReload() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // 16-bit latch + rising power-cell recharge arpeggio
    tone(c, "square", 260, 180, t, 0.06, 0.11, 1800);
    tone(c, "triangle", 330, 440, t + 0.14, 0.10, 0.11, 2600);
    tone(c, "square", 523, 659, t + 0.36, 0.14, 0.09, 2800);
    tone(c, "triangle", 784, 1046, t + 0.54, 0.22, 0.10, 3600);
  }

  function playStep(alt) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(c, "triangle", alt ? 260 : 225, 90, t, 0.045, 0.055, 1100);
  }

  function playHit() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(c, "square", 520, 210, t, 0.075, 0.13, 2400);
    tone(c, "triangle", 780, 310, t, 0.06, 0.09, 2800);
  }

  // Special satisfying 16-bit enemy kill SFX (pop + crunch + rising arpeggio, varied per enemy)
  // 16-bit Twisted Rabbit Studios opening jingle
  function playStudioJingle() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((f, i) => {
      tone(c, "triangle", f, f * 1.005, t + i * 0.09, 0.28, 0.13, 3800);
      tone(c, "square", f * 0.5, f * 0.5, t + i * 0.09, 0.22, 0.06, 2200);
    });
  }

  // Warm turquoise awakening chime for freeing corrupted sticks in Mission 3
  function playAwaken() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const notes = [523, 659, 784, 988, 1318];
    notes.forEach((f, i) => {
      tone(c, "triangle", f, f * 1.01, t + i * 0.042, 0.16, 0.11, 4200);
    });
  }

  function playKill(enemyType) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // Snappy chiptune pop
    const popStart = enemyType === "observer" ? 920 : enemyType === "obstacle" ? 420 : 720;
    tone(c, "square", popStart, popStart * 1.45, t, 0.045, 0.14, 3400);
    // Rising 16-bit victory arpeggio
    const arp = enemyType === "observer"
      ? [587, 740, 880, 1175]
      : enemyType === "obstacle"
      ? [330, 440, 554, 659]
      : [523, 659, 784, 1046];
    arp.forEach((f, i) => {
      tone(c, "square", f, f * 1.02, t + 0.03 + i * 0.035, 0.075, 0.10, 3200);
      tone(c, "triangle", f * 0.5, f * 0.5, t + 0.03 + i * 0.035, 0.08, 0.08, 2200);
    });
    // Crisp retro crunch burst
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.13);
    const flt = c.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(enemyType === "obstacle" ? 900 : 1850, t);
    flt.Q.value = 1.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.13, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(flt).connect(ng).connect(c.destination);
    src.start(t);
  }

  function playDissolve() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // 16-bit arcade explosion + descending chiptune arpeggio
    const notes = [698, 587, 523, 392, 262];
    notes.forEach((f, i) => {
      tone(c, "sawtooth", f, f * 0.78, t + i * 0.036, 0.065, 0.10, 2600);
    });
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.18);
    const flt = c.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(1600, t);
    flt.frequency.exponentialRampToValueAtTime(280, t + 0.18);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.11, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(flt).connect(ng).connect(c.destination);
    src.start(t);
  }

  function playHurt() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(c, "sawtooth", 195, 58, t, 0.24, 0.20, 1400);
    tone(c, "square", 145, 48, t + 0.03, 0.22, 0.14, 900);
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.13);
    const flt = c.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(850, t);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.18, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(flt).connect(ng).connect(c.destination);
    src.start(t);
  }

  function playGrab() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // Snappy 16-bit stretchy spring + powerup chime
    tone(c, "triangle", 220, 660, t, 0.11, 0.14, 3200);
    tone(c, "square", 587, 880, t + 0.09, 0.12, 0.10, 3200);
    tone(c, "triangle", 880, 1175, t + 0.16, 0.14, 0.11, 4000);
  }

  function playHeal() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      tone(c, "triangle", f, f, t + i * 0.06, 0.14, 0.13, 3800);
      tone(c, "square", f * 0.5, f * 0.5, t + i * 0.06, 0.11, 0.06, 2200);
    });
  }

  function playClue() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // Mysterious 16-bit SNES harp/bell chord
    [440, 554, 659, 880].forEach((f, i) => {
      tone(c, "triangle", f, f * 1.005, t + i * 0.07, 0.24, 0.12, 3600);
    });
  }

  function playSectorClear() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    [392, 494, 587, 784].forEach((f, i) => {
      tone(c, "square", f, f, t + i * 0.085, 0.20, 0.09, 2800);
      tone(c, "triangle", f * 1.5, f * 1.5, t + i * 0.085, 0.22, 0.08, 3600);
    });
  }

  function toggleMute() {
    muted = !muted;
    if (bgm) {
      if (muted) bgm.pause();
      else if (bgmAvailable) bgm.play().catch(() => {});
    }
    return muted;
  }

  return {
    ensure,
    playUi,
    playShoot,
    playEmptyClick,
    playReload,
    playStep,
    playStudioJingle,
    playAwaken,
    playHit,
    playKill,
    playDissolve,
    playHurt,
    playGrab,
    playHeal,
    playClue,
    playSectorClear,
    toggleMute,
    isMuted: () => muted
  };
})();
