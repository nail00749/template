import { hexToRgb01, type GradientConfig, type GradientSurfaceMode } from './gradient-presets'
import { FRAGMENT_SHADER_SOURCE, VERTEX_SHADER_SOURCE } from './gradient-shader-sources'

const MODE_INDEX: Record<GradientSurfaceMode, number> = {
  reeded: 0,
  frosted: 1,
  silk: 2,
  aurora: 3,
  prism: 4,
}

interface UniformLocations {
  resolution: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  mode: WebGLUniformLocation | null
  grain: WebGLUniformLocation | null
  glassIntensity: WebGLUniformLocation | null
  ribCount: WebGLUniformLocation | null
  colors: readonly (WebGLUniformLocation | null)[]
}

export interface GradientShaderRenderer {
  render: (config: GradientConfig, elapsedSeconds: number) => void
  resize: (width: number, height: number, dpr: number) => void
  destroy: () => void
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) {
    return null
  }
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function createGradientShaderRenderer(
  canvas: HTMLCanvasElement,
): GradientShaderRenderer | null {
  let gl: WebGLRenderingContext | null = null
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    })
  } catch {
    return null
  }

  if (!gl) {
    return null
  }

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE)
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE)
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) {
      gl.deleteShader(vertexShader)
    }
    if (fragmentShader) {
      gl.deleteShader(fragmentShader)
    }
    return null
  }

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return null
  }

  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return null
  }

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  )

  const positionLocation = gl.getAttribLocation(program, 'aPosition')
  gl.enableVertexAttribArray(positionLocation)
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

  const uniforms: UniformLocations = {
    resolution: gl.getUniformLocation(program, 'uResolution'),
    time: gl.getUniformLocation(program, 'uTime'),
    mode: gl.getUniformLocation(program, 'uMode'),
    grain: gl.getUniformLocation(program, 'uGrain'),
    glassIntensity: gl.getUniformLocation(program, 'uGlassIntensity'),
    ribCount: gl.getUniformLocation(program, 'uRibCount'),
    colors: [
      gl.getUniformLocation(program, 'uColor0'),
      gl.getUniformLocation(program, 'uColor1'),
      gl.getUniformLocation(program, 'uColor2'),
      gl.getUniformLocation(program, 'uColor3'),
      gl.getUniformLocation(program, 'uColor4'),
    ],
  }

  const context = gl

  return {
    resize(width: number, height: number, dpr: number) {
      const clampedDpr = Math.min(Math.max(dpr, 1), 2)
      const pixelWidth = Math.max(1, Math.round(width * clampedDpr))
      const pixelHeight = Math.max(1, Math.round(height * clampedDpr))
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      context.viewport(0, 0, pixelWidth, pixelHeight)
    },

    render(config: GradientConfig, elapsedSeconds: number) {
      context.useProgram(program)
      context.uniform2f(uniforms.resolution, canvas.width, canvas.height)
      context.uniform1f(uniforms.time, elapsedSeconds)
      context.uniform1i(uniforms.mode, MODE_INDEX[config.mode])
      context.uniform1f(uniforms.grain, config.grain)
      context.uniform1f(uniforms.glassIntensity, config.glassIntensity)
      context.uniform1f(uniforms.ribCount, config.ribCount)

      for (let i = 0; i < 5; i += 1) {
        const [r, g, b] = hexToRgb01(config.colors[i])
        context.uniform3f(uniforms.colors[i], r, g, b)
      }

      context.drawArrays(context.TRIANGLES, 0, 6)
    },

    destroy() {
      context.deleteBuffer(buffer)
      context.deleteProgram(program)
      context.deleteShader(vertexShader)
      context.deleteShader(fragmentShader)
    },
  }
}
