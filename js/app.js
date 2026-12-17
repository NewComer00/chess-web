/* Runtime/UI port grounded in chess.exe pseudocode.
   Main loop: 0x4a939c; hover: 0x4a9839; board loop: 0x4abb93;
   board draw: 0x4ac5c7; verify overlay: 0x4abf9a; undress: 0x4ab554. */
(function () {
  "use strict";

  const L = window.ChessLogic;
  const I = window.ChessI18n;
  const FPS_MS = 20; // Max2D graphics mode 0x32 = 50 Hz
  const STAGES = Array.from({ length: 10 }, (_, i) => `assets/s${i}.png`);
  const EYES = ["e1.png", "e2.png", "e3.png"].map((f) => `assets/${f}`);
  const PIECES = L.PIECE_FILES.map((f) => `assets/${f}`);
  const NUMBERS = L.NUMBER_FILES.map((f) => `assets/${f}`);
  const COVER_ART = "assets/chess-cover.png"; // textless 301x190 crop of supplied cover; all text is DOM
  const GALLERY_PASSWORD = "UWB4TPGTFO"; // final-game CGPack password (string object 59d600)
  const GALLERY_POSTER = "assets/chess_CG.jpg"; // supplied CGPack teaser ("look for password in the game")
  const GALLERY_ITEMS = STAGES.map((src, i) => ({ src, thumb: src, label: `CG ${i + 1}` }));

  // HOVER_RULES inserted from spec/hover-rules.json (address-keyed, source order).
  const HOVER_RULES = [
    {s:null,x:300,y:10,w:200,h:50,k:"59b388"},
    {s:null,x:300,y:70,w:200,h:50,k:"59b414"},
    {s:null,x:86,y:191,w:31,h:17,k:"59b4c0"},
    {s:null,x:145,y:110,w:18,h:15,k:"59b538"},
    {s:null,x:126,y:157,w:15,h:10,k:"59b5b4"},
    {s:null,x:138,y:164,w:13,h:11,k:"59b5fc"},
    {s:null,x:85,y:233,w:32,h:14,k:"59b668"},
    {s:null,x:186,y:96,w:19,h:26,k:"59b6d4"},
    {s:null,x:42,y:318,w:86,h:50,k:"59b740"},
    {s:null,x:43,y:100,w:125,h:104,k:"59b7a4"},
    {s:0,x:285,y:230,w:227,h:253,k:"59b830"},
    {s:0,x:252,y:171,w:22,h:22,k:"59b874"},
    {s:1,x:221,y:163,w:71,h:114,k:"59b8fc"},
    {s:1,x:353,y:254,w:292,h:301,k:"59b954"},
    {s:2,x:221,y:163,w:71,h:114,k:"59b9a4"},
    {s:2,x:419,y:331,w:19,h:20,k:"59ba1c"},
    {s:2,x:448,y:313,w:65,h:160,k:"59ba7c"},
    {s:2,x:320,y:201,w:194,h:276,k:"59bb04"},
    {s:3,x:221,y:163,w:71,h:114,k:"59bb9c"},
    {s:3,x:419,y:331,w:19,h:20,k:"59bbf4"},
    {s:3,x:365,y:243,w:147,h:219,k:"59bc4c"},
    {s:3,x:339,y:269,w:14,h:12,k:"59bcc4"},
    {s:3,x:195,y:313,w:62,h:56,k:"59bd0c"},
    {s:4,x:221,y:163,w:71,h:114,k:"59bd7c"},
    {s:4,x:419,y:331,w:19,h:20,k:"59bdb8"},
    {s:4,x:339,y:269,w:14,h:12,k:"59bdf4"},
    {s:4,x:394,y:231,w:47,h:120,k:"59be30"},
    {s:4,x:330,y:316,w:97,h:46,k:"59be30"},
    {s:4,x:454,y:273,w:58,h:205,k:"59be78"},
    {s:4,x:195,y:313,w:62,h:56,k:"59bec8"},
    {s:5,x:221,y:163,w:71,h:114,k:"59bf10"},
    {s:5,x:419,y:331,w:19,h:20,k:"59bf5c"},
    {s:5,x:339,y:269,w:14,h:12,k:"59bfb0"},
    {s:5,x:394,y:231,w:47,h:120,k:"59bff0"},
    {s:5,x:330,y:316,w:97,h:46,k:"59bff0"},
    {s:5,x:195,y:313,w:62,h:56,k:"59c064"},
    {s:6,x:233,y:247,w:15,h:14,k:"59c0c0"},
    {s:6,x:339,y:269,w:14,h:12,k:"59c10c"},
    {s:6,x:221,y:163,w:71,h:114,k:"59c158"},
    {s:6,x:419,y:331,w:19,h:20,k:"59c1b0"},
    {s:6,x:394,y:231,w:47,h:120,k:"59c200"},
    {s:6,x:330,y:316,w:97,h:46,k:"59c200"},
    {s:6,x:195,y:313,w:62,h:56,k:"59c248"},
    {s:7,x:233,y:247,w:15,h:14,k:"59c2b0"},
    {s:7,x:339,y:269,w:14,h:12,k:"59c300"},
    {s:7,x:221,y:163,w:71,h:114,k:"59c348"},
    {s:7,x:409,y:309,w:46,h:56,k:"59c3a4"},
    {s:7,x:195,y:313,w:62,h:56,k:"59c414"},
    {s:8,x:266,y:163,w:36,h:38,k:"59c4a8"},
    {s:8,x:339,y:269,w:14,h:12,k:"59c4fc"},
    {s:8,x:211,y:235,w:52,h:38,k:"59c54c"},
    {s:8,x:409,y:309,w:46,h:56,k:"59c5ac"},
    {s:8,x:195,y:313,w:62,h:56,k:"59c618"},
    {s:9,x:266,y:163,w:36,h:38,k:"59c6d8"},
    {s:9,x:339,y:269,w:14,h:12,k:"59c73c"},
    {s:9,x:211,y:235,w:52,h:38,k:"59c780"},
    {s:9,x:414,y:327,w:26,h:21,k:"59c7e0"},
    {s:9,x:195,y:313,w:62,h:56,k:"59c870"}
  ];

  const el = {
    screen: document.getElementById("screen"),
    title: document.getElementById("title"),
    coverArt: document.getElementById("cover-art"),
    coverText: document.getElementById("cover-text"),
    coverBrand: document.getElementById("cover-brand"),
    coverGame: document.getElementById("cover-game"),
    coverEsc: document.getElementById("cover-esc"),
    coverEnter: document.getElementById("cover-enter"),
    coverSpace: document.getElementById("cover-space"),
    coverRules: document.getElementById("cover-rules"),
    copyright: document.getElementById("copyright"),
    titleLocale: document.getElementById("title-locale"),
    coverGalleryBtn: document.getElementById("cover-gallery-btn"),
    galleryLayer: document.getElementById("gallery-layer"),
    galleryPasswordView: document.getElementById("gallery-password-view"),
    galleryPoster: document.getElementById("gallery-poster"),
    galleryPasswordForm: document.getElementById("gallery-password-form"),
    galleryPasswordInput: document.getElementById("gallery-password-input"),
    galleryPasswordSubmit: document.getElementById("gallery-password-submit"),
    galleryPasswordBack: document.getElementById("gallery-password-back"),
    galleryGridView: document.getElementById("gallery-grid-view"),
    galleryGridTitle: document.getElementById("gallery-grid-title"),
    galleryGridBack: document.getElementById("gallery-grid-back"),
    galleryGrid: document.getElementById("gallery-grid"),
    galleryViewer: document.getElementById("gallery-viewer"),
    galleryViewerTitle: document.getElementById("gallery-viewer-title"),
    galleryViewerBack: document.getElementById("gallery-viewer-back"),
    galleryStage: document.getElementById("gallery-stage"),
    galleryCgWrap: document.getElementById("gallery-cg-wrap"),
    galleryCg: document.getElementById("gallery-cg"),
    galleryCgEyes: document.getElementById("gallery-cg-eyes"),
    galleryViewerPrev: document.getElementById("gallery-viewer-prev"),
    galleryViewerCount: document.getElementById("gallery-viewer-count"),
    galleryViewerNext: document.getElementById("gallery-viewer-next"),
    bootLog: document.getElementById("boot-log"),
    scene: document.getElementById("scene"),
    transition: document.getElementById("transition"),
    eyes: document.getElementById("eyes"),
    board: document.getElementById("board"),
    boardScore: document.getElementById("board-score"),
    boardCells: document.getElementById("board-cells"),
    reveal: document.getElementById("reveal"),
    check: document.getElementById("check"),
    checkImg: document.getElementById("check-img"),
    checkLabel: document.getElementById("check-label"),
    verifyShadow: document.getElementById("verify-shadow"),
    verifyMain: document.getElementById("verify-main"),
    verifyMainImg: document.getElementById("verify-main-img"),
    verifyLabel: document.getElementById("verify-label"),
    mainUI: document.getElementById("main-ui"),
    mainScore: document.getElementById("main-score"),
    btnPlay: document.getElementById("btn-play"),
    btnUndress: document.getElementById("btn-undress"),
    playLabel: document.getElementById("btn-play-label"),
    undressLabel: document.getElementById("btn-undress-label"),
    tgame: document.getElementById("tgame"),
    message: document.getElementById("message"),
    exited: document.getElementById("exited"),
    exitedText: document.getElementById("exited-text"),
    locale: document.getElementById("locale"),
    localeShell: document.getElementById("locale-shell"),
    shortcutKeys: document.getElementById("shortcut-keys"),
    shortcutLook: document.getElementById("shortcut-look"),
    shortcutExit: document.getElementById("shortcut-exit"),
  };

  const query = new URLSearchParams(window.location.search);
  const seedParam = query.get("seed");
  const autostart = query.get("autostart") === "1";
  // Coarse pointer by default; ?touch=1 / ?touch=0 forces it on/off. Touch devices have no
  // in-game language box: they show two corner shortcut buttons (exit X / full-view eye)
  // and only the cover exposes the language selector.
  const touch = query.get("touch") !== null ? query.get("touch") === "1" : window.matchMedia("(pointer: coarse)").matches;

  function detectLocale() {
    const ids = I.locales.map((l) => l.id);
    const match = (tag) => {
      if (!tag) return null;
      const lc = String(tag).toLowerCase();
      const exact = ids.find((id) => id.toLowerCase() === lc);
      if (exact) return exact;
      const base = lc.split("-")[0];
      if (base === "zh") return ids.find((id) => id.toLowerCase().startsWith("zh")) || null;
      return ids.find((id) => id.toLowerCase() === base) || null;
    };
    const forced = match(query.get("lang"));
    if (forced) return forced;
    const tags = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (const tag of tags) {
      const hit = match(tag);
      if (hit) return hit;
    }
    return "en";
  }

  const ui = {
    locale: detectLocale(),
    rng: Math.random,
    game: null,
    mode: "title",          // title | intro | main | fullview | dialogue | puzzle | crossfade | exited
    introIndex: 0,
    messageKey: null,
    queue: [],
    queueDone: null,
    reveal: null,           // { col,row,value,step,progress }
    verify: null,           // { result, step, progress, phase }
    fade: null,             // { from,to,frame,opacity }
    eyeFrame: 0,
    eyeStamp: 0,
    eyeDelay: 0,
    idleTimer: 0,
    revealTimer: 0,
    verifyTimer: 0,
    fadeTimer: 0,
    touch,
    galleryOpen: false,
    galleryView: "password", // password | grid | viewer
    galleryIndex: 0,
  };
  let galleryError = false;
  let galleryBlink = null;
  let galleryBlinkTimer = null;
  // Active touch/pen pointer used for body-part hover emulation on phones.
  let touchHoverId = null;

  // Native seeds from timeGetTime(); serve.mjs mirrors it via OS uptime milliseconds.
  const hostSeed = typeof window.__REA_BLITZ_SEED__ === "number"
    ? window.__REA_BLITZ_SEED__
    : Math.floor(performance.timeOrigin + performance.now());
  ui.rng = L.createBlitzRng(seedParam !== null ? Number(seedParam) : hostSeed);
  ui.game = L.createGame({ rng: ui.rng });
  ui.reveal = null;
  ui.verify = null;
  ui.fade = null;

  const localeData = () => I.get(ui.locale);
  const text = (key) => I.text(ui.locale, key);

  // Eye animator is constructed during startup (0x4ad5fb -> 0x4ad73f) before the intro:
  // constructor sets interval = trunc(2000*log(Rnd(1,0))) (negative), so the first draw advances
  // to frame 1; the open->half interval afterwards is trunc(-2000*log(Rnd(1,0))) (0x4ad73f).
  ui.eyeStamp = performance.now();
  ui.eyeDelay = Math.trunc(2000 * Math.log(L.rand01(ui.rng)));
  el.eyes.src = EYES[0];

  /* ---------------- layout ---------------- */

  function placeLocale() {
    if (ui.mode === "title") {
      // Cover screen for every device: language selector sits inside the 512x512 cover.
      if (el.locale.parentNode !== el.titleLocale) el.titleLocale.appendChild(el.locale);
      el.titleLocale.hidden = false;
      el.localeShell.hidden = true;
    } else if (ui.touch) {
      // Phone/touch: no in-game language box (shortcut buttons are rendered separately).
      el.titleLocale.hidden = true;
      el.localeShell.hidden = true;
    } else {
      // Desktop during intro/game: keep the subtle selector outside the playfield (bools-web behavior).
      el.titleLocale.hidden = true;
      if (el.locale.parentNode !== el.localeShell) el.localeShell.appendChild(el.locale);
      el.localeShell.hidden = false;
    }
  }

  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    let scale, cx = w / 2, cy = h / 2;
    if (ui.touch) {
      // No touch bar / footer: the 512x512 playfield fills and centers in the viewport.
      scale = Math.min(w, h) / 512;
      scale = Math.max(0.2, Math.min(scale, 3));
    } else {
      // Keep a narrow footer strip so the desktop locale selector stays outside the 512x512 playfield.
      const footer = h > 420 ? 28 : 0;
      const availH = h - footer;
      scale = Math.min(w, availH) / 512;
      cy = availH / 2;
      scale = Math.max(0.4, Math.min(scale, 3));
    }
    el.screen.style.transform = `translate(${cx - w / 2}px, ${cy - h / 2}px) scale(${scale})`;
  }

  /* ---------------- timers ---------------- */

  function clearIdleTimer() {
    if (ui.idleTimer) { window.clearTimeout(ui.idleTimer); ui.idleTimer = 0; }
  }

  function scheduleIdle() {
    clearIdleTimer();
    if (ui.mode !== "main") return;
    const wait = ui.game.nextIdleDelay(); // 5000 + Random(1,10000)
    ui.idleTimer = window.setTimeout(() => {
      ui.idleTimer = 0;
      if (ui.mode === "main") {
        ui.messageKey = ui.game.randomIdleKey(); // Random(13,1)
        render();
        scheduleIdle();
      }
    }, wait);
  }

  function stopAnimTimers() {
    if (ui.fadeTimer) { window.clearInterval(ui.fadeTimer); ui.fadeTimer = 0; }
    if (ui.revealTimer) { window.clearInterval(ui.revealTimer); ui.revealTimer = 0; }
    if (ui.verifyTimer) { window.clearInterval(ui.verifyTimer); ui.verifyTimer = 0; }
  }

  /* ---------------- rendering ---------------- */

  function renderBootLog() {
    const lines = localeData().boot;
    el.bootLog.textContent = lines.join("\n");
    el.bootLog.className = "boot-log" + (/[\u3400-\u9fff]/.test(lines.join("")) ? " cjk" : "");
  }

  function renderMessage() {
    const visible = ui.mode === "intro" || ui.mode === "main" || ui.mode === "dialogue";
    const hasText = visible && ui.messageKey !== null && ui.messageKey !== undefined;
    el.message.hidden = !hasText;
    if (!hasText) return;
    el.message.textContent = L.wrapText(text(ui.messageKey));
    el.message.className = "message" + (ui.mode === "intro" ? " intro" : "");
  }

  function boardCellStyle(elNode, left, top) {
    elNode.style.left = `${left}px`;
    elNode.style.top = `${top}px`;
  }

  function updateVerifyVisual() {
    const vf = ui.verify;
    if (!vf) return;
    el.verifyShadow.style.opacity = String(0.7 * vf.progress);
    el.verifyMain.style.opacity = String(vf.progress);
  }

  function renderBoard() {
    const puzzle = ui.game.state.puzzle;
    if (!puzzle) return;
    const B = L.BOARD;
    el.boardScore.textContent = String(ui.game.state.points);
    el.checkLabel.textContent = localeData().ui.check;
    el.check.className = "check" + (puzzle.armed ? " armed" : "");
    el.checkImg.src = puzzle.armed ? "assets/but1-red.png" : "assets/but1.png";
    el.boardCells.textContent = "";
    for (let col = 0; col < L.DEFAULTS.size; col += 1) {
      for (let row = 0; row < L.DEFAULTS.size; row += 1) {
        const idx = col * L.DEFAULTS.size + row;
        const val = puzzle.trueBoard[idx];
        if (val === -1) continue;
        if (val < 10) {
          // 0x4ac5c7: number tiles at 30 + round(col*56.3) - 1, 30 + round(row*56.4) - 1.
          const img = document.createElement("img");
          img.className = "cell";
          img.alt = "";
          img.src = NUMBERS[val];
          boardCellStyle(img, B.originX + Math.round(col * B.cellW) + B.numberOffset,
            B.originY + Math.round(row * B.cellH) + B.numberOffset);
          el.boardCells.appendChild(img);
        } else {
          // Hidden piece cells draw hz.png at (31+round(col*56.3), 30+round(row*56.4)).
          const tile = document.createElement("img");
          tile.className = "cell";
          tile.alt = "";
          tile.src = "assets/hz.png";
          const tx = B.originX + Math.round(col * B.cellW) + B.tileOffsetX;
          const ty = B.originY + Math.round(row * B.cellH) + B.tileOffsetY;
          boardCellStyle(tile, tx, ty);
          el.boardCells.appendChild(tile);
          const guess = puzzle.guessBoard[idx];
          if (guess === -1) {
            const q = document.createElement("span");
            q.className = "cell qmark";
            q.textContent = "?";
            // 30 + col*56.3 + 19, 30 + row*56.4 + 12 (literal string object 0x59da2c).
            boardCellStyle(q, B.originX + col * B.cellW + B.qmarkOffsetX,
              B.originY + row * B.cellH + B.qmarkOffsetY);
            el.boardCells.appendChild(q);
          } else {
            const piece = document.createElement("img");
            piece.className = "cell";
            piece.alt = "";
            piece.src = PIECES[guess];
            boardCellStyle(piece, tx, ty);
            el.boardCells.appendChild(piece);
          }
        }
      }
    }

    const rv = ui.reveal;
    if (rv) {
      el.reveal.hidden = false;
      el.reveal.src = NUMBERS[rv.value];
      boardCellStyle(el.reveal,
        B.originX + Math.round(rv.col * B.cellW) + B.numberOffset,
        B.originY + Math.round(rv.row * B.cellH) + B.numberOffset);
      el.reveal.style.opacity = String(rv.progress);
    } else {
      el.reveal.hidden = true;
      el.reveal.style.opacity = "0";
    }

    const vf = ui.verify;
    if (vf) {
      el.verifyShadow.hidden = false;
      el.verifyMain.hidden = false;
      el.verifyMainImg.src = vf.result === 1 ? "assets/win.png" : "assets/fail.png";
      el.verifyLabel.textContent = vf.result === 1 ? "WINRAR!" : "U FAIL !!!";
      el.verifyLabel.className = "verify-label " + (vf.result === 1 ? "win" : "fail");
      updateVerifyVisual();
    } else {
      el.verifyShadow.hidden = true;
      el.verifyMain.hidden = true;
      el.verifyLabel.textContent = "";
      el.verifyShadow.style.opacity = "0";
      el.verifyMain.style.opacity = "0";
    }
  }

  function render() {
    document.documentElement.lang = ui.locale;
    placeLocale();

    const onTitle = ui.mode === "title";
    el.title.hidden = !onTitle;
    el.copyright.hidden = !onTitle;
    if (onTitle) el.coverArt.src = COVER_ART;

    const bootShow = ui.mode === "intro" && ui.introIndex < 7;
    el.bootLog.hidden = !bootShow;
    if (bootShow) renderBootLog();

    const showScene = ui.mode === "main" || ui.mode === "fullview" || ui.mode === "dialogue" || ui.mode === "crossfade";
    el.scene.hidden = !showScene;
    if (showScene) {
      const stage = ui.mode === "crossfade" && ui.fade ? ui.fade.from : ui.game.state.stage;
      el.scene.src = STAGES[Math.max(0, Math.min(9, stage))];
    }

    const showEyes = ui.mode === "main" || ui.mode === "fullview" || ui.mode === "dialogue";
    el.eyes.hidden = !showEyes;
    if (showEyes) el.eyes.src = EYES[ui.eyeFrame];

    const cross = ui.mode === "crossfade" && ui.fade;
    el.transition.hidden = !cross;
    if (cross) {
      el.transition.src = STAGES[Math.max(0, Math.min(9, ui.fade.to))];
      el.transition.style.opacity = String(ui.fade.opacity);
    } else {
      el.transition.style.opacity = "0";
    }

    const showBoard = ui.mode === "puzzle";
    el.board.hidden = !showBoard;
    if (showBoard) renderBoard();

    el.mainUI.hidden = ui.mode !== "main";
    if (ui.mode === "main") el.mainScore.textContent = String(ui.game.state.points);

    el.tgame.hidden = !(ui.mode === "main" || ui.mode === "dialogue");
    el.exited.hidden = ui.mode !== "exited";
    if (ui.mode === "exited") el.exitedText.textContent = localeData().ui.restart;

    const labels = localeData().ui;
    el.playLabel.textContent = labels.play;
    el.undressLabel.textContent = labels.undress;
    el.checkLabel.textContent = labels.check;
    el.coverText.lang = ui.locale;
    el.coverBrand.textContent = labels.cover.brand;
    el.coverGame.textContent = labels.cover.game;
    el.coverEsc.textContent = labels.cover.esc;
    el.coverEnter.textContent = labels.cover.enter;
    el.coverSpace.textContent = labels.cover.space;
    el.coverRules.textContent = labels.cover.rules;
    el.coverGalleryBtn.hidden = !onTitle;
    el.coverGalleryBtn.textContent = labels.cgGallery;

    // Phone-only corner shortcuts (position/style modeled on D:\smersh-web).
    el.shortcutKeys.hidden = !ui.touch || onTitle;
    el.shortcutLook.hidden = !(ui.mode === "main" || ui.mode === "fullview");
    el.shortcutLook.classList.toggle("active", ui.mode === "fullview");
    el.shortcutExit.classList.toggle("active", ui.mode === "exited");
    el.shortcutLook.setAttribute("aria-label", `Space: ${labels.fullView}`);
    el.shortcutExit.setAttribute("aria-label", `Esc: ${labels.exit}`);

    renderMessage();
  }

  /* ---------------- animations ---------------- */

  function startReveal(action) {
    ui.reveal = { col: action.col, row: action.row, value: action.value, step: 0, progress: 0 };
    if (ui.verifyTimer) { window.clearInterval(ui.verifyTimer); ui.verifyTimer = 0; }
    render();
    if (ui.revealTimer) window.clearInterval(ui.revealTimer);
    ui.revealTimer = window.setInterval(() => {
      const rv = ui.reveal;
      if (!rv || ui.mode !== "puzzle") {
        window.clearInterval(ui.revealTimer); ui.revealTimer = 0; return;
      }
      rv.step = Math.min(10, rv.step + 1);
      rv.progress = rv.step / 10;
      el.reveal.style.opacity = String(rv.progress);
      if (rv.step >= 10) {
        window.clearInterval(ui.revealTimer); ui.revealTimer = 0;
        ui.game.finishReveal();
        ui.reveal = null;
        if (ui.mode === "puzzle") render();
      }
    }, 16);
  }

  function startVerify(result) {
    ui.verify = { result, step: 0, progress: 0, phase: "fade" };
    render();
    if (ui.verifyTimer) window.clearInterval(ui.verifyTimer);
    ui.verifyTimer = window.setInterval(() => {
      const vf = ui.verify;
      if (!vf || ui.mode !== "puzzle") {
        window.clearInterval(ui.verifyTimer); ui.verifyTimer = 0; return;
      }
      vf.step = Math.min(10, vf.step + 1);
      vf.progress = vf.step / 10;
      updateVerifyVisual();
      if (vf.step >= 10) {
        window.clearInterval(ui.verifyTimer); ui.verifyTimer = 0;
        vf.phase = "wait"; // FUN_004abf9a waits for any key or left click once the 11-frame fade is up
      }
    }, 16);
  }

  function startCrossfade(from, to, done) {
    clearIdleTimer();
    stopAnimTimers();
    ui.mode = "crossfade";
    ui.fade = { from, to, frame: 0, opacity: 0 };
    ui.game.setStage(to); // 0x4ad454 updates the selected s-frame before 0x4ad4d2/0x4ad9d2 fade
    render();
    ui.fadeTimer = window.setInterval(() => {
      const f = ui.fade;
      if (!f || ui.mode !== "crossfade") {
        window.clearInterval(ui.fadeTimer); ui.fadeTimer = 0; return;
      }
      f.frame += 1;
      f.opacity = Math.min(1, f.frame / 70); // 0x4ad9d2: 71 frames (i=0..70), i/70, Sleep(10)
      el.transition.style.opacity = String(f.opacity);
      if (f.frame >= 70) {
        window.clearInterval(ui.fadeTimer); ui.fadeTimer = 0;
        ui.fade = null;
        if (ui.mode === "exited") return;
        done();
      }
    }, 10);
  }

  /* ---------------- flows ---------------- */

  function startTitle() {
    clearIdleTimer();
    stopAnimTimers();
    ui.mode = "title";
    ui.introIndex = 0;
    ui.messageKey = null;
    ui.queue = [];
    ui.queueDone = null;
    ui.reveal = null;
    ui.verify = null;
    ui.fade = null;
    ui.galleryOpen = false;
    ui.galleryView = "password";
    ui.galleryIndex = 0;
    galleryError = false;
    stopGalleryBlink();
    el.galleryLayer.hidden = true;
    el.coverArt.src = COVER_ART;
    render();
  }

  // ---- CG gallery (cover-only, password gated, grid thumbnails + dynamic viewer;
  //      flow and markup modeled on D:\smersh-web) ----
  function stopGalleryBlink() {
    if (galleryBlinkTimer !== null) { window.clearInterval(galleryBlinkTimer); galleryBlinkTimer = null; }
    galleryBlink = null;
  }

  function startGalleryBlink() {
    stopGalleryBlink();
    galleryBlink = {
      frame: 0,
      last: performance.now(),
      interval: Math.trunc(2000 * Math.log(L.rand01(ui.rng))),
    };
    el.galleryCgEyes.src = EYES[0];
    galleryBlinkTimer = window.setInterval(() => {
      if (!ui.galleryOpen || ui.galleryView !== "viewer" || !galleryBlink) return;
      const b = galleryBlink;
      const now = performance.now();
      if (!(b.interval < now - b.last)) return;
      b.frame += 1;
      if (b.frame === 3) {
        b.frame = 0;
        b.interval = Math.trunc(-2000 * Math.log(L.rand01(ui.rng)));
        b.last = now;
      } else if (b.frame === 2) {
        b.interval = Math.trunc(50 + L.blitzRnd(0, 150, ui.rng));
        b.last = now;
      } else if (b.frame === 1) {
        b.interval = Math.trunc(10 + L.blitzRnd(0, 40, ui.rng));
        b.last = now;
      }
      el.galleryCgEyes.src = EYES[b.frame];
    }, 50);
  }

  function buildGalleryGrid() {
    el.galleryGrid.textContent = "";
    GALLERY_ITEMS.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-thumb";
      btn.dataset.index = String(index);
      btn.setAttribute("aria-label", item.label);
      const img = document.createElement("img");
      img.className = "gallery-thumb-img";
      img.src = item.thumb;
      img.alt = "";
      img.draggable = false;
      const eyes = document.createElement("img");
      eyes.className = "gallery-thumb-eyes";
      eyes.src = EYES[0]; // static open eyes in the grid; the viewer blinks
      eyes.alt = "";
      eyes.draggable = false;
      const caption = document.createElement("span");
      caption.textContent = item.label;
      btn.appendChild(img);
      btn.appendChild(eyes);
      btn.appendChild(caption);
      btn.addEventListener("click", () => {
        if (!ui.galleryOpen) return;
        ui.galleryIndex = index;
        ui.galleryView = "viewer";
        renderGallery();
      });
      el.galleryGrid.appendChild(btn);
    });
  }

  function galleryStep(delta) {
    if (ui.galleryView !== "viewer") return;
    ui.galleryIndex = (ui.galleryIndex + delta + GALLERY_ITEMS.length) % GALLERY_ITEMS.length;
    renderGallery();
  }

  function renderGallery() {
    const d = localeData();
    const open = ui.galleryOpen;
    el.galleryPoster.src = GALLERY_POSTER;
    el.galleryLayer.hidden = !open;
    el.galleryLayer.dataset.view = ui.galleryView;
    if (!open) { stopGalleryBlink(); return; }

    el.galleryPasswordView.hidden = ui.galleryView !== "password";
    el.galleryGridView.hidden = ui.galleryView !== "grid";
    el.galleryViewer.hidden = ui.galleryView !== "viewer";
    el.galleryPasswordInput.placeholder = galleryError ? d.ui.cgWrong : d.ui.cgPasswordPlaceholder;
    el.galleryPasswordInput.setAttribute("aria-label", d.ui.cgPasswordPrompt);
    el.galleryPasswordInput.className = galleryError ? "invalid" : "";
    el.galleryPasswordSubmit.textContent = d.ui.cgEnter;
    el.galleryPasswordBack.textContent = d.ui.cgBack;
    el.galleryGridTitle.textContent = d.ui.cgGallery;
    el.galleryGridBack.textContent = `\u2190 ${d.ui.cgBack}`;
    el.galleryViewerBack.textContent = `\u2190 ${d.ui.cgBack}`;
    el.galleryViewerPrev.setAttribute("aria-label", d.ui.cgPrev);
    el.galleryViewerNext.setAttribute("aria-label", d.ui.cgNext);

    if (ui.galleryView === "viewer") {
      const item = GALLERY_ITEMS[ui.galleryIndex] || GALLERY_ITEMS[0];
      el.galleryCg.src = item.src;
      el.galleryCg.alt = item.label;
      el.galleryViewerTitle.textContent = item.label;
      el.galleryViewerCount.textContent = `${ui.galleryIndex + 1} / ${GALLERY_ITEMS.length}`;
      el.galleryCgEyes.hidden = false;
      startGalleryBlink();
    } else {
      stopGalleryBlink();
    }
  }

  function openGallery() {
    if (ui.galleryOpen || ui.mode !== "title") return;
    ui.galleryOpen = true;
    ui.galleryView = "password";
    ui.galleryIndex = 0;
    galleryError = false;
    el.galleryPasswordInput.value = "";
    renderGallery();
    if (!ui.touch && el.galleryPasswordInput.focus) el.galleryPasswordInput.focus();
  }

  function closeGallery() {
    ui.galleryOpen = false;
    ui.galleryView = "password";
    ui.galleryIndex = 0;
    galleryError = false;
    stopGalleryBlink();
    renderGallery();
  }

  function galleryEscape() {
    if (!ui.galleryOpen) return;
    if (ui.galleryView === "viewer") {
      ui.galleryView = "grid";
      renderGallery();
    } else {
      closeGallery();
    }
  }

  function startIntro() {
    clearIdleTimer();
    stopAnimTimers();
    ui.mode = "intro";
    ui.introIndex = 0;
    ui.messageKey = L.TEXT.INTRO[0];
    ui.queue = [];
    ui.queueDone = null;
    ui.reveal = null;
    ui.verify = null;
    ui.fade = null;
    render();
  }

  function advanceIntro() {
    if (ui.mode !== "intro") return;
    if (ui.introIndex < L.TEXT.INTRO.length - 1) {
      ui.introIndex += 1;
      ui.messageKey = L.TEXT.INTRO[ui.introIndex];
      render();
      return;
    }
    startMain(true);
  }

  function startMain(first) {
    ui.mode = "main";
    ui.queue = [];
    ui.queueDone = null;
    ui.reveal = null;
    ui.verify = null;
    ui.fade = null;
    if (first) ui.messageKey = L.TEXT.MAIN_GREETING;
    scheduleIdle(); // 0x4a939c initial iVar7 = now + 5000 + Random(1,10000)
    render();
  }

  function queueDialogue(keys, done) {
    clearIdleTimer();
    ui.mode = "dialogue";
    ui.queue = keys.slice();
    ui.queueDone = done || null;
    ui.messageKey = ui.queue.shift() || null;
    render();
  }

  function advanceDialogue() {
    if (ui.mode !== "dialogue") return;
    if (ui.queue.length > 0) {
      ui.messageKey = ui.queue.shift();
      render();
      return;
    }
    const done = ui.queueDone;
    ui.queueDone = null;
    if (done) done();
  }

  function beginUndress() {
    clearIdleTimer();
    const plan = ui.game.planUndress();
    queueDialogue(plan.lines, () => {
      if (!plan.randomAfter) {
        // Not enough points: FUN_004ab554 returns right after the requirement line.
        ui.mode = "main";
        scheduleIdle();
        render();
        return;
      }
      const showPost = () => {
        ui.messageKey = ui.game.randomPostKey(); // post-crossfade Random(5,1)
        queueDialogue([ui.messageKey], () => {
          ui.mode = "main";
          scheduleIdle();
          render();
        });
      };
      if (plan.stageTo !== plan.stageFrom) startCrossfade(plan.stageFrom, plan.stageTo, showPost);
      else showPost(); // stage 9 ending: old image == new image so 0x4ad9d2 is a no-op
    });
  }

  function beginPuzzle() {
    clearIdleTimer();
    stopAnimTimers();
    ui.game.addPlayPoints(); // DAT_0059a180 += 8 before FUN_004abb93 starts the puzzle
    ui.game.startPuzzle();
    ui.mode = "puzzle";
    ui.reveal = null;
    ui.verify = null;
    render();
  }

  function handlePuzzleLeft(x, y) {
    if (ui.verify) {
      if (ui.verify.phase === "wait") dismissVerify();
      return;
    }
    if (ui.reveal) return;
    const action = ui.game.leftClick(x, y);
    if (action.kind === "reveal") startReveal(action);
    else if (action.kind === "verify") startVerify(action.result);
    else render();
  }

  function handlePuzzleRight(x, y) {
    if (ui.verify || ui.reveal) return; // right click only handled in the board loop, not in overlays
    ui.game.rightClick(x, y);
    render();
  }

  function dismissVerify() {
    if (!ui.verify) return;
    const result = ui.verify.result;
    ui.verify = null;
    if (ui.verifyTimer) { window.clearInterval(ui.verifyTimer); ui.verifyTimer = 0; }
    const outcome = ui.game.finishPuzzle(result); // subtracts 10 points when result == 0
    ui.mode = "main";
    ui.messageKey = outcome.ok ? L.TEXT.PLAY_OK : L.TEXT.PLAY_FAIL;
    ui.reveal = null;
    scheduleIdle(); // 0x4a939c resets iVar7 after FUN_004abb93 returns
    render();
  }

  function enterFullView() {
    clearIdleTimer();
    ui.mode = "fullview";
    render();
  }

  function exitFullView() {
    if (ui.mode !== "fullview") return;
    ui.mode = "main";
    scheduleIdle();
    render();
  }

  function exitGame() {
    clearIdleTimer();
    stopAnimTimers();
    ui.fade = null;
    ui.reveal = null;
    ui.verify = null;
    ui.queue = [];
    ui.mode = "exited";
    ui.game.exit();
    render();
    try { window.close(); } catch (_) { /* browser may refuse to close a tab */ }
  }

  function restartFromExit() {
    stopAnimTimers();
    clearIdleTimer();
    ui.game = L.createGame({ rng: ui.rng });
    ui.fade = null;
    ui.reveal = null;
    ui.verify = null;
    startTitle();
  }

  /* ---------------- input ---------------- */

  function hit(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function updateHover(x, y) {
    const stage = ui.game.state.stage;
    for (const r of HOVER_RULES) {
      if (r.s !== null && r.s !== stage) continue;
      if (hit(x, y, r)) {
        ui.messageKey = r.k;
        return true;
      }
    }
    return false;
  }

  function handleMainClick(x, y) {
    // 0x4a939c checks these two 200x50 areas at x=300,y=70 and x=300,y=10.
    if (x > 299 && x < 501 && y > 69 && y < 121) { beginUndress(); return true; }
    if (x > 299 && x < 501 && y > 9 && y < 61) { beginPuzzle(); return true; }
    return false;
  }

  // Touch/pen equivalent of the mouse hover check (0x4a9839): touching or dragging a
  // finger over the playfield tests the same ordered body zones and resets the idle
  // timer, while a miss leaves the current message untouched like mouse move.
  function applyTouchHover(x, y) {
    if (ui.mode !== "main") return;
    if (x < 0 || y < 0 || x > 512 || y > 512) return;
    const before = ui.messageKey;
    updateHover(x, y);
    scheduleIdle();
    if (ui.messageKey !== before) render();
  }

  function press(key) {
    if (ui.mode === "exited") {
      if (key === "Enter" || key === " ") restartFromExit();
      return;
    }
    if (ui.mode === "title") {
      if (key === "Escape") exitGame();
      else startIntro();
      return;
    }
    if (ui.mode === "puzzle") {
      if (ui.verify) {
        if (ui.verify.phase === "wait") dismissVerify(); // any key dismisses FUN_004abf9a
        return;
      }
      if (ui.reveal) return;
      if (key === "Escape") exitGame();
      return;
    }
    if (key === "Escape") {
      if (ui.mode === "intro") { advanceIntro(); return; }
      if (ui.mode === "dialogue") { advanceDialogue(); return; }
      if (ui.mode === "main" || ui.mode === "fullview" || ui.mode === "crossfade") { exitGame(); return; }
      return;
    }
    if (ui.mode === "intro") { advanceIntro(); return; }
    if (ui.mode === "main") {
      if (key === " " || key === "Spacebar") enterFullView();
      return;
    }
    if (ui.mode === "fullview") { exitFullView(); return; }
    if (ui.mode === "dialogue") { advanceDialogue(); return; }
    // crossfade ignores keys except Escape (FUN_004ad9d2 only polls 0x1b)
  }

  function pointerToStage(event) {
    const rect = el.screen.getBoundingClientRect();
    const scale = rect.width / 512;
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  }

  function onScreenPointerDown(event) {
    if (event.target && event.target.closest && event.target.closest(".title-locale, .cover-gallery-btn, #gallery-layer")) return;
    const isMouse = event.pointerType === "mouse" || !event.pointerType;
    const button = isMouse ? event.button : 0;
    const pt = pointerToStage(event);
    if (ui.mode === "title") {
      if (button === 0) startIntro(); // cover: tap/click (outside language box) or any key starts the intro
      return;
    }
    if (ui.mode === "intro") {
      if (button === 0) advanceIntro(); // browser/touch convenience; native waits for a key
      return;
    }
    if (ui.mode === "exited") {
      if (button === 0) restartFromExit();
      return;
    }
    if (ui.mode === "main") {
      if (button !== 0) return;
      if (handleMainClick(pt.x, pt.y)) { touchHoverId = null; return; }
      if (!isMouse) {
        if (event.isPrimary === false) return;
        const pid = event.pointerId === undefined || event.pointerId === null ? "touch" : event.pointerId;
        touchHoverId = pid;
        if (typeof el.screen.setPointerCapture === "function" && typeof pid === "number") {
          try { el.screen.setPointerCapture(pid); } catch (_) {}
        }
        applyTouchHover(pt.x, pt.y);
      }
      return;
    }
    if (ui.mode === "dialogue") {
      if (button === 0) advanceDialogue(); // 0x4aba3f waits for key or left mouse-down
      return;
    }
    if (ui.mode === "fullview") {
      if (button === 0) exitFullView(); // touch/keyboard convenience; native waits for any key
      return;
    }
    if (ui.mode === "puzzle") {
      if (ui.verify) {
        if (ui.verify.phase === "wait" && button === 0) dismissVerify();
        return;
      }
      if (ui.reveal) return;
      if (button === 0) handlePuzzleLeft(pt.x, pt.y);
      else if (button === 2) handlePuzzleRight(pt.x, pt.y);
    }
  }

  document.addEventListener("keydown", (event) => {
    if (ui.galleryOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!event.repeat) galleryEscape();
        return;
      }
      if (event.target === el.galleryPasswordInput) return; // allow typing + native form submit on Enter
      if (ui.galleryView === "viewer" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        if (!event.repeat) galleryStep(event.key === "ArrowRight" ? 1 : -1);
        return;
      }
      if (!event.target || !event.target.closest || !event.target.closest("#gallery-layer")) event.preventDefault();
      return;
    }
    if (event.target === el.locale) {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)) return;
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); el.locale.blur(); }
      else return;
    }
    if (event.key === " " || event.key === "Spacebar") event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.repeat) return;
    if (["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"].includes(event.key)) return;
    press(event.key);
  });

  el.screen.addEventListener("pointerdown", onScreenPointerDown);
  el.screen.addEventListener("contextmenu", (event) => event.preventDefault());

  el.screen.addEventListener("pointermove", (event) => {
    const isMouse = event.pointerType === "mouse" || !event.pointerType;
    if (!isMouse) {
      // Phone/tablet: finger drag while pressed behaves like moving the mouse over body parts.
      if (ui.mode !== "main") { touchHoverId = null; return; }
      const pid = event.pointerId === undefined || event.pointerId === null ? "touch" : event.pointerId;
      if (touchHoverId === null || pid !== touchHoverId) return;
      const pt = pointerToStage(event);
      if (pt.x < 0 || pt.y < 0 || pt.x > 512 || pt.y > 512) return;
      applyTouchHover(pt.x, pt.y);
      return;
    }
    if (ui.mode !== "main") return;
    const pt = pointerToStage(event);
    if (pt.x < 0 || pt.y < 0 || pt.x > 512 || pt.y > 512) return;
    updateHover(pt.x, pt.y);
    scheduleIdle(); // 0x4a939c resets idle timer on every changed mouse position
    render();
  });

  function endTouchHover(event) {
    if (event.pointerType === "mouse") return;
    const pid = event.pointerId === undefined || event.pointerId === null ? "touch" : event.pointerId;
    if (pid === touchHoverId) touchHoverId = null;
  }
  el.screen.addEventListener("pointerup", endTouchHover);
  el.screen.addEventListener("pointercancel", endTouchHover);
  el.screen.addEventListener("lostpointercapture", endTouchHover);

  // Phone shortcut buttons (same actions as Space / Esc, modeled on D:\smersh-web).
  el.shortcutLook.addEventListener("click", () => {
    if (ui.mode === "main") enterFullView();
    else if (ui.mode === "fullview") exitFullView();
  });
  el.shortcutExit.addEventListener("click", () => {
    if (ui.mode === "exited") return;
    exitGame();
  });

  // CG gallery events (cover-only entry -> password -> grid -> viewer).
  el.coverGalleryBtn.addEventListener("click", () => {
    if (ui.mode !== "title") return;
    openGallery();
  });
  el.galleryPasswordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const entered = String(el.galleryPasswordInput.value || "").trim().toUpperCase();
    if (entered === GALLERY_PASSWORD) {
      galleryError = false;
      ui.galleryIndex = 0;
      ui.galleryView = "grid";
      renderGallery();
    } else {
      galleryError = true;
      el.galleryPasswordInput.value = "";
      renderGallery();
      if (el.galleryPasswordInput.focus && !ui.touch) el.galleryPasswordInput.focus();
    }
  });
  el.galleryPasswordInput.addEventListener("input", () => {
    if (!galleryError) return;
    galleryError = false;
    renderGallery();
  });
  el.galleryPasswordBack.addEventListener("click", closeGallery);
  el.galleryGridBack.addEventListener("click", closeGallery);
  el.galleryViewerBack.addEventListener("click", () => {
    ui.galleryView = "grid";
    renderGallery();
  });
  el.galleryViewerPrev.addEventListener("click", () => galleryStep(-1));
  el.galleryViewerNext.addEventListener("click", () => galleryStep(1));

  function setupLocale() {
    I.locales.forEach((locale) => {
      const o = document.createElement("option");
      o.value = locale.id;
      o.textContent = locale.label;
      el.locale.appendChild(o);
    });
    el.locale.value = ui.locale;
    el.locale.addEventListener("change", () => {
      ui.locale = el.locale.value;
      el.locale.blur();
      render();
    });
  }

  function tickEyes(now) {
    if (!(ui.mode === "main" || ui.mode === "fullview" || ui.mode === "dialogue")) return;
    if (ui.eyeDelay < now - ui.eyeStamp) {
      ui.eyeFrame += 1;
      if (ui.eyeFrame === 3) {
        ui.eyeFrame = 0;
        // open interval: trunc(-2000*log(Rnd(1,0))) (0x4ad73f, _DAT_0059dab8=2000)
        ui.eyeDelay = Math.trunc(-2000 * Math.log(L.rand01(ui.rng)));
        ui.eyeStamp = now;
      } else if (ui.eyeFrame === 2) {
        // closed frame: trunc(50 + Rnd(0,150)) (0x59dac0=150, 0x59dac8=50)
        ui.eyeDelay = Math.trunc(50 + L.blitzRnd(0, 150, ui.rng));
        ui.eyeStamp = now;
      } else if (ui.eyeFrame === 1) {
        // half frame: trunc(10 + Rnd(0,40)) (0x59dad0=40, 0x59dad8=10)
        ui.eyeDelay = Math.trunc(10 + L.blitzRnd(0, 40, ui.rng));
        ui.eyeStamp = now;
      }
      el.eyes.src = EYES[ui.eyeFrame];
    }
  }

  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", fit);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);

  window.setInterval(() => {
    tickEyes(performance.now());
  }, FPS_MS);

  // Test/debug hook: read-only snapshot helper + internals used by verification scripts.
  window.__reaChess = {
    ui,
    logic: L,
    i18n: I,
    press,
    render,
    fit,
    hoverRules: HOVER_RULES,
    updateHover,
    pointerToStage,
    get messageText() {
      if (ui.messageKey === null || ui.messageKey === undefined) return "";
      return text(ui.messageKey);
    },
  };

  setupLocale();
  buildGalleryGrid();
  fit();
  if (autostart) startMain(true);
  else startTitle();
})();
