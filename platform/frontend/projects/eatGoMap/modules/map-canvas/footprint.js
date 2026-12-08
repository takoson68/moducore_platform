// 足跡繪製：在 Google 地圖上畫出編號標記與依序連線，並處理自動縮放與聚焦。
// 只依賴呼叫端傳入的地圖類別，不讀取任何業務模組的資料。
import { selectCorePoints } from './viewport.js'

function markerContent(point, focused) {
  const node = document.createElement('div')
  const size = focused ? 36 : 26
  node.textContent = String(point.number)
  node.style.cssText = [
    `width:${size}px`, `height:${size}px`, 'display:grid', 'place-items:center', 'border-radius:50%',
    `background:${focused ? '#394d57' : '#f0705a'}`, 'color:white', `font:800 ${focused ? 15 : 12}px/1 system-ui,sans-serif`,
    'border:2.5px solid white', 'box-shadow:0 2px 6px rgba(0,0,0,.3)'
  ].join(';')
  if (!point.badge) return node
  // 起點／終點等標示：以小標疊在編號上方，文字由使用端提供。
  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'display:grid;justify-items:center;gap:2px'
  const badge = document.createElement('span')
  badge.textContent = point.badge
  badge.style.cssText = [
    'padding:1px 6px', 'border-radius:6px', 'border:1.5px solid white', 'color:white',
    `background:${point.badgeColor || '#34403d'}`, 'font:800 11px/1.3 system-ui,sans-serif', 'box-shadow:0 1px 4px rgba(0,0,0,.25)'
  ].join(';')
  wrapper.append(badge, node)
  return wrapper
}

// 點選標記時的資訊框內容：以 textContent 建立，不插入 HTML，避免資料中的字元被當成標記解析。
function infoContent(point) {
  const node = document.createElement('div')
  node.style.cssText = 'display:grid;gap:3px;min-width:120px;font:13px/1.4 system-ui,sans-serif;color:#1d2c29'
  const title = document.createElement('strong')
  title.textContent = `${point.number}　${point.title || ''}`.trim()
  title.style.cssText = 'font-size:14px;color:#394d57'
  node.append(title)
  if (point.subtitle) {
    const subtitle = document.createElement('span')
    subtitle.textContent = point.subtitle
    subtitle.style.color = '#5e6b68'
    node.append(subtitle)
  }
  return node
}

// points：[{ id, number, latitude, longitude, title?, subtitle?, badge?, badgeColor? }]，依連線順序排列；
// badge 為標記上方的短標示（如起點、終點），由使用端決定文字與顏色。
// 有 title 時，點選標記會顯示資訊框。
// onSelect(id)：點選標記時以該點 id 通知使用端，點地圖空白處時傳 null，供使用端同步自己的清單。
export function createFootprint(libs, element, { center = { lat: 25.0478, lng: 121.517 }, gestureHandling = 'cooperative', onSelect = null } = {}) {
  const map = new libs.Map(element, {
    center,
    zoom: 13,
    mapId: libs.mapId,
    clickableIcons: false,
    disableDefaultUI: true,
    zoomControl: true,
    gestureHandling
  })
  let polyline = null
  let markers = []
  const infoWindow = libs.InfoWindow ? new libs.InfoWindow({ headerDisabled: true }) : null
  const mapClickListener = map.addListener('click', () => {
    infoWindow?.close()
    onSelect?.(null)
  })

  function clear() {
    infoWindow?.close()
    markers.forEach(marker => { marker.map = null })
    markers = []
    if (polyline) polyline.setMap(null)
    polyline = null
  }

  // fit：'core' 先框住打卡集中區（預設），'all' 框住全部點。回傳 { outsideCount } 供使用端提示。
  function update({ points = [], focusId = null, refit = true, fit = 'core' } = {}) {
    clear()
    const path = points.map(point => ({ lat: point.latitude, lng: point.longitude }))
    if (path.length > 1) {
      polyline = new libs.Polyline({ map, path, strokeColor: '#f0705a', strokeOpacity: 0.9, strokeWeight: 4 })
    }
    markers = points.map(point => {
      const focused = point.id === focusId
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: { lat: point.latitude, lng: point.longitude },
        content: markerContent(point, focused),
        zIndex: focused ? 1000 : point.number,
        title: point.title ? `${point.number} ${point.title}` : String(point.number),
        gmpClickable: Boolean((point.title && infoWindow) || onSelect)
      })
      if ((point.title && infoWindow) || onSelect) {
        marker.addEventListener('gmp-click', () => {
          if (point.title && infoWindow) {
            infoWindow.setContent(infoContent(point))
            infoWindow.open({ anchor: marker, map })
          }
          onSelect?.(point.id)
        })
      }
      return marker
    })
    const focusPoint = points.find(point => point.id === focusId)
    if (focusPoint) {
      map.panTo({ lat: focusPoint.latitude, lng: focusPoint.longitude })
      map.setZoom(16)
    } else if (refit && path.length === 1) {
      map.setCenter(path[0])
      map.setZoom(15)
    } else if (refit && path.length > 1) {
      const { core, outside } = fit === 'all' ? { core: points, outside: [] } : selectCorePoints(points)
      const bounds = new libs.LatLngBounds()
      core.forEach(point => bounds.extend({ lat: point.latitude, lng: point.longitude }))
      map.fitBounds(bounds, 28)
      return { outsideCount: outside.length }
    }
    return { outsideCount: 0 }
  }

  return {
    update,
    destroy() {
      clear()
      mapClickListener?.remove()
    }
  }
}
