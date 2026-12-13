/* Reflections: the sculptor sits at a garden writing desk in the bottom-left corner, writing.
   A small Easter egg in the style of the coffee scene (js/coffee.js): same pixel style, palette and
   sprite as the home scene. It only reads window.Sprites; it never touches the home scene.
   Easter egg: tap the notebook and she turns the page ("Next one's in the works."). */
(function () {
  const blog = document.getElementById("reflections");
  const Sp = window.Sprites;
  if (!blog || !Sp) return;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const W = 52, H = 40, FRAME_MS = 1000 / 12; // pixel art: ~12 fps is plenty

  // ───────────── palette (as in js/coffee.js) ─────────────
  const G = {
    grassDark: "#5a9645", trunkDark: "#6b4f33",
    leaf: "#4f8f3a", leafDark: "#3a6f2d", leafLight: "#73b24f",
    pot: "#c4703f", potLight: "#dd8c57", potDark: "#97532d", citrus: "#f29a2e",
    gravel: "#ddd5c3", gravel2: "#d0c7b3", gravelLight: "#ebe5d8", gravelDark: "#b9af9a",
    travertine: "#e6dccb", travertineGap: "#c7bba6",
    frame: "#f3f1ea", frameShade: "#c9c0af", // white-painted garden iron
  };
  const STONE_LINE = "#3a332c", OUTLINE = Sp.OUTLINE;
  const TINT = "rgba(255,120,80,0.14)"; // the home scene's sunset tint
  const PAPER = { page: "#fffaf0", shade: "#e9e1d0", rule: "#d6ccb8", cover: "#3f72c2", coverDark: "#2c5596" };
  const INK = "#2b2233", PEN = "#c4693f";
  const CUP = { rim: "#fffaf0", body: "#f1ece2", shade: "#d9d2c4", coffee: "#6b4a2b" };

  // ───────────── helpers (as in js/coffee.js) ─────────────
  function hash(x, y, s = 0) {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function px(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function disc(g, cx, cy, r, c) {
    g.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r + r * 0.8 - dy * dy));
      if (w >= 0) g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, fn) {
    if (![x0, y0, x1, y1].every(Number.isInteger)) return; // Bresenham only ends on whole pixels
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, i = 0;
    const n = Math.max(dx, -dy) || 1;
    for (;;) {
      fn(x0, y0, i / n); i++;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function outlineCells(rows) {
    const out = [];
    const h = rows.length, w = rows[0].length;
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== ".";
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++)
        if (!filled(x, y) && (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1))) out.push([x, y]);
    return out;
  }

  // ───────────── seated sprite (the same one js/coffee.js uses), facing right ─────────────
  const GW = 17;
  const LEGS = [
    "....JJJJJJJJJJJ..",
    "....jjjjjjjjJJj..",
    "............JJj..",
    "............JJj..",
    "............JJj..",
    "............JJj..",
    "............JJj..",
    "............BBBB.",
    "............BBBBB",
  ];
  const SEAT = Sp.BODY.slice(0, 21).map((r) => r.padEnd(GW, ".")).concat(LEGS); // 30 rows
  const SEAT_H = SEAT.length;
  const SEAT_OUT = outlineCells(SEAT);

  // ───────────── layout (logical pixels) ─────────────
  const FLOOR = 37;                // bottom row of the shoes
  const OY = FLOOR - (SEAT_H - 1); // top of her head
  const LX = 5;                    // her sprite origin
  const DESK = { x0: 17, x1: 44, y: OY + 18 };
  // The open notebook, drawn a little tilted toward us so the writing shows. Four ruled lines.
  const BOOK = { x0: 20, x1: 33, y0: DESK.y - 5, y1: DESK.y - 1 };
  const LINES = [BOOK.y0 + 1, BOOK.y0 + 2, BOOK.y0 + 3];
  const L_START = BOOK.x0 + 8, L_END = BOOK.x1 - 1; // she writes on the right-hand page
  const SHOULDER = { x: LX + 7, y: OY + 15 };
  const CUP_AT = { x: 38, y: DESK.y - 4 };
  // Nothing is drawn above her head's outline, so the scene box is rows TOP..H-1.
  const TOP = OY - 1, VIS_H = H - TOP;

  // Writing: the pen crosses each line in small hops, leaving ink; a full page turns.
  const CHARS_PER_S = 3.2, LINE_PAUSE_S = 0.6, PAGE_PAUSE_S = 1.6, FLIP_S = 0.5;
  const LINE_LEN = L_END - L_START + 1;
  const LINE_S = LINE_LEN / CHARS_PER_S + LINE_PAUSE_S;
  const PAGE_S = LINES.length * LINE_S + PAGE_PAUSE_S + FLIP_S;
  // Which pixels of a line get ink (gaps between "words"), fixed per page so it reads as writing.
  const inked = (page, li, x) => {
    const word = hash(Math.floor((x - L_START) / 3), li, page + 7) < 0.22;
    return !word && hash(x, li, page) > 0.18;
  };

  // ───────────── DOM ─────────────
  const wrap = document.createElement("div");
  wrap.className = "writing-scene";
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Pixel art: Lauren the sculptor sitting at a garden desk, writing in a notebook.");
  const pct = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
  const bookBtn = document.createElement("button");
  bookBtn.type = "button";
  bookBtn.className = "writing-egg";
  bookBtn.setAttribute("aria-label", "Turn the page");
  Object.assign(bookBtn.style, {
    left: pct(BOOK.x0 - 2, W), top: pct(BOOK.y0 - 8 - TOP, VIS_H),
    width: pct(BOOK.x1 - BOOK.x0 + 5, W), height: pct(DESK.y + 3 - (BOOK.y0 - 8), VIS_H), // 44px+ at 3x
  });
  const bubble = document.createElement("p");
  bubble.className = "writing-bubble";
  bubble.setAttribute("aria-live", "polite");
  Object.assign(bubble.style, { left: pct(LX + 12, W), bottom: pct(VIS_H + 1, VIS_H) }); // just above her head
  wrap.append(canvas, bookBtn, bubble);
  const stage = document.createElement("aside");
  stage.className = "writing-stage";
  stage.setAttribute("aria-label", "Easter egg");
  stage.append(wrap);
  blog.after(stage);

  // ───────────── size ─────────────
  // Wide screens: fixed in the bottom-left corner, in the garden beside the stone box, at the largest
  // whole pixel scale that fits the space there (3x to 6x). Narrow screens: no room beside the box,
  // so she sits under it, on the left, at 3x or 4x.
  const MIN_S = 3, MAX_S = 6, PAD = 12;
  let scale = -1, mode = "";
  // The garden backdrop (css/pages.css) is garden-desktop.webp, 288 x 180 px, drawn "cover" from the
  // top centre and fixed. Its gravel paths cross the left side at these image rows (where a seated
  // figure's feet belong); she sits on the lowest path that's on screen, never on a pool.
  const BG = { w: 288, h: 180, paths: [161, 127, 103] };
  let floorY = -1;
  function fit() {
    const side = blog.getBoundingClientRect().left - PAD * 2;
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 56;
    const k = Math.max(innerWidth / BG.w, innerHeight / BG.h);
    const onPath = BG.paths.map((r) => Math.round(r * k)).find((y) => y <= innerHeight - PAD);
    const fy = onPath === undefined ? innerHeight - PAD : onPath; // screen y of her feet
    const byW = Math.floor(side / W);
    const byH = Math.min(Math.floor((innerHeight - head - PAD * 2) / VIS_H / 2), // at most half the height
      Math.floor((fy - head - PAD) / (VIS_H - (H - 1 - FLOOR))));                // her head stays under the header
    let s = Math.min(MAX_S, byW, byH), m = "corner";
    if (s < MIN_S) { m = "below"; s = Math.min(4, Math.max(MIN_S, Math.floor((blog.clientWidth || 0) / W / 2))); }
    if (s === scale && m === mode && fy === floorY) return;
    scale = s; mode = m; floorY = fy;
    stage.dataset.mode = m;
    stage.style.setProperty("--s", String(s));
    // The canvas ends (H - 1 - FLOOR) rows below her shoes: put the shoes on the path.
    stage.style.bottom = m === "corner" ? `${innerHeight - fy - (H - 1 - FLOOR) * s}px` : "";
  }
  fit();
  addEventListener("resize", fit);

  // ───────────── state ─────────────
  let ctx = null, base = null;
  let pageAt = 0, flipAt = -1e9, bubbleTimer = 0, stillTimer = 0;
  let page = 0; // which page she's on (changes the ink pattern)
  const BUBBLE_MS = 2600;
  const clock = () => performance.now() / 1000;

  // ───────────── static layer: gravel, a citrus pot, chair, desk ─────────────
  function citrusPot(g, x, b) {
    rect(g, x - 4, b - 6, 8, 1, G.potLight);
    rect(g, x - 3, b - 5, 6, 4, G.pot);
    rect(g, x + 1, b - 5, 2, 4, G.potDark);
    rect(g, x - 2, b - 1, 4, 1, G.potDark);
    rect(g, x, b - 8, 1, 2, G.trunkDark);
    disc(g, x, b - 12, 4, G.leafDark);
    disc(g, x - 1, b - 13, 3, G.leaf);
    px(g, x - 2, b - 14, G.leafLight);
    for (let i = 0; i < 7; i++) px(g, x + Math.round((hash(x, i, 3) - 0.5) * 8), b - 12 + Math.round((hash(i, x, 4) - 0.5) * 8), G.citrus);
  }
  function buildBase() {
    base = document.createElement("canvas");
    base.width = W; base.height = H;
    const g = base.getContext("2d");
    // garden floor: a soft oval of gravel that frays at the edges
    for (let y = 34; y < H; y++)
      for (let x = 0; x < W; x++) {
        const e = ((x - 26) / 26) ** 2 + ((y - 38) / 4.5) ** 2, n = hash(x, y, 11);
        if (e > 1 || (e > 0.72 && n < (e - 0.72) * 2.6)) continue;
        const c = e > 0.8 ? (n < 0.5 ? G.gravelDark : G.gravel2)
          : n < 0.18 ? G.gravel2 : n > 0.9 ? G.gravelLight : n < 0.24 ? G.gravelDark : G.gravel;
        px(g, x, y, c);
      }
    // soft shadow under the chair and desk
    g.fillStyle = "rgba(58,51,44,0.18)";
    g.fillRect(4, 37, 42, 1); g.fillRect(8, 38, 34, 1);
    citrusPot(g, 48, 37);
    // her iron bistro chair (as in the coffee scene)
    const cx = LX - 3;
    rect(g, cx, OY + 9, 6, 3, OUTLINE); rect(g, cx + 1, OY + 11, 4, FLOOR - OY - 9, OUTLINE);
    rect(g, cx + 1, OY + 22, 15, 3, OUTLINE); rect(g, cx + 12, OY + 24, 3, FLOOR - OY - 23, OUTLINE);
    rect(g, cx + 1, OY + 10, 4, 1, G.frame);
    rect(g, cx + 2, OY + 11, 2, FLOOR - OY - 11, G.frame); rect(g, cx + 3, OY + 12, 1, FLOOR - OY - 12, G.frameShade);
    rect(g, cx + 2, OY + 23, 13, 1, G.frame);
    rect(g, cx + 13, OY + 24, 1, FLOOR - OY - 25, G.frameShade);
    // writing desk: travertine top on two garden-iron legs
    for (const lx of [DESK.x0 + 3, DESK.x1 - 5]) {
      rect(g, lx - 1, DESK.y + 2, 4, FLOOR - DESK.y - 1, OUTLINE);
      rect(g, lx, DESK.y + 2, 2, FLOOR - DESK.y - 2, G.frame);
      rect(g, lx + 1, DESK.y + 2, 1, FLOOR - DESK.y - 2, G.frameShade);
    }
    rect(g, DESK.x0 + 2, DESK.y + 6, DESK.x1 - DESK.x0 - 4, 1, OUTLINE); // stretcher
  }
  function deskTop(g) {
    rect(g, DESK.x0 - 1, DESK.y - 1, DESK.x1 - DESK.x0 + 2, 4, STONE_LINE);
    rect(g, DESK.x0, DESK.y, DESK.x1 - DESK.x0, 1, G.travertine);
    rect(g, DESK.x0, DESK.y + 1, DESK.x1 - DESK.x0, 1, G.travertineGap);
  }

  // ───────────── actors ─────────────
  function drawSculptor(g, blink) {
    const pal = Sp.palette();
    g.fillStyle = OUTLINE;
    for (const [x, y] of SEAT_OUT) g.fillRect(LX + x, OY + y, 1, 1);
    for (let y = 0; y < SEAT_H; y++)
      for (let x = 0; x < GW; x++) {
        let c = SEAT[y][x];
        if (c === ".") continue;
        if (blink && (c === "W" || c === "E")) c = "s";
        px(g, LX + x, OY + y, pal[c]);
      }
  }
  function arm(g, sh, hand, upper, lower) {
    line(g, sh.x, sh.y, hand.x, hand.y, (x, y, t) => { const c = t < 0.4 ? upper : lower; px(g, x, y, c); px(g, x, y + 1, c); });
  }
  // The open notebook: cover edge, two pages, the spine; rules, then whatever ink is down so far.
  function notebook(g, pg, upTo, flip) {
    rect(g, BOOK.x0 - 1, BOOK.y0 - 1, BOOK.x1 - BOOK.x0 + 3, BOOK.y1 - BOOK.y0 + 3, OUTLINE);
    rect(g, BOOK.x0, BOOK.y1 + 1, BOOK.x1 - BOOK.x0 + 1, 1, PAPER.coverDark);
    rect(g, BOOK.x0, BOOK.y0, BOOK.x1 - BOOK.x0 + 1, BOOK.y1 - BOOK.y0 + 1, PAPER.page);
    rect(g, BOOK.x0, BOOK.y1, BOOK.x1 - BOOK.x0 + 1, 1, PAPER.shade);
    const spine = BOOK.x0 + 6;
    rect(g, spine, BOOK.y0, 1, BOOK.y1 - BOOK.y0 + 1, PAPER.rule);
    // the left page is already full
    LINES.forEach((ly, li) => { for (let x = BOOK.x0 + 1; x < spine; x++) if (inked(pg + 101, li, x)) px(g, x, ly, INK); });
    // the right page fills as she writes
    LINES.forEach((ly, li) => {
      for (let x = L_START; x <= L_END; x++) {
        const done = li < upTo.li || (li === upTo.li && x < upTo.x);
        px(g, x, ly, done && inked(pg, li, x) ? INK : PAPER.rule);
      }
    });
    if (flip !== null) {
      // a page lifting from right to left, over the spine
      const k = flip, w = Math.round((1 - Math.abs(1 - 2 * k)) * 6) + 1;
      const fx = k < 0.5 ? spine + 1 : spine - w;
      rect(g, fx, BOOK.y0 - 2, w, BOOK.y1 - BOOK.y0 + 1, PAPER.page);
      rect(g, fx, BOOK.y0 - 3, w, 1, OUTLINE);
      px(g, k < 0.5 ? fx + w : fx - 1, BOOK.y0 - 2, OUTLINE);
    }
  }
  function cup(g, x, y) {
    rect(g, x - 1, y - 1, 5, 5, OUTLINE);
    px(g, x + 3, y, OUTLINE); px(g, x + 4, y + 1, OUTLINE); px(g, x + 3, y + 2, OUTLINE);
    rect(g, x, y, 3, 3, CUP.body);
    px(g, x, y, CUP.rim); px(g, x + 1, y, CUP.coffee); px(g, x + 2, y, CUP.rim);
    rect(g, x, y + 2, 3, 1, CUP.shade);
  }
  function steam(g, t) {
    const bx = CUP_AT.x + 1, by = CUP_AT.y - 2;
    if (t === null) { [[0, 0, 0.6], [1, -1, 0.5], [0, -2, 0.4], [-1, -3, 0.3]].forEach(([dx, dy, a]) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(bx + dx, by + dy, 1, 1); }); return; }
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.4 + k / 5) % 1;
      g.fillStyle = `rgba(255,255,255,${(0.9 * (1 - ph * 0.8)).toFixed(2)})`;
      g.fillRect(bx + Math.round(Math.sin(ph * 5 + t * 1.3) * (1 + ph)), by - Math.floor(ph * 7), 1, 1);
    }
  }

  // Where the pen is at time s into the page: { li, x } plus whether it's lifted (between lines).
  function penAt(s) {
    const li = Math.min(LINES.length - 1, Math.floor(s / LINE_S));
    if (s >= LINES.length * LINE_S) return { li: LINES.length, x: L_START, lifted: true, done: true };
    const into = s - li * LINE_S, writing = LINE_LEN / CHARS_PER_S;
    if (into >= writing) return { li, x: L_END + 1, lifted: true };
    return { li, x: L_START + Math.floor(into * CHARS_PER_S), lifted: false, hop: Math.floor(into * CHARS_PER_S * 3) % 3 };
  }

  // ───────────── one frame ─────────────
  function draw(now) {
    const still = reduceMotion;
    const g = ctx;
    g.clearRect(0, 0, W, H);
    g.drawImage(base, 0, 0);
    // A rAF timestamp can be a little earlier than the clock() that set pageAt: never go below 0.
    let s = still ? LINE_S * 1.55 : Math.max(0, now - pageAt);
    let flip = null;
    if (!still && s >= PAGE_S - FLIP_S) flip = Math.min(1, (s - (PAGE_S - FLIP_S)) / FLIP_S);
    if (!still && s >= PAGE_S) { page++; pageAt = now; s = 0; flip = null; }
    const fs = now - flipAt;
    if (fs >= 0 && fs < FLIP_S) flip = still ? 0.5 : fs / FLIP_S;
    const pen = flip !== null ? { li: LINES.length, x: L_START, lifted: true } : penAt(s);
    const blink = !still && (now * 1000) % 4700 < 130;

    // far arm rests on the desk, behind her body
    const pal = Sp.palette();
    arm(g, { x: LX + 9, y: OY + 14 }, { x: BOOK.x0 + 2, y: DESK.y - 2 }, pal.d, pal.s);
    drawSculptor(g, blink);
    deskTop(g);
    notebook(g, page, pen, flip);
    cup(g, CUP_AT.x, CUP_AT.y);
    steam(g, still ? null : now);

    // the writing hand and pen
    const ly = LINES[Math.min(pen.li, LINES.length - 1)];
    const hx = Math.min(L_END + 1, pen.x) + 1, hy = ly - (pen.lifted ? 3 : 1) - (pen.hop === 1 ? 1 : 0);
    arm(g, SHOULDER, { x: hx - 1, y: hy }, pal.D, pal.S);
    // pen: nib at the line, barrel up and to the right
    px(g, hx - 1, hy + 1, INK);
    px(g, hx, hy, PEN); px(g, hx + 1, hy - 1, PEN); px(g, hx + 2, hy - 2, PEN);

    g.globalCompositeOperation = "source-atop";
    g.fillStyle = TINT;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  }

  // ───────────── loop: ~12 fps, only while on screen and the tab is visible ─────────────
  let onScreen = false, running = false, raf = 0, last = 0;
  function loop(ts) {
    raf = 0;
    if (!running) return;
    if (ts - last >= FRAME_MS) { last = ts; draw(ts / 1000); }
    raf = requestAnimationFrame(loop);
  }
  function update() {
    if (!ctx) return;
    const go = onScreen && !document.hidden && !reduceMotion;
    if (go && !running) { running = true; raf = requestAnimationFrame(loop); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); raf = 0; }
  }
  function init() {
    if (ctx) return true;
    ctx = canvas.getContext("2d");
    if (!ctx) return false;
    buildBase();
    pageAt = clock();
    draw(clock());
    return true;
  }

  // ───────────── Easter egg: turn the page ─────────────
  bookBtn.addEventListener("click", () => {
    if (!init()) return;
    const now = clock();
    page++; pageAt = now; flipAt = now;
    bubble.textContent = "Next one's in the works.";
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.textContent = ""; }, BUBBLE_MS);
    if (reduceMotion) {
      draw(now);
      clearTimeout(stillTimer);
      stillTimer = setTimeout(() => { flipAt = -1e9; draw(clock()); }, BUBBLE_MS);
    }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      if (onScreen) init();
      update();
    }).observe(wrap);
  } else {
    requestAnimationFrame(() => { onScreen = true; if (init()) update(); });
  }
  document.addEventListener("visibilitychange", update);
})();
