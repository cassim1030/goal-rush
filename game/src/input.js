// GOAL RUSH — keyboard + mouse input. Tracks held keys, the mouse position
// in canvas coordinates, and click-to-pass requests the world consumes.
'use strict';

GR.input = {
  keys: {},          // code -> true while held
  mouse: { x: 640, y: 360, inside: false },
  clickQueue: [],    // {x, y} points waiting to become a pass
  pressedQueue: [],  // key codes pressed since last tick (edge-triggered)
  anyKey: false,

  attach: function attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressedQueue.push(e.code);
      this.keys[e.code] = true;
      this.anyKey = true;
      GR.audio.ensure();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (GR.W / r.width);
      this.mouse.y = (e.clientY - r.top) * (GR.H / r.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (GR.W / r.width);
      const y = (e.clientY - r.top) * (GR.H / r.height);
      this.clickQueue.push({ x, y });
      GR.audio.ensure();
    });
    // Touch: tap to pass, drag to move (keeps the game usable on a trackpad-less lap).
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const t = e.touches[0];
      this.clickQueue.push({
        x: (t.clientX - r.left) * (GR.W / r.width),
        y: (t.clientY - r.top) * (GR.H / r.height),
      });
      GR.audio.ensure();
    }, { passive: false });
  },

  // Movement vector from WASD or arrow keys, normalized.
  moveVector: function moveVector() {
    let x = 0, y = 0;
    if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
    if (this.keys.KeyW || this.keys.ArrowUp) y -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) y += 1;
    const n = GR.norm(x, y);
    return n;
  },

  sprinting: function sprinting() { return !!(this.keys.ShiftLeft || this.keys.ShiftRight); },
  charging: function charging() { return !!this.keys.Space; },

  // Edge-triggered keys consumed once per tick by the world.
  takePressed: function takePressed() {
    const q = this.pressedQueue;
    this.pressedQueue = [];
    return q;
  },
  takeClicks: function takeClicks() {
    const q = this.clickQueue;
    this.clickQueue = [];
    return q;
  },
};
