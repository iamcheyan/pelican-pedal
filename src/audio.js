// Web Audio: procedurally generated SFX + light chiptune BGM. No audio files.
(function () {
  'use strict';
  let ctx = null;
  let master = null;
  let bgmTimer = null;
  let bgmOn = false;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function blip(freq, dur, type, vol, slide) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  // ---- BGM: simple looping chiptune ----
  const MELODY = [523, 587, 659, 784, 659, 587, 523, 440, 523, 587, 659, 784, 880, 784, 659, 523];
  const BASS = [131, 131, 175, 175, 196, 196, 220, 196];
  let step = 0;

  function bgmStep() {
    if (!bgmOn || muted) return;
    const m = MELODY[step % MELODY.length];
    blip(m, 0.11, 'square', 0.045);
    if (step % 2 === 0) blip(BASS[(step / 2) % BASS.length], 0.2, 'triangle', 0.08);
    if (step % 4 === 2) noise(0.03, 0.03, 4000);
    step++;
  }

  const Audio = {
    unlock() { ensure(); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    get muted() { return muted; },
    jump() { blip(300, 0.18, 'square', 0.12, 350); },
    land() { noise(0.06, 0.1, 600); },
    collect() {
      blip(880, 0.07, 'square', 0.1);
      setTimeout(() => blip(1320, 0.1, 'square', 0.1), 60);
    },
    golden() {
      [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => blip(f, 0.09, 'square', 0.11), i * 70));
    },
    hurt() {
      blip(220, 0.25, 'sawtooth', 0.16, -160);
      noise(0.2, 0.2, 800);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.14), i * 160));
    },
    uiClick() { blip(660, 0.05, 'square', 0.08); },
    startBgm() {
      if (!ensure() || bgmOn) return;
      bgmOn = true; step = 0;
      bgmTimer = setInterval(bgmStep, 150);
    },
    stopBgm() {
      bgmOn = false;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    },
  };

  window.GameAudio = Audio;
})();