// 旅遊日誌展示樣本；固定識別便於重置與驗證，不代表合作方 API 事實。
// 欄位對齊真實 Check-in（visited_date／visited_time／timezone／personal_rating／comment／user），
// place 為座標快照，photos 為模組內 SVG 插畫。
// 刻意保留的驗證情境：同時間不同作者（台北 12/05 12:00）、缺時間（行天宮、心齋橋）、缺座標（朋友家）、
// 結束分鐘邊界（麥當勞 12/06 23:59）、跨時區（大阪 Asia/Tokyo），以及區間外打卡（永康街 12/04、客美多 12/07）。
import { photo } from './mockPhotos.js'

const tako = { id: 'mock-tako', display_name: 'Tako', avatar_code: 'tako' }
const julie = { id: 'mock-julie', display_name: 'Julie', avatar_code: 'julie' }

function checkIn(id, user, date, time, timezone, place, rating, comment, scenes = []) {
  return {
    id: `mock-checkin-${id}`,
    place_id: `mock-place-${id}`,
    mock: true,
    user,
    visited_date: date,
    visited_time: time,
    timezone,
    personal_rating: rating,
    comment,
    place,
    photos: scenes.map((scene, index) => photo(`mock-photo-${id}-${index + 1}`, scene, `${place.name}的照片`))
  }
}

const TPE = 'Asia/Taipei'
const JP = 'Asia/Tokyo'

export const mockCheckIns = [
  // 台北週末散步（2026-12-05～12-06）：地點取自 2026-12-07 共同收藏的 18 個地點快照（只取名稱與座標，
  // 座標來源依執行書順序：後端 latitude／longitude 為 null，改用 google_details.coordinates）。
  // 打卡時間、作者、評分、心得與照片皆為展示資料，不是合作方的打卡事實；另有區間外與缺座標的展示打卡。
  checkIn('tpe-yongkang', julie, '2026-12-04', '18:30', TPE, { name: '永康街', latitude: 25.0330, longitude: 121.5297 }, 4, '週五下班先吃一碗牛肉麵暖身，明天開始散步行程。', ['food']),
  checkIn('tpe-station', tako, '2026-12-05', '08:40', TPE, { name: '台北火車站站前地下街', latitude: 25.0476133, longitude: 121.5174062 }, 4, '從台北車站出發，展開週末的台北小旅行！', ['station']),
  checkIn('tpe-moca', julie, '2026-12-05', '09:30', TPE, { name: '當代藝術館', latitude: 25.0503632, longitude: 121.5190014 }, 4, '紅磚老校舍改成的美術館，展覽很有趣。', ['gate']),
  checkIn('tpe-komeda-zhongshan', tako, '2026-12-05', '10:40', TPE, { name: '客美多咖啡 - 中山店', latitude: 25.0538488, longitude: 121.5224136 }, 4, '早餐時段點飲料送吐司，坐下來規劃今天路線。', ['cafe']),
  checkIn('tpe-crazymama', julie, '2026-12-05', '12:00', TPE, { name: 'Crazy MaMa', latitude: 25.0514049, longitude: 121.5213227 }, 5, '和 Tako 分頭吃午餐，同一時間打卡。義大利麵份量很大。', ['food']),
  checkIn('tpe-noodle', tako, '2026-12-05', '12:00', TPE, { name: '就是麵', latitude: 25.0583759, longitude: 121.5200906 }, 4, '巷子裡的麵店，乾麵配滷味剛剛好。', ['food']),
  checkIn('tpe-tfam', julie, '2026-12-05', '14:10', TPE, { name: '臺北市立美術館', latitude: 25.072136, longitude: 121.5244037 }, 5, '下午看展，白色建築在藍天下很好拍。', ['gate']),
  checkIn('tpe-rongxing', tako, '2026-12-05', '16:00', TPE, { name: '榮星花園公園', latitude: 25.0634668, longitude: 121.5391412 }, 3, '樹蔭很多，適合走累了坐一下。', ['park']),
  checkIn('tpe-komeda-nanjing', julie, '2026-12-05', '17:20', TPE, { name: '客美多咖啡 - 南京建國店', latitude: 25.0518173, longitude: 121.5357231 }, 4, '傍晚再補一杯咖啡，第二家客美多。', ['cafe']),
  checkIn('tpe-luoluo', tako, '2026-12-05', '18:40', TPE, { name: '猓玀苑', latitude: 25.0560619, longitude: 121.5387299 }, 5, '晚餐終於吃到收藏很久的這家。', ['food']),
  checkIn('tpe-ikea', julie, '2026-12-05', '20:30', TPE, { name: '宜家家居 台北城市店 小巨蛋', latitude: 25.0523441, longitude: 121.5484703 }, 4, '飯後逛 IKEA，買了兩個收納盒。', ['street']),
  checkIn('tpe-xingtian', julie, '2026-12-06', null, TPE, { name: '行天宮', latitude: 25.0628658, longitude: 121.5338733 }, null, '補登：早上去拜拜，忘了記時間。', ['temple']),
  checkIn('tpe-yangming', tako, '2026-12-06', '09:30', TPE, { name: '陽明山麓旁磺溪聲潺潺', latitude: 25.15364, longitude: 121.547862 }, 5, '一早上山，溪水聲很療癒。', ['river', 'park']),
  checkIn('tpe-texas', julie, '2026-12-06', '12:10', TPE, { name: '德州美墨炸雞 天母店', latitude: 25.1157138, longitude: 121.5283012 }, 4, '下山到天母吃炸雞，薯條也很酥。', ['food']),
  checkIn('tpe-huashan', tako, '2026-12-06', '14:30', TPE, { name: '華山1914文化創意產業園區', latitude: 25.0440698, longitude: 121.5293583 }, 4, '假日市集人很多，買了手工明信片。', ['street']),
  checkIn('tpe-daan', julie, '2026-12-06', '16:00', TPE, { name: '大安森林公園', latitude: 25.0296587, longitude: 121.5362867 }, 4, '公園裡散步看松鼠。', ['park']),
  checkIn('tpe-friend', julie, '2026-12-06', '17:00', TPE, { name: '朋友家', latitude: null, longitude: null }, 5, '順路去朋友家吃她做的檸檬塔，沒有標地點。'),
  checkIn('tpe-yangxin', tako, '2026-12-06', '18:30', TPE, { name: '養心茶樓 蔬食飲茶 松江店', latitude: 25.0527859, longitude: 121.5327926 }, 5, '蔬食港點也能這麼好吃。', ['food']),
  checkIn('tpe-kfc', julie, '2026-12-06', '20:00', TPE, { name: '肯德基KFC-台北民權東餐廳', latitude: 25.0623186, longitude: 121.5326378 }, 3, '回家前買蛋塔當明天早餐。', ['food']),
  checkIn('tpe-mcd', tako, '2026-12-06', '23:59', TPE, { name: '麥當勞-台北南京六餐廳', latitude: 25.0518517, longitude: 121.5527196 }, 4, '週末最後一站：宵夜麥當勞，剛好 23:59 打卡。', ['food']),
  checkIn('tpe-monday', julie, '2026-12-07', '08:30', TPE, { name: '客美多咖啡 - 中山店', latitude: 25.0538488, longitude: 121.5224136 }, 4, '週一上班前又來了，這家真的很常來。', ['cafe']),

  // 台南美食小旅行（2026-11-14～11-15）
  checkIn('tnn-porridge', julie, '2026-11-14', '09:30', TPE, { name: '阿堂鹹粥', latitude: 22.9897, longitude: 120.1959 }, 5, '虱目魚肚粥配油條，台南早餐就是要這樣。', ['food']),
  checkIn('tnn-chihkan', tako, '2026-11-14', '11:00', TPE, { name: '赤崁樓', latitude: 22.9975, longitude: 120.2025 }, 4, '古蹟裡的贔屭碑比想像中多。', ['temple']),
  checkIn('tnn-hayashi', julie, '2026-11-14', '13:00', TPE, { name: '林百貨', latitude: 22.9918, longitude: 120.2016 }, 4, '頂樓有小神社，電梯是復古指針式。', ['gate']),
  checkIn('tnn-shennong', tako, '2026-11-14', '17:10', TPE, { name: '神農街', latitude: 22.9971, longitude: 120.1965 }, 4, '傍晚亮燈前的老街最好拍。', ['street']),
  checkIn('tnn-garden', julie, '2026-11-14', '19:00', TPE, { name: '花園夜市', latitude: 23.0108, longitude: 120.2003 }, 4, '週末才有，人超多但很好逛。', ['night']),
  checkIn('tnn-anping', tako, '2026-11-15', '10:00', TPE, { name: '安平古堡', latitude: 23.0015, longitude: 120.1606 }, 4, '紅磚城牆和老榕樹，很適合慢慢走。', ['gate', 'park']),
  checkIn('tnn-douhua', julie, '2026-11-15', '12:30', TPE, { name: '安平豆花', latitude: 22.9997, longitude: 120.1617 }, 5, '豆花綿密，糖水不會太甜。', ['cafe']),

  // 大阪六日遊（2026-10-17～10-22，日本時間）
  checkIn('osa-kix', tako, '2026-10-17', '14:10', JP, { name: '關西國際機場', latitude: 34.4320, longitude: 135.2304 }, 3, '抵達大阪！先買 ICOCA 再搭南海電鐵。', ['station']),
  checkIn('osa-dotonbori', julie, '2026-10-17', '18:30', JP, { name: '道頓堀', latitude: 34.6687, longitude: 135.5013 }, 5, '跑跑人看板前人山人海，章魚燒很燙口。', ['night', 'food']),
  checkIn('osa-castle', julie, '2026-10-18', '09:00', JP, { name: '大阪城', latitude: 34.6873, longitude: 135.5262 }, 5, '天守閣在藍天下特別漂亮。', ['castle', 'park']),
  checkIn('osa-kuromon', tako, '2026-10-18', '12:40', JP, { name: '黑門市場', latitude: 34.6656, longitude: 135.5066 }, 4, '海膽和烤扇貝，貴但值得。', ['food']),
  checkIn('osa-usj', tako, '2026-10-19', '10:30', JP, { name: '日本環球影城', latitude: 34.6654, longitude: 135.4323 }, 5, '任天堂世界排了 70 分鐘，值得。', ['park']),
  checkIn('osa-tsutenkaku', julie, '2026-10-20', '11:00', JP, { name: '通天閣', latitude: 34.6525, longitude: 135.5063 }, 4, '新世界的復古街景很有味道。', ['tower', 'street']),
  checkIn('osa-kushikatsu', tako, '2026-10-20', '12:30', JP, { name: '新世界串炸', latitude: 34.6516, longitude: 135.5060 }, 4, '醬汁只能沾一次！', ['food']),
  checkIn('osa-umeda', julie, '2026-10-21', '17:00', JP, { name: '梅田藍天大廈', latitude: 34.7053, longitude: 135.4896 }, 5, '空中庭園看夕陽，整個大阪盡收眼底。', ['tower']),
  checkIn('osa-shinsaibashi', tako, '2026-10-22', null, JP, { name: '心齋橋', latitude: 34.6745, longitude: 135.5013 }, null, '最後一天補登：買了一堆藥妝。', ['street'])
]

const ids = prefix => mockCheckIns.filter(item => item.id.startsWith(`mock-checkin-${prefix}`)).map(item => item.id)

export const mockJournals = [
  {
    id: 'mock-journal-taipei', mock: true, title: '台北週末散步',
    start_at: '2026-12-05T00:00:00+08:00', end_at: '2026-12-06T23:59:00+08:00',
    check_in_ids: ids('tpe-').filter(id => !['mock-checkin-tpe-yongkang', 'mock-checkin-tpe-monday'].includes(id)),
    check_in_display: {},
    route_anchors: { start: null, end: null, days: {} },
    created_at: '2026-12-07T10:00:00+08:00'
  },
  {
    id: 'mock-journal-tainan', mock: true, title: '台南美食小旅行',
    start_at: '2026-11-14T00:00:00+08:00', end_at: '2026-11-15T23:59:00+08:00',
    check_in_ids: ids('tnn-'),
    check_in_display: {},
    route_anchors: { start: null, end: null, days: {} },
    created_at: '2026-11-16T21:00:00+08:00'
  },
  {
    // 機場打卡設為都不顯示，示範調整後的顯示設定。
    id: 'mock-journal-osaka', mock: true, title: '大阪六日遊',
    start_at: '2026-10-17T00:00:00+09:00', end_at: '2026-10-22T23:59:00+09:00',
    check_in_ids: ids('osa-'),
    check_in_display: { 'mock-checkin-osa-kix': 'hidden' },
    route_anchors: { start: null, end: null, days: {} },
    created_at: '2026-10-23T20:00:00+08:00'
  }
]

export function createMockJournalData() {
  return { checkIns: structuredClone(mockCheckIns), journals: structuredClone(mockJournals) }
}
