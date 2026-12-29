// 地圖圖層控制：讓其他模組畫標記、移動視野與選點，不必接觸 Google 地圖物件。
const LONG_PRESS_MS = 550
const MOVE_TOLERANCE = 10

// 底部面板遮住 pixels 高度時，算出能讓目標落在剩餘範圍中央的地圖中心。
export function centerAbove({ lat, lng }, zoom, pixels) {
  const sin = Math.sin(lat * Math.PI / 180)
  const world = 256 * 2 ** zoom
  const y = world * (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) + pixels / 2
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / world))) * 180 / Math.PI
  return { lat: latitude, lng }
}

export function createMapLayers() {
  const layers = new Map()
  let host = null
  let pending = null

  function draw(layer) {
    if (!host) return
    const signature = JSON.stringify(layer.points.map(({ id, position, title, key }) => [id, position, title, key]))
    if (signature === layer.signature) return
    layer.markers.forEach(marker => { marker.map = null })
    layer.signature = signature
    layer.markers = layer.points.map(point => {
      const marker = new host.Marker({
        map: host.map, position: point.position, title: point.title, content: point.content(), gmpClickable: Boolean(layer.onSelect), zIndex: 1100
      })
      if (layer.onSelect) marker.addEventListener('gmp-click', () => layer.onSelect(point.id))
      return marker
    })
  }

  function move({ position, bottom }) {
    const zoom = Math.max(16, host.map.getZoom() || 15)
    host.map.setZoom(zoom)
    host.map.panTo(centerAbove(position, zoom, bottom))
  }

  // 長按以指標事件判斷，手機與滑鼠共用。拖曳、縮放或多指操作都會取消。
  function watchLongPress({ element, maps, map, onLongPress }) {
    const overlay = new maps.OverlayView()
    overlay.onAdd = overlay.draw = overlay.onRemove = () => {}
    overlay.setMap(map)
    let timer = 0
    let start = null
    const stop = () => { window.clearTimeout(timer); start = null }
    const down = event => {
      const extra = !event.isPrimary
      stop()
      if (extra || event.button) return
      start = { x: event.clientX, y: event.clientY }
      timer = window.setTimeout(() => {
        const box = element.getBoundingClientRect()
        const point = overlay.getProjection()?.fromContainerPixelToLatLng(new maps.Point(start.x - box.left, start.y - box.top))
        stop()
        if (point) onLongPress(point.toJSON())
      }, LONG_PRESS_MS)
    }
    const moveAway = event => {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE) stop()
    }
    const events = [['pointerdown', down], ['pointermove', moveAway], ['pointerup', stop], ['pointercancel', stop], ['wheel', stop]]
    for (const [name, handler] of events) element.addEventListener(name, handler, { capture: true, passive: true })
    return () => {
      stop()
      overlay.setMap(null)
      for (const [name, handler] of events) element.removeEventListener(name, handler, { capture: true })
    }
  }

  return {
    attach(next) {
      host = next
      host.release = watchLongPress(next)
      layers.forEach(draw)
      if (pending) move(pending)
      pending = null
    },
    detach() {
      host?.release()
      host = null
      pending = null
      layers.forEach(layer => {
        layer.markers.forEach(marker => { marker.map = null })
        layer.markers = []
        layer.signature = ''
      })
    },
    set(name, points, onSelect) {
      const layer = layers.get(name) || { markers: [], signature: '' }
      Object.assign(layer, { points, onSelect })
      layers.set(name, layer)
      draw(layer)
    },
    // 地圖尚未載入時先記住，載入後再移動。
    focus(position, bottom = 0) {
      if (host) move({ position, bottom })
      else pending = { position, bottom }
    }
  }
}
