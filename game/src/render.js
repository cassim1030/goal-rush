// GOAL RUSH — all drawing: pitch, goals, players, ball, HUD, banners and
// particles. Pure canvas 2D, no image assets, so the game needs no network.
'use strict';

GR.render = {
  draw: function draw(ctx, world, input) {
    ctx.save();
    if (world.shake > 0.3) {
      ctx.translate((world.rng() - 0.5) * world.shake, (world.rng() - 0.5) * world.shake);
    }
    this.drawStands(ctx, world);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, world);
    this.drawBall(ctx, world);
    this.drawParticles(ctx, world);
    this.drawFloats(ctx, world);
    ctx.restore();
    this.drawHUD(ctx, world, input);
    if (world.phase === 'title') this.drawTitle(ctx, world);
    else if (world.phase === 'countdown') this.drawCountdown(ctx, world);
    else if (world.phase === 'kickoff') this.drawKickoff(ctx, world);
    else if (world.phase === 'goal') this.drawGoalBanner(ctx, world);
    else if (world.phase === 'end') this.drawEnd(ctx, world);
    if (world.paused && world.phase === 'play') this.drawPaused(ctx);
  },

  // ---- background ------------------------------------------------------------
  drawStands: function drawStands(ctx, world) {
    // Crowd stands: a dark band above the pitch with dotted spectators.
    const P = GR.PITCH;
    ctx.fillStyle = '#0b3d1e';
    ctx.fillRect(0, 0, GR.W, P.y);
    ctx.fillStyle = '#123f27';
    ctx.fillRect(0, P.y - 14, GR.W, 14);
    const rng = GR.makeRng(99);
    for (let i = 0; i < 340; i++) {
      const x = rng() * GR.W;
      const y = 8 + rng() * (P.y - 26);
      const cols = ['#f87171', '#fbbf24', '#60a5fa', '#f9fafb', '#34d399', '#f472b6'];
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      const jump = world.phase === 'goal' && rng() < 0.5 ? -3 : 0;
      ctx.fillRect(x, y + jump, 4, 4);
    }
    // Floodlight glow in the corners.
    const grad = ctx.createRadialGradient(60, 10, 4, 60, 10, 180);
    grad.addColorStop(0, 'rgba(255,255,220,0.25)');
    grad.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 260, 140);
    const grad2 = ctx.createRadialGradient(GR.W - 60, 10, 4, GR.W - 60, 10, 180);
    grad2.addColorStop(0, 'rgba(255,255,220,0.25)');
    grad2.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = grad2;
    ctx.fillRect(GR.W - 260, 0, 260, 140);
  },

  drawPitch: function drawPitch(ctx) {
    const P = GR.PITCH, cy = P.y + P.h / 2;
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2b9e4b' : '#278a41';
      ctx.fillRect(P.x + (P.w / stripes) * i, P.y, P.w / stripes + 1, P.h);
    }
    // Border and lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.beginPath();
    ctx.moveTo(P.x + P.w / 2, P.y);
    ctx.lineTo(P.x + P.w / 2, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(P.x, cy - 130, 130, 260);
    ctx.strokeRect(P.x + P.w - 130, cy - 130, 130, 260);
    ctx.strokeRect(P.x, cy - 70, 52, 140);
    ctx.strokeRect(P.x + P.w - 52, cy - 70, 52, 140);
    // Penalty spots and corner arcs.
    ctx.beginPath(); ctx.arc(P.x + 92, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(P.x + P.w - 92, cy, 4, 0, Math.PI * 2); ctx.fill();
    for (const [cx, cy2, a0] of [[P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2], [P.x, P.y + P.h, -Math.PI / 2], [P.x + P.w, P.y + P.h, Math.PI]]) {
      ctx.beginPath();
      ctx.arc(cx, cy2, 22, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  },

  drawGoals: function drawGoals(ctx) {
    const P = GR.PITCH, top = P.y + P.h / 2 - GR.GOAL_MOUTH / 2, bot = top + GR.GOAL_MOUTH;
    for (const side of ['left', 'right']) {
      const x0 = side === 'left' ? P.x : P.x + P.w;
      const dir = side === 'left' ? -1 : 1;
      // Net: light grid fading into the dark.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x0, x0 + dir * GR.GOAL_DEPTH), top, GR.GOAL_DEPTH, GR.GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let y = top + 16; y < bot; y += 16) {
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + dir * GR.GOAL_DEPTH, y); ctx.stroke();
      }
      for (let d = 8; d < GR.GOAL_DEPTH; d += 10) {
        ctx.beginPath(); ctx.moveTo(x0 + dir * d, top); ctx.lineTo(x0 + dir * d, bot); ctx.stroke();
      }
      // Frame.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(Math.min(x0, x0 + dir * GR.GOAL_DEPTH), top, GR.GOAL_DEPTH, GR.GOAL_MOUTH);
      // Posts.
      ctx.fillStyle = '#f8fafc';
      for (const y of [top, bot]) {
        ctx.beginPath(); ctx.arc(x0, y, GR.POST_R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x0, y, GR.POST_R, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = side === 'left' ? GR.TEAMS.red.light : GR.TEAMS.blue.light;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(side === 'left' ? '紅狐' : '藍鯊', x0 + dir * (GR.GOAL_DEPTH + 26), P.y + P.h / 2 + 5);
    }
  },

  // ---- actors ----------------------------------------------------------------
  drawPlayers: function drawPlayers(ctx, world) {
    for (const p of world.players) this.drawPlayer(ctx, world, p);
  },

  drawPlayer: function drawPlayer(ctx, world, p) {
    const team = GR.TEAMS[p.team];
    const isControlled = world.controlled === p && world.phase === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + GR.PLAYER_R * 0.85, GR.PLAYER_R * 0.95, GR.PLAYER_R * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring + direction arrow.
    if (isControlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, GR.PLAYER_R + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - GR.PLAYER_R - 22);
      ctx.lineTo(p.x - 7, p.y - GR.PLAYER_R - 10);
      ctx.lineTo(p.x + 7, p.y - GR.PLAYER_R - 10);
      ctx.closePath(); ctx.fill();
    }
    // Body.
    const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 3, p.x, p.y, GR.PLAYER_R);
    grad.addColorStop(0, team.light);
    grad.addColorStop(0.45, team.main);
    grad.addColorStop(1, team.dark);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, GR.PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, GR.PLAYER_R, 0, Math.PI * 2); ctx.stroke();
    // Goalie gloves: two white dots; field players get a face tick.
    if (p.role === 'goalie') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x - 7, p.y - 6, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + 7, p.y - 6, 3.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(p.x + p.face * 6, p.y - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 1);
    ctx.textBaseline = 'alphabetic';
    // Stamina bar under the controlled player.
    if (isControlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 20, p.y + GR.PLAYER_R + 8, 40, 5);
      ctx.fillStyle = p.stamina > 0.3 ? '#4ade80' : '#facc15';
      ctx.fillRect(p.x - 20, p.y + GR.PLAYER_R + 8, 40 * p.stamina, 5);
    }
  },

  drawBall: function drawBall(ctx, world) {
    const b = world.ball;
    // Trail.
    for (let i = b.trail.length - 1; i >= 1; i--) {
      const t = b.trail[i];
      const a = 0.28 * (1 - i / b.trail.length);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(t.x, t.y, GR.BALL_R * (1 - i / (b.trail.length + 4)), 0, Math.PI * 2); ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + GR.BALL_R + 3, GR.BALL_R, GR.BALL_R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    // Ball with pentagon dots.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(b.x, b.y, GR.BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, GR.BALL_R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    const spin = world.time * 2;
    for (let i = 0; i < 5; i++) {
      const a = spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 5.4, b.y + Math.sin(a) * 5.4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2); ctx.fill();
    // Charge ring while the player winds up a shot.
    if (world.charge > 0.02 && world.phase === 'play') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, GR.BALL_R + 9, -Math.PI / 2, -Math.PI / 2 + world.charge * Math.PI * 2);
      ctx.stroke();
    }
  },

  drawParticles: function drawParticles(ctx, world) {
    for (const pt of world.particles) {
      const a = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'rect') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.life * 6);
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.6);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawFloats: function drawFloats(ctx, world) {
    for (const f of world.floats) {
      const a = Math.max(0, 1 - f.life / f.maxLife);
      ctx.globalAlpha = a;
      ctx.font = 'bold ' + f.size + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(f.text, f.x, f.y - f.life * 42);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - f.life * 42);
    }
    ctx.globalAlpha = 1;
  },

  // ---- HUD and screens ---------------------------------------------------------
  drawHUD: function drawHUD(ctx, world, input) {
    // Top bar.
    ctx.fillStyle = 'rgba(4,32,16,0.92)';
    ctx.fillRect(0, 0, GR.W, GR.HUD_H);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, GR.HUD_H - 3, GR.W, 3);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Blue side.
    ctx.fillStyle = GR.TEAMS.blue.main;
    roundRect(ctx, 250, 10, 170, 44, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('藍鯊 ' + world.score.blue, 335, 33);
    // Red side.
    ctx.fillStyle = GR.TEAMS.red.main;
    roundRect(ctx, 860, 10, 170, 44, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('紅狐 ' + world.score.red, 945, 33);
    // Clock in the middle.
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, 560, 8, 160, 48, 8); ctx.fill();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
    roundRect(ctx, 560, 8, 160, 48, 8); ctx.stroke();
    ctx.fillStyle = world.goldenGoal ? '#facc15' : '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(world.goldenGoal ? '黃金進球' : GR.formatClock(world.clock), 640, 33);
    // Match tag + stats on the left.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GOAL RUSH · 2:00 閃電戰', 24, 26);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('射門 藍 ' + world.stats.shotsBlue + ' : ' + world.stats.shotsRed + ' 紅　撲救 藍 '
      + world.stats.savesBlue + ' : ' + world.stats.savesRed + ' 紅', 24, 48);
    // Right side: target + mute state.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(world.goldenGoal ? '先進球者獲勝' : '先到 5 球或時間到獲勝', GR.W - 24, 26);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('M 靜音' + (GR.audio.muted ? '（已靜音）' : ''), GR.W - 24, 48);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Charge hint near the ball while winding up.
    if (world.charge > 0.02 && world.phase === 'play') {
      const b = world.ball;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, b.x - 52, b.y - 52, 104, 12, 6); ctx.fill();
      ctx.fillStyle = world.charge > 0.75 ? '#f97316' : '#facc15';
      roundRect(ctx, b.x - 50, b.y - 50, 100 * world.charge, 8, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(world.charge > 0.75 ? '重砲！' : '蓄力中…', b.x, b.y - 58);
    }
  },

  drawTitle: function drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(2,20,8,0.62)';
    ctx.fillRect(0, GR.HUD_H, GR.W, GR.H - GR.HUD_H);
    const cx = GR.W / 2;
    // Logo.
    ctx.textAlign = 'center';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#0b3d1e';
    ctx.strokeText('GOAL RUSH', cx, 250);
    const grad = ctx.createLinearGradient(cx - 320, 0, cx + 320, 0);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#facc15');
    grad.addColorStop(1, '#fb7185');
    ctx.fillStyle = grad;
    ctx.fillText('GOAL RUSH', cx, 250);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('閃 電 足 球 · 3 v 3 街 頭 對 決', cx, 305);
    // Controls card.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, cx - 330, 340, 660, 150, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 330, 340, 660, 150, 14); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('WASD / 方向鍵　移動球員', cx, 382);
    ctx.fillText('空白鍵　射門（按住蓄力，滑鼠瞄準角度）', cx, 416);
    ctx.fillText('滑鼠點擊　傳球給隊友　·　Shift 衝刺　·　Tab 換人', cx, 450);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('2 分鐘閃電戰 · 先到 5 球獲勝 · 平手打黃金進球', cx, 478);
    // Blinking start prompt.
    if (Math.floor(world.time * 2) % 2 === 0) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('按 空 白 鍵 開 球', cx, 560);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('藍鯊隊（你）vs 紅狐隊（AI）· 進球、撲救、重砲射門都能刷出精彩瞬間', cx, 610);
  },

  drawCountdown: function drawCountdown(ctx, world) {
    ctx.fillStyle = 'rgba(2,20,8,0.45)';
    ctx.fillRect(0, GR.HUD_H, GR.W, GR.H - GR.HUD_H);
    ctx.textAlign = 'center';
    ctx.font = '900 120px system-ui, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(String(world.countdownStep), GR.W / 2, 400);
    ctx.fillStyle = '#facc15';
    ctx.fillText(String(world.countdownStep), GR.W / 2, 400);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('準備開球…', GR.W / 2, 470);
  },

  drawKickoff: function drawKickoff(ctx, world) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('開 球', GR.W / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.fillText('開 球', GR.W / 2, 250);
  },

  drawGoalBanner: function drawGoalBanner(ctx, world) {
    const scorer = world.lastScorer || 'blue';
    const team = GR.TEAMS[scorer];
    ctx.fillStyle = 'rgba(2,20,8,0.45)';
    ctx.fillRect(0, 200, GR.W, 190);
    ctx.textAlign = 'center';
    ctx.font = '900 96px system-ui, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText('GOAL!', GR.W / 2, 300);
    ctx.fillStyle = '#facc15';
    ctx.fillText('GOAL!', GR.W / 2, 300);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(team.name + '進球！　比數 ' + world.score.blue + ' : ' + world.score.red, GR.W / 2, 355);
  },

  drawEnd: function drawEnd(ctx, world) {
    ctx.fillStyle = 'rgba(2,20,8,0.72)';
    ctx.fillRect(0, GR.HUD_H, GR.W, GR.H - GR.HUD_H);
    const cx = GR.W / 2;
    ctx.textAlign = 'center';
    const title = world.winner === 'blue' ? '藍鯊隊獲勝！'
      : world.winner === 'red' ? '紅狐隊獲勝' : '平手！';
    const color = world.winner === 'blue' ? '#facc15' : world.winner === 'red' ? '#fca5a5' : '#fff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(title, cx, 250);
    ctx.fillStyle = color;
    ctx.fillText(title, cx, 250);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('最終比數　' + world.score.blue + ' : ' + world.score.red, cx, 320);
    if (world.goldenGoal) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('黃金進球定勝負', cx, 360);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('射門　藍 ' + world.stats.shotsBlue + ' : ' + world.stats.shotsRed + ' 紅　　撲救　藍 '
      + world.stats.savesBlue + ' : ' + world.stats.savesRed + ' 紅', cx, 415);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    if (Math.floor(world.time * 2) % 2 === 0) ctx.fillText('按 R 再戰一場 · 按 Enter 回標題', cx, 480);
  },

  drawPaused: function drawPaused(ctx) {
    ctx.fillStyle = 'rgba(2,20,8,0.6)';
    ctx.fillRect(0, GR.HUD_H, GR.W, GR.H - GR.HUD_H);
    ctx.textAlign = 'center';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('暫 停', GR.W / 2, 360);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('按 P 繼續 · 按 R 重新開賽', GR.W / 2, 410);
  },
};

// Local helper: rounded rectangle path (no external libs).
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
