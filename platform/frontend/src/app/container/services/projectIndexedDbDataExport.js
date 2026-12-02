const NAME = /^[a-zA-Z0-9_-]+$/

function hasRequiredFields(data, fields) {
  return fields.every(field => data && typeof data === 'object' && data[field] !== null && data[field] !== undefined && data[field] !== '')
}

export async function createProjectIndexedDbDataExport({ project, exports, read }) {
  if (typeof project !== 'string' || !NAME.test(project)) throw new Error('缺少有效的專案識別。')
  if (!Array.isArray(exports) || !exports.length) throw new Error('此 Project 尚未設定精簡資料匯出。')
  if (typeof read !== 'function') throw new TypeError('缺少資料讀取能力。')
  const result = { format: 'moducore-data', version: 1, project, exportedAt: new Date().toISOString() }
  for (const entry of exports) {
    const { module, category, as, requiredFields = [], map, outputRoot = false } = entry || {}
    if (![module, category, as].every(value => typeof value === 'string' && NAME.test(value)) || !Array.isArray(requiredFields) || (map !== undefined && typeof map !== 'function')) throw new Error('精簡資料匯出設定無效。')
    const records = await read(module, category)
    const values = records.map(record => record?.data)
      .map(data => map ? map(data) : data)
      .filter(data => data !== null && data !== undefined)
      .filter(data => hasRequiredFields(data, requiredFields))
    if (outputRoot) {
      if (exports.length !== 1) throw new Error('根層陣列匯出只能設定一個資料來源。')
      return values
    }
    result[as] = values
  }
  return result
}
