// tudo sintetizado, segue o volume "Interface" do Foundry
let context = null;

const NOTES = {
  tap: [[520, 0.06]],
  good: [[660, 0.09]],
  perfect: [
    [660, 0.1],
    [990, 0.16]
  ],
  miss: [[170, 0.16, "sawtooth", 0.6]],
  warn: [[880, 0.07, "square", 0.35]],
  shield: [
    [440, 0.12],
    [587, 0.18]
  ],
  fabula: [
    [523, 0.2],
    [659, 0.2],
    [784, 0.22],
    [1046, 0.35]
  ],
  win: [
    [523, 0.3],
    [659, 0.3],
    [784, 0.35],
    [1046, 0.5]
  ],
  lose: [
    [294, 0.25, "triangle"],
    [220, 0.4, "triangle"]
  ],
  strike: [
    [1400, 0.05, "square", 0.3],
    [320, 0.16]
  ]
};

const volume = () => globalThis.game?.settings?.get?.("core", "globalInterfaceVolume") ?? 0.5;

function tone([frequency, seconds, type = "triangle", gain = 1], delay, pitch) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency * pitch;
  envelope.gain.setValueAtTime(Math.max(0.0001, 0.16 * gain * volume()), start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

export function play(name, { combo = 0 } = {}) {
  const notes = NOTES[name];
  if (!notes || volume() <= 0) return;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume();
  const pitch = 2 ** (Math.min(combo, 12) / 12);
  notes.forEach((note, i) => tone(note, i * 0.05, pitch));
}
