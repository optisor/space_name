import { TUNING as T } from '../data/tuning';

/** The engine's rumble, made from filtered noise as the breathing is; it starts at the first key or click. */
export class EngineSound {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private level = 0;
  private readonly unlock = () => this.make();

  constructor() {
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
  }

  /** How hard the engine runs, 0 to 1, and whether it is heard from inside. */
  set(throttle: number, inside: boolean): void {
    if (!this.ctx || !this.gain || !this.filter || (throttle === 0 && this.level === 0)) return;
    this.level = throttle;
    const t = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(throttle * T.onFoot.breath.volume * (inside ? 0.5 : 0.8), t, 0.08);
    this.filter.frequency.setTargetAtTime((inside ? 120 : 240) + throttle * (inside ? 100 : 320), t, 0.1);
  }

  private make(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    if (!window.AudioContext) return;
    const ctx = (this.ctx = new AudioContext()), buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    src.connect(this.filter).connect(this.gain).connect(ctx.destination);
    src.start();
  }
}
