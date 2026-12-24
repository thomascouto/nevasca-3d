import { CHASERS, type Chaser, type ChaserKind, type ChaserSpec, createChaser, gapTo, mustYield, stepChaser } from './chaser'
import { touches } from './collision'
import type { Controls } from './controls'
import { CourseProgress, isOnPiste } from './course'
import { MODES, type ModeId, type ModeSpec } from './modes'
import { MOVERS, type Mover, type MoverKind, Traffic, knockDown } from './movers'
import { type ContactEffect, OBSTACLES, type Obstacle, type ObstacleKind } from './obstacles'
import { type Player, crash, createPlayer, launch, stepPlayer } from './player'
import { createRandom } from './random'
import { type RunTally, officialTime, totalScore } from './scoring'
import { Slope } from './slope'
import { type Arm, type Snowball, landSnowballs, restArm, stepArm } from './snowballs'
import type { Landing } from './tricks'

export type CrashCause = ObstacleKind | MoverKind | 'landing' | 'snowball'

export type EndReason = 'caught' | 'finished' | 'timeUp' | 'abandoned'

export type GameEvent =
  | { type: 'hopped' }
  | { type: 'launched'; from: 'ramp' | 'bump' }
  | { type: 'landed'; landing: Landing }
  | { type: 'crashed'; cause: CrashCause }
  | { type: 'stumbled'; cause: CrashCause }
  | { type: 'recovered' }
  | { type: 'turboStarted' }
  | { type: 'courseStarted' }
  | { type: 'gatePassed'; index: number }
  | { type: 'gateMissed'; index: number }
  | { type: 'chaserWoke'; chaser: ChaserKind }
  | { type: 'chaserEscaped'; chaser: ChaserKind }
  | { type: 'throwAimed'; chaser: ChaserKind }
  | { type: 'snowballThrown'; chaser: ChaserKind }
  | { type: 'snowballLanded'; x: number; d: number }
  | { type: 'ended'; reason: EndReason }

const MAX_STEP = 1 / 60
const ESCAPE_POINTS = 500
const STUMBLE_SPEED = 0.45
const SNOWBALL_SPEED = 0.6
const RAMP_MIN_SPEED = 5

/** A chaser currently after the skier. */
export interface Threat {
  kind: ChaserKind
  gap: number
  isAiming: boolean
}

/** One run from the top of the slope to its end. Pure simulation: no DOM, clock or storage. */
export class GameSession {
  readonly mode: ModeSpec
  readonly player: Player = createPlayer()
  readonly slope: Slope
  readonly traffic: Traffic | null
  readonly chasers: readonly Chaser[]
  /** Snowballs in the air, on their way to a marked spot. */
  readonly snowballs: Snowball[] = []
  readonly progress: CourseProgress | null

  seconds = 0
  stylePoints = 0
  crashes = 0
  endReason: EndReason | null = null
  caughtBy: ChaserKind | null = null

  private events: GameEvent[] = []
  private readonly arms = new Map<Chaser, Arm>()
  private readonly toppled = new WeakSet<Obstacle>()

  constructor(
    readonly modeId: ModeId,
    seed: number,
  ) {
    this.mode = MODES[modeId]
    const { course, chasers, hasTraffic } = this.mode
    this.slope = new Slope({
      seed,
      placements: course?.placements,
      isReserved: course ? (x, d) => isOnPiste(course, x, d) : undefined,
    })
    this.traffic = hasTraffic ? new Traffic(createRandom(seed)) : null
    this.chasers = chasers.map((kind) => createChaser(kind))
    this.progress = course ? new CourseProgress(course) : null
    this.slope.focus(0, 0)
  }

  get tally(): RunTally {
    return {
      distance: this.player.d,
      stylePoints: this.stylePoints,
      crashes: this.crashes,
      seconds: this.seconds,
      gatesMissed: this.progress?.missed ?? 0,
      reachedFinish: this.progress?.finished ?? false,
    }
  }

  get score(): number {
    return totalScore(this.mode, this.tally)
  }

  get time(): number {
    return officialTime(this.mode, this.tally)
  }

  /** Chasers hunting right now, closest first. */
  get threats(): Threat[] {
    return this.chasers
      .filter(({ phase }) => phase === 'hunting')
      .map((chaser) => ({
        kind: chaser.kind,
        gap: gapTo(chaser, this.player),
        isAiming: this.isAiming(chaser),
      }))
      .sort((a, b) => a.gap - b.gap)
  }

  isAiming(chaser: Chaser): boolean {
    return this.arms.get(chaser)?.phase === 'aiming'
  }

  isToppled(obstacle: Obstacle): boolean {
    return this.toppled.has(obstacle)
  }

  /** Ends the run early, keeping what was earned so far. */
  abandon(): void {
    this.endReason ??= 'abandoned'
  }

  /** Advances the run, split into small steps so nothing tunnels through an obstacle. */
  step(dt: number, controls: Controls): GameEvent[] {
    this.events = []
    let remaining = dt
    while (remaining > 1e-6 && !this.endReason) {
      const slice = Math.min(MAX_STEP, remaining)
      this.tick(slice, controls)
      remaining -= slice
    }
    return this.events
  }

  private tick(dt: number, controls: Controls): void {
    const from = { x: this.player.x, d: this.player.d }
    for (const signal of stepPlayer(this.player, controls, dt)) {
      this.events.push(signal)
      if (signal.type !== 'landed') continue
      if (signal.landing.clean) this.stylePoints += signal.landing.points
      else this.crashInto('landing')
    }
    if (!this.progress || this.progress.started) this.seconds += dt

    this.slope.focus(this.player.x, this.player.d)
    this.traffic?.step(this.player, dt)
    this.resolveContacts(controls)
    this.advanceCourse(from)
    this.advanceSnowballs(dt)
    for (const chaser of this.chasers) this.advanceChaser(chaser, dt)
  }

  private resolveContacts(controls: Controls): void {
    const { player } = this
    if (player.phase === 'crashed') return
    for (const obstacle of this.slope.near(player.x, player.d)) {
      const spec = OBSTACLES[obstacle.kind]
      if (this.toppled.has(obstacle) || !touches(player, obstacle, spec)) continue
      if (this.applyContact(spec.effect, obstacle.kind, controls) && spec.effect === 'stumble') {
        this.toppled.add(obstacle)
      }
    }
    for (const mover of this.traffic?.movers ?? []) this.meet(mover, controls)
  }

  private meet(mover: Mover, controls: Controls): void {
    const spec = MOVERS[mover.kind]
    if (mover.fallen > 0 || !touches(this.player, mover, spec)) return
    if (this.applyContact(spec.effect, mover.kind, controls) && mover.kind !== 'groomer') knockDown(mover)
  }

  /** Returns whether the contact counted. */
  private applyContact(effect: ContactEffect, cause: CrashCause, controls: Controls): boolean {
    const { player } = this
    if (player.phase === 'crashed') return false
    const contacts: Record<ContactEffect, () => boolean> = {
      crash: () => {
        if (player.shield > 0) return false
        this.crashInto(cause)
        return true
      },
      stumble: () => this.trip(cause, STUMBLE_SPEED),
      bump: () => this.launchFrom('bump', 1.6 + player.speed * 0.11, controls),
      ramp: () => this.launchFrom('ramp', 4.8 + player.speed * 0.25, controls),
    }
    return contacts[effect]()
  }

  private trip(cause: CrashCause, keptSpeed: number): boolean {
    if (this.player.shield > 0) return false
    this.player.speed *= keptSpeed
    this.events.push({ type: 'stumbled', cause })
    return true
  }

  private launchFrom(from: 'ramp' | 'bump', climb: number, controls: Controls): boolean {
    if (this.player.phase !== 'skiing' || this.player.speed < RAMP_MIN_SPEED) return false
    launch(this.player, climb, controls)
    this.events.push({ type: 'launched', from })
    return true
  }

  private crashInto(cause: CrashCause): void {
    crash(this.player)
    this.crashes += 1
    this.events.push({ type: 'crashed', cause })
  }

  private advanceCourse(from: { x: number; d: number }): void {
    if (!this.progress) return
    for (const signal of this.progress.advance(from, this.player)) {
      if (signal.type === 'started') this.events.push({ type: 'courseStarted' })
      else if (signal.type === 'finished') this.end('finished')
      else this.events.push(signal)
    }
    const limit = this.mode.course?.timeLimit
    if (limit && this.seconds >= limit) this.end('timeUp')
  }

  private advanceChaser(chaser: Chaser, dt: number): void {
    const { kind } = chaser
    const { throws }: ChaserSpec = CHASERS[kind]
    const isWaiting = mustYield(chaser, this.chasers, this.player)
    const signal = stepChaser(chaser, this.player, dt, isWaiting)
    if (signal === 'woke') {
      if (throws) this.arms.set(chaser, restArm(throws))
      this.events.push({ type: 'chaserWoke', chaser: kind })
    }
    if (signal === 'caught') {
      this.caughtBy ??= kind
      this.end('caught')
    }
    if (signal === 'escaped') {
      this.arms.delete(chaser)
      this.stylePoints += ESCAPE_POINTS
      this.events.push({ type: 'chaserEscaped', chaser: kind })
    }

    const arm = this.arms.get(chaser)
    if (!arm || !throws || chaser.phase !== 'hunting') return
    const isHeld = isWaiting || this.player.phase === 'crashed' || this.player.shield > 0
    const move = stepArm(arm, throws, chaser, this.player, isHeld, dt)
    if (move?.type === 'aimed') this.events.push({ type: 'throwAimed', chaser: kind })
    if (move?.type === 'thrown') {
      this.snowballs.push(...move.balls)
      this.events.push({ type: 'snowballThrown', chaser: kind })
    }
  }

  private advanceSnowballs(dt: number): void {
    for (const { x, d, spec } of landSnowballs(this.snowballs, dt)) {
      this.events.push({ type: 'snowballLanded', x, d })
      const isHit = this.player.phase !== 'crashed' && touches(this.player, { x, d }, spec)
      if (isHit) this.trip('snowball', SNOWBALL_SPEED)
    }
  }

  private end(reason: EndReason): void {
    if (this.endReason) return
    this.endReason = reason
    this.events.push({ type: 'ended', reason })
  }
}
