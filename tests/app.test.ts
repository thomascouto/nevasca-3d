import { describe, expect, it, vi } from 'vitest'
import { App } from '../src/app'

function setup(isCastReady: boolean) {
  let finishLoading = () => {}
  const loading = new Promise<void>((resolve) => (finishLoading = resolve))
  const stage = { isCastReady, castProgress: 0.5, castReady: () => loading, load: vi.fn(), draw: vi.fn() }
  const screens = { show: vi.fn(), showProgress: vi.fn() }
  const input = { release: vi.fn() }
  const hud = { show: vi.fn(), reset: vi.fn(), mirrorArea: () => null }
  const sound = { unlock: vi.fn(), setAmbience: vi.fn() }
  const parts = { stage, screens, input, hud, sound, scores: {}, newSeed: () => 1, onMuteChange: vi.fn() }
  const app = new App(parts as unknown as ConstructorParameters<typeof App>[0])
  return { app, screens, input, sound, finishLoading }
}

describe('starting a run', () => {
  it('starts at once when the cast is ready', () => {
    const { app, screens } = setup(true)
    app.play('slalom')
    expect(app.session.modeId).toBe('slalom')
    expect(screens.show).toHaveBeenLastCalledWith(null)
  })

  it('shows the loading screen until the cast is ready', async () => {
    const { app, screens, sound, finishLoading } = setup(false)
    app.play('slalom')
    app.play('freestyle')
    app.frame(0.016)
    expect(sound.unlock).toHaveBeenCalledTimes(1)
    expect(screens.show).toHaveBeenLastCalledWith('loading')
    expect(screens.showProgress).toHaveBeenCalledWith(0.5)
    finishLoading()
    await vi.waitFor(() => expect(screens.show).toHaveBeenLastCalledWith(null))
    expect(app.session.modeId).toBe('slalom')
  })

  it('keeps the keys held while loading', async () => {
    const { app, screens, input, finishLoading } = setup(false)
    app.play('free')
    expect(app.takesControls).toBe(true)
    input.release.mockClear()
    finishLoading()
    await vi.waitFor(() => expect(screens.show).toHaveBeenLastCalledWith(null))
    expect(input.release).not.toHaveBeenCalled()
  })
})
