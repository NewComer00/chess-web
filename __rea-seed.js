/* Static GitHub Pages stand-in for the local dev server's /__rea-seed.js
   (BlitzMax timeGetTime() analogue): seed the game RNG once per page load. */
window.__REA_BLITZ_SEED__ = Math.floor(performance.timeOrigin + performance.now()) & 0x7fffffff;
