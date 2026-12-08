// GOAL RUSH 閃電足球 — shared constants and tiny helpers.
// One global namespace (GR) so the classic scripts below can share state
// without a build step or any network request.
'use strict';

const GR = {};

// Canvas and pitch geometry (canvas is 1280x720, HUD bar on top).
GR.W = 1280;
GR.H = 720;
GR.HUD_H = 64;
GR.PITCH = { x: 40, y: 92, w: 1200, h: 596 }; // left, top, width, height
GR.GOAL_MOUTH = 190;   // goal mouth height
GR.GOAL_DEPTH = 30;    // how far the net sticks out past the line
GR.POST_R = 7;

// Match rules.
GR.MATCH_SECONDS = 120;   // 2:00 a match
GR.WIN_SCORE = 5;         // first to 5 ends the match at once
GR.GOAL_BANNER_MS = 2200; // how long the GOAL! banner stays up
GR.KICKOFF_MS = 900;      // pause before play resumes after a kickoff

// Teams: blue (you, attack right) vs red (AI, attack left).
GR.TEAMS = {
  blue: { name: '藍鯊隊', short: '藍鯊', main: '#2563eb', dark: '#1e40af', light: '#93c5fd', goalie: '#0ea5e9' },
  red:  { name: '紅狐隊', short: '紅狐', main: '#dc2626', dark: '#991b1b', light: '#fca5a5', goalie: '#f97316' },
};

// Movement / ball physics (units are pixels and seconds).
GR.PLAYER_SPEED = 235;
GR.SPRINT_MULT = 1.45;
GR.GOALIE_SPEED = 185;
GR.PLAYER_R = 17;
GR.BALL_R = 10;
GR.BALL_FRICTION = 0.62;  // per-second damping of ball velocity
GR.SHOT_BASE = 520;
GR.SHOT_MAX = 780;
GR.PASS_SPEED = 430;
GR.MAX_BALL_SPEED = 980;

// Deterministic RNG (mulberry32) so screenshot scenes reproduce exactly.
GR.makeRng = function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Small math helpers used by world.js and render.js.
GR.clamp = function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
GR.dist = function dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
GR.len = function len(x, y) { return Math.sqrt(x * x + y * y); };
GR.norm = function norm(x, y) {
  const l = GR.len(x, y);
  return l < 0.0001 ? { x: 0, y: 0 } : { x: x / l, y: y / l };
};
GR.formatClock = function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
};
