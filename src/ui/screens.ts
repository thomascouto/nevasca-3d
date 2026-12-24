import { MODES, MODE_IDS, type ModeId } from '../core/modes'
import { rankedValue } from '../core/scoring'
import type { GameSession } from '../core/session'
import type { ScoreEntry } from '../platform/scoreBoard'
import { element, enableArrowFocus } from './dom'
import { MODE_TEXTS, endText, formatInteger, formatRanked, formatTime } from './texts'

export type ScreenName = 'menu' | 'loading' | 'pause' | 'result'

interface ScreenHandlers {
  onPlay: (mode: ModeId) => void
  onResume: () => void
  onRestart: () => void
  onQuit: () => void
  onMenu: () => void
  bestOf: (mode: ModeId) => readonly ScoreEntry[]
}

const dates = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })

/** Menu, pause and result panels. */
export class Screens {
  private readonly panels: Record<ScreenName, HTMLElement> = {
    menu: element('screen-menu'),
    loading: element('screen-loading'),
    pause: element('screen-pause'),
    result: element('screen-result'),
  }
  private readonly modeList = element('mode-list')
  private readonly progress = element<HTMLProgressElement>('loading-progress')

  constructor(private readonly handlers: ScreenHandlers) {
    const onClick = (id: string, handler: () => void) => element(id).addEventListener('click', handler)
    onClick('pause-resume', handlers.onResume)
    onClick('pause-restart', handlers.onRestart)
    onClick('pause-quit', handlers.onQuit)
    onClick('result-restart', handlers.onRestart)
    onClick('result-menu', handlers.onMenu)
    Object.values(this.panels).forEach(enableArrowFocus)
  }

  /** Shows one panel, or none while playing. */
  show(name: ScreenName | null): void {
    if (name === 'menu') this.renderModes()
    for (const [key, panel] of Object.entries(this.panels)) panel.hidden = key !== name
    if (name) this.panels[name].querySelector('button')?.focus()
  }

  /** Moves the loading bar; `share` goes from 0 to 1. */
  showProgress(share: number): void {
    this.progress.value = share
  }

  fillResult(session: GameSession, rank: number | null): void {
    const reason = session.endReason ?? 'abandoned'
    const { title, detail } = endText(reason, session.caughtBy)
    const { mode, modeId, progress } = session
    const value = rankedValue(mode, session.tally)
    element('result-mode').textContent = MODE_TEXTS[modeId].name
    element('result-title').textContent = title
    element('result-detail').textContent = rank === 1 ? 'Novo recorde!' : detail
    element('result-value').textContent = value === null ? 'Sem classificação' : formatRanked(mode.ranking, value)

    const stats: [string, string][] = [
      ['Tempo', formatTime(session.time)],
      ['Distância', `${formatInteger(Math.max(0, session.player.d))} m`],
      ['Tombos', String(session.crashes)],
    ]
    if (mode.course?.gates.length) stats.push(['Portas perdidas', String(progress?.missed ?? 0)])
    else stats.push(['Pontos de estilo', formatInteger(session.stylePoints)])
    element('result-stats').replaceChildren(
      ...stats.map(([term, text]) => {
        const row = document.createElement('div')
        const dt = document.createElement('dt')
        const dd = document.createElement('dd')
        dt.textContent = term
        dd.textContent = text
        row.append(dt, dd)
        return row
      }),
    )

    element('result-best').replaceChildren(
      ...this.handlers.bestOf(modeId).map((entry, index) => {
        const item = document.createElement('li')
        item.textContent = `${formatRanked(mode.ranking, entry.value)} · ${dates.format(entry.at)}`
        if (index + 1 === rank) item.className = 'current'
        return item
      }),
    )
  }

  private renderModes(): void {
    this.modeList.replaceChildren(
      ...MODE_IDS.map((id) => {
        const [record] = this.handlers.bestOf(id)
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'mode'
        button.dataset.mode = id
        const name = document.createElement('strong')
        const pitch = document.createElement('span')
        const best = document.createElement('em')
        name.textContent = MODE_TEXTS[id].name
        pitch.textContent = MODE_TEXTS[id].pitch
        best.textContent = record ? `Recorde ${formatRanked(MODES[id].ranking, record.value)}` : 'Sem recorde'
        button.append(name, best, pitch)
        button.addEventListener('click', () => this.handlers.onPlay(id))
        return button
      }),
    )
  }
}
