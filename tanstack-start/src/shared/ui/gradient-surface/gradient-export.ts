import type { GradientColorTuple, GradientConfig, GradientSurfaceMode } from './gradient-presets'

export function buildCssGradient(colors: GradientColorTuple, mode: GradientSurfaceMode): string {
  const [c0, c1, c2, c3, c4] = colors

  switch (mode) {
    case 'reeded':
      return [
        'repeating-linear-gradient(90deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, rgba(0,0,0,0.16) 4px, transparent 8px)',
        `linear-gradient(180deg, ${c0} 0%, ${c1} 26%, ${c2} 52%, ${c3} 78%, ${c4} 100%)`,
      ].join(', ')
    case 'frosted':
      return [
        `radial-gradient(circle at 74% 34%, ${c3} 0%, transparent 56%)`,
        `radial-gradient(circle at 26% 78%, ${c4} 0%, transparent 58%)`,
        `linear-gradient(155deg, ${c0} 0%, ${c1} 42%, ${c2} 100%)`,
      ].join(', ')
    case 'silk':
      return [
        `radial-gradient(ellipse at 20% 15%, ${c4} 0%, transparent 55%)`,
        `radial-gradient(ellipse at 82% 58%, ${c2} 0%, transparent 60%)`,
        `linear-gradient(160deg, ${c0} 0%, ${c1} 35%, ${c3} 75%, ${c0} 100%)`,
      ].join(', ')
    case 'aurora':
      return [
        `radial-gradient(ellipse at 50% 62%, ${c4} 0%, ${c3} 22%, transparent 58%)`,
        `linear-gradient(180deg, ${c0} 0%, ${c1} 34%, ${c2} 58%, ${c0} 100%)`,
      ].join(', ')
    case 'prism':
      return [
        'repeating-linear-gradient(115deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, transparent 14px, rgba(0,0,0,0.12) 28px)',
        `linear-gradient(135deg, ${c0} 0%, ${c1} 28%, ${c2} 56%, ${c3} 82%, ${c4} 100%)`,
      ].join(', ')
  }
}

export function buildCssSnippet(colors: GradientColorTuple, mode: GradientSurfaceMode): string {
  const background = buildCssGradient(colors, mode)
  return `.gradient-surface {\n  background: ${background};\n}`
}

export function buildReactSnippet(
  config: GradientConfig,
  presetId?: string,
  matchesPreset = false,
): string {
  if (matchesPreset && presetId) {
    return [
      `import { GradientSurface } from '@/shared/ui/gradient-surface'`,
      '',
      `<GradientSurface preset="${presetId}" className="h-96 w-full rounded-2xl" />`,
    ].join('\n')
  }

  const colorsLiteral = `[${config.colors.map((c) => `'${c}'`).join(', ')}]`
  return [
    `import { GradientSurface } from '@/shared/ui/gradient-surface'`,
    '',
    '<GradientSurface',
    `  mode="${config.mode}"`,
    `  colors={${colorsLiteral}}`,
    `  grain={${config.grain.toFixed(2)}}`,
    `  glassIntensity={${config.glassIntensity.toFixed(2)}}`,
    ...(config.mode === 'reeded' ? [`  ribCount={${Math.round(config.ribCount)}}`] : []),
    `  speed={${config.speed.toFixed(2)}}`,
    '  className="h-96 w-full rounded-2xl"',
    '/>',
  ].join('\n')
}

export function buildAgentPrompt(name: string, config: GradientConfig): string {
  const paletteList = config.colors.join(', ')
  return [
    `Use the "${name}" editorial gradient palette instead of default AI gradients.`,
    `Palette (darkest to brightest / 5 stops): ${paletteList}`,
    `Optical surface: ${config.mode} glass/shader treatment (grain: ${Math.round(config.grain * 100)}%, distortion: ${Math.round(config.glassIntensity * 100)}%${config.mode === 'reeded' ? `, ribs: ${Math.round(config.ribCount)}` : ''}).`,
    `In this codebase, render it with <GradientSurface mode="${config.mode}" colors={[${config.colors.map((c) => `'${c}'`).join(', ')}]} grain={${config.grain.toFixed(2)}} glassIntensity={${config.glassIntensity.toFixed(2)}} /> from '@/shared/ui/gradient-surface'.`,
    'Pair with crisp high-contrast typography and respect prefers-reduced-motion.',
  ].join('\n')
}
