// 자산 순위 계산기 — 데이터 & 계산 로직
// 국내: 국가데이터처·한국은행·금융감독원 「가계금융복지조사」 — 연도·기준일·요약값은 아래 SURVEY 한곳에 둔다.
//       상위 1%·0.5%·0.1% 컷은 국가데이터처가 공표하지 않는 값이라, NH투자증권 100세시대연구소가 같은 조사의
//       마이크로데이터로 분석한 보도치(NH_TOP_CUTS)를 쓴다.
// 세계: UBS Global Wealth Report 2025년판(2024년 말 기준, 성인 1인당) — UBS.
import { manwonKo, type QuickAnswerSpec } from '@/lib/quickAnswer'


export interface Point { p: number; v: number } // p: 하위 누적 백분율(%), v: 순자산

// ──────────────────────────────────────────────────────────
// 국내 기준 조사 — 다음 조사가 공표되면(매년 12월 초) 이 파일만 고친다:
//   SURVEY·SURVEY_LINKS·QUINTILES, NATIONAL의 p70·p90 앵커, NH_TOP_CUTS, AGE_GROUPS, REGIONS.
//   화면·가이드·FAQ 문구의 연도·기준일·숫자는 모두 여기서 보간한다(page.tsx·Client에 손으로 치지 않음).
//   2025년 조사(2025-03-31 기준, 2025-12-04 공표) — 보도로 확인한 값:
//     평균 4억 7,144만(전년 4억 4,894만, +5.0%) · 중앙값 2억 3,860만(1년 새 140만 감소 → 전년 2억 4,000만) ·
//     10억 이상 11.8%(전년 10.9%) · 3억 미만 57.0% · 하위 10%(1분위) 평균 −771만 ·
//     상위 10% 점유율 46.1%(전년 44.4%) · 지니계수 0.625(+0.014) ·
//     평균 부채 9,534만 = 금융부채 6,795만 + 임대보증금 2,739만(28.7%)
//     — 뉴시스 NISX20251204_0003428047 · 한국경제 2025120446121 · 다음 v/20251204120225971 ·
//       국가데이터처 보도자료(SURVEY_LINKS.release) · 경향신문 202512141126001(전년 점유율 44.4% → 46.1%)
//   아래 값은 옛 페이지의 조사 인용 그대로다(2026-12 재확인 못 함 — 다음 공표 때 원표로 함께 확인):
//     전·월세보증금 3,730만(금융자산의 약 27%) · 1분위 자산 중 보증금 36.6% · 5분위 평균 부동산 13억 3,828만 · QUINTILES
// ──────────────────────────────────────────────────────────
export const SURVEY = {
  year: 2025, // 「2025년 가계금융복지조사」
  asOf: '2025년 3월 말',
  published: '2025년 12월',
  mean: 47144, // 평균 순자산(만원)
  meanPrev: 44894, // 전년 조사 평균
  median: 23860, // 중앙값
  medianPrev: 24000, // 전년 중앙값
  share10eok: 11.8, // 순자산 10억 이상 가구 비율(%)
  share10eokPrev: 10.9,
  shareUnder3eok: 57.0, // 순자산 3억 미만 가구 비율(%)
  bottom10Mean: -771, // 순자산 하위 10%(1분위) 평균(만원)
  top10Share: 46.1, // 순자산 상위 10%(10분위) 점유율(%)
  top10SharePrev: 44.4,
  gini: 0.625, // 순자산 지니계수
  giniChg: 0.014, // 전년 대비(보도치)
  debt: 9534, // 평균 부채 = 금융부채 + 임대보증금
  debtFinancial: 6795,
  debtLease: 2739, // 임대보증금(내가 세입자에게 받은 보증금)
  debtLeaseShare: 28.7, // 부채 중 임대보증금 비중(%)
  depositAsset: 3730, // 내가 맡긴 전·월세보증금 평균(금융자산)
  depositShareOfFin: 27, // 금융자산 중 전·월세보증금 비중(약, %)
  q1DepositShare: 36.6, // 순자산 1분위(하위 20%) 자산 중 전·월세보증금 비중(%)
  q5RealEstate: 133828, // 순자산 5분위 평균 부동산(만원)
  quintileTables: '표 2-7·표 3-8', // 5분위 표의 원표 번호
} as const

/** 조사 이름 — '2025년 가계금융복지조사' */
export const SURVEY_NAME = `${SURVEY.year}년 가계금융복지조사`

/** 출처 바로가기 — build-tool-meta가 href를 상수로 풀 수 있게 평평한 객체로 둔다 */
export const SURVEY_LINKS = {
  // 국가데이터처 「2025년 가계금융복지조사 결과」 보도자료(검색 결과로 주소 확인, 2026-12)
  release: 'https://mods.go.kr/board.es?mid=b80501010000&bid=215&list_no=439535&act=view&mainXml=Y',
  // NH투자증권 100세시대연구소 상위 1% 분석 보도(2026-04-15) — 「'상위 1%' 부자 기준선 34억8000만원…1년새 5.5% 뛰었다」
  nhTop: 'https://news.nate.com/view/20260415n31095',
  // 같은 연구소의 연령대별 상위 1% 진입선 보도(뉴스웨이 2026-06-09)
  nhAge: 'https://www.newsway.co.kr/news/view?ud=2026060916411956960',
  // UBS Global Wealth Report 2025 보도자료(2025-06-18)
  ubs: 'https://www.ubs.com/global/en/media/display-page-ndp/en-20250618-gwr-2025.html',
}

/** 순자산 5분위별 자산 구성 — 「2025년 가계금융복지조사」 표 2-7·표 3-8(만원). net = 분위별 평균 자산 − 평균 부채(반올림 차이 있음) */
export const QUINTILES = [
  { q: 1, net: 1132, asset: 3890, realShare: 37.7 },
  { q: 2, net: 10462, asset: 15159, realShare: 53.4 },
  { q: 3, net: 24106, asset: 31642, realShare: 68.8 },
  { q: 4, net: 47853, asset: 58017, realShare: 75.0 },
  { q: 5, net: 152085, asset: 174590, realShare: 80.2 },
] as const
/** 전체 평균 행 — 평균 자산 5억 6,678만(보도 확인), 실물자산 비중 75.8% */
export const QUINTILE_TOTAL = { net: SURVEY.mean, asset: 56678, realShare: 75.8 } as const

// ──────────────────────────────────────────────────────────
// 상위 구간 컷 (가구 순자산, 만원) — 국가데이터처는 공표하지 않는다
//   NH투자증권 100세시대연구소가 「2025년 가계금융복지조사」 마이크로데이터로 분석(2026-04-15 보도):
//     상위 1% 34억 8,000만(전년 33억에서 +5.5%) · 0.5% 47억 4,000만 · 0.1% 97억 1,000만(전년 86억 7,000만에서 +12.0%)
//     — 네이트뉴스 20260415n31095 · 다음 v/20260415144501367(「"대한민국 상위 1% 기준은 자산 35억"…」)
//   상위 5% 15억 2,000만은 같은 연구소의 전년(2024년 조사) 분석값이다(알파경제 2025-04 보도) —
//   2025년 분석의 5% 컷은 보도에서 찾지 못해 그대로 두고, 화면에는 분석 연도를 붙인다.
// ──────────────────────────────────────────────────────────
export const NH_TOP_CUTS = {
  org: 'NH투자증권 100세시대연구소',
  survey: 2025, // 분석한 조사 연도
  reported: '2026년 4월',
  top1: 348000,
  top1Prev: 330000, // 전년(2024년 조사) 분석의 상위 1% — 같은 보도의 '33억에서 5.5% 상승'
  top05: 474000,
  top01: 971000,
  top5: 152000,
  top5Survey: 2024, // 상위 5% 컷은 전년 조사 분석값
} as const

// ──────────────────────────────────────────────────────────
// 전국 순자산 분포 (가구 기준, 단위: 만원) — 점과 점 사이는 직선 보간
//  ● 조사 실측: 중앙값(p50) · 3억 미만 비율(p57) · 10억 이상 비율(p88.2)
//  ● 옛 주석의 실측 인용: 4분위 중앙값 4.6억(= p70) · 5분위 중앙값 11억(= p90)
//  ● NH 분석: p95(2024년 조사) · p99·p99.5·p99.9(2025년 조사)
//  ● 그 외(p3~p40, p60, p80)는 조사 평균·지니에 대략 맞춘 보간 추정점 — 이 곡선의 평균 약 4.85억·지니 약 0.635
//    (조사 4.71억·0.625, 2026-12 계산). 테스트가 평균 ±5%·지니 ±0.02 안인지 확인한다.
//    p3 = 0: 옛 주석의 '순자산 음수 가구 3.0%'는 2025년 보도에서 확인하지 못했다(2026-12) — 값은 그대로 두고 추정점으로 본다.
//    알려진 차이: 이 곡선의 하위 10% 평균은 약 +250만으로 공표값(SURVEY.bottom10Mean −771만)과 다르다 —
//    10분위 경계값을 원표(KOSIS)로 확인하면 p0~p10을 다시 잡을 것(경계값은 블로그 한 곳에서만 봐서 2026-12에는 바꾸지 않음).
//  ● p0(−3,000만)·p100(200억)은 근거 없는 표시용 끝점 — 0.1% 컷 위는 '상위 0.1% 이내'로만 말한다(TOP_FLOOR).
// ──────────────────────────────────────────────────────────
export const NATIONAL: Point[] = [
  { p: 0, v: -3000 }, // 표시용 바닥 끝점
  { p: 3, v: 0 }, // 추정점
  { p: 10, v: 2000 },
  { p: 20, v: 5000 },
  { p: 30, v: 9500 },
  { p: 40, v: 16000 },
  { p: 50, v: SURVEY.median }, // 실측: 중앙값
  { p: SURVEY.shareUnder3eok, v: 30000 }, // 실측: 3억 미만 가구 비율
  { p: 60, v: 33500 },
  { p: 70, v: 46000 }, // 4분위 중앙값
  { p: 80, v: 66000 },
  { p: 100 - SURVEY.share10eok, v: 100000 }, // 실측: 10억 이상 가구 비율
  { p: 90, v: 110000 }, // 5분위 중앙값
  { p: 95, v: NH_TOP_CUTS.top5 }, // NH 분석(2024년 조사)
  { p: 99, v: NH_TOP_CUTS.top1 }, // NH 분석(2025년 조사)
  { p: 99.5, v: NH_TOP_CUTS.top05 },
  { p: 99.9, v: NH_TOP_CUTS.top01 },
  { p: 100, v: 2000000 }, // 표시용 천장 끝점
]

export const NATIONAL_MEAN = SURVEY.mean // 만원 (평균 순자산)
export const NATIONAL_MEDIAN = SURVEY.median // 만원 (실측 중앙값)

/** 자료가 받치는 가장 작은 '상위 %' — 마지막 근거 있는 컷(상위 0.1%). 그 위는 '상위 0.1% 이내'로만 표시 */
export const TOP_FLOOR = 0.1

// ──────────────────────────────────────────────────────────
// 세계 순자산 분포 (성인 1인당, 단위: USD) — UBS GWR 2025년판(2024년 말 기준)
//   피라미드: <$10k 40.7% / $10k~$100k 41.3% / $100k~$1M 16.4% / >$1M 1.6%
//   40.7%·41.3%는 2025년판 요약 보도로 확인(theprudentspeculator 'Key Points from the UBS GWR 2025').
//   16.4%·1.6%와 p99·p99.9 추정점은 옛 값 그대로 — 2026년판(2026-06) 구간은 원문 확인 뒤 함께 바꾼다.
// ──────────────────────────────────────────────────────────
export const UBS = { edition: 2025, asOf: '2024년 말' } as const
/** '2025년판' — 문구 보간용 */
export const UBS_LABEL = `${UBS.edition}년판`

export const GLOBAL: Point[] = [
  { p: 0, v: -3000 },
  { p: 40.7, v: 10000 }, // <$10k = 40.7%
  { p: 50, v: 14500 }, // 중앙값(보간)
  { p: 82.0, v: 100000 }, // <$100k = 82.0%
  { p: 98.4, v: 1000000 }, // <$1M = 98.4% (백만장자 1.6%)
  { p: 99.0, v: 1450000 }, // 상위 1%(추정)
  { p: 99.9, v: 6500000 }, // 상위 0.1%(추정)
  { p: 100, v: 100000000 },
]

export const USD_KRW = 1340 // 참고용 고정 환율 — 2026년 9월 초 근사(9/9 종가 약 1,336원). 실시간 환율 아님
export const USD_KRW_ASOF = '2026년 9월 초'

// ── 연령대별 평균 순자산 (가구주 연령계층 기준, 2025.3말, 만원) ──
//   2025년 가계금융복지조사 가구주 연령계층별 순자산 평균. 원 보도자료 표(국가데이터처·KOSIS)는
//   2026-09 검증 환경에서 열람이 막혀 보도 인용치를 교차 확인해 사용:
//     - 39세 이하 2억 1,950만(전년比 −0.9%)·40대 4억 8,389만(+7.4%)·50대 5억 5,161만(+7.9%)
//       — 문화일보 2026.2.12 「50대 5.5억 > 39세 이하 2.1억」(국가데이터처 인용)
//     - 29세 이하 1억 796만·30대 2억 5,060만·40대 4억 8,389만·50대 5억 5,161만·60세 이상 5억 3,591만
//       — 아주경제 2026.9.12 (2025 가계금융복지조사 인용)
//   정합성: 39세 이하(2억 1,950만)는 29세 이하·30대 값 사이에 있고, 60세 이상이 전국 평균(4억 7,144만)보다
//   높아야 연령대 가중 평균이 전국 평균과 맞음(옛 추정 4억 5,500만은 전국 평균보다 낮아 모순이었음).
//   다음 조사 공표(매년 12월) 때 KOSIS 원표로 갱신할 것.
//   top1 — 연령대별 상위 1% 진입선: NH투자증권 100세시대연구소, 2025년 조사 마이크로데이터 분석(2026-06-09 보도)
//     39세 이하 13억 1,000만 · 40대 32억 · 50대 34억 5,000만 · 60세 이상 44억 9,000만
//     — 뉴스웨이 2026060916411956960 · 다음 v/20260609171402793 (제목은 「…30대는 13억, 40대는 32억」, 본문 구분은 39세 이하)
//     그룹 곡선(전국 곡선 × 평균 비율)의 p99를 이 값으로 바꾼다 — p95 < top1 < p99.9를 테스트가 확인한다.
export interface Group { id: string; label: string; mean: number; real: boolean; top1?: number }
export const AGE_GROUPS: Group[] = [
  { id: 'u39', label: '39세 이하', mean: 21950, real: true, top1: 131000 },
  { id: '40s', label: '40대', mean: 48389, real: true, top1: 320000 },
  { id: '50s', label: '50대', mean: 55161, real: true, top1: 345000 },
  { id: '60p', label: '60세 이상', mean: 53591, real: true, top1: 449000 },
]

// ── 시도별 평균 순자산 (가구 기준, 2025.3말, 만원) ──
//   2025년 가계금융복지조사 시도별 평균 순자산 중 보도로 확인한 값만 둔다:
//     서울 7억 1,288만·세종 6억 648만·경기 5억 6,006만·제주 4억 8,103만(제주 '전국 4위')
//     — 제주매일 「제주 가구당 순자산 4억8103만원 '전국 4위'」(국가데이터처 인용), 전국 평균 4억 7,144만.
//     부산 3억 6,840만(자산 4억 5,385만) — 부산일보 2025-12-04 「부산 가구당 소득 6349만원, 전국 꼴찌에서 두번째」
//       (mobile.busan.com code=2025120409412599001)
//   나머지 12개 시·도도 조사가 공표하지만(KOSIS 시도별 통계표) 원표(KOSIS·국가데이터처·한국은행)를 열람할 수 없어
//   값을 확인하지 못했다. 지어낸 추정치를 쓰지 않도록 목록에서 뺐으며(옛 추정치 대전 4.85억은 공표 순위 4위 제주보다
//   높아 모순이었음), 원표나 보도로 확인하면 real:true로 추가할 것. 화면은 REGIONS를 그대로 돌리므로 여기만 고치면 된다.
export const SIDO_COUNT = 17 // 전국 광역자치단체(시·도) 수 — '나머지 N개 시·도' 문구 보간용
export const REGIONS: Group[] = [
  { id: 'seoul', label: '서울', mean: 71288, real: true },
  { id: 'sejong', label: '세종', mean: 60648, real: true },
  { id: 'gyeonggi', label: '경기', mean: 56006, real: true },
  { id: 'jeju', label: '제주', mean: 48103, real: true },
  { id: 'busan', label: '부산', mean: 36840, real: true },
]

// ──────────────────────────────────────────────────────────
// 입력 읽기
// ──────────────────────────────────────────────────────────

/** '5억 3천', '1.5억', '47,144', '-1억', '3억5천만원', '5백만' → 만원 단위 숫자. 숫자만 쓰면 만원으로 읽는다. 읽을 수 없으면 null
 *  (옛 parseNum은 숫자 아닌 글자를 지우고 읽어 '5억'을 5만원, '3억5천'을 35만원으로 계산했다) */
export function parseManwon(input: string): number | null {
  const s = input.replace(/[−–]/g, '-').replace(/[\s,원]/g, '')
  const m = s.match(/^(-)?(?:(\d+(?:\.\d+)?)조)?(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)천)?(?:(\d+(?:\.\d+)?)백)?(\d+(?:\.\d+)?)?만?$/)
  if (!m || !(m[2] || m[3] || m[4] || m[5] || m[6])) return null
  const n = (x?: string) => (x ? parseFloat(x) : 0)
  const v = n(m[2]) * 1e8 + n(m[3]) * 1e4 + n(m[4]) * 1e3 + n(m[5]) * 1e2 + n(m[6])
  return Number.isFinite(v) ? (m[1] ? -v : v) : null
}

// ──────────────────────────────────────────────────────────
// 보간 함수
// ──────────────────────────────────────────────────────────

/** 값 → 하위 누적 백분율(p, 0~100) */
export function percentileFromValue(points: Point[], value: number, logScale = false): number {
  const n = points.length
  if (value <= points[0].v) return points[0].p
  if (value >= points[n - 1].v) return points[n - 1].p
  for (let i = 0; i < n - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (value >= a.v && value <= b.v) {
      let t: number
      if (logScale && a.v > 0 && b.v > 0 && value > 0) {
        t = (Math.log(value) - Math.log(a.v)) / (Math.log(b.v) - Math.log(a.v))
      } else {
        t = (value - a.v) / (b.v - a.v)
      }
      return a.p + t * (b.p - a.p)
    }
  }
  return points[n - 1].p
}

/** 하위 누적 백분율(p) → 값 (역함수) */
export function valueFromPercentile(points: Point[], p: number, logScale = false): number {
  const n = points.length
  if (p <= points[0].p) return points[0].v
  if (p >= points[n - 1].p) return points[n - 1].v
  for (let i = 0; i < n - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (p >= a.p && p <= b.p) {
      const t = (p - a.p) / (b.p - a.p)
      if (logScale && a.v > 0 && b.v > 0) {
        return Math.exp(Math.log(a.v) + t * (Math.log(b.v) - Math.log(a.v)))
      }
      return a.v + t * (b.v - a.v)
    }
  }
  return points[n - 1].v
}

/** 시·도·연령대 곡선 — 전국 곡선을 그룹 평균 비율만큼 늘리거나 줄이고, 그룹의 상위 1% 진입선(top1)이 공표돼 있으면
 *  p99를 그 값으로 바꾼다(p95와 p99.9 사이의 늘린 점은 빼서 단조 증가를 지킨다) */
export function groupCurve(g: Group): Point[] {
  const k = g.mean / NATIONAL_MEAN
  const pts = NATIONAL.map((pt) => ({ p: pt.p, v: pt.v * k }))
  if (!g.top1) return pts
  return [...pts.filter((pt) => pt.p <= 95 || pt.p >= 99.9), { p: 99, v: g.top1 }].sort((a, b) => a.p - b.p)
}

export type Mode = 'nation' | 'region' | 'age' | 'world'

export interface RankResult {
  topPercent: number // 상위 % — 올림해서 '상위 N%' 안에 실제로 들게(컷 바로 아래가 '상위 10%'로 보이지 않게), beyond면 TOP_FLOOR
  beyond: boolean // 자료가 받치는 가장 높은 컷(상위 0.1%)보다 위 → '상위 0.1% 이내'로만 말한다
  percentile: number // 백분위(하위 누적 %, 0.1 단위 내림, 0~100)
  decile: number // 10분위 중 몇 분위 (1~10)
  median: number // 해당 기준 중앙값 (만원)
  top10: number // 상위 10% 컷 (만원)
  top1: number // 상위 1% 컷 (만원)
  toTop10: number // 상위 10%까지 더 필요한 금액 (만원, 0 이하면 이미 안)
  toTop1: number // 상위 1%까지 더 필요한 금액 (만원)
  basisLabel: string // "전국 가구" 등
  isEstimate: boolean // 추정 기반 여부
}

/** 만원 단위 순자산 → 순위 결과 */
export function computeRank(mode: Mode, valueManwon: number, groupId?: string): RankResult {
  let p: number
  let median: number
  let top10: number
  let top1: number
  let basisLabel: string
  let isEstimate = false

  const clampP = (x: number) => Math.max(0, Math.min(100, x))

  if (mode === 'world') {
    const usd = (valueManwon * 10000) / USD_KRW
    p = clampP(percentileFromValue(GLOBAL, usd, true))
    median = (valueFromPercentile(GLOBAL, 50, true) * USD_KRW) / 10000
    top10 = (valueFromPercentile(GLOBAL, 90, true) * USD_KRW) / 10000
    top1 = (valueFromPercentile(GLOBAL, 99, true) * USD_KRW) / 10000
    basisLabel = '세계 성인 1인'
    isEstimate = true
  } else if (mode === 'nation') {
    p = clampP(percentileFromValue(NATIONAL, valueManwon))
    median = NATIONAL_MEDIAN
    top10 = valueFromPercentile(NATIONAL, 90)
    top1 = valueFromPercentile(NATIONAL, 99)
    basisLabel = '전국 가구'
  } else {
    // region / age — 전국 분포를 그룹 평균으로 스케일(+ 공표된 그룹 상위 1% 진입선)
    const list = mode === 'region' ? REGIONS : AGE_GROUPS
    const g = list.find((x) => x.id === groupId) ?? list[0]
    const curve = groupCurve(g)
    p = clampP(percentileFromValue(curve, valueManwon))
    median = valueFromPercentile(curve, 50)
    top10 = valueFromPercentile(curve, 90)
    top1 = valueFromPercentile(curve, 99)
    basisLabel = `${g.label} 가구`
    isEstimate = true // 그룹 보정은 추정
  }

  const rawTop = 100 - p
  const beyond = rawTop < TOP_FLOOR - 1e-9
  const topRounded = beyond ? TOP_FLOOR : roundTopUp(rawTop)
  // 표시되는 상위%와 분위를 같은 올림값에서 도출 → "상위 10% = 10분위", "상위 11% = 9분위" 일치 보장
  const decile = Math.max(1, Math.min(10, 11 - Math.ceil(topRounded / 10)))

  return {
    topPercent: topRounded,
    beyond,
    // 백분위도 같은 방향(내림)으로 — 0.1% 컷 위는 근거 없는 천장 끝점 대신 99.9에서 멈춘다
    percentile: beyond ? 100 - TOP_FLOOR : Math.floor(p * 10 + 1e-6) / 10,
    decile,
    median,
    top10,
    top1,
    toTop10: top10 - valueManwon,
    toTop1: top1 - valueManwon,
    basisLabel,
    isEstimate,
  }
}

/** 상위 % 표기 — 올림(표시한 '상위 N%' 안에 실제로 든다). 10% 미만은 소수 1자리, 그 외 정수 */
function roundTopUp(x: number): number {
  if (x < 10) return Math.ceil(x * 10 - 1e-9) / 10
  return Math.ceil(x - 1e-9)
}

/** '12%' · '0.4%' · '0.1% 이내' — 화면·공유·가이드 표가 같은 문구를 쓰게 */
export function topLabel(r: Pick<RankResult, 'topPercent' | 'beyond'>): string {
  return r.beyond ? `${r.topPercent}% 이내` : `${r.topPercent}%`
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
export function wealthQuickAnswer(): QuickAnswerSpec {
  const r100 = (v: number) => Math.round(v / 100) * 100 // 100만원 단위
  const top10 = `약 ${manwonKo(r100(valueFromPercentile(NATIONAL, 90)))}`
  const top1 = `약 ${manwonKo(r100(valueFromPercentile(NATIONAL, 99)))}`
  return {
    q: '우리 집 순자산, 상위 10%는 얼마부터?',
    a: `전국 가구 순자산 상위 10%는 ${top10}부터, 상위 1%는 ${top1}부터예요. 한가운데(중앙값)는 ${manwonKo(NATIONAL_MEDIAN)}, 평균은 ${manwonKo(NATIONAL_MEAN)}입니다.`,
    em: top10,
    short: `상위 10% ${top10}부터 · 중앙값 ${manwonKo(NATIONAL_MEDIAN)}`,
    note: `${SURVEY_NAME}(${SURVEY.asOf} 기준) · 상위 1%는 ${NH_TOP_CUTS.org} 분석(${NH_TOP_CUTS.reported} 보도)`,
  }
}
