/**
 * Rules translated from chess.exe's Ghidra pseudocode.
 * Primary sources:
 *   0x4ac4eb create puzzle + boards
 *   0x4ac9ac attacker count (knight/rook/bishop/queen/king with blocking)
 *   0x4abb93 board click loop, reveal cost, guess cycling, check arm/verify
 *   0x4abf9a verify overlay + -10 penalty caller 0x4a939c
 *   0x4ab554 undress stage thresholds, costs, endings
 *   0x4ade5d idle taunts
 * Board arrays are indexed `col * 8 + row` exactly as in the native code.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ChessLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SIZE = 8;
  const DEFAULTS = Object.freeze({
    size: SIZE,
    pieces: 5,
    startPoints: 8,
    wrongPenalty: 10,
    revealCost: 1,
    stageCount: 10,
    wrapWidth: 38,
  });

  // Piece codes stored in the true board (a170).
  const PIECE = Object.freeze({ KNIGHT: 11, ROOK: 12, BISHOP: 13, QUEEN: 14, KING: 15 });
  const PIECE_ORDER = Object.freeze([11, 12, 13, 14, 15]);
  const PIECE_FILES = Object.freeze(["f1.png", "f2.png", "f3.png", "f4.png", "f5.png"]);
  const NUMBER_FILES = Object.freeze(["n0.png", "n1.png", "n2.png", "n3.png", "n4.png", "n5.png"]);

  // 0x59da00.. constants used by renderer + hit testing.
  const BOARD = Object.freeze({
    originX: 30,
    originY: 30,
    cellW: 56.3,
    cellH: 56.4,
    hitW: 450.4,
    hitH: 451.2,
    numberOffset: -1,
    tileOffsetX: 1,
    tileOffsetY: 0,
    qmarkOffsetX: 19,
    qmarkOffsetY: 12,
    checkX: 282,
    checkY: 481,
    checkW: 200,
    checkH: 30,
  });

  // Stage threshold/cost table from 0x4ab554 (_DAT+8 branches).
  const STAGE_COSTS = Object.freeze([4, 4, 8, 4, 4, 4, 6, 4, 10, 0]);

  // String object addresses in chess.exe. Keys are lowercase hex without 0x.
  const TEXT = Object.freeze({
    INTRO: Object.freeze([
      "59a194", "59a1a4", "59a1b4", "59a1a4", "59a194", "59a1a4", "59a1b4",
      "59a1c8", "59a20c", "59a25c", "59a2d4", "59a36c", "59a3c8", "59a484",
      "59a514", "59a624", "59a698", "59a7b4", "59a8a4", "59a988", "59a9e4",
      "59aa44", "59aa90", "59ab5c", "59ab84", "59abc8", "59ac24", "59ace0",
      "59ad3c", "59addc", "59aed0", "59af68", "59a1b4", "59afa8", "59b004",
      "59b0d4", "59b168",
    ]),
    MAIN_GREETING: "59b188",
    PLAY_FAIL: "59b260",
    PLAY_OK: "59b2fc",
    UNDRESS_OPEN: Object.freeze(["59c8e8", "59c948"]),
    UNDRESS: Object.freeze([
      { enough: ["59ca38", "59ca88"], need: "59c994" },
      { enough: ["59cb54", "59cbc8"], need: "59cac8" },
      { enough: ["59cc98", "59cce4"], need: "59cc24" },
      { enough: ["59cd68", "59cd94", "59cde0"], need: "59cd24" },
      { enough: ["59ceec", "59cf3c"], need: "59ce78" },
      { enough: ["59cf80", "59cfd0"], need: "59cd24" },
      { enough: ["59d058", "59d0a0", "59d0e8"], need: "59d018" },
      { enough: ["59d1ac", "59d1dc", "59d234"], need: "59d154" },
      { enough: ["59d304", "59d384", "59d3b4"], need: "59d290" },
    ]),
    UNDRESS_FINAL: Object.freeze([
      "59d414", "59d46c", "59d4b0", "59d550", "59d5c8", "59d600", "59d66c", "59d6f8",
    ]),
    POST_UNDRESS: Object.freeze(["59d7a4", "59d840", "59d8a4", "59d8f8", "59d960"]),
    IDLE: Object.freeze([
      "59db74", "59dc20", "59dcc4", "59dd78", "59de10", "59deb0", "59df7c",
      "59e044", "59e0c0", "59e17c", "59e23c", "59e310", "59e3f8",
    ]),
  });

  /** BlitzMax RNG recovered from FUN_004899b4; seed is timeGetTime() at startup. */
  function createBlitzRng(seed) {
    let state = (Number(seed) >>> 0) & 0x7fffffff;
    if (state === 0 || state === 0x7fffffff) state = 0x1234;
    const next = () => {
      const q = Math.trunc(state / 0xadc8);
      const r = state - q * 0xadc8;
      let value = (r * 0xbc8f - q * 0xd47) | 0;
      if (value < 0) value += 0x7fffffff;
      state = value >>> 0;
      return state;
    };
    return function () {
      const first = next() & 0x1ffffffc;
      const second = next() & 0x1ffffff8;
      // _DAT_004b11d0 = 0x08000000, _DAT_004b11d8 = 0x20000000
      return (second / 0x08000000 + first) / 0x20000000;
    };
  }

  function defaultRng() {
    const now = typeof performance !== "undefined" ? performance.timeOrigin + performance.now() : Date.now();
    return createBlitzRng(Math.floor(now));
  }

  function rand01(rng) {
    const v = (rng || defaultRng())();
    return Math.min(0.999999999, Math.max(0.000000001, v));
  }

  /** FUN_00489a8a: returns uniform real between min and max regardless of argument order. */
  function blitzRnd(a, b, rng) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return lo + (hi - lo) * rand01(rng);
  }

  /** FUN_00489ae3 integer Random(high, low): inclusive bounds. Native call order is (high, low). */
  function blitzRandInt(high, low, rng) {
    const lo = Math.min(high, low), hi = Math.max(high, low);
    return Math.min(hi, Math.trunc(lo + (hi - lo + 1) * rand01(rng)));
  }

  /** 0x4ac4eb: five pieces 11..15 placed on unique random cells using rejection sampling. */
  function createPuzzle(rng) {
    const random = rng || defaultRng();
    const trueBoard = new Array(SIZE * SIZE).fill(-1);
    const guessBoard = new Array(SIZE * SIZE).fill(-1);
    let pieceIndex = 0;
    while (pieceIndex < DEFAULTS.pieces) {
      const col = blitzRandInt(8, 1, random) - 1;
      const row = blitzRandInt(8, 1, random) - 1;
      const idx = col * SIZE + row;
      if (trueBoard[idx] === -1) {
        trueBoard[idx] = PIECE.KNIGHT + pieceIndex; // 11..15
        pieceIndex += 1;
      }
    }
    return { trueBoard, guessBoard, armed: false, pendingReveal: null };
  }

  const KNIGHT_STEPS = Object.freeze([
    [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
  ]);
  const KING_STEPS = Object.freeze([
    [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
  ]);
  const ORTHO_DIRS = Object.freeze([[-1, 0], [1, 0], [0, -1], [0, 1]]);
  const DIAG_DIRS = Object.freeze([[-1, -1], [-1, 1], [1, -1], [1, 1]]);

  /**
   * 0x4ac9ac: count how many hidden pieces attack square (col,row).
   * Knights jump; king checks its 8 neighbours; rook/queen rays along
   * orthogonal axes; bishop/queen rays along diagonals. Any piece (>10)
   * blocks further line-of-fire; revealed clue numbers (0..5) and empty
   * cells (-1) never block.
   */
  function countAttackers(board, col, row) {
    let count = 0;
    const at = (c, r) => (c >= 0 && c < SIZE && r >= 0 && r < SIZE ? board[c * SIZE + r] : -1);

    for (const [dx, dy] of KNIGHT_STEPS) {
      if (at(col + dx, row + dy) === PIECE.KNIGHT) count += 1;
    }
    for (const [dx, dy] of KING_STEPS) {
      if (at(col + dx, row + dy) === PIECE.KING) count += 1;
    }
    for (const [dx, dy] of ORTHO_DIRS) {
      let c = col + dx, r = row + dy;
      while (c >= 0 && c < SIZE && r >= 0 && r < SIZE) {
        const v = at(c, r);
        if (v === PIECE.ROOK || v === PIECE.QUEEN) { count += 1; break; }
        if (v > 10) break; // any piece blocks the ray
        c += dx; r += dy;
      }
    }
    for (const [dx, dy] of DIAG_DIRS) {
      let c = col + dx, r = row + dy;
      while (c >= 0 && c < SIZE && r >= 0 && r < SIZE) {
        const v = at(c, r);
        if (v === PIECE.BISHOP || v === PIECE.QUEEN) { count += 1; break; }
        if (v > 10) break;
        c += dx; r += dy;
      }
    }
    return count;
  }

  /** Cell under client (x,y) inside the 8x8 grid, or null. Mirrors 0x4abb93 bounds. */
  function boardCellAt(x, y) {
    const dx = x - BOARD.originX;
    const dy = y - BOARD.originY;
    if (!(dx >= 0 && dy >= 0 && dx < BOARD.hitW && dy < BOARD.hitH)) return null;
    const col = Math.floor(dx / BOARD.cellW);
    const row = Math.floor(dy / BOARD.cellH);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return null;
    return { col, row, index: col * SIZE + row };
  }

  function insideCheckButton(x, y) {
    // 0x119 < x < 0x1e3 and 0x1e1 < y < 0x201 (strict inequalities in source).
    return x > 281 && x < 483 && y > 481 && y < 513;
  }

  function wrapGuessForward(value) {
    let next = value + 1;
    if (next === 5) next = -1;
    return next;
  }

  function wrapGuessBackward(value) {
    let next = value - 1;
    if (next === -2) next = 4;
    return next;
  }

  /** 0x4ac138: every hidden piece cell (>10) must be guessed as code-11. */
  function verifyPuzzle(puzzle) {
    for (let i = 0; i < puzzle.trueBoard.length; i += 1) {
      if (puzzle.trueBoard[i] > 10 && puzzle.guessBoard[i] + 11 !== puzzle.trueBoard[i]) return 0;
    }
    return 1;
  }

  /**
   * Original 38-char wrap (0x4adac9): split at the first space at or after
   * character index 38, repeat while length > 38.
   */
  function wrapText(text, limit) {
    const max = limit || DEFAULTS.wrapWidth;
    let rest = String(text == null ? "" : text).replace(/\r\n?/g, "\n");
    if (max <= 0) return rest;
    const out = [];
    for (const paragraph of rest.split("\n")) {
      let s = paragraph;
      while (s.length > max) {
        const pos = s.indexOf(" ", max);
        if (pos < 0) {
          let cut = s.length;
          for (let i = max - 1; i >= 0; i -= 1) {
            if (s[i] === " ") { cut = i; break; }
          }
          if (cut < max) { out.push(s.slice(0, cut)); s = s.slice(cut + 1); }
          else { out.push(s); s = ""; break; }
        } else {
          out.push(s.slice(0, pos));
          s = s.slice(pos + 1);
        }
      }
      out.push(s);
    }
    return out.join("\n");
  }

  function createGame(options) {
    const config = Object.assign({}, DEFAULTS, (options || {}).config);
    const rng = (options || {}).rng || defaultRng();
    const state = {
      points: 0,          // DAT_0059a180
      stage: 0,           // *(int *)(PTR_DAT_00599eec + 8), 0..9
      puzzle: null,       // { trueBoard, guessBoard, armed, pendingReveal }
      exited: false,
    };

    function addPlayPoints() {
      state.points += config.startPoints; // DAT_0059a184 = 8
      return state.points;
    }

    function startPuzzle() {
      state.puzzle = createPuzzle(rng);
      state.puzzle.armed = false;
      return state.puzzle;
    }

    /**
     * 0x4abb93 left mouse branch. Returns an action for the UI:
     *   reveal / guess / arm / verify / none
     * On reveal the cell value is committed later by finishReveal() after
     * the 11-frame fade-in, matching 0x4ac379 -> store order in the binary.
     */
    function leftClick(x, y) {
      const puzzle = state.puzzle;
      if (!puzzle) return { kind: "none" };
      const cell = boardCellAt(x, y);
      if (cell) {
        const val = puzzle.trueBoard[cell.index];
        if (val === -1) {
          const value = countAttackers(puzzle.trueBoard, cell.col, cell.row);
          state.points -= config.revealCost;
          puzzle.pendingReveal = { col: cell.col, row: cell.row, index: cell.index, value };
          puzzle.armed = false; // the same click is outside the check button
          return { kind: "reveal", col: cell.col, row: cell.row, value };
        }
        if (val > 10) {
          puzzle.guessBoard[cell.index] = wrapGuessForward(puzzle.guessBoard[cell.index]);
          puzzle.armed = false;
          return { kind: "guess", col: cell.col, row: cell.row, guess: puzzle.guessBoard[cell.index] };
        }
        puzzle.armed = false;
        return { kind: "none" };
      }
      if (insideCheckButton(x, y)) {
        if (puzzle.armed) {
          puzzle.armed = false;
          return { kind: "verify", result: verifyPuzzle(puzzle) };
        }
        puzzle.armed = true;
        return { kind: "arm" };
      }
      puzzle.armed = false;
      return { kind: "none" };
    }

    /** Commit the pending reveal after the fade-in animation finishes. */
    function finishReveal() {
      const puzzle = state.puzzle;
      if (!puzzle || !puzzle.pendingReveal) return null;
      const pending = puzzle.pendingReveal;
      puzzle.trueBoard[pending.index] = pending.value;
      puzzle.pendingReveal = null;
      return pending;
    }

    /** 0x4abb93 right mouse branch: decrement guess (-1 wraps to 4), always disarm check. */
    function rightClick(x, y) {
      const puzzle = state.puzzle;
      if (!puzzle) return { kind: "none" };
      const cell = boardCellAt(x, y);
      let action = { kind: "none" };
      if (cell && puzzle.trueBoard[cell.index] > 10) {
        puzzle.guessBoard[cell.index] = wrapGuessBackward(puzzle.guessBoard[cell.index]);
        action = { kind: "guess", col: cell.col, row: cell.row, guess: puzzle.guessBoard[cell.index] };
      }
      puzzle.armed = false;
      return action;
    }

    /** Called after the verify overlay is dismissed: wrong answer costs 10 points. */
    function finishPuzzle(result) {
      if (!state.puzzle) return { points: state.points, ok: result === 1 };
      state.puzzle.armed = false;
      if (result !== 1) state.points -= config.wrongPenalty; // 0x4a939c subtracts DAT_0059a18c=10
      state.puzzle = null;
      return { points: state.points, ok: result === 1 };
    }

    /** 0x4ab554: return the full dialogue plan for clicking «Раздеть». */
    function planUndress() {
      const common = TEXT.UNDRESS_OPEN.slice();
      const stage = state.stage;
      if (stage >= config.stageCount - 1) {
        return {
          kind: "final",
          stageFrom: stage,
          stageTo: stage,
          randomAfter: true,
          lines: common.concat(TEXT.UNDRESS_FINAL),
          cost: 0,
        };
      }
      const cost = STAGE_COSTS[stage];
      const entry = TEXT.UNDRESS[stage];
      if (state.points < cost) {
        return {
          kind: "insufficient",
          stageFrom: stage,
          stageTo: stage,
          randomAfter: false,
          lines: common.concat([entry.need]),
          cost,
        };
      }
      state.points -= cost;
      return {
        kind: "advance",
        stageFrom: stage,
        stageTo: stage + 1,
        randomAfter: true,
        lines: common.concat(entry.enough),
        cost,
      };
    }

    function setStage(next) {
      state.stage = Math.max(0, Math.min(config.stageCount - 1, next | 0));
      return state.stage;
    }

    /** The 5 random post-undress lines selected by Random(5,1). */
    function randomPostKey() {
      const choice = blitzRandInt(5, 1, rng); // 1..5
      return TEXT.POST_UNDRESS[choice - 1];
    }

    /** 0x4ade5d idle taunt selected by Random(13,1). */
    function randomIdleKey() {
      const choice = blitzRandInt(13, 1, rng); // 1..13
      return TEXT.IDLE[choice - 1];
    }

    function nextIdleDelay() {
      return 5000 + blitzRandInt(10000, 1, rng);
    }

    function exit() {
      state.exited = true;
      return state.exited;
    }

    return {
      state, config, rng,
      addPlayPoints, startPuzzle, leftClick, finishReveal, rightClick, finishPuzzle, verifyPuzzle,
      planUndress, setStage, randomPostKey, randomIdleKey, nextIdleDelay, exit,
    };
  }

  return {
    DEFAULTS, PIECE, PIECE_ORDER, PIECE_FILES, NUMBER_FILES, BOARD, STAGE_COSTS, TEXT,
    createBlitzRng, blitzRnd, blitzRandInt, rand01, createPuzzle, createGame,
    countAttackers, boardCellAt, insideCheckButton, wrapGuessForward, wrapGuessBackward,
    verifyPuzzle, wrapText,
  };
});
