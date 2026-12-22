import type { WeaponId } from './types';

class GameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ready(): { ctx: AudioContext; noise: AudioBuffer } | null {
    if (this.muted || !this.ctx || !this.noiseBuffer) return null;
    if (this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, noise: this.noiseBuffer };
  }

  public playShot(weapon: WeaponId, volume = 1): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, noise } = r;
    const t = ctx.currentTime;
    const vol = Math.max(0.05, Math.min(1, volume));

    // Noise crack
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (weapon === 'awm') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.55);
      gain.gain.setValueAtTime(0.45 * vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.65);
    } else if (weapon === 'ak47') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, t);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.32 * vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.18);
    } else if (weapon === 'mp5') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, t);
      gain.gain.setValueAtTime(0.18 * vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.09);
    } else {
      // M416 crisp tactical snap
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.Q.value = 0.65;
      gain.gain.setValueAtTime(0.24 * vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.13);
    }

    // Sub-bass punch oscillator
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = weapon === 'awm' ? 'sawtooth' : 'triangle';
    const startFreq = weapon === 'awm' ? 190 : weapon === 'ak47' ? 155 : weapon === 'mp5' ? 240 : 185;
    const dur = weapon === 'awm' ? 0.24 : 0.07;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + dur);
    og.gain.setValueAtTime((weapon === 'awm' ? 0.36 : 0.22) * vol, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(og).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playHit(headshot: boolean): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = headshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(headshot ? 1680 : 940, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2350 : 620, t + 0.055);
    gain.gain.setValueAtTime(headshot ? 0.22 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playKill(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.05;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.14, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  public playReload(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    [0, 0.22].forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 420 : 680, t + delay);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 220 : 480, t + delay + 0.05);
      gain.gain.setValueAtTime(0.07, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.07);
    });
  }

  public playPickup(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.12);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playHeal(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.08;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.1, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  public playFootstep(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, noise } = r;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380 + Math.random() * 140;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.06);
  }

  public playVictory(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx } = r;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.11;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.18, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.58);
    });
  }
}

export const gameAudio = new GameAudio();
