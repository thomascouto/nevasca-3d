import type { Controls } from './controls'
import { DEG, clamp, easeTo, moveTo } from './math'
import { type AirState, type Landing, judgeLanding, stepAir, takeOff } from './tricks'

export const CRUISE_SPEED = 22
export const TURBO_SPEED = 34
export const MAX_HEADING = 90 * DEG

const TURN_RATE = 135 * DEG
const TUCK_RATE = 170 * DEG
const AIM_RATE = 200 * DEG
const BRAKE_FORCE = 17
const GRAVITY = 15
const HOP_SPEED = 4.4
const SIDE_STEP_SPEED = 1.8
const TURBO_DRAIN = 0.2
const TURBO_REFILL = 0.1
const TURBO_MIN_CHARGE = 0.2
/** How long a crash keeps the skier down. */
export const CRASH_SECONDS = 1.5
const SHIELD_SECONDS = 1.6

export type PlayerPhase = 'skiing' | 'airborne' | 'crashed'

export interface Player {
  /** Lateral position in metres; right is positive. */
  x: number
  /** Distance travelled down the slope in metres. */
  d: number
  /** Height above the snow in metres. */
  h: number
  climb: number
  speed: number
  /** 0 is straight down; ±90° is sideways. Right is positive. */
  heading: number
  phase: PlayerPhase
  crashTimer: number
  /** Seconds left of immunity after getting up. */
  shield: number
  /** Turbo charge from 0 to 1. */
  turbo: number
  turboActive: boolean
  braking: boolean
  air: AirState | null
  actionHeld: boolean
}

export type PlayerSignal =
  | { type: 'hopped' }
  | { type: 'landed'; landing: Landing }
  | { type: 'recovered' }
  | { type: 'turboStarted' }

export function createPlayer(): Player {
  return {
    x: 0,
    d: 0,
    h: 0,
    climb: 0,
    speed: 0,
    heading: MAX_HEADING,
    phase: 'skiing',
    crashTimer: 0,
    shield: 0,
    turbo: 1,
    turboActive: false,
    braking: false,
    air: null,
    actionHeld: false,
  }
}

export function launch(player: Player, climb: number, controls: Controls): void {
  player.phase = 'airborne'
  player.climb = climb
  player.braking = false
  player.air = takeOff(controls)
}

export function crash(player: Player): void {
  player.phase = 'crashed'
  player.crashTimer = CRASH_SECONDS
  player.speed = 0
  player.h = 0
  player.climb = 0
  player.air = null
  player.turboActive = false
  player.braking = false
}

const travel = (player: Player, dt: number): void => {
  player.x += Math.sin(player.heading) * player.speed * dt
  player.d += Math.cos(player.heading) * player.speed * dt
}

function steer(player: Player, controls: Controls, dt: number): void {
  if (controls.steer !== 0) {
    const turned = player.heading + controls.steer * TURN_RATE * dt
    player.heading = clamp(turned, -MAX_HEADING, MAX_HEADING)
    const sideways = Math.abs(player.heading) >= MAX_HEADING - 0.01
    const pushing = Math.sign(controls.steer) === Math.sign(player.heading)
    if (sideways && pushing && player.speed < 0.5) {
      player.x += Math.sign(controls.steer) * SIDE_STEP_SPEED * dt
    }
  } else if (controls.tuck) {
    player.heading = moveTo(player.heading, 0, TUCK_RATE * dt)
  } else if (controls.aim !== null) {
    const target = clamp(controls.aim, -MAX_HEADING, MAX_HEADING)
    player.heading = moveTo(player.heading, target, AIM_RATE * dt)
  }
}

function updateTurbo(player: Player, wanted: boolean, dt: number): boolean {
  const wasActive = player.turboActive
  const enough = wasActive ? player.turbo > 0 : player.turbo >= TURBO_MIN_CHARGE
  player.turboActive = wanted && enough
  const change = player.turboActive ? -TURBO_DRAIN : TURBO_REFILL
  player.turbo = clamp(player.turbo + change * dt, 0, 1)
  return player.turboActive && !wasActive
}

function updateSpeed(player: Player, brake: boolean, dt: number): void {
  player.braking = brake && player.speed > 0
  if (brake) {
    player.speed = moveTo(player.speed, 0, BRAKE_FORCE * dt)
    return
  }
  const top = player.turboActive ? TURBO_SPEED : CRUISE_SPEED
  const target = top * Math.max(0, Math.cos(player.heading)) ** 0.7
  const rate = target < player.speed ? 1 : player.turboActive ? 1.3 : 0.65
  player.speed = easeTo(player.speed, target, rate, dt)
  if (target < 0.01 && player.speed < 0.6) player.speed = 0
}

function stepGround(player: Player, controls: Controls, dt: number): PlayerSignal[] {
  const signals: PlayerSignal[] = []
  steer(player, controls, dt)
  if (updateTurbo(player, controls.turbo && !controls.brake, dt)) {
    signals.push({ type: 'turboStarted' })
  }
  updateSpeed(player, controls.brake, dt)
  travel(player, dt)
  if (controls.action && !player.actionHeld) {
    launch(player, HOP_SPEED, controls)
    signals.push({ type: 'hopped' })
  }
  return signals
}

function stepAirborne(player: Player, air: AirState, controls: Controls, dt: number): PlayerSignal[] {
  stepAir(air, controls, dt)
  travel(player, dt)
  player.climb -= GRAVITY * dt
  player.h += player.climb * dt
  if (player.h > 0) return []

  const landing = judgeLanding(air)
  player.h = 0
  player.climb = 0
  player.air = null
  player.phase = 'skiing'
  return [{ type: 'landed', landing }]
}

function stepCrashed(player: Player, dt: number): PlayerSignal[] {
  player.crashTimer -= dt
  if (player.crashTimer > 0) return []
  player.phase = 'skiing'
  player.heading = 0
  player.shield = SHIELD_SECONDS
  return [{ type: 'recovered' }]
}

/** Advances the skier by `dt` seconds and reports what happened. */
export function stepPlayer(player: Player, controls: Controls, dt: number): PlayerSignal[] {
  player.shield = Math.max(0, player.shield - dt)
  let signals: PlayerSignal[]
  if (player.phase === 'crashed') signals = stepCrashed(player, dt)
  else if (player.air) signals = stepAirborne(player, player.air, controls, dt)
  else signals = stepGround(player, controls, dt)
  player.actionHeld = controls.action
  return signals
}
