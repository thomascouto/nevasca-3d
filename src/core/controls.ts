/** Device-independent player intent, sampled once per simulation step. */
export interface Controls {
  /** -1 (left) to 1 (right). Turns on the ground, spins in the air. */
  steer: number
  /** Absolute heading requested by a pointing device, in radians, or null. */
  aim: number | null
  /** Point the skis straight down the fall line. */
  tuck: boolean
  brake: boolean
  turbo: boolean
  /** Hop on the ground, grab the skis in the air. */
  action: boolean
  /** -1 (backflip) to 1 (front flip); only matters in the air. */
  flip: number
}

export const NEUTRAL_CONTROLS: Readonly<Controls> = {
  steer: 0,
  aim: null,
  tuck: false,
  brake: false,
  turbo: false,
  action: false,
  flip: 0,
}
