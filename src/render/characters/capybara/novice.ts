import { FALLEN_SECONDS, type Mover } from '../../../core/movers'
import type { Actor } from '../actor'
import { modelOf } from '../library'
import { CapybaraActor } from './animator'
import { NOVICE_LOOKS } from './model'

const MODELS = ['novice0', 'novice1', 'novice2'] as const

/** How many different beginners exist; ids cycle through them. */
export const NOVICE_VARIETY = MODELS.length

/** Beginner on the slope: same species, wobbly technique. */
export function createNovice(id: number): Actor<Mover> {
  const variant = id % MODELS.length
  const { hasPack } = NOVICE_LOOKS[variant]
  const actor = new CapybaraActor(modelOf(MODELS[variant]).spawn(), { hasPack, phase: id })
  return {
    root: actor.root,
    dispose: () => actor.dispose(),
    animate: ({ speed, heading, fallen }, dt) =>
      actor.animate(
        {
          speed: fallen > 0 ? 0 : speed,
          heading,
          isBraking: false,
          isTucking: false,
          air: null,
          fall: fallen > 0 ? { elapsed: FALLEN_SECONDS - fallen, left: fallen } : null,
          threat: 0,
          isNovice: true,
        },
        dt,
      ),
  }
}
