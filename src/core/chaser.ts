import { clamp, moveTo } from './math'
import type { ThrowSpec } from './snowballs'

export interface ChaserSpec {
  /** Distance down the slope at which it first wakes. */
  firstWake: number
  /** How far behind the skier it appears. */
  wakeGap: number
  /** Gap at which it gives up. */
  escapeGap: number
  /** Distance it sleeps for after giving up. */
  restDistance: number
  huntSeconds: number
  baseSpeed: number
  speedPerHunt: number
  maxSpeed: number
  lateralSpeed: number
  /** Side-to-side swing around the skier's line, or null to follow it directly. */
  weave: { width: number; rate: number } | null
  /** Reach of its bite: a skier above `height` is out of it. */
  bite: { length: number; width: number; height: number }
  /** Ranged attack, or null when it only bites. */
  throws: ThrowSpec | null
  /** Stays asleep and holds its fire while another chaser is close to the skier. */
  yields: boolean
}

/** Everything that hunts the skier. A new kind needs an entry here, in `render/chaserView` and in `ui/texts`. */
export const CHASERS = {
  rumbler: {
    firstWake: 1500,
    wakeGap: 60,
    escapeGap: 90,
    restDistance: 900,
    huntSeconds: 42,
    baseSpeed: 25,
    speedPerHunt: 0.9,
    maxSpeed: 28.5,
    lateralSpeed: 13,
    weave: null,
    bite: { length: 2.5, width: 4.5, height: 3.5 },
    throws: null,
    yields: false,
  },
  hailer: {
    firstWake: 2500,
    wakeGap: 42,
    escapeGap: 88,
    restDistance: 1100,
    huntSeconds: 28,
    baseSpeed: 22.2,
    speedPerHunt: 0.6,
    maxSpeed: 24.5,
    lateralSpeed: 10,
    weave: { width: 5, rate: 1.5 },
    bite: { length: 1.6, width: 1.5, height: 1.7 },
    throws: { firstRest: 1.8, rest: 3.2, windup: 0.8, flight: 1.25, minGap: 9, radius: 1.15, height: 1.3, volley: 3, spread: 4.2 },
    yields: true,
  },
} as const satisfies Record<string, ChaserSpec>

export type ChaserKind = keyof typeof CHASERS

export const CHASER_KINDS = Object.keys(CHASERS) as ChaserKind[]

export type ChaserPhase = 'asleep' | 'hunting' | 'fed'

export interface Chaser {
  readonly kind: ChaserKind
  phase: ChaserPhase
  x: number
  d: number
  speed: number
  /** Sideways speed in metres per second; right is positive. */
  drift: number
  /** Seconds left before it gives up. */
  breath: number
  wakeAt: number
  hunts: number
}

export type ChaserSignal = 'woke' | 'escaped' | 'caught' | null

interface Target {
  x: number
  d: number
  h: number
}

/** Gap under which a chaser counts as close to the skier. */
const CLOSE_GAP = 30
/** Gap over which a weave narrows until the chaser is on the skier's line. */
const WEAVE_FADE = 20

export const createChaser = (kind: ChaserKind, wakeAt: number = CHASERS[kind].firstWake): Chaser => ({
  kind,
  phase: 'asleep',
  x: 0,
  d: 0,
  speed: 0,
  drift: 0,
  breath: 0,
  wakeAt,
  hunts: 0,
})

export const gapTo = (chaser: Chaser, target: { d: number }): number => target.d - chaser.d

/** Whether a chaser that yields has to wait for another one to back off. */
export const mustYield = (chaser: Chaser, all: readonly Chaser[], target: { d: number }): boolean =>
  CHASERS[chaser.kind].yields &&
  all.some((other) => other !== chaser && other.phase === 'hunting' && gapTo(other, target) < CLOSE_GAP)

function wake(chaser: Chaser, spec: ChaserSpec, target: Target): void {
  chaser.phase = 'hunting'
  chaser.x = target.x
  chaser.d = target.d - spec.wakeGap
  chaser.speed = Math.min(spec.maxSpeed, spec.baseSpeed + chaser.hunts * spec.speedPerHunt)
  chaser.drift = 0
  chaser.breath = spec.huntSeconds
  chaser.hunts += 1
}

function pursue(chaser: Chaser, { weave, lateralSpeed }: ChaserSpec, target: Target, dt: number): void {
  chaser.d = Math.min(target.d, chaser.d + chaser.speed * dt)
  const swing = weave
    ? Math.sin(chaser.breath * weave.rate) * weave.width * clamp(gapTo(chaser, target) / WEAVE_FADE, 0, 1)
    : 0
  const x = moveTo(chaser.x, target.x + swing, lateralSpeed * dt)
  chaser.drift = (x - chaser.x) / dt
  chaser.x = x
}

/**
 * Advances a chaser. It is faster than a cruising skier and slower than a turbo,
 * and gives up when outrun or out of breath. `isWaiting` keeps a sleeping one asleep.
 */
export function stepChaser(chaser: Chaser, target: Target, dt: number, isWaiting = false): ChaserSignal {
  const spec: ChaserSpec = CHASERS[chaser.kind]
  if (chaser.phase === 'fed') return null
  if (chaser.phase === 'asleep') {
    if (isWaiting || target.d < chaser.wakeAt) return null
    wake(chaser, spec, target)
    return 'woke'
  }

  chaser.breath -= dt
  pursue(chaser, spec, target, dt)

  const { bite } = spec
  const gap = gapTo(chaser, target)
  if (gap <= bite.length && Math.abs(target.x - chaser.x) <= bite.width && target.h < bite.height) {
    chaser.phase = 'fed'
    return 'caught'
  }
  if (gap >= spec.escapeGap || chaser.breath <= 0) {
    chaser.phase = 'asleep'
    chaser.wakeAt = target.d + spec.restDistance
    return 'escaped'
  }
  return null
}
