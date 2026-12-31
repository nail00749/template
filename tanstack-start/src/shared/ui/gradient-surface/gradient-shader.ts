import { hexToRgb01, type GradientConfig, type GradientSurfaceMode } from './gradient-presets'

const MODE_INDEX: Record<GradientSurfaceMode, number> = {
  reeded: 0,
  frosted: 1,
  silk: 2,
  aurora: 3,
  prism: 4,
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

const FRAGMENT_SHADER_SOURCE = `
precision highp float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform int uMode;
uniform float uGrain;
uniform float uGlassIntensity;
uniform float uRibCount;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uColor4;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amplitude * valueNoise(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    amplitude *= 0.5;
  }
  return value;
}

vec3 samplePalette(float t) {
  float x = clamp(t, 0.0, 1.0) * 4.0;
  if (x < 1.0) {
    return mix(uColor0, uColor1, smoothstep(0.0, 1.0, x));
  }
  if (x < 2.0) {
    return mix(uColor1, uColor2, smoothstep(0.0, 1.0, x - 1.0));
  }
  if (x < 3.0) {
    return mix(uColor2, uColor3, smoothstep(0.0, 1.0, x - 2.0));
  }
  return mix(uColor3, uColor4, smoothstep(0.0, 1.0, x - 3.0));
}

float reededField(vec2 p, float t) {
  float y = 1.0 - p.y;
  float wave = sin(p.x * 3.1 + t * 0.55) * 0.08 + cos(p.y * 4.2 - t * 0.4) * 0.06;
  float coreGlow = exp(-pow((p.x - 0.52 - sin(t * 0.35) * 0.08) * 2.1, 2.0)) * 0.22;
  return clamp(y * 0.96 + wave + coreGlow * (0.35 + y * 0.65), 0.0, 1.0);
}

vec3 renderReeded(vec2 uv, float t) {
  float ribs = max(8.0, uRibCount);
  float ribCoord = uv.x * ribs;
  float ribPhase = fract(ribCoord) - 0.5;
  float ribNormal = sin(ribPhase * 3.14159265);
  float refractScale = uGlassIntensity * 0.085;

  // Chromatic dispersion through cylindrical glass flute
  vec2 offsetR = vec2(ribNormal * refractScale * 1.18, cos(ribPhase * 3.14159265) * refractScale * 0.32);
  vec2 offsetG = vec2(ribNormal * refractScale, cos(ribPhase * 3.14159265) * refractScale * 0.28);
  vec2 offsetB = vec2(ribNormal * refractScale * 0.82, cos(ribPhase * 3.14159265) * refractScale * 0.24);

  vec3 colR = samplePalette(reededField(uv + offsetR, t));
  vec3 colG = samplePalette(reededField(uv + offsetG, t));
  vec3 colB = samplePalette(reededField(uv + offsetB, t));
  vec3 color = vec3(colR.r, colG.g, colB.b);

  // Specular ridge and groove shadow for tactile fluted glass depth
  float ridge = pow(max(0.0, 1.0 - abs(ribPhase * 2.0)), 3.2);
  float groove = pow(min(1.0, abs(ribPhase * 2.0)), 2.4);
  color += vec3(1.0) * ridge * (0.14 * uGlassIntensity);
  color *= 1.0 - groove * (0.28 * uGlassIntensity);
  return color;
}

vec3 renderFrosted(vec2 uv, float t) {
  vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
  vec2 p = (uv - 0.5) * aspect;

  float n1 = fbm(p * 2.1 + vec2(t * 0.12, -t * 0.09));
  float n2 = fbm(p * 3.4 + vec2(n1 * 1.4, -n1 * 1.1) + vec2(-t * 0.08, t * 0.11));

  // Micro frost diffusion jitter
  vec2 frostJitter = (vec2(hash21(gl_FragCoord.xy + 1.3), hash21(gl_FragCoord.xy + 7.9)) - 0.5) * (0.014 * uGlassIntensity);
  vec2 warped = uv + (vec2(n1, n2) - 0.5) * (0.34 * uGlassIntensity) + frostJitter;

  float diag = (1.0 - warped.y) * 0.72 + warped.x * 0.28;
  float pocket = smoothstep(0.18, 0.88, n2) * 0.24;
  vec3 color = samplePalette(clamp(diag + pocket - 0.08, 0.0, 1.0));

  // Soft milky frosted veil
  float veil = smoothstep(0.35, 0.9, n1) * 0.08 * uGlassIntensity;
  color = mix(color, vec3(0.98, 0.99, 1.0), veil);
  return color;
}

vec3 renderSilk(vec2 uv, float t) {
  float warp1 = sin(uv.y * 5.2 + uv.x * 2.4 - t * 0.45) * 0.18;
  float warp2 = cos(uv.y * 8.5 - uv.x * 3.1 + t * 0.35 + warp1 * 3.0) * 0.12;
  float fold = sin((uv.y * 3.4 - uv.x * 1.15 + warp1 + warp2) * 3.14159265);

  float field = clamp(0.48 + fold * (0.38 * (0.55 + uGlassIntensity * 0.55)) + (1.0 - uv.y) * 0.22, 0.0, 1.0);
  vec3 color = samplePalette(field);

  // Warm silk sheen along fold crests
  float sheen = pow(max(0.0, fold), 4.0) * (0.22 * uGlassIntensity);
  color += mix(uColor3, uColor4, 0.65) * sheen;
  return color;
}

vec3 renderAurora(vec2 uv, float t) {
  float horizonCurve = 0.34 + sin(uv.x * 2.6 + t * 0.28) * 0.07 + cos(uv.x * 5.1 - t * 0.2) * 0.025;
  float dist = uv.y - horizonCurve;

  float band = exp(-pow(dist * (4.8 + (1.0 - uGlassIntensity) * 3.0), 2.0));
  float upperGlow = smoothstep(0.98, 0.15, uv.y) * 0.58;
  float lowerCrossing = exp(-pow((uv.y - (horizonCurve - 0.18 + uv.x * 0.22)) * 7.0, 2.0)) * 0.42;

  float field = clamp(upperGlow * 0.65 + band * 0.85 + lowerCrossing * 0.55, 0.0, 1.0);
  vec3 color = samplePalette(field);

  // Subtle luminous horizon highlight
  color += uColor4 * band * (0.26 * uGlassIntensity);

  // Subtle starlight speckles in darker regions
  float starSeed = hash21(floor(gl_FragCoord.xy * 0.5));
  float star = step(0.9965, starSeed) * (1.0 - smoothstep(0.15, 0.55, field));
  color += vec3(0.95, 0.98, 1.0) * star * 0.45;
  return color;
}

vec3 renderPrism(vec2 uv, float t) {
  float angle = 0.42;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 ruv = rot * (uv - 0.5) + 0.5;

  float facets = max(6.0, floor(uRibCount * 0.45));
  float facetId = floor(ruv.x * facets);
  float facetLocal = fract(ruv.x * facets) - 0.5;
  float stepShift = (hash21(vec2(facetId, 3.7)) - 0.5) * 0.16 * uGlassIntensity;

  float baseT = (1.0 - uv.y) * 0.78 + uv.x * 0.22 + sin(t * 0.3 + facetId * 0.5) * 0.04;
  float disp = facetLocal * 0.09 * uGlassIntensity;

  vec3 colR = samplePalette(baseT + stepShift + disp * 1.25);
  vec3 colG = samplePalette(baseT + stepShift + disp);
  vec3 colB = samplePalette(baseT + stepShift + disp * 0.75);
  vec3 color = vec3(colR.r, colG.g, colB.b);

  float bevel = smoothstep(0.42, 0.5, abs(facetLocal));
  color += vec3(1.0) * bevel * (0.14 * uGlassIntensity);
  return color;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  vec3 color;

  if (uMode == 0) {
    color = renderReeded(uv, t);
  } else if (uMode == 1) {
    color = renderFrosted(uv, t);
  } else if (uMode == 2) {
    color = renderSilk(uv, t);
  } else if (uMode == 3) {
    color = renderAurora(uv, t);
  } else {
    color = renderPrism(uv, t);
  }

  // Organic film / frosted grain
  float grainNoise = hash21(gl_FragCoord.xy + fract(t * 0.17) * 100.0) - 0.5;
  color += grainNoise * (uGrain * 0.24);

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`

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
