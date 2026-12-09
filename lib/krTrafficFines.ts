/* ──────────────────────────────────────────────────────
   lib/krTrafficFines.ts
   교통 범칙금(경찰 현장 단속)·과태료(무인 단속)·운전면허 벌점·누산 벌점 처분 기준 — 단일 소스
   기준일: 2026-12-09 — 국가법령정보센터 원문(표는 별표 PDF를 직접 읽어 옮김)
     · 도로교통법 [시행 2026.12.3] [법률 제21728호, 2026.6.2 일부개정]
     · 도로교통법 시행령 [시행 2026.12.3] [대통령령 제36881호, 2026.12.1 일부개정]
     · 도로교통법 시행규칙 [시행 2026.12.3] [행정안전부령 제658호, 2026.12.3 일부개정]
     · 질서위반행위규제법 [시행 2026.10.2] [법률 제21490호] · 같은 법 시행령 [시행 2026.6.30] [대통령령 제36452호]
   표(별표):
     · 시행령 별표 6  과태료의 부과기준(제88조제4항 본문) <개정 2025.3.18>
     · 시행령 별표 7  어린이보호구역 및 노인·장애인보호구역에서의 과태료 부과기준(제88조제4항 단서) <개정 2020.12.1>
     · 시행령 별표 8  범칙행위 및 범칙금액(운전자)(제93조제1항) <개정 2025.6.2>
     · 시행령 별표 10 어린이보호구역 및 노인·장애인보호구역에서의 범칙행위 및 범칙금액(제93조제2항) <개정 2022.7.11>
     · 시행규칙 별표 28 운전면허 취소·정지처분 기준(제91조제1항) <개정 2025.12.2>
     · 시행규칙 별표 39 과태료의 감경기준(제146조) <개정 2021.12.31>
   주소: https://www.law.go.kr/법령/도로교통법 · https://www.law.go.kr/법령/도로교통법시행령 ·
         https://www.law.go.kr/법령/도로교통법시행규칙 · https://www.law.go.kr/법령/질서위반행위규제법 ·
         별표는 https://www.law.go.kr/lsBylInfoPLinkR.do?bylCls=BE&lsNm=도로교통법+시행령&bylNo=0008&bylBrNo=00 꼴(bylNo = 별표 번호)
   사용처: finance/traffic-fine (trafficFineUtils가 화면·해설 문구를 만든다)
   범위: 차종은 표의 승합자동차등·승용자동차등·이륜자동차등만(자전거등·손수레등·개인형 이동장치는 다루지 않는다).
         소방시설 주변 주정차(제32조제6호, 별표 6 제6의2호·별표 8 제3의3호)와 어린이보호구역 횡단보도 앞 일시정지(제27조제7항)는 뺐다.
   ────────────────────────────────────────────────────── */

/* ═══════════ 차종 · 장소 ═══════════ */

/** 표의 차종 칸 — 시행령 별표 6·7·8·10 비고 1~3 */
export type VehicleClass = 'van' | 'car' | 'moto'
export interface VehicleDef { id: VehicleClass; label: string; short: string; members: string }
/** 고르는 순서(가장 흔한 승용 먼저). members는 비고의 정의 그대로 */
export const VEHICLE_CLASSES: readonly VehicleDef[] = [
  { id: 'car', label: '승용자동차등', short: '승용', members: '승용자동차, 4톤 이하 화물자동차' },
  { id: 'van', label: '승합자동차등', short: '승합', members: '승합자동차, 4톤 초과 화물자동차, 특수자동차, 건설기계, 노면전차' },
  { id: 'moto', label: '이륜자동차등', short: '이륜', members: '이륜자동차, 원동기장치자전거(개인형 이동장치 제외)' },
]
export const vehicleDef = (v: VehicleClass): VehicleDef => VEHICLE_CLASSES.find(d => d.id === v) ?? VEHICLE_CLASSES[0]

/** 장소 — 어린이보호구역·노인·장애인보호구역은 정한 시간 안에서만 무거운 표(별표 7·10, 별표 28 (주)4)를 쓴다 */
export type ZoneId = 'none' | 'child' | 'senior'
export const ZONES: readonly { id: ZoneId; label: string }[] = [
  { id: 'none', label: '일반 도로' },
  { id: 'child', label: '어린이보호구역' },
  { id: 'senior', label: '노인·장애인보호구역' },
]
/** 보호구역 가중 시간 — 시행령 제88조제4항 단서·제93조제2항, 별표 28 (주)4 '오전 8시부터 오후 8시까지' (24시간제 시각) */
export const ZONE_HOURS = { from: 8, to: 20 } as const
/** '오전 8시~오후 8시' */
export function zoneHoursText(): string {
  const h = (n: number) => (n < 12 ? `오전 ${n}시` : n === 12 ? '낮 12시' : `오후 ${n - 12}시`)
  return `${h(ZONE_HOURS.from)}~${h(ZONE_HOURS.to)}`
}

/* ═══════════ 금액 표 ═══════════ */

/** 승합·승용·이륜 순(표 표기 순) 금액(원). null = 그 차종 칸이 표에 없음 */
export type Won3 = readonly [van: number | null, car: number | null, moto: number | null]
const IDX: Record<VehicleClass, 0 | 1 | 2> = { van: 0, car: 1, moto: 2 }
export const pick3 = (w: Won3, v: VehicleClass): number | null => w[IDX[v]]

/* ─── 속도위반(법 제17조제3항) — 초과 속도 구간 ───
   별표 8 범칙금: 제46호(20 이하)·제6호(20 초과 40 이하)·제2호(40 초과 60 이하)·제1호(60 초과)
   80 초과는 범칙행위가 아니다 — 법 제154조제9호(80 초과)·제153조제2항제2호(100 초과)의 형사처벌 조항(아래 SPEED_CRIMES)
   별표 6 과태료: 제4호 라·다·나·가(가 = 60 초과 한 칸) / 별표 7 과태료: 제2호 라·다·나·가 / 별표 10 범칙금: 제3호 라·다·나·가
   별표 28 벌점: 제15호(20 초과 40 이하) 15 · 제9호(40 초과 60 이하) 30 · 제3호의2(60 초과 80 이하) 60 · 제3호(80 초과 100 이하) 80 · 제1호(100 초과) 100
     (주)4 가: 보호구역 8~20시 제1호·제3호 → 120점 / 나: 제3호의2·제9호·제15호 → 2배 / 제15호의2: 어린이보호구역 8~20시 20 이하 → 15점 */
export type SpeedBand = 'le20' | 'to40' | 'to60' | 'to80' | 'to100' | 'over100'
export interface SpeedBandDef { id: SpeedBand; lo: number; hi: number | null }
/** lo 초과 hi 이하(km/h). le20은 0 초과 20 이하, over100은 100 초과 */
export const SPEED_BANDS: readonly SpeedBandDef[] = [
  { id: 'le20', lo: 0, hi: 20 },
  { id: 'to40', lo: 20, hi: 40 },
  { id: 'to60', lo: 40, hi: 60 },
  { id: 'to80', lo: 60, hi: 80 },
  { id: 'to100', lo: 80, hi: 100 },
  { id: 'over100', lo: 100, hi: null },
]
export const speedBandDef = (b: SpeedBand): SpeedBandDef => SPEED_BANDS.find(d => d.id === b) ?? SPEED_BANDS[1]
/** '20km/h 이하' · '20km/h 초과 40km/h 이하' · '100km/h 초과' */
export function speedBandText(b: SpeedBand): string {
  const d = speedBandDef(b)
  if (d.lo === 0) return `${d.hi}km/h 이하`
  if (d.hi === null) return `${d.lo}km/h 초과`
  return `${d.lo}km/h 초과 ${d.hi}km/h 이하`
}
/** 칩에 쓰는 짧은 글자 — '20 이하' · '20~40' · '100 초과' (단위 km/h는 칸 이름에) */
export function speedBandShort(b: SpeedBand): string {
  const d = speedBandDef(b)
  if (d.lo === 0) return `${d.hi} 이하`
  if (d.hi === null) return `${d.lo} 초과`
  return `${d.lo}~${d.hi}`
}

/** 별표 8 — 속도위반 범칙금(일반). null = 범칙금 대상 아님(형사처벌) */
export const SPEED_FINE: Record<SpeedBand, Won3 | null> = {
  le20: [30_000, 30_000, 20_000],      // 제46호
  to40: [70_000, 60_000, 40_000],      // 제6호
  to60: [100_000, 90_000, 60_000],     // 제2호
  to80: [130_000, 120_000, 80_000],    // 제1호(60km/h 초과)
  to100: null,                         // 법 제154조제9호
  over100: null,                       // 법 제153조제2항제2호
}
/** 별표 10 제3호 — 보호구역(8~20시) 속도위반 범칙금 */
export const SPEED_FINE_ZONE: Record<SpeedBand, Won3 | null> = {
  le20: [60_000, 60_000, 40_000],      // 라
  to40: [100_000, 90_000, 60_000],     // 다
  to60: [130_000, 120_000, 80_000],    // 나
  to80: [160_000, 150_000, 100_000],   // 가(60km/h 초과)
  to100: null,
  over100: null,
}
/** 별표 10 비고 5 — 제3호가목(60km/h 초과) 범칙금에 가산금을 더할 때 최대 부과금액 */
export const ZONE_SPEED_FINE_CAP = 200_000
/** 별표 6 제4호 — 속도위반 과태료(고용주등). 가목 '60km/h 초과' 한 칸이 80·100 초과까지 덮는다 */
export const SPEED_PENALTY: Record<SpeedBand, Won3> = {
  le20: [40_000, 40_000, 30_000],      // 라
  to40: [80_000, 70_000, 50_000],      // 다
  to60: [110_000, 100_000, 70_000],    // 나
  to80: [140_000, 130_000, 90_000],    // 가
  to100: [140_000, 130_000, 90_000],   // 가
  over100: [140_000, 130_000, 90_000], // 가
}
/** 별표 7 제2호 — 보호구역(8~20시) 속도위반 과태료 */
export const SPEED_PENALTY_ZONE: Record<SpeedBand, Won3> = {
  le20: [70_000, 70_000, 50_000],      // 라
  to40: [110_000, 100_000, 70_000],    // 다
  to60: [140_000, 130_000, 90_000],    // 나
  to80: [170_000, 160_000, 110_000],   // 가
  to100: [170_000, 160_000, 110_000],  // 가
  over100: [170_000, 160_000, 110_000],// 가
}
/** 별표 28 3.가 — 속도위반 벌점(일반) */
export const SPEED_POINTS: Record<SpeedBand, number> = { le20: 0, to40: 15, to60: 30, to80: 60, to100: 80, over100: 100 }
/** 별표 28 (주)4·제15호의2 — 보호구역(8~20시) 속도위반 벌점. 20 이하 15점은 어린이보호구역만(제15호의2) */
export const SPEED_POINTS_ZONE: Record<Exclude<ZoneId, 'none'>, Record<SpeedBand, number>> = {
  child: { le20: 15, to40: 30, to60: 60, to80: 120, to100: 120, over100: 120 },
  senior: { le20: 0, to40: 30, to60: 60, to80: 120, to100: 120, over100: 120 },
}
/** 별표 28 (주)4 — 보호구역 가중: 가목(100 초과·80 초과 100 이하) 고정 점수, 나목 배수 */
export const ZONE_POINTS_FIXED = 120
export const ZONE_POINTS_MULTIPLIER = 2

/* ─── 형사처벌(범칙금 대상이 아닌 과속) — 도로교통법 벌칙 ─── */
export interface CrimeRule { overKmh: number; times: number; prisonYears: number | null; fineWonMax: number; detention: boolean; ref: string }
export const SPEED_CRIMES = {
  /** 제154조제9호 — 최고속도보다 80km/h 초과(아래 두 경우 제외): 30만원 이하의 벌금이나 구류 */
  over80: { overKmh: 80, times: 1, prisonYears: null, fineWonMax: 300_000, detention: true, ref: '도로교통법 제154조제9호' },
  /** 제153조제2항제2호 — 100km/h 초과: 100만원 이하의 벌금 또는 구류 */
  over100: { overKmh: 100, times: 1, prisonYears: null, fineWonMax: 1_000_000, detention: true, ref: '도로교통법 제153조제2항제2호' },
  /** 제151조의2제2호 — 100km/h 초과로 3회 이상: 1년 이하의 징역이나 500만원 이하의 벌금 (+ 별표 28 2. 제6호의4 면허 취소) */
  over100x3: { overKmh: 100, times: 3, prisonYears: 1, fineWonMax: 5_000_000, detention: false, ref: '도로교통법 제151조의2제2호' },
} as const satisfies Record<string, CrimeRule>
/** 제153조제2항제1호 — 고속도로·자동차전용도로·중앙분리대가 있는 도로에서 중앙선(제13조제3항)을 고의로 침범: 100만원 이하의 벌금 또는 구류 */
export const CENTERLINE_CRIME = { fineWonMax: 1_000_000, detention: true, ref: '도로교통법 제153조제2항제1호' } as const

/* ─── 그 밖의 위반 ─── */
export type ViolationId =
  | 'speed' | 'signal' | 'center' | 'crosswalk' | 'phone' | 'uturn' | 'overtake' | 'noOvertake' | 'junction'
  | 'busLane' | 'laneChange' | 'solidLine' | 'cutIn' | 'turnSignal' | 'distance'
  | 'hwShoulder' | 'hwBusLane' | 'hwLane' | 'hwDistance' | 'seatbelt' | 'helmet' | 'parking'
export type ViolationGroup = '속도·신호' | '차로·진로' | '보행자·교차로' | '고속도로' | '운전자 의무' | '주정차'
export interface ViolationDef {
  id: ViolationId
  label: string
  group: ViolationGroup
  /** 근거 조문(도로교통법) */
  article: string
  /** 고속도로·자동차전용도로에서만 — 이륜자동차등은 긴급자동차가 아니면 통행할 수 없다(법 제63조) */
  highway?: true
  /** 이 차종에서만 고를 수 있다 */
  only?: readonly VehicleClass[]
}
export const VIOLATIONS: readonly ViolationDef[] = [
  { id: 'speed', label: '속도위반(과속)', group: '속도·신호', article: '제17조제3항' },
  { id: 'signal', label: '신호·지시 위반', group: '속도·신호', article: '제5조' },
  { id: 'center', label: '중앙선 침범', group: '차로·진로', article: '제13조제3항' },
  { id: 'uturn', label: '불법 유턴·횡단·후진', group: '차로·진로', article: '제18조' },
  { id: 'overtake', label: '앞지르기 방법 위반', group: '차로·진로', article: '제21조제1항·제3항' },
  { id: 'noOvertake', label: '앞지르기 금지 시기·장소 위반', group: '차로·진로', article: '제22조' },
  { id: 'busLane', label: '버스전용차로 통행(일반도로)', group: '차로·진로', article: '제15조제3항' },
  { id: 'laneChange', label: '진로변경 방법 위반', group: '차로·진로', article: '제19조제3항' },
  { id: 'solidLine', label: '실선 구간에서 진로변경', group: '차로·진로', article: '제14조제5항' },
  { id: 'cutIn', label: '끼어들기', group: '차로·진로', article: '제23조' },
  { id: 'turnSignal', label: '방향지시등 안 켬', group: '차로·진로', article: '제38조제1항' },
  { id: 'distance', label: '안전거리 미확보(일반도로)', group: '차로·진로', article: '제19조제1항' },
  { id: 'crosswalk', label: '횡단보도 보행자 보호 위반', group: '보행자·교차로', article: '제27조제1항' },
  { id: 'junction', label: '교차로 꼬리물기·통행방법', group: '보행자·교차로', article: '제25조' },
  { id: 'hwShoulder', label: '고속도로 갓길 통행', group: '고속도로', article: '제60조제1항', highway: true },
  { id: 'hwBusLane', label: '고속도로 버스전용차로 통행', group: '고속도로', article: '제61조제2항', highway: true },
  { id: 'hwLane', label: '고속도로 지정차로 위반', group: '고속도로', article: '제60조제1항', highway: true },
  { id: 'hwDistance', label: '고속도로 안전거리 미확보', group: '고속도로', article: '제19조제1항', highway: true },
  { id: 'phone', label: '운전 중 휴대전화 사용', group: '운전자 의무', article: '제49조제1항제10호' },
  { id: 'seatbelt', label: '안전띠 미착용(운전자)', group: '운전자 의무', article: '제50조제1항', only: ['van', 'car'] },
  { id: 'helmet', label: '안전모 미착용(이륜 운전자)', group: '운전자 의무', article: '제50조제3항', only: ['moto'] },
  { id: 'parking', label: '주정차 위반', group: '주정차', article: '제32조~제34조' },
]
export const VIOLATION_GROUPS: readonly ViolationGroup[] = ['속도·신호', '차로·진로', '보행자·교차로', '고속도로', '운전자 의무', '주정차']
export const violationDef = (id: ViolationId): ViolationDef => VIOLATIONS.find(v => v.id === id) ?? VIOLATIONS[0]
/** 이 차종이 고를 수 있는 위반인가 — 이륜은 고속도로 항목·안전띠를, 승합·승용은 안전모 항목을 뺀다 */
export function violationAllowed(id: ViolationId, v: VehicleClass): boolean {
  const d = violationDef(id)
  if (d.only && !d.only.includes(v)) return false
  if (d.highway && v === 'moto') return false
  return true
}

/** 보호구역별 값 — 어린이·노인·장애인보호구역 */
export interface ZonePair<T> { child: T; senior: T }

/** 속도위반이 아닌 위반의 표 값 */
export interface Rule {
  /** 범칙금(운전자에게 통고) — 별표 8 */
  fine: Won3
  fineRef: string
  /** 보호구역 8~20시 범칙금 — 별표 10(없으면 일반과 같다) */
  fineZone?: ZonePair<Won3>
  fineZoneRef?: string
  /** 벌점 — 별표 28 3.가(0 = 표에 없음) */
  points: number
  pointsRef?: string
  /** 보호구역 8~20시 벌점 — 별표 28 (주)4 나목(2배) */
  pointsZone?: number
  /** 과태료(고용주등, 영상기록으로 입증 — 법 제160조제3항) — 별표 6. null = 제160조제3항 대상이 아니다 */
  penalty: Won3 | null
  penaltyRef?: string
  /** 같은 곳에서 2시간 이상 주정차 — 별표 6 제6호·별표 7 제3호 괄호 금액 */
  penaltyLong?: Won3
  /** 보호구역 8~20시 과태료 — 별표 7(없으면 일반과 같다) */
  penaltyZone?: ZonePair<Won3>
  penaltyZoneLong?: ZonePair<Won3>
  penaltyZoneRef?: string
  /** 의견 제출 기한 안 자진납부 감경 대상 — 시행규칙 별표 39(그 밖의 과태료는 감경하지 않는다, (주)1) */
  reducible?: true
}

/** 시행령 별표 8·10·6·7, 시행규칙 별표 28·39에서 옮긴 값 */
export const RULES: Record<Exclude<ViolationId, 'speed'>, Rule> = {
  signal: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제4호',
    fineZone: { child: [130_000, 120_000, 80_000], senior: [130_000, 120_000, 80_000] }, fineZoneRef: '별표 10 제1호',
    points: 15, pointsRef: '별표 28 3.가 제14호', pointsZone: 30,
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제1호',
    penaltyZone: { child: [140_000, 130_000, 90_000], senior: [140_000, 130_000, 90_000] }, penaltyZoneRef: '별표 7 제1호',
  },
  center: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제5호',
    points: 30, pointsRef: '별표 28 3.가 제8호',
    penalty: [100_000, 90_000, 70_000], penaltyRef: '별표 6 제2호가목',
  },
  uturn: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제7호',
    points: 0,
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제4호의2가목',
  },
  overtake: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제8호',
    points: 10, pointsRef: '별표 28 3.가 제24호',
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제4호의2나목',
  },
  noOvertake: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제9호',
    points: 15, pointsRef: '별표 28 3.가 제16호',
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제4호의2다목',
  },
  busLane: {
    fine: [50_000, 40_000, 30_000], fineRef: '별표 8 제22호',
    points: 10, pointsRef: '별표 28 3.가 제22호',
    penalty: [60_000, 50_000, 40_000], penaltyRef: '별표 6 제3호',
  },
  laneChange: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제47호',
    points: 10, pointsRef: '별표 28 3.가 제23호',
    penalty: [40_000, 40_000, 30_000], penaltyRef: '별표 6 제2호의3라목',
  },
  solidLine: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제45호',
    points: 10, pointsRef: '별표 28 3.가 제21호',
    penalty: [40_000, 40_000, 30_000], penaltyRef: '별표 6 제2호의3다목',
  },
  cutIn: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제49호',
    points: 0,
    penalty: [40_000, 40_000, 30_000], penaltyRef: '별표 6 제4호의3',
  },
  turnSignal: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제52호',
    points: 0,
    penalty: [40_000, 40_000, 30_000], penaltyRef: '별표 6 제2호의3마목',
  },
  distance: {
    fine: [20_000, 20_000, 10_000], fineRef: '별표 8 제60호',
    points: 10, pointsRef: '별표 28 3.가 제23호',
    penalty: null, // 제19조제1항은 법 제160조제3항 목록에 없다
  },
  crosswalk: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제11호',
    fineZone: { child: [130_000, 120_000, 80_000], senior: [130_000, 120_000, 80_000] }, fineZoneRef: '별표 10 제2호',
    points: 10, pointsRef: '별표 28 3.가 제25호', pointsZone: 20,
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제4호의5가목', // 별표 7에는 없다(보호구역도 같은 금액)
  },
  junction: {
    fine: [50_000, 40_000, 30_000], fineRef: '별표 8 제25호',
    points: 0,
    penalty: [60_000, 50_000, 40_000], penaltyRef: '별표 6 제4호의4',
  },
  hwShoulder: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제19호',
    points: 30, pointsRef: '별표 28 3.가 제11호',
    penalty: [100_000, 90_000, 70_000], penaltyRef: '별표 6 제2호다목',
  },
  hwBusLane: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제20호',
    points: 30, pointsRef: '별표 28 3.가 제12호',
    penalty: [100_000, 90_000, 70_000], penaltyRef: '별표 6 제2호라목',
  },
  hwLane: {
    fine: [50_000, 40_000, 30_000], fineRef: '별표 8 제39호',
    points: 10, pointsRef: '별표 28 3.가 제21호',
    penalty: [60_000, 50_000, null], penaltyRef: '별표 6 제11호의8',
  },
  hwDistance: {
    fine: [50_000, 40_000, 30_000], fineRef: '별표 8 제23호',
    points: 10, pointsRef: '별표 28 3.가 제23호',
    penalty: null,
  },
  phone: {
    fine: [70_000, 60_000, 40_000], fineRef: '별표 8 제15호',
    points: 15, pointsRef: '별표 28 3.가 제17호',
    penalty: [80_000, 70_000, 50_000], penaltyRef: '별표 6 제8호의2가목',
  },
  seatbelt: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제56호',
    points: 0,
    penalty: null, // 운전자 본인 미착용은 제160조제3항 목록에 없다(동승자는 아래 PASSENGER_BELT_PENALTY)
  },
  helmet: {
    fine: [30_000, 30_000, 20_000], fineRef: '별표 8 제57호',
    points: 0,
    penalty: [30_000, 30_000, 30_000], penaltyRef: '별표 6 제10호의2', // 차종 구분 없이 3만원(이륜자동차·원동기장치자전거의 고용주등)
  },
  parking: {
    fine: [50_000, 40_000, 30_000], fineRef: '별표 8 제29호~제31호',
    fineZone: { child: [130_000, 120_000, 90_000], senior: [90_000, 80_000, 60_000] }, fineZoneRef: '별표 10 제6호~제8호',
    points: 0,
    penalty: [50_000, 40_000, null], penaltyLong: [60_000, 50_000, null], penaltyRef: '별표 6 제6호',
    penaltyZone: { child: [130_000, 120_000, null], senior: [90_000, 80_000, null] },
    penaltyZoneLong: { child: [140_000, 130_000, null], senior: [100_000, 90_000, null] }, penaltyZoneRef: '별표 7 제3호',
    reducible: true,
  },
}
/** 별표 6 제6호·별표 7 제3호 괄호 — 같은 장소에서 이 시간 이상 주정차하면 괄호 금액 */
export const PARKING_LONG_HOURS = 2

/** 동승자 안전띠 — 운전자에게 과태료(법 제160조제2항제2호, 별표 6 제9호), 별표 39 제3호 감경 대상 */
export const PASSENGER_BELT_PENALTY = { under13: 60_000, from13: 30_000, ageCut: 13, ref: '별표 6 제9호' } as const
/** 이륜 동승자에게 안전모를 씌우지 않은 운전자 — 과태료(법 제160조제2항제3호, 별표 6 제10호), 별표 39 제4호 감경 대상 */
export const PASSENGER_HELMET_PENALTY = { won: 20_000, ref: '별표 6 제10호' } as const

/* ═══════════ 납부 단계 ═══════════ */

/** 범칙금 — 법 제164조·제165조, 시행령 제96조제2항(분할 납부 불가) */
export const FINE_PAYMENT = {
  /** 제164조제1항 — 통고서를 받은 날부터 */
  dueDays: 10,
  /** 제164조제2항 — 납부기간이 끝난 다음 날부터 이 기간 안에 */
  lateDays: 20,
  /** 제164조제2항 — 통고받은 범칙금에 더하는 비율(%) */
  latePct: 20,
  /** 제165조제1항·제2항 — 즉결심판 청구 전(또는 선고 전)까지 내면 즉결심판을 하지 않는 금액: 범칙금에 더하는 비율(%) */
  courtPct: 50,
} as const
/** 별표 28 3.가 제7호 — 범칙금 납부기간 만료일부터 이 날수가 지나도록 즉결심판을 받지 않으면 벌점(40점).
    1.가.(2) 단서 — 이 벌점은 누산점수에 넣지 않되, 받은 날을 기준으로 과거 3년간 2회 이상 범칙금 미납 벌점을 받은 사실이 있으면 넣는다 */
export const COURT_NEGLECT = { days: 60, points: 40, ref: '별표 28 3.가 제7호', countYears: 3, countTimes: 2, countRef: '별표 28 1.가.(2) 단서' } as const

/** 과태료 — 질서위반행위규제법 제16조·제18조·제24조, 같은 법 시행령 제5조, 도로교통법 시행령 제88조제6항, 시행규칙 별표 39 */
export const PENALTY_PAYMENT = {
  /** 질서위반행위규제법 제16조제1항 — 사전통지 뒤 의견 제출 기간(이상) */
  opinionMinDays: 10,
  /** 시행규칙 별표 39 감경율(%) — 질서위반행위규제법 시행령 제5조 '100분의 20의 범위 이내' */
  reducePct: 20,
  /** 도로교통법 시행령 제88조제6항 — 납부고지서를 받은 날부터 */
  dueDays: 60,
  /** 질서위반행위규제법 제24조제1항 — 납부기한이 지나면 가산금(%) */
  latePct: 3,
  /** 같은 조 제2항 — 매 1개월마다 중가산금(1천분의 12) */
  monthlyPermille: 12,
  /** 같은 조 제2항 — 중가산금을 더하는 기간 상한(개월) */
  monthlyMaxMonths: 60,
} as const

/** 범칙금 단계별 금액 — cap: 별표 10 비고 5(보호구역 60km/h 초과)처럼 가산 뒤 최대 금액이 있으면 */
export function fineStages(fine: number, cap: number | null = null) {
  const lim = (n: number) => (cap !== null ? Math.min(n, cap) : n)
  return {
    onTime: fine,
    late: lim(fine + (fine * FINE_PAYMENT.latePct) / 100),
    court: lim(fine + (fine * FINE_PAYMENT.courtPct) / 100),
  }
}
/** 과태료 단계별 금액 — 감경(별표 39 대상만)·기한 뒤 가산금·매달 중가산금·중가산금 상한까지 쌓인 금액 */
export function penaltyStages(penalty: number, reducible: boolean) {
  const P = PENALTY_PAYMENT
  const late = penalty + (penalty * P.latePct) / 100
  const perMonth = (penalty * P.monthlyPermille) / 1000
  return {
    early: reducible ? penalty - (penalty * P.reducePct) / 100 : null,
    onTime: penalty,
    late,
    perMonth,
    max: late + perMonth * P.monthlyMaxMonths,
  }
}

/* ═══════════ 위반 하나의 금액·벌점 ═══════════ */

export interface QuoteInput {
  id: ViolationId
  vehicle: VehicleClass
  zone: ZoneId
  /** 보호구역 가중 시간(8~20시) 안인가 */
  zoneHours: boolean
  band: SpeedBand
  /** 같은 곳 2시간 이상 주정차 */
  long: boolean
}
export interface Quote {
  /** 실제로 쓴 구역 — 시간 밖이거나 그 위반에 보호구역 표가 없으면 'none' */
  zoneApplied: ZoneId
  /** 이 위반이 보호구역(8~20시)에서 달라지는가 */
  zoneMatters: boolean
  /** 범칙금 — null이면 범칙금(통고처분) 대상이 아니다(crime) */
  fine: number | null
  fineRef: string | null
  /** 가산 뒤 최대 금액(별표 10 비고 5) */
  fineCap: number | null
  /** 범칙금 대신 형사처벌 조항 */
  crime: CrimeRule | null
  points: number
  pointsRef: string | null
  /** 과태료(고용주등) — null이면 없음(이유는 penaltyMissing) */
  penalty: number | null
  penaltyRef: string | null
  /** 'law' = 법 제160조제3항 대상 아님 · 'row' = 표에 그 차종 칸이 없음 */
  penaltyMissing: 'law' | 'row' | null
  reducible: boolean
}

const zoneOf = (z: ZoneId, hours: boolean): ZoneId => (hours ? z : 'none')

export function quoteViolation(q: QuoteInput): Quote {
  const z = zoneOf(q.zone, q.zoneHours)
  if (q.id === 'speed') {
    const zone = z !== 'none'
    const fineRow = zone ? SPEED_FINE_ZONE[q.band] : SPEED_FINE[q.band]
    const fine = fineRow ? pick3(fineRow, q.vehicle) : null
    const crime = q.band === 'to100' ? SPEED_CRIMES.over80 : q.band === 'over100' ? SPEED_CRIMES.over100 : null
    const penalty = pick3((zone ? SPEED_PENALTY_ZONE : SPEED_PENALTY)[q.band], q.vehicle)
    const points = z === 'none' ? SPEED_POINTS[q.band] : SPEED_POINTS_ZONE[z][q.band]
    return {
      zoneApplied: z,
      zoneMatters: true,
      fine,
      fineRef: fineRow ? (zone ? '별표 10 제3호' : '별표 8') : null,
      fineCap: zone && q.band === 'to80' ? ZONE_SPEED_FINE_CAP : null,
      crime,
      points,
      pointsRef: points > 0 ? '별표 28 3.가' : null,
      penalty,
      penaltyRef: zone ? '별표 7 제2호' : '별표 6 제4호',
      penaltyMissing: penalty === null ? 'row' : null,
      reducible: q.band === 'le20',
    }
  }
  const r = RULES[q.id]
  const zoneMatters = !!(r.fineZone || r.penaltyZone || r.pointsZone)
  const zz = zoneMatters ? z : 'none'
  const fineRow = zz !== 'none' && r.fineZone ? r.fineZone[zz] : r.fine
  const penRow = r.penalty === null
    ? null
    : zz !== 'none' && r.penaltyZone
      ? (q.long && r.penaltyZoneLong ? r.penaltyZoneLong[zz] : r.penaltyZone[zz])
      : (q.long && r.penaltyLong ? r.penaltyLong : r.penalty)
  const penalty = penRow ? pick3(penRow, q.vehicle) : null
  const points = zz !== 'none' && r.pointsZone ? r.pointsZone : r.points
  return {
    zoneApplied: zz,
    zoneMatters,
    fine: pick3(fineRow, q.vehicle),
    fineRef: zz !== 'none' && r.fineZone ? r.fineZoneRef ?? null : r.fineRef,
    fineCap: null,
    crime: null,
    points,
    pointsRef: points > 0 ? r.pointsRef ?? null : null,
    penalty,
    penaltyRef: penRow ? (zz !== 'none' && r.penaltyZone ? r.penaltyZoneRef ?? null : r.penaltyRef ?? null) : null,
    penaltyMissing: r.penalty === null ? 'law' : penalty === null ? 'row' : null,
    reducible: !!r.reducible,
  }
}

/* ═══════════ 누산 벌점 → 면허 정지·취소 (시행규칙 별표 28 1. 일반기준) ═══════════ */

/** 다.(1) — 1회의 벌점 또는 기간별 누산점수가 이 점수에 이르면 면허 취소 */
export const REVOKE_THRESHOLDS: readonly { years: 1 | 2 | 3; points: number }[] = [
  { years: 1, points: 121 },
  { years: 2, points: 201 },
  { years: 3, points: 271 },
]
/** 다.(2) — 1회의 벌점 또는 처분벌점이 이 점수 이상이면 정지, 원칙적으로 1점을 1일로 */
export const SUSPEND_FROM = 40
export const DAYS_PER_POINT = 1
/** 나.(1) — 과거 이 햇수 동안의 벌점을 누산해 관리 */
export const POINTS_WINDOW_YEARS = 3
/** 나.(2) — 처분벌점이 40점 미만이면 마지막 위반·사고일부터 위반·사고 없이 1년이 지나면 소멸 */
export const EXPIRE = { under: 40, years: 1 } as const
/** 나.(3) — 특혜점수: (가) 인피 도주차량 검거·신고 40점(정지·취소 모두 공제, 40점 단위) · (나) 무위반·무사고 서약 1년 실천 10점(정지에만 공제, 10점 단위.
    단서: 교통사고 사망이나 법 제93조제1항제1호(음주운전)·제5호의2(난폭운전)·제10호의2·제11호·제12호 사유의 정지에는 공제하지 않는다) */
export const CREDITS = { hitAndRunReport: 40, pledgePoints: 10, pledgeYears: 1 } as const
/** 라. — 특별교통안전교육 감경: (가) 처분벌점 40점 미만 + 벌점감경교육 등 → 처분벌점 20점 / (나) 정지처분 + 법규준수교육(권장) 등 → 정지 20일 / (다) 그 뒤 현장참여교육 → 30일 추가 */
export const EDU_RELIEF = { points: 20, days: 20, fieldExtraDays: 30 } as const
/** 라.(2) — 모범운전자는 정지 집행기간 2분의 1(교통사고 벌점이 섞이면 제외), (3) 1일 미만은 버림 */
export const MODEL_DRIVER_DIVISOR = 2

export interface PointsInput {
  /** 최근 1년·1~2년 전·2~3년 전에 받은(소멸하지 않은) 벌점 */
  y1: number; y2: number; y3: number
  /** 이미 정지처분이 집행된 벌점 합계(처분벌점에서 뺀다) */
  executed: number
  /** 무위반·무사고 서약 실천 특혜점수(정지에만 공제, CREDITS.pledgePoints 단위로 내림) */
  pledge: number
}
export interface PointsResult {
  windows: { years: 1 | 2 | 3; total: number; limit: number; reached: boolean; left: number }[]
  revoke: boolean
  /** 처분벌점 = 누산점수 − 이미 집행된 벌점 − 서약 특혜(정지 판단용, 0 미만이면 0) */
  disposal: number
  suspend: boolean
  /** 정지 일수(1점 = 1일) */
  days: number
  /** 교육(나) 뒤 일수 · 교육(나)+(다) 뒤 일수 · 모범운전자 */
  daysEdu: number
  daysEduField: number
  daysModel: number
  /** 정지가 아니면 벌점감경교육(가) 뒤 처분벌점 */
  disposalEdu: number | null
  /** 정지 기준까지 남은 점수(정지·취소면 0) */
  toSuspend: number
}
const nn = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0)

export function pointsStatus(p: PointsInput): PointsResult {
  const y1 = nn(p.y1), y2 = nn(p.y2), y3 = nn(p.y3)
  const sums = { 1: y1, 2: y1 + y2, 3: y1 + y2 + y3 } as const
  const windows = REVOKE_THRESHOLDS.map(t => {
    const total = sums[t.years]
    return { years: t.years, total, limit: t.points, reached: total >= t.points, left: Math.max(0, t.points - total) }
  })
  const revoke = windows.some(w => w.reached)
  const pledge = Math.floor(nn(p.pledge) / CREDITS.pledgePoints) * CREDITS.pledgePoints
  const disposal = Math.max(0, sums[3] - nn(p.executed) - pledge)
  const suspend = !revoke && disposal >= SUSPEND_FROM
  const days = suspend ? disposal * DAYS_PER_POINT : 0
  return {
    windows,
    revoke,
    disposal,
    suspend,
    days,
    daysEdu: suspend ? Math.max(0, days - EDU_RELIEF.days) : 0,
    daysEduField: suspend ? Math.max(0, days - EDU_RELIEF.days - EDU_RELIEF.fieldExtraDays) : 0,
    daysModel: suspend ? Math.floor(days / MODEL_DRIVER_DIVISOR) : 0,
    disposalEdu: !revoke && !suspend ? Math.max(0, disposal - EDU_RELIEF.points) : null,
    toSuspend: revoke || suspend ? 0 : SUSPEND_FROM - disposal,
  }
}

/* ═══════════ 시점에 따라 바뀌는 규정 ═══════════ */

/** 무인 단속 과태료 상습 가중 — 도로교통법 제160조제3항 후단(법률 제21728호, 2026.6.2 개정, 2027.6.3 시행):
    최초 과태료 처분을 받은 날부터 1년 안에 제5조·제13조제3항·제17조제3항·제27조제1항 위반을 합산해 3회 이상이면
    대통령령으로 정하는 바에 따라 100만원 이하에서 횟수에 따라 가중할 수 있다(가중 금액표는 2026-12-09 현재 시행령에 없음). */
export const REPEAT_CAMERA_RULE = {
  from: '2027-06-03',
  windowYears: 1,
  count: 3,
  capWon: 1_000_000,
  violations: ['signal', 'center', 'speed', 'crosswalk'] as readonly ViolationId[],
  ref: '도로교통법 제160조제3항 후단',
} as const
/** 오늘(YYYY-MM-DD)이 상습 가중 시행일 이후인가 — 문자열 비교(날짜 파싱 없음) */
export const repeatRuleActive = (today: string) => today >= REPEAT_CAMERA_RULE.from
