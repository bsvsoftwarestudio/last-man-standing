// Short synthesised sounds, so there are no audio files to download.
let context = null
let master = null
let volume = 0.6
let muted = false

// Browsers only allow sound after a click or key press.
export function unlockSound() {
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.connect(context.destination)
    applyVolume()
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
}

export function setSound(settings) {
  volume = settings.volume
  muted = settings.muted
  applyVolume()
}

function applyVolume() {
  if (master) master.gain.value = muted ? 0 : volume * 0.5
}

function envelope(gain, seconds, out) {
  const node = context.createGain()
  const now = context.currentTime
  node.gain.setValueAtTime(gain, now)
  node.gain.exponentialRampToValueAtTime(0.001, now + seconds)
  node.connect(out)
  return node
}

function tone(out, type, from, to, seconds, gain, delay = 0) {
  const o = context.createOscillator()
  const start = context.currentTime + delay
  const level = context.createGain()
  level.gain.setValueAtTime(0.0001, start)
  level.gain.exponentialRampToValueAtTime(gain, start + 0.005)
  level.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  o.type = type
  o.frequency.setValueAtTime(from, start)
  o.frequency.exponentialRampToValueAtTime(to, start + seconds)
  o.connect(level).connect(out)
  o.start(start)
  o.stop(start + seconds)
}

let noiseBuffer = null
function noise(out, frequency, seconds, gain) {
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, context.sampleRate / 2, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = context.createBufferSource()
  source.buffer = noiseBuffer
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = frequency
  source.connect(filter).connect(envelope(gain, seconds, out))
  source.start()
  source.stop(context.currentTime + seconds)
}

const SOUNDS = {
  shot: (o) => { noise(o, 2600, 0.12, 0.5); tone(o, 'square', 420, 90, 0.09, 0.22) },
  rapid: (o) => { noise(o, 3200, 0.07, 0.35); tone(o, 'square', 520, 140, 0.05, 0.14) },
  blast: (o) => { noise(o, 1500, 0.32, 0.9); tone(o, 'square', 190, 40, 0.22, 0.4) },
  crack: (o) => { noise(o, 5200, 0.09, 0.9); noise(o, 1100, 0.45, 0.5); tone(o, 'square', 900, 60, 0.16, 0.35) },
  rocket: (o) => { noise(o, 1000, 0.5, 0.7); tone(o, 'sawtooth', 120, 380, 0.35, 0.2); tone(o, 'sine', 90, 45, 0.2, 0.5) },
  stab: (o) => { noise(o, 4200, 0.1, 0.32); tone(o, 'triangle', 1300, 480, 0.09, 0.1) },
  throw: (o) => tone(o, 'sine', 300, 520, 0.12, 0.2),
  explosion: (o) => { noise(o, 700, 0.5, 1); tone(o, 'sine', 130, 32, 0.5, 0.8) },
  warning: (o) => { tone(o, 'triangle', 300, 330, 0.09, 0.2); tone(o, 'triangle', 300, 330, 0.09, 0.2, 0.18) },
  jet: (o) => noise(o, 1900, 0.5, 0.4),
  crash: (o) => { noise(o, 1000, 0.22, 0.6); tone(o, 'sine', 150, 50, 0.18, 0.4) },
  locked: (o) => { tone(o, 'square', 170, 160, 0.07, 0.16); tone(o, 'square', 170, 160, 0.07, 0.16, 0.11) },
  hit: (o) => { tone(o, 'triangle', 260, 80, 0.16, 0.5); noise(o, 900, 0.08, 0.3) },
  impact: (o) => noise(o, 1500, 0.05, 0.15),
  jump: (o) => tone(o, 'sine', 240, 460, 0.12, 0.16),
  land: (o) => noise(o, 380, 0.07, 0.25),
  portal: (o) => { tone(o, 'sine', 260, 1250, 0.24, 0.28); tone(o, 'triangle', 1300, 420, 0.3, 0.14, 0.12) },
  door: (o) => { noise(o, 700, 0.18, 0.3); tone(o, 'sawtooth', 110, 70, 0.16, 0.12) },
  pickup: (o) => { tone(o, 'triangle', 620, 640, 0.08, 0.3); tone(o, 'triangle', 930, 950, 0.12, 0.3, 0.07) },
  respawn: (o) => { tone(o, 'sine', 330, 990, 0.22, 0.2); tone(o, 'triangle', 660, 1320, 0.3, 0.12, 0.1) },
  eliminated: (o) => { tone(o, 'sawtooth', 340, 50, 0.45, 0.3); noise(o, 1200, 0.3, 0.35) },
  go: (o) => tone(o, 'square', 880, 880, 0.25, 0.14),
  count: (o) => tone(o, 'square', 440, 440, 0.1, 0.12),
  win: (o) => [523, 659, 784, 1047].forEach((f, i) => tone(o, 'triangle', f, f, 0.3, 0.32, i * 0.12)),
  lose: (o) => [392, 330, 262].forEach((f, i) => tone(o, 'triangle', f, f, 0.3, 0.28, i * 0.15)),
}

// x (0 to 1) places the sound from left to right.
export function playSound(name, { x = 0.5, gain = 1 } = {}) {
  if (!context || muted || context.state !== 'running') return
  const pan = context.createStereoPanner()
  pan.pan.value = (x - 0.5) * 1.2
  const level = context.createGain()
  level.gain.value = gain
  level.connect(pan).connect(master)
  SOUNDS[name](level)
  setTimeout(() => { level.disconnect(); pan.disconnect() }, 1500)
}
