import type * as THREE from 'three'
import { CHASER_KINDS } from '../core/chaser'
import { MOVER_KINDS } from '../core/movers'
import { NOVICE_VARIETY } from './characters/capybara/novice'
import { type Sculptor, deliver } from './characters/library'
import { SCULPTURE_NAMES, type SculptureName } from './characters/sculptures'
import { CHASER_LOOKS } from './chaserView'
import { MOVER_ACTORS } from './trafficView'

type Rehearsal = () => { root: THREE.Object3D; dispose: () => void }

const CHASER_MODELS = CHASER_KINDS.flatMap((kind) => CHASER_LOOKS[kind].sculptures)
const OPENING_MODELS = SCULPTURE_NAMES.filter((name) => !CHASER_MODELS.includes(name))

const TRAFFIC_REHEARSALS: readonly Rehearsal[] = MOVER_KINDS.flatMap((kind) =>
  Array.from({ length: NOVICE_VARIETY }, (_, id): Rehearsal => () => MOVER_ACTORS[kind](id)),
)
const CHASER_REHEARSALS: readonly Rehearsal[] = CHASER_KINDS.map((kind) => () => CHASER_LOOKS[kind].create())

interface CastingOptions {
  sculptor: Sculptor
  /** Gets an actor's materials ready to draw. */
  compile: (root: THREE.Object3D) => Promise<void>
  /** Called as soon as the player's model exists, before the others. */
  enterHero: () => Promise<void>
}

/**
 * Gets every character sculpted off the main thread and its materials compiled,
 * so nobody's first appearance freezes a run.
 */
export class Casting {
  /** Settles when a run can start: the player and the traffic are ready. */
  readonly opening: Promise<void>
  /** Settles when the chasers are ready too. They only show up long after the start. */
  readonly everyone: Promise<void>
  isOpen = false

  private delivered = 0

  constructor(private readonly options: CastingOptions) {
    const opening = OPENING_MODELS.map((name) => this.order(name))
    const chasers = CHASER_MODELS.map((name) => this.order(name))
    this.opening = Promise.all(opening).then(async () => {
      await this.rehearse(TRAFFIC_REHEARSALS)
      this.isOpen = true
    })
    this.everyone = Promise.all([this.opening, ...chasers]).then(() => this.rehearse(CHASER_REHEARSALS))
  }

  /** Share of the models needed to start that are already sculpted, from 0 to 1. */
  get progress(): number {
    return this.delivered / OPENING_MODELS.length
  }

  private async order(name: SculptureName): Promise<void> {
    await deliver(name, this.options.sculptor)
    if (name === 'hero') await this.options.enterHero()
    if (OPENING_MODELS.includes(name)) this.delivered++
  }

  private async rehearse(rehearsals: readonly Rehearsal[]): Promise<void> {
    for (const create of rehearsals) {
      const actor = create()
      await this.options.compile(actor.root)
      actor.dispose()
    }
  }
}
