import { createMockJournalData } from './mockData.js'

// 日誌資料介面：頁面與 Store 只經由此層取得日誌與候選打卡。
// 第一版為展示資料實作；M4 與合作方確認 JSON 契約後，只替換本檔的實作（屆時改為非同步）。
export function createMockJournalRepository() {
  return {
    source: 'mock',
    listCheckIns() {
      return createMockJournalData().checkIns
    },
    listJournals() {
      return createMockJournalData().journals
    }
  }
}

export const journalRepository = createMockJournalRepository()
