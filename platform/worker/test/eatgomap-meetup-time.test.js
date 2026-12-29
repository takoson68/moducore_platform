import assert from 'node:assert/strict'
import { test } from 'node:test'
import { archiveTime, offsetMinutes, parseTimezone, toInstant, toLocal } from '../src/eatgomap-meetup-time.js'

const at = value => Date.parse(value)
const code = expected => error => error.status === 422 && error.code === expected

test('同一時刻可換算日本與台灣時間，跨日正確', () => {
  assert.equal(toInstant('2027-01-02T18:30', 'Asia/Tokyo'), at('2027-01-02T09:30:00Z'))
  assert.equal(toLocal(at('2027-01-02T09:30:00Z'), 'Asia/Taipei'), '2027-01-02T17:30')
  assert.equal(toLocal(toInstant('2027-01-02T00:30', 'Asia/Tokyo'), 'Asia/Taipei'), '2027-01-01T23:30')
})

test('夏令時間跳過的時刻要求重選，重複時刻須指定偏移', () => {
  assert.throws(() => toInstant('2027-03-14T02:30', 'America/New_York'), code('TIME_SKIPPED'))
  assert.throws(() => toInstant('2027-11-07T01:30', 'America/New_York'), code('TIME_AMBIGUOUS'))
  assert.throws(() => toInstant('2027-11-07T01:30', 'America/New_York', -360), code('TIME_AMBIGUOUS'))
  assert.equal(toInstant('2027-11-07T01:30', 'America/New_York', -240), at('2027-11-07T05:30:00Z'))
  const second = toInstant('2027-11-07T01:30', 'America/New_York', -300)
  assert.equal(second, at('2027-11-07T06:30:00Z'))
  assert.equal(offsetMinutes(second, 'America/New_York'), -300)
})

test('拒絕不存在的日期、時區與固定偏移', () => {
  for (const value of ['2027-02-30T10:00', '2027-01-01T24:00', '2027-1-1T10:00', '', null, undefined]) {
    assert.throws(() => toInstant(value, 'Asia/Taipei'), code('INVALID_TIME'))
  }
  for (const value of ['Asia/Nowhere', '+08:00', '', null, 'x'.repeat(80)]) assert.throws(() => parseTimezone(value), code('INVALID_TIMEZONE'))
  assert.equal(parseTimezone('Asia/Taipei'), 'Asia/Taipei')
})

test('歸檔時間依結束時間，未填取當地次日零時與開始後 3 小時較晚者', () => {
  const start = toInstant('2027-01-02T18:30', 'Asia/Tokyo')
  assert.equal(archiveTime(start, start + 1000, 'Asia/Tokyo'), start + 1000)
  assert.equal(archiveTime(start, null, 'Asia/Tokyo'), at('2027-01-02T15:00:00Z'))
  const late = toInstant('2027-01-02T23:30', 'Asia/Tokyo')
  assert.equal(archiveTime(late, null, 'Asia/Tokyo'), late + 3 * 3600000)
  const yearEnd = toInstant('2027-12-31T12:00', 'Asia/Taipei')
  assert.equal(archiveTime(yearEnd, null, 'Asia/Taipei'), at('2027-12-31T16:00:00Z'))
})

test('次日零時因夏令時間不存在時，以調整當下為界', () => {
  // 聖地牙哥 2027-09-05 零時直接跳到一時。
  assert.throws(() => toInstant('2027-09-05T00:00', 'America/Santiago'), code('TIME_SKIPPED'))
  const start = toInstant('2027-09-04T12:00', 'America/Santiago')
  assert.equal(archiveTime(start, null, 'America/Santiago'), at('2027-09-05T04:00:00Z'))
})
