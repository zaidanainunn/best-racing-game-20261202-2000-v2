// Tiny WebAudio synth: countdown beeps, overtake blip, nitro hiss, finish fanfare.
// Synthesized only (no audio files); silent until the first user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        muted = true;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { muted = true; });
    return ctx && !muted ? ctx : null;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1); },
    overtake() { tone(660, 0.1, 'triangle', 0.1); tone(990, 0.14, 'triangle', 0.1, 0.09); },
    nitro() { tone(220, 0.35, 'sawtooth', 0.05); tone(440, 0.35, 'sawtooth', 0.04, 0.08); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, i * 0.13)); },
  };
}
