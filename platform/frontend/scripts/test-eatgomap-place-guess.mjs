import test from 'node:test'
import assert from 'node:assert/strict'
import { guessPlaceName } from '../projects/eatGoMap/modules/map-home/placeGuess.js'

const cases = [
  ['標記後接店名、分店與地址', { preview_title: '8.5 萬次觀看 · 2,458 個心情 | 新開幕', preview_description: '義大利麵開分店 - 📍小樹 中山店 臺北市大同區南京西路1巷2號 中山站1號出口 - #台北美食' }, '小樹 中山店'],
  ['摘要在地址中途截斷', { preview_description: '超適合續攤😻 - 📍Kawa 川 台北市中山區林' }, 'Kawa 川'],
  ['直線後的分店說明保留', { preview_title: '某人在 Instagram: "不要再飛了... 📍盈豚｜台北大巨蛋 Garden City"' }, '盈豚 台北大巨蛋 Garden City'],
  ['標題與摘要重複同一家', { preview_title: '某人在 Instagram: "📍盈豚｜大巨蛋"', preview_description: '1 likes: "📍盈豚｜大巨蛋".' }, '盈豚 大巨蛋'],
  ['日本地址', { preview_description: '可以收藏這家！ 📍大阪 かに丸 梅田店 大阪府大阪市北区堂山町1-4 4F #大阪美食' }, '大阪 かに丸 梅田店'],
  ['店名含地區與號店', { preview_description: '📍和牛壽喜燒 京都力山 大阪難波1號店' }, '和牛壽喜燒 京都力山 大阪難波1號店'],
  ['房屋圖示與後續資訊', { preview_description: '🏠通庵 熟成咖喱 中山店 🚇雙連站1號出口 🗺️台北市中山區中山北路二段1巷3號' }, '通庵 熟成咖喱 中山店'],
  ['店名寫在地址標記之前', { preview_description: '一定要收藏 - 幸ちゃん 📍臺北市中山區林森北路1巷15號 17:00' }, '幸ちゃん'],
  ['店名後接描述句', { preview_description: '📍Hozenji Yama 大阪心齋橋巷弄裡的鰻魚名店 11點準時到店' }, 'Hozenji Yama'],
  ['部落格括號分類', { title: '【中山美食】My灶。連莊必比登台菜餐廳！三嬌招牌必點 @某部落格' }, 'My灶'],
  ['部落格分店', { title: '忠青商行（微風台北車站店）｜圈粉無數的蝦仁飯！ @某部落格' }, '忠青商行 微風台北車站店'],
  ['部落格食記前綴', { preview_title: '日本食記：大阪｜MAiSEN邁泉豬排（超人氣炸豬排專門店）' }, 'MAiSEN邁泉豬排'],
  ['多店文章', { preview_title: '大阪必吃美食22選：章魚燒、大阪燒' }, ''],
  ['多店懶人包', { preview_title: '神戶不只神戶牛！從咖啡館吃到麵包店，8間美食一次收', preview_description: '【神戶美食懶人包】' }, ''],
  ['一篇標示多家', { preview_description: '📍甲店 好吃 📍乙店 也好吃' }, ''],
  ['標記後只有地區', { preview_description: '好好玩 📍大阪' }, ''],
  ['沒有店名', { preview_title: 'Threads 上的某某（@abc）', preview_description: '泰式愛店，月亮蝦餅厚到不行' }, ''],
  ['平台登入文字', { preview_title: 'Log in to Facebook', title: '4.4 萬次觀看 · 401 個心情 | 韓式燒肉店！' }, ''],
  ['自己的註記不當成店名', { title: '大阪 鰻魚店' }, ''],
  ['空資料', {}, '']
]
for (const [name, item, expected] of cases) {
  test(`猜測店名：${name}`, () => assert.equal(guessPlaceName(item), expected))
}
