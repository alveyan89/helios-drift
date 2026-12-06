/**
 * Procedural Web Audio API synthesizer for Helios Drift.
 * Zero external audio assets; safe no-op when audio context is unavailable.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThrustAt = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.16, gain = 0.08 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playThrust() {
    const nowMs = performance.now();
    if (nowMs - this.lastThrustAt < 120) return;
    this.lastThrustAt = nowMs;
    this.playTone({ freq: 115, endFreq: 78, type: 'triangle', duration: 0.11, gain: 0.03 });
  }

  playScan() {
    this.playTone({ freq: 520, endFreq: 980, type: 'sine', duration: 0.28, gain: 0.08 });
    setTimeout(() => {
      this.playTone({ freq: 1120, endFreq: 760, type: 'sine', duration: 0.22, gain: 0.05 });
    }, 90);
  }

  playLand() {
    this.playTone({ freq: 240, endFreq: 480, type: 'triangle', duration: 0.24, gain: 0.07 });
    setTimeout(() => {
      this.playTone({ freq: 540, endFreq: 660, type: 'sine', duration: 0.2, gain: 0.06 });
    }, 110);
  }

  playLaser() {
    this.playTone({ freq: 310, endFreq: 620, type: 'sawtooth', duration: 0.18, gain: 0.035 });
  }

  playRelay() {
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone({ freq, type: 'sine', duration: 0.35, gain: 0.07 });
      }, idx * 80);
    });
  }

  playImpact() {
    this.playTone({ freq: 150, endFreq: 52, type: 'sawtooth', duration: 0.22, gain: 0.09 });
  }

  playClick() {
    this.playTone({ freq: 720, endFreq: 520, type: 'sine', duration: 0.06, gain: 0.04 });
  }
}
