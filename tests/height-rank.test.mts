/* tests/height-rank.test.mts — 키 백분위 계산기(사이즈코리아 8차 + 정규 모델) 검산
   ─ 페이지·화면 문구가 보간하는 모델 검증값(최대 오차·중앙값 1cm 민감도), 100명 중 순위,
     꼬리 클램프가 본 결과와 연령대 비교에서 같은 문구로 나오는지, 입력 정리·경고 시점을 고정한다.
   ─ 법정 수치가 아니라 통계 추정이라 tests/golden이 아닌 일반 테스트로 둔다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BANDS, MODEL_FIT, MEDIAN_ONE_CM_PP, TAIL_CLAMP_PCT, calcHeightRank, rankAcrossBands, topLabel,
  sanitizeHeightInput, rangeWarningReady, tallestBand, oldestBand, stdNormalCdf,
} from '../app/tools/life/height-rank/heightRankData'
import { HEIGHT_BANDS, BAND_SAMPLE_TOTAL, youngAdultMean } from '../lib/krBodySize'

test('자료: 남녀 8개 구간, 표본 합계 9,580명, 계산기와 lib가 같은 배열', () => {
  assert.equal(BANDS, HEIGHT_BANDS)
  assert.equal(BANDS.M.length, 8)
  assert.equal(BANDS.F.length, 8)
  assert.equal(BAND_SAMPLE_TOTAL, 9580)
  for (const g of ['M', 'F'] as const) {
    for (const b of BANDS[g]) {
      // 실측 백분위는 오름차순
      for (let i = 1; i < 5; i++) assert.ok(b.pct[i] > b.pct[i - 1], `${g} ${b.label} pct`)
    }
  }
})

test('모델 검증: 실측 p5~p95 대비 최대 약 1.0cm(남 40~44세 하위 5%) · 중앙값 0.3cm — 페이지 문구 근거', () => {
  assert.equal(MODEL_FIT.maxErrCm.toFixed(1), '1.0')
  assert.ok(MODEL_FIT.maxErrCm > 1, '예전 문구 "1cm 미만"은 틀렸다 — 1.01cm')
  assert.deepEqual(MODEL_FIT.worst, { gender: 'M', band: '40~44세', point: '하위 5%' })
  assert.equal(MODEL_FIT.maxMedianErrCm.toFixed(1), '0.3')
})

test('중앙값 근처 1cm의 백분위 변화: 약 7~9%p', () => {
  assert.equal(Math.round(MEDIAN_ONE_CM_PP.min), 7)
  assert.equal(Math.round(MEDIAN_ONE_CM_PP.max), 9)
})

test('정규 CDF 근사', () => {
  assert.ok(Math.abs(stdNormalCdf(0) - 0.5) < 1e-7)
  assert.ok(Math.abs(stdNormalCdf(1.6448536) - 0.95) < 1e-6)
  assert.ok(Math.abs(stdNormalCdf(-1.6448536) - 0.05) < 1e-6)
})

test('남 180cm: 20~24세 상위 약 19%(19번째·약 5명 중 1명), 60대 상위 1.7%', () => {
  const r = calcHeightRank('M', '20-24', '180')!
  assert.equal(r.z, 0.89)
  assert.equal(Math.round(r.topPct), 19)
  assert.equal(r.rankIn100, 19)
  assert.equal(Math.round(100 / r.topPct), 5)
  const old = calcHeightRank('M', '60-69', '180')!
  assert.equal(old.topPct, 1.7)
  assert.equal(old.rankIn100, 3)
})

test('100명 중 순위: 상위 13.4% → 14번째(예전 식 round(상위%)는 나 자신을 빼고 세어 13번째)', () => {
  const r = calcHeightRank('M', '25-29', '181')!
  assert.equal(r.topPct, 13.4)
  assert.equal(r.rankIn100, 14)
  assert.equal(r.rankIn100, Math.round(1 + 0.99 * r.topPctRaw))
})

test('순위는 1~100 안, 키가 클수록 앞', () => {
  let prev = 101
  for (let h = 140; h <= 210; h += 0.5) {
    const r = calcHeightRank('M', '30-34', String(h))!
    assert.ok(r.rankIn100 >= 1 && r.rankIn100 <= 100)
    assert.ok(r.rankIn100 <= prev, `${h}cm`)
    prev = r.rankIn100
  }
})

test('꼬리 클램프: 본 결과와 연령대 비교가 같은 문구', () => {
  const short = calcHeightRank('M', '25-29', '150')!
  assert.equal(short.clamped, 'bottom')
  assert.equal(topLabel(short.topPct, short.clamped), `하위 ${TAIL_CLAMP_PCT.toFixed(1)}% 이내`)
  const tall = calcHeightRank('M', '25-29', '195')!
  assert.equal(tall.clamped, 'top')
  assert.equal(topLabel(tall.topPct, tall.clamped), `상위 ${TAIL_CLAMP_PCT.toFixed(1)}% 이내`)
  for (const h of ['150', '195', '175']) {
    const main = calcHeightRank('M', '25-29', h)!
    const row = rankAcrossBands('M', h).find((x) => x.band.id === '25-29')!
    assert.equal(topLabel(row.topPct, row.clamped), topLabel(main.topPct, main.clamped), h)
  }
  // 클램프가 아니면 '상위 ○.○%'
  const mid = calcHeightRank('F', '20-24', '165')!
  assert.equal(mid.clamped, null)
  assert.match(topLabel(mid.topPct, mid.clamped), /^상위 \d+\.\d%$/)
})

test('입력 정리: 숫자와 첫 소수점만, 정수 3자리·소수 1자리', () => {
  assert.equal(sanitizeHeightInput('17.5.5'), '17.5')
  assert.equal(sanitizeHeightInput('1755'), '175')
  assert.equal(sanitizeHeightInput('180.25'), '180.2')
  assert.equal(sanitizeHeightInput('175cm'), '175')
  assert.equal(sanitizeHeightInput('1,75'), '175')
  assert.equal(sanitizeHeightInput('.5'), '.5')
  assert.equal(sanitizeHeightInput(''), '')
})

test('범위 경고 시점: 입력 중(1 → 17)에는 숨기고, 세 자리·소수점·칸 떠남 뒤에만', () => {
  assert.equal(rangeWarningReady('', true), false)
  assert.equal(rangeWarningReady('1', false), false)
  assert.equal(rangeWarningReady('17', false), false)
  assert.equal(rangeWarningReady('17', true), true)
  assert.equal(rangeWarningReady('1.7', false), true)
  assert.equal(rangeWarningReady('175', false), true)
  // 경고 자체는 계산 함수가 정한다
  assert.ok(calcHeightRank('M', '20-24', '17')!.warning)
  assert.equal(calcHeightRank('M', '20-24', '175')!.warning, null)
})

test('연령대 안내 문구용: 가장 큰 구간은 남녀 모두 35~39세, 마지막은 60~69세', () => {
  assert.equal(tallestBand('M').id, '35-39')
  assert.equal(tallestBand('F').id, '35-39')
  assert.equal(oldestBand('M').id, '60-69')
  assert.equal((tallestBand('M').mean - oldestBand('M').mean).toFixed(1), '7.2')
})

test('lib/krBodySize: 자녀 키 예측이 쓰는 20~24세 평균(남 175.0 · 여 161.8)', () => {
  assert.equal(youngAdultMean('M'), 174.99)
  assert.equal(youngAdultMean('F'), 161.78)
  assert.equal(Math.round(youngAdultMean('M') * 10) / 10, 175)
  assert.equal(Math.round(youngAdultMean('F') * 10) / 10, 161.8)
})
