import { OBSTACLES, OBSTACLE_KINDS, type Obstacle } from './obstacles'
import { between, createRandom, mixSeed } from './random'

export const CELL_SIZE = 32
export const LIFT_X = 30
export const LIFT_TOWER_SPACING = CELL_SIZE * 2

const CELLS_ACROSS = 4
const CELLS_BEHIND = 3
const CELLS_AHEAD = 7
const START_CLEARING = 28
const LIFT_CLEARANCE = 4
const MIN_GAP = 3.2

export interface SlopeOptions {
  seed: number
  /** Keeps random obstacles off reserved ground such as a race piste. */
  isReserved?: (x: number, d: number) => boolean
  placements?: readonly Obstacle[]
}

const cellOf = (value: number): number => Math.floor(value / CELL_SIZE)

/** Endless, deterministic slope generated cell by cell around the skier. */
export class Slope {
  /** Obstacles in the loaded window. Replaced, never mutated, when the window moves. */
  visible: readonly Obstacle[] = []

  private cells = new Map<string, Obstacle[]>()
  private centre = ''
  private readonly placed = new Map<string, Obstacle[]>()

  constructor(private readonly options: SlopeOptions) {
    for (const obstacle of options.placements ?? []) {
      const key = `${cellOf(obstacle.x)}:${cellOf(obstacle.d)}`
      this.placed.set(key, [...(this.placed.get(key) ?? []), obstacle])
    }
  }

  /** Loads the cells around a point and drops the ones left behind. */
  focus(x: number, d: number): void {
    const cx = cellOf(x)
    const cd = cellOf(d)
    const centre = `${cx}:${cd}`
    if (centre === this.centre) return
    this.centre = centre

    const next = new Map<string, Obstacle[]>()
    for (let row = cd - CELLS_BEHIND; row <= cd + CELLS_AHEAD; row++) {
      for (let column = cx - CELLS_ACROSS; column <= cx + CELLS_ACROSS; column++) {
        const key = `${column}:${row}`
        next.set(key, this.cells.get(key) ?? this.generate(column, row))
      }
    }
    this.cells = next
    this.visible = [...next.values()].flat()
  }

  /** Obstacles close enough to be touched from a point. */
  near(x: number, d: number): Obstacle[] {
    const cx = cellOf(x)
    const cd = cellOf(d)
    const found: Obstacle[] = []
    for (let row = cd - 1; row <= cd + 1; row++) {
      for (let column = cx - 1; column <= cx + 1; column++) {
        found.push(...(this.cells.get(`${column}:${row}`) ?? []))
      }
    }
    return found
  }

  private generate(column: number, row: number): Obstacle[] {
    const random = createRandom(mixSeed(this.options.seed, column, row))
    const obstacles = [...(this.placed.get(`${column}:${row}`) ?? []), ...liftTowers(column, row)]
    const area = (CELL_SIZE * CELL_SIZE) / 1000
    for (const kind of OBSTACLE_KINDS) {
      const spec = OBSTACLES[kind]
      const count = Math.floor(spec.density(row * CELL_SIZE) * area + random())
      for (let index = 0; index < count; index++) {
        const candidate: Obstacle = {
          kind,
          x: (column + random()) * CELL_SIZE,
          d: (row + random()) * CELL_SIZE,
          scale: between(random, spec.scale[0], spec.scale[1]),
          rotation: random() * Math.PI * 2,
        }
        if (this.isFree(candidate, obstacles)) obstacles.push(candidate)
      }
    }
    return obstacles
  }

  private isFree({ x, d }: Obstacle, others: readonly Obstacle[]): boolean {
    if (Math.abs(x) < START_CLEARING / 2 && d > -START_CLEARING && d < START_CLEARING) return false
    if (Math.abs(x - LIFT_X) < LIFT_CLEARANCE) return false
    if (this.options.isReserved?.(x, d)) return false
    return others.every((other) => Math.hypot(other.x - x, other.d - d) >= MIN_GAP)
  }
}

function liftTowers(column: number, row: number): Obstacle[] {
  if (column !== cellOf(LIFT_X) || row % 2 !== 0) return []
  return [{ kind: 'liftTower', x: LIFT_X, d: row * CELL_SIZE, scale: 1, rotation: 0 }]
}
