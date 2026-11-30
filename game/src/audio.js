// Tiny original sound effects, synthesized with WebAudio — no audio files.
// The context starts on the first user gesture, so staged screenshots stay silent.
export function createAudio() {
  const audio = { ctx: null, muted: false };
  return audio;
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
  } catch {
    return null;
  }
  return audio.ctx;
}

function blip(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function sfx(audio, name) {
  if (!audio) return;
  switch (name) {
    case 'chop': blip(audio, 180, 0.09, 'square', 0.1, 90); break;
    case 'pickup': blip(audio, 660, 0.12, 'sine', 0.12, 990); break;
    case 'eat': blip(audio, 420, 0.1, 'sine', 0.12, 620); break;
    case 'build': blip(audio, 240, 0.16, 'triangle', 0.14, 480); break;
    case 'hurt': blip(audio, 140, 0.25, 'sawtooth', 0.14, 60); break;
    case 'swing': blip(audio, 300, 0.08, 'triangle', 0.08, 180); break;
    case 'wolfHit': blip(audio, 220, 0.1, 'square', 0.12, 110); break;
    case 'wolfDie': blip(audio, 320, 0.35, 'sawtooth', 0.1, 50); break;
    case 'growl': blip(audio, 90, 0.5, 'sawtooth', 0.07, 55); break;
    case 'dawn': blip(audio, 523, 0.3, 'sine', 0.1, 784); break;
    case 'denied': blip(audio, 160, 0.12, 'square', 0.08, 120); break;
    default: break;
  }
}
