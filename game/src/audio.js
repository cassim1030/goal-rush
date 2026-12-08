// GOAL RUSH — all sound is synthesized with WebAudio, no audio files.
// Created lazily on the first user gesture so browsers allow it.
'use strict';

GR.audio = {
  ctx: null,
  muted: false,
  crowdTimer: 0,

  ensure: function ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  },

  toggleMute: function toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  // A short filtered-noise burst (kick, bounce, click).
  burst: function burst(freq, dur, gain) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    src.start(t);
  },

  // A plain oscillator tone with an envelope (whistle, horn, blip).
  tone: function tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },

  kick: function kick(power) {
    this.burst(900, 0.09, 0.25 + 0.35 * power);
    this.tone(140, 0.1, 'sine', 0.35, 55);
  },
  bounce: function bounce() { this.burst(1400, 0.04, 0.1); },
  click: function click() { this.tone(660, 0.06, 'square', 0.08); },
  pass: function pass() { this.burst(1200, 0.06, 0.18); this.tone(300, 0.08, 'sine', 0.15, 420); },
  save: function save() { this.burst(700, 0.15, 0.3); this.tone(220, 0.18, 'triangle', 0.2, 110); },

  whistle: function whistle(times) {
    if (!this.ctx || this.muted) return;
    const n = times || 1;
    for (let i = 0; i < n; i++) {
      const delay = i * 0.22;
      setTimeout(() => this.tone(2350, 0.18, 'square', 0.07), delay * 1000);
      setTimeout(() => this.tone(2450, 0.18, 'square', 0.05), delay * 1000 + 30);
    }
  },

  goalHorn: function goalHorn() {
    this.tone(392, 0.7, 'sawtooth', 0.12);
    this.tone(494, 0.7, 'sawtooth', 0.1);
    this.tone(587, 0.7, 'sawtooth', 0.08);
    this.cheer();
  },

  // Crowd cheer: a swell of shaped noise, louder right after a goal.
  cheer: function cheer() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 1.6;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.min(1, i / (len * 0.15)) * (1 - i / len);
      data[i] = (Math.random() * 2 - 1) * env * 0.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.ctx.destination);
    src.start(t);
  },

  // Light background crowd murmur while play runs (called once a second).
  crowdMurmur: function crowdMurmur() {
    if (!this.ctx || this.muted) return;
    this.burst(500, 0.5, 0.015);
  },
};
