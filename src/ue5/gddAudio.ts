import type { DiegeticAudioCueId } from './gddLogic';

let sharedCtx: AudioContext | null = null;
let cachedNoiseCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // ignore autoplay suspension in non-interactive headless sessions
    });
  }
  return sharedCtx;
}

function getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseCtx === ctx) {
    return cachedNoiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseCtx = ctx;
  cachedNoiseBuffer = buffer;
  return buffer;
}

function scheduleGraphCleanup(
  lastSource: AudioScheduledSourceNode,
  nodes: Array<AudioNode | null>
): void {
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
  };
  lastSource.onended = cleanup;
}

/**
 * Procedural 3D survival-horror sound cues using Web Audio API + StereoPannerNode.
 * pan: -1 (left), 0 (center), +1 (right)
 */
export function playDiegeticAudioCue(cueId: DiegeticAudioCueId, pan = 0): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.32, now);

    const panner =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      master.connect(panner);
      panner.connect(ctx.destination);
    } else {
      master.connect(ctx.destination);
    }

    const noiseBuffer = getSharedNoiseBuffer(ctx);

    if (cueId === 'water_steps') {
      // Three wet splashes on flooded hospital tiles
      let lastSrc: AudioScheduledSourceNode | null = null;
      [0, 0.36, 0.72].forEach((offset, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950 + idx * 180, now + offset);
        filter.frequency.exponentialRampToValueAtTime(320, now + offset + 0.19);
        filter.Q.setValueAtTime(2.6, now + offset);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.55, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.21);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start(now + offset, (idx * 0.25) % 0.7, 0.22);
        src.stop(now + offset + 0.22);
        lastSrc = src;
      });
      if (lastSrc) scheduleGraphCleanup(lastSrc, [master, panner]);
      return true;
    }

    if (cueId === 'cordyceps_click') {
      // Organic metallic echolocation clicks (TLOU Clicker inspired)
      const timings = [0, 0.09, 0.19, 0.42, 0.5, 0.57, 0.72];
      let lastOsc: AudioScheduledSourceNode | null = null;
      timings.forEach((offset, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1450 + (i % 3) * 320, now + offset);
        osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.042);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.45, now + offset + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.048);

        osc.connect(gain);
        gain.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.052);
        lastOsc = osc;
      });
      if (lastOsc) scheduleGraphCleanup(lastOsc, [master, panner]);
      return true;
    }

    if (cueId === 'bottle_shatter') {
      // High-frequency glass impact + scattered shards
      const burst = ctx.createBufferSource();
      burst.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2600, now);

      const gBurst = ctx.createGain();
      gBurst.gain.setValueAtTime(0.5, now);
      gBurst.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      burst.connect(hp);
      hp.connect(gBurst);
      gBurst.connect(master);
      burst.start(now, 0, 0.48);
      burst.stop(now + 0.48);

      [0.02, 0.08, 0.14, 0.22, 0.31].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3400 + idx * 620, now + offset);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
        osc.connect(g);
        g.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
      });
      scheduleGraphCleanup(burst, [master, panner]);
      return true;
    }

    if (cueId === 'refuge_heartbeat') {
      // Deep claustrophobic lub-dub sub-bass pulse
      let lastOsc: AudioScheduledSourceNode | null = null;
      [0, 0.22, 0.85, 1.07].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i % 2 === 0 ? 72 : 58, now + offset);
        osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(i % 2 === 0 ? 0.85 : 0.52, now + offset + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);

        osc.connect(g);
        g.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
        lastOsc = osc;
      });
      if (lastOsc) scheduleGraphCleanup(lastOsc, [master, panner]);
      return true;
    }

    master.disconnect();
    panner?.disconnect();
    return false;
  } catch {
    return false;
  }
}
