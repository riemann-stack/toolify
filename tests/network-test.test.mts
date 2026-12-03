/* 인터넷 회선 진단 — 통계·등급·응답 점수·판정·다운로드 속도·Edge 위치(app/tools/dev/network-test/networkTestUtils.ts)
   기대값은 손계산. 2026-12 리뷰에서 고친 것:
   - P95가 n=20에서 최댓값이 되던 문제(최근접 순위 → 19번째 값), 짝수 개 중앙값(가운데 두 값의 평균)
   - '보통' 등급인데 '티켓팅에 적합'이라고 하던 판정 — 판정은 등급과 같은 경계
   - 다운로드가 점수의 30%를 차지하던 것 — 응답 점수에서 뺐다
   - 점수와 판정이 따로 놀던 것('좋음'인데 48점) — 점수는 가장 약한 항목, 판정 구간 안
   - 다운로드 속도는 TCP가 속도를 올리는 앞 절반을 빼고 뒤 절반으로 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcStats, rateLatency, rateJitter, rateSpeed, gradeTableRows, responseScore, componentScores, verdictFor,
  downloadMbps, parsePop, edgeLabel, READY, SLOW_MS, SCORE_BANDS,
} from '../app/tools/dev/network-test/networkTestUtils'

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const range = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i))

describe('통계 — 중앙값·P95·지터·실패율', () => {
  test('n=20(10..29ms): 중앙값 = (19+20)/2, P95 = 19번째 값 28(최댓값 29가 아님)', () => {
    const st = calcStats(range(20, i => 10 + i), 20)
    assert.equal(st.min, 10)
    assert.equal(st.max, 29)
    assert.equal(st.median, 19.5)
    assert.equal(st.p95, 28)
    near(st.avg, 19.5)
    assert.equal(st.jitter, 1)
    assert.equal(st.loss, 0)
    assert.equal(st.failed, 0)
  })
  test('홀수 개는 가운데 값', () => {
    assert.equal(calcStats([30, 10, 20], 3).median, 20)
  })
  test('해설의 지터 예시 20·24·21·35ms → (4+3+14)/3 = 7.0', () => {
    near(calcStats([20, 24, 21, 35], 4).jitter, 7)
  })
  test('지터는 측정 순서 기준(정렬 전) — 같은 값이라도 순서가 다르면 다르다', () => {
    near(calcStats([10, 30, 10, 30], 4).jitter, 20)
    near(calcStats([10, 10, 30, 30], 4).jitter, 20 / 3)
  })
  test('20번 중 2번 실패 → 실패 2, 실패율 10%', () => {
    const st = calcStats(range(18, () => 25), 20)
    assert.equal(st.failed, 2)
    near(st.loss, 0.1)
  })
  test('모두 실패하면 0으로 채우고 실패율 100%', () => {
    const st = calcStats([], 20)
    assert.equal(st.samples.length, 0)
    assert.equal(st.loss, 1)
    assert.equal(st.p95, 0)
  })
  test('P95 최근접 순위 — n=1·n=10', () => {
    assert.equal(calcStats([42], 1).p95, 42)
    assert.equal(calcStats(range(10, i => i + 1), 10).p95, 10)  // ceil(9.5)=10번째
  })
})

describe('등급 — 경계값과 색(시맨틱 토큰 3개)', () => {
  test('최소 핑: 19.9 매우 좋음 · 20 좋음 · 50 보통 · 100 느림 · 200 매우 느림', () => {
    assert.deepEqual([19.9, 20, 49.9, 50, 99.9, 100, 199.9, 200].map(v => rateLatency(v).label),
      ['매우 좋음', '좋음', '좋음', '보통', '보통', '느림', '느림', '매우 느림'])
    assert.deepEqual([10, 30, 70, 150, 300].map(v => rateLatency(v).tone), ['success', 'success', 'warning', 'danger', 'danger'])
  })
  test('지터: 5 안정 · 15 약간 불안정 · 30 매우 불안정', () => {
    assert.deepEqual([4.9, 5, 14.9, 15, 29.9, 30].map(v => rateJitter(v).label),
      ['매우 안정', '안정', '안정', '약간 불안정', '약간 불안정', '매우 불안정'])
  })
  test('다운로드: 100·50·20·5Mbps 경계', () => {
    assert.deepEqual([100, 99.9, 50, 20, 19.9, 5, 4.9, 0].map(v => rateSpeed(v).label),
      ['매우 빠름', '빠름', '빠름', '보통', '느림', '느림', '매우 느림', '매우 느림'])
  })
  test('해설 등급표 행은 같은 경계에서 만든다', () => {
    assert.deepEqual(gradeTableRows(), [
      ['매우 좋음', '20ms 미만', '5ms 미만 (매우 안정)', '100Mbps 이상'],
      ['좋음', '20~50ms', '5~15ms (안정)', '50~100Mbps'],
      ['보통', '50~100ms', '15~30ms (약간 불안정)', '20~50Mbps'],
      ['느림', '100~200ms', '—', '5~20Mbps'],
      ['매우 느림', '200ms 이상', '30ms 이상 (매우 불안정)', '5Mbps 미만'],
    ])
  })
})

describe('응답 점수 — 가장 약한 항목, 판정 구간 안(좋음 70~100 · 보통 40~69 · 점검 0~39), 다운로드 없음', () => {
  const st = (min: number, jitter: number, failed = 0, attempts = 20) =>
    ({ min, jitter, failed, attempts, loss: attempts ? failed / attempts : 0 })
  test('핑 12·지터 3·실패 0 → 핑 92.8 · 지터 94 · 실패 100 → 93점(좋음)', () => {
    const r = responseScore(st(12, 3))
    near(r.lat, 92.8)
    assert.equal(r.jit, 94)
    assert.equal(r.fail, 100)
    assert.equal(r.total, 93)
    assert.equal(r.level, 'good')
  })
  test('핑 38·지터 22 → 지터 점수 56이 가장 약함 → 56점(보통)', () => {
    const r = responseScore(st(38, 22))
    assert.equal(r.total, 56)
    assert.equal(r.level, 'fair')
  })
  test('실패 점수: 20번 중 1번 60 · 2번 45 · 3번 30', () => {
    near(responseScore(st(10, 1, 1)).fail, 60, 1e-9)
    near(responseScore(st(10, 1, 2)).fail, 45, 1e-9)
    near(responseScore(st(10, 1, 3)).fail, 30, 1e-9)
    assert.equal(responseScore(st(10, 1, 3)).total, 30)
    assert.equal(responseScore(st(10, 1, 3)).level, 'poor')
  })
  test('경계: 최소 핑 정확히 50ms는 핑 점수 70이지만 판정이 보통이라 69점, 100ms는 40 → 점검 39점', () => {
    assert.equal(componentScores(50, 0, 0, 0).lat, 70)
    assert.equal(responseScore(st(50, 1)).total, 69)
    assert.equal(responseScore(st(100, 1)).total, 39)
    assert.equal(responseScore(st(49.9, 1)).total, 70)
  })
  test('지터 경계: 15ms → 69점(보통), 30ms → 39점(점검)', () => {
    assert.equal(responseScore(st(10, 15)).total, 69)
    assert.equal(responseScore(st(10, 30)).total, 39)
  })
  test('요청이 많아 실패 1번의 비율이 작아도(100번 중 1번) 좋음 구간으로 올라가지 않는다', () => {
    const r = responseScore(st(10, 1, 1, 100))
    near(r.fail, 72, 1e-9)
    assert.equal(r.level, 'fair')
    assert.equal(r.total, 69)
  })
  test('점수와 판정은 어느 값에서도 어긋나지 않는다(격자 전수)', () => {
    for (let min = 0; min <= 260; min += 2.5) for (let j = 0; j <= 60; j += 1.5) for (let f = 0; f <= 6; f++) {
      const x = st(min, j, f)
      const r = responseScore(x)
      const [lo, hi] = SCORE_BANDS[verdictFor(x).level]
      assert.ok(r.total >= lo && r.total <= hi, `${min}/${j}/${f} → ${r.total}`)
    }
  })
  test('0 아래·100 위로 가지 않는다', () => {
    assert.equal(responseScore(st(400, 90, 20)).total, 0)
    assert.equal(responseScore(st(0, 0)).total, 100)
  })
})

describe('판정 — 등급과 같은 경계', () => {
  const st = (min: number, jitter: number, failed = 0) => {
    const samples = range(20 - failed, i => min + (i % 2 ? jitter : 0))
    return calcStats(samples, 20)
  }
  test(`'좋음'은 최소 핑 ${READY.minMs}ms 미만 + 지터 ${READY.jitterMs}ms 미만 + 실패 0일 때만`, () => {
    assert.equal(verdictFor(st(30, 4)).level, 'good')
    assert.equal(verdictFor(st(30, 4)).recs.length, 0)
  })
  test("리뷰 사례: 최소 핑 58ms('보통')·지터 '안정'은 '좋음'이 아니다", () => {
    const v = verdictFor(st(58, 4))
    assert.equal(rateLatency(58).label, '보통')
    assert.equal(v.level, 'fair')
    assert.match(v.recs[0], /50ms 이상/)
  })
  test('실패 1번이면 핑·지터가 좋아도 좋음이 아니다', () => {
    const v = verdictFor(st(20, 2, 1))
    assert.equal(v.level, 'fair')
    assert.ok(v.recs.some(r => r.includes('20번 중 1번')))
  })
  test(`최소 핑 ${SLOW_MS}ms 이상·지터 30ms 이상·실패 10% 초과는 '점검'`, () => {
    assert.equal(verdictFor(st(120, 4)).level, 'poor')
    assert.equal(verdictFor(st(20, 30)).level, 'poor')
    assert.equal(verdictFor(st(20, 2, 3)).level, 'poor')
    assert.equal(verdictFor(st(20, 2, 2)).level, 'fair')  // 정확히 10%는 아직 '보통'
  })
  test("지터 안내는 넘은 경계를 말한다(15ms 이상 / '점검'이면 30ms 이상)", () => {
    assert.ok(verdictFor(st(20, 20)).recs.some(r => r.startsWith('지터가 15ms 이상')))
    assert.ok(verdictFor(st(20, 40)).recs.some(r => r.startsWith('지터가 30ms 이상')))
  })
})

describe('다운로드 속도 — 뒤 절반 기준', () => {
  test('1MB를 0.5초에 다 받고 절반 이후 0.2초 → 뒤 절반 500,000B/0.2s = 20Mbps', () => {
    const r = downloadMbps({ size: 1_000_000, durMs: 500, sizeHalf: 500_000, tailMs: 200 })
    assert.equal(r.method, 'tail')
    near(r.mbps, 20)
  })
  test('뒤 절반이 50ms보다 짧으면 전체로: 1MB/40ms = 200Mbps', () => {
    const r = downloadMbps({ size: 1_000_000, durMs: 40, sizeHalf: 500_000, tailMs: 20 })
    assert.equal(r.method, 'whole')
    near(r.mbps, 200)
  })
  test('절반을 못 넘긴 부분 수신(시간 초과)은 전체 평균', () => {
    const r = downloadMbps({ size: 300_000, durMs: 30_000, sizeHalf: 0, tailMs: 0 })
    assert.equal(r.method, 'whole')
    near(r.mbps, 0.08)
  })
})

describe('응답한 Edge 위치 — x-vercel-id 첫 칸', () => {
  test('icn1·hnd1·kix1은 도시 이름, 나머지는 코드 그대로', () => {
    assert.deepEqual(parsePop('icn1::iad1::abcd-1700000000000-0123456789ab'), { code: 'icn1', name: '서울' })
    assert.deepEqual(parsePop('hnd1::xyz'), { code: 'hnd1', name: '도쿄' })
    assert.deepEqual(parsePop('KIX1::x'), { code: 'kix1', name: '오사카' })
    assert.deepEqual(parsePop('cle1::x'), { code: 'cle1', name: null })
  })
  test('없거나 이상한 값은 null → "youtil 서버(Edge)"', () => {
    assert.equal(parsePop(null), null)
    assert.equal(parsePop(''), null)
    assert.equal(parsePop('<script>'), null)
    assert.equal(edgeLabel(null), 'youtil 서버(Edge)')
    assert.equal(edgeLabel({ code: 'icn1', name: '서울' }), 'youtil 서버(Edge·서울)')
    assert.equal(edgeLabel({ code: 'cle1', name: null }), 'youtil 서버(Edge cle1)')
  })
})
