import { HARE_HOP_RATE, type Mover, isHareSprinting } from '../../core/movers'
import { easeTo } from '../../core/math'
import type { Actor } from './actor'
import { modelOf } from './library'

/** Mountain hare: gallops in stretches, then sits up to look around. */
export function createHare(): Actor<Mover> {
  const character = modelOf('hare').spawn()
  const { joints, rest } = character
  let sitting = 0
  return {
    root: character.root,
    dispose: character.dispose,
    animate: (mover, dt) => {
      const { age, fallen } = mover
      const phase = age * HARE_HOP_RATE
      const stretch = Math.abs(Math.sin(phase))
      const rising = Math.cos(phase) * Math.sign(Math.sin(phase))
      sitting = easeTo(sitting, isHareSprinting(age) || fallen > 0 ? 0 : 1, 9, dt)
      const running = 1 - sitting
      const glance = Math.sin(age * 5) * sitting

      joints.body.position.copy(rest.body).setY(rest.body.y + sitting * 0.06)
      joints.body.rotation.set(running * rising * 0.35 + sitting * 0.75, 0, 0)
      joints.hips.rotation.x = running * (0.35 - stretch * 0.6) - sitting * 0.2
      joints.chest.rotation.x = running * (stretch * 0.35 - 0.2) + sitting * 0.15
      joints.head.rotation.set(-running * rising * 0.25 - sitting * 0.8, glance * 0.8, glance * 0.15)
      joints.tail.rotation.x = Math.sin(age * 23) * 0.25 * running
      const kick = running * (1 - stretch * 2)
      for (const [name, side] of [['R', 1], ['L', -1]] as const) {
        joints[`front${name}`].rotation.x = running * (stretch * 1.9 - 0.75) + side * running * 0.14 + sitting * 0.5
        joints[`thigh${name}`].rotation.x = kick * 0.95 + side * running * 0.08 - sitting * 0.62
        joints[`foot${name}`].rotation.x = -kick * 0.9 - sitting * 0.1
        joints[`ear${name}`].rotation.set(-running * (0.75 + rising * 0.2) + sitting * 0.12, 0, side * glance * 0.2)
        joints[`earTip${name}`].rotation.x = -running * (0.35 + rising * 0.3) - sitting * 0.12 * Math.max(0, side * glance)
      }
      if (fallen > 0) {
        joints.body.rotation.set(0, 0, 2.7)
        joints.body.position.y = 0.2
        for (const name of ['frontR', 'frontL', 'thighR', 'thighL'] as const) {
          joints[name].rotation.x = Math.sin(fallen * 14 + joints[name].position.x * 9) * 0.5
        }
      }
    },
  }
}
