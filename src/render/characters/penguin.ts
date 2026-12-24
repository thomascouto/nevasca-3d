import type { Mover } from '../../core/movers'
import type { Character } from '../sculpture/character'
import type { Actor } from './actor'
import { modelOf } from './library'
import type { Accessory, PenguinJoint } from './sculptures/penguin'

function waddle({ joints, rest }: Character<PenguinJoint>, age: number): void {
  const step = Math.sin(age * 9)
  joints.body.rotation.set(-0.06, step * 0.16, step * 0.17)
  joints.body.position.copy(rest.body).setY(rest.body.y + Math.abs(step) * 0.025)
  joints.chest.rotation.set(0, -step * 0.1, -step * 0.05)
  joints.head.rotation.set(Math.sin(age * 18) * 0.04, Math.sin(age * 1.3) * 0.45, -step * 0.12)
  joints.beak.rotation.x = Math.max(0, Math.sin(age * 2.3) - 0.75) * -1.6
  joints.scarf.rotation.set(-0.1 + Math.abs(step) * 0.15, 0, -step * 0.25)
  for (const [name, side] of [['R', 1], ['L', -1]] as const) {
    const lift = Math.max(0, side * step)
    joints[`foot${name}`].position.copy(rest[`foot${name}`])
    joints[`foot${name}`].position.y += lift * 0.06
    joints[`foot${name}`].position.z -= Math.cos(age * 9) * side * 0.06
    joints[`foot${name}`].rotation.x = lift * 0.4
    joints[`flipper${name}`].rotation.set(0, 0, side * (0.45 + Math.sin(age * 18 + side) * 0.14))
  }
}

function slideOnBelly({ joints, rest }: Character<PenguinJoint>, timeLeft: number): void {
  const flap = Math.sin(timeLeft * 24)
  joints.body.position.copy(rest.body).setY(0.24)
  joints.body.rotation.set(-1.45, 0, flap * 0.06)
  joints.chest.rotation.set(0.2, 0, 0)
  joints.head.rotation.set(0.95, flap * 0.1, 0)
  joints.beak.rotation.x = -0.5
  for (const [name, side] of [['R', 1], ['L', -1]] as const) {
    joints[`flipper${name}`].rotation.set(0, 0, side * (1 + flap * 0.45))
    joints[`foot${name}`].position.set(rest[`foot${name}`].x, 0.22, 0.24)
    joints[`foot${name}`].rotation.x = -1.7 + flap * side * 0.3
  }
}

/** Raw penguin model, also used as the groomer's driver. */
export const spawnPenguin = (accessory: Accessory): Character<PenguinJoint> => modelOf(accessory === 'scarf' ? 'penguinScarf' : 'penguinBeanie').spawn()

/** Penguin waddling across the slope in line. */
export function createPenguin(id: number): Actor<Mover> {
  const character = spawnPenguin(id % 3 === 0 ? 'beanie' : 'scarf')
  character.root.scale.setScalar(0.92 + (id % 4) * 0.06)
  return {
    root: character.root,
    dispose: character.dispose,
    animate: ({ age, fallen }) => (fallen > 0 ? slideOnBelly(character, fallen) : waddle(character, age)),
  }
}
