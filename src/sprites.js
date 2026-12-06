// Pixel art sprite factory: all assets drawn with code, cached to offscreen canvases.
(function () {
  'use strict';
  const S = 3; // pixel scale factor

  function makeSprite(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w * S;
    c.height = h * S;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    return c;
  }

  // Draw from a string map. rows of chars -> colors.
  function drawMap(ctx, map, palette, ox, oy) {
    for (let y = 0; y < map.length; y++) {
      const row = map[y];
      for (let x = 0; x < row.length; x++) {
        const col = palette[row[x]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect((ox + x) * S, (oy + y) * S, S, S);
      }
    }
  }

  const PAL = {
    W: '#f6f2e7', // white body
    w: '#d8d2c0', // shaded white
    G: '#ffb43a', // orange beak
    g: '#e08a1e', // beak shade
    K: '#20242c', // outline / dark
    R: '#e04f4f', // red frame accents
    B: '#3a74c9', // blue jersey
    P: '#26313f', // tire dark
    m: '#8a94a6', // metal grey
    E: '#ffd94a', // eye
    F: '#7fd4e8', // fish
    f: '#4aa8c4', // fish shade
  };

  // Pelican + bicycle, frame 0 (crank angle A). 34 wide x 26 high.
  const BODY_MAP = [
    '..................................',
    '..........................KK......',
    '........................KWWK......',
    '........................KWWWWK....',
    '.........................KWKWEK...',
    '.....KKKKK..............KWWWWK....',
    '...KKWWWWWKK.....KKKK...KWWWK.....',
    '..KWWWWWWWWWKKKKWWWWWKKKKWWK......',
    '..KWWWWWWWWWWWWWWWWWWWKWWK.......',
    '.KWWBBBBWWWWWWWWWWWWWWWKWK........',
    '.KWWBBBBBWWWWWWWWWWWWWGGK.........',
    'KWBBBBBBBWWWWWWWWWWWGGGGGK........',
    'KWBBBBBBBWWWWWWWWWWGGggGGK........',
    '.KBBBBBBBWWWWWWWWWWGGGGK..........',
    '.KWWK..KWWWWWWWWWWWKKK............',
    '..KK....KKWWWWWWWK................',
    '..........KKWWWKK.................',
    '............KWK...................',
    '............KWK...................',
    '............KWK...................',
  ];

  function drawPelican(ctx, legPose) {
    drawMap(ctx, BODY_MAP, PAL, 0, 0);
    // legs (pose-dependent) drawn over body
    ctx.fillStyle = PAL.g;
    if (legPose === 0) {
      ctx.fillRect(13 * S, 15 * S, S, 4 * S);
      ctx.fillRect(17 * S, 12 * S, S, 5 * S);
      ctx.fillRect(17 * S, 17 * S, 2 * S, S); // foot
    } else if (legPose === 1) {
      ctx.fillRect(14 * S, 15 * S, S, 3 * S);
      ctx.fillRect(14 * S, 18 * S, 2 * S, S);
      ctx.fillRect(18 * S, 13 * S, S, 3 * S);
    } else if (legPose === 2) {
      ctx.fillRect(15 * S, 15 * S, S, 2 * S);
      ctx.fillRect(15 * S, 17 * S, 3 * S, S);
      ctx.fillRect(17 * S, 12 * S, S, 4 * S);
    } else {
      ctx.fillRect(16 * S, 15 * S, S, 4 * S);
      ctx.fillRect(16 * S, 19 * S, 2 * S, S);
      ctx.fillRect(15 * S, 12 * S, S, 4 * S);
    }
    // wing flap highlight
    ctx.fillStyle = PAL.w;
    ctx.fillRect(6 * S, 9 * S, 4 * S, S);
  }

  function wheel(ctx, cx, cy, r, angle) {
    // tire
    fillCircle(ctx, cx, cy, r, PAL.K);
    fillCircle(ctx, cx, cy, r - 1, PAL.m);
    fillCircle(ctx, cx, cy, r - 2, '#5a6270');
    // spokes rotate with angle
    ctx.fillStyle = '#c8ccd4';
    for (let i = 0; i < 4; i++) {
      const a = angle + (i * Math.PI) / 2;
      for (let d = 1; d <= r - 2; d++) {
        const px = Math.round(cx + Math.cos(a) * d);
        const py = Math.round(cy + Math.sin(a) * d);
        ctx.fillRect(px * S, py * S, 1, 1);
      }
    }
    fillCircle(ctx, cx, cy, 1, PAL.K);
  }

  function fillCircle(ctx, cx, cy, r, color) {
    // pixel-perfect circle in sprite pixels
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r + 0.4) {
          ctx.fillStyle = color;
          ctx.fillRect((cx + x) * S, (cy + y) * S, S, S);
        }
      }
    }
  }

  const BIKE_W = 34, BIKE_H = 26;
  const REAR = [8, 21], FRONT = [26, 21], WHEEL_R = 5;

  function buildPelicanFrame(legPose, wheelAngle) {
    return makeSprite(BIKE_W, BIKE_H, (ctx) => {
      // frame
      ctx.fillStyle = PAL.R;
      // main triangle tubes
      linePx(ctx, REAR[0], REAR[1], 15, 15, PAL.R);
      linePx(ctx, 15, 15, FRONT[0], FRONT[1], PAL.R);
      linePx(ctx, REAR[0], REAR[1], 12, 13, PAL.R);
      linePx(ctx, 12, 13, 15, 15, PAL.R);
      linePx(ctx, FRONT[0], FRONT[1], 25, 10, PAL.R); // fork/head
      linePx(ctx, 23, 9, 27, 9, PAL.K); // handlebar
      linePx(ctx, 12, 11, 14, 11, PAL.K); // seat
      // crank
      const ca = wheelAngle * 1.6;
      const px = Math.round(15 + Math.cos(ca) * 2.4);
      const py = Math.round(15 + Math.sin(ca) * 2.4);
      ctx.fillStyle = PAL.m;
      ctx.fillRect((15 - 1) * S, (15 - 1) * S, 2 * S, 2 * S);
      ctx.fillStyle = PAL.K;
      ctx.fillRect(px * S - 1, py * S - 1, 3, 3);

      wheel(ctx, REAR[0], REAR[1], WHEEL_R, wheelAngle);
      wheel(ctx, FRONT[0], FRONT[1], WHEEL_R, wheelAngle);
      drawPelican(ctx, legPose);
    });
  }

  function linePx(ctx, x0, y0, x1, y1, color) {
    ctx.fillStyle = color;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0, y = y0;
    while (true) {
      ctx.fillRect(x * S, y * S, S, S);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  // Obstacles
  function buildCone() {
    return makeSprite(6, 7, (ctx) => {
      const map = [
        '...KK...',
        '..KGGK..',
        '..KGGK..',
        '.KGggGK.',
        '.KGGGGK.',
        'KGggggGK',
        'KKKKKKKK',
      ];
      drawMap(ctx, map, { K: '#7a2f14', G: '#ff7a3d', g: '#d9531e' }, 1, 0);
    });
  }

  function buildCrab() {
    return makeSprite(8, 6, (ctx) => {
      const map = [
        'K......K',
        '.K.RR.K.',
        '..RRRR..',
        'RRRwwRRR',
        '.RRRRRR.',
        'K.R..R.K',
      ];
      drawMap(ctx, map, { K: '#7a1f1f', R: '#e05a4f', w: '#ffd9d0' }, 0, 0);
      // eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(2 * S, 2 * S, S, S);
      ctx.fillRect(5 * S, 2 * S, S, S);
    });
  }

  function buildSeagull(wing) {
    return makeSprite(9, 6, (ctx) => {
      ctx.fillStyle = '#eef2f5';
      // body
      ctx.fillRect(2 * S, 3 * S, 5 * S, 2 * S);
      ctx.fillRect(6 * S, 2 * S, 2 * S, 2 * S); // head
      ctx.fillStyle = '#ffb43a';
      ctx.fillRect(8 * S, 2 * S, S, S); // beak
      ctx.fillStyle = '#c9d2d9';
      if (wing === 0) {
        ctx.fillRect(3 * S, 0, 3 * S, S);
        ctx.fillRect(4 * S, S, 2 * S, S);
      } else {
        ctx.fillRect(3 * S, 4 * S, 3 * S, S);
        ctx.fillRect(4 * S, 3 * S, 2 * S, S);
      }
      ctx.fillStyle = '#20242c';
      ctx.fillRect(7 * S, 2 * S, 1, 1);
    });
  }

  // Collectible: fish
  function buildFish() {
    return makeSprite(8, 5, (ctx) => {
      const map = [
        '..FFFF..',
        '.FFFFFFf',
        'KFFFFFff',
        '.FFFFFFf',
        'F.FF.F..',
      ];
      drawMap(ctx, map, { F: PAL.F, f: PAL.f, K: '#173038' }, 0, 0);
      ctx.fillStyle = '#173038';
      ctx.fillRect(2 * S, 1 * S, S, S); // eye
    });
  }

  function buildPineapple() {
    return makeSprite(6, 8, (ctx) => {
      ctx.fillStyle = '#3f9e4d';
      ctx.fillRect(2 * S, 0, 2 * S, 2 * S);
      ctx.fillRect(1 * S, 1 * S, 4 * S, S);
      ctx.fillStyle = '#ffcf4d';
      ctx.fillRect(1 * S, 2 * S, 4 * S, 5 * S);
      ctx.fillStyle = '#e0a92e';
      ctx.fillRect(2 * S, 3 * S, S, S);
      ctx.fillRect(4 * S, 4 * S, S, S);
      ctx.fillRect(2 * S, 5 * S, S, S);
      ctx.fillStyle = '#b87f1e';
      ctx.fillRect(1 * S, 6 * S, 4 * S, S);
    });
  }

  // Oil slick (ground hazard)
  function buildOil() {
    return makeSprite(12, 3, (ctx) => {
      ctx.fillStyle = '#26313f';
      ctx.fillRect(1 * S, 1 * S, 10 * S, 2 * S);
      ctx.fillRect(0, 1.5 * S, 12 * S, S);
      ctx.fillStyle = '#4a5a70';
      ctx.fillRect(3 * S, S, 3 * S, S);
      ctx.fillRect(8 * S, 1.5 * S, 2 * S, S);
    });
  }

  // Decorations
  function buildCloud() {
    return makeSprite(16, 6, (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(2 * S, 2 * S, 12 * S, 3 * S);
      ctx.fillRect(4 * S, S, 6 * S, S);
      ctx.fillRect(6 * S, 0, 4 * S, S);
      ctx.fillStyle = 'rgba(210,225,235,0.9)';
      ctx.fillRect(2 * S, 4 * S, 12 * S, S);
    });
  }

  function buildPalm() {
    return makeSprite(14, 20, (ctx) => {
      // trunk
      ctx.fillStyle = '#8a5a2e';
      for (let y = 8; y < 20; y++) {
        const x = 6 + Math.round(Math.sin(y * 0.4) * 1);
        ctx.fillRect(x * S, y * S, 2 * S, S);
        ctx.fillStyle = y % 2 ? '#8a5a2e' : '#7a4e26';
      }
      // fronds
      ctx.fillStyle = '#3f9e4d';
      ctx.fillRect(7 * S, 6 * S, 4 * S, 2 * S);
      ctx.fillRect(10 * S, 7 * S, 4 * S, 2 * S);
      ctx.fillRect(3 * S, 6 * S, 4 * S, 2 * S);
      ctx.fillRect(0, 7 * S, 4 * S, 2 * S);
      ctx.fillRect(6 * S, 4 * S, 3 * S, 2 * S);
      ctx.fillStyle = '#57c268';
      ctx.fillRect(8 * S, 5 * S, 3 * S, S);
      ctx.fillRect(4 * S, 5 * S, 3 * S, S);
      // coconut
      ctx.fillStyle = '#6e4a1f';
      ctx.fillRect(7 * S, 8 * S, S, S);
      ctx.fillRect(8 * S, 8 * S + 1, S, S);
    });
  }

  function buildRock() {
    return makeSprite(7, 4, (ctx) => {
      ctx.fillStyle = '#7d8694';
      ctx.fillRect(1 * S, 2 * S, 5 * S, 2 * S);
      ctx.fillRect(2 * S, S, 3 * S, S);
      ctx.fillStyle = '#5c6470';
      ctx.fillRect(1 * S, 3 * S, 5 * S, S);
    });
  }

  function buildBuoy() {
    return makeSprite(6, 8, (ctx) => {
      ctx.fillStyle = '#e04f4f';
      ctx.fillRect(2 * S, 0, 2 * S, 2 * S);
      ctx.fillRect(1 * S, 2 * S, 4 * S, 5 * S);
      ctx.fillStyle = '#f6f2e7';
      ctx.fillRect(1 * S, 3 * S, 4 * S, 2 * S);
      ctx.fillStyle = '#a83a3a';
      ctx.fillRect(1 * S, 6 * S, 4 * S, S);
    });
  }

  // Build everything once
  const Sprites = {};
  let cache = null;

  function build() {
    const frames = 4;
    const ride = [];
    for (let i = 0; i < frames; i++) ride.push(buildPelicanFrame(i, (i / frames) * Math.PI * 2));
    const jump = buildPelicanFrame(1, Math.PI / 4);
    const hurt = buildPelicanFrame(2, Math.PI);
    cache = {
      ride, jump, hurt,
      cone: buildCone(),
      crab: buildCrab(),
      gull: [buildSeagull(0), buildSeagull(1)],
      fish: buildFish(),
      pineapple: buildPineapple(),
      oil: buildOil(),
      cloud: buildCloud(),
      palm: buildPalm(),
      rock: buildRock(),
      buoy: buildBuoy(),
      bikeW: BIKE_W * S,
      bikeH: BIKE_H * S,
    };
  }

  window.Sprites = {
    init: build,
    get data() { return cache; },
    get scale() { return S; },
  };
})();