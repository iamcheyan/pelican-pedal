// Headless test harness for Pelican Pedal using jsdom.
// Simulates canvas context, runs the game loop manually, verifies core mechanics.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Minimal 2D context stub
function makeCtxStub() {
  const noop = () => {};
  return new Proxy({
    canvas: null,
    fillStyle: '', globalAlpha: 1, font: '', textAlign: '', textBaseline: '', imageSmoothingEnabled: false,
  }, {
    get(t, prop) {
      if (prop in t) return t[prop];
      return noop; // all methods are no-ops
    },
    set(t, prop, v) { t[prop] = v; return true; },
  });
}

const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), {
  url: 'http://localhost/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
});
const { window } = dom;

// stub canvas
const ctxStub = makeCtxStub();
window.HTMLCanvasElement.prototype.getContext = function () { return ctxStub; };
Object.defineProperty(window.HTMLElement.prototype, 'clientWidth', { get: () => 800 });
window.innerWidth = 800;
window.innerHeight = 450;
window.HTMLCanvasElement.prototype.getBoundingClientRect = function () {
  return { left: 0, top: 0, width: 800, height: 450, right: 800, bottom: 450 };
};
// AudioContext absent -> audio.js should no-op gracefully
delete window.AudioContext;
delete window.webkitAudioContext;

// localStorage exists in jsdom by default. requestAnimationFrame: capture callback
let rafCb = null;
window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
window.cancelAnimationFrame = () => {};

// Load scripts in order
for (const f of ['src/sprites.js', 'src/audio.js', 'src/game.js']) {
  window.eval(fs.readFileSync(path.join(root, f), 'utf8'));
}

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`  PASS  ${name}`);
  else { console.log(`  FAIL  ${name}`); failures++; }
}

const P = window.__pelican;
check('game exposes API', !!P);
check('initial state is menu', P.state === 'menu');
check('sprites built', !!window.Sprites.data && window.Sprites.data.ride.length === 4);

// advance a few frames on menu
let t = 0;
function frames(n, dtms = 16) {
  for (let i = 0; i < n; i++) {
    t += dtms;
    const cb = rafCb; rafCb = null;
    if (cb) cb(t);
  }
}
frames(10);
check('menu loop runs without error', P.state === 'menu');

// start game
P.startGame();
check('state playing after start', P.state === 'playing');
check('lives = 3', P.lives === 3);
check('score starts 0', P.score === 0);

// run 5 seconds of gameplay
frames(300);
check('score accumulates while playing', P.score > 0);
console.log(`  (score after ~5s: ${P.score.toFixed(1)})`);

// jump
P.doJump();
frames(5);
check('player jumps (y < ground)', P.player.y < 220);
frames(60);
check('player lands (y == ground)', P.player.y === 220 && P.player.onGround);

// pause / resume
P.pauseGame();
check('pause works', P.state === 'paused');
const scoreAtPause = P.score;
frames(60);
check('score frozen while paused', P.score === scoreAtPause);
P.resumeGame();
check('resume works', P.state === 'playing');

// game over via collision path (deterministic: reset lives, clear invincibility and obstacles)
P.game.lives = 3;
function hit() {
  P.clearObstacles();
  P.game.invincible = 0;
  P.loseLife();
  frames(5);
}
hit();
hit();
check('2 hits -> 1 life', P.lives === 1);
hit();
check('3rd hit -> game over', P.state === 'gameover');
check('best score persisted', Number(window.localStorage.getItem('pelicanPedalBest')) > 0);

// restart
P.startGame();
check('restart resets score', P.score === 0 && P.lives === 3 && P.state === 'playing');
frames(120);
check('runs after restart without error', P.state === 'playing');

// fish collection test: place a pickup right on the player
P.game.combo = 0;
// reach into internals via exposed game objects is limited; simulate by long run + random collisions skipped.
// Instead directly test scoring helper via collision: spawn is internal; skip fine-grained, rely on long soak.
console.log('\nSoak test: 3000 frames (~50s simulated)');
let err = null;
try { frames(3000); } catch (e) { err = e; }
check('3000-frame soak without crash', err === null);
if (err) console.log(err);
check('still playing or game over (valid state)', ['playing', 'gameover'].includes(P.state));
console.log(`  (final state: ${P.state}, score: ${Math.floor(P.score)}, lives: ${P.lives})`);

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);