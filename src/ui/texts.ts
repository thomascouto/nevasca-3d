import type { ChaserKind } from '../core/chaser'
import type { ModeId, Ranking } from '../core/modes'
import type { CrashCause, EndReason, GameEvent } from '../core/session'
import type { TrickKind, TrickPart } from '../core/tricks'

export const MODE_TEXTS: Record<ModeId, { name: string; pitch: string }> = {
  free: {
    name: 'Descida Livre',
    pitch: 'Montanha sem fim. A Roncadora acorda aos 1.500 m; o Granizo, aos 2.500 m.',
  },
  slalom: {
    name: 'Vale das Bandeiras',
    pitch: 'Slalom de 17 portas contra o relógio. Porta perdida custa 3 s.',
  },
  gorge: {
    name: 'Garganta do Vento',
    pitch: 'Percurso técnico: 37 portas estreitas entre pedras. Porta perdida custa 4 s.',
  },
  freestyle: {
    name: 'Quintal das Cambalhotas',
    pitch: 'Rampas em sequência e 75 s para somar manobras. Cada tombo tira 50 pontos.',
  },
}

const CRASH_TEXTS: Record<CrashCause, string> = {
  pine: 'Abraçou um pinheiro!',
  larch: 'O lariço não saiu da frente!',
  boulder: 'Pedra 1 × 0 Capivara',
  stump: 'Tropeçou num toco!',
  snowman: 'Desmontou o boneco de neve!',
  mogul: 'Tombo no calombo!',
  kicker: 'Bateu na rampa!',
  liftTower: 'A torre do teleférico ganhou essa!',
  novice: 'Batida entre capivaras!',
  hare: 'Cuidado com a lebre!',
  penguin: 'Furou a fila dos pinguins!',
  groomer: 'O trator de neve tem preferência!',
  landing: 'Pouso torto!',
  snowball: 'Bolada do Granizo!',
}

interface ChaserTexts {
  name: string
  woke: string
  escaped: string
  aiming: string
  caught: { title: string; detail: string }
}

export const CHASER_TEXTS: Record<ChaserKind, ChaserTexts> = {
  rumbler: {
    name: 'Roncadora',
    woke: 'A Roncadora acordou! Use o turbo!',
    escaped: 'Escapou da Roncadora!  +500',
    aiming: 'mirando!',
    caught: { title: 'A Roncadora te engoliu', detail: 'Guarde o turbo para quando a neve começar a roncar.' },
  },
  hailer: {
    name: 'Granizo',
    woke: 'O Granizo quer briga! Fuja dos alvos na neve!',
    escaped: 'Despistou o Granizo!  +500',
    aiming: 'mirando!',
    caught: { title: 'O Granizo te agarrou', detail: 'Desvie dos alvos vermelhos e use o turbo para abrir distância.' },
  },
}

const END_TEXTS: Record<Exclude<EndReason, 'caught'>, { title: string; detail: string }> = {
  finished: { title: 'Chegada!', detail: 'Percurso completo.' },
  timeUp: { title: 'Tempo esgotado', detail: 'Encadeie as rampas sem parar para chegar ao fim.' },
  abandoned: { title: 'Descida encerrada', detail: 'A montanha continua lá.' },
}

/** Title and advice for the result screen. */
export const endText = (reason: EndReason, caughtBy: ChaserKind | null) =>
  reason === 'caught' ? CHASER_TEXTS[caughtBy ?? 'rumbler'].caught : END_TEXTS[reason]

const TRICK_TEXTS: Record<TrickKind, (count: number) => string> = {
  spin: (count) => `Giro ${count * 360}°`,
  flip: (count) => (count > 1 ? `Mortal ×${count}` : 'Mortal'),
  grab: () => 'Agarrada',
}

const describeTricks = (parts: readonly TrickPart[]): string =>
  parts.map((part) => TRICK_TEXTS[part.kind](part.count)).join(' + ')

export type Tone = 'good' | 'bad' | 'alert'

export interface Notice {
  text: string
  tone: Tone
}

/** Text shown for an event, or null when it needs none. */
export function noticeFor(event: GameEvent, missPenalty: number): Notice | null {
  switch (event.type) {
    case 'landed':
      return event.landing.points > 0
        ? { text: `${describeTricks(event.landing.parts)}  +${event.landing.points}`, tone: 'good' }
        : null
    case 'crashed':
    case 'stumbled':
      return { text: CRASH_TEXTS[event.cause], tone: 'bad' }
    case 'gateMissed':
      return { text: `Porta perdida  +${missPenalty} s`, tone: 'bad' }
    case 'chaserWoke':
      return { text: CHASER_TEXTS[event.chaser].woke, tone: 'alert' }
    case 'chaserEscaped':
      return { text: CHASER_TEXTS[event.chaser].escaped, tone: 'good' }
    default:
      return null
  }
}

export function formatTime(seconds: number): string {
  const hundredths = Math.floor(seconds * 100 + 1e-6)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${Math.floor(hundredths / 6000)}:${pad(Math.floor(hundredths / 100) % 60)},${pad(hundredths % 100)}`
}

const integers = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

export const formatInteger = (value: number): string => integers.format(Math.floor(value))

export const formatRanked = (ranking: Ranking, value: number): string =>
  ranking === 'lowestTime' ? formatTime(value) : `${formatInteger(value)} pts`
