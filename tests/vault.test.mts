/* tests/vault.test.mts — 결과 보관함(lib/vault) 저장소 검증·비교 도우미
   localStorage 없이 순수 함수(parseVault·isSafeToolUrl·parseValue·resultDiff·daysUntil)만 검사한다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseVault, isSafeToolUrl, parseValue, resultDiff, daysUntil, ddayLabel, MAX_RESULTS, type SavedResult } from '../lib/vault'

const R = (o: Partial<SavedResult> & { id: string; ts: number }): Record<string, unknown> =>
  ({ kind: 'result', href: '/tools/life/height-rank', url: '/tools/life/height-rank', tool: '키 백분위 계산기', label: '같은 남성 25~29세 100명 중', value: '상위 13.4%', ...o })

test('보관함: 깨진 항목만 버리고 나머지는 살린다', () => {
  const items = parseVault({ items: [
    R({ id: 'a', ts: 1 }),
    R({ id: 'b', ts: 2, href: 'https://evil.example/x' }),          // 도구 경로 아님
    R({ id: 'c', ts: 3, url: 'javascript:alert(1)' }),             // 위험한 주소 → href로 대체
    R({ id: 'd', ts: 4, value: '' }),                               // 값 없음
    { id: 'e', kind: 'countdown', href: '/tools/date/military', url: '/tools/date/military?e=2026-06-02&s=army', title: '전역', target: '2027-12-01', ts: 5 },
    { id: 'f', kind: 'countdown', href: '/tools/date/military', url: '/tools/date/military', title: '전역', target: '2027-13-01x', ts: 6 }, // 날짜 형식 틀림
    R({ id: 'a', ts: 7 }),                                           // 같은 id 중복
    'garbage', null, 42,
  ] })
  assert.deepEqual(items.map((x) => x.id), ['e', 'c', 'a'])
  assert.equal(items.find((x) => x.id === 'c')!.url, '/tools/life/height-rank')
  assert.deepEqual(parseVault(null), [])
  assert.deepEqual(parseVault({ items: 'x' }), [])
})

test('보관함: 결과는 최신 60개까지(오래된 것부터 버림)', () => {
  const many = Array.from({ length: MAX_RESULTS + 5 }, (_, i) => R({ id: `r${i}`, ts: i + 1 }))
  const items = parseVault({ items: many })
  assert.equal(items.length, MAX_RESULTS)
  assert.equal(items[0].id, `r${MAX_RESULTS + 4}`)
  assert.ok(!items.some((x) => x.id === 'r0'))
})

test('다시 열 주소: 같은 도구 경로 + 안전한 쿼리만', () => {
  const h = '/tools/date/military'
  assert.ok(isSafeToolUrl(h, h))
  assert.ok(isSafeToolUrl(`${h}?e=2026-06-02&s=army`, h))
  assert.ok(isSafeToolUrl('/tools/finance/wealth-rank?m=region&g=%EC%84%9C%EC%9A%B8', '/tools/finance/wealth-rank'))
  assert.ok(!isSafeToolUrl('/tools/date/dday?t=a', h))
  assert.ok(!isSafeToolUrl(`${h}?x=<script>`, h))
  assert.ok(!isSafeToolUrl(`${h}#frag`, h))
  assert.ok(!isSafeToolUrl(`https://youtil.kr${h}`, h))
})

test('값 읽기·두 결과 차이', () => {
  assert.deepEqual(parseValue('3,506,176원'), { n: 3506176, unit: '원', prefix: '' })
  assert.deepEqual(parseValue('상위 13.4%'), { n: 13.4, unit: '%', prefix: '상위' })
  assert.deepEqual(parseValue('D-364'), { n: -364, unit: '', prefix: 'D' })
  assert.equal(parseValue('1시간 30분'), null)
  const a = R({ id: 'a', ts: 1, value: '상위 13.4%' }) as unknown as SavedResult
  const b = R({ id: 'b', ts: 2, value: '상위 9.1%' }) as unknown as SavedResult
  assert.deepEqual(resultDiff(a, b), { delta: -4.3, unit: '%' })
  const c = { ...b, href: '/tools/life/weight-rank' }
  assert.equal(resultDiff(a, c), null)
  const d = { ...b, value: '29번째' }
  assert.equal(resultDiff(a, d), null)
})

test('카운트다운: 남은 날·표기', () => {
  const today = new Date(2026, 11, 3) // 2026-12-03
  assert.equal(daysUntil('2026-12-03', today), 0)
  assert.equal(daysUntil('2026-12-25', today), 22)
  assert.equal(daysUntil('2027-12-01', today), 363)
  assert.equal(daysUntil('2026-11-30', today), -3)
  assert.equal(ddayLabel(22), 'D-22')
  assert.equal(ddayLabel(0), 'D-DAY')
  assert.equal(ddayLabel(-3), 'D+3')
})
