// GOAL RUSH — entry point: game loop, phase keys, screenshot scenes and the
// test hooks the playtest driver reads (window.__shotReady / __game).
'use strict';

(function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const world = GR.world;
  const input = GR.input;
  input.attach(canvas);

  // Screenshot scenes (?shot=title|play|goal|end&seed=N): real game states,
  // set up deterministically so the 4 screenshots reproduce exactly.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 7);
  world.resetMatch();
  if (shot) world.setupScene(shot, seed);

  // The world also reads pressed keys (Tab switches the controlled player),
  // so each frame's presses are captured once here and shared: global keys
  // read the array directly, world.update() drains it via takePressed().
  let framePressed = [];
  const origTakePressed = input.takePressed.bind(input);
  input.takePressed = function takePressed() {
    const q = framePressed;
    framePressed = [];
    return q;
  };

  // Pause / restart / mute / start keys (edge-triggered, checked each frame).
  function handleGlobalKeys(pressed) {
    for (const code of pressed) {
      if (code === 'Space' || code === 'Enter') {
        if (world.phase === 'title') { world.startMatch(); GR.audio.ensure(); }
        else if (world.phase === 'end' && code === 'Enter') { world.phase = 'title'; world.resetMatch(); }
      }
      if (code === 'KeyR') {
        if (world.phase === 'play' || world.phase === 'end' || world.paused) {
          world.paused = false;
          world.startMatch();
        }
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (world.phase === 'play') { world.paused = !world.paused; GR.audio.click(); }
      }
      if (code === 'KeyM') { GR.audio.toggleMute(); }
    }
  }

  let last = performance.now();
  let statusTimer = 0;
  let frames = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    framePressed = origTakePressed();
    handleGlobalKeys(framePressed);
    if (!world.paused) world.update(dt, input);
    GR.render.draw(ctx, world, input);
    frames++;

    // Status line for the playtest driver (phase, score, clock, errors).
    statusTimer += dt;
    if (statusTimer > 0.25) {
      statusTimer = 0;
      statusEl.textContent = 'phase=' + world.phase
        + ' score=' + world.score.blue + '-' + world.score.red
        + ' clock=' + world.clock.toFixed(1)
        + ' ball=' + Math.round(world.ball.x) + ',' + Math.round(world.ball.y)
        + ' frames=' + frames;
    }
    // Screenshot scenes are ready after the first painted frame.
    if (shot) window.__shotReady = true;
    requestAnimationFrame(frame);
  }

  // Test hooks: the playtest driver reads these, the game never needs them.
  window.__game = {
    world: world,
    input: input,
    phase: function phase() { return world.phase; },
    score: function score() { return { blue: world.score.blue, red: world.score.red }; },
    clock: function clock() { return world.clock; },
  };
  window.__shotReady = false;

  window.addEventListener('error', (e) => { window.__pageError = String(e.message); });
  requestAnimationFrame(frame);
})();
