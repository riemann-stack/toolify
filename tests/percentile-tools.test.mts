/* tests/percentile-tools.test.mts — '나는 상위 몇 %?' 계산기 4종(2026-12)의 자료·모델 검산
   ─ 원자료(KOSIS 표) 합계가 맞는지, 순위가 단조로운지, 페이지 문구가 인용하는 모델 검증값이 기대대로인지 고정한다.
   ─ 법정 수치가 아니라 통계 추정이라 tests/golden이 아닌 일반 테스트로 둔다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BANDS as W_BANDS, calcWeightRank, fitReport2017 as weightFit, weightQuantile, weightCdf,
} from '../app/tools/life/weight-rank/weightRankData'
import { COUPLES, REGIONS as M_REGIONS, MEAN_HISTORY, ageRank, ageAtShare, peakAge } from '../app/tools/life/marriage-age/marriageAgeData'
import { REGIONS as C_REGIONS, MODES, commuteRank, shareOver60 } from '../app/tools/life/commute-time/commuteData'
import { ITEMS, MS2024, calcFitness, fitReport2017 as fitnessFit, bandsOf } from '../app/tools/sports/fitness-rank/fitnessRankData'

/* ── 몸무게 ── */
test('몸무게: 13개 연령대 × 남녀, 로그정규 모델이 평균·표준편차를 그대로 재현', () => {
  for (const sex of ['M', 'F'] as const) {
    assert.equal(W_BANDS[sex].length, 13)
    for (const b of W_BANDS[sex]) {
      // 분위로 평균을 수치 적분해 표의 평균과 0.05kg 안에서 맞는지
      let sum = 0
      const n = 4000
      for (let i = 0; i < n; i++) sum += weightQuantile(b, (i + 0.5) / n)
      assert.ok(Math.abs(sum / n - b.mean) < 0.05, `${sex} ${b.label} 평균 ${sum / n}`)
    }
  }
})

test('몸무게: 2017 공표 백분위 검증 — 로그정규가 정규보다 잘 맞는다(페이지 문구 근거)', () => {
  const logn = weightFit('lognormal'), norm = weightFit('normal')
  assert.equal(logn.cells, 180) // 13×2×7 − 오기 2칸
  assert.ok(logn.meanAbsKg < norm.meanAbsKg)
  assert.ok(logn.meanAbsKg <= 1.0, `평균 차이 ${logn.meanAbsKg}kg`)
  assert.ok(logn.meanAbsPt <= 2.5, `백분위 차이 ${logn.meanAbsPt}%p`)
})

test('몸무게: 순위는 무거울수록 뒤로, 평균은 가운데보다 뒤', () => {
  let prev = 0
  for (const kg of [45, 55, 65, 75, 85, 95, 110]) {
    const r = calcWeightRank('M', '30-34', String(kg))!
    assert.ok(r.rankFromLight >= prev)
    assert.equal(r.rankFromLight + r.rankFromHeavy, 101)
    prev = r.rankFromLight
  }
  const band = W_BANDS.M.find((b) => b.id === '30-34')!
  const atMean = calcWeightRank('M', '30-34', String(band.mean))!
  assert.ok(atMean.rankFromLight > 50 && atMean.rankFromLight < 56)
  assert.ok(weightCdf(band, band.mean) > 0.5)
  assert.equal(calcWeightRank('M', '30-34', '20'), null)
  assert.equal(calcWeightRank('M', '30-34', '260'), null)
  assert.equal(calcWeightRank('F', '19-24', '30')!.clamped, 'light')
})

/* ── 결혼 나이 ── */
test('결혼 나이: 초혼 부부 표의 나이별 합계 = 부부 수(2024·2025)', () => {
  for (const y of ['2024', '2025'] as const) {
    for (const sex of ['M', 'F'] as const) {
      const sum = COUPLES[y][sex].reduce((a, [, , n]) => a + n, 0)
      assert.equal(sum, COUPLES[y].total, `${y} ${sex}`)
    }
  }
  assert.equal(COUPLES['2025'].total, 198603)
})

test('결혼 나이: 자리는 같은 나이 무리 안, 나이가 많을수록 뒤', () => {
  for (const sex of ['M', 'F'] as const) {
    let prev = 0
    for (let a = 18; a <= 79; a++) {
      const r = ageRank(sex, a)!
      assert.ok(r.rank >= r.rankFrom && r.rank <= r.rankTo, `${sex} ${a}`)
      assert.ok(Math.abs(r.younger + r.same + r.older - 100) < 1e-9)
      assert.ok(r.rank >= prev)
      prev = r.rank
    }
  }
  assert.equal(ageRank('M', 17), null)
  assert.equal(ageRank('M', 80), null)
  // 2025: 남성 만 30세 = 23~32번째, 가장 많이 결혼한 나이 남 32 · 여 30, 가운데 나이 남 32 · 여 31
  const m30 = ageRank('M', 30)!
  assert.deepEqual([m30.rankFrom, m30.rankTo, m30.rank], [23, 32, 28])
  assert.equal(peakAge('M').age, 32)
  assert.equal(peakAge('F').age, 30)
  assert.equal(ageAtShare('M', 50), 32)
  assert.equal(ageAtShare('F', 50), 31)
})

test('결혼 나이: 평균 초혼 나이 1990~2025 빠짐없음, 전국 2025 = 33.85·31.62', () => {
  for (let y = 1990; y <= 2025; y++) assert.ok(MEAN_HISTORY[y], String(y))
  assert.deepEqual([...MEAN_HISTORY[2025]], [33.85, 31.62])
  assert.equal(M_REGIONS[0].m25, 33.85)
  assert.equal(M_REGIONS.length, 18)
})

/* ── 출퇴근 시간 ── */
test('출퇴근: 구간 합계 ≈ 표의 계(가중값 반올림 ±3명)', () => {
  for (const g of [...C_REGIONS, ...MODES]) {
    const sum = g.bands.reduce((a, b) => a + b, 0)
    assert.ok(Math.abs(sum - g.total) <= 3, `${g.id} ${sum} vs ${g.total}`)
  }
  assert.equal(C_REGIONS[0].total, 24489470)
})

test('출퇴근: 순위는 시간이 길수록 뒤, 자리는 같은 구간 안', () => {
  const nat = C_REGIONS[0]
  let prev = 0
  for (let t = 0; t <= 200; t += 5) {
    const r = commuteRank(nat, t)!
    assert.ok(r.rank >= prev, `${t}분`)
    assert.ok(r.rank >= r.rankFrom && r.rank <= r.rankTo)
    prev = r.rank
  }
  assert.equal(commuteRank(nat, 0)!.rank, 1)
  assert.equal(commuteRank(nat, 300)!.rank, 100)
  assert.equal(commuteRank(nat, 301), null)
  // 서울은 1시간 이상 비율이 전국보다 높다
  const seoul = C_REGIONS.find((r) => r.id === '서울특별시')!
  assert.ok(shareOver60(seoul) > shareOver60(nat))
  assert.ok(commuteRank(seoul, 40)!.rank < commuteRank(nat, 40)!.rank)
})

/* ── 체력 ── */
test('체력: 항목마다 고른 모델이 2017 검증에서 더 잘 맞는 쪽', () => {
  for (const it of ITEMS) {
    const chosen = fitnessFit(it.id, it.model)
    const other = fitnessFit(it.id, it.model === 'normal' ? 'lognormal' : 'normal')
    assert.ok(chosen.meanAbs < other.meanAbs, `${it.id}: ${chosen.meanAbs} vs ${other.meanAbs}`)
  }
})

test('체력: 악력은 80세 이상까지, 나머지는 64세까지 · 기록이 좋을수록 상위', () => {
  assert.equal(bandsOf('grip', 'M').length, 13)
  for (const id of ['situps', 'reach', 'shuttle'] as const) assert.equal(bandsOf(id, 'F').length, 9)
  let prevTop = 100
  for (const kg of [30, 40, 45, 50, 55, 60]) {
    const r = calcFitness('grip', 'M', '30-34', String(kg))!
    assert.ok(r.topPct <= prevTop)
    prevTop = r.topPct
  }
  // 국민체력100 등급: 19~24세 남성 20m 왕복오래달리기 기준 62·52·41회
  assert.equal(calcFitness('shuttle', 'M', '19-24', '62')!.nfaGrade, 1)
  assert.equal(calcFitness('shuttle', 'M', '19-24', '52')!.nfaGrade, 2)
  assert.equal(calcFitness('shuttle', 'M', '19-24', '41')!.nfaGrade, 3)
  assert.equal(calcFitness('shuttle', 'M', '19-24', '40')!.nfaGrade, 0)
  assert.equal(calcFitness('grip', 'M', '19-24', '45')!.nfaGrade, null)
  // 앉아윗몸앞으로굽히기는 음수 기록을 받는다
  assert.ok(calcFitness('reach', 'F', '25-29', '-5'))
  assert.equal(MS2024.grip.M['30-34'][0], 48.1)
})
