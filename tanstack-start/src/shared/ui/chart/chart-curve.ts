import type { ChartCurve } from '@tanstack/charts'

function buildMonotonePath(
  points: readonly (readonly [number, number])[],
  startCommand: 'M' | 'L',
) {
  const n = points.length
  if (n === 0) {
    return ''
  }
  const first = points[0]
  if (n === 1) {
    return `${startCommand}${first[0]},${first[1]}`
  }
  if (n === 2) {
    const second = points[1]
    return `${startCommand}${first[0]},${first[1]}L${second[0]},${second[1]}`
  }

  const slopes: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1][0] - points[i][0]
    slopes.push(dx === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx)
  }

  const tangents = Array.from({ length: n }, () => 0)
  tangents[0] = slopes[0]
  tangents[n - 1] = slopes[n - 2]
  for (let i = 1; i < n - 1; i += 1) {
    const prev = slopes[i - 1]
    const next = slopes[i]
    tangents[i] = prev * next <= 0 ? 0 : (prev + next) / 2
  }

  for (let i = 0; i < n - 1; i += 1) {
    const slope = slopes[i]
    if (slope === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const alpha = tangents[i] / slope
    const beta = tangents[i + 1] / slope
    const magSq = alpha * alpha + beta * beta
    if (magSq > 9) {
      const scale = 3 / Math.sqrt(magSq)
      tangents[i] = scale * alpha * slope
      tangents[i + 1] = scale * beta * slope
    }
  }

  let path = `${startCommand}${first[0]},${first[1]}`
  for (let i = 0; i < n - 1; i += 1) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    const dx = x1 - x0
    const cp1x = x0 + dx / 3
    const cp1y = y0 + (tangents[i] * dx) / 3
    const cp2x = x1 - dx / 3
    const cp2y = y1 - (tangents[i + 1] * dx) / 3
    path += `C${cp1x},${cp1y},${cp2x},${cp2y},${x1},${y1}`
  }

  return path
}

export const monotoneXCurve: ChartCurve = {
  line(points) {
    return buildMonotonePath(points, 'M')
  },
  area(top, bottom) {
    if (top.length === 0 || bottom.length === 0) {
      return ''
    }
    const upper = buildMonotonePath(top, 'M')
    const reversedBottom = [...bottom].reverse()
    const lower = buildMonotonePath(reversedBottom, 'L')
    return `${upper}${lower}Z`
  },
}
