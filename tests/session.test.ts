import { describe, expect, it } from 'vitest'
import { type Controls, NEUTRAL_CONTROLS } from '../src/core/controls'
import { pisteCentre } from '../src/core/course'
import type { ModeId } from '../src/core/modes'
import { type GameEvent, GameSession } from '../src/core/session'

const FRAME = 1 / 60

function play(session: GameSession, pilot: (session: GameSession) => Partial<Controls>, seconds: number) {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds && !session.endReason; t += FRAME) {
    events.push(...session.step(FRAME, { ...NEUTRAL_CONTROLS, ...pilot(session) }))
  }
  return events
}

const straightDown = () => ({ tuck: true })

/** Looks a little ahead on the racing line and points the skis at it. */
function racer({ mode, player }: GameSession): Partial<Controls> {
  const lookAhead = 9
  const target = mode.course ? pisteCentre(mode.course, player.d + lookAhead) : 0
  return { aim: Math.atan2(target - player.x, lookAhead) }
}

const placedAhead = (kind: 'boulder' | 'snowman' | 'kicker') => {
  const session = new GameSession('slalom', 1)
  const obstacle = { kind, x: 0, d: 60, scale: 1, rotation: 0 }
  session.slope.near = () => [obstacle]
  return session
}

describe('GameSession contacts', () => {
  it('crashes into a boulder, gets up and rides on', () => {
    const session = placedAhead('boulder')
    const events = play(session, straightDown, 15)
    expect(events.filter(({ type }) => type === 'crashed')).toEqual([{ type: 'crashed', cause: 'boulder' }])
    expect(events).toContainEqual({ type: 'recovered' })
    expect(session.player.d).toBeGreaterThan(80)
  })

  it('is slowed once by a snowman, which stays down', () => {
    const session = placedAhead('snowman')
    const events = play(session, straightDown, 10)
    expect(events.filter(({ type }) => type === 'stumbled')).toHaveLength(1)
    expect(session.crashes).toBe(0)
  })

  it('launches from a kicker and pays for a clean spin', () => {
    const session = placedAhead('kicker')
    const pilot = ({ player }: GameSession): Partial<Controls> =>
      player.air ? { steer: Math.abs(player.air.yaw) < 5.4 ? 1 : 0 } : { tuck: true }
    const events = play(session, pilot, 10)
    expect(events).toContainEqual({ type: 'launched', from: 'ramp' })
    expect(session.crashes).toBe(0)
    expect(session.stylePoints).toBe(100)
  })

  it('crashes when it lands mid-flip', () => {
    const session = placedAhead('kicker')
    const pilot = ({ player }: GameSession): Partial<Controls> =>
      player.air ? { flip: Math.abs(player.air.pitch) < Math.PI ? -1 : 0 } : { tuck: true }
    const events = play(session, pilot, 10)
    expect(events).toContainEqual({ type: 'crashed', cause: 'landing' })
    expect(session.stylePoints).toBe(0)
  })
})

describe('GameSession modes', () => {
  it.each<ModeId>(['slalom', 'gorge'])('%s can be completed without missing a gate', (mode) => {
    const session = new GameSession(mode, 11)
    const events = play(session, racer, 200)
    expect(events.at(-1)).toEqual({ type: 'ended', reason: 'finished' })
    expect(session.progress?.missed).toBe(0)
    expect(session.crashes).toBe(0)
    expect(session.time).toBeCloseTo(session.seconds)
  })

  it('charges missed gates on the final time', () => {
    const session = new GameSession('slalom', 11)
    play(session, straightDown, 200)
    expect(session.progress?.missed).toBeGreaterThan(0)
    expect(session.time).toBeCloseTo(session.seconds + (session.progress?.missed ?? 0) * 3)
  })

  it('ends freestyle at the finish with a time bonus, or when time runs out', () => {
    const finished = new GameSession('freestyle', 1)
    play(finished, straightDown, 120)
    expect(finished.endReason).toBe('finished')
    expect(finished.seconds).toBeLessThan(75)

    const slow = new GameSession('freestyle', 1)
    play(slow, ({ player }) => (player.d < 20 ? { tuck: true } : { brake: true }), 120)
    expect(slow.endReason).toBe('timeUp')
    expect(slow.score).toBe(0)
  })

  it('ends the free descent when the chaser arrives', () => {
    const session = new GameSession('free', 4)
    const events = play(session, straightDown, 600)
    expect(events).toContainEqual({ type: 'chaserWoke', chaser: 'rumbler' })
    expect(session.endReason).toBe('caught')
    expect(session.score).toBeGreaterThanOrEqual(1500)
  })

  it('gives the same result for any frame rate', () => {
    const run = (frame: number) => {
      const session = new GameSession('slalom', 9)
      for (let t = 0; t < 600; t++) if (t % (frame * 60) === 0) session.step(frame, { ...NEUTRAL_CONTROLS, tuck: true })
      return session.player.d
    }
    expect(run(2 / 60)).toBeCloseTo(run(1 / 60), 3)
  })

  it('stops the clock and the world once abandoned', () => {
    const session = new GameSession('free', 1)
    play(session, straightDown, 3)
    session.abandon()
    const { seconds } = session
    expect(session.step(1, NEUTRAL_CONTROLS)).toEqual([])
    expect(session.seconds).toBe(seconds)
  })
})
