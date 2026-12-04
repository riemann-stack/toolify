/* ──────────────────────────────────────────────────────
   life/commute-time/commuteData.ts
   출퇴근 시간 백분위 — 2025 인구주택총조사 표본(20%) 통근 인구의 소요시간 분포
   ──────────────────────────────────────────────────────
   근거 (2026-12-02 KOSIS 원표 수집, 값은 표 그대로 — KOSIS 갱신 2026-11-24)
   - 국가데이터처 「통근·통학별/소요시간별/이용 교통수단별 인구(12세 이상)-시군구」 DT_1PA2504 (2025)
     '통근'(일하러 다니는 사람)만 쓴다 — 통학은 뺐다. 전국 24,489,470명.
     표 각주: 12세 이상 내·외국인, 일반·집단·집단시설가구 / 일과 학업을 함께 하면 주된 활동 하나로 집계 /
     교통수단은 최종 통근지까지 주로 이용하는 수단(출근 기준) / 소수점 있는 가중값이라 합계가 몇 명 다를 수 있음.
   - 소요시간은 표의 7개 구간(15분 미만 … 120분 이상) 건수뿐이라, 구간 안에서는 고르게 퍼져 있다고 보고
     선형 보간한다(묶음 자료 백분위의 표준 방법). 위 끝이 없는 120분 이상은 120~180분으로 둔다.
   - 교통수단별 표는 전국만 있다(시도 × 수단 교차는 쓰지 않는다).
   ────────────────────────────────────────────────────── */

import { intParam, type ShareSpec } from '@/lib/shareSpec'

export interface CommuteGroup {
  /** 표의 이름 그대로 */
  id: string
  /** 화면 이름 */
  short: string
  total: number
  /** [15분 미만, 15~30, 30~45, 45~60, 60~90, 90~120, 120분 이상] (명) */
  bands: number[]
}

/** 구간 경계(분) — 마지막 180은 위 끝이 없는 '120분 이상'을 보간하려고 둔 가정값 */
export const EDGES = [0, 15, 30, 45, 60, 90, 120, 180] as const
export const BAND_LABELS = ['15분 미만', '15~30분', '30~45분', '45~60분', '60~90분', '90~120분', '120분 이상'] as const
export const MINUTES_MAX = 300

export const REGIONS: CommuteGroup[] = [
  { id: '전국', short: '전국', total: 24489470, bands: [4679871, 6113528, 7348650, 1077361, 3955037, 861948, 453075] },
  { id: '동부', short: '동 지역(도시)', total: 20139103, bands: [3068470, 4879557, 6388945, 974305, 3641836, 788691, 397300] },
  { id: '읍부', short: '읍 지역', total: 2464892, bands: [781420, 730243, 599709, 66456, 205034, 48380, 33650] },
  { id: '면부', short: '면 지역', total: 1885475, bands: [829981, 503727, 359997, 36600, 108168, 24877, 22124] },
  { id: '서울특별시', short: '서울', total: 4584243, bands: [448813, 723779, 1525797, 343938, 1247069, 208347, 86500] },
  { id: '부산광역시', short: '부산', total: 1451243, bands: [239212, 342842, 511708, 77549, 235274, 28653, 16005] },
  { id: '대구광역시', short: '대구', total: 1063691, bands: [184331, 291857, 391596, 49021, 120839, 13660, 12387] },
  { id: '인천광역시', short: '인천', total: 1528655, bands: [188492, 319940, 488714, 68421, 311396, 96936, 54756] },
  { id: '광주광역시', short: '광주', total: 658645, bands: [115595, 209192, 240614, 21894, 57819, 6783, 6748] },
  { id: '대전광역시', short: '대전', total: 682669, bands: [124796, 196903, 238575, 27771, 72849, 9485, 12290] },
  { id: '울산광역시', short: '울산', total: 519685, bands: [112099, 181338, 172250, 14702, 33285, 3483, 2527] },
  { id: '세종특별자치시', short: '세종', total: 186989, bands: [37092, 56145, 53993, 10084, 21213, 3787, 4673] },
  { id: '경기도', short: '경기', total: 6739318, bands: [903844, 1474568, 2001820, 297345, 1439642, 428436, 193663] },
  { id: '강원도', short: '강원', total: 709568, bands: [280690, 236477, 129934, 12086, 31539, 8078, 10764] },
  { id: '충청북도', short: '충북', total: 775485, bands: [231109, 251198, 201115, 21832, 53046, 8590, 8596] },
  { id: '충청남도', short: '충남', total: 1037094, bands: [323992, 334573, 255168, 27416, 70317, 13195, 12433] },
  { id: '전라북도', short: '전북', total: 786981, bands: [251210, 262224, 197518, 19471, 44423, 5284, 6852] },
  { id: '전라남도', short: '전남', total: 806128, bands: [300823, 261250, 185182, 14877, 34674, 4310, 5011] },
  { id: '경상북도', short: '경북', total: 1136409, bands: [398886, 383729, 261224, 22746, 52958, 8198, 8669] },
  { id: '경상남도', short: '경남', total: 1492798, bands: [433460, 481501, 413130, 39300, 101858, 13225, 10325] },
  { id: '제주특별자치도', short: '제주', total: 329870, bands: [105425, 106012, 80313, 8907, 26836, 1501, 876] },
]
export const MODES: CommuteGroup[] = [
  { id: '걸어서만 이동', short: '걸어서만', total: 3182114, bands: [1774217, 998323, 357085, 18075, 34040, 199, 175] },
  { id: '자전거', short: '자전거', total: 367547, bands: [121069, 144201, 81012, 5014, 15491, 496, 264] },
  { id: '승용차,승합차(벤)', short: '승용차·승합차', total: 12898672, bands: [2223629, 3767614, 4188906, 483563, 1729334, 312707, 192919] },
  { id: '화물차(트럭)', short: '화물차', total: 668169, bands: [215718, 142401, 157131, 15904, 99257, 16596, 21162] },
  { id: '광역,시내,마을버스', short: '버스(광역·시내·마을)', total: 2342243, bands: [112832, 495376, 1017143, 135424, 446541, 95409, 39519] },
  { id: '통근·통학차량', short: '통근버스(회사·학교 차량)', total: 750739, bands: [55069, 163535, 268231, 43421, 167839, 36186, 16459] },
  { id: '고속,시외버스', short: '고속·시외버스', total: 56657, bands: [7, 1081, 7180, 3968, 18712, 10067, 15642] },
  { id: '전철,지하철', short: '전철·지하철', total: 2534511, bands: [38230, 177445, 820862, 248814, 958659, 223368, 67132] },
  { id: '철도', short: '철도', total: 58943, bands: [744, 881, 4376, 2405, 16053, 10363, 24121] },
  { id: '택시', short: '택시', total: 75054, bands: [35555, 28082, 11054, 364, 0, 0, 0] },  // 60분 이상 칸은 표에서 '-'
  { id: '개인형 이동장치', short: '개인형 이동장치(킥보드 등)', total: 134328, bands: [67700, 47258, 18176, 1194, 0, 0, 0] },  // 60분 이상 칸은 표에서 '-'
  { id: '복합수단', short: '여러 수단 갈아타기', total: 1351427, bands: [715, 127143, 407630, 118590, 466709, 156083, 74558] },
]

export const ALL_GROUPS = [...REGIONS, ...MODES]
export function findGroup(id: string): CommuteGroup | undefined {
  return ALL_GROUPS.find((g) => g.id === id)
}
export const isMode = (g: CommuteGroup) => MODES.includes(g)

/** t분이 들어가는 구간 번호 */
export function bandOf(t: number): number {
  for (let i = 0; i < 6; i++) if (t < EDGES[i + 1]) return i
  return 6
}

export interface CommuteRank {
  group: CommuteGroup
  minutes: number
  band: number
  /** 출근이 나보다 짧은 사람(%) — 구간 안 선형 보간 */
  shorter: number
  /** 내 구간보다 확실히 짧은(아래 구간) 사람(%) */
  belowBand: number
  /** 내 구간 사람(%) */
  inBand: number
  /** 내 구간보다 확실히 긴(위 구간) 사람(%) */
  aboveBand: number
  /** 100명 줄에서 짧은 쪽부터 몇 번째(1~100) */
  rank: number
  /** 같은 구간이 차지하는 자리 [처음, 끝] */
  rankFrom: number
  rankTo: number
}

export function commuteRank(group: CommuteGroup, minutesRaw: number | string): CommuteRank | null {
  const t = typeof minutesRaw === 'number' ? minutesRaw : parseFloat(String(minutesRaw))
  if (!Number.isFinite(t) || t < 0 || t > MINUTES_MAX) return null
  const sum = group.bands.reduce((a, b) => a + b, 0)
  const pct = group.bands.map((n) => (n / sum) * 100)
  const band = bandOf(t)
  const belowBand = pct.slice(0, band).reduce((a, b) => a + b, 0)
  const inBand = pct[band]
  const aboveBand = Math.max(0, 100 - belowBand - inBand)
  const lo = EDGES[band], hi = EDGES[band + 1]
  const f = Math.min(1, Math.max(0, (t - lo) / (hi - lo)))
  const shorter = belowBand + inBand * f
  const rankFrom = Math.min(100, Math.floor(belowBand) + 1)
  const rankTo = Math.min(100, Math.max(rankFrom, Math.ceil(belowBand + inBand)))
  const rank = Math.min(rankTo, Math.max(rankFrom, Math.floor(shorter) + 1))
  return { group, minutes: t, band, shorter, belowBand, inBand, aboveBand, rank, rankFrom, rankTo }
}

/** 구간 비율(%) */
export function bandShares(group: CommuteGroup): number[] {
  const sum = group.bands.reduce((a, b) => a + b, 0)
  return group.bands.map((n) => (n / sum) * 100)
}

/** 편도 60분 이상 비율(%) */
export function shareOver60(group: CommuteGroup): number {
  const p = bandShares(group)
  return p[4] + p[5] + p[6]
}

/** 편도 30분 미만 비율(%) */
export function shareUnder30(group: CommuteGroup): number {
  const p = bandShares(group)
  return p[0] + p[1]
}

/** 1년 출퇴근 시간(시간) — 편도 t분 × 왕복 2 × 근무일 */
export const WORKDAYS_PER_YEAR = 250
export function yearlyHours(oneWayMin: number, days = WORKDAYS_PER_YEAR): number {
  return (oneWayMin * 2 * days) / 60
}

/* ─── 표기·결과 공유(2026-12, lib/shareSpec) — 화면·[결과 이미지 공유]·카카오톡 미리보기(/s/life/commute-time)가 같이 쓴다 ─── */
/** 출근 수단별 주어 — 조사(로/으로)까지 손으로 맞춘 문구 */
const MODE_WHO: Record<string, string> = {
  '걸어서만 이동': '걸어서 출근하는 사람',
  '자전거': '자전거로 출근하는 사람',
  '승용차,승합차(벤)': '승용차·승합차로 출근하는 사람',
  '화물차(트럭)': '화물차로 출근하는 사람',
  '광역,시내,마을버스': '버스로 출근하는 사람',
  '통근·통학차량': '통근버스로 출근하는 사람',
  '고속,시외버스': '고속·시외버스로 출근하는 사람',
  '전철,지하철': '전철·지하철로 출근하는 사람',
  '철도': '기차(철도)로 출근하는 사람',
  '택시': '택시로 출근하는 사람',
  '개인형 이동장치': '전동킥보드 등 개인형 이동장치로 출근하는 사람',
  '복합수단': '여러 수단을 갈아타며 출근하는 사람',
}

/** '전국 통근자' · '서울 통근자' · '버스로 출근하는 사람' */
export function commuteWho(group: CommuteGroup): string {
  if (isMode(group)) return MODE_WHO[group.id] ?? `${group.short} 이용자`
  return group.id === '전국' ? '전국 통근자' : `${group.short} 통근자`
}

/** 45 → '45분', 90 → '1시간 30분' */
export function minLabel(t: number): string {
  if (t < 60) return `${t}분`
  const h = Math.floor(t / 60), m = t % 60
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`
}

const pct1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export interface CommuteShareInput { minutes: number; groupId: string }

/** 공유 링크 ?t=45&g=서울특별시 — t는 정수 분, g가 없으면 전국 */
export function commuteShareInput(p: URLSearchParams): CommuteShareInput | null {
  const minutes = intParam(p, 't', 0, MINUTES_MAX)
  const g = p.get('g')
  const group = g === null ? REGIONS[0] : findGroup(g)
  return minutes !== null && group ? { minutes, groupId: group.id } : null
}

export function commuteShare(i: CommuteShareInput): ShareSpec | null {
  const group = findGroup(i.groupId)
  const r = group ? commuteRank(group, i.minutes) : null
  if (!group || !r) return null
  const who = commuteWho(group)
  return {
    card: {
      tool: '출퇴근 시간 백분위 계산기',
      context: `${group.short} · 편도 ${minLabel(r.minutes)}`,
      label: `${who} 100명 중`,
      value: `짧은 쪽에서 ${r.rank}번째`,
      lines: [
        { label: '1시간 이상 걸리는 사람', value: `${pct1(shareOver60(group))}%` },
        { label: `1년 출퇴근(${WORKDAYS_PER_YEAR}일)`, value: `${Math.round(yearlyHours(r.minutes)).toLocaleString('ko-KR')}시간` },
      ],
      basis: '2025 인구주택총조사 표본 통근 인구로 추정',
    },
    params: { t: r.minutes, g: group.id === '전국' ? undefined : group.id },
    text: `편도 ${minLabel(r.minutes)} 출근은 ${who} 100명 중 짧은 쪽에서 ${r.rank}번째`,
  }
}
