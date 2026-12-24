import { describe, expect, it } from 'vitest'
import { CHASERS, createChaser, stepChaser } from '../src/core/chaser'
import { type Controls, NEUTRAL_CONTROLS } from '../src/core/controls'
import { MODES } from '../src/core/modes'
import { type GameEvent, GameSession } from '../src/core/session'
import { type Snowball, restArm, stepArm } from '../src/core/snowballs'
import { CHASER_TEXTS, MODE_TEXTS, endText, noticeFor } from '../src/ui/texts'

const DT = 1 / 60
const { throws } = CHASERS.hailer
type Pilot = (session: GameSession) => Partial<Controls>

/** An endless descent with nothing on the slope but the chasers. */
function emptySlope(wakeAt: { rumbler: number; hailer: number }, turbo = 1) {
  const session = new GameSession('free', 1)
  session.slope.near = () => []
  if (session.traffic) session.traffic.step = () => {}
  for (const chaser of session.chasers) chaser.wakeAt = wakeAt[chaser.kind]
  Object.assign(session.player, { heading: 0, speed: 22, turbo })
  return session
}

function ride(session: GameSession, pilot: Pilot, seconds: number) {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds && !session.endReason; t += DT) {
    events.push(...session.step(DT, { ...NEUTRAL_CONTROLS, ...pilot(session) }))
  }
  return events
}

const cruise: Pilot = () => ({ tuck: true })
const sprint: Pilot = ({ threats }) => ({ tuck: true, turbo: threats.length > 0 })

/** Steers to the heading that ends up farthest from every marked spot. */
const dodge: Pilot = ({ player, snowballs }) => {
  if (snowballs.length === 0) return { tuck: true }
  const clearance = (heading: number) =>
    Math.min(
      ...snowballs.map((ball) => Math.abs(player.x + Math.sin(heading) * player.speed * (ball.spec.flight - ball.age) - ball.x)),
    )
  return { aim: [0, -0.3, 0.3, -0.6, 0.6].reduce((best, heading) => (clearance(heading) > clearance(best) ? heading : best)) }
}

const hits = (events: readonly GameEvent[]) =>
  events.filter((event) => event.type === 'stumbled' && event.cause === 'snowball').length

describe('hailer', () => {
  it('hunts only in the endless descent, from 2500 m', () => {
    expect(MODES.free.chasers).toContain('hailer')
    for (const id of ['slalom', 'gorge', 'freestyle'] as const) expect(MODES[id].chasers).toHaveLength(0)
    const chaser = createChaser('hailer')
    expect(stepChaser(chaser, { x: 0, d: 2499, h: 0 }, DT)).toBeNull()
    expect(stepChaser(chaser, { x: 0, d: 2500, h: 0 }, DT)).toBe('woke')
  })

  it('weaves around the line of the skier, then closes in on it', () => {
    const chaser = createChaser('hailer', 0)
    const xs: number[] = []
    for (let t = 0; t < 8; t += DT) {
      stepChaser(chaser, { x: 0, d: t * 22, h: 0 }, DT)
      xs.push(chaser.x)
    }
    expect(Math.max(...xs)).toBeGreaterThan(3)
    expect(Math.min(...xs)).toBeLessThan(-3)
    stepChaser(chaser, { x: 0, d: chaser.d + 1, h: 5 }, DT)
    expect(Math.abs(chaser.x)).toBeLessThan(5)
  })

  it('hits and finally grabs a skier who ignores the targets', () => {
    const session = emptySlope({ rumbler: Infinity, hailer: 0 })
    const events = ride(session, cruise, 60)
    expect(hits(events)).toBeGreaterThan(1)
    expect(session.caughtBy).toBe('hailer')
    expect(events.at(-1)).toEqual({ type: 'ended', reason: 'caught' })
  })

  it('can be outlasted by dodging alone', () => {
    const session = emptySlope({ rumbler: Infinity, hailer: 0 }, 0)
    const events = ride(session, dodge, 30)
    expect(hits(events)).toBe(0)
    expect(events).toContainEqual({ type: 'chaserEscaped', chaser: 'hailer' })
  })

  it('is outrun with the turbo even when every snowball lands', () => {
    const session = emptySlope({ rumbler: Infinity, hailer: 0 })
    expect(ride(session, sprint, 30)).toContainEqual({ type: 'chaserEscaped', chaser: 'hailer' })
    expect(session.endReason).toBeNull()
  })
})

describe('both chasers at once', () => {
  it.each([0, 0.5, 1])('stay escapable starting with %d of turbo', (turbo) => {
    const session = emptySlope({ rumbler: 0, hailer: 0 }, turbo)
    let together = 0
    const events = ride(session, (current) => {
      if (current.threats.length === 2) together += DT
      return { ...dodge(current), turbo: current.threats.length > 0 }
    }, 90)
    expect(session.endReason).toBeNull()
    expect(together).toBeGreaterThan(1)
    for (const chaser of ['rumbler', 'hailer'] as const) expect(events).toContainEqual({ type: 'chaserEscaped', chaser })
  })

  it('lists them closest first', () => {
    const session = emptySlope({ rumbler: 0, hailer: 0 })
    ride(session, cruise, 0.5)
    expect(session.threats.map(({ kind }) => kind)).toEqual(['hailer', 'rumbler'])
  })

  it('keeps the hailer asleep while the avalanche is close', () => {
    const session = emptySlope({ rumbler: 0, hailer: 0 })
    const [rumbler] = session.chasers
    Object.assign(rumbler, { phase: 'hunting', d: -20, speed: 22, breath: 40 })
    ride(session, cruise, 3)
    expect(session.threats.map(({ kind }) => kind)).toEqual(['rumbler'])
  })
})

describe('snowballs', () => {
  const thrower = { x: 0, d: 0, hunts: 1 }
  const skier = { x: 0, d: 40, speed: 20, heading: 0 }

  function firstVolley(hunts: number) {
    const arm = restArm(throws)
    let aimedAt = 0
    for (let t = 0; t < 10; t += DT) {
      const signal = stepArm(arm, throws, { ...thrower, hunts }, skier, false, DT)
      if (signal?.type === 'aimed') aimedAt = t
      if (signal?.type === 'thrown') return { balls: signal.balls, warning: t - aimedAt + throws.flight }
    }
    throw new Error('it never threw')
  }

  it('gives two seconds of warning and marks where the skier is heading', () => {
    const { balls, warning } = firstVolley(1)
    expect(warning).toBeGreaterThan(2)
    expect(balls).toHaveLength(1)
    expect(balls[0].x).toBeCloseTo(0)
    expect(balls[0].d).toBeCloseTo(40 + 20 * throws.flight)
  })

  it('throws more each hunt, always leaving a gap to ski through', () => {
    expect(firstVolley(2).balls).toHaveLength(2)
    const xs = firstVolley(9).balls.map(({ x }) => x).sort((a, b) => a - b)
    expect(xs).toHaveLength(3)
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(2 * throws.radius + 1)
  })

  it('holds fire up close and while told to wait', () => {
    const arm = restArm(throws)
    for (let t = 0; t < 10; t += DT) {
      expect(stepArm(arm, throws, thrower, { ...skier, d: 5 }, false, DT)).toBeNull()
      expect(stepArm(arm, throws, thrower, skier, true, DT)).toBeNull()
    }
  })

  it.each([
    { name: 'stumbles a skier on the target', h: 0, x: 0, expected: 1 },
    { name: 'misses a skier beside it', h: 0, x: 3, expected: 0 },
    { name: 'misses a skier jumping over it', h: 2, x: 0, expected: 0 },
  ])('$name', ({ h, x, expected }) => {
    const session = emptySlope({ rumbler: Infinity, hailer: Infinity })
    Object.assign(session.player, { h, x, speed: 0 })
    if (h > 0) Object.assign(session.player, { phase: 'airborne', air: { yaw: 0, pitch: 0, grabbing: false } })
    const ball: Snowball = { from: { x: 0, d: -20 }, x: 0, d: 0, age: throws.flight - DT / 2, spec: throws }
    session.snowballs.push(ball)
    const events = session.step(DT, { ...NEUTRAL_CONTROLS, brake: true })
    expect(events).toContainEqual({ type: 'snowballLanded', x: 0, d: 0 })
    expect(hits(events)).toBe(expected)
    expect(session.snowballs).toHaveLength(0)
  })
})

describe('chaser texts', () => {
  it('names whoever woke and whoever caught the skier', () => {
    expect(noticeFor({ type: 'chaserWoke', chaser: 'hailer' }, 0)?.text).toContain('Granizo')
    expect(noticeFor({ type: 'chaserWoke', chaser: 'rumbler' }, 0)?.text).toContain('Roncadora')
    expect(endText('caught', 'hailer').title).toContain('Granizo')
    expect(endText('caught', 'rumbler').title).toContain('Roncadora')
  })

  it('states the wake distances used by the simulation', () => {
    for (const kind of MODES.free.chasers) {
      expect(MODE_TEXTS.free.pitch).toContain(CHASER_TEXTS[kind].name)
      expect(MODE_TEXTS.free.pitch).toContain(`${CHASERS[kind].firstWake.toLocaleString('pt-BR')} m`)
    }
  })
})
