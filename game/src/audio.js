// Sound, all synthesised with WebAudio — no audio files. A twin-oscillator engine whose
// pitch follows the speedometer, wind noise at pace, a screech while drifting, thuds for
// contact, and small beeps and jingles for the race's beats. The context is created lazily
// on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let noiseGain = null;
  let driftGain = null;

  function makeNoiseBuffer(context) {
    const buffer = context.createBuffer(1, context.sampleRate * 1, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    ctx = new AudioContextClass();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();

    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(ctx);
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 500;
    noiseFilter.Q.value = 0.6;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();

    const driftNoise = ctx.createBufferSource();
    driftNoise.buffer = makeNoiseBuffer(ctx);
    driftNoise.loop = true;
    driftNoise.playbackRate.value = 1.7;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'highpass';
    driftFilter.frequency.value = 1800;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftNoise.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(master);
    driftNoise.start();
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    ensure,
    /** Called every frame: the engine note and the wind follow the car. */
    update(state, racing) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const rpm = 55 + state.speedPercent * 265 + (state.boosting ? 30 : 0);
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
      engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.05 + state.speedPercent * 0.075 : 0.028, t, 0.09);
      noiseGain.gain.setTargetAtTime(racing ? state.speedPercent * state.speedPercent * 0.11 : 0, t, 0.12);
      driftGain.gain.setTargetAtTime(state.drifting && racing ? 0.055 : 0, t, 0.05);
    },
    count(final) {
      tone(final ? 880 : 440, final ? 0.34 : 0.16, 'square', 0.12);
    },
    lap() {
      tone(660, 0.12, 'square', 0.1);
      tone(990, 0.2, 'square', 0.1, 0.11);
    },
    crash() {
      tone(120, 0.22, 'sine', 0.3, 0, 40);
      tone(2400, 0.06, 'sawtooth', 0.05);
    },
    finish() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, 0.34, 'triangle', 0.14, i * 0.13));
    },
    silence() {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0, t, 0.05);
      noiseGain.gain.setTargetAtTime(0, t, 0.05);
      driftGain.gain.setTargetAtTime(0, t, 0.05);
    },
  };
}
