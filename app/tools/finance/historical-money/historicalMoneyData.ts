/* ──────────────────────────────────────────────────────
   historical-money/historicalMoneyData.ts
   한국 화폐사 + CPI 시계열 + 시대별 가격 큐레이션
   ──────────────────────────────────────────────────────
   화폐 단위 흐름:
     1945~1952: 圓 (옛 원, 조선은행권)
     1953-02-15  1차 화폐개혁  100 圓 → 1 환
     1953~1961:  환 (Hwan)
     1962-06-10  2차 화폐개혁  10 환 → 1 원
     1962~현재:  원 (Won)
   환산 누적:  1 원(현재) = 10 환(1953) = 1,000 圓(전쟁기)
   ──────────────────────────────────────────────────────
   CPI 데이터: 통계청 소비자물가지수(2020=100). 1965~2025는 연도별 공식 통계(보간 없음),
   2026은 월별 지수 평균의 잠정치(CPI_LATEST), 1945~1964는 출처를 댈 수 있는 연간 계열이 없어
   1965년 공식 값에 이어지도록 둔 추정 앵커 — 자릿수 참고용.
   ────────────────────────────────────────────────────── */

import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { decParam, intParam, pickParam, type ShareSpec } from '@/lib/shareSpec'

export type CurrencyEra = 'won_old' | 'hwan' | 'won'  // 圓 / 환 / 원

export interface EraInfo {
  id: CurrencyEra
  label: string         // 단위명
  symbol: string        // 단위 기호
  startYear: number
  endYear: number       // inclusive
  toCurrentWon: number  // 이 단위 1을 현재 원 기준으로 환산할 때 곱하는 값
  description: string
}

export const ERAS: EraInfo[] = [
  { id: 'won_old', label: '圓 (옛 원)', symbol: '圓', startYear: 1945, endYear: 1952, toCurrentWon: 1 / 1000, description: '해방 후~한국전쟁기. 1953년 화폐개혁 전 통화.' },
  { id: 'hwan',    label: '환',        symbol: '환',  startYear: 1953, endYear: 1961, toCurrentWon: 1 / 10,   description: '1953년 1차 화폐개혁 (100圓=1환). 1962년까지 사용.' },
  { id: 'won',     label: '원',        symbol: '원',  startYear: 1962, endYear: 2100, toCurrentWon: 1,        description: '1962년 2차 화폐개혁 (10환=1원). 현재까지 사용.' },
]

export function eraFromYear(year: number): EraInfo {
  for (const e of ERAS) if (year >= e.startYear && year <= e.endYear) return e
  return ERAS[ERAS.length - 1]
}

// ─── CPI 시계열 (2020=100 기준) ─────────────────────────────
/** 최신 연도(YEAR_MAX) 지수 — 연간 지수가 나오기 전이라 공표된 달의 평균을 잠정치로 쓴다.
 *  2026년 월별 소비자물가지수(2020=100, 국가데이터처 '소비자물가동향' 보도):
 *    1월 118.03 서울신문 2026-02-03 (m.seoul.co.kr/news/2026/02/03/20260203500013)
 *    2월 118.40 머니투데이 2026-03-06 (mt.co.kr/economy/2026/03/06/2026030608272867663)
 *    3월 118.80 뉴시스 2026-04-02 (newsis.com/view/NISX20260402_0003574983)
 *    4월 119.37 뉴시스 2026-05-06 (newsis.com/view/NISX20260506_0003617722)
 *    5월 119.92 뉴시스 2026-06-02 (newsis.com/view/NISX20260602_0003652901)
 *    6월 119.99 뉴시스 2026-07-02 (newsis.com/view/NISX20260702_0003692787)
 *    7월 119.77 머니투데이 2026-08-04 (mt.co.kr/economy/2026/08/04/2026080408032418979)
 *    8월 120.05 헤럴드경제 2026-09-01 (heraldk.com/article/2026090116010421935) · KDI 경제정보센터 num=286216
 *    9월 120.43 뉴시스 2026-10-02 (newsis.com/view/NISX20261002_0003812052)
 *   10월 120.73 KDI 경제정보센터 (eiec.kdi.re.kr/policy/materialView.do?num=288986, 2026-11-03 발표)
 *  → 1~10월 평균 119.549 → 119.55 (전년 116.61 대비 +2.5%).
 *  TODO(2026-12-31 발표 뒤): 2026년 연간 지수로 바꾼다. 12-31 발표분부터 지수 기준이 2025=100으로 바뀌므로
 *  새 지수 × 116.61/100(2025년의 2020=100 지수)으로 이 계열에 잇거나 계열 전체를 새 기준으로 옮긴다. */
export const CPI_LATEST = {
  year: 2026,
  value: 119.55,
  /** 화면·가이드·공유 카드 문구에 그대로 넣는다 */
  note: '2026년은 1~10월 평균(잠정)',
} as const

/** 한국 소비자물가지수 (Consumer Price Index, 2020=100)
 *  · 1965~2025: 통계청 연간 소비자물가 상승률(공표치, 소수 첫째 자리)을 2020=100에서 연도별로 누적 역산.
 *    2021~2025는 연간 지수 공표치(2025 = 116.61, 통계청 연간 소비자물가 동향).
 *    연간 상승률 반올림 탓에 KOSIS 지수(DT_1J22003)와 소수 둘째 자리 정도 차이가 날 수 있다 — 매년 1월 KOSIS 값으로 갱신.
 *  · 2026: CPI_LATEST (1~10월 평균, 잠정)
 *  · 1945~1964: 출처를 댈 수 있는 연간 계열이 없다. 1965년 공식 값에 이어지도록 둔 추정 앵커로, 자릿수 참고용이다.
 *    사이 연도는 로그 보간(해마다 같은 비율로 오른다고 봄) — 직선 보간은 앵커 사이에서 연 상승률이 톱니처럼 튄다. */
const CPI_KEY: [number, number][] = [
  [1945, 0.00087], // 해방 직후 (추정)
  [1948, 0.00543],
  [1950, 0.01628], // 한국전쟁 발발
  [1952, 0.05427], // 1차 화폐개혁 직전
  [1955, 0.326],   // 환 시기 초기
  [1958, 0.705],
  [1961, 1.411],
  [1962, 1.628],   // 2차 화폐개혁
  // ↓ 1965년부터 통계청 공식 시계열 (연도별, 보간 없음)
  [1965, 2.60], [1966, 2.90], [1967, 3.22], [1968, 3.56], [1969, 4.00],
  [1970, 4.64], [1971, 5.27], [1972, 5.89], [1973, 6.08], [1974, 7.55],
  [1975, 9.46], [1976, 10.91], [1977, 12.02], [1978, 13.76], [1979, 16.28],
  [1980, 20.95], [1981, 25.43], [1982, 27.26], [1983, 28.19], [1984, 28.83],
  [1985, 29.56], [1986, 30.38], [1987, 31.29], [1988, 33.52], [1989, 35.43],
  [1990, 38.47], [1991, 42.05], [1992, 44.66], [1993, 46.80], [1994, 49.75],
  [1995, 51.99], [1996, 54.54], [1997, 56.94], [1998, 61.21], [1999, 61.70],
  [2000, 63.12], [2001, 65.70], [2002, 67.54], [2003, 69.91], [2004, 72.42],
  [2005, 74.45], [2006, 76.09], [2007, 77.99], [2008, 81.66], [2009, 83.94],
  [2010, 86.38], [2011, 89.83], [2012, 91.81], [2013, 93.00], [2014, 94.21],
  [2015, 94.87], [2016, 95.82], [2017, 97.64], [2018, 99.11], [2019, 99.50],
  [2020, 100.00], [2021, 102.50], [2022, 107.72], [2023, 111.59], [2024, 114.18],
  [2025, 116.61],
  [CPI_LATEST.year, CPI_LATEST.value],  // 잠정 — 위 CPI_LATEST 주석
]

const CPI_MAP: Map<number, number> = (() => {
  const m = new Map<number, number>()
  // 키 포인트 입력
  for (const [y, c] of CPI_KEY) m.set(y, c)
  // 앵커 사이 연도는 로그 보간(연 상승률 일정)으로 채움 — 1965년 이후는 연도별 값이라 보간이 일어나지 않는다
  for (let i = 0; i < CPI_KEY.length - 1; i++) {
    const [y1, c1] = CPI_KEY[i]
    const [y2, c2] = CPI_KEY[i + 1]
    for (let y = y1 + 1; y < y2; y++) {
      const t = (y - y1) / (y2 - y1)
      m.set(y, Math.exp(Math.log(c1) + (Math.log(c2) - Math.log(c1)) * t))
    }
  }
  return m
})()

export const YEAR_MIN = 1945
export const YEAR_MAX = CPI_LATEST.year

/** 계산 가능한 연도로 묶기(정수 반올림 + 1945~YEAR_MAX) — eraFromYear와 cpi()가 같은 연도를 보게 한다 */
export function clampYear(year: number): number {
  return Math.max(YEAR_MIN, Math.min(YEAR_MAX, Math.round(year)))
}

export function cpi(year: number): number {
  return CPI_MAP.get(clampYear(year)) ?? CPI_KEY[CPI_KEY.length - 1][1]
}

// ─── 환산 ────────────────────────────────────────────────
export interface ConvertResult {
  /** 입력 금액을 입력 연도의 화폐 단위 그대로 표시 */
  inputDisplay: string
  /** 입력 금액을 현재 원(post-1962) 명목으로 단위 환산한 값 */
  inputAsCurrentNominal: number
  /** 대상 연도의 가치로 환산된 금액 (대상 연도의 화폐 단위 기준) */
  outputAmount: number
  /** 대상 연도의 화폐 단위 */
  outputEra: EraInfo
  /** 누적 인플레이션 배수 (대상 CPI / 입력 CPI) */
  inflationFactor: number
}

export function convert(amount: number, fromYearIn: number, toYearIn: number): ConvertResult {
  // 범위 밖 연도는 먼저 묶는다 — 묶지 않으면 eraFromYear(1940)는 '원', cpi(1940)는 1945년 값을 봐 단위와 지수가 어긋난다
  const fromYear = clampYear(fromYearIn)
  const toYear = clampYear(toYearIn)
  const fromEra = eraFromYear(fromYear)
  const toEra = eraFromYear(toYear)
  const fromCpi = cpi(fromYear)
  const toCpi = cpi(toYear)

  // 1) 입력 금액을 현재 원(post-1962) 명목 단위로 환산
  const inputCurrentBasis = amount * fromEra.toCurrentWon
  // 2) CPI 비율 적용 → 대상 연도의 현재 원 명목 단위
  const factor = toCpi / fromCpi
  const targetCurrentBasis = inputCurrentBasis * factor
  // 3) 대상 연도의 실제 화폐 단위로 역환산
  const outputAmount = targetCurrentBasis / toEra.toCurrentWon

  return {
    inputDisplay: `${fmt(amount)} ${fromEra.symbol} (${fromYear}년)`,
    inputAsCurrentNominal: inputCurrentBasis,
    outputAmount,
    outputEra: toEra,
    inflationFactor: factor,
  }
}

/** 시점별 가치(5년 단위) 한 점 — value는 그해 단위(圓·환·원) 그대로(표시용), won은 현재 원으로 맞춘 값(막대 길이용) */
export interface SeriesPoint { year: number; value: number; era: string; won: number }

/** fromYear의 amount가 두 연도 사이 각 시점(시작 연도, 5의 배수 연도, 끝 연도)에 얼마인지.
 *  막대는 won끼리 비교해야 한다 — value를 그대로 견주면 1962년 전후로 단위가 10배·1000배 달라 막대가 지그재그가 된다 */
export function valueSeries(amount: number, fromYear: number, toYear: number): SeriesPoint[] {
  const lo = Math.min(fromYear, toYear)
  const hi = Math.max(fromYear, toYear)
  const points: SeriesPoint[] = []
  const push = (y: number) => {
    const r = convert(amount, fromYear, y)
    points.push({ year: y, value: r.outputAmount, era: r.outputEra.symbol, won: r.outputAmount * r.outputEra.toCurrentWon })
  }
  if (lo % 5 !== 0) push(lo)
  for (let y = Math.ceil(lo / 5) * 5; y <= hi; y += 5) push(y)
  if (points[points.length - 1]?.year !== hi) push(hi)
  return points
}

export function fmt(n: number, maxFrac = 0): string {
  if (!isFinite(n)) return '0'
  if (n >= 1_000_000_000_000) return (n / 1_000_000_000_000).toFixed(2) + '조'
  if (n >= 100_000_000) return (n / 100_000_000).toFixed(2) + '억'
  if (n >= 10_000) return (n / 10_000).toFixed(2) + '만'
  return n.toLocaleString('ko-KR', { maximumFractionDigits: maxFrac })
}

export function fmtRaw(n: number, maxFrac = 0): string {
  if (!isFinite(n)) return '0'
  return Math.round(n).toLocaleString('ko-KR', { maximumFractionDigits: maxFrac })
}

/** 억·조 단위 한 자리 — 100 이상은 정수(123억), 그 아래는 소수 첫째 자리까지(1.1억·10억, '10.0억'처럼 0을 붙이지 않음) */
function unitNum(x: number, unit: string): string {
  const r = x >= 100 ? Math.round(x) : Math.round(x * 10) / 10
  return r.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + unit
}

/** 결과·시계열용 — 1억 미만은 전체 숫자(267,045), 1억 이상은 억/조(1.1억·123억·1,234억·1.5조) */
export function fmtMoney(n: number): string {
  if (!isFinite(n)) return '0'
  const v = Math.round(n)
  if (v >= 1_000_000_000_000) return unitNum(v / 1_000_000_000_000, '조')
  if (v >= 100_000_000) {
    const x = v / 100_000_000
    return Math.round(x) >= 10_000 ? unitNum(v / 1_000_000_000_000, '조') : unitNum(x, '억')   // 9,999.5억 → 1조
  }
  return v.toLocaleString('ko-KR')
}

/** 가격 카드의 환산값용 — 100만 이상은 만 단위(1,023만), 그 아래는 전체 숫자. 좁은 카드(360px)에서 한 줄에 들어가게 */
export function fmtCardWon(n: number): string {
  if (!isFinite(n)) return '0'
  const v = Math.round(n)
  if (v >= 100_000_000) return fmtMoney(v)
  if (v >= 1_000_000) return Math.round(v / 10_000).toLocaleString('ko-KR') + '만'
  return v.toLocaleString('ko-KR')
}

/** 프리셋 라벨용 — 1만/10만/100만/1000만 (불필요한 소수점 없음) */
export function fmtCompact(n: number): string {
  if (!isFinite(n)) return '0'
  if (n >= 100_000_000) { const v = n / 100_000_000; return (Number.isInteger(v) ? v : v.toFixed(1)) + '억' }
  if (n >= 10_000) { const v = n / 10_000; return (Number.isInteger(v) ? v : v.toFixed(1)) + '만' }
  return n.toLocaleString('ko-KR')
}

// ─── 시대별 가격 비교 (재미 비교) ────────────────────────────
/* 값은 출처를 댈 수 있는 것만 둔다(2026-12 점검). 카드마다 같은 자료(또는 같은 조사 기관)의 처음·최근 두 해.
   출처를 찾지 못한 커피·영화·휘발유·임금·아파트 카드와 연도 값은 뺐다. 화면에는 source를 카드 아래 한 줄로 보인다. */
export interface PriceItem {
  /** 가이드·테스트가 카드를 찾는 키 */
  id: 'jjajang' | 'bus' | 'ramen' | 'soju' | 'tuition'
  name: string
  /** 연도 → 가격 (해당 연도의 통용 화폐 단위). 첫 해·마지막 해만 쓴다 */
  prices: Record<number, number>
  /** 조사 기준(용량·지역 등) */
  note?: string
  /** 카드에 보이는 자료 줄 */
  source: string
}

export const PRICE_ITEMS: PriceItem[] = [
  // 한국물가정보 조사 — 1970년 첫 조사 100원, 2023년 전국 평균 6,361원(5년 전 5,011원에서 26.9%↑)
  //   메트로신문 2023-04-05 https://www.metroseoul.co.kr/article/20230405500280 · SBS Biz https://biz.sbs.co.kr/amp/article/20000113289
  { id: 'jjajang', name: '짜장면 한 그릇', prices: { 1970: 100, 2023: 6361 },
    note: '전국 평균', source: '한국물가정보 조사(메트로신문·SBS Biz 2023년 4월 보도)' },
  // 서울 시내버스 기본요금 — 1965년 8원 → 2023년 8월부터 1,500원(187.5배)
  //   아시아경제 2023-07-13 '8년 만에 서울버스 요금 인상' https://view.asiae.co.kr/article/2023071316373615345
  { id: 'bus', name: '서울 시내버스 기본요금', prices: { 1965: 8, 2023: 1500 },
    source: '아시아경제 2023년 7월 보도' },
  // 한국물가협회 '50년 주요 물가 길잡이' — 라면(120g 1개) 1983년 100원 → 2023년 820원,
  //   소주(360㎖) 1983년 270원 → 2023년 1,370원. 뉴시스 2023-10-16 https://www.newsis.com/view/NISX20231016_0002484454
  { id: 'ramen', name: '라면 한 개', prices: { 1983: 100, 2023: 820 },
    note: '120g 기준', source: '한국물가협회 조사(뉴시스 2023년 10월 보도)' },
  { id: 'soju', name: '소주 한 병', prices: { 1983: 270, 2023: 1370 },
    note: '360㎖ 기준', source: '한국물가협회 조사(뉴시스 2023년 10월 보도)' },
  // 사립대 연평균 등록금(명목) 2011년 7,684천원 → 2024년 7,627천원, 물가 반영 실질 21.9% 감소(같은 자료)
  //   한국대학교육협의회 자료 https://kcue.or.kr/_upload/pds/2025/01/24/application_a3b9ecdea9b348f152400f66c64f12a4.pdf
  //   (이 도구의 CPI로 계산한 실질 변동도 -21.9% — tests/historical-money.test.mts가 확인)
  { id: 'tuition', name: '사립대 연평균 등록금', prices: { 2011: 7_684_000, 2024: 7_627_000 },
    note: '4년제 사립, 명목', source: '한국대학교육협의회 자료(2025년 1월)' },
]

/** 가격 카드 한 장의 계산값 — 화면과 가이드·테스트가 같은 값을 쓰도록 여기서 계산 */
export interface PriceCard {
  item: PriceItem
  firstYear: number
  lastYear: number
  firstPrice: number
  lastPrice: number
  /** 첫 가격을 YEAR_MAX 가치로 */
  firstNowValue: number
  /** 첫 가격이 물가만큼만 올랐다면 마지막 해에 얼마였을지 */
  firstAtLastYear: number
  /** 마지막 가격 ÷ 물가로만 오른 값 — 1보다 크면 물가보다 더 올랐다(실질 상승) */
  realChange: number
}

/** '실질 +164%' 표기 — 카드와 가이드가 같은 반올림을 쓰게 */
export function fmtRealPct(realChange: number): string {
  const pct = Math.round((realChange - 1) * 100)
  return `${pct > 0 ? '+' : ''}${pct}%`
}

export function priceCard(item: PriceItem): PriceCard {
  const years = Object.keys(item.prices).map(Number).sort((a, b) => a - b)
  const firstYear = years[0]
  const lastYear = years[years.length - 1]
  const firstPrice = item.prices[firstYear]
  const lastPrice = item.prices[lastYear]
  const firstNowValue = convert(firstPrice, firstYear, YEAR_MAX).outputAmount
  const firstAtLastYear = convert(firstPrice, firstYear, lastYear).outputAmount
  return { item, firstYear, lastYear, firstPrice, lastPrice, firstNowValue, firstAtLastYear, realChange: lastPrice / firstAtLastYear }
}

// ─── 화폐개혁 연표 ───────────────────────────────────────
export interface ReformEvent {
  date: string
  title: string
  from: string
  to: string
  desc: string
}

export const REFORMS: ReformEvent[] = [
  { date: '1953-02-15', title: '1차 화폐개혁',
    from: '100 圓 (옛 원)', to: '1 환',
    desc: '한국전쟁 중 인플레이션 억제와 위조지폐 정리를 위해 단행. 단위 절하만이 아니라 일정 한도까지만 환전 허용으로 강제 저축 효과도 노림.' },
  { date: '1962-06-10', title: '2차 화폐개혁',
    from: '10 환', to: '1 원',
    desc: '5·16 이후 군사정부(국가재건최고회의)가 단행. 숨은 자금을 끌어내 산업 자금으로 쓰려 했으나 동원 효과는 제한적. 단위 절하만 정착됨.' },
]

/* ─── 결과 공유(2026-12, lib/shareSpec) — 화면의 [결과 이미지 공유]와 카카오톡 미리보기(/s/finance/historical-money)가 같이 쓴다 ─── */
/** 누적 배수 표기 — 10배 미만은 소수 둘째 자리(×1.23), 이상은 정수 */
export const fmtFactor = (f: number): string => (f < 10 ? f.toFixed(2) : Math.round(f).toLocaleString('ko-KR'))

/** p: 그해 돈 → 지금 돈, n: 지금 돈 → 그해 가치 */
export type MoneyShareDir = 'p' | 'n'
export interface MoneyShareInput { dir: MoneyShareDir; year: number; amount: number }

/** 공유 링크 ?d=p&y=1970&v=10000 — 셋 다 맞아야 한다(연도는 최신 연도 전해까지, 금액 1원~1,000조) */
export function historicalMoneyShareInput(p: URLSearchParams): MoneyShareInput | null {
  const dir = pickParam(p, 'd', ['p', 'n'] as const)
  const year = intParam(p, 'y', YEAR_MIN, YEAR_MAX - 1)
  const amount = decParam(p, 'v', 1, 1e15)
  return dir && year !== null && amount !== null ? { dir, year, amount } : null
}

export function historicalMoneyShare(i: MoneyShareInput): ShareSpec | null {
  if (!(i.amount > 0) || i.year < YEAR_MIN || i.year > YEAR_MAX - 1) return null
  const past = i.dir === 'p'
  const r = past ? convert(i.amount, i.year, YEAR_MAX) : convert(i.amount, YEAR_MAX, i.year)
  const inEra = eraFromYear(past ? i.year : YEAR_MAX)
  const out = `${fmtMoney(r.outputAmount)}${r.outputEra.symbol}`
  const input = `${fmtRaw(i.amount)}${inEra.symbol}`
  const basis = `통계청 소비자물가지수(CPI) 기준 추정 · ${CPI_LATEST.note}`
  return {
    card: past ? {
      tool: '한국 화폐가치 환산기',
      context: `${i.year}년 ${input}`,
      label: `${YEAR_MAX}년 돈으로 바꾸면`,
      value: out,
      lines: r.inflationFactor > 1 ? [{ label: '누적 물가 배수', value: `×${fmtFactor(r.inflationFactor)}` }] : [],
      basis,
    } : {
      tool: '한국 화폐가치 환산기',
      context: `${YEAR_MAX}년 ${input}`,
      label: `${i.year}년 당시 가치로는`,
      value: out,
      basis,
    },
    params: { d: i.dir, y: i.year, v: i.amount },
    text: past ? `${i.year}년 ${input}은 지금 돈으로 약 ${out}` : `지금 ${input}은 ${i.year}년에 약 ${out}`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function historicalMoneyQuickAnswer(): QuickAnswerSpec {
  const unit = eraFromYear(1970).symbol
  const a = convert(10_000, 1970, YEAR_MAX)
  const b = convert(10_000, 1990, YEAR_MAX)
  const va = `약 ${fmtMoney(a.outputAmount)}원`
  return {
    q: '옛날 1만원은 지금 돈으로 얼마일까?',
    a: `1970년 1만${unit}은 ${YEAR_MAX}년 돈으로 ${va}(물가 ×${fmtFactor(a.inflationFactor)}), 1990년 1만원은 약 ${fmtMoney(b.outputAmount)}원이에요.`,
    em: va,
    short: `1970년 1만${unit} → 지금 ${va}`,
    note: `통계청 소비자물가지수(CPI) 기준 추정 · ${CPI_LATEST.note}`,
  }
}
