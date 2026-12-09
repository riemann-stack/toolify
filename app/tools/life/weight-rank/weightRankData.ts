/* ──────────────────────────────────────────────────────
   life/weight-rank/weightRankData.ts
   몸무게 백분위 — 국민체력측정통계 2024 성별·연령대별 평균·표준편차 + 로그정규분포 모델
   ──────────────────────────────────────────────────────
   근거 (2026-12-02 KOSIS 원표 수집, 값은 표 그대로)
   - 문화체육관광부·국민체육진흥공단 「국민체력측정통계」(KOSIS 기관코드 113, 2026-04-01 갱신)
       · 체중 변화: 성인 남자 DT_113_STBL_1020278 · 성인 여자 DT_113_STBL_1020277 (19~64세, 5세 구간)
       · 노인기 체중 변화: 남자 DT_113_STBL_1029882 · 여자 DT_113_STBL_1029883 (65~69 … 80세 이상)
     표에는 평균·표준편차와 측정 인원(빈도, 10세 단위·노인기 전체)만 있고 분위수는 없다.
     KOSIS 통계설명자료: 2017년까지 표본조사(국민체력실태조사), 2019년 통계부터 국민체력100 체력인증센터 측정 자료를
     이상치 제거 후 사용(2020년 조사주기 2년→1년, 명칭 변경). 2024년 20대 남성 빈도 37,588명 vs 2017년 498명.
   - 분포 모양: 몸무게는 오른쪽 꼬리가 긴(무거운 쪽으로 늘어진) 분포라 평균·표준편차가 같은 로그정규분포로 둔다.
       σ² = ln(1 + (sd/mean)²), μ = ln(mean) − σ²/2 → 평균·표준편차가 표와 똑같이 맞는다.
     같은 통계의 '체중 백분위 규준'(DT_113_STBL_1025753·1025754, 최신 2017년)은 검증 기준으로만 쓴다(P2017).
   - 교차 확인: 국민건강보험공단 건강검진통계 '시도별 연령별 성별 평균 체중 분포 현황: 일반'(DT_35007_N132, 2024) —
     평균만 있고 표준편차가 없어 계산에는 쓰지 않는다.
   ────────────────────────────────────────────────────── */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'

export type Sex = 'M' | 'F'

export interface WeightBand {
  id: string
  label: string
  /** 평균 (kg) */
  mean: number
  /** 표준편차 (kg) */
  sd: number
}

/** 국민체력측정통계 2024 — 성인(19~64세) 표 + 노인기(65세 이상) 표 */
export const BANDS: Record<Sex, WeightBand[]> = {
  M: [
    { id: '19-24', label: '19~24세', mean: 74.6, sd: 12.11 },
    { id: '25-29', label: '25~29세', mean: 77.4, sd: 11.32 },
    { id: '30-34', label: '30~34세', mean: 79, sd: 11.41 },
    { id: '35-39', label: '35~39세', mean: 79.3, sd: 11.37 },
    { id: '40-44', label: '40~44세', mean: 78.4, sd: 10.62 },
    { id: '45-49', label: '45~49세', mean: 76.6, sd: 10.19 },
    { id: '50-54', label: '50~54세', mean: 74.8, sd: 9.95 },
    { id: '55-59', label: '55~59세', mean: 72.5, sd: 9.22 },
    { id: '60-64', label: '60~64세', mean: 70.6, sd: 8.83 },
    { id: '65-69', label: '65~69세', mean: 69, sd: 8.88 },
    { id: '70-74', label: '70~74세', mean: 67.3, sd: 8.7 },
    { id: '75-79', label: '75~79세', mean: 66.5, sd: 8.73 },
    { id: '80+', label: '80세 이상', mean: 64.1, sd: 9.31 },
  ],
  F: [
    { id: '19-24', label: '19~24세', mean: 56.1, sd: 8.3 },
    { id: '25-29', label: '25~29세', mean: 55.8, sd: 7.59 },
    { id: '30-34', label: '30~34세', mean: 58.5, sd: 9.69 },
    { id: '35-39', label: '35~39세', mean: 59.5, sd: 10.15 },
    { id: '40-44', label: '40~44세', mean: 59.3, sd: 8.95 },
    { id: '45-49', label: '45~49세', mean: 59.4, sd: 8.62 },
    { id: '50-54', label: '50~54세', mean: 58.9, sd: 8.38 },
    { id: '55-59', label: '55~59세', mean: 58.2, sd: 8.03 },
    { id: '60-64', label: '60~64세', mean: 57.6, sd: 7.82 },
    { id: '65-69', label: '65~69세', mean: 57.4, sd: 7.75 },
    { id: '70-74', label: '70~74세', mean: 57.4, sd: 7.91 },
    { id: '75-79', label: '75~79세', mean: 56.9, sd: 7.75 },
    { id: '80+', label: '80세 이상', mean: 54.5, sd: 8.37 },
  ],
}

export const BAND_IDS = BANDS.M.map((b) => b.id)
/** 계산기가 처음 여는 연령대 — 한 줄 답도 같은 구간으로 */
export const WEIGHT_DEFAULT_BAND = '30-34'

/** 2024 측정 인원(표의 '빈도') — 성인 표는 10세 단위, 노인기 표는 65세 이상 전체 */
export const MEASURED_2024: Record<Sex, { label: string; n: number }[]> = {
  M: [
    { label: '20대', n: 37588 }, { label: '30대', n: 13898 }, { label: '40대', n: 9252 },
    { label: '50대', n: 7569 }, { label: '60~64세', n: 7750 }, { label: '65세 이상', n: 16982 },
  ],
  F: [
    { label: '20대', n: 30776 }, { label: '30대', n: 5553 }, { label: '40대', n: 5686 },
    { label: '50대', n: 9062 }, { label: '60~64세', n: 4749 }, { label: '65세 이상', n: 19503 },
  ],
}
export const MEASURED_TOTAL_2024 = [...MEASURED_2024.M, ...MEASURED_2024.F].reduce((s, x) => s + x.n, 0)

/** 국민건강보험공단 건강검진통계 2024 평균 체중(일반건강검진 수검자, 전국) — 교차 확인용, 10세 구간 */
export const NHIS_2024: Record<Sex, { overall: number; byDecade: { label: string; mean: number }[] }> = {
  M: {
    overall: 74.72,
    byDecade: [
      { label: '20대', mean: 76.81 }, { label: '30대', mean: 79.76 }, { label: '40대', mean: 78.36 },
      { label: '50대', mean: 73.89 }, { label: '60대', mean: 69.84 }, { label: '70대', mean: 66.86 },
      { label: '80세 이상', mean: 63.53 },
    ],
  },
  F: {
    overall: 58.78,
    byDecade: [
      { label: '20대', mean: 58.57 }, { label: '30대', mean: 60.19 }, { label: '40대', mean: 60.19 },
      { label: '50대', mean: 58.9 }, { label: '60대', mean: 57.96 }, { label: '70대', mean: 57.1 },
      { label: '80세 이상', mean: 53.68 },
    ],
  },
}

/** 검증 기준 — 국민체력측정통계 '체중 백분위 규준' 2017 [p5, p10, p25, p50, p75, p90, p95] (kg).
 *  원표에서 백분위가 오르는데 값이 줄어드는 칸(남 40~44·55~59세 p95: 58.0·57.6kg)은 오기로 보고 null. */
export const P2017_LEVELS = [5, 10, 25, 50, 75, 90, 95] as const
export const P2017: Record<Sex, Record<string, (number | null)[]>> = {
  M: {
    '19-24': [56.7, 60.3, 65.5, 70.9, 77.5, 84.4, 87.4],
    '25-29': [60, 61.4, 66.3, 73.1, 80.7, 91.6, 96.9],
    '30-34': [61.2, 64, 70, 76.4, 83.4, 93, 99.4],
    '35-39': [59.7, 63.7, 68.4, 73.2, 80.1, 90.2, 92.9],
    '40-44': [60.6, 64.2, 68, 73.6, 81.8, 90.4, null],
    '45-49': [59.4, 62.2, 67.2, 73.8, 78.9, 87.2, 90.5],
    '50-54': [56.9, 60.1, 65.5, 71, 77.2, 84.1, 87],
    '55-59': [55.7, 59.3, 63.9, 69.6, 76.6, 83.5, null],
    '60-64': [55.1, 58.3, 63.1, 68.7, 73.6, 79.1, 83],
    '65-69': [54.2, 59.4, 62, 66, 70.2, 76.9, 80.7],
    '70-74': [53.1, 56.2, 61.2, 66.1, 70.8, 77.7, 80.7],
    '75-79': [53.7, 56.6, 61, 67, 71.5, 80.4, 87.7],
    '80+': [47.6, 50.7, 55.4, 61.4, 68.3, 74.8, 77.9],
  },
  F: {
    '19-24': [45.4, 47.1, 51.5, 55.3, 60.8, 69.1, 75],
    '25-29': [47.1, 48.4, 51.7, 56, 61.1, 69.2, 77.7],
    '30-34': [45.9, 48.5, 53, 57.5, 62.3, 67.5, 75.5],
    '35-39': [46.2, 49.1, 53.2, 57.1, 62.6, 68.8, 73.2],
    '40-44': [46.1, 48.4, 52.7, 57, 62.5, 71.3, 75.1],
    '45-49': [46.3, 49.4, 53.6, 57.7, 63.1, 67.3, 72.9],
    '50-54': [48, 49.9, 52.2, 57.8, 63.3, 69.3, 72.2],
    '55-59': [46.6, 48.6, 52.1, 57.4, 62.4, 67.8, 72.1],
    '60-64': [45.7, 49.5, 52.6, 58, 62.5, 67.9, 68.7],
    '65-69': [45.1, 47.2, 52.8, 57.2, 61.4, 66.6, 69.4],
    '70-74': [46.2, 48.7, 52.5, 56.4, 61.1, 66.9, 71.5],
    '75-79': [42.6, 49.1, 51.8, 56.3, 61.1, 65.2, 68],
    '80+': [43, 46.1, 50.5, 54.5, 60.6, 64.7, 69],
  },
}

/** 2017 평균·표준편차(같은 '체중 변화' 표의 2017년 값) — P2017과 같은 해라 모델 검증에 쓴다 */
export const M2017: Record<Sex, Record<string, { mean: number; sd: number }>> = {
  M: {
    '19-24': { mean: 72, sd: 10.2 }, '25-29': { mean: 74.8, sd: 11.77 }, '30-34': { mean: 77.7, sd: 11.53 },
    '35-39': { mean: 74.8, sd: 10.04 }, '40-44': { mean: 75.6, sd: 10.65 }, '45-49': { mean: 74.2, sd: 9.46 },
    '50-54': { mean: 71.5, sd: 9.13 }, '55-59': { mean: 70.8, sd: 9.76 }, '60-64': { mean: 68.4, sd: 8.38 },
    '65-69': { mean: 66.6, sd: 7.22 }, '70-74': { mean: 66.6, sd: 8.75 }, '75-79': { mean: 67.2, sd: 8.82 },
    '80+': { mean: 62.2, sd: 9.13 },
  },
  F: {
    '19-24': { mean: 57.2, sd: 9.56 }, '25-29': { mean: 57.8, sd: 9.06 }, '30-34': { mean: 58.4, sd: 9.13 },
    '35-39': { mean: 58.3, sd: 8.9 }, '40-44': { mean: 58.4, sd: 8.87 }, '45-49': { mean: 58.5, sd: 7.95 },
    '50-54': { mean: 58.6, sd: 7.76 }, '55-59': { mean: 57.9, sd: 7.85 }, '60-64': { mean: 57.7, sd: 6.93 },
    '65-69': { mean: 57.1, sd: 7.3 }, '70-74': { mean: 57.4, sd: 7.19 }, '75-79': { mean: 56.1, sd: 7.1 },
    '80+': { mean: 55.2, sd: 7.39 },
  },
}

/* ── 분포 계산 ───────────────────────────────────── */

/** 표준정규 CDF — Zelen & Severo (A&S 26.2.17), |오차| < 7.5e-8 */
export function stdNormalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2)
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}

/** 표준정규 분위수 — Acklam 근사(상대오차 1.15e-9), 0 < p < 1 */
export function invStdNormal(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(1 - p))
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  const q = p - 0.5
  const r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/** 평균·표준편차가 같은 로그정규분포의 모수 */
export function lognormParams(mean: number, sd: number): { mu: number; sigma: number } {
  const s2 = Math.log(1 + (sd / mean) ** 2)
  return { mu: Math.log(mean) - s2 / 2, sigma: Math.sqrt(s2) }
}

/** 그 구간에서 x kg보다 가벼운 사람의 비율 (0~1) */
export function weightCdf(band: WeightBand, x: number): number {
  if (!(x > 0)) return 0
  const { mu, sigma } = lognormParams(band.mean, band.sd)
  return stdNormalCdf((Math.log(x) - mu) / sigma)
}

/** 그 구간의 p 분위 몸무게 (kg) */
export function weightQuantile(band: WeightBand, p: number): number {
  const { mu, sigma } = lognormParams(band.mean, band.sd)
  return Math.exp(mu + sigma * invStdNormal(p))
}

/** 로그정규 확률밀도 (곡선 그리기용) */
export function weightPdf(band: WeightBand, x: number): number {
  if (!(x > 0)) return 0
  const { mu, sigma } = lognormParams(band.mean, band.sd)
  const z = (Math.log(x) - mu) / sigma
  return Math.exp(-0.5 * z * z) / (x * sigma * Math.sqrt(2 * Math.PI))
}

export function findBand(sex: Sex, id: string): WeightBand | undefined {
  return BANDS[sex].find((b) => b.id === id)
}

/* ── 결과 ───────────────────────────────────────── */

export const WEIGHT_MIN = 25
export const WEIGHT_MAX = 250

/** 입력 확인 — 계산할 수 없는 값(범위 밖)이면 안내 문구, 아니면 null */
export function weightInputError(raw: string): string | null {
  const kg = parseFloat(raw)
  if (raw.trim() === '' || !Number.isFinite(kg)) return null
  if (kg < WEIGHT_MIN || kg > WEIGHT_MAX) return `${WEIGHT_MIN}~${WEIGHT_MAX}kg 사이의 값을 넣어 주세요.`
  return null
}

export interface WeightRankResult {
  band: WeightBand
  kg: number
  /** 나보다 가벼운 사람 비율(%) — 클램프 전 원값 */
  lighterPctRaw: number
  /** 표시용 백분위(0.1~99.9, 소수 1자리) */
  lighterPct: number
  /** 100명을 가벼운 순으로 세웠을 때 몇 번째(1~100) */
  rankFromLight: number
  /** 무거운 쪽에서 몇 번째(1~100) */
  rankFromHeavy: number
  /** 극단 구간 — 가장 가벼운/무거운 0.1% 밖 */
  clamped: 'light' | 'heavy' | null
  /** 평균과의 차이(kg, 소수 1자리) */
  diff: number
  /** 중앙값(kg, 소수 1자리) */
  median: number
  /** 계산은 하되 확인을 권하는 값(30kg 미만·200kg 초과) */
  warning: string | null
}

/** 100명 줄에서의 자리 — 나보다 가벼운 사람이 p%면 p명 다음(1~100) */
export function rankIn100(pct: number): number {
  return Math.min(100, Math.max(1, Math.floor(pct) + 1))
}

export function calcWeightRank(sex: Sex, bandId: string, raw: string): WeightRankResult | null {
  const kg = parseFloat(raw)
  if (!Number.isFinite(kg) || kg < WEIGHT_MIN || kg > WEIGHT_MAX) return null
  const band = findBand(sex, bandId)
  if (!band) return null
  const warning = kg < 30 || kg > 200 ? '성인 통계에서 거의 나오지 않는 값이에요. kg 단위로 넣었는지 확인해 주세요.' : null

  const lighterPctRaw = weightCdf(band, kg) * 100
  let clamped: WeightRankResult['clamped'] = null
  let shown = lighterPctRaw
  if (lighterPctRaw < 0.1) { shown = 0.1; clamped = 'light' }
  else if (lighterPctRaw > 99.9) { shown = 99.9; clamped = 'heavy' }
  const rankFromLight = rankIn100(lighterPctRaw)

  return {
    band,
    kg,
    lighterPctRaw,
    lighterPct: Math.round(shown * 10) / 10,
    rankFromLight,
    rankFromHeavy: 101 - rankFromLight,
    clamped,
    diff: Math.round((kg - band.mean) * 10) / 10,
    median: Math.round(weightQuantile(band, 0.5) * 10) / 10,
    warning,
  }
}

/** 같은 몸무게가 다른 연령대에서는 몇 번째인지 */
export function rankAcrossBands(sex: Sex, raw: string): { band: WeightBand; rankFromLight: number }[] {
  const kg = parseFloat(raw)
  if (!Number.isFinite(kg) || kg < WEIGHT_MIN || kg > WEIGHT_MAX) return []
  return BANDS[sex].map((band) => ({ band, rankFromLight: rankIn100(weightCdf(band, kg) * 100) }))
}

/** 그 구간의 몸무게 분위 [p5, p25, p50, p75, p95] (모델 추정, kg 소수 1자리) */
export function bandQuantiles(band: WeightBand): number[] {
  return [0.05, 0.25, 0.5, 0.75, 0.95].map((p) => Math.round(weightQuantile(band, p) * 10) / 10)
}

/* ── 모델 검증 (페이지 문구·테스트가 같은 값을 쓴다) ───────────── */

export interface FitReport {
  /** 비교한 칸 수(오기 2칸 제외) */
  cells: number
  /** 몸무게 차이 평균(kg) — 공표 백분위 값 vs 모델 분위 */
  meanAbsKg: number
  /** 가운데(p25~p75) 칸만의 평균 차이(kg) */
  midAbsKg: number
  /** 가장 큰 차이(kg) */
  maxAbsKg: number
  /** 백분위 점수 차이 평균(%p) — 공표 백분위 값을 모델에 넣었을 때 나오는 백분위와 공표 백분위의 차 */
  meanAbsPt: number
}

/** 2017년 평균·표준편차로 만든 모델(로그정규 또는 정규)을 2017년 공표 백분위와 견준다 */
export function fitReport2017(model: 'lognormal' | 'normal'): FitReport {
  let cells = 0, sumKg = 0, sumMid = 0, nMid = 0, maxKg = 0, sumPt = 0
  for (const sex of ['M', 'F'] as const) {
    for (const [id, arr] of Object.entries(P2017[sex])) {
      const ms = M2017[sex][id]
      if (!ms) continue
      const band: WeightBand = { id, label: id, mean: ms.mean, sd: ms.sd }
      P2017_LEVELS.forEach((lv, i) => {
        const obs = arr[i]
        if (obs === null) return
        const p = lv / 100
        const pred = model === 'lognormal' ? weightQuantile(band, p) : ms.mean + ms.sd * invStdNormal(p)
        const cdf = model === 'lognormal' ? weightCdf(band, obs) : stdNormalCdf((obs - ms.mean) / ms.sd)
        const e = Math.abs(pred - obs)
        cells++; sumKg += e; maxKg = Math.max(maxKg, e); sumPt += Math.abs(cdf * 100 - lv)
        if (lv >= 25 && lv <= 75) { sumMid += e; nMid++ }
      })
    }
  }
  const r2 = (x: number) => Math.round(x * 100) / 100
  return { cells, meanAbsKg: r2(sumKg / cells), midAbsKg: r2(sumMid / nMid), maxAbsKg: r2(maxKg), meanAbsPt: Math.round((sumPt / cells) * 10) / 10 }
}

/* ─── 한 줄 답(lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄. 숫자는 계산기와 같은 함수로 ─── */
export function weightRankQuickAnswer(): QuickAnswerSpec {
  const bm = findBand('M', WEIGHT_DEFAULT_BAND)
  const bf = findBand('F', WEIGHT_DEFAULT_BAND)
  const m = bm && calcWeightRank('M', bm.id, String(bm.mean))
  const f = bf && calcWeightRank('F', bf.id, String(bf.mean))
  if (!bm || !bf || !m || !f) throw new Error('weightRankQuickAnswer: 연령대 없음')
  const kg = (n: number) => `${n.toFixed(1)}kg`
  const mm = `남성 ${kg(bm.mean)}`
  return {
    q: '30대 초반 평균 몸무게는? 평균이면 100명 중 몇 번째?',
    a: `${bm.label} 평균은 ${mm}, 여성 ${kg(bf.mean)}이에요. 평균 몸무게여도 100명을 가벼운 순으로 세우면 남성 ${m.rankFromLight}번째, 여성 ${f.rankFromLight}번째 — 무거운 쪽으로 긴 분포라 가운데 사람(남성 ${kg(m.median)})보다 평균이 조금 무겁습니다.`,
    em: mm,
    short: `${bm.label} 남성 평균 ${kg(bm.mean)} → 100명 중 ${m.rankFromLight}번째`,
    note: '국민체력측정통계 2024 성별·연령대 평균·표준편차로 그린 로그정규분포 추정',
  }
}
