# eatGoMap Styles 規劃入口

本目錄提供 `eatGoMap` 的 Project 全域基礎樣式入口。畫面細節仍由各模組自行負責；手機介面草稿保存於 `../docs/assets/` 作為視覺方向。

`sass/main.sass` 定義 `--egm-text-*` 字級尺標，固定尺寸以 `rem` 表示；各元件只引用 token。`560px` 以下由 `--egm-mobile-font-step` 統一增加 `0.125rem`（基準 16px 時為 2px），不縮放容器、圖示或點擊區。需要跟隨父層比例的局部元素才使用 `em`，避免巢狀 `em` 累乘造成不可預期的字級。
