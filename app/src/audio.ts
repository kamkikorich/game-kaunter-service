/**
 * Synthetic sound effects & lightweight procedural lo-fi office beat generated entirely
 * with the Web Audio API — no external audio files.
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
  | 'rush'
  | 'tick'
  | 'click';

export type MusicMode = 'off' | 'calm' | 'rush';

const MUTE_KEY = 'perkeso-sim-muted-v1';
const COMBO_SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
const CALM_PATTERN = [261.63, 0, 329.63, 392.0, 0, 329.63, 293.66, 0];
const RUSH_PATTERN = [329.63, 392.0, 440.0, 392.0, 523.25, 392.0, 440.0, 493.88];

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
  private musicMode: MusicMode = 'off';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private unlockedSilent = false;
  private backgroundSuspended = false;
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
      this.playSilentUnlockBuffer();
      this.restartMusicLoop();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.playSilentUnlockBuffer();
      this.restartMusicLoop();
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  /** Play a 1-sample silent buffer once so iOS Safari reliably unlocks the audio channel. */
  private playSilentUnlockBuffer(): void {
    if (this.unlockedSilent || !this.ctx) return;
    try {
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      this.unlockedSilent = true;
    } catch {
      /* ignore */
    }
  }

  suspendForBackground(): void {
    this.backgroundSuspended = true;
    this.stopMusicTimer();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromBackground(): void {
    this.backgroundSuspended = false;
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.restartMusicLoop();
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
    if (muted) this.stopMusicTimer();
    else this.restartMusicLoop();
  }

  setMusicState(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.musicStep = 0;
    this.restartMusicLoop();
  }

  private stopMusicTimer(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private restartMusicLoop(): void {
    this.stopMusicTimer();
    if (this.muted || this.backgroundSuspended || this.musicMode === 'off' || !this.ctx || typeof window === 'undefined') return;
    const isRush = this.musicMode === 'rush';
    const intervalMs = Math.round(60000 / (isRush ? 132 : 104) / 2); // eighth-note pulse
    const pattern = isRush ? RUSH_PATTERN : CALM_PATTERN;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return;
      if (document.hidden) return;
      const step = this.musicStep % pattern.length;
      const freq = pattern[step];
      this.musicStep += 1;
      if (freq > 0) {
        this.playTones([
          {
            freq,
            time: 0,
            duration: isRush ? 0.16 : 0.24,
            type: isRush ? 'triangle' : 'sine',
            gain: isRush ? 0.032 : 0.024,
          },
        ]);
      }
      if (isRush && step % 2 === 0) {
        // Subtle rhythmic heartbeat accent during Rush Hour.
        this.playTones([{ freq: 110, time: 0, duration: 0.08, type: 'sine', gain: 0.038, glideTo: 68 }]);
      }
    }, intervalMs);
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

  /** Rising pentatonic reward chime scaled by the player's current combo streak. */
  playCombo(streak: number): void {
    if (!this.ctx || this.muted) return;
    const idx = Math.max(0, Math.min(COMBO_SCALE.length - 1, Math.floor(streak) - 1));
    const base = COMBO_SCALE[idx];
    this.playTones([
      { freq: base, time: 0, duration: 0.12, type: 'triangle', gain: 0.09 },
      { freq: base * 1.25, time: 0.06, duration: 0.16, type: 'sine', gain: 0.075 },
    ]);
  }

  /**
   * Play a named effect. Repeated triggers of the same sound within a short window are
   * dropped so simultaneous events do not stack harshly.
   */
  play(name: SoundName): void {
    const nowMs = performance.now();
    const throttleMs: Partial<Record<SoundName, number>> = {
      restless: 900,
      angry: 700,
      call: 450,
      complete: 450,
      tick: 850,
    };
    const last = this.lastPlayed.get(name) ?? -Infinity;
    if (nowMs - last < (throttleMs[name] ?? 120)) return;
    this.lastPlayed.set(name, nowMs);
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'call':
        // Authentic two-tone service-counter ding-dong (E5 -> C5 + soft overtone).
        this.playTones([
          { freq: 659.25, time: 0, duration: 0.28, type: 'sine', gain: 0.12 },
          { freq: 1318.5, time: 0, duration: 0.16, type: 'triangle', gain: 0.03 },
          { freq: 523.25, time: 0.2, duration: 0.36, type: 'sine', gain: 0.12 },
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
      case 'rush':
        // Energetic Rush Hour stinger (30 seconds remaining).
        this.playTones([
          { freq: 440, time: 0, duration: 0.12, type: 'triangle', gain: 0.1 },
          { freq: 554.37, time: 0.09, duration: 0.12, type: 'triangle', gain: 0.1 },
          { freq: 659.25, time: 0.18, duration: 0.28, type: 'triangle', gain: 0.12 },
        ]);
        break;
      case 'tick':
        this.playTones([{ freq: 920, time: 0, duration: 0.045, type: 'triangle', gain: 0.045 }]);
        break;
      case 'pass':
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
