import { areaAt, pieceAt } from "./locations.js"

const UNIT_METRES = 256
const SEARCH_PIXELS = 4
const BOX_STEP_PIXELS = 4

export async function loadTribes() {
  const data = await (await fetch("/map/tribes/tribes.json")).json()
  return Object.fromEntries(await Promise.all(Object.entries(data).map(async ([game, info]) => {
    const bitmap = await createImageBitmap(await (await fetch(`/map/tribes/${game}.webp`)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext("2d", { willReadFrequently: true })
    context.drawImage(bitmap, 0, 0)
    const map = { info, width: bitmap.width, height: bitmap.height, pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data }
    bitmap.close()
    return [game, map]
  })))
}

function inPiece(piece, tileX, tileY) {
  return piece.regions.some(([x0, y0, x1, y1]) => tileX >= x0 && tileX <= x1 && tileY >= y0 && tileY <= y1)
}

export function landBoxes(maps, world) {
  return Object.fromEntries(Object.entries(maps).map(([game, map]) => {
    const tileMetres = world.games[game].tileMetres
    const pieces = world.layers.filter(layer => layer.game === game).sort((a, b) => Boolean(b.offsetMetres[0] || b.offsetMetres[1]) - Boolean(a.offsetMetres[0] || a.offsetMetres[1]))
    const { scale, originX, originY } = map.info.frame
    const boxes = new Map()
    for (let py = 0; py < map.height; py += BOX_STEP_PIXELS) {
      const shownY = (originY - py - 0.5) / scale * UNIT_METRES
      for (let px = 0; px < map.width; px += BOX_STEP_PIXELS) {
        const index = map.pixels[(py * map.width + px) * 4]
        if (!index) {
          continue
        }
        const shownX = (px + 0.5 - originX) / scale * UNIT_METRES
        const piece = pieces.find(layer => inPiece(layer, Math.floor((shownX - layer.offsetMetres[0]) / tileMetres), Math.floor((shownY - layer.offsetMetres[1]) / tileMetres)))
        if (!piece) {
          continue
        }
        const x = shownX - piece.offsetMetres[0], y = shownY - piece.offsetMetres[1]
        const location = areaAt(game, piece.id, tileMetres, x, y)
        const tribe = map.info.tribes[index - 1]
        const key = `${piece.id} ${location} ${tribe}`
        const entry = boxes.get(key)
        if (entry) {
          entry.box[0] = Math.min(entry.box[0], x)
          entry.box[1] = Math.min(entry.box[1], y)
          entry.box[2] = Math.max(entry.box[2], x)
          entry.box[3] = Math.max(entry.box[3], y)
        } else {
          boxes.set(key, { piece: piece.id, location, tribe, box: [x, y, x, y] })
        }
      }
    }
    return [game, Array.from(boxes.values())]
  }))
}

export function tribeAt(maps, world, game, x, y) {
  const map = maps[game]
  if (!map) {
    return null
  }
  const piece = pieceAt(world, game, x, y)
  const { scale, originX, originY } = map.info.frame
  const px = Math.floor(originX + (piece.offsetMetres[0] + x) / UNIT_METRES * scale)
  const py = Math.floor(originY - (piece.offsetMetres[1] + y) / UNIT_METRES * scale)
  let best = null
  for (let dy = -SEARCH_PIXELS; dy <= SEARCH_PIXELS; dy++) {
    for (let dx = -SEARCH_PIXELS; dx <= SEARCH_PIXELS; dx++) {
      const sx = px + dx, sy = py + dy
      if (sx < 0 || sy < 0 || sx >= map.width || sy >= map.height) {
        continue
      }
      const index = map.pixels[(sy * map.width + sx) * 4]
      const distance = dx * dx + dy * dy
      if (index && (!best || distance < best.distance)) {
        best = { distance, index }
      }
    }
  }
  return best ? map.info.tribes[best.index - 1] : null
}
