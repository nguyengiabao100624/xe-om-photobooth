export type BoothSoundKind =
  | 'click'
  | 'tab'
  | 'toggle-on'
  | 'toggle-off'
  | 'tick'
  | 'shutter'
  | 'complete'
  | 'print'
  | 'error';

declare global {
  interface Window {
    __kromaAudioPlayCount?: number;
    __kromaLastSound?: BoothSoundKind;
  }
}

/**
 * Zero-dependency Web Audio API Studio Sound Engine.
 * - Warm, unmistakably audible, zero-harshness tactile UI clicks, tabs, toggles, shutter & print chimes
 * - Plays immediately on the VERY FIRST user gesture (schedules right after ctx.resume() per Web Audio spec)
 * - 100% offline, never 404s on external mp3 files, never blocks headless/muted browsers
 */
class ShutterAudioEngine {
  private ctx: AudioContext | null = null;
  private clickNoiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private lastUiAt = 0;
  public playCount = 0;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.ctx = new AudioCtx();
        this.clickNoiseBuffer = null;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        /* Autoplay policy may reject outside user gesture — fail silently */
      });
    }
    return this.ctx;
  }

  private getClickTransientBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.clickNoiseBuffer && this.clickNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.clickNoiseBuffer;
    }
    try {
      const len = Math.max(64, Math.floor(ctx.sampleRate * 0.018));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Fast damped wood/ceramic keycap impulse (zero harsh hiss)
        const env = Math.exp(-i / (ctx.sampleRate * 0.0045));
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      this.clickNoiseBuffer = buf;
      return buf;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  public play(kind: BoothSoundKind): boolean {
    if (!this.enabled) return false;

    const isUiTap = kind === 'click' || kind === 'tab' || kind === 'toggle-on' || kind === 'toggle-off';
    if (isUiTap) {
      const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (t - this.lastUiAt < 35) return false;
      this.lastUiAt = t;
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    // Schedule slightly ahead (+0.005s) so nodes play immediately even on the first click while resuming
    const now = ctx.currentTime + 0.005;

    try {
      if (kind === 'click') {
        // Warm, crisp, soothing tactile mechanical pop (~48ms) — clearly audible on laptop & phone speakers
        const osc = ctx.createOscillator();
        const lpf = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.042);

        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(2500, now);
        lpf.Q.setValueAtTime(0.8, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

        osc.connect(lpf);
        lpf.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.052);

        // Soft damped keycap tactile transient
        const noiseBuf = this.getClickTransientBuffer(ctx);
        if (noiseBuf) {
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuf;
          const bpf = ctx.createBiquadFilter();
          bpf.type = 'bandpass';
          bpf.frequency.setValueAtTime(1550, now);
          bpf.Q.setValueAtTime(1.2, now);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.16, now);
          nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.017);
          noise.connect(bpf);
          bpf.connect(nGain);
          nGain.connect(ctx.destination);
          noise.start(now);
        }
      } else if (kind === 'tab') {
        // Silky marimba-ceramic switch for tabs & filters
        const osc = ctx.createOscillator();
        const lpf = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(860, now);
        osc.frequency.exponentialRampToValueAtTime(460, now + 0.048);

        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(2800, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.26, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

        osc.connect(lpf);
        lpf.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
      } else if (kind === 'toggle-on' || kind === 'toggle-off') {
        const freqs = kind === 'toggle-on' ? [520, 780] : [620, 390];
        freqs.forEach((freq, idx) => {
          const start = now + idx * 0.038;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(kind === 'toggle-on' ? 0.24 : 0.21, start + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.06);
        });
      } else if (kind === 'tick') {
        // Warm studio countdown woodblock
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.065);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (kind === 'shutter') {
        // Authentic Leica mechanical SLR mirror-slap + curtain click
        const bufferSize = Math.floor(ctx.sampleRate * 0.095);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = Math.exp(-i / (ctx.sampleRate * 0.02));
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2150, now);
        filter.Q.setValueAtTime(0.9, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);

        // Warm SLR body resonance thump
        const thump = ctx.createOscillator();
        const tGain = ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(165, now);
        thump.frequency.exponentialRampToValueAtTime(50, now + 0.055);
        tGain.gain.setValueAtTime(0.32, now);
        tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        thump.connect(tGain);
        tGain.connect(ctx.destination);
        thump.start(now);
        thump.stop(now + 0.065);
      } else if (kind === 'print') {
        // Warm photo dispenser 3-note studio chime
        const notes = [523.25, 659.25, 880];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = now + idx * 0.075;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.21, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.3);
        });
      } else if (kind === 'complete') {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = now + idx * 0.065;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.26);
        });
      } else if (kind === 'error') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.16);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      this.playCount += 1;
      if (typeof window !== 'undefined') {
        window.__kromaAudioPlayCount = this.playCount;
        window.__kromaLastSound = kind;
      }
      return true;
    } catch {
      /* Ignore hardware audio glitches */
      return false;
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.clickNoiseBuffer = null;
    }
  }
}

export const shutterAudio = new ShutterAudioEngine();
