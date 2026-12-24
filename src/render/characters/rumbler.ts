import * as THREE from 'three'
import type { Chaser } from '../../core/chaser'
import { SURFACES } from '../sculpture/surfaces'
import type { Actor } from './actor'
import { modelOf } from './library'

const SNOWBALLS = [
  { x: -3.1, z: -0.7, size: 0.95 },
  { x: 3.2, z: -0.6, size: 1 },
  { x: -4.7, z: -0.1, size: 0.75 },
  { x: 4.9, z: 0, size: 0.8 },
  { x: -2.1, z: -1.5, size: 0.5 },
  { x: 2.2, z: -1.6, size: 0.55 },
  { x: -6.1, z: 0.9, size: 0.6 },
  { x: 6.2, z: 1, size: 0.55 },
] as const

/** The Rumbler: an avalanche that woke up hungry. */
export function createRumbler(): Actor<Chaser> {
  const character = modelOf('rumbler').spawn()
  const { joints, rest } = character
  const balls = SNOWBALLS.map(({ x, z, size }, index) => {
    const ball = new THREE.Mesh(modelOf('looseSnowball').geometry, SURFACES.snow)
    ball.castShadow = true
    ball.receiveShadow = true
    ball.scale.setScalar(size)
    ball.position.set(x, size * 0.8, z)
    ball.rotation.set(index, index * 2, 0)
    character.root.add(ball)
    return ball
  })
  let seconds = 0
  let effort = 1

  return {
    root: character.root,
    dispose: character.dispose,
    animate: ({ phase }, dt) => {
      seconds += dt
      const isFed = phase === 'fed'
      effort += ((isFed ? 0.3 : 1) - effort) * (1 - Math.exp(-3 * dt))
      const surge = seconds * 5.2
      const heave = Math.sin(surge * 2)

      joints.body.position.copy(rest.body).setY(rest.body.y + heave * 0.14 * effort)
      joints.body.rotation.set(-0.06 * effort + heave * 0.035 * effort, 0, Math.sin(surge) * 0.05 * effort)
      joints.face.position.copy(rest.face)
      joints.face.position.z -= (0.25 + Math.max(0, heave) * 0.3) * effort
      joints.face.rotation.set(Math.sin(surge * 2 + 0.7) * 0.06, Math.sin(surge * 0.5) * 0.12 * effort, -Math.sin(surge) * 0.05)
      const chew = Math.abs(Math.sin(seconds * 9))
      joints.jaw.rotation.x = isFed ? 0.02 + chew * 0.24 : 0.2 + Math.sin(surge * 2 + 1.5) * 0.14
      joints.crest1.rotation.x = Math.sin(surge * 2 - 0.6) * 0.07 * effort
      joints.crest2.rotation.x = Math.sin(surge * 2 - 1.3) * 0.13 * effort
      joints.crest3.rotation.x = Math.sin(surge * 2 - 2) * 0.22 * effort
      for (const [name, side] of [['R', 1], ['L', -1]] as const) {
        const reach = Math.sin(surge + (side * Math.PI) / 2)
        const shoulder = joints[`shoulder${name}`]
        shoulder.position.copy(rest[`shoulder${name}`])
        shoulder.position.z -= reach * 0.7 * effort
        shoulder.position.y += Math.cos(surge + (side * Math.PI) / 2) * 0.28 * effort
        shoulder.rotation.y = side * reach * 0.16 * effort
        joints[`wave${name}`].rotation.set(0, 0, side * Math.sin(surge * 2 - 1) * 0.14 * effort)
        joints[`brow${name}`].position.copy(rest[`brow${name}`])
        joints[`brow${name}`].position.y += isFed ? 0.12 : Math.sin(surge * 2) * 0.05 - 0.06
        const blink = seconds % 4.1 < 0.14 || (isFed && chew < 0.4) ? 0.12 : 1
        joints[`eye${name}`].scale.y += (blink - joints[`eye${name}`].scale.y) * 0.5
        joints[`eye${name}`].rotation.set(0.1, Math.sin(seconds * 1.7) * 0.16, 0)
      }
      balls.forEach((ball, index) => {
        const { x, size } = SNOWBALLS[index]
        ball.rotation.x -= (dt * 9 * effort) / size
        ball.position.y = size * 0.8 + Math.abs(Math.sin(seconds * 6 + index * 1.9)) * 0.45 * effort
        ball.position.x = x + Math.sin(seconds * 3 + index) * 0.25
      })
    },
  }
}
