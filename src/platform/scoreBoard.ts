import { MODES, type ModeId } from '../core/modes'
import { isBetter } from '../core/scoring'

/** Minimal persistence boundary, satisfied by `localStorage`. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface ScoreEntry {
  value: number
  /** Epoch milliseconds. */
  at: number
}

const STORAGE_KEY = 'nevasca:recordes'
const KEPT_PER_MODE = 5

const isEntry = (entry: unknown): entry is ScoreEntry =>
  typeof entry === 'object' &&
  entry !== null &&
  Number.isFinite((entry as ScoreEntry).value) &&
  Number.isFinite((entry as ScoreEntry).at)

/** Best results per mode, kept in the player's browser. */
export class ScoreBoard {
  constructor(
    private readonly store: KeyValueStore,
    private readonly now: () => number,
  ) {}

  best(mode: ModeId): ScoreEntry[] {
    return this.load()[mode] ?? []
  }

  /** Stores a result and returns its rank (1 is a new record), or null if it did not make the list. */
  submit(mode: ModeId, value: number): number | null {
    const entry: ScoreEntry = { value, at: this.now() }
    const { ranking } = MODES[mode]
    const entries = this.best(mode)
    const beaten = entries.findIndex((other) => isBetter(ranking, value, other.value))
    const index = beaten === -1 ? entries.length : beaten
    if (index >= KEPT_PER_MODE) return null

    const updated = entries.toSpliced(index, 0, entry).slice(0, KEPT_PER_MODE)
    this.save({ ...this.load(), [mode]: updated })
    return index + 1
  }

  private load(): Partial<Record<ModeId, ScoreEntry[]>> {
    try {
      const parsed: unknown = JSON.parse(this.store.getItem(STORAGE_KEY) ?? '{}')
      if (typeof parsed !== 'object' || parsed === null) return {}
      return Object.fromEntries(
        Object.entries(parsed).map(([mode, entries]) => [
          mode,
          Array.isArray(entries) ? entries.filter(isEntry) : [],
        ]),
      )
    } catch {
      return {}
    }
  }

  private save(scores: Partial<Record<ModeId, ScoreEntry[]>>): void {
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(scores))
    } catch {
      // Private windows and full quotas reject writes; losing a record must not break the game.
    }
  }
}
