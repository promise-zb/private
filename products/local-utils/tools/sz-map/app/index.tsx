import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import WebView from 'react-native-webview'
import Modal from './components/Modal'
import metroData from '../src/metro-data.js'
import parcels from '../src/parcels.js'
import placeData from '../src/place-data.js'
import roadData from '../src/road-data.js'
import { expandRoads } from '../src/roads'
import {
  cadastralLegend,
  cadastralScale,
  districts,
  gaodeNativeZoom,
  overlayMaxZoomFor,
  expandMetro,
  expandPlaces,
  mapSize,
  metroLegend,
  queryNotice,
  sources,
  zoomButtonRate,
  zoomSensitivityDefault,
  zoomSensitivityMax,
  zoomSensitivityMin,
} from '../src/index'

const roadLines = expandRoads(roadData)
const placeLabels = expandPlaces(placeData)
const metro = expandMetro(metroData)
const metroLines = metroLegend(metro.lines)
const noticeText = [queryNotice.lead, ...queryNotice.items].join('\n')

const mapScript = `
const scale = 50
const cell = 1500
const home = { x: 0, y: 0, w: model.mapSize.width, h: model.mapSize.height }
let view = home
let district = null
let prepared = null
let picked = ''
const canvas = document.querySelector('canvas')
const note = document.querySelector('p')
function boundsOf(parcel) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  let index = 2
  while (index < parcel.length) {
    const count = parcel[index] || 0
    index += 1
    for (let step = 0; step < count; step += 1) {
      const x = parcel[index], y = parcel[index + 1]
      index += 2
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  return { minX, minY, maxX, maxY }
}
function prepare() {
  const buckets = new Map()
  parcels.forEach(function (parcel, id) {
    const box = boundsOf(parcel)
    if (!isFinite(box.minX)) return
    boxes[id] = [box.minX / scale, box.minY / scale, box.maxX / scale, box.maxY / scale]
    const xStart = Math.floor(box.minX / cell)
    const yStart = Math.floor(box.minY / cell)
    const xEnd = Math.min(xStart + 6, Math.floor(box.maxX / cell))
    const yEnd = Math.min(yStart + 6, Math.floor(box.maxY / cell))
    for (let x = xStart; x <= xEnd; x += 1) {
      for (let y = yStart; y <= yEnd; y += 1) {
        const key = x + ',' + y
        const list = buckets.get(key)
        if (list) list.push(id)
        else buckets.set(key, [id])
      }
    }
  })
  prepared = { buckets: buckets }
}
function hit(x, y) {
  const list = prepared.buckets.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) || []
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const parcel = parcels[list[index]]
    if (inside(x, y, parcel)) return parcel
  }
  return null
}
function inside(x, y, parcel) {
  let on = false
  let index = 2
  while (index < parcel.length) {
    const count = parcel[index] || 0
    index += 1
    const end = index + count * 2
    for (let cursor = index, previous = end - 2; cursor < end; previous = cursor, cursor += 2) {
      const x1 = parcel[previous], y1 = parcel[previous + 1], x2 = parcel[cursor], y2 = parcel[cursor + 1]
      if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) on = !on
    }
    index = end
  }
  return on
}
const boxes = []
let parcelCache = null
let rebuildTimer = 0
let moving = false
let stillTimer = 0
let frame = 0
const districtPaths = model.districts.map(function (item) {
  return { item: item, path: new Path2D(item.d) }
})
function requestRender() {
  if (frame) return
  frame = requestAnimationFrame(function () {
    frame = 0
    render()
  })
}
function markMoving() {
  moving = true
  clearTimeout(stillTimer)
  stillTimer = setTimeout(function () {
    moving = false
    requestRender()
  }, 120)
}
function cacheCovers(cache) {
  const zoom = cache.w / view.w
  return zoom > 0.55 && zoom < 2.5 && view.x >= cache.x - 1 && view.y >= cache.y - 1 && view.x + view.w <= cache.x + cache.w + 1 && view.y + view.h <= cache.y + cache.h + 1
}
function buildCache() {
  if (!prepared) return
  const margin = view.w > home.w * 0.92 ? 0 : 0.45
  const w = Math.min(home.w * 1.15, view.w * (1 + margin * 2))
  const h = w * home.h / home.w
  const x = view.x + view.w / 2 - w / 2
  const y = view.y + view.h / 2 - h / 2
  const cssWidth = canvas.clientWidth || 320
  const pixelW = Math.min(1600, Math.round(w * Math.min(3, Math.max(2, cssWidth / view.w))))
  const pixelH = Math.max(1, Math.round(pixelW * h / w))
  const layer = document.createElement('canvas')
  layer.width = pixelW
  layer.height = pixelH
  const ctx = layer.getContext('2d')
  ctx.setTransform(pixelW / w, 0, 0, pixelH / h, -x * pixelW / w, -y * pixelH / h)
  const seen = {}
  const x0 = Math.floor(x * scale / cell)
  const x1 = Math.floor((x + w) * scale / cell)
  const y0 = Math.floor(y * scale / cell)
  const y1 = Math.floor((y + h) * scale / cell)
  for (let gx = x0; gx <= x1; gx += 1) {
    for (let gy = y0; gy <= y1; gy += 1) {
      ;(prepared.buckets.get(gx + ',' + gy) || []).forEach(function (id) {
        if (seen[id]) return
        seen[id] = true
        const box = boxes[id]
        if (!box) return
        ctx.fillStyle = parcels[id][1] === 1 ? '#ffff73' : '#e9ffbe'
        if (view.w < 160) {
          ctx.beginPath()
          const parcel = parcels[id]
          let cursor = 2
          while (cursor < parcel.length) {
            const count = parcel[cursor] || 0
            cursor += 1
            if (count >= 2) {
              ctx.moveTo(parcel[cursor] / scale, parcel[cursor + 1] / scale)
              cursor += 2
              for (let step = 1; step < count; step += 1) {
                ctx.lineTo(parcel[cursor] / scale, parcel[cursor + 1] / scale)
                cursor += 2
              }
              ctx.closePath()
            } else cursor += count * 2
          }
          ctx.fill('evenodd')
        } else ctx.fillRect(box[0], box[1], Math.max(0.08, box[2] - box[0]), Math.max(0.08, box[3] - box[1]))
      })
    }
  }
  const limit = view.w > 340 ? 0 : view.w > 160 ? 1 : view.w > 70 ? 2 : view.w > 48 ? 3 : 4
  const roads = model.roads || []
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let rank = 0; rank <= (w > home.w * 0.78 ? 0 : limit); rank += 1) {
    ctx.beginPath()
    roads.forEach(function (road) {
      if (road.rank !== rank) return
      if (road.maxX < x || road.minX > x + w || road.maxY < y || road.minY > y + h) return
      ctx.moveTo(road.points[0], road.points[1])
      for (let index = 2; index + 1 < road.points.length; index += 2) ctx.lineTo(road.points[index], road.points[index + 1])
    })
    const outer = rank === 0 ? 5 : rank === 1 ? 3.6 : rank >= 4 ? 3.2 : 2.4
    const pixel = w / pixelW
    ctx.lineWidth = outer * pixel
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
    ctx.lineWidth = (rank >= 4 ? 1.8 : Math.max(1.3, outer - 2.2)) * pixel
    ctx.strokeStyle = '#344054'
    ctx.stroke()
  }
  parcelCache = { x: x, y: y, w: w, h: h, canvas: layer, precise: view.w < 160 }
}
function drawRoadNames(context, drawScale, width, height) {
  const full = view.w > 340 ? 0 : view.w > 160 ? 1 : view.w > 70 ? 2 : view.w > 48 ? 3 : 4
  const limit = moving ? Math.min(full, 1) : full
  const roads = model.roads || []
  context.font = '12px sans-serif'
  context.fillStyle = '#344054'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  roads.forEach(function (road) {
    if (road.rank > limit && road.rank < 8) return
    if (road.rank >= 8 && (moving || view.w > 420 || view.w < 40)) return
    const x = (road.labelX - view.x) * drawScale
    const y = (road.labelY - view.y) * drawScale
    if (!road.name || (road.rank < 8 && road.length * drawScale < 42)) return
    if (x < 8 || y < 8 || x > width - 8 || y > height - 8) return
    context.fillText(road.name, x, y)
  })
}
function render() {
  const ratio = window.devicePixelRatio || 1
  const width = canvas.clientWidth || 320
  const height = Math.round(width * home.h / home.w)
  const bitmapW = Math.round(width * ratio)
  const bitmapH = Math.round(height * ratio)
  if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
    canvas.style.height = height + 'px'
    canvas.width = bitmapW
    canvas.height = bitmapH
  }
  const context = canvas.getContext('2d')
  const drawScale = width / view.w
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.fillStyle = '#d7eef8'
  context.fillRect(0, 0, width, height)
  context.setTransform(drawScale * ratio, 0, 0, drawScale * ratio, -view.x * drawScale * ratio, -view.y * drawScale * ratio)
  districtPaths.forEach(function (entry) {
    const item = entry.item
    context.fillStyle = item.name === district ? '#e7f0ff' : '#f7f8fa'
    context.fill(entry.path)
  })
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  if (parcelCache) {
    const sx = parcelCache.canvas.width / parcelCache.w
    const sy = parcelCache.canvas.height / parcelCache.h
    context.drawImage(parcelCache.canvas, (view.x - parcelCache.x) * sx, (view.y - parcelCache.y) * sy, view.w * sx, view.h * sy, 0, 0, width, height)
  }
  context.setTransform(drawScale * ratio, 0, 0, drawScale * ratio, -view.x * drawScale * ratio, -view.y * drawScale * ratio)
  const metros = model.metro || []
  const pixel = view.w / width
  context.lineCap = 'round'
  context.lineJoin = 'round'
  metros.forEach(function (line) {
    if (line.maxX < view.x - 20 || line.minX > view.x + view.w + 20 || line.maxY < view.y - 20 || line.minY > view.y + view.h + 20) return
    context.beginPath()
    context.moveTo(line.points[0], line.points[1])
    for (let index = 2; index + 1 < line.points.length; index += 2) context.lineTo(line.points[index], line.points[index + 1])
    context.lineWidth = 5.2 * pixel
    context.strokeStyle = '#ffffff'
    context.stroke()
    context.lineWidth = 3 * pixel
    context.strokeStyle = line.color
    context.stroke()
  })
  if (view.w < 320) {
    ;(model.stations || []).forEach(function (station) {
      if (station.x < view.x || station.x > view.x + view.w || station.y < view.y || station.y > view.y + view.h) return
      context.beginPath()
      context.arc(station.x, station.y, 3.5 * pixel, 0, Math.PI * 2)
      context.fillStyle = '#ffffff'
      context.fill()
      context.lineWidth = 1.5 * pixel
      context.strokeStyle = '#1d2939'
      context.stroke()
    })
  }
  districtPaths.forEach(function (entry) {
    context.lineWidth = (entry.item.name === district ? 2.2 : 1) / drawScale
    context.strokeStyle = entry.item.name === district ? '#1677ff' : '#98a2b3'
    context.stroke(entry.path)
  })
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#344054'
  context.font = '13px sans-serif'
  if (view.w > 180) {
    model.districts.forEach(function (item) {
      context.fillText(item.name.replace('区', ''), (item.label[0] - view.x) * drawScale, (item.label[1] - view.y) * drawScale)
    })
  }
  if (!moving && view.w < 48 && prepared) {
    context.font = '12px sans-serif'
    context.lineWidth = 3
    context.strokeStyle = '#fff'
    const seen = {}
    const x0 = Math.floor(view.x * scale / cell)
    const x1 = Math.floor((view.x + view.w) * scale / cell)
    const y0 = Math.floor(view.y * scale / cell)
    const y1 = Math.floor((view.y + view.h) * scale / cell)
    for (let gx = x0; gx <= x1; gx += 1) {
      for (let gy = y0; gy <= y1; gy += 1) {
        ;(prepared.buckets.get(gx + ',' + gy) || []).forEach(function (id) {
          if (seen[id]) return
          seen[id] = true
          const parcel = parcels[id]
          if (!parcel[0]) return
          const box = boxes[id]
          if (!box || (box[2] - box[0]) / view.w * width < 36) return
          const x = ((box[0] + box[2]) / 2 - view.x) * drawScale
          const y = ((box[1] + box[3]) / 2 - view.y) * drawScale
          context.strokeText(parcel[0], x, y)
          context.fillText(parcel[0], x, y)
        })
      }
    }
  }
  if (!moving && view.w < 200) {
    context.textAlign = 'left'
    context.font = '600 12px sans-serif'
    context.lineWidth = 3
    context.strokeStyle = '#ffffff'
    const taken = []
    let labels = 0
    ;(model.stations || []).forEach(function (station) {
      if (labels >= 28) return
      const x = (station.x - view.x) * drawScale
      const y = (station.y - view.y) * drawScale
      if (x < 10 || y < 14 || x > width - 72 || y > height - 14) return
      for (let index = 0; index < taken.length; index += 2) {
        const dx = taken[index] - x
        const dy = taken[index + 1] - y
        if (dx * dx + dy * dy < 54 * 54) return
      }
      taken.push(x, y)
      context.fillStyle = '#1d2939'
      context.strokeText(station.name, x + 8, y - 6)
      context.fillText(station.name, x + 8, y - 6)
      context.font = '10px sans-serif'
      context.fillStyle = '#667085'
      context.strokeText(station.lines, x + 8, y + 8)
      context.fillText(station.lines, x + 8, y + 8)
      context.font = '600 12px sans-serif'
      labels += 1
    })
    context.textAlign = 'center'
  }
  drawRoadNames(context, drawScale, width, height)
  if (!moving && view.w <= 110) {
    context.font = '600 12px sans-serif'
    context.fillStyle = '#1d2939'
    context.strokeStyle = '#ffffff'
    context.lineWidth = 3
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    let placeLabelsDrawn = 0
    ;(model.places || []).forEach(function (place) {
      if (placeLabelsDrawn >= 36) return
      const x = (place.x - view.x) * drawScale
      const y = (place.y - view.y) * drawScale - 14
      if (x < 8 || y < 8 || x > width - 8 || y > height - 8) return
      context.strokeText(place.name, x, y)
      context.fillText(place.name, x, y)
      placeLabelsDrawn += 1
    })
  }
  var lat = 22.87 - ((view.y + view.h / 2) / 480) * 0.47
  var metersPerSvg = (0.87 * 111320 * Math.cos(lat * Math.PI / 180)) / 760
  var metersPerCss = view.w / width * metersPerSvg
  var steps = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000]
  var meters = 20
  for (var step = 0; step < steps.length; step += 1) {
    if (steps[step] / metersPerCss <= 140) meters = steps[step]
  }
  var barPx = meters / metersPerCss
  var barLabel = meters >= 1000 ? meters / 1000 + ' 公里' : meters + ' 米'
  var barX = 16
  var barY = height - 22
  context.strokeStyle = '#ffffff'
  context.fillStyle = '#1d2939'
  context.lineWidth = 4
  context.font = '12px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'bottom'
  context.strokeText(barLabel, barX + barPx / 2, barY - 6)
  context.fillText(barLabel, barX + barPx / 2, barY - 6)
  context.beginPath()
  context.lineWidth = 2
  context.strokeStyle = '#1d2939'
  context.moveTo(barX, barY)
  context.lineTo(barX + barPx, barY)
  context.moveTo(barX, barY - 4)
  context.lineTo(barX, barY + 4)
  context.moveTo(barX + barPx, barY - 4)
  context.lineTo(barX + barPx, barY + 4)
  context.stroke()
  context.textBaseline = 'middle'
  if (!moving && parcelCache && (!cacheCovers(parcelCache) || (view.w < 160 && !parcelCache.precise))) parcelCache = null
  if (!moving && prepared && !parcelCache) {
    clearTimeout(rebuildTimer)
    rebuildTimer = setTimeout(function () { buildCache(); render() }, 0)
  }
  note.textContent = parcels.length + ' 宗地。双指或按钮缩放，拖动平移。放大后标出地铁站。' + (picked ? ' 当前 ' + picked : '')
}
function zoom(factor) {
  const w = Math.min(home.w, Math.max(6, view.w * factor))
  const h = w * home.h / home.w
  view = { x: view.x + view.w / 2 - w / 2, y: view.y + view.h / 2 - h / 2, w: w, h: h }
  markMoving()
  requestRender()
}
window.setMap = function (state) {
  district = state.district
  render()
}
const zoomSensitivityMin = ${zoomSensitivityMin}
const zoomSensitivityMax = ${zoomSensitivityMax}
let zoomSensitivity = ${zoomSensitivityDefault}
function buttonFactor() {
  const value = Math.min(zoomSensitivityMax, Math.max(zoomSensitivityMin, zoomSensitivity))
  return Math.exp(${zoomButtonRate} * value)
}
const settings = document.querySelector('.settings')
const range = settings.querySelector('input')
document.querySelector('[data-settings]').onclick = function () {
  range.value = String(zoomSensitivity)
  settings.hidden = false
}
function closeSettings() { settings.hidden = true }
settings.onclick = closeSettings
settings.querySelector('.settings-card').onclick = function (event) { event.stopPropagation() }
settings.querySelector('[data-cancel]').onclick = closeSettings
settings.querySelector('[data-ok]').onclick = function () {
  zoomSensitivity = Number(range.value)
  settings.hidden = true
}
document.querySelector('[data-in]').onclick = function () { zoom(1 / buttonFactor()) }
document.querySelector('[data-out]').onclick = function () { zoom(buttonFactor()) }
let drag = null
canvas.onpointerdown = function (event) {
  drag = { x: event.clientX, y: event.clientY, view: view, moved: false }
}
canvas.onpointermove = function (event) {
  if (!drag) return
  const rect = canvas.getBoundingClientRect()
  const dx = (event.clientX - drag.x) / rect.width * drag.view.w
  const dy = (event.clientY - drag.y) / rect.height * drag.view.h
  if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 4) drag.moved = true
  if (!drag.moved) return
  view = { x: drag.view.x - dx, y: drag.view.y - dy, w: drag.view.w, h: drag.view.h }
  markMoving()
  requestRender()
}
canvas.onpointerup = function (event) {
  const moved = drag && drag.moved
  drag = null
  if (moved) return
  const rect = canvas.getBoundingClientRect()
  const svgX = view.x + (event.clientX - rect.left) / rect.width * view.w
  const svgY = view.y + (event.clientY - rect.top) / rect.height * view.h
  if (view.w < 220) {
    const limit = 14 / (rect.width / view.w)
    let best = limit * limit
    let stationHit = null
    ;(model.stations || []).forEach(function (station) {
      const dx = station.x - svgX
      const dy = station.y - svgY
      const dist = dx * dx + dy * dy
      if (dist < best) {
        best = dist
        stationHit = station
      }
    })
    if (stationHit) {
      picked = stationHit.name + ' ' + stationHit.lines
      render()
      return
    }
  }
  let parcel = null
  if (prepared) parcel = hit(svgX * scale, svgY * scale)
  if (view.w <= 180 && parcel) {
    picked = parcel[0] + (parcel[1] === 1 ? ' 备案' : ' 登记发证')
    render()
    return
  }
  picked = ''
  const context = canvas.getContext('2d')
  context.setTransform(1, 0, 0, 1, 0, 0)
  for (let i = 0; i < model.districts.length; i++) {
    const item = model.districts[i]
    if (context.isPointInPath(districtPaths[i].path, svgX, svgY)) {
      window.ReactNativeWebView.postMessage(item.name)
      break
    }
  }
  render()
}
prepare()
requestAnimationFrame(render)
window.addEventListener('resize', render)
`

function buildOverlayHtml() {
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0}#map{background:#e7eef3}.panel{position:fixed;z-index:1000;top:8px;left:8px;display:flex;flex-direction:column;gap:4px;width:132px;padding:8px;border-radius:8px;background:#fff;font:13px/1.4 sans-serif;color:#344054}.panel label{display:flex;align-items:center;gap:6px}#note{position:fixed;z-index:1000;left:8px;right:8px;bottom:8px;margin:0;color:#344054;font:12px sans-serif;background:rgba(255,255,255,.9);padding:4px 8px;border-radius:6px}</style><div id="map"></div><div class="panel"><label><input data-gaode type="checkbox" checked>高德底图</label><label><input data-parcel type="checkbox" checked>地籍宗地</label><label>透明度<input data-alpha type="range" min="30" max="95" value="80"></label></div><p id="note">放大到 1:${cadastralScale} 及更细时才显示地籍宗地。</p><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const parcels = ${JSON.stringify(parcels).replaceAll('<', '\\u003c')};${overlayScript}</script>`
}

const overlayScript = `
const scale = 50
const cell = 1500
const projectWidth = 760
const projectHeight = 480
const minLon = 113.75
const maxLon = 114.62
const minLat = 22.4
const maxLat = 22.87
const buckets = new Map()
const span = []
let parcelsOn = true
let alpha = 0.8
function svgToLatLng(x, y) {
  return [maxLat - (y / projectHeight) * (maxLat - minLat), minLon + (x / projectWidth) * (maxLon - minLon)]
}
function latLngToSvg(lat, lon) {
  return [((lon - minLon) / (maxLon - minLon)) * projectWidth, ((maxLat - lat) / (maxLat - minLat)) * projectHeight]
}
function boundsOf(parcel) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, index = 2
  while (index < parcel.length) {
    const count = parcel[index] || 0
    index += 1
    for (let step = 0; step < count; step += 1) {
      const x = parcel[index], y = parcel[index + 1]
      index += 2
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  return { minX, minY, maxX, maxY }
}
let cursor = 0
function indexMore() {
  const started = performance.now()
  while (cursor < parcels.length && performance.now() - started < 8) {
    const parcel = parcels[cursor]
    const id = cursor
    cursor += 1
    const box = boundsOf(parcel)
    if (!isFinite(box.minX)) continue
    span[id] = [box.minX / scale, box.minY / scale, box.maxX / scale, box.maxY / scale]
    const x0 = Math.floor(box.minX / cell)
    const x1 = Math.min(x0 + 6, Math.floor(box.maxX / cell))
    const y0 = Math.floor(box.minY / cell)
    const y1 = Math.min(y0 + 6, Math.floor(box.maxY / cell))
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        const key = x + ',' + y
        const list = buckets.get(key)
        if (list) list.push(id)
        else buckets.set(key, [id])
      }
    }
  }
  if (cursor < parcels.length) requestAnimationFrame(indexMore)
  else redraw()
}
const cadastralScale = ${cadastralScale}
const overlayMaxZoom = ${overlayMaxZoomFor(120)}
function scaleDenominator(zoom, lat) {
  const meters = (156543.033928041 * Math.cos(lat * Math.PI / 180)) / Math.pow(2, zoom)
  return meters / 0.00028
}
function scaleNote(extra) {
  const denominator = Math.round(scaleDenominator(leafletMap.getZoom(), leafletMap.getCenter().lat))
  const note = document.getElementById('note')
  if (!note) return denominator
  const base = denominator <= cadastralScale
    ? '当前比例尺 1:' + denominator + '。地籍宗地盖在高德底图上。'
    : '当前比例尺 1:' + denominator + '。放大到 1:' + cadastralScale + ' 及更细时才显示地籍宗地。'
  note.textContent = extra ? base + extra : base
  return denominator
}
const leafletMap = L.map('map', { zoomControl: true, attributionControl: true, minZoom: 9, maxZoom: overlayMaxZoom, zoomSnap: 0, zoomDelta: 0.25, wheelPxPerZoomLevel: 200, wheelDebounceTime: 0, zoomAnimation: false })
const tiles = L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', { subdomains: '1234', maxZoom: Math.ceil(overlayMaxZoom), maxNativeZoom: ${gaodeNativeZoom}, attribution: '高德地图' }).addTo(leafletMap)
L.control.scale({ imperial: false, position: 'bottomleft', maxWidth: 120 }).addTo(leafletMap)
const canvas = document.createElement('canvas')
canvas.style.pointerEvents = 'none'
canvas.style.transformOrigin = '0 0'
leafletMap.getPane('overlayPane').appendChild(canvas)
const buffer = document.createElement('canvas')
let token = 0
let drawnZoom = null
let drawnNw = null
function follow() {
  if (drawnZoom == null || !canvas.width) return
  const origin = leafletMap.latLngToLayerPoint(drawnNw)
  L.DomUtil.setTransform(canvas, origin, leafletMap.getZoomScale(leafletMap.getZoom(), drawnZoom))
}
function commit(pixelW, pixelH, size) {
  L.DomUtil.setPosition(canvas, leafletMap.containerPointToLayerPoint([0, 0]))
  canvas.width = pixelW
  canvas.height = pixelH
  canvas.style.width = size.x + 'px'
  canvas.style.height = size.y + 'px'
  const visible = canvas.getContext('2d')
  if (!visible) return
  visible.setTransform(1, 0, 0, 1, 0, 0)
  visible.drawImage(buffer, 0, 0)
  drawnZoom = leafletMap.getZoom()
  drawnNw = leafletMap.getBounds().getNorthWest()
}
function viewSvg() {
  const bounds = leafletMap.getBounds()
  const west = latLngToSvg(bounds.getSouth(), bounds.getWest())
  const east = latLngToSvg(bounds.getNorth(), bounds.getEast())
  const minX = Math.min(west[0], east[0])
  const maxX = Math.max(west[0], east[0])
  const minY = Math.min(west[1], east[1])
  const maxY = Math.max(west[1], east[1])
  return { minX, minY, maxX, maxY, width: Math.max(maxX - minX, 0.001) }
}
function redraw() {
  const size = leafletMap.getSize()
  const ratio = window.devicePixelRatio || 1
  const pixelW = Math.max(1, Math.round(size.x * ratio))
  const pixelH = Math.max(1, Math.round(size.y * ratio))
  buffer.width = pixelW
  buffer.height = pixelH
  const context = buffer.getContext('2d')
  token += 1
  if (!context || cursor < parcels.length) return
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, size.x, size.y)
  const zoom = leafletMap.getZoom()
  if (!parcelsOn || scaleDenominator(zoom, leafletMap.getCenter().lat) > cadastralScale) {
    commit(pixelW, pixelH, size)
    scaleNote()
    return
  }
  const view = viewSvg()
  const drawToken = token
  const ids = []
  if (zoom >= 14) {
    const seen = {}
    const x0 = Math.floor(view.minX * scale / cell)
    const x1 = Math.floor(view.maxX * scale / cell)
    const y0 = Math.floor(view.minY * scale / cell)
    const y1 = Math.floor(view.maxY * scale / cell)
    if (x1 - x0 <= 30 && y1 - y0 <= 30) {
      for (let gx = x0; gx <= x1; gx += 1) {
        for (let gy = y0; gy <= y1; gy += 1) {
          const list = buckets.get(gx + ',' + gy) || []
          for (let index = 0; index < list.length; index += 1) {
            const id = list[index]
            if (seen[id]) continue
            seen[id] = true
            ids.push(id)
          }
        }
      }
    }
  }
  if (!ids.length) {
    for (let id = 0; id < parcels.length; id += 1) {
      const box = span[id]
      if (!box || box[2] < view.minX || box[0] > view.maxX || box[3] < view.minY || box[1] > view.maxY) continue
      if ((Math.max(box[2] - box[0], box[3] - box[1]) / view.width) * size.x < 2) continue
      ids.push(id)
    }
  }
  const detailed = zoom >= 14 && ids.length < 6000
  let drawCursor = 0
  function step() {
    if (drawToken !== token) return
    const green = new Path2D()
    const yellow = new Path2D()
    const started = performance.now()
    let count = 0
    while (drawCursor < ids.length && count < 240 && performance.now() - started < 12) {
      const id = ids[drawCursor]
      drawCursor += 1
      count += 1
      const parcel = parcels[id]
      const box = span[id]
      if (!parcel || !box) continue
      const path = parcel[1] === 1 ? yellow : green
      if (!detailed) {
        const a = leafletMap.latLngToContainerPoint(svgToLatLng(box[0], box[3]))
        const b = leafletMap.latLngToContainerPoint(svgToLatLng(box[2], box[1]))
        path.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y))
        continue
      }
      let index = 2
      while (index < parcel.length) {
        const ring = parcel[index] || 0
        index += 1
        if (ring < 2) { index += ring * 2; continue }
        for (let point = 0; point < ring; point += 1) {
          const at = leafletMap.latLngToContainerPoint(svgToLatLng(parcel[index] / scale, parcel[index + 1] / scale))
          index += 2
          if (point === 0) path.moveTo(at.x, at.y)
          else path.lineTo(at.x, at.y)
        }
        path.closePath()
      }
    }
    context.globalAlpha = alpha
    context.fillStyle = '#e9ffbe'
    context.fill(green, 'evenodd')
    context.fillStyle = '#ffff73'
    context.fill(yellow, 'evenodd')
    if (detailed) {
      context.globalAlpha = 1
      context.lineWidth = 1.25
      context.strokeStyle = '#38aa00'
      context.stroke(green)
      context.strokeStyle = '#e69800'
      context.stroke(yellow)
    }
    if (drawCursor < ids.length) requestAnimationFrame(step)
    else {
      commit(pixelW, pixelH, size)
      scaleNote()
    }
  }
  requestAnimationFrame(step)
}
document.querySelector('[data-gaode]').addEventListener('change', function (event) {
  if (event.target.checked) tiles.addTo(leafletMap)
  else tiles.remove()
})
document.querySelector('[data-parcel]').addEventListener('change', function (event) {
  parcelsOn = event.target.checked
  redraw()
})
document.querySelector('[data-alpha]').addEventListener('input', function (event) {
  alpha = Number(event.target.value) / 100
  redraw()
})
let redrawTimer = 0
function scheduleRedraw() {
  token += 1
  clearTimeout(redrawTimer)
  redrawTimer = setTimeout(function () {
    redrawTimer = 0
    redraw()
  }, 90)
}
leafletMap.on('zoom', function () {
  scaleNote()
  follow()
  scheduleRedraw()
})
leafletMap.on('moveend', function () {
  scaleNote()
  scheduleRedraw()
})
leafletMap.on('click', function (event) {
  if (!parcelsOn || cursor < parcels.length || scaleDenominator(leafletMap.getZoom(), event.latlng.lat) > cadastralScale) {
    scaleNote()
    return
  }
  const at = latLngToSvg(event.latlng.lat, event.latlng.lng)
  const list = buckets.get(Math.floor(at[0] * scale / cell) + ',' + Math.floor(at[1] * scale / cell)) || []
  let found = null
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const parcel = parcels[list[index]]
    if (parcel && inside(at[0] * scale, at[1] * scale, parcel)) found = parcel
  }
  scaleNote(found ? '当前 ' + found[0] + '，' + (found[1] === 1 ? '备案' : '登记发证') + '。' : '')
})
function inside(x, y, parcel) {
  let on = false, index = 2
  while (index < parcel.length) {
    const count = parcel[index] || 0
    index += 1
    const end = index + count * 2
    for (let cursorPoint = index, previous = end - 2; cursorPoint < end; previous = cursorPoint, cursorPoint += 2) {
      const x1 = parcel[previous], y1 = parcel[previous + 1], x2 = parcel[cursorPoint], y2 = parcel[cursorPoint + 1]
      if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) on = !on
    }
    index = end
  }
  return on
}
leafletMap.fitBounds([[22.4, 113.75], [22.87, 114.62]], { padding: [12, 12] })
requestAnimationFrame(indexMore)
`

function buildHtml() {
  const model = {
    districts: districts.map((item) => ({ name: item.name, d: item.d, label: item.label })),
    mapSize,
    roads: roadLines,
    metro: metro.lines,
    stations: metro.stations,
    places: placeLabels,
  }
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:sans-serif}canvas{width:100%;display:block;background:#d7eef8;touch-action:none}p{margin:8px;color:#475467;font-size:13px}.zoom{position:absolute;top:8px;right:8px;display:flex;gap:4px;z-index:2}.zoom button{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:6px;background:#fff;color:#344054}.settings{position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45)}.settings[hidden]{display:none}.settings-card{width:280px;background:#fff;border-radius:8px;padding:16px}.settings-title{font-size:16px;font-weight:600}.zoom-setting{display:flex;flex-direction:column;gap:10px;margin-top:12px;color:#333;font-size:14px}.zoom-setting input{width:100%;accent-color:#1677ff}.settings-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.settings-actions button{min-width:72px;height:32px;border:1px solid #d9d9d9;border-radius:6px;background:#fff}.settings-actions button[data-ok]{border-color:#1677ff;background:#1677ff;color:#fff}</style><div style="position:relative"><canvas></canvas><div class="zoom"><button data-settings type="button" aria-label="设置"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.8 7.8 0 0 0 .1-1 7.8 7.8 0 0 0-.1-1l2-1.6a.5.5 0 0 0 .1-.6l-1.9-3.3a.5.5 0 0 0-.6-.2l-2.4 1a7.4 7.4 0 0 0-1.7-1l-.4-2.5a.5.5 0 0 0-.5-.4h-3.8a.5.5 0 0 0-.5.4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1a.5.5 0 0 0-.6.2L2.4 8.8a.5.5 0 0 0 .1.6L4.5 11a7.8 7.8 0 0 0-.1 1 7.8 7.8 0 0 0 .1 1l-2 1.6a.5.5 0 0 0-.1.6l1.9 3.3a.5.5 0 0 0 .6.2l2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5a.5.5 0 0 0 .5.4h3.8a.5.5 0 0 0 .5-.4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1a.5.5 0 0 0 .6-.2l1.9-3.3a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg></button><button data-in type="button">+</button><button data-out type="button">−</button></div><div class="settings" hidden><div class="settings-card"><div class="settings-title">设置</div><label class="zoom-setting">缩放灵敏度<input type="range" min="${zoomSensitivityMin}" max="${zoomSensitivityMax}" value="${zoomSensitivityDefault}"></label><div class="settings-actions"><button data-cancel type="button">取消</button><button data-ok type="button">确定</button></div></div></div></div><p>正在画宗地。</p><script>const parcels = ${JSON.stringify(parcels).replaceAll('<', '\\u003c')};const model = ${JSON.stringify(model)};${mapScript}</script>`
}

export default function SzMapScreen() {
  const [district, setDistrict] = useState<string | null>(null)
  const [official, setOfficial] = useState(false)
  const [layered, setLayered] = useState(true)
  const [notice, setNotice] = useState(true)
  const webRef = useRef<WebView<Record<string, unknown>>>(null)
  const html = useMemo(() => (layered ? buildOverlayHtml() : buildHtml()), [layered])

  useEffect(() => {
    webRef.current?.injectJavaScript(
      `window.setMap && window.setMap(${JSON.stringify({ district })}); true;`,
    )
  }, [district])

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.actions}>
        <Pressable
          style={styles.officialBtn}
          onPress={() => {
            if (layered && !official) setLayered(false)
            else {
              setOfficial(false)
              setLayered(true)
            }
          }}
        >
          <Text style={styles.officialBtnText}>
            {layered && !official ? '线划地图' : '高德对照'}
          </Text>
        </Pressable>
        <Pressable style={styles.officialBtn} onPress={() => setOfficial((current) => !current)}>
          <Text style={styles.officialBtnText}>{official ? '返回本地地图' : '官方地图'}</Text>
        </Pressable>
      </View>
      <Text style={styles.lead}>
        {official
          ? '这一页直接打开深圳市地籍图查询。底图上有房子轮廓，绿色是登记发证，黄色是备案。'
          : layered
            ? '下面一层是高德地图，上面一层是半透明的地籍宗地，放大后可以对着房子和道路看宗地边界。'
            : '底图是深圳市行政区，上面是地籍图的宗地。绿色是登记发证，黄色是备案。放大后标出道路和地铁站。'}
      </Text>
      {!official ? (
        <View style={styles.legendList}>
          {cadastralLegend.map((item) => (
            <Text key={item.name} style={styles.legendItem}>
              <Text style={styles.legendName}>{item.name}</Text>
              {item.note ? <Text style={styles.legendNote}> {item.note}</Text> : null}
            </Text>
          ))}
        </View>
      ) : null}
      {!official ? (
        <View style={styles.legendRow}>
          {metroLines.map((item) => (
            <Text key={item.name} style={[styles.legend, { color: item.color }]}>
              {item.name}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={[styles.map, official || layered ? styles.officialMap : null]}>
        {official ? (
          <WebView style={styles.web} originWhitelist={['*']} source={{ uri: sources.cadastral }} />
        ) : (
          <WebView<Record<string, unknown>>
            key={layered ? 'gaode' : 'line'}
            ref={webRef}
            style={styles.web}
            originWhitelist={['*']}
            source={{ html }}
            onMessage={(event) => {
              const name = event.nativeEvent.data
              setDistrict((current) => (current === name ? null : name))
            }}
          />
        )}
      </View>
      {notice ? (
        <Modal
          title={queryNotice.title}
          contentText={noticeText}
          cancelFn={() => setNotice(false)}
          successFn={() => setNotice(false)}
          confirmText="知道了"
        />
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 8, backgroundColor: '#f5f6f8' },
  lead: { color: '#666' },
  actions: { flexDirection: 'row', gap: 8 },
  officialBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 6,
    backgroundColor: '#fff',
  },
  officialBtnText: { color: '#175cd3' },
  map: { height: 460, borderRadius: 12, overflow: 'hidden', backgroundColor: '#fff' },
  officialMap: { height: 720 },
  web: { flex: 1, backgroundColor: 'transparent' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legendList: { gap: 6 },
  legendItem: { color: '#344054', fontSize: 13, lineHeight: 20 },
  legendName: { color: '#1d2939', fontWeight: '600' },
  legendNote: { color: '#667085' },
  legend: { color: '#344054' },
})
