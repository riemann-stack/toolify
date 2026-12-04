/* ──────────────────────────────────────────────────────
   인터넷 회선 진단 — 통계·등급·응답 점수·판정·다운로드 속도 계산(순수 함수)
   NetworkTestClient(화면)와 page.tsx(해설 표·예시)가 같은 값을 쓰고, tests/network-test.test.mts가 검산한다(2026-12).
   ─ 판정·점수는 핑·지터·요청 실패율만 쓴다. 다운로드 속도·사이트 연결 상태는 참고로만 보여 준다.
   ────────────────────────────────────────────────────── */

import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { decParam, intParam, roundTo, type ShareSpec } from '@/lib/shareSpec'

/** 응답 시간 요청 수(워밍업 1번은 따로) */
export const PING_COUNT = 20

/* 사이트 연결 상태(참고) 대상 — 화면과 해설이 같이 쓴다
   - 멜론티켓은 ticket.melon.com(www.melon.com은 음악 사이트) — 2026-12 확인.
   - 인터파크 티켓은 2025년 'NOL 티켓'으로 이름이 바뀌었다(byline.network 2025-03-07). 새 주소는 확인하지 못해 옛 주소 그대로 둔다.
   - KBO 티켓(tickets.koreabaseball.com)은 Edge에서 연결되지 않아(2026-12 리뷰) 뺐다. */
export const SITE_TARGETS = [
  { url: 'https://ticket.interpark.com', label: 'NOL 티켓(옛 인터파크 티켓)', short: 'NOL 티켓' },
  { url: 'https://ticket.yes24.com',     label: '예스24 티켓',               short: '예스24 티켓' },
  { url: 'https://ticket.melon.com',     label: '멜론티켓',                  short: '멜론티켓' },
  { url: 'https://www.ticketlink.co.kr', label: '티켓링크',                  short: '티켓링크' },
  { url: 'https://www.google.com',       label: 'Google(비교용)',            short: 'Google' },
] as const

export interface LatencyStats {
  samples: number[]  // 성공한 요청의 왕복 시간(ms), 측정 순서대로
  attempts: number   // 보낸 요청 수(워밍업 제외)
  failed: number     // 실패·시간 초과·HTTP 오류
  min: number
  median: number
  avg: number
  p95: number
  max: number
  jitter: number     // 이웃한 두 측정값 차이(절댓값)의 평균 — RFC 3550 지터의 단순 평균판
  loss: number       // 요청 실패율 0~1 (패킷 손실이 아니라 HTTP 요청이 실패한 비율)
}

/** 20개 안팎의 짧은 표본 통계. 중앙값은 짝수 개면 가운데 두 값의 평균, P95는 최근접 순위(n=20이면 19번째 값) */
export function calcStats(samples: number[], attempts: number): LatencyStats {
  const sorted = [...samples].sort((a, b) => a - b)
  const n = sorted.length
  const failed = Math.max(0, attempts - n)
  const loss = attempts > 0 ? failed / attempts : 0
  if (n === 0) return { samples, attempts, failed, min: 0, median: 0, avg: 0, p95: 0, max: 0, jitter: 0, loss }
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2
  const p95 = sorted[Math.ceil(n * 0.95) - 1]
  const avg = sorted.reduce((a, b) => a + b, 0) / n
  let diffSum = 0
  for (let i = 1; i < n; i++) diffSum += Math.abs(samples[i] - samples[i - 1])
  const jitter = n > 1 ? diffSum / (n - 1) : 0
  return { samples, attempts, failed, min: sorted[0], median, avg, p95, max: sorted[n - 1], jitter, loss }
}

/* ─── 등급 ─── 색은 시맨틱 토큰 3개(--success·--warning·--danger)만, 사이 등급은 글자로 가른다 */
export type Tone = 'success' | 'warning' | 'danger'
export interface Grade { label: string; tone: Tone; desc: string }
interface Step extends Grade { limit: number }

/** 최소 핑 — limit 미만이면 그 등급 */
export const LATENCY_STEPS: Step[] = [
  { limit: 20, label: '매우 좋음', tone: 'success', desc: '광랜·5G·우수 Wi-Fi 수준' },
  { limit: 50, label: '좋음', tone: 'success', desc: '일반 광랜·5G 수준' },
  { limit: 100, label: '보통', tone: 'warning', desc: 'LTE·Wi-Fi 5GHz 수준' },
  { limit: 200, label: '느림', tone: 'danger', desc: '혼잡한 Wi-Fi·약한 LTE' },
  { limit: Infinity, label: '매우 느림', tone: 'danger', desc: '회선·공유기 점검 필요' },
]
/** 지터 — limit 미만이면 그 등급 */
export const JITTER_STEPS: Step[] = [
  { limit: 5, label: '매우 안정', tone: 'success', desc: '요청마다 거의 같은 시간' },
  { limit: 15, label: '안정', tone: 'success', desc: '일반 사용에 문제없음' },
  { limit: 30, label: '약간 불안정', tone: 'warning', desc: '가끔 늦는 요청이 섞임' },
  { limit: Infinity, label: '매우 불안정', tone: 'danger', desc: 'Wi-Fi 채널·공유기 점검' },
]
/** 다운로드 — limit 이상이면 그 등급(큰 값부터) */
export const SPEED_STEPS: Step[] = [
  { limit: 100, label: '매우 빠름', tone: 'success', desc: '고화질 영상·큰 파일도 여유' },
  { limit: 50, label: '빠름', tone: 'success', desc: '일상 사용에 충분' },
  { limit: 20, label: '보통', tone: 'warning', desc: '웹·영상 스트리밍 가능' },
  { limit: 5, label: '느림', tone: 'danger', desc: '약한 신호·혼잡한 Wi-Fi 의심' },
  { limit: -Infinity, label: '매우 느림', tone: 'danger', desc: '연결 상태 점검 필요' },
]
const pickBelow = (steps: Step[], v: number): Grade => steps.find(s => v < s.limit) ?? steps[steps.length - 1]
const strip = ({ label, tone, desc }: Grade): Grade => ({ label, tone, desc })
export const rateLatency = (minMs: number): Grade => strip(pickBelow(LATENCY_STEPS, minMs))
export const rateJitter = (jitterMs: number): Grade => strip(pickBelow(JITTER_STEPS, jitterMs))
export const rateSpeed = (mbps: number): Grade => strip(SPEED_STEPS.find(s => mbps >= s.limit) ?? SPEED_STEPS[SPEED_STEPS.length - 1])

/** 해설의 등급표 행 — [등급, 최소 핑, 지터, 다운로드]. 경계값은 위 단계표에서 만든다 */
export function gradeTableRows(): string[][] {
  const range = (steps: Step[], i: number, unit: string) => {
    const lo = i === 0 ? null : steps[i - 1].limit
    const hi = steps[i].limit
    if (lo === null) return `${hi}${unit} 미만`
    if (!Number.isFinite(hi)) return `${lo}${unit} 이상`
    return `${lo}~${hi}${unit}`
  }
  const speed = (i: number) => {
    const lo = SPEED_STEPS[i].limit
    if (i === 0) return `${lo}Mbps 이상`
    if (!Number.isFinite(lo)) return `${SPEED_STEPS[i - 1].limit}Mbps 미만`
    return `${lo}~${SPEED_STEPS[i - 1].limit}Mbps`
  }
  // 지터는 4단계라 '느림' 줄은 비운다(핑 5단계와 이름을 맞춘 표)
  const jitterRow = [0, 1, 2, -1, 3]
  return LATENCY_STEPS.map((st, i) => [
    st.label,
    range(LATENCY_STEPS, i, 'ms'),
    jitterRow[i] < 0 ? '—' : `${range(JITTER_STEPS, jitterRow[i], 'ms')} (${JITTER_STEPS[jitterRow[i]].label})`,
    speed(i),
  ])
}

/* ─── 판정 ─── 등급과 어긋나지 않게: '좋음' = 최소 핑 '좋음' 이상 + 지터 '안정' 이상 + 실패 0 */
export const READY = { minMs: LATENCY_STEPS[1].limit, jitterMs: JITTER_STEPS[1].limit } as const   // 50ms · 15ms
export const SLOW_MS = LATENCY_STEPS[2].limit                                                    // 100ms — '느림' 시작
export const UNSTABLE_MS = JITTER_STEPS[2].limit                                                 // 30ms — '매우 불안정' 시작
export const POOR_LOSS = 0.1                                                                     // 실패율 10% 넘으면 '점검'
export type VerdictLevel = 'good' | 'fair' | 'poor'
export interface Verdict { level: VerdictLevel; title: string; recs: string[] }

export function verdictFor(st: Pick<LatencyStats, 'min' | 'jitter' | 'failed' | 'attempts' | 'loss'>): Verdict {
  const recs: string[] = []
  if (st.min >= SLOW_MS) recs.push(`최소 핑이 ${SLOW_MS}ms 이상입니다 — 유선 LAN이나 Wi-Fi 5GHz로 바꿔 다시 재 보세요(2.4GHz Wi-Fi·약한 모바일 신호 의심).`)
  else if (st.min >= READY.minMs) recs.push(`최소 핑이 ${READY.minMs}ms 이상입니다 — 유선 LAN이나 Wi-Fi 5GHz에서 한 번 더 재 보세요.`)
  if (st.jitter >= READY.jitterMs) recs.push(`지터가 ${st.jitter >= UNSTABLE_MS ? UNSTABLE_MS : READY.jitterMs}ms 이상입니다 — Wi-Fi 5GHz로, 공유기 가까이에서, 같은 공유기의 영상·다운로드를 멈추고 다시 재 보세요.`)
  if (st.failed > 0) recs.push(`요청 ${st.attempts}번 중 ${st.failed}번이 실패했습니다 — 유선 LAN으로 바꾸거나 VPN·광고 차단 확장을 끄고 다시 재 보세요.`)
  const ready = st.min < READY.minMs && st.jitter < READY.jitterMs && st.failed === 0
  if (ready) return { level: 'good', title: '티켓팅·수강신청에 쓰기 좋은 회선 상태입니다.', recs }
  const poor = st.min >= SLOW_MS || st.jitter >= UNSTABLE_MS || st.loss > POOR_LOSS
  if (poor) return { level: 'poor', title: '티켓팅 전에 회선을 바꾸거나 점검하는 게 좋습니다.', recs }
  return { level: 'fair', title: '쓸 수는 있지만, 아래 항목을 고치면 티켓팅에 더 유리합니다.', recs }
}
/** 판정 이름(해설 표) */
export const VERDICT_SHORT: Record<VerdictLevel, string> = { good: '좋음', fair: '보통', poor: '점검' }

/* ─── 응답 점수 ─── 가장 약한 항목이 점수를 정한다(티켓팅은 한 번 느리거나 실패한 요청이 문제라서). 다운로드는 넣지 않는다.
   항목 점수는 판정 경계가 70점·40점에 오도록 잡았다(2026-12, 이전: 핑 40%·지터 30%·다운로드 30% 가중 평균이라 '좋음'인데 48점이 나올 수 있었다)
   - 핑 점수   = 100 − 0.6 × 최소 핑(ms)   → 50ms = 70, 100ms = 40
   - 지터 점수 = 100 − 2 × 지터(ms)        → 15ms = 70, 30ms = 40
   - 실패 점수 = 실패 0번이면 100, 있으면 75 − 3 × 실패율(%) → 20번 중 1번(5%) = 60, 2번(10%) = 45, 3번(15%) = 30
   마지막에 판정 구간 안으로 자른다 — 경계값(정확히 50ms 등)과 반올림에서도 숫자와 판정이 어긋나지 않게 */
export const LAT_POINTS_PER_MS = 0.6
export const JITTER_POINTS_PER_MS = 2
export const FAIL_BASE = 75
export const FAIL_POINTS_PER_PCT = 3
export const SCORE_BANDS: Record<VerdictLevel, readonly [number, number]> = { good: [70, 100], fair: [40, 69], poor: [0, 39] }

const clamp100 = (v: number) => Math.max(0, Math.min(100, v))
export function componentScores(minMs: number, jitterMs: number, failed: number, loss: number) {
  return {
    lat: clamp100(100 - LAT_POINTS_PER_MS * minMs),
    jit: clamp100(100 - JITTER_POINTS_PER_MS * jitterMs),
    fail: failed === 0 ? 100 : clamp100(FAIL_BASE - FAIL_POINTS_PER_PCT * loss * 100),
  }
}
export function responseScore(st: Pick<LatencyStats, 'min' | 'jitter' | 'failed' | 'attempts' | 'loss'>) {
  const c = componentScores(st.min, st.jitter, st.failed, st.loss)
  const weakest = Math.min(c.lat, c.jit, c.fail)
  const level = verdictFor(st).level
  const [lo, hi] = SCORE_BANDS[level]
  return { ...c, weakest, level, total: Math.max(lo, Math.min(hi, Math.round(weakest))) }
}

/* ─── 다운로드 속도 ─── 연결 초기(TCP가 속도를 올리는 구간)를 빼려고 뒤 절반으로 계산한다.
   뒤 절반이 50ms보다 짧으면 시계 해상도에 휘둘리므로 전체로 계산(작은 파일·아주 빠른 회선) */
export interface RateInput {
  size: number      // 받은 바이트
  durMs: number     // 응답 헤더 뒤부터 마지막 바이트까지
  sizeHalf: number  // 절반을 넘긴 순간까지 받은 바이트(0 = 못 넘김)
  tailMs: number    // 그 순간부터 마지막 바이트까지
}
export const MIN_TAIL_MS = 50
export function downloadMbps(r: RateInput): { mbps: number; method: 'tail' | 'whole' } {
  if (r.sizeHalf > 0 && r.size > r.sizeHalf && r.tailMs >= MIN_TAIL_MS) {
    return { mbps: ((r.size - r.sizeHalf) * 8) / (r.tailMs / 1000) / 1_000_000, method: 'tail' }
  }
  return { mbps: (r.size * 8) / (Math.max(1, r.durMs) / 1000) / 1_000_000, method: 'whole' }
}

/* ─── 응답한 Edge 위치 ─── x-vercel-id의 첫 칸(요청을 받은 지역 코드, 예: icn1::iad1::…).
   이름은 공항 코드가 분명한 세 곳만 적고, 나머지는 코드를 그대로 보여 준다 */
const POP_NAMES: Record<string, string> = { icn1: '서울', hnd1: '도쿄', kix1: '오사카' }
export function parsePop(vercelId: string | null | undefined): { code: string; name: string | null } | null {
  const code = vercelId?.split('::')[0]?.trim().toLowerCase()
  if (!code || !/^[a-z]{3}\d$/.test(code)) return null
  return { code, name: POP_NAMES[code] ?? null }
}
/** 'youtil 서버(Edge·서울)' · 'youtil 서버(Edge cle1)' · 'youtil 서버(Edge)' */
export function edgeLabel(pop: { code: string; name: string | null } | null): string {
  if (!pop) return 'youtil 서버(Edge)'
  return pop.name ? `youtil 서버(Edge·${pop.name})` : `youtil 서버(Edge ${pop.code})`
}

/* ─── 결과 공유(2026-12, lib/shareSpec) ───
   링크 ?p=12.345&j=1.27&x=1&d=85.3 — 최소 핑·지터(ms, 소수 3자리), 실패한 요청 수(0이면 뺌), 다운로드(Mbps, 참고·없으면 뺌).
   점수·판정은 받은 값으로 다시 계산한다(responseScore). 카드도 링크와 같은 자릿수로 만들어 받은 사람의 화면과 같게.
   받은 사람의 회선 진단은 이 값을 '받은 측정 결과'로만 보여 준다 — 내 회선은 직접 재야 한다. */
export interface NetworkShareInput { min: number; jitter: number; failed: number; mbps: number | null }

export function networkShareInput(p: URLSearchParams): NetworkShareInput | null {
  const min = decParam(p, 'p', 0, 10_000)
  const jitter = decParam(p, 'j', 0, 10_000)
  if (min === null || jitter === null) return null
  const failed = p.has('x') ? intParam(p, 'x', 0, PING_COUNT - 1) : 0
  if (failed === null) return null
  const mbps = p.has('d') ? decParam(p, 'd', 0, 100_000) : null
  return { min, jitter, failed, mbps }
}

/** 링크 자릿수로 맞춘 값의 점수·판정 */
export function networkShareScore(i: NetworkShareInput) {
  const min = roundTo(i.min, 3)
  const jitter = roundTo(i.jitter, 3)
  const st = { min, jitter, failed: i.failed, attempts: PING_COUNT, loss: i.failed / PING_COUNT }
  return { min, jitter, score: responseScore(st), verdict: verdictFor(st) }
}

export function networkShare(i: NetworkShareInput): ShareSpec {
  const { min, jitter, score } = networkShareScore(i)
  const mbps = i.mbps === null ? null : roundTo(i.mbps, 1)
  const lines = [
    { label: '판정', value: VERDICT_SHORT[score.level] },
    { label: '응답 · 안정성', value: `${rateLatency(min).label} · ${rateJitter(jitter).label}` },
  ]
  if (mbps !== null) lines.push({ label: '다운로드 (참고)', value: `${mbps.toLocaleString('ko-KR')} Mbps` })
  return {
    card: {
      tool: '인터넷 회선 진단',
      context: `최소 핑 ${min.toFixed(1)}ms · 지터 ${jitter.toFixed(1)}ms${i.failed > 0 ? ` · 실패 ${i.failed}/${PING_COUNT}` : ''}`,
      label: '응답 점수 (100점 만점)',
      value: `${score.total}점`,
      lines,
      basis: '브라우저에서 youtil 서버(가까운 Edge)까지 잰 값 · ICMP ping 아님',
    },
    params: { p: min, j: jitter, x: i.failed > 0 ? i.failed : undefined, d: mbps ?? undefined },
    text: `회선 응답 점수 ${score.total}점(${VERDICT_SHORT[score.level]}) · 최소 핑 ${min.toFixed(1)}ms · 지터 ${jitter.toFixed(1)}ms`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function networkQuickAnswer(): QuickAnswerSpec {
  const good = `최소 핑 ${READY.minMs}ms 미만`
  return {
    q: '티켓팅 전 인터넷, 핑 몇 ms면 괜찮을까?',
    a: `${good}·지터 ${READY.jitterMs}ms 미만·실패 0번이면 티켓팅·수강신청에 쓰기 좋은 상태예요. 핑 ${SLOW_MS}ms 이상, 지터 ${UNSTABLE_MS}ms 이상, 실패 ${Math.round(POOR_LOSS * 100)}% 초과 가운데 하나라도 있으면 회선을 바꾸거나 점검하세요.`,
    em: good,
    short: `핑 ${READY.minMs}ms·지터 ${READY.jitterMs}ms 미만이면 좋음`,
    note: '이 도구의 판정 기준 · 브라우저에서는 ICMP ping을 쓸 수 없어 HTTP 응답 시간으로 잽니다',
  }
}
