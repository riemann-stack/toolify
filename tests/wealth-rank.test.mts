/* 자산 순위 계산기(app/tools/finance/wealth-rank) 회귀 테스트 (node:test) — 실행: npx tsx --test tests/wealth-rank.test.mts
   근거
   - 입력: 옛 parseNum은 숫자 아닌 글자를 지우고 읽어 '5억'을 5(만원), '3억5천'을 35, '1.5억'을 1.5로 계산했다(실사이트 확인, 2026-12).
   - 분포 앵커: 「2025년 가계금융복지조사」 중앙값 2억 3,860만·3억 미만 57.0%·10억 이상 11.8%,
     NH투자증권 100세시대연구소 2025년 조사 분석 상위 1% 34억 8,000만·0.5% 47억 4,000만·0.1% 97억 1,000만(2026-04 보도),
     연령대별 상위 1% 39세 이하 13억 1,000만·40대 32억·50대 34억 5,000만·60세 이상 44억 9,000만(2026-06 보도).
   - 표기: '상위 N%'는 올림 — 진입선에 못 미치면 'N%'가 진입선보다 커야 '상위 10%까지 ○원 더'와 어긋나지 않는다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  NATIONAL, GLOBAL, AGE_GROUPS, REGIONS, SIDO_COUNT, NATIONAL_MEAN, NATIONAL_MEDIAN, SURVEY, NH_TOP_CUTS, QUINTILE_TOTAL, TOP_FLOOR,
  parseManwon, groupCurve, computeRank, topLabel, valueFromPercentile, percentileFromValue,
  type Point, type Mode,
} from '../app/tools/finance/wealth-rank/wealthData'

const increasing = (pts: Point[]) => pts.every((pt, i) => i === 0 || (pt.p > pts[i - 1].p && pt.v > pts[i - 1].v))

describe('입력 읽기 parseManwon — 만원 단위', () => {
  const cases: [string, number | null][] = [
    ['5억', 50_000], ['5억 3천', 53_000], ['5억3000', 53_000], ['3억5천만', 35_000], ['3억 5천만 원', 35_000], ['1.5억', 15_000],
    ['47144', 47_144], ['47,144', 47_144], ['4억 7144', 47_144], ['4억 7,144만원', 47_144], ['500만', 500], ['2천만', 2_000], ['2천', 2_000],
    ['1억2천500', 12_500], ['1억 2천5백', 12_500], ['5백만', 500], ['3천5백', 3_500], ['1억원', 10_000], ['10억', 100_000], ['0.5억', 5_000],
    ['-1억', -10_000], ['−3천', -3_000], ['1조', 100_000_000], ['0', 0],
    ['', null], ['   ', null], ['-', null], ['만', null], ['abc', null], ['1e3', null], ['5억5억', null], ['억', null], ['1.2.3', null], ['3천5억', null],
  ]
  for (const [input, expected] of cases) {
    test(`${JSON.stringify(input)} → ${expected}`, () => assert.equal(parseManwon(input), expected))
  }
  test('옛 버그 재현 금지 — 프리셋처럼 쓴 \'5억\'은 5만원이 아니다', () => {
    assert.notEqual(parseManwon('5억'), 5)
    assert.equal(computeRank('nation', parseManwon('5억') ?? 0).topPercent, computeRank('nation', 50_000).topPercent)
  })
})

describe('분포 앵커', () => {
  test('전국·세계 앵커는 백분위와 값 모두 단조 증가', () => {
    assert.ok(increasing(NATIONAL), 'NATIONAL')
    assert.ok(increasing(GLOBAL), 'GLOBAL')
  })
  test('조사 실측값이 앵커와 같은 곳에서 나온다(SURVEY 한 곳)', () => {
    assert.equal(NATIONAL_MEAN, SURVEY.mean)
    assert.equal(NATIONAL_MEDIAN, SURVEY.median)
    assert.equal(valueFromPercentile(NATIONAL, 50), SURVEY.median)
    assert.equal(valueFromPercentile(NATIONAL, SURVEY.shareUnder3eok), 30_000)
    assert.ok(Math.abs(percentileFromValue(NATIONAL, 100_000) - (100 - SURVEY.share10eok)) < 1e-9)
    assert.equal(QUINTILE_TOTAL.net, SURVEY.mean)
    assert.equal(SURVEY.debtFinancial + SURVEY.debtLease, SURVEY.debt)
  })
  test('추정점을 넣은 곡선의 평균·지니가 조사값과 크게 어긋나지 않는다(가이드의 \'대략 맞춘 추정점\')', () => {
    // 선형 보간 분위함수 v(p)를 잘게 나눠 평균 = ∫v dp, 지니 = 1 − 2∫L(p)dp (L: 로렌츠 곡선)
    const N = 100_000
    const vs = Array.from({ length: N }, (_, i) => valueFromPercentile(NATIONAL, ((i + 0.5) / N) * 100))
    const mean = vs.reduce((a, b) => a + b, 0) / N
    let cum = 0
    let area = 0
    for (const v of vs) {
      const prev = cum
      cum += v / (mean * N)
      area += (prev + cum) / 2 / N
    }
    const gini = 1 - 2 * area
    assert.ok(Math.abs(mean / SURVEY.mean - 1) < 0.05, `곡선 평균 ${Math.round(mean)} vs 조사 ${SURVEY.mean}`)
    assert.ok(Math.abs(gini - SURVEY.gini) < 0.02, `곡선 지니 ${gini.toFixed(3)} vs 조사 ${SURVEY.gini}`)
  })
  test('상위 컷은 NH 2025년 조사 분석값', () => {
    assert.equal(valueFromPercentile(NATIONAL, 99), 348_000)
    assert.equal(valueFromPercentile(NATIONAL, 99.5), 474_000)
    assert.equal(valueFromPercentile(NATIONAL, 99.9), 971_000)
    assert.equal(NH_TOP_CUTS.top1, 348_000)
  })
  test('그룹 곡선(시·도·연령대)도 단조 증가', () => {
    for (const g of [...AGE_GROUPS, ...REGIONS]) assert.ok(increasing(groupCurve(g)), g.id)
  })
  test('연령대 상위 1% 진입선 = NH 분석값, p95 < top1 < p99.9', () => {
    const expected: Record<string, number> = { u39: 131_000, '40s': 320_000, '50s': 345_000, '60p': 449_000 }
    for (const g of AGE_GROUPS) {
      assert.equal(g.top1, expected[g.id], g.id)
      const scaled = NATIONAL.map((pt) => ({ p: pt.p, v: pt.v * (g.mean / NATIONAL_MEAN) }))
      assert.ok(valueFromPercentile(scaled, 95) < (g.top1 ?? 0) && (g.top1 ?? 0) < valueFromPercentile(scaled, 99.9), g.id)
      assert.equal(computeRank('age', 0, g.id).top1, g.top1)
    }
  })
  test('시·도는 보도로 확인한 곳만(real), id 중복 없음', () => {
    assert.ok(REGIONS.every((g) => g.real))
    assert.equal(new Set(REGIONS.map((g) => g.id)).size, REGIONS.length)
    assert.ok(REGIONS.length <= SIDO_COUNT)
    assert.equal(REGIONS.find((g) => g.id === 'busan')?.mean, 36_840)
  })
})

describe('순위 계산', () => {
  test('중앙값 → 상위 50%', () => {
    const r = computeRank('nation', SURVEY.median)
    assert.equal(r.topPercent, 50)
    assert.equal(r.percentile, 50)
  })
  test(`10억 → 상위 ${SURVEY.share10eok}% 안(올림 표기 ${Math.ceil(SURVEY.share10eok)}%)`, () => {
    const r = computeRank('nation', 100_000)
    assert.equal(r.topPercent, Math.ceil(SURVEY.share10eok))
    assert.equal(r.decile, 9)
  })
  test('진입선 바로 아래는 \'상위 10%\'·\'10분위\'가 아니다 — 문구가 \'○원 더\'와 맞는다', () => {
    const top10 = computeRank('nation', 0).top10
    const below = computeRank('nation', top10 - 1)
    assert.ok(below.topPercent > 10, String(below.topPercent))
    assert.equal(below.decile, 9)
    assert.ok(below.toTop10 > 0)
    const at = computeRank('nation', top10)
    assert.equal(at.topPercent, 10)
    assert.equal(at.decile, 10)
    assert.ok(at.toTop10 <= 0)
    const top1 = computeRank('nation', 0).top1
    assert.ok(computeRank('nation', top1 - 1_000).topPercent > 1)
    assert.equal(computeRank('nation', top1).topPercent, 1)
  })
  test('모든 기준에서 \'상위 N%\' 표기와 진입선 문구가 서로 어긋나지 않는다', () => {
    const groups: [Mode, string | undefined][] = [
      ['nation', undefined], ['world', undefined],
      ...AGE_GROUPS.map((g) => ['age', g.id] as [Mode, string]),
      ...REGIONS.map((g) => ['region', g.id] as [Mode, string]),
    ]
    for (const [mode, id] of groups) {
      for (let v = -5_000; v <= 3_000_000; v = v < 1_000 ? v + 500 : Math.round(v * 1.07)) {
        const r = computeRank(mode, v, id)
        assert.equal(r.topPercent <= 10, r.toTop10 <= 0, `${mode} ${id ?? ''} ${v}: 상위 ${r.topPercent}% · toTop10 ${r.toTop10}`)
        assert.equal(r.topPercent <= 1, r.toTop1 <= 0, `${mode} ${id ?? ''} ${v}: 상위 ${r.topPercent}% · toTop1 ${r.toTop1}`)
        assert.ok(r.decile >= 1 && r.decile <= 10)
        assert.equal(r.decile, Math.max(1, Math.min(10, 11 - Math.ceil(r.topPercent / 10))))
      }
    }
  })
  test('상위 0.1% 컷 위는 \'상위 0.1% 이내\'로만 — 근거 없는 천장 끝점의 0.0x%를 말하지 않는다', () => {
    const r = computeRank('nation', 2_000_000)
    assert.equal(r.beyond, true)
    assert.equal(r.topPercent, TOP_FLOOR)
    assert.equal(topLabel(r), '0.1% 이내')
    assert.equal(r.percentile, 99.9)
    const atCut = computeRank('nation', NH_TOP_CUTS.top01)
    assert.equal(atCut.beyond, false)
    assert.equal(topLabel(atCut), '0.1%')
  })
  test('바닥 끝점 아래는 상위 100%·1분위', () => {
    const r = computeRank('nation', -10_000)
    assert.equal(r.topPercent, 100)
    assert.equal(r.decile, 1)
  })
  test('시·도·연령대는 추정 표시, 전국은 아님', () => {
    assert.equal(computeRank('nation', 30_000).isEstimate, false)
    assert.equal(computeRank('region', 30_000, 'seoul').isEstimate, true)
    assert.equal(computeRank('age', 30_000, '40s').basisLabel, '40대 가구')
  })
})

describe('문구에 조사 연도·숫자를 손으로 치지 않는다(다음 조사 때 wealthData 한 파일만 고치게)', () => {
  const dir = new URL('../app/tools/finance/wealth-rank/', import.meta.url)
  for (const f of ['page.tsx', 'WealthRankClient.tsx']) {
    test(f, () => {
      const src = readFileSync(new URL(f, dir), 'utf8')
      const y = String(SURVEY.year)
      for (const bad of [`${y}년 가계금융복지조사`, `${y} 가계금융복지조사`, `${y}년 조사`, `${y}년 3월`, '4억 7,144', '2억 3,860', '순자산 음수 가구 3.0%']) {
        assert.ok(!src.includes(bad), `${f}에 '${bad}'`)
      }
    })
  }
})
