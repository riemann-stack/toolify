/* lib/krBodySize.ts — 한국인 키 공식 통계 (단일 소스: 키 백분위 계산기 · 자녀 키 예측 계산기)
   근거
   - 사이즈코리아(국가기술표준원) 8차 한국인 인체치수조사(조사 기간 2020~2023) 인체데이터 검색 API —
     성별×연령대별 키 평균·표준편차·표본수·실측 백분위(p5~p95). mm 원값을 cm로 환산(2026-07 수집, API 재호출로 전건 재현).
   - 표본 수: 16개 구간 n의 합계(BAND_SAMPLE_TOTAL, 9,580명)는 국표원 보도자료(2022-03-30)의 직접측정 6,839명
     (2020.5~2021.12, 20~69세 — OVERALL_MEAN의 근거)과 집계 범위가 달라 섞지 않는다.
   - 70세 이상은 API에 없다(고령자 조사 별도) — 60~69세가 마지막 구간.
   - 1979년 1차 조사 대비 8차 평균 키 증가(남 +6.4 · 여 +5.3cm)는 같은 보도자료.
   - 병무청 병역판정검사 평균 신장: 2024년 174.54cm(2005년생 남성 약 21.1만 명), 2023·2025년 174.4cm.
     수검자의 약 95%가 19세(2025년 211,476 / 222,425명). */

export type Gender = 'M' | 'F'

export interface HeightBand {
  id: string
  label: string
  /** 평균 (cm) */
  mean: number
  /** 표준편차 (cm) */
  sd: number
  /** 표본수 */
  n: number
  /** 실측 백분위 [p5, p25, p50, p75, p95] (cm) */
  pct: [number, number, number, number, number]
}

/** 사이즈코리아 8차 (2020~2023) 성별×연령대 키 통계 — API 원값 mm를 cm로 환산 */
export const HEIGHT_BANDS: Record<Gender, HeightBand[]> = {
  M: [
    { id: '20-24', label: '20~24세', mean: 174.99, sd: 5.61, n: 789, pct: [165.9, 171.0, 175.2, 178.7, 184.3] },
    { id: '25-29', label: '25~29세', mean: 174.74, sd: 5.64, n: 648, pct: [165.9, 170.8, 174.5, 178.5, 184.7] },
    { id: '30-34', label: '30~34세', mean: 175.18, sd: 5.66, n: 478, pct: [165.4, 171.5, 175.1, 178.5, 184.4] },
    { id: '35-39', label: '35~39세', mean: 175.42, sd: 5.44, n: 494, pct: [166.2, 171.7, 175.6, 179.3, 183.7] },
    { id: '40-44', label: '40~44세', mean: 174.08, sd: 5.39, n: 385, pct: [164.2, 171.1, 174.2, 177.4, 182.5] },
    { id: '45-49', label: '45~49세', mean: 172.66, sd: 5.09, n: 372, pct: [164.1, 169.2, 172.6, 176.0, 181.1] },
    { id: '50-59', label: '50~59세', mean: 170.49, sd: 5.55, n: 440, pct: [161.6, 167.0, 170.5, 174.3, 179.8] },
    { id: '60-69', label: '60~69세', mean: 168.22, sd: 5.58, n: 689, pct: [159.6, 164.2, 168.1, 172.1, 177.5] },
  ],
  F: [
    { id: '20-24', label: '20~24세', mean: 161.78, sd: 5.16, n: 714, pct: [153.4, 158.2, 161.8, 165.2, 170.0] },
    { id: '25-29', label: '25~29세', mean: 162.07, sd: 5.30, n: 725, pct: [154.0, 158.4, 162.0, 165.4, 171.4] },
    { id: '30-34', label: '30~34세', mean: 162.32, sd: 5.17, n: 586, pct: [153.4, 159.0, 162.5, 165.6, 170.5] },
    { id: '35-39', label: '35~39세', mean: 162.37, sd: 5.03, n: 752, pct: [154.9, 158.8, 162.2, 165.5, 171.1] },
    { id: '40-44', label: '40~44세', mean: 161.34, sd: 5.13, n: 699, pct: [153.2, 158.0, 161.0, 164.9, 170.7] },
    { id: '45-49', label: '45~49세', mean: 159.92, sd: 5.16, n: 347, pct: [151.6, 156.8, 160.0, 163.5, 168.5] },
    { id: '50-59', label: '50~59세', mean: 157.75, sd: 4.91, n: 764, pct: [150.2, 154.5, 157.5, 160.7, 166.8] },
    { id: '60-69', label: '60~69세', mean: 155.46, sd: 4.62, n: 698, pct: [147.5, 152.5, 155.4, 158.5, 162.5] },
  ],
}

/** 16개 성별×연령대 구간 표본 수 합계 (HEIGHT_BANDS n 합) */
export const BAND_SAMPLE_TOTAL = [...HEIGHT_BANDS.M, ...HEIGHT_BANDS.F].reduce((sum, b) => sum + b.n, 0)

/** 국표원 보도자료(2022-03-30)의 8차 직접측정 표본 (2020.5~2021.12, 20~69세) — OVERALL_MEAN의 근거 */
export const PRESS_RELEASE_SAMPLE = 6839

/** 8차 전체 평균 (20~69세, 국표원 보도자료) */
export const OVERALL_MEAN: Record<Gender, number> = { M: 172.5, F: 159.6 }

/** 1979년 1차 조사 대비 8차 평균 키 증가 (cm, 국표원 보도자료) */
export const KATS_GAIN_SINCE_1979: Record<Gender, number> = { M: 6.4, F: 5.3 }

/** 병무청 병역판정검사 평균 신장 (cm) — 연도 키 */
export const MMA_MEAN_BY_YEAR: Record<number, number> = { 2023: 174.4, 2024: 174.54, 2025: 174.4 }
/** 병무청 2024 병역판정검사 평균 (2005년생 남성 약 21.1만 명) */
export const MMA_2024_MEAN = MMA_MEAN_BY_YEAR[2024]
/** 2025년 병역판정검사 수검자 중 19세 / 전체 */
export const MMA_2025_EXAMINEES = { age19: 211476, total: 222425 } as const

/** 20~24세 평균 — 자녀 키 예측의 '자녀가 성인이 될 무렵 젊은 성인' 비교 기준 */
export function youngAdultMean(g: Gender): number {
  const b = HEIGHT_BANDS[g].find(x => x.id === '20-24')
  if (!b) throw new Error('20-24 band missing')
  return b.mean
}
