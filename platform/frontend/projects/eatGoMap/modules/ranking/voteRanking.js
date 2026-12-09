// 票選榜的純計算：只整理收藏與 Worker 回傳的排行屬性，不讀寫 Store 或 API。

// 依總票數由高到低排序；同票比較投票人數；仍相同則並列（名次相同，下一名跳號）。
export function buildVoteRanking(places, extrasByPlace) {
  const rows = places
    .map(item => {
      const ranking = extrasByPlace[String(item.id)]?.ranking
      if (!ranking?.ranked) return null
      const votes = Array.isArray(ranking.votes) ? ranking.votes : []
      return { item, votes, total: votes.reduce((sum, entry) => sum + (Number(entry.votes) || 0), 0), voterCount: votes.length }
    })
    .filter(Boolean)
    .sort((a, b) => b.total - a.total || b.voterCount - a.voterCount)
  rows.forEach((row, index) => {
    const previous = rows[index - 1]
    row.rank = previous && previous.total === row.total && previous.voterCount === row.voterCount ? previous.rank : index + 1
  })
  return rows
}

// 某位使用者目前已投出的總票數
export function votesUsedBy(extrasByPlace, userId) {
  return Object.values(extrasByPlace || {}).reduce((sum, extras) => sum +
    (extras?.ranking?.votes || []).filter(entry => entry.user_id === userId).reduce((total, entry) => total + (Number(entry.votes) || 0), 0), 0)
}

// 某位使用者對某間店的票數
export function myVotesFor(extras, userId) {
  return (extras?.ranking?.votes || []).find(entry => entry.user_id === userId)?.votes || 0
}
