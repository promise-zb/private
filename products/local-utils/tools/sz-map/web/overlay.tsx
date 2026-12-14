import { useEffect, useRef, useState } from 'react'
import {
  DomUtil,
  control,
  latLngBounds,
  map,
  tileLayer,
  type LeafletMouseEvent,
  type Map as LeafletMap,
  type TileLayer,
} from 'leaflet'
import parcels from '../src/parcels.js'
import {
  cadastralScale,
  coord,
  gaodeNativeZoom,
  latLngToSvg,
  mapScaleDenominator,
  overlayMaxZoomFor,
  parcelFill,
  parcelScale,
  parcelStroke,
  pointInParcel,
  svgToLatLng,
  type PackedParcel,
} from '../src/index'
import 'leaflet/dist/leaflet.css'

const cell = 1500
const buckets = new Map<string, number[]>()
const parcelSpan = new Float32Array(parcels.length * 4)
let prepared = false
let preparing = false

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

function rememberParcel(parcel: PackedParcel, id: number) {
  const box = boundsOf(parcel)
  if (!Number.isFinite(box.minX)) return
  const base = id * 4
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

function parcelAt(x: number, y: number) {
  const list = buckets.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`) ?? []
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const parcel = parcels[list[index] ?? -1]
    if (parcel && pointInParcel(x, y, parcel)) return parcel
  }
  return null
}

function viewSvg(leafletMap: LeafletMap) {
  const bounds = leafletMap.getBounds()
  const [westX, southY] = latLngToSvg(bounds.getSouth(), bounds.getWest())
  const [eastX, northY] = latLngToSvg(bounds.getNorth(), bounds.getEast())
  const minX = Math.min(westX, eastX)
  const maxX = Math.max(westX, eastX)
  const minY = Math.min(southY, northY)
  const maxY = Math.max(southY, northY)
  return { minX, minY, maxX, maxY, width: Math.max(maxX - minX, 0.001) }
}

function spanPx(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  viewWidth: number,
  cssWidth: number,
) {
  return (Math.max(maxX - minX, maxY - minY) / viewWidth) * cssWidth
}

function traceParcel(path: Path2D, leafletMap: LeafletMap, parcel: PackedParcel) {
  let index = 2
  while (index < parcel.length) {
    const count = coord(parcel, index)
    index += 1
    if (count < 2) {
      index += count * 2
      continue
    }
    for (let step = 0; step < count; step += 1) {
      const [lat, lon] = svgToLatLng(
        coord(parcel, index) / parcelScale,
        coord(parcel, index + 1) / parcelScale,
      )
      index += 2
      const point = leafletMap.latLngToContainerPoint([lat, lon])
      if (step === 0) path.moveTo(point.x, point.y)
      else path.lineTo(point.x, point.y)
    }
    path.closePath()
  }
}

export default function OverlayMap() {
  const rootRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const tilesRef = useRef<TileLayer | null>(null)
  const redrawRef = useRef<() => void>(() => {})
  const parcelsOnRef = useRef(true)
  const alphaRef = useRef(0.8)
  const [gaodeOn, setGaodeOn] = useState(true)
  const [parcelsOn, setParcelsOn] = useState(true)
  const [alpha, setAlpha] = useState(80)
  const [picked, setPicked] = useState('')
  const [scaleNote, setScaleNote] = useState(`放大到 1:${cadastralScale} 及更细时才显示地籍宗地。`)
  parcelsOnRef.current = parcelsOn
  alphaRef.current = alpha / 100

  useEffect(() => {
    if (mapRef.current) redrawRef.current()
  }, [parcelsOn, alpha])

  useEffect(() => {
    const leafletMap = mapRef.current
    const tiles = tilesRef.current
    if (!leafletMap || !tiles) return
    if (gaodeOn && !leafletMap.hasLayer(tiles)) tiles.addTo(leafletMap)
    if (!gaodeOn && leafletMap.hasLayer(tiles)) tiles.remove()
  }, [gaodeOn])

  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const maxZoom = overlayMaxZoomFor(140)
    const leafletMap = map(node, {
      zoomControl: false,
      attributionControl: true,
      minZoom: 9,
      maxZoom,
      zoomSnap: 0,
      zoomDelta: 0.25,
      wheelPxPerZoomLevel: 200,
      wheelDebounceTime: 0,
      zoomAnimation: false,
    })
    mapRef.current = leafletMap
    control.zoom({ position: 'topright' }).addTo(leafletMap)
    control.scale({ imperial: false, position: 'bottomleft', maxWidth: 140 }).addTo(leafletMap)
    const tiles = tileLayer(
      'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
      {
        subdomains: '1234',
        maxZoom: Math.ceil(maxZoom),
        maxNativeZoom: gaodeNativeZoom,
        attribution: '高德地图',
      },
    )
    tilesRef.current = tiles
    tiles.addTo(leafletMap)
    const canvas = document.createElement('canvas')
    canvas.className = 'parcel-overlay'
    canvas.style.transformOrigin = '0 0'
    leafletMap.getPane('overlayPane')?.appendChild(canvas)
    const buffer = document.createElement('canvas')
    let token = 0
    let drawnZoom = 0
    let drawnNw: [number, number] | null = null

    const redraw = () => {
      if (!leafletMap.getPane('mapPane')) return
      const size = leafletMap.getSize()
      const ratio = window.devicePixelRatio || 1
      const pixelW = Math.max(1, Math.round(size.x * ratio))
      const pixelH = Math.max(1, Math.round(size.y * ratio))
      buffer.width = pixelW
      buffer.height = pixelH
      const context = buffer.getContext('2d')
      if (!context) return
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, size.x, size.y)
      token += 1
      const drawToken = token
      const commit = () => {
        if (drawToken !== token || !leafletMap.getPane('mapPane')) return
        DomUtil.setPosition(canvas, leafletMap.containerPointToLayerPoint([0, 0]))
        canvas.width = pixelW
        canvas.height = pixelH
        canvas.style.width = `${size.x}px`
        canvas.style.height = `${size.y}px`
        const visible = canvas.getContext('2d')
        if (!visible) return
        visible.setTransform(1, 0, 0, 1, 0, 0)
        visible.drawImage(buffer, 0, 0)
        drawnZoom = leafletMap.getZoom()
        const corner = leafletMap.getBounds().getNorthWest()
        drawnNw = [corner.lat, corner.lng]
      }
      const zoom = leafletMap.getZoom()
      const showParcels = mapScaleDenominator(zoom, leafletMap.getCenter().lat) <= cadastralScale
      if (!prepared || !parcelsOnRef.current || !showParcels) {
        commit()
        return
      }
      const view = viewSvg(leafletMap)
      const cssWidth = size.x
      const alphaNow = alphaRef.current

      const paintPaths = (ids: number[], detailed: boolean) => {
        let cursor = 0
        const step = () => {
          if (drawToken !== token) return
          const green = new Path2D()
          const yellow = new Path2D()
          const started = performance.now()
          let count = 0
          while (cursor < ids.length && count < 240 && performance.now() - started < 12) {
            const id = ids[cursor] ?? -1
            cursor += 1
            count += 1
            const parcel = parcels[id]
            if (!parcel) continue
            const minX = parcelSpan[id * 4] ?? 0
            const minY = parcelSpan[id * 4 + 1] ?? 0
            const maxX = parcelSpan[id * 4 + 2] ?? 0
            const maxY = parcelSpan[id * 4 + 3] ?? 0
            if (maxX < view.minX || minX > view.maxX || maxY < view.minY || minY > view.maxY)
              continue
            if (spanPx(minX, minY, maxX, maxY, view.width, cssWidth) < 1.2) continue
            if (detailed) traceParcel(parcel[1] === 1 ? yellow : green, leafletMap, parcel)
            else {
              const [lat, lon] = svgToLatLng(minX, maxY)
              const [lat2, lon2] = svgToLatLng(maxX, minY)
              const a = leafletMap.latLngToContainerPoint([lat, lon])
              const b = leafletMap.latLngToContainerPoint([lat2, lon2])
              const path = parcel[1] === 1 ? yellow : green
              path.rect(
                Math.min(a.x, b.x),
                Math.min(a.y, b.y),
                Math.abs(a.x - b.x),
                Math.abs(a.y - b.y),
              )
            }
          }
          context.globalAlpha = alphaNow
          context.fillStyle = parcelFill[0]
          context.fill(green, 'evenodd')
          context.fillStyle = parcelFill[1]
          context.fill(yellow, 'evenodd')
          if (detailed) {
            context.globalAlpha = 1
            context.lineWidth = 1.25
            context.strokeStyle = parcelStroke[0]
            context.stroke(green)
            context.strokeStyle = parcelStroke[1]
            context.stroke(yellow)
          }
          if (cursor < ids.length) {
            requestAnimationFrame(step)
            return
          }
          if (detailed && zoom >= 16) {
            context.globalAlpha = 1
            context.font = '600 12px sans-serif'
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.lineWidth = 3
            context.strokeStyle = '#ffffff'
            context.fillStyle = '#1d2939'
            let labels = 0
            for (const id of ids) {
              if (labels >= 36) break
              const parcel = parcels[id]
              if (!parcel?.[0]) continue
              const minX = parcelSpan[id * 4] ?? 0
              const minY = parcelSpan[id * 4 + 1] ?? 0
              const maxX = parcelSpan[id * 4 + 2] ?? 0
              const maxY = parcelSpan[id * 4 + 3] ?? 0
              if (spanPx(minX, minY, maxX, maxY, view.width, cssWidth) < 36) continue
              const [lat, lon] = svgToLatLng((minX + maxX) / 2, (minY + maxY) / 2)
              const point = leafletMap.latLngToContainerPoint([lat, lon])
              context.strokeText(parcel[0], point.x, point.y)
              context.fillText(parcel[0], point.x, point.y)
              labels += 1
            }
          }
          commit()
        }
        requestAnimationFrame(step)
      }

      if (zoom >= 14) {
        const ids: number[] = []
        const seen = new Set<number>()
        const x0 = Math.floor((view.minX * parcelScale) / cell)
        const x1 = Math.floor((view.maxX * parcelScale) / cell)
        const y0 = Math.floor((view.minY * parcelScale) / cell)
        const y1 = Math.floor((view.maxY * parcelScale) / cell)
        if (x1 - x0 <= 30 && y1 - y0 <= 30) {
          for (let gx = x0; gx <= x1; gx += 1) {
            for (let gy = y0; gy <= y1; gy += 1) {
              for (const id of buckets.get(`${gx},${gy}`) ?? []) {
                if (seen.has(id)) continue
                seen.add(id)
                ids.push(id)
              }
            }
          }
          paintPaths(ids, ids.length < 6000)
          return
        }
      }

      const ids: number[] = []
      for (let id = 0; id < parcels.length; id += 1) {
        const minX = parcelSpan[id * 4] ?? 0
        const minY = parcelSpan[id * 4 + 1] ?? 0
        const maxX = parcelSpan[id * 4 + 2] ?? 0
        const maxY = parcelSpan[id * 4 + 3] ?? 0
        if (maxX < view.minX || minX > view.maxX || maxY < view.minY || minY > view.maxY) continue
        if (spanPx(minX, minY, maxX, maxY, view.width, cssWidth) < 2) continue
        ids.push(id)
      }
      paintPaths(ids, false)
    }
    redrawRef.current = redraw

    const finishPrepare = () => {
      if (prepared || preparing) {
        redraw()
        return
      }
      preparing = true
      let cursor = 0
      const step = () => {
        const started = performance.now()
        while (cursor < parcels.length && performance.now() - started < 8) {
          const parcel = parcels[cursor]
          const id = cursor
          cursor += 1
          if (parcel) rememberParcel(parcel, id)
        }
        if (cursor < parcels.length) {
          requestAnimationFrame(step)
          return
        }
        prepared = true
        preparing = false
        redrawRef.current()
      }
      requestAnimationFrame(step)
    }

    let redrawTimer = 0
    const follow = () => {
      if (!drawnNw || !canvas.width || !leafletMap.getPane('mapPane')) return
      const origin = leafletMap.latLngToLayerPoint(drawnNw)
      DomUtil.setTransform(canvas, origin, leafletMap.getZoomScale(leafletMap.getZoom(), drawnZoom))
    }
    const scheduleRedraw = () => {
      token += 1
      window.clearTimeout(redrawTimer)
      redrawTimer = window.setTimeout(() => {
        redrawTimer = 0
        redraw()
      }, 90)
    }
    const publishScale = () => {
      const denominator = Math.round(
        mapScaleDenominator(leafletMap.getZoom(), leafletMap.getCenter().lat),
      )
      setScaleNote(
        denominator <= cadastralScale
          ? `当前比例尺 1:${denominator}。地籍宗地盖在高德底图上，点一块可以看宗地号。`
          : `当前比例尺 1:${denominator}。放大到 1:${cadastralScale} 及更细时才显示地籍宗地。`,
      )
    }
    leafletMap.on('zoom', () => {
      publishScale()
      follow()
      scheduleRedraw()
    })
    leafletMap.on('moveend', () => {
      publishScale()
      scheduleRedraw()
    })
    leafletMap.on('resize', scheduleRedraw)
    leafletMap.on('click', (event: LeafletMouseEvent) => {
      const showParcels =
        mapScaleDenominator(leafletMap.getZoom(), event.latlng.lat) <= cadastralScale
      if (!prepared || !parcelsOnRef.current || !showParcels) {
        setPicked('')
        return
      }
      const [x, y] = latLngToSvg(event.latlng.lat, event.latlng.lng)
      const parcel = parcelAt(x * parcelScale, y * parcelScale)
      setPicked(parcel ? `${parcel[0]}，${parcel[1] === 1 ? '备案' : '登记发证'}` : '')
    })
    leafletMap.fitBounds(latLngBounds([22.4, 113.75], [22.87, 114.62]), { padding: [12, 12] })
    finishPrepare()
    return () => {
      token += 1
      window.clearTimeout(redrawTimer)
      redrawRef.current = () => {}
      leafletMap.remove()
      mapRef.current = null
      tilesRef.current = null
    }
  }, [])

  return (
    <>
      <div className="overlay-map">
        <div ref={rootRef} className="gaode-map" />
        <div className="layer-panel">
          <label>
            <input
              type="checkbox"
              checked={gaodeOn}
              onChange={(event) => setGaodeOn(event.target.checked)}
            />
            高德底图
          </label>
          <label>
            <input
              type="checkbox"
              checked={parcelsOn}
              onChange={(event) => setParcelsOn(event.target.checked)}
            />
            地籍宗地
          </label>
          <label>
            宗地透明度
            <input
              type="range"
              min={30}
              max={95}
              value={alpha}
              onChange={(event) => setAlpha(Number(event.target.value))}
            />
          </label>
        </div>
      </div>
      <p className="note">
        {scaleNote}
        {picked ? ` 当前 ${picked}。` : ''}
      </p>
    </>
  )
}
