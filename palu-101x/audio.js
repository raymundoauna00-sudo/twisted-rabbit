// Procedural WebAudio sound engine for PALU: Planeta 101X
window.PaluAudio = (() => {
  let ctx = null;
  let muted = false;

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
    return ctx;
  }

  function noiseBuffer(c, duration) {
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function playShoot() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;

    // Turquoise plasma zap
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Punchy click transient
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.06);
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1800, now);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(filter).connect(ng).connect(c.destination);
    src.start(now);
  }

  function playEmptyClick() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.04);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playReload() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    // Wood clack + turquoise recharge sweep
    [0, 0.16, 0.42].forEach((offset, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = idx === 2 ? "triangle" : "square";
      const base = idx === 0 ? 220 : idx === 1 ? 330 : 440;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 2 ? 880 : base * 0.6, now + offset + (idx === 2 ? 0.22 : 0.05));
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + (idx === 2 ? 0.24 : 0.06));
      osc.connect(gain).connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + (idx === 2 ? 0.25 : 0.07));
    });
  }

  function playStep(alt) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    // Hollow wooden stick clack
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    const f = alt ? 290 : 250;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  function playHit() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.07);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function playDissolve() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    // Glitchy pixel-dissolve descend + static
    const notes = [620, 480, 540, 310, 220];
    notes.forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now + i * 0.035);
      gain.gain.setValueAtTime(0.12, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.05);
      osc.connect(gain).connect(c.destination);
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.055);
    });
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.16);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.1, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(ng).connect(c.destination);
    src.start(now);
  }

  function playHurt() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    // Wood crack + low impact
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.25);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 0.12);
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter).connect(ng).connect(c.destination);
    src.start(now);
  }

  function playHeal() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    [440, 554, 659, 880].forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      gain.gain.setValueAtTime(0.14, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.14);
      osc.connect(gain).connect(c.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.15);
    });
  }

  function playSectorClear() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    [392, 494, 587, 784].forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(0.11, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.22);
      osc.connect(gain).connect(c.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.24);
    });
  }

  function playGrab() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.22);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function playClue() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    [523, 659, 784].forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      gain.gain.setValueAtTime(0.13, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.18);
      osc.connect(gain).connect(c.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.2);
    });
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    ensure,
    playShoot,
    playEmptyClick,
    playReload,
    playStep,
    playHit,
    playDissolve,
    playHurt,
    playHeal,
    playSectorClear,
    playGrab,
    playClue,
    toggleMute,
    isMuted: () => muted
  };
})();
