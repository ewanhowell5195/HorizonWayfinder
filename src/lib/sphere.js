import { NOISE_REVEAL_GLSL } from "./noise.js"

const MIN_FOV = 15
const MAX_FOV = 110
const SPIN_DECAY = 4
const SPIN_MAX = 6
const SPIN_STOP = 0.01
const SPIN_HOLD_MS = 80
const DRIFT_PAUSE_S = 1.5
const DRIFT_EASE_S = 2
const LOW_MEMORY_SIZE = 4096
const REVEAL_SECONDS = 1.2
const HATCH_SCREEN_PX = 600
const REVEAL_BAND = 0.5
export const LOW_MEMORY = typeof matchMedia === "function" && ((navigator.deviceMemory ?? 8) <= 4 || matchMedia("(pointer: coarse)").matches)
const FRAME_ASPECT = 16 / 9
const WIDE_LIMIT = 2.1
const BASE_FOV = 75
const OUTLINE_MARGIN = 1.02
const OUTLINE_PX = 2
const SNAP_SHARE = 0.1
const SNAP_FOV = 0.1
const SNAP_SECONDS = 0.35
const SETTLE_IDLE_MS = 250
const REFOCUS_SECONDS = 0.25
const FOLLOW_RATE = 8
const UNFOLLOW_SECONDS = 0.4
const MAX_BUBBLES = 24
const BUBBLE_SIZE = 0.12
const BUBBLE_NEAR_M = 10
const BUBBLE_FALLOFF = 0.35
const BUBBLE_MIN_PX = 34
const BUBBLE_MAX_PX = 130
const GLOW_SECONDS = 0.18
const BUBBLE_FADE_SECONDS = 0.3
const TAP_PX = 8
const TAP_MS = 600
const WARP_SECONDS = 0.9
const WARP_FADE_SECONDS = 0.3
const UPLOAD_PIXELS = 2 ** 19
const UPLOAD_MS = 3
const DETAIL_SLOTS = 6
const WARP_RADIUS = 85 * Math.PI / 180

const vertexSource = `#version 300 es
  in vec2 position;
  void main() {
    gl_Position = vec4(position, 0.0, 1.0);
  }`

const fragmentSource = `#version 300 es
  precision highp float;
  uniform sampler2D panorama;
  uniform vec2 resolution;
  uniform vec2 origin;
  uniform float yaw;
  uniform float pitch;
  uniform vec2 extent;
  uniform float reveal;
  uniform sampler2D hatch;
  uniform float hatchSize;
  uniform bool hasHatch;
  uniform bool hasOutline;
  uniform float outlineYaw;
  uniform float outlinePitch;
  uniform vec2 outlineExtent;
  uniform float outlineWidth;
  uniform sampler2D thumbs;
  uniform bool hasThumbs;
  uniform vec2 thumbCell;
  uniform vec2 thumbPixels;
  uniform float thumbColumns;
  uniform vec4 bubbleShape[${MAX_BUBBLES}];
  uniform vec4 bubbleLook[${MAX_BUBBLES}];
  uniform float bubbleFade[${MAX_BUBBLES}];
  uniform int bubbleCount;
  uniform float time;
  uniform bool warping;
  uniform vec4 warpShape;
  uniform vec4 warpLook;
  uniform float warpGrow;
  uniform float warpNext;
  uniform sampler2D next;
  uniform sampler2D detail0;
  uniform sampler2D detail1;
  uniform sampler2D detail2;
  uniform sampler2D detail3;
  uniform sampler2D detail4;
  uniform sampler2D detail5;
  uniform float detailWidth;
  out vec4 color;
  const float PI = 3.14159265358979;
  ${NOISE_REVEAL_GLSL}

  vec2 sphereUv(vec3 d) {
    return vec2(atan(d.x, d.y) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(d.z, -1.0, 1.0)) / PI);
  }

  vec3 thumbColor(float index, vec3 d) {
    if (!hasThumbs || index < 0.0) {
      return vec3(0.32, 0.36, 0.4);
    }
    vec2 cell = vec2(mod(index, thumbColumns), floor(index / thumbColumns));
    vec2 inner = clamp(fract(sphereUv(d)) * thumbPixels, vec2(0.5), thumbPixels - 0.5) / thumbPixels;
    return textureLod(thumbs, (cell + inner) * thumbCell, 0.0).rgb;
  }

  vec3 detailLod(float slot, vec2 uv, float lod) {
    if (slot < 0.5) {
      return textureLod(detail0, uv, lod).rgb;
    } else if (slot < 1.5) {
      return textureLod(detail1, uv, lod).rgb;
    } else if (slot < 2.5) {
      return textureLod(detail2, uv, lod).rgb;
    } else if (slot < 3.5) {
      return textureLod(detail3, uv, lod).rgb;
    } else if (slot < 4.5) {
      return textureLod(detail4, uv, lod).rgb;
    }
    return textureLod(detail5, uv, lod).rgb;
  }

  vec3 detailGrad(float slot, vec2 uv, vec2 dx, vec2 dy) {
    if (slot < 0.5) {
      return textureGrad(detail0, uv, dx, dy).rgb;
    } else if (slot < 1.5) {
      return textureGrad(detail1, uv, dx, dy).rgb;
    } else if (slot < 2.5) {
      return textureGrad(detail2, uv, dx, dy).rgb;
    } else if (slot < 3.5) {
      return textureGrad(detail3, uv, dx, dy).rgb;
    } else if (slot < 4.5) {
      return textureGrad(detail4, uv, dx, dy).rgb;
    }
    return textureGrad(detail5, uv, dx, dy).rgb;
  }

  vec3 bubbleScene(vec4 look, vec3 d, float lod) {
    return look.w < 0.0 ? thumbColor(look.x, d) : detailLod(look.w, sphereUv(d), lod);
  }

  vec3 warpScene(vec4 look, vec3 d, vec2 dx, vec2 dy) {
    return look.w < 0.0 ? thumbColor(look.x, d) : detailGrad(look.w, sphereUv(d), dx, dy);
  }

  vec2 bubbleOffset(vec2 plane, vec3 centre, float size, float seed, float wobble) {
    vec2 q = (plane - centre.xy) / size;
    float turn = atan(q.y, q.x);
    float radius = 1.0 + wobble * (0.03 * sin(turn * 3.0 + time * 2.2 + seed * 6.28) + 0.02 * sin(turn * 5.0 - time * 3.1 + seed * 3.1));
    return q / radius;
  }

  vec3 lensDir(vec3 c, vec3 across, vec3 above, vec2 q, float nz) {
    return normalize(c + (across * q.x + above * q.y) * 0.85 / max(nz, 0.2));
  }

  vec3 bubbleColor(vec3 inside, vec2 q, float nz, float seed) {
    float rim = pow(1.0 - nz, 2.5);
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (rim * 1.4 + atan(q.y, q.x) / 12.566 + time * 0.08 + seed + vec3(0.0, 0.33, 0.67)));
    vec3 tint = inside * (0.8 + 0.3 * nz);
    tint = mix(tint, film, rim * 0.5);
    tint += rim * 0.35;
    tint += smoothstep(0.3, 0.0, length(q - vec2(-0.38, 0.42))) * 0.55;
    tint += smoothstep(0.13, 0.0, length(q - vec2(0.42, -0.46))) * 0.25;
    return tint;
  }

  void main() {
    vec2 ndc = (gl_FragCoord.xy - origin) / resolution * 2.0 - 1.0;
    vec3 forward = vec3(sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch));
    vec3 right = vec3(cos(yaw), -sin(yaw), 0.0);
    vec3 up = cross(right, forward);
    vec3 dir = normalize(forward + right * ndc.x * extent.x + up * ndc.y * extent.y);
    float pixel = 2.0 * extent.y / resolution.y;
    vec2 plane = ndc * extent;
    float flight = warpGrow * warpGrow * (3.0 - 2.0 * warpGrow);
    vec3 view = warping ? normalize(mix(dir, warpShape.xyz, 0.4 * flight)) : dir;
    vec2 uv = sphereUv(view);
    vec2 dx = dFdx(uv);
    vec2 dy = dFdy(uv);
    dx.x -= round(dx.x);
    dy.x -= round(dy.x);
    color = textureGrad(panorama, uv, dx, dy);
    for (int i = 0; i < ${MAX_BUBBLES}; i++) {
      if (i >= bubbleCount) {
        break;
      }
      vec4 shape = bubbleShape[i];
      vec4 look = bubbleLook[i];
      float fade = bubbleFade[i];
      float depth = dot(shape.xyz, forward);
      if (depth < 0.05 || fade <= 0.0) {
        continue;
      }
      vec3 centre = vec3(dot(shape.xyz, right), dot(shape.xyz, up), depth) / depth;
      float size = tan(shape.w) / depth;
      if (distance(plane, centre.xy) > size * 1.7) {
        continue;
      }
      vec2 q = bubbleOffset(plane, centre, size, look.z, 1.0);
      float len = length(q);
      float edge = pixel / size;
      float alpha = clamp((1.0 - len) / edge + 0.5, 0.0, 1.0);
      float glow = look.y * (0.9 + 0.1 * sin(time * 3.0 + look.z * 6.28));
      float texels = detailWidth / 6.2832 * 0.85 * pixel / size;
      vec3 glowColor = vec3(0.0);
      if (glow > 0.0) {
        float rimZ = sqrt(1.0 - 0.96 * 0.96);
        glowColor = bubbleScene(look, lensDir(shape.xyz, right, up, q / max(len, 0.0001) * 0.96, rimZ), log2(max(texels / rimZ, 1.0)));
      }
      color.rgb *= 1.0 - 0.35 * smoothstep(1.28, 0.95, length(q + vec2(0.0, 0.12))) * (1.0 - alpha) * fade;
      if (alpha > 0.0) {
        float nz = sqrt(max(1.0 - len * len, 0.0));
        vec3 tint = bubbleColor(bubbleScene(look, lensDir(shape.xyz, right, up, q, nz), log2(max(texels / max(nz, 0.2), 1.0))), q, nz, look.z);
        tint += glowColor * glow * 1.2 * exp((min(len, 1.0) - 1.0) * 3.0);
        color.rgb = mix(color.rgb, tint, alpha * fade);
      }
    }
    if (warping) {
      float depth = max(dot(warpShape.xyz, forward), 0.05);
      vec3 centre = vec3(dot(warpShape.xyz, right), dot(warpShape.xyz, up), depth) / depth;
      float size = tan(warpShape.w) / depth;
      vec2 q = bubbleOffset(plane, centre, size, warpLook.z, 1.0 - flight);
      float len = length(q);
      float nz = sqrt(max(1.0 - min(len * len, 1.0), 0.0));
      vec3 inner = normalize(mix(lensDir(warpShape.xyz, right, up, q, nz), dir, flight));
      vec2 innerUv = sphereUv(inner);
      vec2 innerDx = dFdx(innerUv);
      vec2 innerDy = dFdy(innerUv);
      innerDx.x -= round(innerDx.x);
      innerDy.x -= round(innerDy.x);
      vec3 inside = mix(warpScene(warpLook, inner, innerDx, innerDy), textureGrad(next, innerUv, innerDx, innerDy).rgb, warpNext);
      float edge = pixel / size;
      float alpha = clamp((1.0 - len) / edge + 0.5, 0.0, 1.0);
      color.rgb *= 1.0 - 0.35 * smoothstep(1.28, 0.95, length(q + vec2(0.0, 0.12))) * (1.0 - alpha) * (1.0 - flight);
      color.rgb = mix(color.rgb, mix(bubbleColor(inside, q, nz, warpLook.z), inside, flight), alpha);
      vec2 fullDx = dFdx(sphereUv(dir));
      vec2 fullDy = dFdy(sphereUv(dir));
      fullDx.x -= round(fullDx.x);
      fullDy.x -= round(fullDy.x);
      color.rgb = mix(color.rgb, mix(warpScene(warpLook, dir, fullDx, fullDy), textureGrad(next, sphereUv(dir), fullDx, fullDy).rgb, warpNext), smoothstep(0.8, 1.0, warpGrow));
    }
    if (reveal < 1.0) {
      float spread = clamp((noiseField(resolution.y * 0.55) - 0.15) / 0.51, 0.0, 1.0);
      float edge = clamp((reveal * (1.0 + ${REVEAL_BAND.toFixed(2)}) - spread) / ${REVEAL_BAND.toFixed(2)}, 0.0, 1.0);
      float shade = hasHatch ? clamp(((texture(hatch, gl_FragCoord.xy / hatchSize).r - 0.25) / 0.69 - 1.0 + edge) * 50.0, 0.0, 1.0) : edge;
      color.rgb *= shade;
    }
    if (hasOutline) {
      vec3 outlineForward = vec3(sin(outlineYaw) * cos(outlinePitch), cos(outlineYaw) * cos(outlinePitch), sin(outlinePitch));
      vec3 outlineRight = vec3(cos(outlineYaw), -sin(outlineYaw), 0.0);
      vec3 outlineUp = cross(outlineRight, outlineForward);
      float depth = dot(dir, outlineForward);
      vec2 plane = vec2(dot(dir, outlineRight), dot(dir, outlineUp)) / max(depth, 0.0001) / outlineExtent;
      vec2 edge = (abs(plane) - 1.0) / max(fwidth(plane), vec2(0.000001));
      float away = max(edge.x, edge.y);
      float shown = step(0.0, depth) * step(max(abs(plane.x), abs(plane.y)), 2.0);
      float light = clamp(min(away, outlineWidth - away) + 0.5, 0.0, 1.0) * shown;
      float dark = clamp(min(away - outlineWidth, outlineWidth * 2.0 - away) + 0.5, 0.0, 1.0) * shown;
      color.rgb = mix(mix(color.rgb, vec3(1.0), light), vec3(0.0), dark);
    }
  }`

export function lockedSpan(aspect) {
  return Math.tan(BASE_FOV * Math.PI / 360) * (aspect >= FRAME_ASPECT && aspect <= WIDE_LIMIT ? aspect : FRAME_ASPECT)
}

export function inLockedFrame(dir, yaw, pitch, share) {
  const forward = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)]
  const right = [Math.cos(yaw), -Math.sin(yaw), 0]
  const up = [right[1] * forward[2], -right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const depth = dot(dir, forward)
  const tanHalf = Math.tan(BASE_FOV * Math.PI / 360)
  return depth > 0 && Math.abs(dot(dir, right) / depth) < tanHalf * FRAME_ASPECT * share && Math.abs(dot(dir, up) / depth) < tanHalf * share
}

const STRIP_WORKER = `
  async function decodePixels(image, limit) {
    let source = image
    if (image instanceof Blob) {
      if (typeof ImageDecoder !== "undefined" && await ImageDecoder.isTypeSupported(image.type).catch(() => false)) {
        const decoder = new ImageDecoder({ data: image.stream(), type: image.type })
        const frame = (await decoder.decode()).image
        decoder.close()
        const width = frame.displayWidth
        const height = frame.displayHeight
        if (width <= limit && height <= limit) {
          const pixels = new Uint8Array(width * height * 4)
          if (await frame.copyTo(pixels, { format: "RGBA" }).then(() => true, () => false)) {
            frame.close()
            return { pixels, width, height }
          }
        }
        source = await createImageBitmap(frame)
        frame.close()
      } else {
        source = await createImageBitmap(image)
      }
    }
    if (source.width > limit || source.height > limit) {
      const scale = Math.min(limit / source.width, limit / source.height)
      const fitted = await createImageBitmap(source, { resizeWidth: Math.floor(source.width * scale), resizeHeight: Math.floor(source.height * scale), resizeQuality: "high" })
      source.close()
      source = fitted
    }
    const { width, height } = source
    const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })
    context.drawImage(source, 0, 0)
    source.close()
    return { pixels: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer), width, height }
  }

  function halve({ pixels, width, height }) {
    const half = { width: Math.max(width >> 1, 1), height: Math.max(height >> 1, 1) }
    half.pixels = new Uint8Array(half.width * half.height * 4)
    for (let y = 0; y < half.height; y++) {
      const upper = Math.min(y * 2, height - 1) * width
      const lower = Math.min(y * 2 + 1, height - 1) * width
      for (let x = 0; x < half.width; x++) {
        const left = Math.min(x * 2, width - 1)
        const right = Math.min(x * 2 + 1, width - 1)
        const a = (upper + left) * 4, b = (upper + right) * 4, c = (lower + left) * 4, d = (lower + right) * 4
        const out = (y * half.width + x) * 4
        for (let k = 0; k < 4; k++) {
          half.pixels[out + k] = (pixels[a + k] + pixels[b + k] + pixels[c + k] + pixels[d + k] + 2) >> 2
        }
      }
    }
    return half
  }

  onmessage = async ({ data: { image, limit, budget } }) => {
    try {
      let level = await decodePixels(image, limit)
      postMessage({ size: [level.width, level.height] })
      const levels = Math.floor(Math.log2(Math.max(level.width, level.height))) + 1
      for (let index = 0; index < levels; index++) {
        const { pixels, width, height } = level
        const rows = Math.max(1, Math.floor(budget / width))
        for (let top = 0; top < height; top += rows) {
          const count = Math.min(rows, height - top)
          const data = pixels.slice(top * width * 4, (top + count) * width * 4)
          postMessage({ level: index, top, width, height: count, data }, [data.buffer])
        }
        if (index + 1 < levels) {
          level = halve(level)
        }
      }
      postMessage({ done: true })
    } catch (error) {
      postMessage({ error: String(error) })
    }
  }
`
let stripWorkerUrl = null

function stripWorker() {
  stripWorkerUrl ??= URL.createObjectURL(new Blob([STRIP_WORKER], { type: "text/javascript" }))
  return stripWorkerUrl
}

export async function fetchImage(url, onProgress) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`)
  }
  const total = Number(response.headers.get("Content-Length")) || 0
  if (!onProgress || !total || !response.body) {
    return response.blob()
  }
  const reader = response.body.getReader()
  const chunks = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    chunks.push(value)
    received += value.length
    onProgress(received / total)
  }
  return new Blob(chunks, { type: response.headers.get("Content-Type") || "image/avif" })
}

export function createSphere(canvas, { onHeading, onFrame, onBubble, maxPitch = Math.PI / 2 - 0.001, pageScroll = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false })
  const teardown = new AbortController()
  let destroyed = false
  if (!gl) {
    throw new Error("WebGL2 is not available in this browser.")
  }

  const view = { yaw: 0, pitch: 0, fov: BASE_FOV }
  let viewSize = [canvas.clientWidth, canvas.clientHeight]
  const sizer = new ResizeObserver(([entry]) => viewSize = [entry.contentRect.width, entry.contentRect.height])
  sizer.observe(canvas)
  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
  let texture = null
  let needsDraw = true
  let revealStart = -Infinity
  let revealed = null
  let active = true
  let controls = { pan: true, zoom: true }
  let bars = false
  let framed = false
  let base = { yaw: 0, pitch: 0 }
  let spin = { yaw: 0, pitch: 0 }
  let outline = false
  let settling = 0
  let snap = null
  let drift = 0
  let follow = null
  let own = null
  let lastMove = 0
  let lastFrame = performance.now()
  let generation = 0
  let shownUrl = null
  let contextLost = false
  const sources = new WeakMap()
  let bubbles = []
  let hovered = null
  let thumbs = null
  const details = new Map()
  let detailNames = []
  let warp = null
  let tap = null
  let spare = null
  let keepSpare = false
  const bubbleShapes = new Float32Array(MAX_BUBBLES * 4)
  const bubbleLooks = new Float32Array(MAX_BUBBLES * 4)
  const bubbleFades = new Float32Array(MAX_BUBBLES)

  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader))
    }
    return shader
  }

  let program = null
  let uniforms = {}

  function initGL() {
    program = gl.createProgram()
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program))
    }
    uniforms = Object.fromEntries(["panorama", "resolution", "origin", "yaw", "pitch", "extent", "reveal", "hatch", "hatchSize", "hasHatch", "hasOutline", "outlineYaw", "outlinePitch", "outlineExtent", "outlineWidth", "thumbs", "hasThumbs", "thumbCell", "thumbPixels", "thumbColumns", "bubbleShape", "bubbleLook", "bubbleFade", "bubbleCount", "time", "warping", "warpShape", "warpLook", "warpGrow", "warpNext", "next", "detail0", "detail1", "detail2", "detail3", "detail4", "detail5", "detailWidth"].map(name => [name, gl.getUniformLocation(program, name)]))
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const positionLocation = gl.getAttribLocation(program, "position")
    gl.enableVertexAttribArray(positionLocation)
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)
  }

  initGL()

  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault()
    contextLost = true
  })

  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false
    generation++
    initGL()
    texture = null
    spare = null
    thumbs = null
    details.clear()
    hatch =hatchImage ? hatchTexture() : null
    if (shownUrl) {
      reload(shownUrl)
    }
  })

  let hatchImage = null
  let hatch = null
  fetch("/map/hatch.webp").then(response => response.ok ? response.blob() : Promise.reject(new Error(`/map/hatch.webp: ${response.status}`))).then(blob => createImageBitmap(blob, { colorSpaceConversion: "none" })).then(image => {
    hatchImage = image
    if (!contextLost) {
      hatch = hatchTexture()
    }
  })

  function hatchTexture() {
    const result = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, result)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hatchImage)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return result
  }

  async function reload(url) {
    const result = await load(url)
    if (shownUrl !== url || contextLost || sources.get(result).generation !== generation) {
      gl.deleteTexture(result)
      return
    }
    texture = result
    needsDraw = true
  }

  function replace(next) {
    if (texture) {
      retire(texture)
    }
    const source = sources.get(next)
    shownUrl = source?.url ?? null
    texture = source && source.generation !== generation ? null : next
    if (!texture && shownUrl) {
      reload(shownUrl)
    }
  }

  function textureLimit() {
    return Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), LOW_MEMORY ? LOW_MEMORY_SIZE : Infinity)
  }

  async function fitToTexture(source) {
    const limit = textureLimit()
    if (source.width <= limit && source.height <= limit) {
      return source
    }
    const scale = Math.min(limit / source.width, limit / source.height)
    const resized = await createImageBitmap(source, { resizeWidth: Math.floor(source.width * scale), resizeHeight: Math.floor(source.height * scale), resizeQuality: "high" })
    source.close()
    return resized
  }

  async function decode(url, onProgress, given = null) {
    const blob = given ?? await fetchImage(url, onProgress)
    onProgress?.(1)
    const bitmap = await fitToTexture(await createImageBitmap(blob))
    sources.set(bitmap, url)
    return bitmap
  }

  function upload(image) {
    const result = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, result)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (anisotropy) {
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    }
    sources.set(result, { url: sources.get(image), generation })
    image.close()
    return result
  }

  function reusable(width, height) {
    const info = spare && sources.get(spare)
    if (!info || info.generation !== generation || info.width !== width || info.height !== height) {
      return null
    }
    const result = spare
    spare = null
    return result
  }

  function retire(old) {
    const info = sources.get(old)
    if (keepSpare && info?.height && info.generation === generation) {
      if (spare) {
        gl.deleteTexture(spare)
      }
      spare = old
    } else {
      gl.deleteTexture(old)
    }
  }

  async function load(url, blob = null) {
    return uploadSlowly(blob ?? await fetchImage(url), url)
  }

  async function uploadSlowly(image, url = sources.get(image)) {
    if (typeof OffscreenCanvas === "undefined") {
      const bitmap = await fitToTexture(image instanceof Blob ? await createImageBitmap(image) : image)
      const { width, height } = bitmap
      const result = upload(bitmap)
      sources.set(result, { url, generation, width, height })
      return result
    }
    const born = generation
    let result = null
    let width = 0
    let height = 0
    const worker = new Worker(stripWorker())
    const strips = []
    let finished = false
    let failure = null
    let wake = null
    worker.onmessage = ({ data }) => {
      if (data.error) {
        failure = new Error(`strip worker: ${data.error}`)
      } else if (data.done) {
        finished = true
      } else {
        strips.push(data)
      }
      wake?.()
    }
    worker.onerror = event => {
      failure = new Error(`strip worker: ${event.message}`)
      wake?.()
    }
    worker.postMessage({ image, limit: textureLimit(), budget: UPLOAD_PIXELS }, image instanceof Blob ? [] : [image])
    let frameStart = performance.now()
    let sent = 0
    try {
      while (!failure && (!finished || strips.length)) {
        if (!strips.length) {
          await new Promise(resolve => wake = resolve)
          wake = null
          frameStart = performance.now()
          continue
        }
        const strip = strips.shift()
        if (strip.size) {
          [width, height] = strip.size
          result = reusable(width, height)
          if (!result) {
            result = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, result)
            gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height)
          }
          continue
        }
        gl.bindTexture(gl.TEXTURE_2D, result)
        gl.texSubImage2D(gl.TEXTURE_2D, strip.level, 0, strip.top, strip.width, strip.height, gl.RGBA, gl.UNSIGNED_BYTE, strip.data)
        sent += strip.width * strip.height
        if (!document.hidden && (sent >= UPLOAD_PIXELS * 2 || performance.now() - frameStart >= UPLOAD_MS)) {
          await new Promise(resolve => requestAnimationFrame(resolve))
          frameStart = performance.now()
          sent = 0
        }
      }
    } finally {
      worker.terminate()
    }
    if (failure) {
      gl.deleteTexture(result)
      throw failure
    }
    gl.bindTexture(gl.TEXTURE_2D, result)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (anisotropy) {
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    }
    sources.set(result, { url, generation: born, width, height })
    return result
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.round(viewSize[0] * scale)
    const height = Math.round(viewSize[1] * scale)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      needsDraw = true
    }
  }

  function layout() {
    const tanHalf = Math.tan(view.fov * Math.PI / 360)
    const aspect = viewSize[0] / Math.max(viewSize[1], 1)
    const engaged = !controls.pan && !controls.zoom && (aspect < FRAME_ASPECT || aspect > WIDE_LIMIT)
    const rect = [0, 0, canvas.width, canvas.height]
    if (!engaged) {
      return { engaged, rect, extent: [tanHalf * Math.max(aspect, 1), tanHalf * Math.max(1 / aspect, 1)], slack: [0, 0] }
    }
    if (bars) {
      const width = Math.min(canvas.width, Math.round(canvas.height * FRAME_ASPECT))
      const height = Math.min(canvas.height, Math.round(canvas.width / FRAME_ASPECT))
      return { engaged, rect: [Math.round((canvas.width - width) / 2), Math.round((canvas.height - height) / 2), width, height], extent: [tanHalf * FRAME_ASPECT, tanHalf], slack: [0, 0] }
    }
    const extent = aspect > FRAME_ASPECT ? [tanHalf * FRAME_ASPECT, tanHalf * FRAME_ASPECT / aspect] : [tanHalf * aspect, tanHalf]
    return { engaged, rect, extent, slack: [Math.atan(tanHalf * FRAME_ASPECT) - Math.atan(extent[0]), Math.atan(tanHalf) - Math.atan(extent[1])] }
  }

  function canPan() {
    return controls.pan || layout().slack.some(value => value > 0)
  }

  function keepInFrame([yawSlack, pitchSlack]) {
    const yaw = Math.max(base.yaw - yawSlack, Math.min(base.yaw + yawSlack, view.yaw))
    const pitch = Math.max(base.pitch - pitchSlack, Math.min(base.pitch + pitchSlack, view.pitch))
    if (yaw !== view.yaw || pitch !== view.pitch) {
      view.yaw = yaw
      view.pitch = pitch
      needsDraw = true
    }
  }

  function draw(now) {
    if (destroyed) {
      return
    }
    requestAnimationFrame(draw)
    const dt = Math.min((now - lastFrame) / 1000, 0.1)
    lastFrame = now
    if (follow) {
      const ease = 1 - Math.exp(-dt * FOLLOW_RATE)
      const turn = Math.atan2(Math.sin(follow.yaw - view.yaw), Math.cos(follow.yaw - view.yaw))
      if (Math.abs(turn) + Math.abs(follow.pitch - view.pitch) + Math.abs(follow.fov - view.fov) > 1e-4) {
        view.yaw += turn * ease
        view.pitch += (follow.pitch - view.pitch) * ease
        view.fov += (follow.fov - view.fov) * ease
        needsDraw = true
      }
    } else if (!pointers.size && (spin.yaw || spin.pitch)) {
      look(spin.yaw * dt, spin.pitch * dt)
      const decay = Math.exp(-dt * SPIN_DECAY)
      spin = Math.hypot(spin.yaw, spin.pitch) * decay < SPIN_STOP ? { yaw: 0, pitch: 0 } : { yaw: spin.yaw * decay, pitch: spin.pitch * decay }
    } else if (drift && !pointers.size) {
      const speed = drift * Math.min(Math.max((now - lastMove) / 1000 - DRIFT_PAUSE_S, 0) / DRIFT_EASE_S, 1)
      if (speed) {
        look(speed * dt, 0)
      }
    }
    if (snap && !follow) {
      const progress = Math.min((now - snap.start) / 1000 / snap.seconds, 1)
      const eased = 1 - (1 - progress) ** 3
      view.yaw = snap.from.yaw + (snap.to.yaw - snap.from.yaw) * eased
      view.pitch = snap.from.pitch + (snap.to.pitch - snap.from.pitch) * eased
      view.fov = snap.from.fov + (snap.to.fov - snap.from.fov) * eased
      needsDraw = true
      if (progress === 1) {
        snap = null
      }
    } else if (settling && !follow && now >= settling && !pointers.size && !spin.yaw && !spin.pitch) {
      settling = 0
      snapToOutline(now)
    }
    resize()
    const frame = layout()
    if (frame.engaged !== framed) {
      framed = frame.engaged
      needsDraw = true
      onFrame?.(framed)
    }
    const movable = !controls.pan && frame.slack.some(value => value > 0)
    if (movable !== canvas.classList.contains("slack")) {
      canvas.classList.toggle("slack", movable)
    }
    if (!controls.pan && !follow && !warp) {
      keepInFrame(frame.slack)
    }
    const unit = frame.rect[3] / 2 / frame.extent[1] / (canvas.width / Math.max(viewSize[0], 1) || 1)
    sizeBubbles(unit)
    animateBubbles(dt)
    if (warp) {
      warp.grow = Math.min((now - warp.growFrom) / 1000 / WARP_SECONDS, 1)
      warp.fade = warp.next ? Math.min((now - warp.nextAt) / 1000 / WARP_FADE_SECONDS, 1) : 0
    }
    if (contextLost || !needsDraw || !texture || !canvas.width) {
      return
    }
    const [x, y, width, height] = frame.rect
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.viewport(x, y, width, height)
    gl.useProgram(program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(uniforms.panorama, 0)
    gl.uniform2f(uniforms.resolution, width, height)
    gl.uniform2f(uniforms.origin, x, y)
    gl.uniform1f(uniforms.yaw, view.yaw)
    gl.uniform1f(uniforms.pitch, view.pitch)
    gl.uniform2f(uniforms.extent, frame.extent[0], frame.extent[1])
    const reveal = 1 - (1 - Math.min((now - revealStart) / 1000 / REVEAL_SECONDS, 1)) ** 2
    gl.uniform1f(uniforms.reveal, reveal)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, hatch)
    gl.uniform1i(uniforms.hatch, 1)
    gl.uniform1i(uniforms.hasHatch, hatch ? 1 : 0)
    gl.uniform1f(uniforms.hatchSize, HATCH_SCREEN_PX * canvas.width / Math.max(viewSize[0], 1))
    gl.uniform1i(uniforms.hasOutline, outline ? 1 : 0)
    if (outline) {
      const tanHalf = Math.tan(BASE_FOV * Math.PI / 360) * OUTLINE_MARGIN
      const aspect = viewSize[0] / Math.max(viewSize[1], 1)
      gl.uniform1f(uniforms.outlineYaw, base.yaw)
      gl.uniform1f(uniforms.outlinePitch, base.pitch)
      gl.uniform2f(uniforms.outlineExtent, tanHalf * Math.max(aspect, 1), tanHalf * Math.max(1 / aspect, 1))
      gl.uniform1f(uniforms.outlineWidth, OUTLINE_PX * canvas.width / Math.max(viewSize[0], 1))
    }
    gl.uniform1f(uniforms.time, now / 1000 % 1000)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, thumbs?.texture ?? null)
    gl.uniform1i(uniforms.thumbs, 2)
    gl.uniform1i(uniforms.hasThumbs, thumbs ? 1 : 0)
    if (thumbs) {
      gl.uniform2f(uniforms.thumbCell, thumbs.cell[0] / thumbs.size[0], thumbs.cell[1] / thumbs.size[1])
      gl.uniform2f(uniforms.thumbPixels, thumbs.cell[0], thumbs.cell[1])
      gl.uniform1f(uniforms.thumbColumns, thumbs.columns)
    }
    const slots = []
    function slotFor(name) {
      const detail = details.get(name)
      if (!detail) {
        return -1
      }
      if (!slots.includes(detail) && slots.length < DETAIL_SLOTS) {
        slots.push(detail)
      }
      return slots.indexOf(detail)
    }
    const shown = bubbles.slice(0, MAX_BUBBLES).sort((a, b) => b.distance - a.distance)
    shown.forEach((bubble, n) => {
      bubbleShapes.set(bubble.dir.concat(bubble.radius), n * 4)
      bubbleLooks.set([bubble.thumb, bubble.glow * bubble.glow * (3 - 2 * bubble.glow), bubble.seed, slotFor(bubble.name)], n * 4)
      bubbleFades[n] = bubble.fade * bubble.fade * (3 - 2 * bubble.fade)
    })
    gl.uniform4fv(uniforms.bubbleShape, bubbleShapes)
    gl.uniform4fv(uniforms.bubbleLook, bubbleLooks)
    gl.uniform1fv(uniforms.bubbleFade, bubbleFades)
    gl.uniform1i(uniforms.bubbleCount, shown.length)
    gl.uniform1i(uniforms.warping, warp ? 1 : 0)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, warp?.next ?? null)
    gl.uniform1i(uniforms.next, 3)
    if (warp) {
      const grow = warp.grow * warp.grow * (3 - 2 * warp.grow)
      gl.uniform4fv(uniforms.warpShape, warp.bubble.dir.concat(warp.bubble.radius + (WARP_RADIUS - warp.bubble.radius) * grow))
      gl.uniform4f(uniforms.warpLook, warp.bubble.thumb, 1, warp.bubble.seed, slotFor(warp.bubble.name))
      gl.uniform1f(uniforms.warpGrow, warp.grow)
      gl.uniform1f(uniforms.warpNext, warp.fade)
    }
    for (let n = 0; n < DETAIL_SLOTS; n++) {
      gl.activeTexture(gl.TEXTURE4 + n)
      gl.bindTexture(gl.TEXTURE_2D, slots[n]?.texture ?? null)
      gl.uniform1i(uniforms[`detail${n}`], 4 + n)
    }
    gl.uniform1f(uniforms.detailWidth, slots[0]?.width ?? 1024)
    gl.activeTexture(gl.TEXTURE0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    onHeading?.(((view.yaw * 180 / Math.PI) % 360 + 360) % 360, view)
    if (warp?.grow === 1 && warp.fade === 1 && warp.done) {
      const done = warp.done
      replace(warp.next)
      warp = null
      done(true)
    }
    needsDraw = reveal < 1 || bubbles.length > 0 || Boolean(warp)
    if (!needsDraw) {
      revealed?.()
      revealed = null
    }
  }

  function sizeBubbles(unit) {
    for (const bubble of bubbles.concat(warp ? [warp.bubble] : [])) {
      const size = Math.min(Math.max(unit * BUBBLE_SIZE * (BUBBLE_NEAR_M / Math.max(bubble.distance, BUBBLE_NEAR_M / 2)) ** BUBBLE_FALLOFF, BUBBLE_MIN_PX), BUBBLE_MAX_PX)
      const radius = Math.atan(size / 2 / unit)
      if (bubble !== warp?.bubble) {
        bubble.radius = radius
      } else if (!bubble.radius) {
        bubble.radius = radius
      }
    }
  }

  function animateBubbles(dt) {
    const change = dt / GLOW_SECONDS
    const fading = dt / BUBBLE_FADE_SECONDS
    for (const bubble of bubbles) {
      const target = bubble === hovered && !warp ? 1 : 0
      bubble.glow = target > bubble.glow ? Math.min(bubble.glow + change, 1) : Math.max(bubble.glow - change, 0)
      bubble.fade = warp || bubble.leaving ? Math.max(bubble.fade - fading, 0) : Math.min(bubble.fade + fading, 1)
    }
    bubbles = bubbles.filter(bubble => !bubble.leaving || bubble.fade > 0)
  }

  function pointAt(clientX, clientY) {
    const box = canvas.getBoundingClientRect()
    const scale = canvas.width / Math.max(viewSize[0], 1) || 1
    const frame = layout()
    const [x, y, width, height] = frame.rect
    const across = ((clientX - box.left) * scale - x) / width * 2 - 1
    const above = (canvas.height - (clientY - box.top) * scale - y) / height * 2 - 1
    const forward = [Math.sin(view.yaw) * Math.cos(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch)]
    const right = [Math.cos(view.yaw), -Math.sin(view.yaw), 0]
    const up = [right[1] * forward[2], -right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]]
    return { plane: [across * frame.extent[0], above * frame.extent[1]], forward, right, up }
  }

  function bubbleAt(clientX, clientY) {
    if (!bubbles.length || warp) {
      return null
    }
    const { plane, forward, right, up } = pointAt(clientX, clientY)
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const hits = bubbles.filter(bubble => {
      if (bubble.leaving) {
        return false
      }
      const depth = dot(bubble.dir, forward)
      return depth >= 0.05 && Math.hypot(plane[0] - dot(bubble.dir, right) / depth, plane[1] - dot(bubble.dir, up) / depth) < Math.tan(bubble.radius) / depth
    })
    return hits.sort((a, b) => a.distance - b.distance)[0] || null
  }

  function hover(bubble) {
    if (bubble !== hovered) {
      hovered = bubble
      canvas.classList.toggle("pointing", Boolean(bubble))
      needsDraw = true
    }
  }

  function cancelWarp() {
    if (!warp) {
      return
    }
    const done = warp.done
    if (warp.next) {
      retire(warp.next)
    }
    warp = null
    needsDraw = true
    done?.(false)
  }

  function look(deltaYaw, deltaPitch) {
    view.yaw += deltaYaw
    view.pitch = Math.max(-maxPitch, Math.min(maxPitch, view.pitch + deltaPitch))
    if (!controls.pan) {
      keepInFrame(layout().slack)
    }
    needsDraw = true
  }

  function turnToBase() {
    return Math.atan2(Math.sin(base.yaw - view.yaw), Math.cos(base.yaw - view.yaw))
  }

  function snapTo(now, turn, seconds) {
    snap = { start: now, seconds, from: { yaw: view.yaw, pitch: view.pitch, fov: view.fov }, to: { yaw: view.yaw + turn, pitch: base.pitch, fov: BASE_FOV } }
  }

  function snapToOutline(now) {
    const turn = turnToBase()
    const target = [Math.sin(turn) * Math.cos(base.pitch), Math.cos(turn) * Math.cos(base.pitch), Math.sin(base.pitch)]
    const depth = target[1] * Math.cos(view.pitch) + target[2] * Math.sin(view.pitch)
    const across = target[0]
    const above = target[2] * Math.cos(view.pitch) - target[1] * Math.sin(view.pitch)
    const { extent } = layout()
    if (depth <= 0 || Math.max(Math.abs(across / depth / extent[0]), Math.abs(above / depth / extent[1])) > SNAP_SHARE || Math.abs(view.fov / BASE_FOV - 1) > SNAP_FOV) {
      return
    }
    snapTo(now, turn, SNAP_SECONDS)
  }

  function zoom(factor) {
    view.fov = Math.max(MIN_FOV, Math.min(MAX_FOV, view.fov * factor))
    needsDraw = true
  }

  const pointers = new Map()
  let pinchDistance = 0

  function pinchSpan() {
    const [a, b] = Array.from(pointers.values())
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  canvas.addEventListener("pointerdown", event => {
    tap = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId }
  })

  canvas.addEventListener("pointerup", event => {
    const start = tap
    tap = null
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_PX || performance.now() - start.time > TAP_MS) {
      return
    }
    const bubble = bubbleAt(event.clientX, event.clientY)
    if (bubble) {
      onBubble?.(bubble.name)
    }
  })

  canvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") {
      return
    }
    if (!pointers.size) {
      hover(bubbleAt(event.clientX, event.clientY))
    }
  })

  canvas.addEventListener("pointerleave", () => {
    hover(null)
  })

  canvas.addEventListener("pointerdown", event => {
    if (follow) {
      return
    }
    const panning = canPan()
    if (!panning && !controls.zoom) {
      return
    }
    canvas.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    spin = { yaw: 0, pitch: 0 }
    snap = null
    settling = 0
    lastMove = performance.now()
    canvas.classList.toggle("dragging", panning)
    if (pointers.size === 2) {
      pinchDistance = pinchSpan()
    }
  })

  canvas.addEventListener("pointermove", event => {
    const previous = pointers.get(event.pointerId)
    if (!previous) {
      return
    }
    const current = { x: event.clientX, y: event.clientY }
    pointers.set(event.pointerId, current)
    if (pointers.size === 2) {
      const span = pinchSpan()
      if (controls.zoom) {
        zoom(pinchDistance / span)
      }
      pinchDistance = span
      return
    }
    if (!canPan()) {
      return
    }
    const step = 2 * layout().extent[1] / Math.max(viewSize[1], 1)
    const deltaYaw = -(current.x - previous.x) * step, deltaPitch = (current.y - previous.y) * step
    look(deltaYaw, deltaPitch)
    const time = performance.now()
    const elapsed = (time - lastMove) / 1000
    if (elapsed > 0) {
      const blend = Math.min(elapsed / 0.05, 1)
      spin = { yaw: spin.yaw + (deltaYaw / elapsed - spin.yaw) * blend, pitch: spin.pitch + (deltaPitch / elapsed - spin.pitch) * blend }
      const speed = Math.hypot(spin.yaw, spin.pitch)
      if (speed > SPIN_MAX) {
        spin = { yaw: spin.yaw * SPIN_MAX / speed, pitch: spin.pitch * SPIN_MAX / speed }
      }
      lastMove = time
    }
  })

  function endPointer(event) {
    const wasPinch = pointers.size > 1
    pointers.delete(event.pointerId)
    if (wasPinch || performance.now() - lastMove > SPIN_HOLD_MS) {
      spin = { yaw: 0, pitch: 0 }
    }
    lastMove = performance.now()
    if (!pointers.size) {
      canvas.classList.remove("dragging")
      settling = outline ? performance.now() : 0
    }
  }

  function settleSoon() {
    settling = outline ? performance.now() + SETTLE_IDLE_MS : 0
  }

  canvas.addEventListener("pointerup", endPointer)
  canvas.addEventListener("pointercancel", endPointer)

  canvas.addEventListener("wheel", event => {
    if (pageScroll && !controls.zoom) {
      return
    }
    event.preventDefault()
    if (follow) {
      return
    }
    snap = null
    if (controls.zoom) {
      zoom(Math.exp(event.deltaY * 0.001))
      settleSoon()
    }
  }, { passive: false })

  window.addEventListener("keydown", event => {
    if (!active || follow || event.target.closest?.("input, textarea")) {
      return
    }
    snap = null
    const step = 2 * Math.PI / 180
    const panning = canPan()
    if (panning && event.key === "ArrowLeft") {
      look(-step, 0)
    } else if (panning && event.key === "ArrowRight") {
      look(step, 0)
    } else if (panning && event.key === "ArrowUp") {
      look(0, step)
    } else if (panning && event.key === "ArrowDown") {
      look(0, -step)
    } else if (controls.zoom && (event.key === "+" || event.key === "=")) {
      zoom(0.9)
    } else if (controls.zoom && event.key === "-") {
      zoom(1 / 0.9)
    } else {
      return
    }
    settleSoon()
  }, { signal: teardown.signal })

  requestAnimationFrame(draw)

  return {
    destroy() {
      destroyed = true
      sizer.disconnect()
      teardown.abort()
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
    decode,
    load,
    uploadSlowly,
    present(next, yaw, pitch = 0, { instant = false } = {}) {
      cancelWarp()
      replace(next)
      view.yaw = yaw
      view.pitch = pitch
      view.fov = BASE_FOV
      base = { yaw, pitch }
      follow = null
      own = null
      spin = { yaw: 0, pitch: 0 }
      snap = null
      settling = 0
      revealStart = instant ? -Infinity : performance.now()
      needsDraw = true
      revealed?.()
      return new Promise(resolve => revealed = resolve)
    },
    swap(next) {
      replace(next)
      needsDraw = true
    },
    discard(unused) {
      retire(unused)
    },
    setSpare(on) {
      keepSpare = on && !LOW_MEMORY
      if (!keepSpare && spare) {
        gl.deleteTexture(spare)
        spare = null
      }
    },
    setThumbs(image, { cell, columns }) {
      if (thumbs) {
        gl.deleteTexture(thumbs.texture)
      }
      const size = [image.width, image.height]
      thumbs = { texture: upload(image), cell, columns, size }
      needsDraw = true
    },
    async setDetail(name, image) {
      const result = await uploadSlowly(image)
      const { width } = sources.get(result)
      if (destroyed || !detailNames.includes(name)) {
        gl.deleteTexture(result)
        return
      }
      if (details.has(name)) {
        gl.deleteTexture(details.get(name).texture)
      }
      details.set(name, { texture: result, width })
      needsDraw = true
    },
    keepDetails(names) {
      detailNames = names
      for (const [name, detail] of details) {
        if (!names.includes(name)) {
          gl.deleteTexture(detail.texture)
          details.delete(name)
        }
      }
    },
    setBubbles(list) {
      const kept = new Map(bubbles.map(bubble => [bubble.name, bubble]))
      const next = list.filter(bubble => bubble.name !== warp?.bubble.name).map(bubble => Object.assign(kept.get(bubble.name) || { radius: 0, seed: Math.random(), glow: 0, fade: 0 }, bubble, { leaving: false }))
      const names = new Set(next.map(bubble => bubble.name))
      bubbles = next.concat(bubbles.filter(bubble => !names.has(bubble.name) && bubble.fade > 0).map(bubble => Object.assign(bubble, { leaving: true })))
      if (hovered && !next.includes(hovered)) {
        hover(null)
      }
      needsDraw = true
    },
    beginWarp(name, centred = false) {
      const bubble = bubbles.find(entry => entry.name === name && !entry.leaving)
      if (!bubble) {
        return false
      }
      const now = performance.now()
      bubbles = bubbles.filter(entry => entry !== bubble)
      hover(null)
      const shape = centred ? Object.assign({}, bubble, { dir: [Math.sin(view.yaw) * Math.cos(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch)] }) : bubble
      warp = { bubble: shape, next: null, grow: 0, fade: 0, growFrom: now, nextAt: 0, done: null }
      pointers.clear()
      canvas.classList.remove("dragging")
      spin = { yaw: 0, pitch: 0 }
      settling = 0
      snap = null
      needsDraw = true
      return true
    },
    finishWarp(next) {
      if (!warp) {
        retire(next)
        return Promise.resolve(false)
      }
      warp.next = next
      warp.nextAt = performance.now()
      needsDraw = true
      return new Promise(resolve => warp.done = resolve)
    },
    cancelWarp,
    follow(target) {
      if (target) {
        if (!follow) {
          own = { yaw: view.yaw, pitch: view.pitch, fov: view.fov }
          pointers.clear()
          canvas.classList.remove("dragging")
        }
        follow = target === true ? follow || { yaw: view.yaw, pitch: view.pitch, fov: view.fov } : { yaw: target.yaw, pitch: target.pitch, fov: Math.max(MIN_FOV, Math.min(MAX_FOV, target.fov)) }
        spin = { yaw: 0, pitch: 0 }
        snap = null
        settling = 0
        canvas.classList.add("following")
        needsDraw = true
        return
      }
      if (!follow) {
        return
      }
      follow = null
      canvas.classList.remove("following")
      if (own) {
        const turn = Math.atan2(Math.sin(own.yaw - view.yaw), Math.cos(own.yaw - view.yaw))
        snap = { start: performance.now(), seconds: UNFOLLOW_SECONDS, from: { yaw: view.yaw, pitch: view.pitch, fov: view.fov }, to: { yaw: view.yaw + turn, pitch: own.pitch, fov: own.fov } }
        own = null
      }
      needsDraw = true
    },
    setActive(value) {
      active = value
    },
    setDrift(speed) {
      drift = speed
    },
    setControls({ pan, zoom: zooming }) {
      controls = { pan, zoom: zooming }
      spin = { yaw: 0, pitch: 0 }
      pointers.clear()
      canvas.classList.remove("dragging")
      canvas.classList.toggle("locked", !pan)
      needsDraw = true
    },
    setBars(value) {
      bars = value
      needsDraw = true
    },
    refocus() {
      const turn = turnToBase()
      spin = { yaw: 0, pitch: 0 }
      settling = 0
      snapTo(performance.now(), turn, SNAP_SECONDS + Math.max(Math.abs(turn), Math.abs(base.pitch - view.pitch), Math.abs(Math.log(view.fov / BASE_FOV))) * REFOCUS_SECONDS)
    },
    setOutline(value) {
      outline = value
      snap = null
      settling = 0
      needsDraw = true
    }
  }
}
