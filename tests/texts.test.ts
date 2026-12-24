import { describe, expect, it } from 'vitest'
import { MODES } from '../src/core/modes'
import { MODE_TEXTS, formatRanked, formatTime, noticeFor } from '../src/ui/texts'

describe('texts', () => {
  it('formats times and scores for Brazilian Portuguese', () => {
    expect(formatTime(83.456)).toBe('1:23,45')
    expect(formatTime(59.999)).toBe('0:59,99')
    expect(formatRanked('highestScore', 12345.6)).toBe('12.345 pts')
  })

  it('describes a combined trick', () => {
    const landing = {
      clean: true,
      points: 375,
      parts: [
        { kind: 'spin', count: 2, points: 250 },
        { kind: 'flip', count: 1, points: 150 },
      ],
    } as const
    expect(noticeFor({ type: 'landed', landing }, 0)?.text).toBe('Giro 720° + Mortal  +375')
  })

  it('states gate counts and penalties that match the courses', () => {
    for (const id of ['slalom', 'gorge'] as const) {
      const { gates, missPenalty } = MODES[id].course
      expect(MODE_TEXTS[id].pitch).toContain(`${gates.length} portas`)
      expect(MODE_TEXTS[id].pitch).toContain(`${missPenalty} s`)
    }
  })
})
