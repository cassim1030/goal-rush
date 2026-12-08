// GOAL RUSH — match state, physics, team AI and the goal/kickoff flow.
// Top-down 3v3 (+goalie) street soccer: you control the blue player nearest
// the ball, the red team is AI, walls keep the ball in play so the action
// never stops for a throw-in.
'use strict';

GR.world = {
  phase: 'title', // title | countdown | kickoff | play | goal | end
  paused: false,
  clock: GR.MATCH_SECONDS,
  score: { blue: 0, red: 0 },
  goldenGoal: false,
  winner: null,
  players: [],
  ball: null,
  particles: [],
  floats: [],
  controlled: null,
  charge: 0,
  chargeMax: 0.6,
  shake: 0,
  bannerTimer: 0,
  phaseTimer: 0,
  countdownStep: 3,
  stats: { shotsBlue: 0, shotsRed: 0, savesBlue: 0, savesRed: 0 },
  time: 0,
  rng: GR.makeRng(20261208),
  murmurTimer: 0,

  // ---- setup ---------------------------------------------------------------
  makePlayer: function makePlayer(team, role, num, x, y) {
    return {
      team, role, num, x, y, vx: 0, vy: 0,
      home: { x, y },
      speed: role === 'goalie' ? GR.GOALIE_SPEED : GR.PLAYER_SPEED,
      stamina: 1, kickCd: 0, diveCd: 0, hasBall: false,
      face: team === 'blue' ? 1 : -1, // which way the player is facing
      aiTimer: Math.random() * 2, passTimer: 2 + Math.random() * 3,
    };
  },

  formation: function formation(team) {
    const P = GR.PITCH, cy = P.y + P.h / 2;
    if (team === 'blue') {
      return [
        this.makePlayer('blue', 'goalie', 1, P.x + 34, cy),
        this.makePlayer('blue', 'field', 4, P.x + 300, cy - 150),
        this.makePlayer('blue', 'field', 7, P.x + 300, cy + 150),
        this.makePlayer('blue', 'field', 10, P.x + 540, cy),
      ];
    }
    return [
      this.makePlayer('red', 'goalie', 1, P.x + P.w - 34, cy),
      this.makePlayer('red', 'field', 4, P.x + P.w - 300, cy - 150),
      this.makePlayer('red', 'field', 7, P.x + P.w - 300, cy + 150),
      this.makePlayer('red', 'field', 10, P.x + P.w - 540, cy),
    ];
  },

  resetMatch: function resetMatch() {
    this.score = { blue: 0, red: 0 };
    this.clock = GR.MATCH_SECONDS;
    this.goldenGoal = false;
    this.winner = null;
    this.stats = { shotsBlue: 0, shotsRed: 0, savesBlue: 0, savesRed: 0 };
    this.particles = [];
    this.floats = [];
    this.charge = 0;
    this.shake = 0;
    this.players = this.formation('blue').concat(this.formation('red'));
    this.ball = { x: GR.PITCH.x + GR.PITCH.w / 2, y: GR.PITCH.y + GR.PITCH.h / 2, vx: 0, vy: 0, trail: [], lastTouch: null };
    this.pickControlled();
  },

  startMatch: function startMatch() {
    this.resetMatch();
    this.phase = 'countdown';
    this.phaseTimer = 0;
    this.countdownStep = 3;
  },

  kickoff: function kickoff(teamWithBall) {
    // Back to formation; the team that conceded gets the ball at centre.
    const keepScore = this.score, keepClock = this.clock, keepStats = this.stats;
    this.resetMatch();
    this.score = keepScore; this.clock = keepClock; this.stats = keepStats;
    this.phase = 'kickoff';
    this.phaseTimer = 0;
    const taker = this.players.find((p) => p.team === teamWithBall && p.role === 'field' && p.num === 10);
    if (taker) { taker.x = this.ball.x + (teamWithBall === 'blue' ? -28 : 28); taker.y = this.ball.y; }
    this.pickControlled();
  },

  pickControlled: function pickControlled() {
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'blue' || p.role !== 'field') continue;
      const d = GR.dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    this.controlled = best;
  },

  // ---- helpers ---------------------------------------------------------------
  goalCenter: function goalCenter(team) {
    // The goal a team attacks: blue attacks right, red attacks left.
    const P = GR.PITCH, cy = P.y + P.h / 2;
    return team === 'blue'
      ? { x: P.x + P.w, y: cy }
      : { x: P.x, y: cy };
  },
  ownGoalCenter: function ownGoalCenter(team) {
    const P = GR.PITCH, cy = P.y + P.h / 2;
    return team === 'blue' ? { x: P.x, y: cy } : { x: P.x + P.w, y: cy };
  },
  mouthTop: function mouthTop() { return GR.PITCH.y + GR.PITCH.h / 2 - GR.GOAL_MOUTH / 2; },
  mouthBottom: function mouthBottom() { return GR.PITCH.y + GR.PITCH.h / 2 + GR.GOAL_MOUTH / 2; },

  nearestToBall: function nearestToBall(team, role) {
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team) continue;
      if (role && p.role !== role) continue;
      const d = GR.dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  },

  spawnConfetti: function spawnConfetti(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 120 + this.rng() * 320;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        life: 0, maxLife: 0.9 + this.rng() * 0.9, size: 4 + this.rng() * 6,
        color: colors[Math.floor(this.rng() * colors.length)],
        grav: 420, shape: this.rng() < 0.5 ? 'rect' : 'circle',
      });
    }
  },

  spawnDust: function spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (this.rng() - 0.5) * 14, y: y + (this.rng() - 0.5) * 14,
        vx: (this.rng() - 0.5) * 60, vy: -20 - this.rng() * 40,
        life: 0, maxLife: 0.35 + this.rng() * 0.25, size: 3 + this.rng() * 4,
        color: 'rgba(255,255,255,0.7)', grav: -30, shape: 'circle',
      });
    }
  },

  addFloat: function addFloat(x, y, text, color, size) {
    this.floats.push({ x, y, text, color: color || '#ffffff', size: size || 26, life: 0, maxLife: 1.1 });
  },

  // ---- shooting / passing ----------------------------------------------------
  shoot: function shoot(player, power, aimY) {
    const target = this.goalCenter(player.team);
    const ay = aimY !== undefined ? aimY : target.y;
    const dir = GR.norm(target.x - player.x, ay - player.y);
    const speed = GR.SHOT_BASE + (GR.SHOT_MAX - GR.SHOT_BASE) * power;
    this.ball.vx = dir.x * speed;
    this.ball.vy = dir.y * speed;
    this.ball.lastTouch = player;
    if (player.team === 'blue') this.stats.shotsBlue++;
    else this.stats.shotsRed++;
    GR.audio.kick(0.4 + 0.6 * power);
    this.spawnDust(this.ball.x, this.ball.y, 6);
    this.shake = Math.max(this.shake, 3 + 5 * power);
  },

  passBall: function passBall(player, tx, ty) {
    // Aim assist: pick the teammate best aligned with the click direction.
    const dir = GR.norm(tx - player.x, ty - player.y);
    let best = null, bestScore = -Infinity;
    for (const p of this.players) {
      if (p.team !== player.team || p === player) continue;
      const d = GR.dist(player.x, player.y, p.x, p.y);
      if (d < 40 || d > 560) continue;
      const toMate = GR.norm(p.x - player.x, p.y - player.y);
      const align = dir.x * toMate.x + dir.y * toMate.y;
      const score = align * 2 - d / 560;
      if (align > 0.35 && score > bestScore) { bestScore = score; best = p; }
    }
    let gx = tx, gy = ty;
    if (best) { gx = best.x + best.vx * 0.25; gy = best.y + best.vy * 0.25; }
    const aim = GR.norm(gx - player.x, gy - player.y);
    this.ball.vx = aim.x * GR.PASS_SPEED;
    this.ball.vy = aim.y * GR.PASS_SPEED;
    this.ball.lastTouch = player;
    GR.audio.pass();
    this.spawnDust(this.ball.x, this.ball.y, 4);
    if (best) this.addFloat(best.x, best.y - 30, '傳球!', '#93c5fd', 18);
  },

  // ---- goals / end ------------------------------------------------------------
  onGoal: function onGoal(team) {
    this.score[team]++;
    this.phase = 'goal';
    this.bannerTimer = GR.GOAL_BANNER_MS / 1000;
    this.phaseTimer = 0;
    this.charge = 0;
    const goal = this.goalCenter(team);
    this.spawnConfetti(goal.x, goal.y, 90, ['#facc15', '#ffffff', GR.TEAMS[team].main, '#fb923c']);
    this.shake = 12;
    GR.audio.goalHorn();
    if (this.score[team] >= GR.WIN_SCORE || (this.goldenGoal && this.score.blue !== this.score.red)) {
      // Win decided now; let the banner play, then end.
      this.winner = team;
    }
  },

  endMatch: function endMatch() {
    this.phase = 'end';
    this.phaseTimer = 0;
    this.winner = this.score.blue > this.score.red ? 'blue'
      : this.score.red > this.score.blue ? 'red' : 'draw';
    GR.audio.whistle(3);
    if (this.winner === 'blue') {
      this.spawnConfetti(GR.W / 2, 200, 120, ['#facc15', '#ffffff', '#2563eb', '#93c5fd']);
      GR.audio.cheer();
    }
  },

  // ---- per-frame update ---------------------------------------------------------
  update: function update(dt, input) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 22);
    this.updateParticles(dt);
    for (const f of this.floats) f.life += dt;
    this.floats = this.floats.filter((f) => f.life < f.maxLife);

    if (this.phase === 'title') { this.updateTitle(dt); return; }
    if (this.phase === 'countdown') {
      this.phaseTimer += dt;
      const step = 3 - Math.floor(this.phaseTimer / 0.6);
      this.countdownStep = Math.max(1, step);
      if (this.phaseTimer >= 1.8) {
        this.phase = 'play';
        this.phaseTimer = 0;
        GR.audio.whistle(1);
      }
      return;
    }
    if (this.phase === 'kickoff') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= GR.KICKOFF_MS / 1000) { this.phase = 'play'; this.phaseTimer = 0; }
      return;
    }
    if (this.phase === 'goal') {
      this.bannerTimer -= dt;
      this.updateBall(dt);
      if (this.bannerTimer <= 0) {
        if (this.winner) { this.endMatch(); return; }
        // The team that conceded kicks off.
        this.kickoff(this.lastScorer === 'blue' ? 'red' : 'blue');
      }
      return;
    }
    if (this.phase === 'end') { this.phaseTimer += dt; this.updateBall(dt); return; }
    if (this.phase !== 'play') return;

    // Clock.
    if (!this.goldenGoal) {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.clock = 0;
        if (this.score.blue !== this.score.red) { this.endMatch(); return; }
        this.goldenGoal = true;
        this.addFloat(GR.W / 2, 320, '黃金進球！下一球獲勝', '#facc15', 34);
        GR.audio.whistle(2);
      }
    }
    this.murmurTimer += dt;
    if (this.murmurTimer > 1) { this.murmurTimer = 0; GR.audio.crowdMurmur(); }

    // Edge-triggered keys.
    const pressed = input.takePressed();
    for (const code of pressed) {
      if (code === 'Tab') { this.cycleControlled(); }
    }
    const clicks = input.takeClicks();
    for (const c of clicks) {
      if (this.controlled && GR.dist(this.controlled.x, this.controlled.y, this.ball.x, this.ball.y) < 70) {
        this.passBall(this.controlled, c.x, c.y);
      }
    }

    // Controlled player movement + charge shot.
    const me = this.controlled;
    if (me) {
      const mv = input.moveVector();
      const sprint = input.sprinting() && me.stamina > 0.05;
      const speed = me.speed * (sprint ? GR.SPRINT_MULT : 1);
      me.vx = mv.x * speed;
      me.vy = mv.y * speed;
      if (sprint && (mv.x !== 0 || mv.y !== 0)) me.stamina = Math.max(0, me.stamina - dt * 0.45);
      else me.stamina = Math.min(1, me.stamina + dt * 0.25);
      if (mv.x !== 0) me.face = mv.x > 0 ? 1 : -1;

      const nearBall = GR.dist(me.x, me.y, this.ball.x, this.ball.y) < 46;
      if (input.charging() && nearBall) {
        this.charge = Math.min(1, this.charge + dt / this.chargeMax);
      } else if (this.charge > 0.12 && nearBall) {
        // Release a charged shot only while the ball is still at your feet:
        // if a defender stole it mid-charge, the shot is lost, not teleported.
        const aimY = input.mouse.inside
          ? GR.clamp(input.mouse.y, this.mouthTop() + 24, this.mouthBottom() - 24)
          : undefined;
        this.shoot(me, this.charge, aimY);
        this.charge = 0;
      } else {
        this.charge = 0;
      }
    }

    // AI for everyone else.
    for (const p of this.players) {
      if (p === this.controlled) continue;
      this.updateAI(p, dt);
    }

    // Re-pick the controlled player when another blue is clearly closer.
    if (me) {
      const near = this.nearestToBall('blue', 'field');
      if (near && near !== me && GR.dist(near.x, near.y, this.ball.x, this.ball.y) + 26 < GR.dist(me.x, me.y, this.ball.x, this.ball.y)) {
        this.controlled = near;
      }
    }

    this.updatePlayers(dt);
    this.updateBall(dt);
    this.checkGoal();
  },

  cycleControlled: function cycleControlled() {
    const fields = this.players.filter((p) => p.team === 'blue' && p.role === 'field');
    fields.sort((a, b) => GR.dist(a.x, a.y, this.ball.x, this.ball.y) - GR.dist(b.x, b.y, this.ball.x, this.ball.y));
    const idx = fields.indexOf(this.controlled);
    this.controlled = fields[(idx + 1) % fields.length] || fields[0];
  },

  updateTitle: function updateTitle(dt) {
    // Idle drift on the title screen so it feels alive.
    for (const p of this.players) {
      p.x = p.home.x + Math.sin(this.time * 0.7 + p.num) * 8;
      p.y = p.home.y + Math.cos(this.time * 0.9 + p.num * 2) * 6;
    }
    this.ball.x = GR.PITCH.x + GR.PITCH.w / 2 + Math.sin(this.time * 1.4) * 30;
    this.ball.y = GR.PITCH.y + GR.PITCH.h / 2 + Math.cos(this.time * 1.1) * 18;
  },

  updateAI: function updateAI(p, dt) {
    const P = GR.PITCH, cy = P.y + P.h / 2;
    const ball = this.ball;
    const dBall = GR.dist(p.x, p.y, ball.x, ball.y);
    const ballSpeed = GR.len(ball.vx, ball.vy);

    if (p.role === 'goalie') {
      // Track the ball along the mouth; dive when a fast ball comes close.
      // Deliberately a step slower than a shot: a well-placed corner shot
      // from close range beats the keeper, a central shot does not.
      const gx = p.team === 'blue' ? P.x + 34 : P.x + P.w - 34;
      const ty = GR.clamp(ball.y, this.mouthTop() + 10, this.mouthBottom() - 10);
      const attackDir = p.team === 'blue' ? 1 : -1;
      const incoming = p.team === 'blue' ? ball.vx < -380 : ball.vx > 380;
      const threat = incoming && dBall < 170;
      const ballFast = ballSpeed > 500;
      p.diveCd = Math.max(0, p.diveCd - dt);
      if (threat && p.diveCd <= 0) {
        p.vx = attackDir * 260; p.vy = GR.clamp((ball.y - p.y) * 6, -280, 280);
        p.diveCd = 2.2;
      } else {
        const dx = gx - p.x, dy = ty - p.y;
        const d = GR.len(dx, dy);
        // Late reaction to powerful shots: the keeper is slower to move.
        const sp = Math.min(p.speed * (ballFast && incoming ? 0.55 : 1), d * 5);
        p.vx = d > 2 ? (dx / d) * sp : 0;
        p.vy = d > 2 ? (dy / d) * sp : 0;
      }
      return;
    }

    // Field AI.
    const myGoal = this.ownGoalCenter(p.team);
    const theirGoal = this.goalCenter(p.team);
    const nearestMate = this.nearestToBall(p.team, 'field');
    const iAmNearest = nearestMate === p;
    const hasBall = dBall < 34 && ballSpeed < 300;
    p.aiTimer -= dt;
    p.passTimer -= dt;

    if (p.team === 'red') {
      if (iAmNearest) {
        if (hasBall) {
          // Dribble at the blue goal; shoot when in range.
          const dGoal = GR.dist(ball.x, ball.y, theirGoal.x, theirGoal.y);
          if (dGoal < 300 || p.aiTimer <= 0) {
            const aimY = cy + (this.rng() - 0.5) * (GR.GOAL_MOUTH - 50);
            this.shoot(p, 0.45 + this.rng() * 0.4, aimY);
            p.aiTimer = 1.5 + this.rng();
          } else if (p.passTimer <= 0 && this.rng() < 0.5) {
            const mates = this.players.filter((q) => q.team === 'red' && q.role === 'field' && q !== p);
            const mate = mates[Math.floor(this.rng() * mates.length)];
            if (mate) this.passBall(p, mate.x, mate.y);
            p.passTimer = 3 + this.rng() * 3;
          } else {
            this.seek(p, theirGoal.x, theirGoal.y, p.speed);
          }
        } else {
          // Chase the ball, cutting off its path slightly.
          const lead = 0.18;
          this.seek(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, p.speed);
        }
      } else {
        // Hold a shifted formation spot, pushing up with the ball.
        const shiftX = (ball.x - (P.x + P.w / 2)) * 0.28;
        const tx = GR.clamp(p.home.x + shiftX, P.x + 40, P.x + P.w - 40);
        const ty = GR.clamp(p.home.y + (ball.y - cy) * 0.2, P.y + 30, P.y + P.h - 30);
        this.seek(p, tx, ty, p.speed * 0.8);
      }
    } else {
      // Blue teammates (not controlled): hold shape, support the attack.
      const shiftX = (ball.x - (P.x + P.w / 2)) * 0.3;
      const tx = GR.clamp(p.home.x + shiftX, P.x + 40, P.x + P.w - 40);
      const ty = GR.clamp(p.home.y + (ball.y - cy) * 0.25, P.y + 30, P.y + P.h - 30);
      this.seek(p, tx, ty, p.speed * 0.85);
    }
    if (p.vx !== 0) p.face = p.vx > 0 ? 1 : -1;
    void myGoal;
  },

  seek: function seek(p, tx, ty, speed) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = GR.len(dx, dy);
    if (d < 6) { p.vx = 0; p.vy = 0; return; }
    p.vx = (dx / d) * Math.min(speed, d * 5);
    p.vy = (dy / d) * Math.min(speed, d * 5);
  },

  updatePlayers: function updatePlayers(dt) {
    const P = GR.PITCH;
    for (const p of this.players) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.kickCd = Math.max(0, p.kickCd - dt);
      // Keep players on the pitch (goalies stay near their box).
      p.x = GR.clamp(p.x, P.x + 12, P.x + P.w - 12);
      p.y = GR.clamp(p.y, P.y + 12, P.y + P.h - 12);
      if (p.role === 'goalie') {
        const gx = p.team === 'blue' ? P.x + 34 : P.x + P.w - 34;
        p.x = GR.clamp(p.x, gx - 46, gx + 46);
      }
    }
    // Soft separation so players never stack on one spot.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = GR.len(dx, dy);
        const min = GR.PLAYER_R * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  },

  updateBall: function updateBall(dt) {
    const b = this.ball, P = GR.PITCH;
    // Dribble: a slow ball near a moving player sticks to their feet.
    let owner = null;
    for (const p of this.players) {
      if (GR.dist(p.x, p.y, b.x, b.y) < GR.PLAYER_R + GR.BALL_R + 5) {
        const sp = GR.len(p.vx, p.vy);
        const bSp = GR.len(b.vx, b.vy);
        if (bSp < 320) {
          owner = p;
          const dir = GR.norm(p.vx, p.vy);
          if (sp > 20) {
            b.vx = dir.x * sp * 1.12;
            b.vy = dir.y * sp * 1.12;
          } else if (bSp > 60) {
            b.vx *= 0.86; b.vy *= 0.86;
          }
        }
        // Kick dust when a player first touches a moving ball.
        if (bSp > 200 && p.kickCd <= 0) {
          p.kickCd = 0.25;
          this.spawnDust(b.x, b.y, 3);
        }
      }
    }
    if (owner) b.lastTouch = owner;

    // Goalie save: a fast ball heading for the goal that reaches the keeper
    // is parried away. Shots aimed at the corners, past the keeper's reach,
    // go in — that is the skill of the game.
    for (const p of this.players) {
      if (p.role !== 'goalie') continue;
      const towardGoal = p.team === 'blue' ? b.vx < -380 : b.vx > 380;
      if (towardGoal && GR.dist(p.x, p.y, b.x, b.y) < GR.PLAYER_R + GR.BALL_R - 1 && GR.len(b.vx, b.vy) > 380) {
        const dir = GR.norm(b.x - p.x, b.y - p.y);
        const out = GR.norm(b.x - this.ownGoalCenter(p.team).x, (b.y - (P.y + P.h / 2)) * 1.4);
        b.vx = out.x * 520 + dir.x * 120;
        b.vy = out.y * 520 + dir.y * 120;
        if (p.team === 'blue') this.stats.savesBlue++;
        else this.stats.savesRed++;
        GR.audio.save();
        this.addFloat(p.x, p.y - 34, '撲救!', '#fde68a', 20);
        this.spawnDust(b.x, b.y, 8);
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.exp(-GR.BALL_FRICTION * dt);
    b.vx *= damp; b.vy *= damp;
    const sp = GR.len(b.vx, b.vy);
    if (sp > GR.MAX_BALL_SPEED) { b.vx *= GR.MAX_BALL_SPEED / sp; b.vy *= GR.MAX_BALL_SPEED / sp; }
    if (sp < 4) { b.vx = 0; b.vy = 0; }

    b.trail.unshift({ x: b.x, y: b.y });
    if (b.trail.length > 10) b.trail.pop();

    // Walls: top/bottom and the goal-line outside the mouth bounce.
    if (b.y - GR.BALL_R < P.y) { b.y = P.y + GR.BALL_R; b.vy = Math.abs(b.vy) * 0.55; GR.audio.bounce(); }
    if (b.y + GR.BALL_R > P.y + P.h) { b.y = P.y + P.h - GR.BALL_R; b.vy = -Math.abs(b.vy) * 0.55; GR.audio.bounce(); }
    // Goal posts (small circles at the mouth corners).
    const posts = [
      { x: P.x, y: this.mouthTop() }, { x: P.x, y: this.mouthBottom() },
      { x: P.x + P.w, y: this.mouthTop() }, { x: P.x + P.w, y: this.mouthBottom() },
    ];
    for (const post of posts) {
      const d = GR.dist(b.x, b.y, post.x, post.y);
      const min = GR.BALL_R + GR.POST_R;
      if (d < min && d > 0.01) {
        const nx = (b.x - post.x) / d, ny = (b.y - post.y) / d;
        b.x = post.x + nx * min; b.y = post.y + ny * min;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; b.vx *= 0.7; b.vy *= 0.7; GR.audio.bounce(); }
      }
    }
    // End lines outside the mouth bounce back (street-soccer walls).
    if (b.x - GR.BALL_R < P.x && (b.y < this.mouthTop() || b.y > this.mouthBottom())) {
      b.x = P.x + GR.BALL_R; b.vx = Math.abs(b.vx) * 0.55; GR.audio.bounce();
    }
    if (b.x + GR.BALL_R > P.x + P.w && (b.y < this.mouthTop() || b.y > this.mouthBottom())) {
      b.x = P.x + P.w - GR.BALL_R; b.vx = -Math.abs(b.vx) * 0.55; GR.audio.bounce();
    }
    // Inside the mouth the net catches the ball: it stops just past the line.
    if (b.y > this.mouthTop() && b.y < this.mouthBottom()) {
      if (b.x - GR.BALL_R < P.x - GR.GOAL_DEPTH + 6) {
        b.x = P.x - GR.GOAL_DEPTH + 6 + GR.BALL_R; b.vx = Math.abs(b.vx) * 0.2;
      }
      if (b.x + GR.BALL_R > P.x + P.w + GR.GOAL_DEPTH - 6) {
        b.x = P.x + P.w + GR.GOAL_DEPTH - 6 - GR.BALL_R; b.vx = -Math.abs(b.vx) * 0.2;
      }
    }
  },

  checkGoal: function checkGoal() {
    const b = this.ball, P = GR.PITCH;
    const inMouth = b.y > this.mouthTop() + 4 && b.y < this.mouthBottom() - 4;
    if (!inMouth) return;
    if (b.x - GR.BALL_R < P.x - 4) {
      this.lastScorer = 'red';
      this.onGoal('red');
    } else if (b.x + GR.BALL_R > P.x + P.w + 4) {
      this.lastScorer = 'blue';
      this.onGoal('blue');
    }
  },

  updateParticles: function updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life += dt;
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-1.2 * dt);
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.maxLife);
  },

  // ---- scripted scenes for screenshots (real game states, deterministic) ----
  setupScene: function setupScene(name, seed) {
    this.rng = GR.makeRng(seed || 7);
    this.resetMatch();
    if (name === 'title') {
      this.phase = 'title';
    } else if (name === 'play') {
      this.phase = 'play';
      this.score = { blue: 1, red: 0 };
      this.clock = 67;
      // A live attack: blue #10 dribbling at the red box, red closing in.
      const blue10 = this.players.find((p) => p.team === 'blue' && p.num === 10);
      const red4 = this.players.find((p) => p.team === 'red' && p.num === 4);
      const red7 = this.players.find((p) => p.team === 'red' && p.num === 7);
      const redGk = this.players.find((p) => p.team === 'red' && p.role === 'goalie');
      const P = GR.PITCH, cy = P.y + P.h / 2;
      blue10.x = P.x + P.w - 330; blue10.y = cy - 30;
      blue10.vx = 200; blue10.vy = 10;
      red4.x = P.x + P.w - 260; red4.y = cy - 90;
      red7.x = P.x + P.w - 240; red7.y = cy + 70;
      redGk.x = P.x + P.w - 60; redGk.y = cy + 20;
      this.ball.x = P.x + P.w - 300; this.ball.y = cy - 22;
      this.ball.vx = 190; this.ball.vy = 8;
      this.controlled = blue10;
      this.charge = 0.55;
      this.spawnDust(this.ball.x, this.ball.y, 5);
      // Run a few ticks so the trail and motion look alive.
      for (let i = 0; i < 6; i++) this.updateBall(1 / 60);
    } else if (name === 'goal') {
      this.phase = 'goal';
      this.score = { blue: 2, red: 1 };
      this.clock = 47;
      this.bannerTimer = 1.4;
      this.lastScorer = 'blue';
      const goal = this.goalCenter('blue');
      this.spawnConfetti(goal.x, goal.y, 90, ['#facc15', '#ffffff', '#2563eb', '#fb923c']);
      this.ball.x = goal.x - 10; this.ball.y = goal.y + 10;
      this.shake = 4;
    } else if (name === 'end') {
      this.phase = 'end';
      this.score = { blue: 3, red: 2 };
      this.clock = 0;
      this.winner = 'blue';
      this.stats = { shotsBlue: 9, shotsRed: 6, savesBlue: 3, savesRed: 2 };
      this.spawnConfetti(GR.W / 2, 200, 120, ['#facc15', '#ffffff', '#2563eb', '#93c5fd']);
      this.ball.x = GR.PITCH.x + GR.PITCH.w / 2; this.ball.y = GR.PITCH.y + GR.PITCH.h / 2;
    }
    return this.phase;
  },
};

// Backwards-compatible alias used by the goal flow.
GR.world.lastScorer = null;
