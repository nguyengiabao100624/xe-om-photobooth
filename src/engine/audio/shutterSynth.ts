export type BoothSoundKind = 'click' | 'tick' | 'shutter' | 'complete' | 'print' | 'error';

/**
 * Zero-dependency Web Audio API mechanical camera shutter, soft tactile UI click & print chime synthesizer.
 * Works 100% offline, never 404s on mp3 assets, and safely handles browser Autoplay policies.
 */
class ShutterAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private lastClickAt = 0;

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
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        /* Autoplay policy may block before user gesture — fail silently */
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public play(kind: BoothSoundKind): void {
    if (!this.enabled) return;
    if (kind === 'click') {
      const t = performance.now();
      if (t - this.lastClickAt < 40) return;
      this.lastClickAt = t;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const trigger = () => {
      if (!this.enabled || ctx.state !== 'running') return;
      const now = ctx.currentTime;

      try {
        if (kind === 'click') {
          // Silky warm damped mechanical tap (~20ms) — pleasant ceramic/wood pop, never harsh or shrill
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(260, now + 0.022);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1450, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.003);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.03);
        } else if (kind === 'tick') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(660, now + 0.055);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
        } else if (kind === 'shutter') {
          // Mechanical mirror slap + high-frequency curtain click
          const bufferSize = Math.floor(ctx.sampleRate * 0.09);
          const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            const env = Math.exp(-i / (ctx.sampleRate * 0.018));
            data[i] = (Math.random() * 2 - 1) * env;
          }
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(2200, now);
          filter.Q.setValueAtTime(0.9, now);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.26, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          noise.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          noise.start(now);

          // Low thump for SLR shutter body resonance
          const thump = ctx.createOscillator();
          const tGain = ctx.createGain();
          thump.type = 'triangle';
          thump.frequency.setValueAtTime(160, now);
          thump.frequency.exponentialRampToValueAtTime(52, now + 0.05);
          tGain.gain.setValueAtTime(0.17, now);
          tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          thump.connect(tGain);
          tGain.connect(ctx.destination);
          thump.start(now);
          thump.stop(now + 0.06);
        } else if (kind === 'print') {
          // Soft photo dispenser glide + warm two-note studio chime
          const notes = [587.33, 880];
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.085;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.065, start + 0.014);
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
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.exponentialRampToValueAtTime(0.075, start + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.24);
          });
        } else if (kind === 'error') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.linearRampToValueAtTime(140, now + 0.16);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.19);
        }
      } catch {
        /* Ignore hardware audio glitches */
      }
    };

    if (ctx.state === 'running') {
      trigger();
    } else if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        /* Autoplay policy or headless audio backend — fail silently without blocking */
      });
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const shutterAudio = new ShutterAudioEngine();
