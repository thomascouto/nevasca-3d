/** Finds a required element, failing loudly when the markup and code disagree. */
export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Missing element #${id}`)
  return found as T
}

/** Lets arrow keys move focus between a panel's buttons. */
export function enableArrowFocus(panel: HTMLElement): void {
  const steps: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
  panel.addEventListener('keydown', (event) => {
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    const buttons = [...panel.querySelectorAll('button')]
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(current + step + buttons.length) % buttons.length]?.focus()
  })
}
