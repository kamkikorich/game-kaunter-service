/**
 * Synthetic sound effects generated entirely with the Web Audio API — no audio files.
 * Every sound is a short, soft synth phrase designed not to fatigue the player over a shift.
 * The AudioContext is created lazily on the first user gesture to satisfy autoplay policies.
 */

export type SoundName =
  | 'call'
  | 'restless'
  | 'angry'
  | 'walkout'
  | 'prioritize'
  | 'assist'
  | 'triage'
  | 'rotate'
  | 'complete'
  | 'pass'
  | 'fail'
  | 'medal'
  | 'click';

const MUTE_KEY = 'perkeso-sim-muted-v1';

interface ToneSpec {
  /** Frequency in Hz; may be a glide target when paired with glideTo. */
  freq: number;
  time: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  glideTo?: number;
}

export class SoundSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastPlayed = new Map<SoundName, number>();
  muted = false;

  constructor() {
    try {
      this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture at least once before sounds can play. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  private playTones(tones: ToneSpec[]): void {
    if (!this.ctx || !this.master || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
      if (this.ctx.state === 'suspended') return;
    }
    const now = this.ctx.currentTime;
    for (const tone of tones) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = tone.type ?? 'sine';
      const t0 = now + tone.time;
      osc.frequency.setValueAtTime(tone.freq, t0);
      if (tone.glideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, tone.glideTo), t0 + tone.duration);
      }
      const peak = tone.gain ?? 0.16;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + tone.duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + tone.duration + 0.05);
    }
  }

  /**
   * Play a named effect. Repeated triggers of the same sound within a short window are
   * dropped so simultaneous events (three guests turning angry at once) do not stack harshly.
   */
  play(name: SoundName): void {
    const nowMs = performance.now();
    const throttleMs: Partial<Record<SoundName, number>> = {
      restless: 900,
      angry: 700,
      call: 350,
      complete: 500,
    };
    const last = this.lastPlayed.get(name) ?? -Infinity;
    if (nowMs - last < (throttleMs[name] ?? 120)) return;
    this.lastPlayed.set(name, nowMs);
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'call':
        // Soft service bell: two close strikes.
        this.playTones([
          { freq: 1320, time: 0, duration: 0.16, type: 'triangle', gain: 0.1 },
          { freq: 1760, time: 0.07, duration: 0.22, type: 'triangle', gain: 0.08 },
        ]);
        break;
      case 'restless':
        this.playTones([{ freq: 620, time: 0, duration: 0.14, type: 'sine', gain: 0.07, glideTo: 700 }]);
        break;
      case 'angry':
        this.playTones([
          { freq: 392, time: 0, duration: 0.12, type: 'square', gain: 0.045 },
          { freq: 330, time: 0.1, duration: 0.18, type: 'square', gain: 0.05 },
        ]);
        break;
      case 'walkout':
        this.playTones([
          { freq: 520, time: 0, duration: 0.5, type: 'sawtooth', gain: 0.05, glideTo: 160 },
          { freq: 262, time: 0.28, duration: 0.4, type: 'sine', gain: 0.06, glideTo: 130 },
        ]);
        break;
      case 'prioritize':
        this.playTones([
          { freq: 880, time: 0, duration: 0.12, type: 'triangle', gain: 0.09 },
          { freq: 1174, time: 0.08, duration: 0.16, type: 'triangle', gain: 0.09 },
        ]);
        break;
      case 'assist':
        this.playTones([
          { freq: 880, time: 0, duration: 0.11, type: 'triangle', gain: 0.1 },
          { freq: 1318, time: 0.08, duration: 0.18, type: 'triangle', gain: 0.11 },
        ]);
        break;
      case 'triage':
        this.playTones([
          { freq: 660, time: 0, duration: 0.09, type: 'sine', gain: 0.08 },
          { freq: 988, time: 0.07, duration: 0.14, type: 'sine', gain: 0.09 },
        ]);
        break;
      case 'rotate':
        this.playTones([
          { freq: 340, time: 0, duration: 0.1, type: 'sine', gain: 0.07, glideTo: 520 },
          { freq: 520, time: 0.09, duration: 0.12, type: 'sine', gain: 0.06 },
        ]);
        break;
      case 'complete':
        this.playTones([{ freq: 988, time: 0, duration: 0.12, type: 'sine', gain: 0.05 }]);
        break;
      case 'pass':
        // Rising major arpeggio.
        this.playTones([
          { freq: 523, time: 0, duration: 0.22, type: 'triangle', gain: 0.09 },
          { freq: 659, time: 0.12, duration: 0.22, type: 'triangle', gain: 0.09 },
          { freq: 784, time: 0.24, duration: 0.22, type: 'triangle', gain: 0.09 },
          { freq: 1047, time: 0.36, duration: 0.5, type: 'triangle', gain: 0.1 },
        ]);
        break;
      case 'fail':
        this.playTones([
          { freq: 392, time: 0, duration: 0.3, type: 'sine', gain: 0.08 },
          { freq: 330, time: 0.22, duration: 0.3, type: 'sine', gain: 0.08 },
          { freq: 262, time: 0.44, duration: 0.55, type: 'sine', gain: 0.09 },
        ]);
        break;
      case 'medal':
        this.playTones([
          { freq: 1568, time: 0, duration: 0.14, type: 'sine', gain: 0.06 },
          { freq: 2093, time: 0.09, duration: 0.2, type: 'sine', gain: 0.05 },
        ]);
        break;
      case 'click':
        this.playTones([{ freq: 740, time: 0, duration: 0.05, type: 'triangle', gain: 0.05 }]);
        break;
    }
  }
}
