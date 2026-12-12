import { TUNING as T } from '../data/tuning';

const B = T.onFoot.breath;

/**
 * How the breathing sounds at a point of suffocation, 0 (the tank just ran empty) to 1 (the end): its loudness and
 * seconds per breath. Both rise linearly; values outside 0 to 1 (and NaN) are held.
 */
export function breathCue(suffocating: number): { gain: number; period: number } {
  const s = suffocating > 0 ? Math.min(1, suffocating) : 0;
  return { gain: B.minGain + (B.maxGain - B.minGain) * s, period: B.slowPeriod + (B.fastPeriod - B.slowPeriod) * s };
}

/**
 * Laboured breathing while suffocating (on-foot design, 4.6), made with Web Audio from filtered noise, no sound files.
 * The audio context is made on the first click or key press, as browsers allow sound only after a gesture.
 * Call `run` every frame with whether to breathe and how far suffocation has gone; `stop` silences it at once.
 */
export class Breathing {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  private live: AudioScheduledSourceNode[] = [];
  /** Seconds until the next breath starts; ≤ 0 starts one now. */
  private wait = 0;
  private on = false;
  private readonly unlock = () => this.makeContext();

  constructor() {
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
  }

  /** Breathes (when `want`) at the cue for `suffocating`, 0 to 1; stops when not. */
  run(want: boolean, suffocating: number, dt: number): void {
    if (!want) {
      if (this.on) this.stop();
      return;
    }
    const ctx = this.ctx;
    if (!this.on) {
      this.on = true;
      this.wait = 0;
    }
    if (!ctx || ctx.state !== 'running') return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const cue = breathCue(suffocating);
    this.breath(ctx, cue.gain, cue.period);
    this.wait = cue.period;
  }

  /** Silences any breath playing now. */
  stop(): void {
    this.on = false;
    for (const s of this.live) {
      try {
        s.stop();
      } catch {
        // already stopped
      }
    }
    this.live = [];
  }

  dispose(): void {
    this.stop();
    window.removeEventListener('pointerdown', this.unlock);
    window.removeEventListener('keydown', this.unlock);
    void this.ctx?.close();
    this.ctx = null;
  }

  private makeContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    // Two seconds of white noise, looped by every breath.
    const buf = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate));
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.master = ctx.createGain();
    this.master.gain.value = B.volume;
    this.master.connect(ctx.destination);
  }

  /** One breath: a brighter rush in, then a darker, longer rush out, each swelling and fading. */
  private breath(ctx: AudioContext, gain: number, period: number): void {
    const t0 = ctx.currentTime, inhale = period * B.inhale, exhale = period * B.exhale;
    this.rush(ctx, t0, inhale, gain * 0.8, 1300);
    this.rush(ctx, t0 + inhale + period * 0.05, exhale, gain, 700);
  }

  private rush(ctx: AudioContext, at: number, length: number, gain: number, freq: number): void {
    if (!this.noise || !this.master) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + length * 0.4);
    env.gain.linearRampToValueAtTime(0.0001, at + length);
    src.connect(filter).connect(env).connect(this.master);
    src.start(at, Math.random());
    src.stop(at + length + 0.05);
    src.onended = () => {
      const i = this.live.indexOf(src);
      if (i >= 0) this.live.splice(i, 1);
      src.disconnect();
    };
    this.live.push(src);
  }
}
