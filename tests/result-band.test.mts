/* 계산 결과 띠(components/ResultBand, 2026-12 3번 시안 A) — 주 결과(영수증 + role="status")가 있는 도구 파일은 띠를 쓴다.
   휴대폰 '결과 보기'(ResultPeek)·레일 미니 결과도 [data-result-band]를 스크롤 대상으로 쓰므로, 새 도구가 띠를 빠뜨리면 여기서 걸린다.
   PENDING: 인기 10개 재검증(2026-12-03) 작업 가지에서 고치는 도구 — 합친 뒤 띠를 두르고 목록에서 뺀다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PENDING = new Set([
  'app/tools/finance/historical-money/HistoricalMoneyClient.tsx',
  'app/tools/cooking/ramen/RamenClient.tsx',
  'app/tools/life/height-rank/HeightRankClient.tsx',
  'app/tools/art/vocal-range/VocalRangeClient.tsx',
  'app/tools/finance/wealth-rank/WealthRankClient.tsx',
  'app/tools/date/lunar/LunarClient.tsx',
  'app/tools/interior/lighting/LightingClient.tsx',
  'app/tools/date/history-era/HistoryEraClient.tsx',
  'app/tools/dev/network-test/NetworkTestClient.tsx',
  'app/tools/date/military/MilitaryClient.tsx',
])

function walk(d: string, out: string[] = []): string[] {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.endsWith('.tsx')) out.push(p)
  }
  return out
}

const files = walk(join(ROOT, 'app/tools')).map(f => ({ rel: relative(ROOT, f).split('\\').join('/'), src: readFileSync(f, 'utf8') }))

test('주 결과(영수증 + role="status")가 있는 도구 파일은 ResultBand로 감싼다', () => {
  const missing = files
    .filter(f => f.src.includes('ui-receipt') && f.src.includes('role="status"') && !f.src.includes('<ResultBand'))
    .map(f => f.rel)
    .filter(r => !PENDING.has(r))
  assert.deepEqual(missing, [], '띠가 없는 주 결과 — <ResultBand>로 감싸세요(CLAUDE.md 결과 띠)')
})

test('PENDING 목록은 실제로 아직 띠가 없는 파일만', () => {
  for (const r of PENDING) {
    const f = files.find(x => x.rel === r)
    assert.ok(f, `없는 파일: ${r}`)
    assert.ok(!f.src.includes('<ResultBand'), `띠를 둘렀으면 PENDING에서 빼세요: ${r}`)
  }
})

test('도구가 자기 sticky 미니 결과 바를 따로 두지 않는다(휴대폰 결과 보기 띠가 대신)', () => {
  const own = files.filter(f => /className=\{[^}]*styles\.stickyBar\b/.test(f.src)).map(f => f.rel)
  assert.deepEqual(own, [])
})

test('ResultBand의 live=false 도구는 "바로 바뀝니다" 문구를 쓰지 않는다 — 기본 문구는 live일 때만', () => {
  const band = readFileSync(join(ROOT, 'components/ResultBand.tsx'), 'utf8')
  assert.match(band, /note === undefined \? \(live \? RESULT_BAND_LIVE_NOTE : null\) : note/)
})
