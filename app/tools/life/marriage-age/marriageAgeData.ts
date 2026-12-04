/* ──────────────────────────────────────────────────────
   life/marriage-age/marriageAgeData.ts
   결혼 나이 백분위 — 2025년 초혼 부부의 나이 분포(통계청 인구동향조사 혼인통계)
   ──────────────────────────────────────────────────────
   근거 (2026-12-02 KOSIS 원표 수집, 값은 표 그대로 — KOSIS 갱신 2026-03-19)
   - 「초혼부부의 연령별 혼인」 DT_1B83A36: 남편·아내 모두 첫 결혼인 부부의 남편 나이 × 아내 나이 교차표.
     여기에는 주변합(남편 나이별·아내 나이별 건수)만 옮겼다. 남편 20~44세·아내 15~39세는 1세 단위,
     그 밖은 5세 묶음(15~19세, 45~49세 …, 75세 이상). 2025년 198,603쌍 · 2024년 178,734쌍.
   - 「시도/초혼연령별 혼인」 DT_1B83A06: 초혼인 남편·아내 전체(상대가 재혼인 혼인 포함)의 5세 구간 건수, 시도별.
     시도별 자료는 남편은 남편 주소, 아내는 아내 주소 기준(표 각주). 2025년 남편 210,292명 · 아내 206,443명.
   - 「시도별 평균초혼연령」 DT_1B83A05: 2025년 전국 남편 33.85세 · 아내 31.62세.
   - 5세 묶음 안에서는 나이별 건수를 모르므로 1세마다 같은 수로 나눠 계산한다(15~19세, 45세 이상 등 양 끝만 해당).
     '75세 이상'은 75~79세로 둔다(입력 상한 79세).
   ────────────────────────────────────────────────────── */

import { intParam, pickParam, type ShareSpec } from '@/lib/shareSpec'

export type Sex = 'M' | 'F'
export type Year = '2025' | '2024'

/** [시작 나이, 끝 나이(포함), 건수] */
export type Seg = readonly [number, number, number]

/** 초혼부부(남녀 모두 첫 결혼)의 나이별 혼인 건수 — DT_1B83A36 주변합 */
export const COUPLES: Record<Year, { total: number; M: Seg[]; F: Seg[] }> = {
  '2025': {
    total: 198603,
    M: [
      [0, 14, 0], [15, 19, 141], [20, 20, 177], [21, 21, 274], [22, 22, 506], [23, 23, 865],
      [24, 24, 1528], [25, 25, 2701], [26, 26, 4526], [27, 27, 7180], [28, 28, 11060], [29, 29, 15496],
      [30, 30, 18743], [31, 31, 20494], [32, 32, 20630], [33, 33, 18949], [34, 34, 15724], [35, 35, 12814],
      [36, 36, 10067], [37, 37, 7841], [38, 38, 6049], [39, 39, 4882], [40, 40, 3793], [41, 41, 3030],
      [42, 42, 2474], [43, 43, 2052], [44, 44, 1527], [45, 49, 3548], [50, 54, 1116], [55, 59, 272],
      [60, 64, 80], [65, 69, 33], [70, 74, 15], [75, 79, 16],
    ],
    F: [
      [0, 14, 1], [15, 15, 0], [16, 16, 7], [17, 17, 33], [18, 18, 502], [19, 19, 719],
      [20, 20, 777], [21, 21, 903], [22, 22, 1264], [23, 23, 2053], [24, 24, 3278], [25, 25, 5609],
      [26, 26, 8953], [27, 27, 13072], [28, 28, 17731], [29, 29, 21110], [30, 30, 22259], [31, 31, 21338],
      [32, 32, 18856], [33, 33, 15461], [34, 34, 11509], [35, 35, 8545], [36, 36, 6098], [37, 37, 4611],
      [38, 38, 3312], [39, 39, 2696], [40, 44, 6057], [45, 49, 1312], [50, 54, 349], [55, 59, 100],
      [60, 64, 37], [65, 69, 21], [70, 74, 21], [75, 79, 9],
    ],
  },
  '2024': {
    total: 178734,
    M: [
      [0, 14, 0], [15, 19, 185], [20, 20, 171], [21, 21, 255], [22, 22, 543], [23, 23, 923],
      [24, 24, 1515], [25, 25, 2482], [26, 26, 4420], [27, 27, 6793], [28, 28, 10181], [29, 29, 14127],
      [30, 30, 17041], [31, 31, 18555], [32, 32, 17941], [33, 33, 15832], [34, 34, 13460], [35, 35, 11361],
      [36, 36, 8945], [37, 37, 7220], [38, 38, 5502], [39, 39, 4455], [40, 40, 3546], [41, 41, 2968],
      [42, 42, 2470], [43, 43, 1811], [44, 44, 1417], [45, 49, 3306], [50, 54, 965], [55, 59, 222],
      [60, 64, 74], [65, 69, 15], [70, 74, 19], [75, 79, 14],
    ],
    F: [
      [0, 14, 0], [15, 15, 6], [16, 16, 8], [17, 17, 33], [18, 18, 479], [19, 19, 665],
      [20, 20, 808], [21, 21, 910], [22, 22, 1380], [23, 23, 2118], [24, 24, 3347], [25, 25, 5171],
      [26, 26, 8668], [27, 27, 12170], [28, 28, 16053], [29, 29, 19071], [30, 30, 19679], [31, 31, 19108],
      [32, 32, 16387], [33, 33, 13117], [34, 34, 9814], [35, 35, 7358], [36, 36, 5477], [37, 37, 4117],
      [38, 38, 3069], [39, 39, 2348], [40, 44, 5753], [45, 49, 1147], [50, 54, 306], [55, 59, 81],
      [60, 64, 41], [65, 69, 20], [70, 74, 18], [75, 79, 7],
    ],
  },
}

export const LATEST: Year = '2025'

/** 시도별 평균 초혼 나이(DT_1B83A05)와 초혼 남편·아내의 5세 구간 건수(DT_1B83A06) — 2025년
 *  bands = [20세 미만, 20~24, 25~29, 30~34, 35~39, 40~44, 45~49, 50세 이상] */
export interface Region { id: string; short: string; m25: number; f25: number; m24: number; f24: number; mBands: number[]; fBands: number[] }
export const BAND_LABELS = ['20세 미만', '20~24세', '25~29세', '30~34세', '35~39세', '40~44세', '45~49세', '50세 이상'] as const
export const REGIONS: Region[] = [
  { id: '전국', short: '전국', m25: 33.85, f25: 31.62, m24: 33.86, f24: 31.55, mBands: [149, 3534, 41956, 96898, 43987, 14989, 5119, 3660], fBands: [1392, 8842, 67671, 91322, 26839, 7229, 1928, 1220] },
  { id: '서울특별시', short: '서울', m25: 34.18, f25: 32.4, m24: 34.32, f24: 32.44, mBands: [10, 358, 7294, 22071, 10939, 3462, 959, 564], fBands: [45, 869, 13098, 23223, 7629, 1818, 441, 284] },
  { id: '부산광역시', short: '부산', m25: 34, f25: 31.99, m24: 34.16, f24: 32.04, mBands: [3, 180, 2037, 5414, 2493, 812, 245, 214], fBands: [26, 346, 3543, 5374, 1552, 432, 119, 73] },
  { id: '대구광역시', short: '대구', m25: 33.77, f25: 31.61, m24: 33.74, f24: 31.54, mBands: [3, 137, 1549, 4113, 1766, 547, 185, 125], fBands: [19, 250, 2825, 3771, 968, 259, 65, 50] },
  { id: '인천광역시', short: '인천', m25: 33.93, f25: 31.82, m24: 33.74, f24: 31.67, mBands: [13, 202, 2386, 5454, 2537, 886, 311, 205], fBands: [36, 390, 3686, 5295, 1548, 435, 84, 61] },
  { id: '광주광역시', short: '광주', m25: 33.94, f25: 31.7, m24: 33.84, f24: 31.5, mBands: [4, 86, 1047, 2442, 1070, 395, 158, 97], fBands: [17, 169, 1713, 2232, 670, 171, 40, 31] },
  { id: '대전광역시', short: '대전', m25: 33.18, f25: 31.24, m24: 33.28, f24: 31.19, mBands: [4, 145, 1806, 3788, 1635, 348, 148, 89], fBands: [28, 304, 2932, 3509, 929, 207, 54, 25] },
  { id: '울산광역시', short: '울산', m25: 33.23, f25: 31.19, m24: 33.43, f24: 31.39, mBands: [2, 82, 1084, 2107, 835, 271, 86, 70], fBands: [15, 136, 1556, 1762, 429, 92, 39, 11] },
  { id: '세종특별자치시', short: '세종', m25: 34.13, f25: 32.01, m24: 33.72, f24: 31.79, mBands: [1, 12, 295, 900, 451, 120, 42, 24], fBands: [1, 40, 505, 809, 215, 62, 12, 4] },
  { id: '경기도', short: '경기', m25: 33.78, f25: 31.73, m24: 33.82, f24: 31.68, mBands: [31, 977, 11945, 27985, 12372, 4182, 1322, 1011], fBands: [129, 1870, 18421, 25125, 7055, 1886, 520, 329] },
  { id: '강원특별자치도', short: '강원', m25: 33.65, f25: 31.32, m24: 33.47, f24: 31.23, mBands: [3, 125, 1309, 2194, 901, 387, 170, 136], fBands: [14, 260, 1618, 1803, 527, 142, 39, 45] },
  { id: '충청북도', short: '충북', m25: 33.35, f25: 30.99, m24: 33.3, f24: 31, mBands: [6, 148, 1543, 2784, 1016, 380, 158, 137], fBands: [26, 298, 2130, 2171, 514, 167, 55, 32] },
  { id: '충청남도', short: '충남', m25: 33.77, f25: 31.07, m24: 33.75, f24: 30.84, mBands: [12, 187, 1836, 3171, 1454, 600, 238, 173], fBands: [38, 416, 2490, 2495, 749, 225, 67, 38] },
  { id: '전북특별자치도', short: '전북', m25: 33.98, f25: 31.27, m24: 33.9, f24: 31.16, mBands: [6, 123, 1184, 2275, 994, 400, 191, 144], fBands: [27, 251, 1783, 2039, 572, 177, 41, 25] },
  { id: '전라남도', short: '전남', m25: 33.71, f25: 31, m24: 33.52, f24: 30.81, mBands: [13, 147, 1500, 2511, 991, 461, 195, 170], fBands: [30, 285, 2122, 2169, 560, 170, 46, 27] },
  { id: '경상북도', short: '경북', m25: 33.79, f25: 31.24, m24: 33.59, f24: 31.18, mBands: [12, 172, 1843, 3157, 1452, 588, 271, 165], fBands: [30, 350, 2562, 2751, 712, 244, 64, 40] },
  { id: '경상남도', short: '경남', m25: 33.85, f25: 31.59, m24: 33.74, f24: 31.38, mBands: [12, 174, 2104, 4536, 1989, 732, 287, 200], fBands: [24, 316, 3171, 3965, 1104, 302, 85, 57] },
  { id: '제주특별자치도', short: '제주', m25: 34.03, f25: 31.67, m24: 34.24, f24: 31.81, mBands: [2, 59, 464, 997, 426, 179, 73, 58], fBands: [7, 87, 705, 899, 238, 82, 32, 15] },
]

/** 평균 초혼 나이 1990~2025, 전국 [남편, 아내] — DT_1B83A05 (KOSIS 2026-03-19 갱신) */
export const MEAN_HISTORY: Record<number, readonly [number, number]> = {
  1990: [27.79, 24.78], 1991: [27.91, 24.84], 1992: [28.01, 24.93], 1993: [28.09, 25.01], 1994: [28.21, 25.14],
  1995: [28.36, 25.32], 1996: [28.4, 25.45], 1997: [28.59, 25.71], 1998: [28.83, 26.02], 1999: [29.07, 26.29],
  2000: [29.28, 26.49], 2001: [29.55, 26.78], 2002: [29.77, 27.01], 2003: [30.14, 27.27], 2004: [30.53, 27.52],
  2005: [30.87, 27.72], 2006: [30.96, 27.79], 2007: [31.11, 28.09], 2008: [31.38, 28.32], 2009: [31.61, 28.71],
  2010: [31.84, 28.91], 2011: [31.9, 29.14], 2012: [32.13, 29.41], 2013: [32.21, 29.59], 2014: [32.42, 29.81],
  2015: [32.57, 29.96], 2016: [32.79, 30.11], 2017: [32.94, 30.24], 2018: [33.15, 30.4], 2019: [33.37, 30.59],
  2020: [33.23, 30.78], 2021: [33.35, 31.08], 2022: [33.72, 31.26], 2023: [33.97, 31.45], 2024: [33.86, 31.55],
  2025: [33.85, 31.62],
}

/** 입력 범위 — 혼인할 수 있는 나이는 만 18세부터(민법 제807조). 위쪽은 표의 '75세 이상'을 75~79세로 둔 끝 */
export const AGE_MIN = 18
export const AGE_MAX = 79

export function findRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id)
}

/** 그 나이가 들어 있는 묶음의 이름 — '30세' · '45~49세' */
export function segLabel(seg: Seg): string {
  return seg[0] === seg[1] ? `${seg[0]}세` : seg[1] === 79 ? '75세 이상' : `${seg[0]}~${seg[1]}세`
}

export interface AgeRank {
  sex: Sex
  age: number
  year: Year
  /** 나보다 어린 나이에 첫 결혼한 비율(%) */
  younger: number
  /** 같은 나이(묶음이면 그 묶음을 1세씩 나눈 몫)에 결혼한 비율(%) */
  same: number
  /** 나보다 늦게 결혼한 비율(%) */
  older: number
  /** 100명을 결혼 나이순(어린 순)으로 세웠을 때 가운데 자리(1~100) */
  rank: number
  /** 같은 나이 무리가 차지하는 자리 범위 [처음, 끝] */
  rankFrom: number
  rankTo: number
  /** 그 나이의 원래 묶음 — 1세 단위면 false */
  grouped: boolean
  seg: Seg
}

/** 만 나이 → 2025(또는 2024)년 초혼 부부 중 위치 */
export function ageRank(sex: Sex, ageRaw: number | string, year: Year = LATEST): AgeRank | null {
  const age = typeof ageRaw === 'number' ? ageRaw : parseInt(String(ageRaw), 10)
  if (!Number.isInteger(age) || age < AGE_MIN || age > AGE_MAX) return null
  const { total } = COUPLES[year]
  const segs = COUPLES[year][sex]
  let below = 0
  for (const seg of segs) {
    const [a, b, n] = seg
    if (age > b) { below += n; continue }
    if (age < a) continue
    const per = n / (b - a + 1)
    below += per * (age - a)
    const younger = (below / total) * 100
    const same = (per / total) * 100
    const older = Math.max(0, 100 - younger - same)
    const rankFrom = Math.min(100, Math.floor(younger) + 1)
    const rankTo = Math.min(100, Math.max(rankFrom, Math.ceil(younger + same)))
    // 같은 나이 무리의 가운데 자리 — 자리 p(0~100)는 floor(p)+1번째 칸(몸무게·키 백분위와 같은 규칙)
    const rank = Math.min(rankTo, Math.max(rankFrom, Math.floor(younger + same / 2) + 1))
    return { sex, age, year, younger, same, older, rank, rankFrom, rankTo, grouped: a !== b, seg }
  }
  return null
}

/** 누적 비율이 처음 p%를 넘는 나이 — 가운데(50%) 나이 등 */
export function ageAtShare(sex: Sex, pct: number, year: Year = LATEST): number {
  const { total } = COUPLES[year]
  let cum = 0
  for (const [a, b, n] of COUPLES[year][sex]) {
    const per = n / (b - a + 1)
    for (let x = a; x <= b; x++) {
      cum += per
      if ((cum / total) * 100 >= pct) return x
    }
  }
  return AGE_MAX
}

/** 가장 많이 결혼한 나이(1세 단위 구간 중) */
export function peakAge(sex: Sex, year: Year = LATEST): { age: number; share: number } {
  const { total } = COUPLES[year]
  let best: Seg = COUPLES[year][sex][0]
  for (const seg of COUPLES[year][sex]) if (seg[0] === seg[1] && seg[2] > best[2]) best = seg
  return { age: best[0], share: (best[2] / total) * 100 }
}

/** 그 나이까지(포함) 첫 결혼한 비율(%) */
export function shareByAge(sex: Sex, age: number, year: Year = LATEST): number {
  const r = ageRank(sex, age, year)
  return r ? r.younger + r.same : 0
}

/** 시도의 5세 구간 비율(%) — 초혼 남편·아내 전체 기준 */
export function regionBandShares(region: Region, sex: Sex): number[] {
  const arr = sex === 'M' ? region.mBands : region.fBands
  const sum = arr.reduce((s, n) => s + n, 0)
  return arr.map((n) => (n / sum) * 100)
}

/** 화면용 막대 — 1세 단위 구간만(양 끝 묶음은 따로 합계로 보여 준다) */
export function singleAgeBars(sex: Sex, year: Year = LATEST): { age: number; share: number }[] {
  const { total } = COUPLES[year]
  return COUPLES[year][sex].filter(([a, b, n]) => a === b && a >= 18 && n > 0).map(([a, , n]) => ({ age: a, share: (n / total) * 100 }))
}

/* ─── 결과 공유(2026-12, lib/shareSpec) — 화면의 [결과 이미지 공유]와 카카오톡 미리보기(/s/life/marriage-age)가 같이 쓴다 ─── */
const SEX_LABEL: Record<Sex, string> = { M: '남성', F: '여성' }
const pct1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export interface MarriageShareInput { sex: Sex; age: number }

/** 공유 링크 ?g=F&a=31 — 둘 다 맞아야 한다(지역 r은 결과 카드에 쓰지 않는다) */
export function marriageAgeShareInput(p: URLSearchParams): MarriageShareInput | null {
  const sex = pickParam(p, 'g', ['M', 'F'] as const)
  const age = intParam(p, 'a', AGE_MIN, AGE_MAX)
  return sex && age !== null ? { sex, age } : null
}

export function marriageAgeShare(i: MarriageShareInput): ShareSpec | null {
  const r = ageRank(i.sex, i.age)
  if (!r) return null
  const sexLabel = SEX_LABEL[i.sex]
  return {
    card: {
      tool: '결혼 나이 백분위 계산기',
      context: `${sexLabel} · 만 ${r.age}세 첫 결혼`,
      label: `${LATEST}년 첫 결혼한 ${sexLabel} 100명 중`,
      value: `${r.rank}번째`,
      lines: [
        { label: '나보다 일찍 결혼', value: `${pct1(r.younger)}%` },
        { label: '나보다 늦게 결혼', value: `${pct1(r.older)}%` },
      ],
      basis: `${LATEST} 인구동향조사 혼인통계(초혼 부부 ${COUPLES[LATEST].total.toLocaleString('ko-KR')}쌍)`,
    },
    params: { g: i.sex, a: r.age },
    text: `만 ${r.age}세 첫 결혼은 ${LATEST}년 첫 결혼한 ${sexLabel} 100명 중 ${r.rank}번째`,
  }
}
