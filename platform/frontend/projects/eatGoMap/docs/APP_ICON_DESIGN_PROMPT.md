# EatGoMap App Icon 設計 Prompt

狀態：設計徵選用。此文件用於交給不同 AI 產生候選圖示，再由使用者比較選擇；不代表所有候選都會成為正式品牌資產。

## 中心思想

EatGoMap 是兩人共同使用的私人食旅地圖，將「尋找地點、共同收藏、留下打卡、整理旅程」串成一條可回顧的路徑。Icon 應以一個強而簡單的主符號，同時傳達：

- `Map`：定位、地點與探索。
- `Eat`：美食記憶，不限於餐廳品牌。
- `Go`：移動、旅行與足跡。
- `Together`：兩人共享同一張地圖；可透過交會、雙色或同行感暗示，不必直接畫兩個人物。

核心情緒是「把想去的地方收進地圖，最後成為兩人的旅行記憶」。圖示應溫暖、輕快、可信任，像私人旅行手帳，而不是導航工具、外送平台或航空公司。

## 尺寸與輸出規格

- 母版：`1024 × 1024 px` PNG，sRGB，完整不透明背景。
- iOS Add to Home Screen：`180 × 180 px` PNG，由母版等比例縮小。
- Web App Manifest：`192 × 192 px`、`512 × 512 px` PNG。
- Browser favicon：`32 × 32 px` PNG；主輪廓必須在此尺寸仍可辨識。
- 構圖安全區：重要符號限制於中央約 80%，四周至少保留 10% 安全距離。
- 不預先裁切圓角、不畫外框式圓角方塊；iOS 會自行套用圓角遮罩。
- 不使用透明背景，避免 iOS 自動補黑底或白底。
- 不含文字、字母、標語、浮水印與裝置 Mockup。

## 可直接交給其他 AI 的 Prompt

```text
Use case: logo-brand
Asset type: square mobile web app icon master for iOS Add to Home Screen, Web App Manifest, and browser favicon

Product: EatGoMap is a private shared food-and-travel map for two people. It connects discovering places, saving shared favorites, creating personal check-ins, and turning those memories into a travel journal.

Central idea: “Save the places we want to visit into one shared map, then turn the route into our travel memories.” Communicate Map + Eat + Go + Together through one bold, unified symbol. Suggest sharing through intersecting paths, paired colors, or a sense of traveling together; do not literally draw two detailed people.

Primary request: Design one distinctive, friendly app icon. Combine a clear map/location concept with a subtle food cue and a travel path or footprint. The result must feel like a warm private travel journal, not a GPS navigation app, food-delivery service, restaurant logo, or airline logo.

Style: polished flat vector-friendly design, clean geometric shapes, simple silhouette, premium but approachable mobile-product aesthetic.

Composition: centered symbol filling most of a square canvas; important content inside the central 80%; at least 10% safe margin on every edge; readable and recognizable when reduced to 32 × 32 px.

Color palette: warm ivory background, coral orange as the primary color, deep teal as the route/exploration color, and one restrained purple accent. Use strong contrast and no more than four main colors.

Output: 1024 × 1024 px square PNG, sRGB, opaque full-bleed background. The same master must remain effective when resized to 512 × 512, 192 × 192, 180 × 180, and 32 × 32 px.

Constraints: no text, no letters, no slogan, no watermark, no device mockup, no transparent background, no pre-rounded square container, no thin lines, no tiny decorative details, no detailed street map, no collection of many small pins. Avoid muddy gradients and shadows that disappear at favicon size.

Deliverables: provide the finished icon plus a one-paragraph explanation of the symbol, how it represents Map/Eat/Go/Together, and why it remains recognizable at favicon size.
```

## 候選評選標準

1. `32 × 32 px` 時能否一眼辨識主輪廓。
2. 是否同時具有地圖、食旅與共享記憶，而非只像餐廳或航空圖示。
3. iOS 圓角裁切後，重要內容是否仍完整。
4. 是否避免文字、細線、過多小圖示與容易過時的裝飾。
5. 黑白或低彩度觀看時，輪廓是否仍成立。
