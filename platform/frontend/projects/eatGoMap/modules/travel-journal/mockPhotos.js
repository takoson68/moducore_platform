// 展示用照片：以 SVG 插畫產生，不連外、不使用他人照片；僅供日誌畫面呈現照片版位。
// 真實照片需待照片儲存服務與後端契約確認後替換。

const palettes = {
  day: ['#9fd3f2', '#e6f4fb', '#cfe3c2'],
  warm: ['#f6b98a', '#fde4c8', '#d9c3a5'],
  dusk: ['#f08a6b', '#f9c98f', '#7b8fa6'],
  night: ['#1f2a44', '#3b4a6b', '#2b2f3a'],
  indoor: ['#e9d8c4', '#f6ece0', '#c9a988']
}

const scenes = {
  station: (c) => `
    <rect x="40" y="96" width="240" height="96" fill="#c98f6b"/>
    <rect x="40" y="88" width="240" height="14" fill="#8a5a43"/>
    <rect x="130" y="54" width="60" height="44" fill="#b77a59"/>
    <circle cx="160" cy="74" r="12" fill="#fff8ec" stroke="#6b4433" stroke-width="3"/>
    <path d="M160 74V66M160 74l6 4" stroke="#6b4433" stroke-width="2.5" stroke-linecap="round"/>
    ${[60, 100, 200, 240].map(x => `<rect x="${x}" y="116" width="22" height="34" rx="11" fill="#5b3b2e"/>`).join('')}
    <rect x="140" y="138" width="40" height="54" fill="#5b3b2e"/>
    <rect x="0" y="192" width="320" height="48" fill="${c[2]}"/>`,
  street: (c) => `
    ${[0, 64, 128, 192, 256].map((x, i) => `
      <rect x="${x}" y="${70 + (i % 2) * 14}" width="64" height="${130 - (i % 2) * 14}" fill="${['#b5654a', '#c9875f', '#a8573f', '#cf9a6c', '#b06a50'][i]}"/>
      <rect x="${x + 10}" y="${92 + (i % 2) * 14}" width="18" height="24" fill="#f2dcc0"/>
      <rect x="${x + 36}" y="${92 + (i % 2) * 14}" width="18" height="24" fill="#f2dcc0"/>
      <path d="M${x} 160h64" stroke="#7a3d2c" stroke-width="4"/>
      <ellipse cx="${x + 32}" cy="150" rx="7" ry="9" fill="#e0402f"/>`).join('')}
    <rect x="0" y="200" width="320" height="40" fill="#bdb3a4"/>`,
  cafe: () => `
    <rect x="0" y="0" width="320" height="240" fill="#e9d8c4"/>
    <rect x="200" y="20" width="96" height="120" rx="6" fill="#bfe1ee" stroke="#8a6a4f" stroke-width="6"/>
    <path d="M248 20v120M200 80h96" stroke="#8a6a4f" stroke-width="4"/>
    <rect x="0" y="160" width="320" height="80" fill="#9b6b46"/>
    <ellipse cx="120" cy="168" rx="58" ry="12" fill="#f7f1e8"/>
    <path d="M86 120h68l-8 46h-52z" fill="#fffaf2" stroke="#d7c3a8" stroke-width="3"/>
    <path d="M154 130c18 0 18 24 0 24" fill="none" stroke="#d7c3a8" stroke-width="5"/>
    <ellipse cx="120" cy="122" rx="32" ry="6" fill="#6b4226"/>
    <path d="M104 100c-6-10 6-14 0-24M126 98c-6-10 6-14 0-24" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`,
  temple: () => `
    <rect x="70" y="112" width="180" height="80" fill="#c23b2c"/>
    <path d="M40 116 Q160 70 280 116 Q250 100 160 92 Q70 100 40 116Z" fill="#3d4a3f"/>
    <path d="M90 92 Q160 56 230 92 Q205 82 160 76 Q115 82 90 92Z" fill="#3d4a3f"/>
    <path d="M150 60l10-14 10 14z" fill="#d9a441"/>
    ${[96, 144, 192].map(x => `<rect x="${x}" y="132" width="32" height="60" fill="#7e241b"/><rect x="${x + 4}" y="136" width="24" height="10" fill="#e8b84a"/>`).join('')}
    <rect x="0" y="192" width="320" height="48" fill="#cbbfa8"/>`,
  park: (c) => `
    <rect x="0" y="150" width="320" height="90" fill="#8fc77a"/>
    <path d="M110 240 C140 200, 180 190, 200 150" stroke="#e8dcc0" stroke-width="26" fill="none"/>
    ${[[50, 130, 46], [100, 110, 38], [250, 118, 50], [290, 140, 34], [190, 128, 30]].map(([x, y, r]) =>
      `<rect x="${x - 4}" y="${y}" width="8" height="${168 - y}" fill="#7a5a3c"/><circle cx="${x}" cy="${y}" r="${r}" fill="#4f9a4a"/><circle cx="${x - r / 3}" cy="${y - r / 3}" r="${r / 2}" fill="#63b05a"/>`).join('')}`,
  night: () => `
    <circle cx="260" cy="44" r="14" fill="#f8e7a6"/>
    ${[0, 80, 160, 240].map((x, i) => `
      <rect x="${x + 6}" y="120" width="68" height="80" fill="${['#c8452f', '#e0a335', '#2f7f74', '#c8452f'][i]}"/>
      <path d="M${x} 120h80l-8-18h-64z" fill="#f3e2b3"/>
      <rect x="${x + 14}" y="136" width="52" height="28" fill="#ffe08a" opacity=".9"/>`).join('')}
    ${Array.from({ length: 10 }, (_, i) => `<circle cx="${16 + i * 32}" cy="96" r="7" fill="#ff8b5c"/>`).join('')}
    <path d="M0 92 Q160 110 320 92" stroke="#3a3a3a" stroke-width="2" fill="none"/>
    <rect x="0" y="200" width="320" height="40" fill="#24262e"/>`,
  food: () => `
    <rect x="0" y="0" width="320" height="240" fill="#e2c7a3"/>
    <rect x="0" y="150" width="320" height="90" fill="#8a5b3b"/>
    <ellipse cx="160" cy="150" rx="110" ry="30" fill="#f4efe6"/>
    <path d="M70 140 Q160 220 250 140Z" fill="#f4efe6" stroke="#d8cbb7" stroke-width="3"/>
    <ellipse cx="160" cy="140" rx="90" ry="20" fill="#d98b3a"/>
    <path d="M96 138c20-10 40 8 60-2s40 8 60-2" stroke="#f6d98a" stroke-width="6" fill="none"/>
    <circle cx="130" cy="134" r="9" fill="#fff6e0"/><circle cx="130" cy="134" r="4" fill="#f0b23a"/>
    <path d="M182 128h30" stroke="#5aa04a" stroke-width="6" stroke-linecap="round"/>
    <path d="M230 60l-60 70M246 66l-62 68" stroke="#5a3a22" stroke-width="5" stroke-linecap="round"/>`,
  castle: (c) => `
    <rect x="0" y="176" width="320" height="64" fill="#8b8f86"/>
    <path d="M70 176l20-40h140l20 40z" fill="#9aa09a"/>
    ${[[100, 136, 120], [116, 104, 88], [130, 76, 60]].map(([x, y, w]) => `
      <rect x="${x}" y="${y - 22}" width="${w}" height="26" fill="#f7f6f0"/>
      <path d="M${x - 14} ${y - 20} Q${x + w / 2} ${y - 46} ${x + w + 14} ${y - 20}Z" fill="#3f6f63"/>`).join('')}
    <path d="M150 32l10-12 10 12z" fill="#d9a441"/>
    <path d="M0 200 Q80 186 160 200 T320 196" stroke="#7fb6d8" stroke-width="10" fill="none"/>`,
  tower: (c) => `
    <path d="M142 200 L152 60 L168 60 L178 200Z" fill="#9aa3ad"/>
    <rect x="132" y="70" width="56" height="26" rx="4" fill="#d9e1e8" stroke="#7d8790" stroke-width="3"/>
    <rect x="148" y="30" width="24" height="34" fill="#c9d1d8"/>
    <path d="M160 10v20" stroke="#7d8790" stroke-width="3"/>
    ${[[30, 130, 60], [90, 150, 40], [210, 140, 50], [262, 120, 46]].map(([x, y, w]) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${200 - y}" fill="#6f7f8f"/>${Array.from({ length: 3 }, (_, i) => `<rect x="${x + 8}" y="${y + 12 + i * 18}" width="${w - 16}" height="6" fill="#f3d98b" opacity=".8"/>`).join('')}`).join('')}
    <rect x="0" y="200" width="320" height="40" fill="#545e68"/>`,
  river: () => `
    <circle cx="230" cy="118" r="26" fill="#ffd27a"/>
    <rect x="0" y="128" width="320" height="112" fill="#6c8fb3"/>
    <path d="M200 140h60M180 156h100M206 172h50" stroke="#ffd9a0" stroke-width="4" opacity=".8"/>
    <path d="M0 116 Q60 104 110 118 T220 116 T320 112 V128 H0Z" fill="#5d6b7a"/>
    <rect x="0" y="196" width="320" height="44" fill="#3d4652"/>
    ${Array.from({ length: 11 }, (_, i) => `<rect x="${i * 32}" y="168" width="4" height="30" fill="#2a3038"/>`).join('')}
    <path d="M0 170h320" stroke="#2a3038" stroke-width="4"/>`,
  gate: () => `
    <rect x="70" y="80" width="180" height="112" fill="#b4644a"/>
    <path d="M60 84 Q160 56 260 84Z" fill="#4a4a46"/>
    <path d="M130 192v-46a30 30 0 0 1 60 0v46z" fill="#4f2c22"/>
    ${[86, 214].map(x => `<rect x="${x}" y="104" width="20" height="16" fill="#4f2c22"/>`).join('')}
    <rect x="0" y="192" width="320" height="48" fill="#c4b9a6"/>`
}

const moods = { station: 'day', street: 'warm', cafe: 'indoor', temple: 'day', park: 'day', night: 'night', food: 'indoor', castle: 'day', tower: 'dusk', river: 'dusk', gate: 'warm' }

export function scenePhoto(scene) {
  const draw = scenes[scene] || scenes.street
  const [sky, glow, ground] = palettes[moods[scene] || 'day']
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${glow}"/></linearGradient></defs><rect width="320" height="240" fill="url(#s)"/>${draw([sky, glow, ground])}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function photo(id, scene, alt) {
  return { id, url: scenePhoto(scene), alt }
}
