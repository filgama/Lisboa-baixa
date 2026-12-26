export type GameSfxId =
  | 'pistol_shot'
  | 'shotgun_shot'
  | 'knife_slash'
  | 'empty_click'
  | 'reload'
  | 'hit_flesh'
  | 'headshot_crit'
  | 'enemy_kill'
  | 'enemy_windup'
  | 'enemy_click'
  | 'spit_launch'
  | 'player_hurt'
  | 'footstep_wet'
  | 'pickup_item'
  | 'mission_complete'
  | 'power_on'
  | 'door_unlock'
  | 'heal'
  | 'victory'
  | 'gameover'
  | 'rifle_shot'
  | 'axe_swing'
  | 'flame'
  | 'scream';

class SurvivalGameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private bus: GainNode | null = null;
  /** saída comum, para se poder calar tudo de uma vez */
  private out(ctx: AudioContext): GainNode {
    if (!this.bus) { this.bus = ctx.createGain(); this.bus.connect(ctx.destination); }
    return this.bus;
  }
  public context(): { ctx: AudioContext; bus: GainNode; noise: AudioBuffer } | null {
    try {
      const ctx = this.ensureContext();
      return ctx ? { ctx, bus: this.out(ctx), noise: this.getNoise(ctx) } : null;
    } catch {
      return null;
    }
  }
  /** silêncio total durante `sec` segundos */
  public silence(sec: number, ramp = 0.25): void {
    const c = this.context();
    if (!c) return;
    const t = c.ctx.currentTime, g = c.bus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.setValueAtTime(0.0001, t + sec);
    g.linearRampToValueAtTime(1, t + sec + ramp);
  }

  /** o ouvido fecha-se depois de um tiro num sítio pequeno e volta devagar */
  public deafen(sec: number): void {
    const c = this.context();
    if (!c) return;
    const t = c.ctx.currentTime + 0.14, g = c.bus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1, t);
    g.linearRampToValueAtTime(0.3, t + 0.05);
    g.linearRampToValueAtTime(1, t + sec);
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.8));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** chuva contínua, 0 para calar */
  public ambience(level: number): void {
    try {
      if (level <= 0 || this.muted) {
        this.rain?.src.stop();
        this.rain?.gain.disconnect();
        this.rain = null;
        return;
      }
      if (this.rain) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
      let low = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        low = low * 0.96 + w * 0.04;
        ch[i] = low * 1.6 + w * 0.12 + (Math.random() < 0.0006 ? w * 0.5 : 0);
      }
      const src = ctx.createBufferSource(), gain = ctx.createGain(), f = ctx.createBiquadFilter();
      src.buffer = buf;
      src.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 5200;
      gain.gain.value = level;
      src.connect(f).connect(gain).connect(this.out(ctx));
      src.start();
      this.rain = { src, gain };
    } catch {
      // sem áudio disponível
    }
  }

  public play(id: GameSfxId, pan = 0): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const pitchJitter = 0.94 + Math.random() * 0.12;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.32, now);

      const panner =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
        master.connect(panner);
        panner.connect(this.out(ctx));
      } else {
        master.connect(this.out(ctx));
      }

      const disconnectAfter = (src: AudioScheduledSourceNode) => {
        src.onended = () => {
          try {
            master.disconnect();
            panner?.disconnect();
          } catch {
            // ignore
          }
        };
      };

      const noise = this.getNoise(ctx);

      // sons compostos por um ruído filtrado: [tipo, f0, f1, Q, ganho, duração]
      const burst = (type: BiquadFilterType, f0: number, f1: number, q: number, gain: number, dur: number, at = 0) => {
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now + at;
        src.buffer = noise;
        src.loop = true;
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(f0, t);
        f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f).connect(g).connect(master);
        src.start(t, Math.random() * 0.5);
        src.stop(t + dur);
        return src;
      };
      if (id === 'rifle_shot') {
        burst('bandpass', 2600, 300, 0.7, 1.5, 0.12);
        disconnectAfter(burst('lowpass', 900, 90, 0.5, 1.1, 0.85));
        return;
      }
      if (id === 'axe_swing') {
        disconnectAfter(burst('bandpass', 260 * pitchJitter, 900, 1.6, 0.9, 0.34));
        return;
      }
      if (id === 'flame') {
        disconnectAfter(burst('bandpass', 420 * pitchJitter, 230, 0.6, 0.42, 0.2));
        return;
      }
      if (id === 'scream') {
        [0, 7, 19].forEach((d, i) => {
          const o = ctx.createOscillator(), lfo = ctx.createOscillator(), dep = ctx.createGain(), g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(620 + d * 14, now);
          o.frequency.linearRampToValueAtTime(1350 + d * 21, now + 0.25);
          o.frequency.exponentialRampToValueAtTime(480 + d * 9, now + 1.1);
          lfo.frequency.value = 31 + i * 9;
          dep.gain.value = 130;
          lfo.connect(dep).connect(o.frequency);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.16, now + 0.12);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
          o.connect(g).connect(master);
          o.start(now);
          lfo.start(now);
          o.stop(now + 1.2);
          lfo.stop(now + 1.2);
        });
        disconnectAfter(burst('bandpass', 1800, 900, 1.2, 0.5, 1.2));
        return;
      }

      if (id === 'pistol_shot') {
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noise;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400 * pitchJitter, now);
        bp.frequency.exponentialRampToValueAtTime(280, now + 0.16);
        bp.Q.setValueAtTime(0.9, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.95, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        nSrc.connect(bp).connect(ng).connect(master);
        nSrc.start(now, 0, 0.2);
        nSrc.stop(now + 0.2);

        const punch = ctx.createOscillator();
        punch.type = 'triangle';
        punch.frequency.setValueAtTime(190 * pitchJitter, now);
        punch.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.8, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        punch.connect(pg).connect(master);
        punch.start(now);
        punch.stop(now + 0.11);
        disconnectAfter(nSrc);
        return;
      }

      if (id === 'shotgun_shot') {
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noise;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2200 * pitchJitter, now);
        lp.frequency.exponentialRampToValueAtTime(160, now + 0.36);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(1.2, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        nSrc.connect(lp).connect(ng).connect(master);
        nSrc.start(now, 0, 0.4);
        nSrc.stop(now + 0.4);

        const boom = ctx.createOscillator();
        boom.type = 'sawtooth';
        boom.frequency.setValueAtTime(125 * pitchJitter, now);
        boom.frequency.exponentialRampToValueAtTime(28, now + 0.22);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.9, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        boom.connect(bg).connect(master);
        boom.start(now);
        boom.stop(now + 0.25);
        disconnectAfter(nSrc);
        return;
      }

      if (id === 'knife_slash') {
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noise;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2800 * pitchJitter, now);
        hp.frequency.exponentialRampToValueAtTime(700, now + 0.14);
        hp.Q.setValueAtTime(2.0, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.55, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        nSrc.connect(hp).connect(g).connect(master);
        nSrc.start(now, 0.1, 0.16);
        nSrc.stop(now + 0.16);
        disconnectAfter(nSrc);
        return;
      }

      if (id === 'empty_click' || id === 'reload') {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(id === 'reload' ? 520 : 980, now);
        osc.frequency.exponentialRampToValueAtTime(id === 'reload' ? 240 : 420, now + 0.055);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.065);
        if (id === 'reload') {
          const osc2 = ctx.createOscillator();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(760, now + 0.22);
          osc2.frequency.exponentialRampToValueAtTime(340, now + 0.29);
          const g2 = ctx.createGain();
          g2.gain.setValueAtTime(0.32, now + 0.22);
          g2.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc2.connect(g2).connect(master);
          osc2.start(now + 0.22);
          osc2.stop(now + 0.31);
          disconnectAfter(osc2);
        } else {
          disconnectAfter(osc);
        }
        return;
      }

      if (id === 'hit_flesh' || id === 'headshot_crit' || id === 'enemy_kill') {
        const osc = ctx.createOscillator();
        osc.type = id === 'headshot_crit' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(
          (id === 'headshot_crit' ? 680 : id === 'enemy_kill' ? 240 : 180) * pitchJitter,
          now
        );
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(id === 'headshot_crit' ? 0.65 : 0.5, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.19);
        disconnectAfter(osc);
        return;
      }

      if (id === 'enemy_windup' || id === 'enemy_click' || id === 'spit_launch') {
        const osc = ctx.createOscillator();
        osc.type = id === 'spit_launch' ? 'sine' : 'sawtooth';
        const startF = id === 'enemy_click' ? 1480 : id === 'spit_launch' ? 420 : 210;
        const endF = id === 'enemy_click' ? 260 : id === 'spit_launch' ? 920 : 540;
        osc.frequency.setValueAtTime(startF * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(endF, now + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.25);
        disconnectAfter(osc);
        return;
      }

      if (id === 'player_hurt') {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.75, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 0.27);
        disconnectAfter(osc);
        return;
      }

      if (id === 'footstep_wet') {
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = noise;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(860 * pitchJitter, now);
        bp.frequency.exponentialRampToValueAtTime(280, now + 0.11);
        bp.Q.setValueAtTime(2.8, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        nSrc.connect(bp).connect(g).connect(master);
        nSrc.start(now, Math.random() * 0.4, 0.13);
        nSrc.stop(now + 0.13);
        disconnectAfter(nSrc);
        return;
      }

      if (
        id === 'pickup_item' ||
        id === 'heal' ||
        id === 'mission_complete' ||
        id === 'power_on' ||
        id === 'door_unlock' ||
        id === 'victory'
      ) {
        const freqs =
          id === 'victory'
            ? [330, 440, 554, 659]
            : id === 'power_on'
              ? [110, 165, 220, 330]
              : id === 'mission_complete' || id === 'door_unlock'
                ? [392, 523, 659]
                : [440, 587];
        let lastOsc: OscillatorNode | null = null;
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = id === 'power_on' ? 'sawtooth' : 'triangle';
          const t0 = now + idx * 0.085;
          osc.frequency.setValueAtTime(f, t0);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.28, t0 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
          osc.connect(g).connect(master);
          osc.start(t0);
          osc.stop(t0 + 0.24);
          lastOsc = osc;
        });
        if (lastOsc) disconnectAfter(lastOsc);
        return;
      }

      if (id === 'gameover') {
        const freqs = [220, 174, 130];
        let lastOsc: OscillatorNode | null = null;
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          const t0 = now + idx * 0.19;
          osc.frequency.setValueAtTime(f, t0);
          osc.frequency.exponentialRampToValueAtTime(f * 0.85, t0 + 0.28);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.32, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
          osc.connect(g).connect(master);
          osc.start(t0);
          osc.stop(t0 + 0.32);
          lastOsc = osc;
        });
        if (lastOsc) disconnectAfter(lastOsc);
        return;
      }

      master.disconnect();
      panner?.disconnect();
    } catch {
      // ignore audio failures in restricted environments
    }
  }
}

export const gameAudio = new SurvivalGameAudio();
