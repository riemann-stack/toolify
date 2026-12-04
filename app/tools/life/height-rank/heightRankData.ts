/* ──────────────────────────────────────────────────────
   life/height-rank/heightRankData.ts
   키 백분위(상위 %) 계산 — 사이즈코리아 8차 인체치수조사 실측 통계 + 정규분포 모델
   ──────────────────────────────────────────────────────
   데이터: lib/krBodySize.ts (사이즈코리아 8차 성별×연령대 평균·표준편차·표본수·실측 백분위, 단일 소스)
   - 정규분포 근사 타당성: 16개 구간 모두에서 평균+z×SD 예측과 실측 백분위(p5~p95)를 비교한 오차를
     MODEL_FIT로 빌드 때 계산한다(2026-12 기준 최대 1.01cm — 남 40~44세 p5, 중앙값 최대 0.34cm).
     화면·가이드의 '최대 약 ○cm' 문구는 이 값을 쓴다(손으로 치지 않는다).
   - 극단 꼬리(상·하위 0.1% 밖)는 오차가 커질 수 있어 '이내'로만 표시(TAIL_CLAMP_PCT).
   ────────────────────────────────────────────────────── */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { HEIGHT_BANDS, type Gender, type HeightBand } from '@/lib/krBodySize'
import { decParam, pickParam, type ShareSpec } from '@/lib/shareSpec'

export {
  BAND_SAMPLE_TOTAL, PRESS_RELEASE_SAMPLE, OVERALL_MEAN, MMA_2024_MEAN, MMA_MEAN_BY_YEAR, MMA_2025_EXAMINEES,
  KATS_GAIN_SINCE_1979,
} from '@/lib/krBodySize'
export type { Gender }
export type Band = HeightBand
/** 사이즈코리아 8차 성별×연령대 구간 (lib/krBodySize HEIGHT_BANDS) */
export const BANDS = HEIGHT_BANDS

/** 이 범위(%) 밖은 '상위·하위 ○% 이내'로만 표시 */
export const TAIL_CLAMP_PCT = 0.1

/**
 * 표준정규 CDF — Zelen & Severo (A&S 26.2.17) 근사, |오차| < 7.5e-8.
 * 성인 신장은 성별·연령 내 정규 근사가 표준 전제 (8차 실측 백분위 대비 오차는 MODEL_FIT).
 */
export function stdNormalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2)
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}

/** 실측 백분위 지점(p5·p25·p50·p75·p95)의 표준정규 z */
const PCT_Z = [-1.6448536, -0.6744898, 0, 0.6744898, 1.6448536] as const
const PCT_NAME = ['하위 5%', '하위 25%', '중앙값', '상위 25%', '상위 5%'] as const

/** 정규 모델(평균+z×SD) vs 실측 백분위 오차 — 빌드 때 계산. 화면 문구 '최대 약 ○cm'의 원천 */
export const MODEL_FIT = (() => {
  let maxErrCm = 0
  let maxMedianErrCm = 0
  let worst = { gender: 'M' as Gender, band: '', point: '' }
  for (const g of ['M', 'F'] as const) {
    for (const b of HEIGHT_BANDS[g]) {
      b.pct.forEach((p, i) => {
        const e = Math.abs(b.mean + PCT_Z[i] * b.sd - p)
        if (e > maxErrCm) { maxErrCm = e; worst = { gender: g, band: b.label, point: PCT_NAME[i] } }
        if (i === 2 && e > maxMedianErrCm) maxMedianErrCm = e
      })
    }
  }
  return { maxErrCm, maxMedianErrCm, worst }
})()

/** 중앙값 근처 1cm가 움직이는 백분위(%p) — 구간 표준편차에 따라 다르다 */
export function medianOneCmPp(band: Band): number {
  return (stdNormalCdf(0.5 / band.sd) - stdNormalCdf(-0.5 / band.sd)) * 100
}
/** 모든 구간에서 중앙값 근처 1cm가 움직이는 백분위의 최소·최대(%p) */
export const MEDIAN_ONE_CM_PP = (() => {
  const all = [...HEIGHT_BANDS.M, ...HEIGHT_BANDS.F].map(medianOneCmPp)
  return { min: Math.min(...all), max: Math.max(...all) }
})()

export type Clamp = 'top' | 'bottom' | null

export interface RankResult {
  /** 상위 % (클램프 전 원값) */
  topPctRaw: number
  /** 표시용 상위 % (TAIL_CLAMP_PCT 밖은 클램프, 소수 1자리) */
  topPct: number
  /** 꼬리 클램프 여부 (상위 0.1% 이내 / 하위 0.1% 이내) */
  clamped: Clamp
  /** 100명(나 + 99명)이 키순으로 서면 앞에서 몇 번째 (1~100) */
  rankIn100: number
  z: number
  diff: number
  band: Band
  /** 입력 범위 경고 */
  warning: string | null
}

/** 같은 키의 상위 % — 계산기 본 결과와 연령대 비교 표가 같은 규칙(클램프)을 쓴다 */
function topOf(h: number, band: Band): { topPctRaw: number; topPct: number; clamped: Clamp } {
  const topPctRaw = 100 - stdNormalCdf((h - band.mean) / band.sd) * 100
  let clamped: Clamp = null
  let top = topPctRaw
  if (topPctRaw < TAIL_CLAMP_PCT) { top = TAIL_CLAMP_PCT; clamped = 'top' }
  else if (topPctRaw > 100 - TAIL_CLAMP_PCT) { top = 100 - TAIL_CLAMP_PCT; clamped = 'bottom' }
  return { topPctRaw, topPct: Math.round(top * 10) / 10, clamped }
}

const fmt1 = (v: number) => v.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 표시 문구 — 결과·연령대 비교·공유 카드가 같은 함수를 쓴다 */
export function topLabel(topPct: number, clamped: Clamp): string {
  if (clamped === 'top') return `상위 ${fmt1(TAIL_CLAMP_PCT)}% 이내`
  if (clamped === 'bottom') return `하위 ${fmt1(TAIL_CLAMP_PCT)}% 이내`
  return `상위 ${fmt1(topPct)}%`
}

/** 키 입력 정리 — 숫자와 첫 소수점만, 정수 3자리·소수 1자리까지 ('17.5.5' → '17.5', '1755' → '175') */
export function sanitizeHeightInput(v: string): string {
  const s = v.replace(/[^0-9.]/g, '')
  const i = s.indexOf('.')
  if (i < 0) return s.slice(0, 3)
  return s.slice(0, Math.min(i, 3)) + '.' + s.slice(i + 1).replace(/\./g, '').slice(0, 1)
}

/** 범위 경고를 지금 보여도 되는가 — 입력 중(1 → 17 → 175)에 깜빡이지 않게,
 *  칸을 떠났거나 정수 세 자리를 다 넣었거나 소수점을 찍었을 때만 */
export function rangeWarningReady(raw: string, blurred: boolean): boolean {
  if (!raw) return false
  return blurred || raw.includes('.') || raw.split('.')[0].length >= 3
}

export function calcHeightRank(gender: Gender, bandId: string, heightRaw: string): RankResult | null {
  const h = parseFloat(heightRaw)
  if (!isFinite(h) || h <= 0) return null
  const band = BANDS[gender].find((b) => b.id === bandId)
  if (!band) return null

  let warning: string | null = null
  if (h < 120 || h > 220) warning = '성인 통계 범위를 크게 벗어난 값이에요. 입력을 확인해 주세요 (cm 단위).'

  const z = (h - band.mean) / band.sd
  const { topPctRaw, topPct, clamped } = topOf(h, band)
  // 나보다 큰 사람은 나머지 99명 중 약 0.99 × 상위%명 → 앞에서 (그 수 + 1)번째
  const rankIn100 = Math.min(100, Math.max(1, Math.round(1 + 0.99 * topPctRaw)))

  return {
    topPctRaw,
    topPct,
    clamped,
    rankIn100,
    z: Math.round(z * 100) / 100,
    diff: Math.round((h - band.mean) * 10) / 10,
    band,
    warning,
  }
}

/** 같은 키가 다른 연령대에서 상위 몇 %인지 (비교 표) */
export function rankAcrossBands(gender: Gender, heightRaw: string): { band: Band; topPct: number; clamped: Clamp }[] {
  const h = parseFloat(heightRaw)
  if (!isFinite(h) || h <= 0) return []
  return BANDS[gender].map((band) => {
    const { topPct, clamped } = topOf(h, band)
    return { band, topPct, clamped }
  })
}

/** 평균이 가장 큰 구간 · 마지막(가장 나이 든) 구간 — 연령대 비교 안내 문구용 */
export function tallestBand(gender: Gender): Band {
  return BANDS[gender].reduce((a, b) => (b.mean > a.mean ? b : a))
}
export function oldestBand(gender: Gender): Band {
  return BANDS[gender][BANDS[gender].length - 1]
}

/* ─── 결과 공유(2026-12, lib/shareSpec) — 화면의 [결과 이미지 공유]와 카카오톡 미리보기(/s/life/height-rank)가 같이 쓴다 ─── */
export interface HeightShareInput { gender: Gender; bandId: string; height: number }

/** 공유 링크 ?g=M&a=25-29&h=181 — 셋 다 맞아야 한다(화면은 하나만 있어도 그 값만 넣는다) */
export function heightRankShareInput(p: URLSearchParams): HeightShareInput | null {
  const gender = pickParam(p, 'g', ['M', 'F'] as const)
  const bandId = p.get('a')
  const height = decParam(p, 'h', 100, 230)
  if (!gender || !bandId || height === null || !BANDS[gender].some((b) => b.id === bandId)) return null
  return { gender, bandId, height }
}

/** 공유 카드·링크·문장 — 범위 경고가 뜨는 키(성인 통계 밖)는 공유하지 않는다(null) */
export function heightRankShare(i: HeightShareInput): ShareSpec | null {
  const r = calcHeightRank(i.gender, i.bandId, String(i.height))
  if (!r || r.warning) return null
  const gLabel = i.gender === 'M' ? '남성' : '여성'
  const top = topLabel(r.topPct, r.clamped)
  return {
    card: {
      tool: '키 백분위 계산기',
      context: `${gLabel} · ${r.band.label} · 키 ${i.height}cm`,
      label: `같은 ${gLabel} ${r.band.label} 100명 중`,
      value: top,
      lines: [
        { label: '100명이 키순으로 서면', value: `앞에서 약 ${r.rankIn100}번째` },
        { label: `평균 ${r.band.mean.toFixed(1)}cm보다`, value: `${r.diff >= 0 ? '+' : '−'}${Math.abs(r.diff).toFixed(1)}cm` },
      ],
      basis: '사이즈코리아 8차 인체치수조사 실측 통계로 추정',
    },
    params: { g: i.gender, a: i.bandId, h: i.height },
    text: `키 ${i.height}cm는 ${gLabel} ${r.band.label} 중 ${top}`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
/** 계산기가 처음 고른 연령대 — 한 줄 답·해설 그림 1이 같은 연령대를 쓴다 */
export const HEIGHT_DEFAULT_BAND = '25-29'

export function heightRankQuickAnswer(): QuickAnswerSpec {
  const bandId = HEIGHT_DEFAULT_BAND
  const m = calcHeightRank('M', bandId, '180')
  const f = calcHeightRank('F', bandId, '165')
  if (!m || !f) throw new Error('heightRankQuickAnswer: 연령대 없음')
  const mm = `남성 ${m.band.mean.toFixed(1)}cm`
  const top180 = topLabel(m.topPct, m.clamped)
  return {
    q: '20대 후반 평균 키는? 180cm는 상위 몇 %?',
    a: `${m.band.label} 평균은 ${mm}, 여성 ${f.band.mean.toFixed(1)}cm예요. 같은 나이에서 남성 180cm는 ${top180}, 여성 165cm는 ${topLabel(f.topPct, f.clamped)}입니다.`,
    em: mm,
    short: `${m.band.label} 남성 180cm → ${top180}`,
    note: '사이즈코리아 8차 인체치수조사(2020~2023) 실측 통계로 추정',
  }
}
