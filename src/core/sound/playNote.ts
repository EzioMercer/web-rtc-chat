// A bell-like note at `at` (the engine's time, in seconds), gone a second later: a few sine partials that fade out
// quickly.
export const playNote = (
  context: AudioContext,
  output: AudioNode,
  freq: number,
  at: number,
): AudioScheduledSourceNode[] => (
  [[1, 1], [2.76, 0.25], [5.4, 0.08]].map(([ratio, level]) => {
    const osc = context.createOscillator();
    const gain = context.createGain();

    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9 / ratio);
    osc.connect(gain).connect(output);
    osc.start(at);
    osc.stop(at + 1);

    return osc;
  })
);
