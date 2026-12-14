import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Modal from './Modal'
import metroData from '../src/metro-data.js'
import parcels from '../src/parcels.js'
import placeData from '../src/place-data.js'
import roadData from '../src/road-data.js'
import {
  districts,
  mapSize,
  scaleBar,
  coord,
  expandMetro,
  expandPlaces,
  expandRoads,
  parcelFill,
  parcelScale,
  parcelStroke,
  pointInParcel,
  roadLimit,
  zoomButtonFactor,
  zoomSensitivityDefault,
  zoomSensitivityMax,
  zoomSensitivityMin,
  zoomWheelFactor,
  type MetroStation,
  type PackedParcel,
  type RoadLine,
} from '../src/index'

interface CadastralMapProps {
  district: string | null
  onDistrict: (name: string) => void
}

interface ViewBox {
  x: number
  y: number
  w: number
  h: number
}

interface Prepared {
  buckets: Map<string, number[]>
}

const home: ViewBox = { x: 0, y: 0, w: mapSize.width, h: mapSize.height }
const cell = 1500
const districtPaths = districts.map((item) => ({ ...item, path: new Path2D(item.d) }))
const roadLines = expandRoads(roadData)
const placeLabels = expandPlaces(placeData)
const metro = expandMetro(metroData)
let prepared: Prepared | null = null
let cityScene: Scene | null = null
let roadScene: Scene | null = null
let roadToken = 0
let roadBusy = false
let metroScene: Scene | null = null
let metroToken = 0
let metroBusy = false
let detailScene: Scene | null = null
let detailToken = 0
let detailBusy = false
let bakeToken = 0
let baking = false
let cityDone = false
let moving = false
let stillTimer = 0
let paintImpl = () => {}
let paintFrame = 0
const parcelSpan = new Float32Array(parcels.length * 4)
const roadsByRank: RoadLine[][] = [[], [], [], [], [], []]

for (const road of roadLines) {
  roadsByRank[road.rank >= 8 ? 5 : road.rank]?.push(road)
}

interface Scene {
  x: number
  y: number
  w: number
  h: number
  canvas: HTMLCanvasElement
  parcelsOn: boolean
  limit: number
  cssWidth: number
  ready: boolean
  dots?: boolean
}

function addParcel(path: Path2D, parcel: PackedParcel) {
  let index = 2
  while (index < parcel.length) {
    const count = coord(parcel, index)
    index += 1
    if (count < 2) {
      index += count * 2
      continue
    }
    path.moveTo(coord(parcel, index) / parcelScale, coord(parcel, index + 1) / parcelScale)
    index += 2
    for (let step = 1; step < count; step += 1) {
      path.lineTo(coord(parcel, index) / parcelScale, coord(parcel, index + 1) / parcelScale)
      index += 2
    }
    path.closePath()
  }
}

function boundsOf(parcel: PackedParcel) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let index = 2
  while (index < parcel.length) {
    const count = coord(parcel, index)
    index += 1
    for (let step = 0; step < count; step += 1) {
      const x = coord(parcel, index)
      const y = coord(parcel, index + 1)
      index += 2
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  return { minX, minY, maxX, maxY }
}

let preparing = false

function rememberParcel(buckets: Map<string, number[]>, parcel: PackedParcel, id: number) {
  const box = boundsOf(parcel)
  const base = id * 4
  if (!Number.isFinite(box.minX)) return
  parcelSpan[base] = box.minX / parcelScale
  parcelSpan[base + 1] = box.minY / parcelScale
  parcelSpan[base + 2] = box.maxX / parcelScale
  parcelSpan[base + 3] = box.maxY / parcelScale
  const x0 = Math.floor(box.minX / cell)
  const x1 = Math.min(x0 + 6, Math.floor(box.maxX / cell))
  const y0 = Math.floor(box.minY / cell)
  const y1 = Math.min(y0 + 6, Math.floor(box.maxY / cell))
  for (let x = x0; x <= x1; x += 1) {
    for (let y = y0; y <= y1; y += 1) {
      const key = `${x},${y}`
      const list = buckets.get(key)
      if (list) list.push(id)
      else buckets.set(key, [id])
    }
  }
}

function prepare() {
  if (prepared || preparing) return
  preparing = true
  const buckets = new Map<string, number[]>()
  let cursor = 0
  const step = () => {
    const started = performance.now()
    while (cursor < parcels.length && performance.now() - started < 8) {
      const parcel = parcels[cursor]
      const id = cursor
      cursor += 1
      if (parcel) rememberParcel(buckets, parcel, id)
    }
    if (cursor < parcels.length) {
      requestAnimationFrame(step)
      return
    }
    prepared = { buckets }
    preparing = false
    paintImpl()
  }
  requestAnimationFrame(step)
}

function parcelAt(x: number, y: number) {
  const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`
  const list = prepared?.buckets.get(key) ?? []
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const parcel = parcels[list[index] ?? -1]
    if (parcel && pointInParcel(x, y, parcel)) return parcel
  }
  return null
}

function cacheCovers(cache: Scene, view: ViewBox) {
  const zoom = cache.w / view.w
  return (
    zoom > 0.55 &&
    zoom < 2.5 &&
    view.x >= cache.x - 1 &&
    view.y >= cache.y - 1 &&
    view.x + view.w <= cache.x + cache.w + 1 &&
    view.y + view.h <= cache.y + cache.h + 1
  )
}

const gridW = 780
const gridH = 500

function stampParcel(
  grid: Uint8Array,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  color: number,
) {
  let x0 = Math.floor((minX / home.w) * gridW)
  let y0 = Math.floor((minY / home.h) * gridH)
  let x1 = Math.ceil((maxX / home.w) * gridW)
  let y1 = Math.ceil((maxY / home.h) * gridH)
  if (x0 < 0) x0 = 0
  if (y0 < 0) y0 = 0
  if (x1 > gridW) x1 = gridW
  if (y1 > gridH) y1 = gridH
  if (x1 <= x0) x1 = Math.min(gridW, x0 + 1)
  if (y1 <= y0) y1 = Math.min(gridH, y0 + 1)
  if (x1 - x0 > 12) x1 = x0 + 12
  if (y1 - y0 > 12) y1 = y0 + 12
  for (let y = y0; y < y1; y += 1) {
    const row = y * gridW
    for (let x = x0; x < x1; x += 1) grid[row + x] = color
  }
}

function startCityBake(cssWidth: number, parcelsOn: boolean) {
  if (!prepared || baking || cssWidth < 40) return
  if (cityDone && cityScene?.parcelsOn === parcelsOn) return
  baking = true
  bakeToken += 1
  const token = bakeToken
  const grid = new Uint8Array(gridW * gridH)
  const total = parcelsOn ? parcels.length : 0
  let cursor = 0
  const step = () => {
    if (token !== bakeToken) {
      baking = false
      return
    }
    const started = performance.now()
    while (cursor < total && performance.now() - started < 8) {
      const minX = parcelSpan[cursor * 4] ?? 0
      const minY = parcelSpan[cursor * 4 + 1] ?? 0
      const maxX = parcelSpan[cursor * 4 + 2] ?? 0
      const maxY = parcelSpan[cursor * 4 + 3] ?? 0
      const parcel = parcels[cursor]
      cursor += 1
      const spanX = maxX - minX
      const spanY = maxY - minY
      if (!parcel || spanX <= 0 || spanY <= 0 || spanX > 8 || spanY > 8) continue
      stampParcel(grid, minX, minY, maxX, maxY, parcel[1] === 1 ? 2 : 1)
    }
    if (cursor < total) {
      requestAnimationFrame(step)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = gridW
    canvas.height = gridH
    const context = canvas.getContext('2d')
    if (!context) {
      baking = false
      return
    }
    const image = context.createImageData(gridW, gridH)
    const data = image.data
    for (let index = 0; index < grid.length; index += 1) {
      const color = grid[index] ?? 0
      if (!color) continue
      const offset = index * 4
      if (color === 1) {
        data[offset] = 233
        data[offset + 1] = 255
        data[offset + 2] = 190
      } else {
        data[offset] = 255
        data[offset + 1] = 255
        data[offset + 2] = 115
      }
      data[offset + 3] = 255
    }
    context.putImageData(image, 0, 0)
    cityScene = {
      x: 0,
      y: 0,
      w: home.w,
      h: home.h,
      canvas,
      parcelsOn,
      limit: 0,
      cssWidth,
      ready: true,
    }
    baking = false
    cityDone = true
    paintImpl()
  }
  requestAnimationFrame(step)
}

function startRoadScene(view: ViewBox, cssWidth: number, limit: number) {
  if (roadBusy) return
  roadBusy = true
  roadToken += 1
  const token = roadToken
  const margin = 0.35
  const w = Math.min(home.w, view.w * (1 + margin * 2))
  const h = w * (home.h / home.w)
  const x = view.x + view.w / 2 - w / 2
  const y = view.y + view.h / 2 - h / 2
  const pixelW = Math.min(1100, Math.max(2, Math.round(Math.min(cssWidth, 900) * (w / view.w))))
  const pixelH = Math.max(1, Math.round(pixelW * (h / w)))
  const canvas = document.createElement('canvas')
  canvas.width = pixelW
  canvas.height = pixelH
  const context = canvas.getContext('2d')
  if (!context) {
    roadBusy = false
    return
  }
  context.setTransform(pixelW / w, 0, 0, pixelH / h, (-x * pixelW) / w, (-y * pixelH) / h)
  context.lineCap = 'butt'
  context.lineJoin = 'bevel'
  const pixel = w / pixelW
  let rank = 0
  let index = 0
  const step = () => {
    if (token !== roadToken) {
      roadBusy = false
      return
    }
    const started = performance.now()
    const path = new Path2D()
    let count = 0
    let drawnRank = rank
    while (rank <= limit && count < 12 && performance.now() - started < 6) {
      const list = roadsByRank[rank] ?? []
      if (index >= list.length) {
        rank += 1
        index = 0
        if (count > 0) break
        drawnRank = rank
        continue
      }
      const road = list[index]
      index += 1
      if (!road || road.maxX < x || road.minX > x + w || road.maxY < y || road.minY > y + h)
        continue
      path.moveTo(road.points[0] ?? 0, road.points[1] ?? 0)
      for (let point = 2; point + 1 < road.points.length; point += 2) {
        path.lineTo(road.points[point] ?? 0, road.points[point + 1] ?? 0)
      }
      count += 1
    }
    if (count && token === roadToken) {
      const outer = drawnRank === 0 ? 5 : drawnRank === 1 ? 3.6 : drawnRank >= 4 ? 3.2 : 2.4
      context.lineWidth = outer * pixel
      context.strokeStyle = '#ffffff'
      context.stroke(path)
      context.lineWidth = (drawnRank >= 4 ? 1.8 : Math.max(1.3, outer - 2.2)) * pixel
      context.strokeStyle = drawnRank === 0 ? '#344054' : drawnRank >= 4 ? '#344054' : '#667085'
      context.stroke(path)
    }
    roadScene = { x, y, w, h, canvas, parcelsOn: true, limit, cssWidth, ready: rank > limit }
    if (rank <= limit) {
      requestAnimationFrame(step)
      return
    }
    roadBusy = false
    paintImpl()
  }
  requestAnimationFrame(step)
}

function startMetroScene(view: ViewBox, cssWidth: number) {
  if (metroBusy) return
  metroBusy = true
  metroToken += 1
  const token = metroToken
  const showDots = view.w < 320
  const margin = 0.35
  const w = Math.min(home.w, view.w * (1 + margin * 2))
  const h = w * (home.h / home.w)
  const x = view.x + view.w / 2 - w / 2
  const y = view.y + view.h / 2 - h / 2
  const pixelW = Math.min(1100, Math.max(2, Math.round(Math.min(cssWidth, 900) * (w / view.w))))
  const pixelH = Math.max(1, Math.round(pixelW * (h / w)))
  const canvas = document.createElement('canvas')
  canvas.width = pixelW
  canvas.height = pixelH
  const context = canvas.getContext('2d')
  if (!context) {
    metroBusy = false
    return
  }
  context.setTransform(pixelW / w, 0, 0, pixelH / h, (-x * pixelW) / w, (-y * pixelH) / h)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  const pixel = w / pixelW
  let index = 0
  const step = () => {
    if (token !== metroToken) {
      metroBusy = false
      return
    }
    const started = performance.now()
    let count = 0
    while (index < metro.lines.length && count < 4 && performance.now() - started < 6) {
      const line = metro.lines[index]
      index += 1
      if (!line || line.maxX < x || line.minX > x + w || line.maxY < y || line.minY > y + h)
        continue
      context.beginPath()
      context.moveTo(line.points[0] ?? 0, line.points[1] ?? 0)
      for (let point = 2; point + 1 < line.points.length; point += 2) {
        context.lineTo(line.points[point] ?? 0, line.points[point + 1] ?? 0)
      }
      context.lineWidth = 5.2 * pixel
      context.strokeStyle = '#ffffff'
      context.stroke()
      context.lineWidth = 3 * pixel
      context.strokeStyle = line.color
      context.stroke()
      count += 1
    }
    if (index >= metro.lines.length && showDots) {
      for (const station of metro.stations) {
        if (station.x < x || station.x > x + w || station.y < y || station.y > y + h) continue
        context.beginPath()
        context.arc(station.x, station.y, 3.5 * pixel, 0, Math.PI * 2)
        context.fillStyle = '#ffffff'
        context.fill()
        context.lineWidth = 1.5 * pixel
        context.strokeStyle = '#1d2939'
        context.stroke()
      }
    }
    const done = index >= metro.lines.length
    metroScene = {
      x,
      y,
      w,
      h,
      canvas,
      parcelsOn: true,
      limit: 0,
      cssWidth,
      ready: done,
      dots: showDots,
    }
    if (!done) {
      requestAnimationFrame(step)
      return
    }
    metroBusy = false
    paintImpl()
  }
  requestAnimationFrame(step)
}

function startDetail(view: ViewBox, cssWidth: number) {
  if (!prepared || detailBusy || view.w >= 160) return
  detailBusy = true
  detailToken += 1
  const token = detailToken
  const margin = 0.3
  const w = Math.min(home.w, view.w * (1 + margin * 2))
  const h = w * (home.h / home.w)
  const x = view.x + view.w / 2 - w / 2
  const y = view.y + view.h / 2 - h / 2
  const pixelW = Math.min(1400, Math.max(2, Math.round(Math.min(cssWidth, 1000) * (w / view.w))))
  const pixelH = Math.max(1, Math.round(pixelW * (h / w)))
  const canvas = document.createElement('canvas')
  canvas.width = pixelW
  canvas.height = pixelH
  const context = canvas.getContext('2d')
  if (!context) {
    detailBusy = false
    return
  }
  context.setTransform(pixelW / w, 0, 0, pixelH / h, (-x * pixelW) / w, (-y * pixelH) / h)
  const scene: Scene = {
    x,
    y,
    w,
    h,
    canvas,
    parcelsOn: true,
    limit: 0,
    cssWidth,
    ready: false,
  }
  const x0 = Math.floor((x * parcelScale) / cell)
  const x1 = Math.floor(((x + w) * parcelScale) / cell)
  const y0 = Math.floor((y * parcelScale) / cell)
  const y1 = Math.floor(((y + h) * parcelScale) / cell)
  const minSpan = view.w < 70 ? 0 : (2 * w) / pixelW
  const seen = new Set<number>()
  let gx = x0
  let gy = y0
  let list = prepared.buckets.get(`${gx},${gy}`) ?? []
  let listIndex = 0
  const step = () => {
    if (token !== detailToken || !prepared) {
      detailBusy = false
      return
    }
    const started = performance.now()
    const green = new Path2D()
    const yellow = new Path2D()
    let count = 0
    while (gx <= x1 && count < 40 && performance.now() - started < 6) {
      if (listIndex >= list.length) {
        gy += 1
        if (gy > y1) {
          gy = y0
          gx += 1
        }
        if (gx > x1) break
        list = prepared.buckets.get(`${gx},${gy}`) ?? []
        listIndex = 0
        continue
      }
      const id = list[listIndex] ?? -1
      listIndex += 1
      if (seen.has(id)) continue
      seen.add(id)
      const minX = parcelSpan[id * 4] ?? 0
      const minY = parcelSpan[id * 4 + 1] ?? 0
      const maxX = parcelSpan[id * 4 + 2] ?? 0
      const maxY = parcelSpan[id * 4 + 3] ?? 0
      if (maxX < x || minX > x + w || maxY < y || minY > y + h) continue
      if (maxX - minX < minSpan && maxY - minY < minSpan) continue
      const parcel = parcels[id]
      if (!parcel) continue
      addParcel(parcel[1] === 1 ? yellow : green, parcel)
      count += 1
    }
    if (count && token === detailToken) {
      context.fillStyle = parcelFill[0]
      context.fill(green, 'evenodd')
      context.fillStyle = parcelFill[1]
      context.fill(yellow, 'evenodd')
      context.lineWidth = (1.2 * w) / pixelW
      context.strokeStyle = parcelStroke[0]
      context.stroke(green)
      context.strokeStyle = parcelStroke[1]
      context.stroke(yellow)
      detailScene = scene
      paintImpl()
    }
    if (gx <= x1) {
      requestAnimationFrame(step)
      return
    }
    scene.ready = true
    detailScene = scene
    detailBusy = false
    paintImpl()
  }
  requestAnimationFrame(step)
}

function drawScaleBar(
  context: CanvasRenderingContext2D,
  view: ViewBox,
  width: number,
  height: number,
) {
  if (width < 40) return
  const bar = scaleBar(view.y, view.h, view.w, width)
  if (!Number.isFinite(bar.px) || bar.px < 8) return
  const x = 16
  const y = height - 22
  context.save()
  context.strokeStyle = '#ffffff'
  context.fillStyle = '#1d2939'
  context.lineWidth = 4
  context.font = '12px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'bottom'
  context.strokeText(bar.label, x + bar.px / 2, y - 6)
  context.fillText(bar.label, x + bar.px / 2, y - 6)
  context.beginPath()
  context.lineWidth = 2
  context.strokeStyle = '#1d2939'
  context.moveTo(x, y)
  context.lineTo(x + bar.px, y)
  context.moveTo(x, y - 4)
  context.lineTo(x, y + 4)
  context.moveTo(x + bar.px, y - 4)
  context.lineTo(x + bar.px, y + 4)
  context.stroke()
  context.restore()
}

function requestPaint() {
  if (paintFrame) return
  paintFrame = window.requestAnimationFrame(() => {
    paintFrame = 0
    paintImpl()
  })
}

function markMoving() {
  moving = true
  window.clearTimeout(stillTimer)
  stillTimer = window.setTimeout(() => {
    moving = false
    requestPaint()
  }, 120)
}

function drawScene(
  context: CanvasRenderingContext2D,
  cache: Scene,
  view: ViewBox,
  width: number,
  height: number,
) {
  const sx = cache.canvas.width / cache.w
  const sy = cache.canvas.height / cache.h
  let srcX = (view.x - cache.x) * sx
  let srcY = (view.y - cache.y) * sy
  let srcW = view.w * sx
  let srcH = view.h * sy
  let dstX = 0
  let dstY = 0
  let dstW = width
  let dstH = height
  if (srcX < 0) {
    dstX += (-srcX / srcW) * dstW
    dstW *= 1 + srcX / srcW
    srcW += srcX
    srcX = 0
  }
  if (srcY < 0) {
    dstY += (-srcY / srcH) * dstH
    dstH *= 1 + srcY / srcH
    srcH += srcY
    srcY = 0
  }
  if (srcX + srcW > cache.canvas.width) {
    const keep = cache.canvas.width - srcX
    dstW *= keep / srcW
    srcW = keep
  }
  if (srcY + srcH > cache.canvas.height) {
    const keep = cache.canvas.height - srcY
    dstH *= keep / srcH
    srcH = keep
  }
  if (srcW < 1 || srcH < 1) return
  context.drawImage(cache.canvas, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH)
}

function communitySpot(taken: number[], x: number, y: number, width: number, height: number) {
  const offsets = [
    [0, -26],
    [0, 26],
    [28, 0],
    [-28, 0],
  ]
  for (const [dx, dy] of offsets) {
    const sx = x + dx
    const sy = y + dy
    if (sx < 8 || sy < 8 || sx > width - 8 || sy > height - 8) continue
    let clear = true
    for (let index = 0; index < taken.length; index += 2) {
      const gapX = (taken[index] ?? 0) - sx
      const gapY = (taken[index + 1] ?? 0) - sy
      if (gapX * gapX + gapY * gapY < 16 * 16) {
        clear = false
        break
      }
    }
    if (!clear) continue
    taken.push(sx, sy)
    return [sx, sy] as const
  }
  return null
}

function labelFree(taken: number[], x: number, y: number) {
  for (let index = 0; index < taken.length; index += 2) {
    const dx = (taken[index] ?? 0) - x
    const dy = (taken[index + 1] ?? 0) - y
    if (dx * dx + dy * dy < 64 * 64) return false
  }
  taken.push(x, y)
  return true
}

function stationAt(svgX: number, svgY: number, cssWidth: number, view: ViewBox) {
  if (view.w >= 220 || cssWidth < 1) return null
  const limit = 14 / (cssWidth / view.w)
  let best: MetroStation | null = null
  let bestDistance = limit * limit
  for (const station of metro.stations) {
    const dx = station.x - svgX
    const dy = station.y - svgY
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      best = station
    }
  }
  return best
}

function drawStationNames(
  context: CanvasRenderingContext2D,
  view: ViewBox,
  scale: number,
  width: number,
  height: number,
  taken: number[],
) {
  if (moving || view.w >= 200) return
  let labels = 0
  context.textAlign = 'left'
  context.font = '600 12px sans-serif'
  context.lineWidth = 3
  context.strokeStyle = '#ffffff'
  for (const station of metro.stations) {
    const x = (station.x - view.x) * scale
    const y = (station.y - view.y) * scale
    if (x < 10 || y < 14 || x > width - 72 || y > height - 14) continue
    if (!labelFree(taken, x, y)) continue
    context.fillStyle = '#1d2939'
    context.strokeText(station.name, x + 8, y - 6)
    context.fillText(station.name, x + 8, y - 6)
    context.font = '10px sans-serif'
    context.fillStyle = '#667085'
    context.strokeText(station.lines, x + 8, y + 8)
    context.fillText(station.lines, x + 8, y + 8)
    context.font = '600 12px sans-serif'
    labels += 1
    if (labels >= 28) break
  }
  context.textAlign = 'center'
}

function drawPlaceNames(
  context: CanvasRenderingContext2D,
  view: ViewBox,
  scale: number,
  width: number,
  height: number,
  taken: number[],
) {
  if (moving) return
  const limit = roadLimit(view.w)
  let labels = 0
  context.lineWidth = 3
  context.strokeStyle = '#ffffff'
  if (!moving && view.w <= 420 && view.w >= 40) {
    context.font = '600 13px sans-serif'
    context.fillStyle = '#175cd3'
    for (const road of roadsByRank[5] ?? []) {
      const x = (road.labelX - view.x) * scale
      const y = (road.labelY - view.y) * scale
      if (x < 8 || y < 8 || x > width - 8 || y > height - 8) continue
      if (!labelFree(taken, x, y)) continue
      context.strokeText(road.name, x, y)
      context.fillText(road.name, x, y)
      labels += 1
      if (labels >= 24) return
    }
  }
  context.font = '12px sans-serif'
  context.fillStyle = '#344054'
  for (let rank = 0; rank <= limit; rank += 1) {
    for (const road of roadsByRank[rank] ?? []) {
      if (!road.name || road.length * scale < 42) continue
      if (
        road.maxX < view.x ||
        road.minX > view.x + view.w ||
        road.maxY < view.y ||
        road.minY > view.y + view.h
      )
        continue
      const x = (road.labelX - view.x) * scale
      const y = (road.labelY - view.y) * scale
      if (x < 8 || y < 8 || x > width - 8 || y > height - 8) continue
      if (!labelFree(taken, x, y)) continue
      context.strokeText(road.name, x, y)
      context.fillText(road.name, x, y)
      labels += 1
      if (labels >= 24) return
    }
  }
}

function drawCommunityNames(
  context: CanvasRenderingContext2D,
  view: ViewBox,
  scale: number,
  width: number,
  height: number,
  taken: number[],
) {
  if (moving || view.w > 110) return
  let labels = 0
  context.font = '600 12px sans-serif'
  context.fillStyle = '#1d2939'
  context.strokeStyle = '#ffffff'
  context.lineWidth = 3
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  for (const place of placeLabels) {
    if (
      place.x < view.x ||
      place.x > view.x + view.w ||
      place.y < view.y ||
      place.y > view.y + view.h
    )
      continue
    const x = (place.x - view.x) * scale
    const y = (place.y - view.y) * scale
    const spot = communitySpot(taken, x, y, width, height)
    if (!spot) continue
    context.strokeText(place.name, spot[0], spot[1])
    context.fillText(place.name, spot[0], spot[1])
    labels += 1
    if (labels >= 36) return
  }
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.4 13a7.8 7.8 0 0 0 .1-1 7.8 7.8 0 0 0-.1-1l2-1.6a.5.5 0 0 0 .1-.6l-1.9-3.3a.5.5 0 0 0-.6-.2l-2.4 1a7.4 7.4 0 0 0-1.7-1l-.4-2.5a.5.5 0 0 0-.5-.4h-3.8a.5.5 0 0 0-.5.4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1a.5.5 0 0 0-.6.2L2.4 8.8a.5.5 0 0 0 .1.6L4.5 11a7.8 7.8 0 0 0-.1 1 7.8 7.8 0 0 0 .1 1l-2 1.6a.5.5 0 0 0-.1.6l1.9 3.3a.5.5 0 0 0 .6.2l2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5a.5.5 0 0 0 .5.4h3.8a.5.5 0 0 0 .5-.4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1a.5.5 0 0 0 .6-.2l1.9-3.3a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"
      />
    </svg>
  )
}

function zoomView(current: ViewBox, px: number, py: number, factor: number) {
  const focusX = current.x + px * current.w
  const focusY = current.y + py * current.h
  const w = Math.min(home.w, Math.max(6, current.w * factor))
  const h = w * (home.h / home.w)
  return { x: focusX - px * w, y: focusY - py * h, w, h }
}

export default function CadastralMap({ district, onDistrict }: CadastralMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<ViewBox>(home)
  const paintRef = useRef<() => void>(() => {})
  const [ready, setReady] = useState(false)
  const [picked, setPicked] = useState<PackedParcel | null>(null)
  const [pickedStation, setPickedStation] = useState<MetroStation | null>(null)
  const [width, setWidth] = useState(0)
  const [sensitivity, setSensitivity] = useState(zoomSensitivityDefault)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, setDraft] = useState(zoomSensitivityDefault)
  const sensitivityRef = useRef(zoomSensitivityDefault)
  const dragRef = useRef<{ x: number; y: number; view: ViewBox; moved: boolean } | null>(null)
  sensitivityRef.current = sensitivity
  const flagsRef = useRef({ district, showParcels: true })
  flagsRef.current = { district, showParcels: true }

  function paint() {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    const view = viewRef.current
    const flags = flagsRef.current
    const cssWidth = canvas.clientWidth || 640
    const cssHeight = Math.round(cssWidth * (mapSize.height / mapSize.width))
    const ratio = window.devicePixelRatio || 1
    const bitmapW = Math.round(cssWidth * ratio)
    const bitmapH = Math.round(cssHeight * ratio)
    if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
      canvas.style.height = `${cssHeight}px`
      canvas.width = bitmapW
      canvas.height = bitmapH
    }
    const scale = cssWidth / view.w
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, cssWidth, cssHeight)
    context.fillStyle = '#d7eef8'
    context.fillRect(0, 0, cssWidth, cssHeight)
    context.setTransform(
      scale * ratio,
      0,
      0,
      scale * ratio,
      -view.x * scale * ratio,
      -view.y * scale * ratio,
    )
    context.lineJoin = 'round'
    for (const item of districtPaths) {
      context.fillStyle = item.name === flags.district ? '#e7f0ff' : '#f7f8fa'
      context.fill(item.path)
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (moving) {
      roadToken += 1
      roadBusy = false
      metroToken += 1
      metroBusy = false
      detailToken += 1
      detailBusy = false
      if (roadScene && !roadScene.ready) roadScene = null
      if (metroScene && !metroScene.ready) metroScene = null
      if (detailScene && !detailScene.ready) detailScene = null
    } else {
      const limit = roadLimit(view.w)
      const showDots = view.w < 320
      if (!roadScene?.ready || roadScene.limit !== limit || !cacheCovers(roadScene, view)) {
        startRoadScene(view, cssWidth, limit)
      }
      if (!metroScene?.ready || metroScene.dots !== showDots || !cacheCovers(metroScene, view)) {
        startMetroScene(view, cssWidth)
      }
      if (
        flags.showParcels &&
        view.w < 160 &&
        (!detailScene?.ready || !cacheCovers(detailScene, view))
      ) {
        startDetail(view, cssWidth)
      }
    }
    const detailReady = Boolean(
      detailScene?.ready &&
      detailScene.parcelsOn === flags.showParcels &&
      cacheCovers(detailScene, view),
    )
    context.imageSmoothingEnabled = false
    if (cityScene && cityScene.parcelsOn === flags.showParcels && !detailReady)
      drawScene(context, cityScene, view, cssWidth, cssHeight)
    context.imageSmoothingEnabled = true
    if (
      detailScene &&
      detailScene.parcelsOn === flags.showParcels &&
      cacheCovers(detailScene, view)
    )
      drawScene(context, detailScene, view, cssWidth, cssHeight)
    if (roadScene && cacheCovers(roadScene, view))
      drawScene(context, roadScene, view, cssWidth, cssHeight)
    if (metroScene && cacheCovers(metroScene, view))
      drawScene(context, metroScene, view, cssWidth, cssHeight)
    context.setTransform(
      scale * ratio,
      0,
      0,
      scale * ratio,
      -view.x * scale * ratio,
      -view.y * scale * ratio,
    )
    for (const item of districtPaths) {
      context.lineWidth = (item.name === flags.district ? 2.2 : 1) / scale
      context.strokeStyle = item.name === flags.district ? '#1677ff' : '#98a2b3'
      context.stroke(item.path)
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    const taken: number[] = []
    context.lineWidth = 3
    context.strokeStyle = '#ffffff'
    context.fillStyle = '#344054'
    if (view.w > 180) {
      context.font = '13px sans-serif'
      for (const item of districtPaths) {
        const x = (item.label[0] - view.x) * scale
        const y = (item.label[1] - view.y) * scale
        if (x < -20 || y < -20 || x > cssWidth + 20 || y > cssHeight + 20) continue
        const text = item.name.replace('区', '')
        context.strokeText(text, x, y)
        context.fillText(text, x, y)
        taken.push(x, y)
      }
    }
    if (!moving && flags.showParcels && view.w < 48 && prepared) {
      context.font = '12px sans-serif'
      const seen = new Set<number>()
      const x0 = Math.floor((view.x * parcelScale) / cell)
      const x1 = Math.floor(((view.x + view.w) * parcelScale) / cell)
      const y0 = Math.floor((view.y * parcelScale) / cell)
      const y1 = Math.floor(((view.y + view.h) * parcelScale) / cell)
      for (let gx = x0; gx <= x1; gx += 1) {
        for (let gy = y0; gy <= y1; gy += 1) {
          for (const id of prepared.buckets.get(`${gx},${gy}`) ?? []) {
            if (seen.has(id)) continue
            seen.add(id)
            const parcel = parcels[id]
            if (!parcel?.[0]) continue
            const minX = parcelSpan[id * 4] ?? 0
            const minY = parcelSpan[id * 4 + 1] ?? 0
            const maxX = parcelSpan[id * 4 + 2] ?? 0
            const maxY = parcelSpan[id * 4 + 3] ?? 0
            if (((maxX - minX) / view.w) * cssWidth < 36) continue
            const x = ((minX + maxX) / 2 - view.x) * scale
            const y = ((minY + maxY) / 2 - view.y) * scale
            if (!labelFree(taken, x, y)) continue
            context.strokeText(parcel[0], x, y)
            context.fillText(parcel[0], x, y)
          }
        }
      }
    }
    drawStationNames(context, view, scale, cssWidth, cssHeight, taken)
    drawPlaceNames(context, view, scale, cssWidth, cssHeight, taken)
    drawCommunityNames(context, view, scale, cssWidth, cssHeight, taken)
    drawScaleBar(context, view, cssWidth, cssHeight)
    if (cityScene && cityScene.parcelsOn !== flags.showParcels) {
      bakeToken += 1
      baking = false
      cityDone = false
      cityScene = null
    }
    if (prepared && cssWidth >= 40 && !cityDone) startCityBake(cssWidth, flags.showParcels)
  }

  paintImpl = paint
  paintRef.current = paint

  useEffect(() => {
    prepare()
    setReady(true)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => setWidth(canvas.clientWidth))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    paintRef.current()
  }, [district, ready, width])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const px = (event.clientX - rect.left) / rect.width
      const py = (event.clientY - rect.top) / rect.height
      const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      const factor = zoomWheelFactor(pixels, sensitivityRef.current)
      viewRef.current = zoomView(viewRef.current, px, py, factor)
      markMoving()
      requestPaint()
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  function locate(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const current = viewRef.current
    const svgX = current.x + ((event.clientX - rect.left) / rect.width) * current.w
    const svgY = current.y + ((event.clientY - rect.top) / rect.height) * current.h
    return { svgX, svgY }
  }

  return (
    <>
      <div className="map-wrap">
        <canvas
          ref={canvasRef}
          className="map"
          aria-label="深圳市地籍图"
          onPointerDown={(event) => {
            dragRef.current = {
              x: event.clientX,
              y: event.clientY,
              view: viewRef.current,
              moved: false,
            }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current
            const canvas = canvasRef.current
            if (!drag || !canvas) return
            const rect = canvas.getBoundingClientRect()
            const dx = ((event.clientX - drag.x) / rect.width) * drag.view.w
            const dy = ((event.clientY - drag.y) / rect.height) * drag.view.h
            if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 4)
              drag.moved = true
            if (!drag.moved) return
            viewRef.current = {
              x: drag.view.x - dx,
              y: drag.view.y - dy,
              w: drag.view.w,
              h: drag.view.h,
            }
            markMoving()
            requestPaint()
          }}
          onPointerUp={(event) => {
            const drag = dragRef.current
            dragRef.current = null
            if (!drag || drag.moved) return
            const point = locate(event)
            if (!point) return
            const parcel = parcelAt(point.svgX * parcelScale, point.svgY * parcelScale)
            const station = stationAt(
              point.svgX,
              point.svgY,
              canvasRef.current?.clientWidth || 1,
              viewRef.current,
            )
            if (station) {
              setPickedStation(station)
              setPicked(null)
              return
            }
            setPickedStation(null)
            if (viewRef.current.w <= 180) {
              setPicked(parcel)
              if (parcel) return
            } else setPicked(null)
            const canvas = canvasRef.current
            const context = canvas?.getContext('2d')
            if (!canvas || !context) return
            context.setTransform(1, 0, 0, 1, 0, 0)
            for (const item of districtPaths) {
              if (context.isPointInPath(item.path, point.svgX, point.svgY)) {
                onDistrict(item.name)
                break
              }
            }
          }}
        />
        <div className="zoom">
          <button
            type="button"
            aria-label="设置"
            onClick={() => {
              setDraft(sensitivity)
              setSettingsOpen(true)
            }}
          >
            <GearIcon />
          </button>
          <button
            type="button"
            onClick={() => {
              const factor = zoomButtonFactor(sensitivityRef.current)
              viewRef.current = zoomView(viewRef.current, 0.5, 0.5, 1 / factor)
              markMoving()
              requestPaint()
            }}
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              const factor = zoomButtonFactor(sensitivityRef.current)
              viewRef.current = zoomView(viewRef.current, 0.5, 0.5, factor)
              markMoving()
              requestPaint()
            }}
          >
            −
          </button>
        </div>
      </div>
      {settingsOpen ? (
        <Modal
          title="设置"
          width={360}
          contentText={
            <label className="zoom-setting">
              缩放灵敏度
              <input
                type="range"
                min={zoomSensitivityMin}
                max={zoomSensitivityMax}
                value={draft}
                onChange={(event) => setDraft(Number(event.target.value))}
              />
            </label>
          }
          cancelFn={() => setSettingsOpen(false)}
          successFn={() => {
            setSensitivity(draft)
            setSettingsOpen(false)
          }}
        />
      ) : null}
      <p className="note">
        {ready
          ? `${parcels.length} 宗地。滚轮或加号放大后显示道路、地铁站和宗地号，拖动可以平移。`
          : '正在画宗地。'}
        {pickedStation ? ` 当前 ${pickedStation.name}，${pickedStation.lines}。` : ''}
        {picked ? ` 当前 ${picked[0]}，${picked[1] === 1 ? '备案' : '登记发证'}。` : ''}
      </p>
    </>
  )
}
