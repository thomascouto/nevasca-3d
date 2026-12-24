export interface ThrowSpec {
  /** Seconds between waking and the first aim. */
  firstRest: number
  /** Seconds between one volley and the next aim. */
  rest: number
  /** Seconds the arm is raised before letting go. */
  windup: number
  /** Seconds in the air, with the landing spot already marked. */
  flight: number
  /** Closer than this it stops throwing and tries to grab. */
  minGap: number
  /** Splash radius on the snow. */
  radius: number
  /** Skiers flying higher than this clear the splash. */
  height: number
  /** Most snowballs in one volley; hunts start with one and add one each time. */
  volley: number
  /** Sideways distance between snowballs of a volley. */
  spread: number
}

export interface Arm {
  phase: 'resting' | 'aiming'
  left: number
  volleys: number
}

export interface Snowball {
  from: { x: number; d: number }
  /** Landing spot, fixed when it leaves the hand. */
  x: number
  d: number
  age: number
  spec: ThrowSpec
}

interface Thrower {
  x: number
  d: number
  hunts: number
}

interface Moving {
  x: number
  d: number
  speed: number
  heading: number
}

export type ArmSignal = { type: 'aimed' } | { type: 'thrown'; balls: Snowball[] } | null

export const restArm = (spec: ThrowSpec): Arm => ({ phase: 'resting', left: spec.firstRest, volleys: 0 })

/** Snowballs of a volley: one where the skier is heading, the rest beside it, alternating sides. */
function volley(spec: ThrowSpec, thrower: Thrower, target: Moving, volleys: number): Snowball[] {
  const count = Math.min(spec.volley, thrower.hunts)
  const firstSide = volleys % 2 === 0 ? 1 : -1
  return Array.from({ length: count }, (_, index) => {
    const step = Math.ceil(index / 2) * (index % 2 === 0 ? -1 : 1)
    return {
      from: { x: thrower.x, d: thrower.d },
      x: target.x + Math.sin(target.heading) * target.speed * spec.flight + step * firstSide * spec.spread,
      d: target.d + Math.cos(target.heading) * target.speed * spec.flight,
      age: 0,
      spec,
    }
  })
}

/** Advances a throwing arm. While `isHeld`, it lowers the arm and waits without losing its turn. */
export function stepArm(
  arm: Arm,
  spec: ThrowSpec,
  thrower: Thrower,
  target: Moving,
  isHeld: boolean,
  dt: number,
): ArmSignal {
  if (isHeld || target.d - thrower.d < spec.minGap) {
    if (arm.phase === 'aiming') Object.assign(arm, { phase: 'resting', left: spec.windup })
    return null
  }
  arm.left -= dt
  if (arm.left > 0) return null
  if (arm.phase === 'resting') {
    Object.assign(arm, { phase: 'aiming', left: spec.windup })
    return { type: 'aimed' }
  }
  const balls = volley(spec, thrower, target, arm.volleys)
  Object.assign(arm, { phase: 'resting', left: spec.rest, volleys: arm.volleys + 1 })
  return { type: 'thrown', balls }
}

/** Ages the snowballs in place and returns the ones that just hit the snow. */
export function landSnowballs(balls: Snowball[], dt: number): Snowball[] {
  const landed: Snowball[] = []
  let kept = 0
  for (const ball of balls) {
    ball.age += dt
    if (ball.age >= ball.spec.flight) landed.push(ball)
    else balls[kept++] = ball
  }
  balls.length = kept
  return landed
}
