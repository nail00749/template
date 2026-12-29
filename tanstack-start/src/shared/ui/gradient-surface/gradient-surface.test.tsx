import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  GRADIENT_PRESETS,
  GradientSurface,
  buildAgentPrompt,
  buildCssGradient,
  buildReactSnippet,
  getContrastTextTone,
  getGradientPreset,
  hexToRgb01,
  isValidHexColor,
  normalizeHexColor,
} from './index'

describe('gradient-surface presets and helpers', () => {
  it('provides 10 curated presets with valid 5-stop HEX palettes', () => {
    expect(GRADIENT_PRESETS).toHaveLength(10)
    for (const preset of GRADIENT_PRESETS) {
      expect(preset.colors).toHaveLength(5)
      for (const hex of preset.colors) {
        expect(isValidHexColor(hex)).toBe(true)
      }
    }
  })

  it('normalizes HEX colors and converts to normalized RGB tuples', () => {
    expect(normalizeHexColor('ff4a48')).toBe('#FF4A48')
    expect(normalizeHexColor('invalid', '#123456')).toBe('#123456')

    const [r, g, b] = hexToRgb01('#FF0080')
    expect(r).toBeCloseTo(1, 4)
    expect(g).toBeCloseTo(0, 4)
    expect(b).toBeCloseTo(128 / 255, 4)
  })

  it('computes accessible contrast tone for dark and light stops', () => {
    expect(getContrastTextTone('#05060F')).toBe('light')
    expect(getContrastTextTone('#FFF0E2')).toBe('dark')
  })

  it('builds CSS, React JSX and AI agent prompt snippets', () => {
    const preset = getGradientPreset('reeded-0540')

    const css = buildCssGradient(preset.colors, preset.mode)
    expect(css).toContain('repeating-linear-gradient')
    expect(css).toContain('#05060F')

    const presetJsx = buildReactSnippet(preset, preset.id, true)
    expect(presetJsx).toContain('preset="reeded-0540"')

    const customJsx = buildReactSnippet(preset, preset.id, false)
    expect(customJsx).toContain('mode="reeded"')
    expect(customJsx).toContain('ribCount={38}')

    const prompt = buildAgentPrompt('Reeded 05:40', preset)
    expect(prompt).toContain('Reeded 05:40')
    expect(prompt).toContain('#FF4A48')
    expect(prompt).toContain('<GradientSurface')
  })

  it('renders GradientSurface with CSS fallback in jsdom without WebGL', () => {
    render(
      <GradientSurface
        preset="frosted-0700"
        aria-label="Frosted preview"
      >
        <span>Overlay title</span>
      </GradientSurface>,
    )

    const surface = screen.getByLabelText('Frosted preview')
    expect(surface.getAttribute('data-slot')).toBe('gradient-surface')
    expect(surface.getAttribute('data-gradient-mode')).toBe('frosted')
    expect(screen.getByText('Overlay title')).toBeTruthy()
  })
})
