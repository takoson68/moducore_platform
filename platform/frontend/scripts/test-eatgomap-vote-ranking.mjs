import test from 'node:test'
import assert from 'node:assert/strict'
import { buildVoteRanking, myVotesFor, votesUsedBy } from '../projects/eatGoMap/modules/ranking/voteRanking.js'

const places = [1, 2, 3, 4, 5].map(id => ({ id }))
const extras = {
  1: { ranking: { ranked: true, votes: [{ user_id: 1, votes: 3 }] } },
  2: { ranking: { ranked: true, votes: [{ user_id: 1, votes: 2 }, { user_id: 2, votes: 1 }] } },
  3: { ranking: { ranked: true, votes: [{ user_id: 2, votes: 5 }] } },
  4: { ranking: { ranked: false, votes: [] } },
  5: { ranking: { ranked: true, votes: [] } }
}

test('依總票數排序，同票比投票人數，仍相同則並列', () => {
  const rows = buildVoteRanking(places, extras)
  assert.deepEqual(rows.map(row => [row.item.id, row.total, row.rank]), [[3, 5, 1], [2, 3, 2], [1, 3, 3], [5, 0, 4]])
  const tied = buildVoteRanking([{ id: 1 }, { id: 2 }, { id: 3 }], {
    1: { ranking: { ranked: true, votes: [{ user_id: 1, votes: 2 }] } },
    2: { ranking: { ranked: true, votes: [{ user_id: 2, votes: 2 }] } },
    3: { ranking: { ranked: true, votes: [{ user_id: 1, votes: 1 }] } }
  })
  assert.deepEqual(tied.map(row => row.rank), [1, 1, 3])
})

test('不在排行或沒有屬性的店不列入', () => {
  assert.deepEqual(buildVoteRanking([{ id: 4 }, { id: 9 }], extras), [])
})

test('計算自己已投票數與單店票數', () => {
  assert.equal(votesUsedBy(extras, 1), 5)
  assert.equal(votesUsedBy(extras, 2), 6)
  assert.equal(votesUsedBy({}, 1), 0)
  assert.equal(myVotesFor(extras[2], 2), 1)
  assert.equal(myVotesFor(extras[5], 1), 0)
})
