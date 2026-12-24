import type { ChaserKind } from '../core/chaser'
import type { GameEvent } from '../core/session'

interface Synth {
  tone: (options: ToneOptions) => void
  noise: (options: NoiseOptions) => void
}

interface ToneOptions {
  from: number
  to?: number
  seconds: number
  volume?: number
  delay?: number
  wave?: OscillatorType
}

interface NoiseOptions {
  frequency: number
  seconds: number
  volume?: number
  delay?: number
}

type SoundEffect = (synth: Synth, event: GameEvent) => unknown

const arpeggio = (synth: Synth, notes: readonly number[], gap: number, wave: OscillatorType = 'triangle') =>
  notes.forEach((from, index) => synth.tone({ from, seconds: gap * 2.2, delay: index * gap, volume: 0.16, wave }))

const WAKE_SOUNDS: Record<ChaserKind, (synth: Synth) => void> = {
  rumbler: (synth) => {
    synth.tone({ from: 38, to: 95, seconds: 1.8, volume: 0.6, wave: 'sawtooth' })
    synth.noise({ frequency: 140, seconds: 2, volume: 0.9 })
  },
  hailer: (synth) => {
    synth.noise({ frequency: 1200, seconds: 0.5, volume: 0.4 })
    ;[196, 233, 185, 220, 147].forEach((from, index) =>
      synth.tone({ from: from * 1.25, to: from, seconds: 0.17, delay: 0.12 + index * 0.16, volume: 0.24, wave: 'square' }),
    )
  },
}

/** One synthesized sound per game event; events without an entry are silent. */
const EFFECTS: Partial<Record<GameEvent['type'], SoundEffect>> = {
  hopped: (synth) => synth.tone({ from: 220, to: 420, seconds: 0.12, volume: 0.12 }),
  launched: (synth) => synth.tone({ from: 180, to: 760, seconds: 0.32, volume: 0.16 }),
  landed: (synth, event) => {
    synth.noise({ frequency: 500, seconds: 0.2, volume: 0.35 })
    if (event.type === 'landed' && event.landing.points > 0) {
      arpeggio(synth, [523, 659, 784, 1047].slice(0, 2 + event.landing.parts.length), 0.07)
    }
  },
  crashed: (synth) => {
    synth.noise({ frequency: 320, seconds: 0.55, volume: 0.6 })
    synth.tone({ from: 240, to: 55, seconds: 0.5, volume: 0.25, wave: 'sawtooth' })
  },
  stumbled: (synth) => {
    synth.noise({ frequency: 900, seconds: 0.25, volume: 0.4 })
    synth.tone({ from: 300, to: 190, seconds: 0.2, volume: 0.14, wave: 'square' })
  },
  turboStarted: (synth) => synth.noise({ frequency: 1700, seconds: 0.5, volume: 0.28 }),
  courseStarted: (synth) => synth.tone({ from: 880, seconds: 0.35, volume: 0.18, wave: 'square' }),
  gatePassed: (synth) => arpeggio(synth, [784, 1175], 0.06),
  gateMissed: (synth) => synth.tone({ from: 200, to: 140, seconds: 0.35, volume: 0.2, wave: 'sawtooth' }),
  chaserWoke: (synth, event) => event.type === 'chaserWoke' && WAKE_SOUNDS[event.chaser](synth),
  throwAimed: (synth) => {
    synth.tone({ from: 620, seconds: 0.1, volume: 0.2, wave: 'square' })
    synth.tone({ from: 620, seconds: 0.1, delay: 0.16, volume: 0.2, wave: 'square' })
  },
  snowballThrown: (synth) => {
    synth.noise({ frequency: 2200, seconds: 0.2, volume: 0.3 })
    synth.tone({ from: 1500, to: 480, seconds: 1.2, volume: 0.1, wave: 'sine' })
  },
  snowballLanded: (synth) => synth.noise({ frequency: 700, seconds: 0.28, volume: 0.45 }),
  chaserEscaped: (synth) => arpeggio(synth, [392, 523, 659, 784, 1047], 0.09),
  ended: (synth, event) => {
    if (event.type !== 'ended') return
    if (event.reason === 'finished') arpeggio(synth, [523, 659, 784, 1047, 1319], 0.12)
    else arpeggio(synth, [392, 330, 262, 196], 0.16, 'sawtooth')
  },
}

const MASTER_VOLUME = 0.55
const FADE = 0.12

interface Bed {
  filter: BiquadFilterNode
  gain: GainNode
}

export interface AmbienceState {
  speed: number
  /** 0 to 1: how hard the edges are scraping. */
  carving: number
  /** Metres to the avalanche, or null while it sleeps. */
  rumbleGap: number | null
}

/** All game audio, synthesized with Web Audio. Silent until `unlock` runs inside a user gesture. */
export class Soundscape {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private beds: { wind: Bed; snow: Bed; rumble: Bed } | null = null
  private isMuted = false

  get muted(): boolean {
    return this.isMuted
  }

  unlock(): void {
    if (this.context) {
      void this.context.resume()
      return
    }
    const context = new AudioContext()
    this.context = context
    this.master = context.createGain()
    this.master.gain.value = this.isMuted ? 0 : MASTER_VOLUME
    this.master.connect(context.destination)
    this.noiseBuffer = createNoise(context)
    this.beds = {
      wind: this.createBed(context, 'bandpass', 500),
      snow: this.createBed(context, 'highpass', 2600),
      rumble: this.createBed(context, 'lowpass', 110),
    }
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.isMuted ? 0 : MASTER_VOLUME, this.context.currentTime, 0.02)
    }
    return this.isMuted
  }

  react(events: readonly GameEvent[]): void {
    const synth: Synth = { tone: (options) => this.tone(options), noise: (options) => this.noise(options) }
    for (const event of events) EFFECTS[event.type]?.(synth, event)
  }

  /** Follows the run with wind, scraping snow and the avalanche's rumble; null means quiet. */
  setAmbience(state: AmbienceState | null): void {
    if (!this.context || !this.beds) return
    const at = this.context.currentTime
    const { wind, snow, rumble } = this.beds
    const speed = state?.speed ?? 0
    const gap = state?.rumbleGap ?? null
    wind.filter.frequency.setTargetAtTime(280 + speed * 32, at, FADE)
    wind.gain.gain.setTargetAtTime(speed * 0.009, at, FADE)
    snow.gain.gain.setTargetAtTime((state?.carving ?? 0) * 0.16, at, FADE)
    rumble.gain.gain.setTargetAtTime(gap === null ? 0 : Math.max(0.12, 1.3 - gap / 60), at, FADE)
  }

  private createBed(context: AudioContext, type: BiquadFilterType, frequency: number): Bed {
    const source = context.createBufferSource()
    source.buffer = this.noiseBuffer
    source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    const gain = context.createGain()
    gain.gain.value = 0
    source.connect(filter).connect(gain)
    if (this.master) gain.connect(this.master)
    source.start()
    return { filter, gain }
  }

  private tone({ from, to = from, seconds, volume = 0.2, delay = 0, wave = 'triangle' }: ToneOptions): void {
    if (!this.context || !this.master) return
    const start = this.context.currentTime + delay
    const oscillator = this.context.createOscillator()
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(from, start)
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds)
    oscillator.connect(this.envelope(start, seconds, volume)).connect(this.master)
    oscillator.start(start)
    oscillator.stop(start + seconds)
  }

  private noise({ frequency, seconds, volume = 0.3, delay = 0 }: NoiseOptions): void {
    if (!this.context || !this.master) return
    const start = this.context.currentTime + delay
    const source = this.context.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = this.context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = frequency
    source.connect(filter).connect(this.envelope(start, seconds, volume)).connect(this.master)
    source.start(start)
    source.stop(start + seconds)
  }

  private envelope(start: number, seconds: number, volume: number): GainNode {
    const gain = (this.context as AudioContext).createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.02, seconds / 4))
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
    return gain
  }
}

function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  return buffer
}
