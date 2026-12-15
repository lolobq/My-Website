/* Corner scenes: a small Easter egg in the bottom-left corner of three inner pages, in the style of
   the coffee scene (js/coffee.js): same pixel style, palette, sprite and sunset tint as the home
   scene. It only reads window.Sprites; it never touches the home scene.
     Reflections  the sculptor at a garden desk, writing in a notebook (tap: she turns the page)
     Projects     the sculptor at a desk, typing; code fills the screen (tap: the build goes green)
     Speaking     the sculptor at a podium with a microphone, speaking (tap: applause)
   Wide screens: fixed in the corner, on a garden path, beside the page's content. Narrow screens:
   under the content (Reflections, Speaking), or not at all on Projects, which never scrolls. */
(function () {
  const Sp = window.Sprites;
  const PAGES = [
    { id: "reflections", scene: "write", box: (el) => el },
    { id: "projects", scene: "code", box: (el) => el.querySelector(".tiles > li.is-current") || el, noBelow: true },
    { id: "speaking", scene: "speak", box: (el) => el },
  ];
  const page = PAGES.find((p) => document.getElementById(p.id));
  if (!page || !Sp) return;
  const host = document.getElementById(page.id);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FRAME_MS = 1000 / 12; // pixel art: ~12 fps is plenty

  // ───────────── palette (as in js/coffee.js) ─────────────
  const G = {
    trunkDark: "#6b4f33", leaf: "#4f8f3a", leafDark: "#3a6f2d", leafLight: "#73b24f",
    pot: "#c4703f", potLight: "#dd8c57", potDark: "#97532d", citrus: "#f29a2e",
    gravel: "#ddd5c3", gravel2: "#d0c7b3", gravelLight: "#ebe5d8", gravelDark: "#b9af9a",
    travertine: "#e6dccb", travertineGap: "#c7bba6",
    frame: "#f3f1ea", frameShade: "#c9c0af", // white-painted garden iron
  };
  const STONE_LINE = "#3a332c", OUTLINE = Sp.OUTLINE;
  const TINT = "rgba(255,120,80,0.14)"; // the home scene's sunset tint
  const INK = "#2b2233", PEN = "#c4693f";
  const CUP = { body: "#f1ece2", rim: "#fffaf0", shade: "#d9d2c4", coffee: "#6b4a2b" };
  const PAPER = { page: "#fffaf0", shade: "#e9e1d0", rule: "#d6ccb8", coverDark: "#2c5596" };
  const CODE = ["#f29a8e", "#8fd3c7", "#f2d06b", "#e3f5ef", "#b8a6e8"];
  const SCREEN = "#2b2233", SCREEN_LIT = "#3a3150", OK = "#73b24f";
  const WOOD = { top: "#dd8c57", face: "#c4703f", side: "#97532d", dark: "#6b3b22" };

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
  function arm(g, sh, hand, upper, lower) {
    line(g, sh.x, sh.y, hand.x, hand.y, (x, y, t) => { const c = t < 0.4 ? upper : lower; px(g, x, y, c); px(g, x, y + 1, c); });
  }
  function sprite(g, rows, out, ox, oy, opts = {}) {
    const pal = Sp.palette();
    g.fillStyle = OUTLINE;
    for (const [x, y] of out) g.fillRect(ox + x, oy + y, 1, 1);
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        let c = rows[y][x];
        if (c === ".") continue;
        if (opts.blink && (c === "W" || c === "E")) c = "s";
        px(g, ox + x, oy + y, c === "R" && opts.mouth ? opts.mouth : pal[c]);
      }
  }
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
  // A soft oval of gravel under the scene that frays at the edges.
  function gravel(g, W, H) {
    const cx = W / 2, rx = W / 2;
    for (let y = H - 6; y < H; y++)
      for (let x = 0; x < W; x++) {
        const e = ((x - cx) / rx) ** 2 + ((y - (H - 2)) / 4.5) ** 2, n = hash(x, y, 11);
        if (e > 1 || (e > 0.72 && n < (e - 0.72) * 2.6)) continue;
        px(g, x, y, e > 0.8 ? (n < 0.5 ? G.gravelDark : G.gravel2)
          : n < 0.18 ? G.gravel2 : n > 0.9 ? G.gravelLight : n < 0.24 ? G.gravelDark : G.gravel);
      }
  }
  function cup(g, x, y) {
    rect(g, x - 1, y - 1, 5, 5, OUTLINE);
    px(g, x + 3, y, OUTLINE); px(g, x + 4, y + 1, OUTLINE); px(g, x + 3, y + 2, OUTLINE);
    rect(g, x, y, 3, 3, CUP.body);
    px(g, x, y, CUP.rim); px(g, x + 1, y, CUP.coffee); px(g, x + 2, y, CUP.rim);
    rect(g, x, y + 2, 3, 1, CUP.shade);
  }
  function steam(g, x, y, t) {
    const bx = x + 1, by = y - 2;
    if (t === null) { [[0, 0, 0.6], [1, -1, 0.5], [0, -2, 0.4], [-1, -3, 0.3]].forEach(([dx, dy, a]) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(bx + dx, by + dy, 1, 1); }); return; }
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.4 + k / 5) % 1;
      g.fillStyle = `rgba(255,255,255,${(0.9 * (1 - ph * 0.8)).toFixed(2)})`;
      g.fillRect(bx + Math.round(Math.sin(ph * 5 + t * 1.3) * (1 + ph)), by - Math.floor(ph * 7), 1, 1);
    }
  }

  // ───────────── the seated sculptor (the coffee scene's sprite), facing right ─────────────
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
  const SEAT_OUT = outlineCells(SEAT);
  const STAND = Sp.BODY; // 14 x 32, standing
  const STAND_OUT = outlineCells(STAND);

  // Her iron bistro chair (as in the coffee scene) and a travertine desk on two iron legs.
  function chair(g, LX, OY, FLOOR) {
    const cx = LX - 3;
    rect(g, cx, OY + 9, 6, 3, OUTLINE); rect(g, cx + 1, OY + 11, 4, FLOOR - OY - 9, OUTLINE);
    rect(g, cx + 1, OY + 22, 15, 3, OUTLINE); rect(g, cx + 12, OY + 24, 3, FLOOR - OY - 23, OUTLINE);
    rect(g, cx + 1, OY + 10, 4, 1, G.frame);
    rect(g, cx + 2, OY + 11, 2, FLOOR - OY - 11, G.frame); rect(g, cx + 3, OY + 12, 1, FLOOR - OY - 12, G.frameShade);
    rect(g, cx + 2, OY + 23, 13, 1, G.frame);
    rect(g, cx + 13, OY + 24, 1, FLOOR - OY - 25, G.frameShade);
  }
  function deskLegs(g, D, FLOOR) {
    for (const lx of [D.x0 + 3, D.x1 - 5]) {
      rect(g, lx - 1, D.y + 2, 4, FLOOR - D.y - 1, OUTLINE);
      rect(g, lx, D.y + 2, 2, FLOOR - D.y - 2, G.frame);
      rect(g, lx + 1, D.y + 2, 1, FLOOR - D.y - 2, G.frameShade);
    }
    rect(g, D.x0 + 2, D.y + 6, D.x1 - D.x0 - 4, 1, OUTLINE); // stretcher
  }
  function deskTop(g, D) {
    rect(g, D.x0 - 1, D.y - 1, D.x1 - D.x0 + 2, 4, STONE_LINE);
    rect(g, D.x0, D.y, D.x1 - D.x0, 1, G.travertine);
    rect(g, D.x0, D.y + 1, D.x1 - D.x0, 1, G.travertineGap);
  }

  // ───────────── scenes ─────────────
  // Each: W, H, FLOOR (her shoe row), OY (top of her head), label, egg { label, x, y, w, h },
  // bubbleAt { x } (the bubble sits above her head), base(g), draw(g, now, still, st), tap(st, now).
  const SCENES = {};

  // Reflections: writing in a notebook; the ink fills the lines and a full page turns.
  SCENES.write = (() => {
    const W = 52, H = 40, FLOOR = 37, OY = FLOOR - (SEAT.length - 1), LX = 5;
    const DESK = { x0: 17, x1: 44, y: OY + 18 };
    const BOOK = { x0: 20, x1: 33, y0: DESK.y - 5, y1: DESK.y - 1 };
    const LINES = [BOOK.y0 + 1, BOOK.y0 + 2, BOOK.y0 + 3];
    const L_START = BOOK.x0 + 8, L_END = BOOK.x1 - 1;
    const SHOULDER = { x: LX + 7, y: OY + 15 };
    const CUP_AT = { x: 38, y: DESK.y - 4 };
    const CHARS_PER_S = 3.2, LINE_PAUSE_S = 0.6, PAGE_PAUSE_S = 1.6, FLIP_S = 0.5;
    const LINE_LEN = L_END - L_START + 1;
    const LINE_S = LINE_LEN / CHARS_PER_S + LINE_PAUSE_S;
    const PAGE_S = LINES.length * LINE_S + PAGE_PAUSE_S + FLIP_S;
    const inked = (pg, li, x) => !(hash(Math.floor((x - L_START) / 3), li, pg + 7) < 0.22) && hash(x, li, pg) > 0.18;
    function penAt(s) {
      if (s >= LINES.length * LINE_S) return { li: LINES.length, x: L_START, lifted: true };
      const li = Math.min(LINES.length - 1, Math.floor(s / LINE_S));
      const into = s - li * LINE_S, writing = LINE_LEN / CHARS_PER_S;
      if (into >= writing) return { li, x: L_END + 1, lifted: true };
      return { li, x: L_START + Math.floor(into * CHARS_PER_S), lifted: false, hop: Math.floor(into * CHARS_PER_S * 3) % 3 };
    }
    function notebook(g, pg, upTo, flip) {
      rect(g, BOOK.x0 - 1, BOOK.y0 - 1, BOOK.x1 - BOOK.x0 + 3, BOOK.y1 - BOOK.y0 + 3, OUTLINE);
      rect(g, BOOK.x0, BOOK.y1 + 1, BOOK.x1 - BOOK.x0 + 1, 1, PAPER.coverDark);
      rect(g, BOOK.x0, BOOK.y0, BOOK.x1 - BOOK.x0 + 1, BOOK.y1 - BOOK.y0 + 1, PAPER.page);
      rect(g, BOOK.x0, BOOK.y1, BOOK.x1 - BOOK.x0 + 1, 1, PAPER.shade);
      const spine = BOOK.x0 + 6;
      rect(g, spine, BOOK.y0, 1, BOOK.y1 - BOOK.y0 + 1, PAPER.rule);
      LINES.forEach((ly, li) => { for (let x = BOOK.x0 + 1; x < spine; x++) if (inked(pg + 101, li, x)) px(g, x, ly, INK); });
      LINES.forEach((ly, li) => {
        for (let x = L_START; x <= L_END; x++) {
          const done = li < upTo.li || (li === upTo.li && x < upTo.x);
          px(g, x, ly, done && inked(pg, li, x) ? INK : PAPER.rule);
        }
      });
      if (flip !== null) { // a page lifting from right to left, over the spine
        const w = Math.round((1 - Math.abs(1 - 2 * flip)) * 6) + 1;
        const fx = flip < 0.5 ? spine + 1 : spine - w;
        rect(g, fx, BOOK.y0 - 2, w, BOOK.y1 - BOOK.y0 + 1, PAPER.page);
        rect(g, fx, BOOK.y0 - 3, w, 1, OUTLINE);
        px(g, flip < 0.5 ? fx + w : fx - 1, BOOK.y0 - 2, OUTLINE);
      }
    }
    return {
      W, H, FLOOR, OY,
      label: "Pixel art: Lauren the sculptor sitting at a garden desk, writing in a notebook.",
      egg: { label: "Turn the page", x: BOOK.x0 - 2, y: BOOK.y0 - 8, w: BOOK.x1 - BOOK.x0 + 5, h: DESK.y + 3 - (BOOK.y0 - 8) },
      bubbleAt: { x: LX + 12 }, bubble: "Next one's in the works.",
      base(g) { gravel(g, W, H); citrusPot(g, 48, 37); chair(g, LX, OY, FLOOR); deskLegs(g, DESK, FLOOR); },
      draw(g, now, still, st) {
        let s = still ? LINE_S * 1.55 : Math.max(0, now - st.t0);
        let flip = null;
        if (!still && s >= PAGE_S - FLIP_S) flip = Math.min(1, (s - (PAGE_S - FLIP_S)) / FLIP_S);
        if (!still && s >= PAGE_S) { st.n++; st.t0 = now; s = 0; flip = null; }
        const fs = now - st.tapAt;
        if (fs >= 0 && fs < FLIP_S) flip = still ? 0.5 : fs / FLIP_S;
        const pen = flip !== null ? { li: LINES.length, x: L_START, lifted: true } : penAt(s);
        const pal = Sp.palette();
        arm(g, { x: LX + 9, y: OY + 14 }, { x: BOOK.x0 + 2, y: DESK.y - 2 }, pal.d, pal.s); // far arm on the desk
        sprite(g, SEAT, SEAT_OUT, LX, OY, { blink: !still && (now * 1000) % 4700 < 130 });
        deskTop(g, DESK);
        notebook(g, st.n, pen, flip);
        cup(g, CUP_AT.x, CUP_AT.y);
        steam(g, CUP_AT.x, CUP_AT.y, still ? null : now);
        const ly = LINES[Math.min(pen.li, LINES.length - 1)];
        const hx = Math.min(L_END + 1, pen.x) + 1, hy = ly - (pen.lifted ? 3 : 1) - (pen.hop === 1 ? 1 : 0);
        arm(g, SHOULDER, { x: hx - 1, y: hy }, pal.D, pal.S);
        px(g, hx - 1, hy + 1, INK);
        px(g, hx, hy, PEN); px(g, hx + 1, hy - 1, PEN); px(g, hx + 2, hy - 2, PEN);
      },
      tap(st, now) { st.n++; st.t0 = now; },
      tapMs: 2600,
    };
  })();

  // Projects: typing at a desk; lines of code fill the screen and scroll. Tap: the build goes green.
  SCENES.code = (() => {
    const W = 60, H = 40, FLOOR = 37, OY = FLOOR - (SEAT.length - 1), LX = 5;
    const DESK = { x0: 17, x1: 53, y: OY + 18 };
    const KEYS = { x0: 20, x1: 30, y: DESK.y - 1 };
    const SCR = { x0: 31, x1: 46, y0: OY + 3, y1: OY + 12 }; // the screen, bezel outside it
    const ROWS = [SCR.y0 + 2, SCR.y0 + 4, SCR.y0 + 6, SCR.y0 + 8];
    const COL0 = SCR.x0 + 2, COLS = SCR.x1 - SCR.x0 - 3;
    const CUP_AT = { x: 50, y: DESK.y - 4 };
    const CPS = 9; // pixels of code per second
    // Line k of the program: an indent, then a few coloured tokens.
    function codeLine(k) {
      const cells = [];
      const indent = [0, 2, 2, 4, 2, 0][Math.floor(hash(k, 1, 5) * 6)];
      let x = indent;
      for (let t = 0; x < COLS - 1 && t < 4; t++) {
        const len = 1 + Math.floor(hash(k, t, 9) * 4);
        const c = CODE[Math.floor(hash(k, t, 13) * CODE.length)];
        for (let i = 0; i < len && x < COLS; i++) cells.push([x++, c]);
        x++;
        if (hash(k, t, 17) < 0.12) break;
      }
      return cells;
    }
    const LINES = Array.from({ length: 64 }, (_, k) => codeLine(k));
    const lineLen = (k) => LINES[k % LINES.length].length;
    // Where the typing is at time s: line k, cells typed in it.
    function typedAt(s) {
      let k = 0, left = s * CPS;
      for (;;) {
        const n = lineLen(k) + 2; // a short pause at each line end
        if (left < n) return { k, n: Math.min(lineLen(k), Math.floor(left)) };
        left -= n; k++;
        if (k > 100000) return { k: 0, n: 0 };
      }
    }
    function screen(g, at, okFor, blinkOn) {
      rect(g, SCR.x0 - 2, SCR.y0 - 2, SCR.x1 - SCR.x0 + 5, SCR.y1 - SCR.y0 + 5, OUTLINE); // bezel
      rect(g, SCR.x0 - 1, SCR.y0 - 1, SCR.x1 - SCR.x0 + 3, 1, "#4a4060");
      rect(g, SCR.x0, SCR.y0, SCR.x1 - SCR.x0 + 1, SCR.y1 - SCR.y0 + 1, SCREEN);
      rect(g, SCR.x0, SCR.y0, SCR.x1 - SCR.x0 + 1, 1, SCREEN_LIT);
      if (okFor !== null) { // the build passed: a green check
        const CHECK = [[7, 0], [6, 1], [5, 2], [0, 2], [4, 3], [1, 3], [3, 4], [2, 4]];
        const cx = SCR.x0 + 2, cy = SCR.y0 + 2;
        for (const [dx, dy] of CHECK) { px(g, cx + dx, cy + dy, OK); px(g, cx + dx, cy + dy + 1, OK); }
        return;
      }
      // the last few lines, the current one typing in
      const first = Math.max(0, at.k - (ROWS.length - 1));
      for (let r = 0; r < ROWS.length; r++) {
        const k = first + r;
        if (k > at.k) break;
        const cells = LINES[k % LINES.length];
        const n = k < at.k ? cells.length : at.n;
        for (let i = 0; i < n; i++) px(g, COL0 + cells[i][0], ROWS[r], cells[i][1]);
        if (k === at.k && blinkOn) {
          const x = n ? cells[n - 1][0] + 1 : 0;
          rect(g, COL0 + x, ROWS[r] - 1, 1, 2, "#e3f5ef");
        }
      }
    }
    return {
      W, H, FLOOR, OY,
      label: "Pixel art: Lauren the sculptor sitting at a desk, typing code on a keyboard.",
      egg: { label: "Run the build", x: SCR.x0 - 3, y: SCR.y0 - 3, w: SCR.x1 - SCR.x0 + 7, h: DESK.y - SCR.y0 + 4 },
      bubbleAt: { x: LX + 12 }, bubble: "Shipped.",
      base(g) {
        gravel(g, W, H); citrusPot(g, 57, 37); chair(g, LX, OY, FLOOR); deskLegs(g, DESK, FLOOR);
      },
      draw(g, now, still, st) {
        const s = still ? 7.3 : Math.max(0, now - st.t0);
        const at = typedAt(s);
        const okFor = now - st.tapAt >= 0 && now - st.tapAt < 2.6 ? now - st.tapAt : null;
        const pal = Sp.palette();
        // monitor on its stand, behind the keyboard
        const mx = Math.round((SCR.x0 + SCR.x1) / 2);
        rect(g, mx - 1, SCR.y1 + 3, 3, DESK.y - SCR.y1 - 3, OUTLINE); rect(g, mx, SCR.y1 + 3, 1, DESK.y - SCR.y1 - 3, "#4a4060");
        rect(g, mx - 4, DESK.y - 2, 9, 2, OUTLINE); rect(g, mx - 3, DESK.y - 2, 7, 1, "#4a4060");
        screen(g, at, okFor, still || Math.floor(now * 2.5) % 2 === 0);
        sprite(g, SEAT, SEAT_OUT, LX, OY, { blink: !still && (now * 1000) % 4700 < 130 });
        deskTop(g, DESK);
        // keyboard: a low slab of keys on the desk
        rect(g, KEYS.x0 - 1, KEYS.y - 1, KEYS.x1 - KEYS.x0 + 2, 2, OUTLINE);
        for (let x = KEYS.x0; x < KEYS.x1; x++) px(g, x, KEYS.y - 1, x % 2 ? "#e3f5ef" : "#bfe3da");
        cup(g, CUP_AT.x, CUP_AT.y);
        steam(g, CUP_AT.x, CUP_AT.y, still ? null : now);
        // two hands on the keys, taking turns (still while the build runs)
        const typing = !still && okFor === null && at.n < lineLen(at.k);
        const beat = typing ? Math.floor(now * 8) % 2 : -1;
        arm(g, { x: LX + 9, y: OY + 14 }, { x: KEYS.x0 + 2, y: KEYS.y - 3 - (beat === 0 ? 1 : 0) }, pal.d, pal.s);
        arm(g, { x: LX + 7, y: OY + 15 }, { x: KEYS.x0 + 6, y: KEYS.y - 3 - (beat === 1 ? 1 : 0) }, pal.D, pal.S);
      },
      tap(st, now) { st.tapAt = now; },
      tapMs: 2600,
    };
  })();

  // Speaking: standing at a podium, a microphone on a gooseneck, talking with her hands.
  SCENES.speak = (() => {
    const W = 44, H = 40, FLOOR = 37, OY = FLOOR - (STAND.length - 1), LX = 7;
    const POD = { x0: 17, x1: 31, y0: OY + 16 }; // lectern: slanted top at y0, base on the floor
    const MOUTH = { x: LX + 10, y: OY + 9 };
    const MIC = { x: MOUTH.x + 3, y: MOUTH.y };
    function podium(g) {
      const { x0, x1, y0 } = POD;
      // body, narrower at the foot
      for (let y = y0 + 2; y <= FLOOR; y++) {
        const inset = y > FLOOR - 2 ? 0 : 1;
        rect(g, x0 + inset - 1, y, x1 - x0 - inset * 2 + 2, 1, OUTLINE);
        rect(g, x0 + inset, y, x1 - x0 - inset * 2, 1, WOOD.face);
        rect(g, x1 - inset - 3, y, 3, 1, WOOD.side);
      }
      rect(g, x0 + 3, y0 + 5, x1 - x0 - 8, 1, WOOD.dark); // a carved panel
      rect(g, x0 + 3, FLOOR - 4, x1 - x0 - 8, 1, WOOD.dark);
      rect(g, x0 + 3, y0 + 5, 1, FLOOR - 4 - y0 - 5, WOOD.dark);
      rect(g, x1 - 6, y0 + 5, 1, FLOOR - 4 - y0 - 5, WOOD.dark);
      // the slanted top, high edge toward the audience
      rect(g, x0 - 2, y0 - 1, x1 - x0 + 4, 4, OUTLINE);
      rect(g, x0 - 1, y0, x1 - x0 + 2, 1, WOOD.top);
      rect(g, x0 - 1, y0 + 1, x1 - x0 + 2, 1, WOOD.side);
      rect(g, x1 - 2, y0 - 2, 4, 2, OUTLINE); rect(g, x1 - 1, y0 - 1, 2, 1, WOOD.top);
      // her notes on top
      rect(g, x0 + 1, y0 - 1, 6, 1, PAPER.page);
    }
    function mic(g) {
      // gooseneck from the podium's top to just in front of her mouth
      line(g, POD.x0 + 9, POD.y0 - 1, MIC.x + 1, MIC.y + 3, (x, y) => { px(g, x, y, OUTLINE); px(g, x + 1, y, "#d9d2c4"); });
      rect(g, MIC.x - 1, MIC.y - 2, 4, 5, OUTLINE);
      rect(g, MIC.x, MIC.y - 1, 2, 3, "#6b6458"); px(g, MIC.x, MIC.y - 1, "#bbb3a3");
    }
    function waves(g, now, loud) {
      if (now === null) { [[MIC.x + 5, 0.8], [MIC.x + 9, 0.5]].forEach(([x, a]) => arc(g, x, a)); return; }
      for (let k = 0; k < 3; k++) {
        const ph = (now * (loud ? 1.2 : 0.7) + k / 3) % 1;
        arc(g, MIC.x + 4 + Math.floor(ph * 10), 0.95 * (1 - ph));
      }
    }
    function arc(g, x, a) { // a sound wave: ")" drawn in paper with an ink edge, fading as it travels
      if (a < 0.12) return;
      const c = `rgba(255,250,240,${Math.min(1, a + 0.15).toFixed(2)})`, e = `rgba(43,34,51,${(a * 0.7).toFixed(2)})`;
      const cells = [[0, -3], [1, -2], [1, -1], [1, 0], [1, 1], [1, 2], [0, 3]];
      g.fillStyle = e; for (const [dx, dy] of cells) g.fillRect(x + dx + 1, MIC.y + dy, 1, 1);
      g.fillStyle = c; for (const [dx, dy] of cells) g.fillRect(x + dx, MIC.y + dy, 1, 1);
    }
    function claps(g, p) {
      for (let i = 0; i < 9; i++) {
        const x = 2 + Math.floor(hash(i, 3, 41) * (W - 4)), y0 = 4 + Math.floor(hash(i, 5, 43) * 10);
        const y = y0 - Math.floor(p * 6 * (0.6 + hash(i, 7, 47)));
        g.fillStyle = `rgba(255,255,255,${(0.9 * (1 - p)).toFixed(2)})`;
        g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y + 1, 1, 1); g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return {
      W, H, FLOOR, OY,
      label: "Pixel art: Lauren the sculptor standing at a wooden podium, speaking into a microphone.",
      egg: { label: "Applaud", x: POD.x0 - 2, y: POD.y0 - 3, w: POD.x1 - POD.x0 + 5, h: FLOOR - POD.y0 + 4 },
      bubbleAt: { x: LX + 12 }, bubble: "Thank you!",
      base(g) { gravel(g, W, H); },
      draw(g, now, still, st) {
        const pal = Sp.palette();
        const clap = now - st.tapAt >= 0 && now - st.tapAt < 2.6 ? (now - st.tapAt) / 2.6 : null;
        // she talks in phrases: a few seconds on, a beat off; mouth opens on syllables
        const talking = !still && clap === null && (now % 4.2) < 3.2;
        const open = talking && Math.floor(now * 7) % 3 !== 0;
        // far arm rests on the podium, behind her
        arm(g, { x: LX + 8, y: OY + 14 }, { x: POD.x0 + 1, y: POD.y0 - 2 }, pal.d, pal.s);
        sprite(g, STAND, STAND_OUT, LX, OY, { blink: !still && (now * 1000) % 4100 < 130, mouth: open ? "#6b2d2d" : null });
        mic(g);
        podium(g);
        // near arm: rests on the podium, then rises for a gesture now and then
        const gp = still ? 0 : (now % 6.5) / 6.5;
        const lift = gp > 0.55 && gp < 0.85 ? Math.sin(((gp - 0.55) / 0.3) * Math.PI) : 0;
        const hand = { x: POD.x0 + 4 + Math.round(lift * 2), y: POD.y0 - 2 - Math.round(lift * 7) };
        arm(g, { x: LX + 6, y: OY + 14 }, hand, pal.D, pal.S);
        if (lift > 0.2) rect(g, hand.x, hand.y - 1, 2, 2, pal.S); // open palm
        if (clap !== null) claps(g, still ? 0.3 : clap);
        else if (talking || still) waves(g, still ? null : now, open);
      },
      tap(st, now) { st.tapAt = now; },
      tapMs: 2600,
    };
  })();

  const S = SCENES[page.scene];
  const { W, H, FLOOR, OY } = S;
  const TOP = OY - 1, VIS_H = H - TOP; // nothing is drawn above her head's outline

  // ───────────── DOM ─────────────
  const pct = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
  const wrap = document.createElement("div");
  wrap.className = "corner-scene";
  wrap.style.setProperty("--w", String(W));
  wrap.style.setProperty("--vh", String(VIS_H));
  wrap.style.setProperty("--h", String(H));
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", S.label);
  const egg = document.createElement("button");
  egg.type = "button";
  egg.className = "corner-egg";
  egg.setAttribute("aria-label", S.egg.label);
  Object.assign(egg.style, { left: pct(S.egg.x, W), top: pct(S.egg.y - TOP, VIS_H), width: pct(S.egg.w, W), height: pct(S.egg.h, VIS_H) });
  const bubble = document.createElement("p");
  bubble.className = "corner-bubble";
  bubble.setAttribute("aria-live", "polite");
  Object.assign(bubble.style, { left: pct(S.bubbleAt.x, W), bottom: pct(VIS_H + 1, VIS_H) }); // just above her head
  wrap.append(canvas, egg, bubble);
  const stage = document.createElement("aside");
  stage.className = "corner-stage";
  stage.dataset.scene = page.scene;
  stage.setAttribute("aria-label", "Easter egg");
  stage.style.setProperty("--w", String(W));
  stage.append(wrap);
  host.after(stage);

  // ───────────── size and place ─────────────
  // The garden backdrop (css/pages.css) is garden-desktop.webp, 288 x 180 px, drawn "cover" from the
  // top centre and fixed. Its gravel paths cross the left side at these image rows (where her feet
  // belong); she stands or sits on the lowest path that's on screen, never on a pool.
  const MIN_S = 3, MAX_S = 6, PAD = 12;
  const BG = { w: 288, h: 180, paths: [161, 127, 103] };
  const BELOW_FEET = H - 1 - FLOOR; // canvas rows under her shoes
  let scale = -1, mode = "", floorY = -1;
  function fit() {
    const box = page.box(host).getBoundingClientRect();
    const side = box.left - PAD * 2;
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 56;
    const k = Math.max(innerWidth / BG.w, innerHeight / BG.h);
    const onPath = BG.paths.map((r) => Math.round(r * k)).find((y) => y <= innerHeight - PAD);
    const fy = onPath === undefined ? innerHeight - PAD : onPath; // screen y of her feet
    const byW = Math.floor(side / W);
    const byH = Math.min(Math.floor((innerHeight - head - PAD * 2) / VIS_H / 2), // at most half the height
      Math.floor((fy - head - PAD) / (VIS_H - BELOW_FEET)));                    // her head stays under the header
    let s = Math.min(MAX_S, byW, byH), m = "corner";
    if (s < MIN_S) {
      m = page.noBelow ? "none" : "below";
      s = Math.min(4, Math.max(MIN_S, Math.floor((host.clientWidth || 0) / W / 2)));
    }
    if (s === scale && m === mode && fy === floorY) return;
    scale = s; mode = m; floorY = fy;
    stage.dataset.mode = m;
    stage.hidden = m === "none";
    stage.style.setProperty("--s", String(s));
    stage.style.bottom = m === "corner" ? `${innerHeight - fy - BELOW_FEET * s}px` : "";
  }
  fit();
  addEventListener("resize", fit);

  // ───────────── state, frame and loop (~12 fps, only while on screen and the tab is visible) ─────────────
  const clock = () => performance.now() / 1000;
  const st = { t0: 0, n: 0, tapAt: -1e9 };
  let ctx = null, base = null, bubbleTimer = 0, stillTimer = 0;
  function draw(now) {
    const g = ctx;
    g.clearRect(0, 0, W, H);
    g.drawImage(base, 0, 0);
    S.draw(g, now, reduceMotion, st);
    g.globalCompositeOperation = "source-atop"; // the home scene's sunset tint, over drawn pixels only
    g.fillStyle = TINT;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  }
  let onScreen = false, running = false, raf = 0, last = 0;
  function loop(ts) {
    raf = 0;
    if (!running) return;
    if (ts - last >= FRAME_MS) { last = ts; draw(ts / 1000); }
    raf = requestAnimationFrame(loop);
  }
  function update() {
    if (!ctx) return;
    const go = onScreen && !document.hidden && !reduceMotion && !stage.hidden;
    if (go && !running) { running = true; raf = requestAnimationFrame(loop); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); raf = 0; }
  }
  function init() {
    if (ctx) return true;
    ctx = canvas.getContext("2d");
    if (!ctx) return false;
    base = document.createElement("canvas");
    base.width = W; base.height = H;
    S.base(base.getContext("2d"));
    st.t0 = clock();
    draw(clock());
    return true;
  }

  // ───────────── the Easter egg ─────────────
  egg.addEventListener("click", () => {
    if (!init()) return;
    const now = clock();
    st.tapAt = now;
    S.tap(st, now);
    bubble.textContent = S.bubble;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.textContent = ""; }, S.tapMs);
    if (reduceMotion) {
      draw(now);
      clearTimeout(stillTimer);
      stillTimer = setTimeout(() => { st.tapAt = -1e9; draw(clock()); }, S.tapMs);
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
