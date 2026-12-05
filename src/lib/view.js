// matches COLUMNS in tools/depth/views.py
const COLUMNS = 512
export const MAX_PITCH = 15 * Math.PI / 180
const PITCH_STEPS = 36
const YAW_STEPS = 36 ** 2

export function viewCode({ yaw, pitch }) {
  const turn = (yaw / (2 * Math.PI) + 0.5) % 1
  const yawStep = Math.round((turn < 0 ? turn + 1 : turn) * YAW_STEPS) % YAW_STEPS
  const pitchStep = Math.round((Math.min(Math.max(pitch / MAX_PITCH, -1), 1) + 1) / 2 * (PITCH_STEPS - 1))
  return yawStep * PITCH_STEPS + pitchStep
}

export function codeView(code) {
  return { yaw: (Math.floor(code / PITCH_STEPS) / YAW_STEPS - 0.5) * 2 * Math.PI, pitch: (code % PITCH_STEPS / (PITCH_STEPS - 1) * 2 - 1) * MAX_PITCH }
}

export function pickView(ranges, random) {
  const spans = ranges?.length ? ranges : [0, COLUMNS]
  let total = 0
  for (let n = 0; n < spans.length; n += 2) {
    total += spans[n + 1] - spans[n]
  }
  let offset = random() * total
  let column = spans[0]
  for (let n = 0; n < spans.length; n += 2) {
    const length = spans[n + 1] - spans[n]
    if (offset < length) {
      column = spans[n] + offset
      break
    }
    offset -= length
  }
  return { yaw: (column / COLUMNS - 0.5) * 2 * Math.PI, pitch: (random() * 2 - 1) * MAX_PITCH }
}
