// Pelican Pedal - main game: endless side-scrolling cycling runner.
// Canvas renderer with integer-scaled pixel art, parallax beach scene.
(function () {
  'use strict';

  const LOGICAL_W = 480; // internal resolution (scaled to fit screen)
  const LOGICAL_H = 270;
  const GROUND_Y = 220;
  const GRAVITY = 1500;
  const JUMP_V = -520;
  const BASE_SPEED = 150;
  const MAX_SPEED = 420;

  let canvas, ctx;
  let scale = 1, offsetX = 0, offsetY = 0;
  let viewW = LOGICAL_W; // visible logical width (grows in portrait for wider scene)

  // Game states: menu | playing | paused | gameover
  let state = 'menu';
  let lastTime = 0;
  let rafId = null;

  const game = {
    speed: BASE_SPEED,
    dist: 0,
    score: 0,
    fishCount: 0,
    lives: 3,
    combo: 0,
    best: Number(localStorage.getItem('pelicanPedalBest') || 0),
    shake: 0,
    invincible: 0,
    flash: 0,
    timeOfDay: 0,
  };

  const player = {
    x: 80, y: GROUND_Y, vy: 0, onGround: true,
    animT: 0, frame: 0, ducking: false,
  };

  let obstacles = []; // {type, x, y, w, h, ...}
  let pickups = [];   // {type, x, y, w, h, t}
  let particles = [];
  let clouds = [];
  let decorations = []; // {type, x}
  let spawnTimer = 0;
  let pickupTimer = 0;
  let decoTimer = 0;
  let bgmStarted = false;

  const SPR = () => window.Sprites.data;

  // ---------- sizing ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    // In portrait, extend the visible world horizontally instead of shrinking the game.
    // Cap width so the game keeps a reasonable size on tall phones.
    viewW = Math.max(LOGICAL_W, Math.min(640, Math.round(LOGICAL_H * (w / h) * 1.6)));
    scale = Math.min(canvas.width / viewW, canvas.height / LOGICAL_H);
    // Snap down to integer scale only when the loss is small (<20%), keeps pixels crisp
    const idealScale = scale;
    if (scale >= 2 && scale - Math.floor(scale) >= 0.2) scale = Math.floor(scale);
    offsetX = (canvas.width - viewW * scale) / 2;
    offsetY = (canvas.height - LOGICAL_H * scale) / 2;
    ctx.imageSmoothingEnabled = false;
    void idealScale;
  }

  // ---------- reset ----------
  function resetGame() {
    game.speed = BASE_SPEED;
    game.dist = 0;
    game.score = 0;
    game.fishCount = 0;
    game.lives = 3;
    game.combo = 0;
    game.shake = 0;
    game.invincible = 0;
    game.flash = 0;
    player.y = GROUND_Y;
    player.vy = 0;
    player.onGround = true;
    player.animT = 0;
    player.ducking = false;
    obstacles = [];
    pickups = [];
    particles = [];
    decorations = [{ type: 'palm', x: 200 }, { type: 'rock', x: 350 }];
    spawnTimer = 1.2;
    pickupTimer = 0.8;
    decoTimer = 0.5;
    if (clouds.length === 0) {
      for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * 960, y: 15 + Math.random() * 60, s: 0.3 + Math.random() * 0.5 });
    }
  }

  // ---------- spawning ----------
  function spawnObstacle() {
    const r = Math.random();
    const speedFactor = (game.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
    if (r < 0.3) {
      // cone on ground
      obstacles.push({ type: 'cone', x: viewW + 20, y: GROUND_Y - 21, w: 18, h: 21, avoidable: 'jump' });
    } else if (r < 0.55) {
      // crab (moves slowly toward player)
      obstacles.push({ type: 'crab', x: viewW + 20, y: GROUND_Y - 18, w: 24, h: 18, vx: -30 - speedFactor * 30, animT: 0, avoidable: 'jump' });
    } else if (r < 0.8) {
      // flying seagull - jump under or duck under depending on height
      const high = Math.random() < 0.5;
      obstacles.push({
        type: 'gull', x: viewW + 20,
        y: high ? GROUND_Y - 95 : GROUND_Y - 55,
        w: 27, h: 18, vx: -40 - speedFactor * 40, animT: 0,
        avoidable: high ? 'duck' : 'jump',
      });
    } else {
      // oil slick: slows you if touched (no damage but loses combo + speed)
      obstacles.push({ type: 'oil', x: viewW + 20, y: GROUND_Y - 9, w: 36, h: 9, avoidable: 'jump' });
    }
  }

  function spawnPickup() {
    const golden = Math.random() < 0.12;
    const high = Math.random() < 0.45;
    pickups.push({
      type: golden ? 'pineapple' : 'fish',
      x: viewW + 20,
      y: high ? GROUND_Y - 70 - Math.random() * 30 : GROUND_Y - 30,
      w: golden ? 18 : 24, h: golden ? 24 : 15,
      golden, t: Math.random() * 6,
    });
  }

  function spawnDeco() {
    const r = Math.random();
    const type = r < 0.4 ? 'palm' : r < 0.7 ? 'rock' : 'buoy';
    decorations.push({ type, x: viewW + 30 });
  }

  // ---------- particles ----------
  function burst(x, y, color, n, spread) {
    for (let i = 0; i < n; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * (spread || 120),
        vy: -Math.random() * 140 - 20,
        life: 0.5 + Math.random() * 0.4,
        t: 0, color,
        size: Math.random() < 0.5 ? 2 : 3,
      });
    }
  }

  // ---------- input ----------
  function doJump() {
    if (state === 'menu') { startGame(); return; }
    if (state === 'gameover') { tryRestart(); return; }
    if (state !== 'playing') return;
    if (player.onGround) {
      player.vy = JUMP_V;
      player.onGround = false;
      window.GameAudio.jump();
      burst(player.x + 30, GROUND_Y, '#d8cf9f', 6, 80);
    }
  }

  function doDuck(on) {
    player.ducking = on;
    if (on && !player.onGround) {
      // fast fall
      player.vy = Math.max(player.vy, 500);
    }
  }

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      switch (e.code) {
        case 'Space':
        case 'ArrowUp':
        case 'KeyW':
          e.preventDefault();
          if (state === 'paused') { resumeGame(); } else doJump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          doDuck(true);
          break;
        case 'KeyP':
        case 'Escape':
          e.preventDefault();
          if (state === 'playing') pauseGame();
          else if (state === 'paused') resumeGame();
          break;
        case 'KeyM':
          toggleMute();
          break;
        case 'Enter':
          if (state === 'menu') startGame();
          else if (state === 'gameover') tryRestart();
          break;
      }
      window.GameAudio.unlock();
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') doDuck(false);
    });

    // Touch: tap = jump, swipe down / hold lower half = duck
    let touchStartY = null, touchStartTime = 0, touchId = null;
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      window.GameAudio.unlock();
      const t = e.changedTouches[0];
      touchId = t.identifier;
      touchStartY = t.clientY;
      touchStartTime = performance.now();
      if (state === 'menu') { startGame(); }
      else if (state === 'gameover') { tryRestart(); }
      else if (state === 'paused') { resumeGame(); }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (touchStartY === null) return;
      const t = Array.from(e.changedTouches).find(x => x.identifier === touchId);
      if (!t) return;
      if (t.clientY - touchStartY > 30) doDuck(true);
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      const t = Array.from(e.changedTouches).find(x => x.identifier === touchId) || e.changedTouches[0];
      const dt = performance.now() - touchStartTime;
      const dy = t.clientY - touchStartY;
      doDuck(false);
      if (dy < 30 && dt < 300 && state === 'playing') doJump();
      touchStartY = null; touchId = null;
    }, { passive: false });

    // Mouse click also jumps (desktop convenience)
    canvas.addEventListener('mousedown', () => {
      window.GameAudio.unlock();
      if (state === 'menu') startGame();
      else if (state === 'gameover') tryRestart();
      else if (state === 'playing') doJump();
      else if (state === 'paused') resumeGame();
    });
  }

  // HUD buttons (pause / mute) as on-screen rects in logical coords
  const hudPauseBtn = { x: LOGICAL_W - 52, y: 8, w: 20, h: 20 };
  const hudMuteBtn = { x: LOGICAL_W - 28, y: 8, w: 20, h: 20 };
  function hudPositions() {
    hudPauseBtn.x = viewW - 52;
    hudMuteBtn.x = viewW - 28;
  }

  function toLogical(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / rect.width;
    const px = (cx - rect.left) * dpr;
    const py = (cy - rect.top) * dpr;
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function inRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  function bindHudClicks() {
    const handler = (clientX, clientY) => {
      const p = toLogical(clientX, clientY);
      if (state === 'playing' && inRect(p, hudPauseBtn)) { pauseGame(); return true; }
      if (inRect(p, hudMuteBtn)) { toggleMute(); return true; }
      return false;
    };
    canvas.addEventListener('mousedown', (e) => handler(e.clientX, e.clientY));
    canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      handler(t.clientX, t.clientY);
    }, { passive: true });
  }

  function toggleMute() {
    window.GameAudio.setMuted(!window.GameAudio.muted);
  }

  // ---------- state transitions ----------
  function startGame() {
    resetGame();
    state = 'playing';
    window.GameAudio.uiClick();
    if (!bgmStarted) { window.GameAudio.startBgm(); bgmStarted = true; }
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    window.GameAudio.stopBgm();
    window.GameAudio.uiClick();
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    window.GameAudio.startBgm();
    window.GameAudio.uiClick();
  }

  let restartGuard = 0;
  function tryRestart() {
    if (performance.now() - restartGuard < 600) return;
    startGame();
  }

  function gameOver() {
    state = 'gameover';
    restartGuard = performance.now();
    window.GameAudio.stopBgm();
    window.GameAudio.gameOver();
    const finalScore = Math.floor(game.score);
    if (finalScore > game.best) {
      game.best = finalScore;
      localStorage.setItem('pelicanPedalBest', String(game.best));
    }
  }

  function hurtPlayer() {
    if (game.invincible > 0) return;
    game.lives--;
    game.combo = 0;
    game.shake = 0.4;
    game.invincible = 1.5;
    game.flash = 0.15;
    window.GameAudio.hurt();
    burst(player.x + 30, player.y - 30, '#e04f4f', 12, 160);
    if (game.lives <= 0) gameOver();
  }

  // ---------- update ----------
  function update(dt) {
    if (state !== 'playing') return;

    // difficulty ramp
    game.speed = Math.min(MAX_SPEED, BASE_SPEED + game.dist * 0.012);
    game.dist += game.speed * dt;
    game.score += game.speed * dt * 0.06;
    game.timeOfDay += dt * 0.01;

    if (game.invincible > 0) game.invincible -= dt;
    if (game.shake > 0) game.shake -= dt;
    if (game.flash > 0) game.flash -= dt;

    // player physics
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y >= GROUND_Y) {
      if (!player.onGround) {
        window.GameAudio.land();
        burst(player.x + 30, GROUND_Y, '#d8cf9f', 4, 60);
      }
      player.y = GROUND_Y;
      player.vy = 0;
      player.onGround = true;
    }
    player.animT += dt * (game.speed / 60);
    player.frame = Math.floor(player.animT * 8) % 4;

    // spawn timers scale with speed
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const minGap = Math.max(0.55, 1.4 - (game.speed - BASE_SPEED) / 400);
      spawnTimer = minGap + Math.random() * 0.8;
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = 1.2 + Math.random() * 1.8;
    }
    decoTimer -= dt;
    if (decoTimer <= 0) {
      spawnDeco();
      decoTimer = 1 + Math.random() * 2.5;
    }

    // player hitbox (smaller than sprite, forgiving)
    const ph = player.ducking && player.onGround ? 40 : 60;
    const py = player.y - ph;
    const pw = 44;
    const px = player.x - 4;

    // obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= (game.speed + (o.vx || 0)) * dt;
      if (o.type === 'crab' || o.type === 'gull') {
        o.animT = (o.animT || 0) + dt * 8;
      }
      if (o.x + o.w < -40) { obstacles.splice(i, 1); continue; }
      // collision (oil slick only when on ground)
      if (o.type === 'oil' && !player.onGround) continue;
      if (px < o.x + o.w && px + pw > o.x && py < o.y + o.h && py + ph > o.y) {
        if (o.type === 'oil') {
          game.speed = Math.max(BASE_SPEED, game.speed * 0.6);
          game.combo = 0;
          obstacles.splice(i, 1);
          burst(player.x + 30, GROUND_Y - 5, '#26313f', 8, 100);
          window.GameAudio.land();
        } else {
          obstacles.splice(i, 1);
          hurtPlayer();
        }
      }
    }

    // pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.x -= game.speed * dt;
      p.t += dt * 4;
      if (p.x + p.w < -20) { pickups.splice(i, 1); continue; }
      if (px < p.x + p.w && px + pw > p.x && py < p.y + p.h && py + ph > p.y) {
        pickups.splice(i, 1);
        game.combo++;
        if (p.golden) {
          game.score += 500;
          window.GameAudio.golden();
          burst(p.x + 9, p.y + 12, '#ffd94a', 14, 140);
        } else {
          game.fishCount++;
          game.score += 50 * Math.min(game.combo, 5);
          window.GameAudio.collect();
          burst(p.x + 12, p.y + 7, '#7fd4e8', 8, 100);
        }
      }
    }

    // clouds & decorations
    for (const c of clouds) {
      c.x -= game.speed * dt * 0.08 * c.s;
      if (c.x < -60) { c.x = viewW + 30; c.y = 15 + Math.random() * 60; }
    }
    for (let i = decorations.length - 1; i >= 0; i--) {
      const d = decorations[i];
      d.x -= game.speed * dt;
      if (d.x < -50) decorations.splice(i, 1);
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      if (p.t > p.life) { particles.splice(i, 1); continue; }
      p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // ---------- render ----------
  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function drawSky() {
    // gradient sky bands (pixel style: horizontal bands)
    const t = (Math.sin(game.timeOfDay) + 1) / 2; // 0..1 day cycle
    const bands = [
      lerpColor('#7ec8e3', '#2b3a67', t),
      lerpColor('#9ad7ea', '#3d4f7c', t),
      lerpColor('#c3e9f2', '#5a6a94', t),
      lerpColor('#f7d9a8', '#8a6a8a', t),
    ];
    const bh = Math.ceil((GROUND_Y - 40) / bands.length);
    bands.forEach((c, i) => px(0, i * bh, viewW, bh + 1, c));
    px(0, bands.length * bh, viewW, GROUND_Y - bands.length * bh, bands[bands.length - 1]);
  }

  function lerpColor(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return `rgb(${r},${g},${bl})`;
  }

  function drawSea() {
    // distant sea strip with animated wave pixels
    px(0, GROUND_Y - 40, viewW, 14, '#4a90b8');
    px(0, GROUND_Y - 26, viewW, 8, '#3a7a9e');
    const ph = Math.floor(performance.now() / 200) % 2;
    ctx.fillStyle = '#7ab8d8';
    for (let x = ph; x < viewW; x += 24) {
      ctx.fillRect(x, GROUND_Y - 38, 8, 2);
      ctx.fillRect((x + 12) % viewW, GROUND_Y - 30, 6, 2);
    }
  }

  function drawGround() {
    // sand
    px(0, GROUND_Y, viewW, LOGICAL_H - GROUND_Y, '#e8d5a3');
    px(0, GROUND_Y, viewW, 3, '#d4bd85');
    // dashed road line scrolling
    ctx.fillStyle = '#c4ab72';
    const off = Math.floor(game.dist % 32);
    for (let x = -off; x < viewW; x += 32) {
      ctx.fillRect(x, GROUND_Y + 18, 16, 3);
    }
    // grass tufts
    ctx.fillStyle = '#8aa860';
    const off2 = Math.floor((game.dist * 1.0) % 48);
    for (let x = -off2; x < viewW; x += 48) {
      ctx.fillRect(x, GROUND_Y - 3, 2, 3);
      ctx.fillRect(x + 3, GROUND_Y - 2, 2, 2);
    }
  }

  function drawSprite(name, x, y) {
    const s = SPR()[name];
    ctx.drawImage(s, Math.round(x), Math.round(y));
  }

  function drawPlayer() {
    const s = SPR();
    // blink when invincible
    if (game.invincible > 0 && Math.floor(game.invincible * 10) % 2 === 0) return;
    let spr;
    if (!player.onGround) spr = s.jump;
    else if (game.hurtTimer > 0) spr = s.hurt;
    else spr = s.ride[player.frame];
    const dy = player.ducking && player.onGround ? 8 : 0;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    const sw = Math.max(10, 40 - (GROUND_Y - player.y) * 0.2);
    ctx.fillRect(Math.round(player.x + 20 - sw / 2), GROUND_Y - 2, Math.round(sw), 3);
    ctx.drawImage(spr, Math.round(player.x - 6), Math.round(player.y - s.bikeH + dy));
  }

  function drawObstacle(o) {
    const s = SPR();
    switch (o.type) {
      case 'cone': drawSprite('cone', o.x, o.y); break;
      case 'crab':
        ctx.drawImage(s.crab, Math.round(o.x), Math.round(o.y + (Math.floor(o.animT) % 2 ? -2 : 0)));
        break;
      case 'gull':
        ctx.drawImage(s.gull[Math.floor(o.animT) % 2], Math.round(o.x), Math.round(o.y));
        break;
      case 'oil': drawSprite('oil', o.x, o.y); break;
    }
  }

  function drawPickup(p) {
    const bob = Math.sin(p.t) * 3;
    ctx.save();
    // glow
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.golden ? '#ffd94a' : '#7fd4e8';
    ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y + bob) - 3, p.w + 6, p.h + 6);
    ctx.restore();
    ctx.drawImage(SPR()[p.golden ? 'pineapple' : 'fish'], Math.round(p.x), Math.round(p.y + bob));
  }

  function drawDeco(d) {
    drawSprite(d.type, d.x, d.type === 'buoy' ? GROUND_Y - 21 : GROUND_Y - SPR()[d.type].height);
  }

  function text(str, x, y, size, color, align) {
    ctx.fillStyle = color;
    ctx.font = `${size}px 'Courier New', monospace`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    // pixel-ish shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawHUD() {
    text(`SCORE ${Math.floor(game.score)}`, 8, 8, 12, '#ffffff');
    text(`BEST ${game.best}`, 8, 24, 10, '#ffe9a8');
    text(`x${Math.min(game.combo, 5)}`, viewW / 2, 8, 12, game.combo >= 5 ? '#ffd94a' : '#ffffff', 'center');
    // fish count with mini fish icon
    ctx.drawImage(SPR().fish, viewW - 130, 8);
    text(`x${game.fishCount}`, viewW - 100, 9, 11, '#ffffff');
    // lives hearts
    for (let i = 0; i < game.lives; i++) {
      px(viewW - 66 + i * 14, 28, 10, 8, '#e04f4f');
      px(viewW - 64 + i * 14, 26, 6, 3, '#e04f4f');
    }
    // pause & mute buttons
    drawHudButton(hudPauseBtn, state === 'paused' ? '▶' : 'II');
    drawHudButton(hudMuteBtn, window.GameAudio.muted ? '×' : '♪');
  }

  function drawHudButton(r, label) {
    px(r.x, r.y, r.w, r.h, 'rgba(0,0,0,0.35)');
    text(label, r.x + r.w / 2, r.y + 4, 11, '#fff', 'center');
  }

  function drawMenu() {
    hudPositions();
    drawSky(); drawSea(); drawGround();
    for (const c of clouds) {
      ctx.drawImage(SPR().cloud, Math.round(c.x), Math.round(c.y));
    }
    drawSprite('palm', 40, GROUND_Y - SPR().palm.height);
    drawSprite('buoy', viewW - 60, GROUND_Y - 21);
    // idle pelican
    const s = SPR();
    const f = Math.floor(performance.now() / 150) % 4;
    ctx.drawImage(s.ride[f], viewW / 2 - s.bikeW / 2, GROUND_Y - s.bikeH);

    // title panel
    const tw = Math.min(300, viewW - 20), th = 96;
    const tx = viewW / 2 - tw / 2, ty = 26;
    px(tx, ty, tw, th, 'rgba(20,30,45,0.85)');
    px(tx, ty, tw, 3, '#ffd94a');
    px(tx, ty + th - 3, tw, 3, '#ffd94a');
    text('PELICAN PEDAL', viewW / 2, ty + 12, 22, '#ffd94a', 'center');
    text('鹈鹕骑士 · 海滩骑行', viewW / 2, ty + 40, 12, '#ffffff', 'center');
    text('TAP / SPACE = JUMP', viewW / 2, ty + 60, 10, '#9ad7ea', 'center');
    text('SWIPE DOWN / ↓ = DUCK', viewW / 2, ty + 74, 10, '#9ad7ea', 'center');

    const blink = Math.floor(performance.now() / 500) % 2;
    if (blink) text('- TAP TO START -', viewW / 2, 190, 12, '#ffffff', 'center');
    if (game.best > 0) text(`BEST ${game.best}`, viewW / 2, 208, 10, '#ffe9a8', 'center');
    drawHudButton(hudMuteBtn, window.GameAudio.muted ? '×' : '♪');
  }

  function drawOverlay(title, subtitle, color) {
    ctx.fillStyle = 'rgba(10,16,26,0.6)';
    ctx.fillRect(0, 0, viewW, LOGICAL_H);
    const tw = 260, th = 84;
    const tx = viewW / 2 - tw / 2, ty = 80;
    px(tx, ty, tw, th, 'rgba(20,30,45,0.92)');
    px(tx, ty, tw, 3, color);
    px(tx, ty + th - 3, tw, 3, color);
    text(title, viewW / 2, ty + 14, 18, color, 'center');
    text(subtitle, viewW / 2, ty + 44, 11, '#ffffff', 'center');
  }

  function render() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // screen shake
    let sx = 0, sy = 0;
    if (game.shake > 0) {
      sx = Math.round((Math.random() - 0.5) * 6 * game.shake * 4);
      sy = Math.round((Math.random() - 0.5) * 6 * game.shake * 4);
    }
    ctx.translate(offsetX + sx, offsetY + sy);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;

    if (state === 'menu') {
      drawMenu();
    } else {
      hudPositions();
      drawSky();
      for (const c of clouds) ctx.drawImage(SPR().cloud, Math.round(c.x), Math.round(c.y));
      drawSea();
      for (const d of decorations) drawDeco(d);
      drawGround();
      for (const p of pickups) drawPickup(p);
      for (const o of obstacles) drawObstacle(o);
      drawPlayer();
      for (const p of particles) {
        ctx.globalAlpha = 1 - p.t / p.life;
        px(p.x, p.y, p.size, p.size, p.color);
        ctx.globalAlpha = 1;
      }
      drawHUD();
      if (state === 'paused') drawOverlay('PAUSED', 'TAP or P to resume', '#7fd4e8');
      if (state === 'gameover') {
        drawOverlay('GAME OVER', `SCORE ${Math.floor(game.score)}  ·  FISH x${game.fishCount}`, '#e04f4f');
        const blink = Math.floor(performance.now() / 500) % 2;
        if (blink) text('- TAP TO RETRY -', viewW / 2, 180, 12, '#ffffff', 'center');
      }
      if (game.flash > 0) {
        ctx.fillStyle = `rgba(224,79,79,${game.flash * 3})`;
        ctx.fillRect(0, 0, viewW, LOGICAL_H);
      }
    }
    ctx.restore();
  }

  // ---------- main loop ----------
  function loop(t) {
    const dt = Math.min((t - lastTime) / 1000, 0.05);
    lastTime = t;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  // ---------- boot ----------
  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    window.Sprites.init();
    resize();
    window.addEventListener('resize', resize);
    bindInput();
    bindHudClicks();
    // clouds for menu
    for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * LOGICAL_W, y: 15 + Math.random() * 60, s: 0.3 + Math.random() * 0.5 });
    game.hurtTimer = 0;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);

    // expose for automated tests
    window.__pelican = {
      get state() { return state; },
      get score() { return game.score; },
      get lives() { return game.lives; },
      get fishCount() { return game.fishCount; },
      startGame, pauseGame, resumeGame, gameOver,
      doJump,
      loseLife: hurtPlayer,
      clearObstacles() { obstacles.length = 0; },
      player, game,
      setSpeed(v) { game.speed = v; },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();