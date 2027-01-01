import styles from '../chart.module.css'

export interface EntranceTarget {
  svg: SVGSVGElement
  left: number
  bottom: number
}

export function playEntrance({ svg, left, bottom }: EntranceTarget) {
  svg.parentElement?.classList.add(styles.enter)
  for (const group of svg.querySelectorAll('.ts-chart__bar')) {
    const horizontal = group.classList.contains('ts-chart__bar-x')
    const origin = horizontal ? `${left}px 0px` : `0px ${bottom}px`
    const bounds = svg.getBoundingClientRect()
    const axis = horizontal ? bounds.top : bounds.left
    const length = horizontal ? bounds.height : bounds.width
    const shapes = Array.from(group.querySelectorAll('path, rect'))
    const delays = shapes.map((shape, index) => {
      // Stack segments sharing a category must grow from the same axis together.
      const box = shape.getBoundingClientRect()
      const position = horizontal ? box.top : box.left
      return length ? (220 * (position - axis)) / length : index * 36
    })
    shapes.forEach((shape, index) => {
      shape.animate?.(
        [
          { transformOrigin: origin, transform: horizontal ? 'scaleX(0)' : 'scaleY(0)' },
          { transformOrigin: origin, transform: 'scale(1)' },
        ],
        {
          duration: 720,
          delay: delays[index],
          easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
          fill: 'backwards',
        },
      )
    })
  }
  svg.querySelectorAll('.ts-chart__dot circle').forEach((dot, index) => {
    dot.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 620,
      delay: Math.min(index * 48, 320),
      easing: 'cubic-bezier(0.32, 1.65, 0.48, 1)',
      fill: 'backwards',
    })
  })
  svg.querySelectorAll('.ts-chart__rect rect').forEach((cell, index) => {
    cell.animate?.(
      [
        { opacity: 0, transform: 'scale(0.9)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      {
        duration: 540,
        delay: Math.min(index * 22, 320),
        easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
        fill: 'backwards',
      },
    )
  })
  svg.querySelectorAll('.ts-chart__link path').forEach((linkPath, index) => {
    linkPath.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 640,
      delay: Math.min(80 + index * 32, 340),
      easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
      fill: 'backwards',
    })
  })
}

export function slideCrosshair(svg: SVGSVGElement, deltaX: number) {
  const rule = svg.querySelector('.ts-chart__crosshair-rule--x')
  if (!rule || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }

  // Retarget from the current visual position during rapid pointer movement.
  const remaining = Number.parseFloat(getComputedStyle(rule).translate) || 0
  const frames = [{ translate: `${deltaX + remaining}px` }, { translate: '0px' }]
  const timing = { duration: 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  rule.animate?.(frames, timing)
  for (const dot of svg.querySelectorAll('.ts-chart__focus-layer[visibility="visible"] circle')) {
    dot.animate?.(frames, timing)
  }
}
