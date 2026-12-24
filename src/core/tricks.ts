import type { Controls } from './controls'
import { DEG, TURN, easeTo } from './math'

const ROTATION_SPEED = 430 * DEG
const LANDING_TOLERANCE = 60 * DEG
const SETTLE_WINDOW = 75 * DEG
const SETTLE_RATE = 7
const MIN_GRAB_SECONDS = 0.25

export interface AirState {
  yaw: number
  pitch: number
  grabSeconds: number
  grabbing: boolean
  steerAtTakeoff: number
  flipAtTakeoff: number
  actionAtTakeoff: boolean
}

export type TrickKind = 'spin' | 'flip' | 'grab'

export interface TrickPart {
  kind: TrickKind
  count: number
  points: number
}

export interface Landing {
  clean: boolean
  parts: readonly TrickPart[]
  points: number
}

interface TrickSpec {
  kind: TrickKind
  count: (air: AirState) => number
  points: (count: number, air: AirState) => number
}

const fullTurns = (angle: number): number => Math.round(Math.abs(angle) / TURN)

const TRICKS: readonly TrickSpec[] = [
  { kind: 'spin', count: (air) => fullTurns(air.yaw), points: (n) => n * 100 + (n - 1) * 50 },
  { kind: 'flip', count: (air) => fullTurns(air.pitch), points: (n) => n * 150 + (n - 1) * 75 },
  {
    kind: 'grab',
    count: (air) => (air.grabSeconds >= MIN_GRAB_SECONDS ? 1 : 0),
    points: (_, air) => Math.round(air.grabSeconds * 8) * 10,
  },
]

export function takeOff(controls: Controls): AirState {
  return {
    yaw: 0,
    pitch: 0,
    grabSeconds: 0,
    grabbing: false,
    steerAtTakeoff: Math.sign(controls.steer),
    flipAtTakeoff: Math.sign(controls.flip),
    actionAtTakeoff: controls.action,
  }
}

const offBalance = (angle: number): number => angle - Math.round(angle / TURN) * TURN

const settle = (angle: number, dt: number): number => {
  const nearest = Math.round(angle / TURN) * TURN
  return Math.abs(angle - nearest) < SETTLE_WINDOW ? easeTo(angle, nearest, SETTLE_RATE, dt) : angle
}

export function stepAir(air: AirState, controls: Controls, dt: number): void {
  // Keys already held at take-off were meant for the ground, so they only count after a release.
  if (Math.sign(controls.steer) !== air.steerAtTakeoff) air.steerAtTakeoff = 0
  if (Math.sign(controls.flip) !== air.flipAtTakeoff) air.flipAtTakeoff = 0
  if (!controls.action) air.actionAtTakeoff = false

  const spin = air.steerAtTakeoff === 0 ? controls.steer : 0
  const flip = air.flipAtTakeoff === 0 ? controls.flip : 0
  air.yaw = spin === 0 ? settle(air.yaw, dt) : air.yaw + spin * ROTATION_SPEED * dt
  air.pitch = flip === 0 ? settle(air.pitch, dt) : air.pitch + flip * ROTATION_SPEED * dt
  air.grabbing = controls.action && !air.actionAtTakeoff
  if (air.grabbing) air.grabSeconds += dt
}

/** Scores a finished jump. An unbalanced landing is worth nothing. */
export function judgeLanding(air: AirState): Landing {
  const clean =
    Math.abs(offBalance(air.yaw)) <= LANDING_TOLERANCE &&
    Math.abs(offBalance(air.pitch)) <= LANDING_TOLERANCE
  if (!clean) return { clean, parts: [], points: 0 }

  const parts = TRICKS.flatMap((trick): TrickPart[] => {
    const count = trick.count(air)
    return count > 0 ? [{ kind: trick.kind, count, points: trick.points(count, air) }] : []
  })
  const variety = 1 + 0.5 * Math.max(0, parts.length - 1)
  const points = Math.round(parts.reduce((sum, part) => sum + part.points, 0) * variety)
  return { clean, parts, points }
}
