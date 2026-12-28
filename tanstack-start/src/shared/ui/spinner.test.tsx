import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Spinner } from './spinner'
import { computeSpinnerDots, SPINNER_INITIAL_TIME_SEC } from './spinner-motion'
import type { AnimatedSpinnerVariant } from './spinner-motion'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('computeSpinnerDots', () => {
  it('returns z-sorted finite frames for every animated variant', () => {
    const cases: readonly { variant: AnimatedSpinnerVariant; expectedCount: number }[] = [
      { variant: 'sphere', expectedCount: 8 },
      { variant: 'helix', expectedCount: 6 },
      { variant: 'torus', expectedCount: 6 },
    ]

    for (const { variant, expectedCount } of cases) {
      const frames = computeSpinnerDots(variant, SPINNER_INITIAL_TIME_SEC)
      expect(frames).toHaveLength(expectedCount)

      for (let i = 0; i < frames.length; i++) {
        const frame = frames[i]
        expect(Number.isFinite(frame.cx)).toBe(true)
        expect(Number.isFinite(frame.cy)).toBe(true)
        expect(frame.r).toBeGreaterThan(0)
        expect(frame.opacity).toBeGreaterThan(0)
        expect(frame.opacity).toBeLessThanOrEqual(1)
        if (i > 0) {
          expect(frame.z).toBeGreaterThanOrEqual(frames[i - 1].z)
        }
      }
    }
  })

  it('collapses dots inward during the collapse phase', () => {
    const maxDistance = (frames: ReturnType<typeof computeSpinnerDots>) =>
      Math.max(...frames.map((dot) => Math.hypot(dot.cx, dot.cy)))

    // Sphere: cycle 3.6, offset +0.5 -> u=0.71 (collapse hold) at t=2.056, expanded at t=0.5
    expect(maxDistance(computeSpinnerDots('sphere', 2.056))).toBeLessThan(
      maxDistance(computeSpinnerDots('sphere', 0.5)) * 0.35,
    )

    // Helix: cycle 3.8, offset +0.25 -> u=0.71 (collapse hold) at t=2.448, expanded at t=0.6
    expect(maxDistance(computeSpinnerDots('helix', 2.448))).toBeLessThan(0.5)
    expect(maxDistance(computeSpinnerDots('helix', 0.6))).toBeGreaterThan(8)

    // Torus: cycle 2.2, offset +0.1 -> u=0.72 (max collapse) at t=1.484, expanded at t=0.4
    expect(maxDistance(computeSpinnerDots('torus', 1.484))).toBeLessThan(
      maxDistance(computeSpinnerDots('torus', 0.4)) * 0.3,
    )
  })
})

describe('Spinner', () => {
  it('renders the default spinner with accessible status role', () => {
    render(<Spinner />)
    const status = screen.getByRole('status')
    expect(status.getAttribute('data-variant')).toBe('default')
    expect(status.getAttribute('aria-label')).toBeTruthy()
  })

  it('renders animated variants with expected dots and tone', () => {
    const { rerender } = render(<Spinner variant="sphere" />)
    let svg = screen.getByRole('status')
    expect(svg.getAttribute('data-variant')).toBe('sphere')
    expect(svg.querySelectorAll('circle')).toHaveLength(8)
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('currentColor')

    rerender(
      <Spinner
        variant="helix"
        tone="accent"
      />,
    )
    svg = screen.getByRole('status')
    expect(svg.getAttribute('data-variant')).toBe('helix')
    expect(svg.querySelectorAll('circle')).toHaveLength(6)
    expect(svg.querySelector('circle')?.getAttribute('fill')).toMatch(/^var\(--chart-[1-4]\)$/)

    rerender(<Spinner variant="torus" />)
    svg = screen.getByRole('status')
    expect(svg.getAttribute('data-variant')).toBe('torus')
    expect(svg.querySelectorAll('circle')).toHaveLength(6)
  })

  it('does not schedule animation frames when prefers-reduced-motion is enabled', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })

    render(<Spinner variant="torus" />)
    expect(rafSpy).not.toHaveBeenCalled()
  })
})
