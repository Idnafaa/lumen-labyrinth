// Sound, synthesised on the spot.
//
// No audio files and no borrowed music: every effect is a short WebAudio
// oscillator envelope — alternating soft footsteps, a two-note crystal
// chime, a rising gate arpeggio, a dull wall thud and a low dead-end
// whisper. The context is only created once something actually tries to
// play (which is always after a user gesture), so nothing sounds uninvited.

export function makeSound() {
  let ctx = null;
  let muted = false;
  let highStep = false;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = AC ? new AC() : null;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // One enveloped note: quick attack, exponential decay to silence.
  function note(freq, delay, length, shape, volume) {
    if (muted) return;
    const audio = unlock();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + delay;
    osc.type = shape;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  function footstep() {
    highStep = !highStep;
    note(highStep ? 340 : 290, 0, 0.07, 'sine', 0.05);
  }

  function gem() {
    note(880, 0, 0.18, 'sine', 0.12);
    note(1318, 0.09, 0.28, 'sine', 0.1);
  }

  function gateOpen() {
    note(523, 0, 0.15, 'triangle', 0.1);
    note(659, 0.08, 0.15, 'triangle', 0.1);
    note(784, 0.16, 0.3, 'triangle', 0.12);
  }

  function fanfare() {
    [523, 659, 784, 1047, 1319].forEach((freq, i) => note(freq, i * 0.11, 0.35, 'triangle', 0.12));
  }

  function thud() {
    note(110, 0, 0.09, 'sine', 0.08);
  }

  function whisper() {
    note(196, 0, 0.4, 'sine', 0.05);
    note(185, 0.05, 0.4, 'sine', 0.04);
  }

  function flipMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, footstep, gem, gateOpen, fanfare, thud, whisper, flipMute, muted: () => muted };
}
