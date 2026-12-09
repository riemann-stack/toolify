/* 교통 과태료·범칙금·벌점 계산기 — 화면·해설 문구 조각.
   법정 금액·벌점·기한·비율은 모두 lib/krTrafficFines.ts에서 가져와 글자로 만든다(손으로 치지 않는다 — tests/traffic-legal-text). */
import {
  COURT_NEGLECT, CENTERLINE_CRIME, CREDITS, DAYS_PER_POINT, EDU_RELIEF, EXPIRE, FINE_PAYMENT, MODEL_DRIVER_DIVISOR,
  PARKING_LONG_HOURS, PASSENGER_BELT_PENALTY, PASSENGER_HELMET_PENALTY, PENALTY_PAYMENT, REPEAT_CAMERA_RULE, REVOKE_THRESHOLDS,
  RULES, SPEED_BANDS, SPEED_CRIMES, SPEED_FINE, SPEED_FINE_ZONE, SPEED_PENALTY, SPEED_PENALTY_ZONE, SPEED_POINTS,
  SPEED_POINTS_ZONE, SUSPEND_FROM, VIOLATIONS, ZONE_POINTS_FIXED, ZONE_POINTS_MULTIPLIER, ZONE_SPEED_FINE_CAP, ZONES,
  fineStages, penaltyStages, pick3, quoteViolation, repeatRuleActive, speedBandText, vehicleDef, violationAllowed, violationDef,
  zoneHoursText,
  type CrimeRule, type PointsResult, type Quote, type QuoteInput, type SpeedBand, type VehicleClass, type ViolationId, type Won3,
  type ZoneId,
} from '@/lib/krTrafficFines'

/* ─── 숫자 글자 ─── */
/** 60000 → '60,000' */
export const won = (n: number) => Math.round(n).toLocaleString('ko-KR')
/** 만 원 단위면 '6만 원', 아니면 '72,000원' */
export const amountText = (n: number) => (n % 10_000 === 0 ? `${(n / 10_000).toLocaleString('ko-KR')}만 원` : `${won(n)}원`)
/** 표 칸 — 만 원 단위면 '6만', 아니면 '7.2만'이 아니라 '72,000' */
export const manCell = (n: number | null) => (n === null ? '—' : n % 10_000 === 0 ? `${(n / 10_000).toLocaleString('ko-KR')}만` : won(n))
/** 승합·승용·이륜 세 칸 → '7만·6만·4만' */
export const triText = (w: Won3 | null) => (w ? w.map(manCell).join('·') : '—')
/** 벌점 칸 — 0이면 '없음' */
export const pointsCell = (n: number) => (n > 0 ? `${n}점` : '없음')
/** 비율(%) 글자 — 1천분의 12 → '1.2%' */
export const permilleText = (p: number) => `${(p / 10).toLocaleString('ko-KR')}%`

/* ─── 위반·장소 이름 ─── */
export function quoteTitle(id: ViolationId, band: SpeedBand): string {
  return id === 'speed' ? `속도위반 ${speedBandText(band)}` : violationDef(id).label
}
/** 영수증 머리의 짧은 이름(숫자 없음 — 보관함·레일 미니 결과의 이름표로도 읽힌다) */
const SHORT: Record<ViolationId, string> = {
  speed: '속도위반', signal: '신호위반', center: '중앙선 침범', uturn: '불법 유턴', overtake: '앞지르기 방법',
  noOvertake: '앞지르기 금지', busLane: '버스전용차로', laneChange: '진로변경 방법', solidLine: '실선 진로변경', cutIn: '끼어들기',
  turnSignal: '방향지시등', distance: '안전거리', crosswalk: '보행자 보호', junction: '교차로 통행', hwShoulder: '고속도로 갓길',
  hwBusLane: '고속도로 버스전용', hwLane: '고속도로 지정차로', hwDistance: '고속도로 안전거리', phone: '휴대전화', seatbelt: '안전띠',
  helmet: '안전모', parking: '주정차',
}
export const shortTitle = (id: ViolationId) => SHORT[id]
/** 누적 벌점 칸 이름 — '최근 1년' · '1~2년 전' · '2~3년 전'(별표 28 취소 기준의 기간) */
export const WINDOW_LABELS = REVOKE_THRESHOLDS.map(t => (t.years === 1 ? `최근 ${t.years}년` : `${t.years - 1}~${t.years}년 전`))
export const WINDOW_YEARS_TEXT = `${REVOKE_THRESHOLDS[REVOKE_THRESHOLDS.length - 1].years}년`
export function zoneLabel(z: ZoneId): string {
  return ZONES.find(d => d.id === z)?.label ?? ZONES[0].label
}
/** '일반 도로' · '어린이보호구역 · 오전 8시~오후 8시' · '어린이보호구역 · 그 밖의 시간' */
export function placeText(zone: ZoneId, zoneHours: boolean): string {
  if (zone === 'none') return zoneLabel('none')
  return `${zoneLabel(zone)} · ${zoneHours ? zoneHoursText() : '그 밖의 시간'}`
}
/** 차종 고르기에 맞지 않는 위반이면 속도위반으로 — 이륜은 고속도로·안전띠 항목이, 승합·승용은 안전모 항목이 없다 */
export const allowedViolations = (v: VehicleClass) => VIOLATIONS.filter(d => violationAllowed(d.id, v))

/* ─── 형사처벌 글자 ─── */
export function crimeText(c: CrimeRule): string {
  const fine = `${(c.fineWonMax / 10_000).toLocaleString('ko-KR')}만원 이하의 벌금`
  return c.prisonYears ? `${c.prisonYears}년 이하의 징역 또는 ${fine}` : `${fine} 또는 구류`
}
export const CRIME_80 = crimeText(SPEED_CRIMES.over80)
export const CRIME_100 = crimeText(SPEED_CRIMES.over100)
export const CRIME_100X3 = crimeText(SPEED_CRIMES.over100x3)
export const CRIME_CENTER = crimeText({ overKmh: 0, times: 1, prisonYears: null, fineWonMax: CENTERLINE_CRIME.fineWonMax, detention: true, ref: CENTERLINE_CRIME.ref })

/* ─── 결과 한 줄 비교 ─── */
export function verdictText(q: Quote): string {
  if (q.fine === null) return `범칙금으로 끝나지 않는 과속입니다 — 운전한 사람은 형사처벌 대상이고 벌점 ${q.points}점이 매겨집니다.`
  if (q.penalty === null) {
    return q.penaltyMissing === 'law'
      ? '무인 단속 과태료가 없는 위반이라 경찰이 현장에서 단속하면 범칙금으로 처리됩니다.'
      : '과태료 표에 이 차종 칸이 없어 범칙금 쪽만 계산했습니다.'
  }
  const diff = q.penalty - q.fine
  const gap = amountText(Math.abs(diff))
  if (diff > 0) return q.points > 0
    ? `과태료가 ${gap} 더 많지만, 범칙금을 내면 벌점 ${q.points}점이 쌓입니다.`
    : `벌점이 없는 위반이라 범칙금 쪽이 ${gap} 적습니다.`
  if (diff < 0) return q.points > 0
    ? `여기서는 범칙금이 ${gap} 더 많고 벌점 ${q.points}점도 붙습니다.`
    : `여기서는 범칙금이 ${gap} 더 많습니다.`
  return q.points > 0 ? `금액은 같고, 범칙금에는 벌점 ${q.points}점이 붙습니다.` : '금액이 같고 벌점도 없습니다.'
}

/* ─── 납부 단계 줄 ─── */
export interface StageRow { label: string; value: string; note?: string }
const F = FINE_PAYMENT, P = PENALTY_PAYMENT
export const FINE_STAGE_LABELS = {
  onTime: `통고서 받고 ${F.dueDays}일 안`,
  late: `그 뒤 ${F.lateDays}일 안 (+${F.latePct}%)`,
  court: `즉결심판 전까지 (+${F.courtPct}%)`,
} as const
export const PENALTY_STAGE_LABELS = {
  early: `의견 제출 기한 안 자진납부 (−${P.reducePct}%)`,
  onTime: `고지서 받고 ${P.dueDays}일 안`,
  late: `기한을 넘기면 (+${P.latePct}%)`,
  perMonth: `그 뒤 매달 (+${permilleText(P.monthlyPermille)}, 최대 ${P.monthlyMaxMonths}개월)`,
} as const

export function fineStageRows(q: Quote): StageRow[] {
  if (q.fine === null) return []
  const s = fineStages(q.fine, q.fineCap)
  const capNote = q.fineCap !== null && fineStages(q.fine).court > q.fineCap ? `가산 뒤 최대 ${amountText(q.fineCap)}(별표 10 비고 5)` : undefined
  return [
    { label: FINE_STAGE_LABELS.onTime, value: `${won(s.onTime)}원` },
    { label: FINE_STAGE_LABELS.late, value: `${won(s.late)}원` },
    { label: FINE_STAGE_LABELS.court, value: `${won(s.court)}원`, note: capNote },
  ]
}
export function penaltyStageRows(q: Quote): StageRow[] {
  if (q.penalty === null) return []
  const s = penaltyStages(q.penalty, q.reducible)
  return [
    s.early !== null
      ? { label: PENALTY_STAGE_LABELS.early, value: `${won(s.early)}원` }
      : { label: '의견 제출 기한 안 자진납부', value: '감경 없음', note: '감경 대상이 아닌 위반(시행규칙 별표 39)' },
    { label: PENALTY_STAGE_LABELS.onTime, value: `${won(s.onTime)}원` },
    { label: PENALTY_STAGE_LABELS.late, value: `${won(s.late)}원` },
    { label: PENALTY_STAGE_LABELS.perMonth, value: `+${won(s.perMonth)}원` },
  ]
}

/* ─── 결과 아래 안내 ─── */
export interface Note { tone: 'warn' | 'info'; text: string }

export function quoteNotes(input: QuoteInput, q: Quote, today: string): Note[] {
  const out: Note[] = []
  const hours = zoneHoursText()
  if (input.zone !== 'none') {
    if (!q.zoneMatters) out.push({ tone: 'info', text: `이 위반은 보호구역 표(시행령 별표 7·10)에 없어 ${zoneLabel(input.zone)}에서도 일반 도로와 금액·벌점이 같습니다.` })
    else if (!input.zoneHours) out.push({ tone: 'info', text: `보호구역의 무거운 금액·벌점은 ${hours}에만 적용됩니다 — 그 밖의 시간은 일반 도로 기준으로 계산했습니다.` })
    else if (input.id === 'speed' && input.zone === 'senior' && input.band === 'le20') {
      out.push({ tone: 'info', text: `${speedBandText('le20')} 과속에 벌점 ${SPEED_POINTS_ZONE.child.le20}점을 매기는 규정(별표 28 제15호의2)은 어린이보호구역에만 있습니다.` })
    }
  }
  if (input.id === 'speed') {
    if (input.band === 'to100') out.push({ tone: 'warn', text: `최고속도보다 ${SPEED_CRIMES.over80.overKmh}km/h를 넘긴 과속은 범칙금(통고처분) 대상이 아니라 형사처벌 조항이 적용됩니다 — ${CRIME_80}(${SPEED_CRIMES.over80.ref}).` })
    if (input.band === 'over100') {
      out.push({ tone: 'warn', text: `${SPEED_CRIMES.over100.overKmh}km/h를 넘긴 과속은 ${CRIME_100}(${SPEED_CRIMES.over100.ref})입니다.` })
      out.push({ tone: 'warn', text: `${SPEED_CRIMES.over100x3.times}회 이상이면 ${CRIME_100X3}(${SPEED_CRIMES.over100x3.ref})이고 운전면허가 취소됩니다(시행규칙 별표 28 2. 제6호의4).` })
    }
    if ((input.band === 'to100' || input.band === 'over100') && q.penalty !== null) {
      const top = SPEED_BANDS.find(b => b.id === 'to80')!
      out.push({ tone: 'info', text: `과태료 칸은 시행령 ${q.zoneApplied === 'none' ? '별표 6' : '별표 7'}의 '${top.lo}km/h 초과' 한 칸 금액입니다 — 무인 단속 과태료 표는 그 위를 더 나누지 않습니다.` })
    }
  }
  if (input.id === 'crosswalk' && q.zoneApplied !== 'none') {
    out.push({ tone: 'info', text: '보호구역 과태료 표(시행령 별표 7)에는 횡단보도 보행자 보호 위반이 없어, 무인 단속 과태료는 일반 도로 금액입니다.' })
  }
  if (input.id === 'center') out.push({ tone: 'warn', text: `고속도로·자동차전용도로·중앙분리대가 있는 도로에서 일부러 중앙선을 넘으면 ${CRIME_CENTER}(${CENTERLINE_CRIME.ref})입니다.` })
  if (input.id === 'seatbelt') {
    const B = PASSENGER_BELT_PENALTY
    const red = (n: number) => amountText(penaltyStages(n, true).early ?? n)
    out.push({ tone: 'info', text: `동승자가 안전띠를 매지 않으면 운전자에게 과태료 ${amountText(B.under13)}(${B.ageCut}세 미만)·${amountText(B.from13)}(${B.ageCut}세 이상)이 부과되고, 의견 제출 기한 안에 내면 ${red(B.under13)}·${red(B.from13)}입니다(${B.ref}·별표 39).` })
  }
  if (input.id === 'helmet') {
    const H = PASSENGER_HELMET_PENALTY
    out.push({ tone: 'info', text: `동승자에게 안전모를 씌우지 않은 운전자는 과태료 ${amountText(H.won)}, 의견 제출 기한 안에 내면 ${amountText(penaltyStages(H.won, true).early ?? H.won)}입니다(${H.ref}·별표 39).` })
  }
  if (input.id === 'parking') {
    if (q.penaltyMissing === 'row') out.push({ tone: 'info', text: '주정차 과태료 표(시행령 별표 6 제6호·별표 7 제3호)에는 이륜자동차등 칸이 없습니다.' })
    else out.push({ tone: 'info', text: input.long
      ? `같은 곳에 ${PARKING_LONG_HOURS}시간 이상 세워 둔 경우의 과태료(표의 괄호 금액)입니다.`
      : `같은 곳에 ${PARKING_LONG_HOURS}시간 이상이면 과태료가 표의 괄호 금액으로 올라갑니다.` })
    out.push({ tone: 'info', text: '소방시설 주변 주정차(제32조제6호)는 따로 더 무거운 기준이라 이 계산에 넣지 않았습니다.' })
  }
  if (q.penaltyMissing === 'law') out.push({ tone: 'info', text: `이 위반(${violationDef(input.id).article})은 사진·영상으로 차 주인에게 과태료를 매기는 조항(도로교통법 제160조제3항)에 없습니다.` })
  if (REPEAT_CAMERA_RULE.violations.includes(input.id) && q.penalty !== null) out.push({ tone: 'info', text: repeatRuleText(today) })
  return out
}

/** 2027.6.3 시행 무인 단속 상습 가중 — 시행 전·뒤 문구를 날짜로 가른다(가중 금액은 시행령이 정한 뒤 반영) */
export function repeatRuleText(today: string): string {
  const R = REPEAT_CAMERA_RULE
  const names = R.violations.map(id => (id === 'speed' ? '속도' : id === 'signal' ? '신호' : id === 'center' ? '중앙선' : '횡단보도 보행자')).join('·')
  const [y, m, d] = R.from.split('-').map(Number)
  const rule = `첫 과태료 처분을 받은 날부터 ${R.windowYears}년 안에 ${names} 위반이 합쳐 ${R.count}회 이상이면 ${amountText(R.capWon).replace(' ', '')} 이하에서 횟수에 따라 과태료를 가중할 수 있습니다(${R.ref})`
  return repeatRuleActive(today)
    ? `${rule}. 가중 금액표는 이 계산기에 아직 반영하지 않았습니다.`
    : `${y}년 ${m}월 ${d}일부터 ${rule}. 가중 금액은 시행령으로 정해질 예정입니다.`
}

/* ─── 누적 벌점 결과 글자 ─── */
export function pointsHeadline(r: PointsResult): { kind: 'revoke' | 'suspend' | 'ok'; title: string; sub: string } {
  if (r.revoke) {
    const w = r.windows.find(x => x.reached)!
    return { kind: 'revoke', title: '면허 취소 기준에 닿습니다', sub: `${w.years}년 누산 ${w.total}점 — 기준 ${w.limit}점 이상(시행규칙 별표 28 1.다.(1))` }
  }
  if (r.suspend) return { kind: 'suspend', title: '면허 정지', sub: `처분벌점 ${r.disposal}점 — ${SUSPEND_FROM}점부터 정지, 벌점 1점을 ${DAYS_PER_POINT}일로 계산` }
  return { kind: 'ok', title: '정지·취소 기준 아래', sub: `정지 기준(${SUSPEND_FROM}점)까지 ${r.toSuspend}점 남았습니다` }
}
export function reliefRows(r: PointsResult): StageRow[] {
  if (r.revoke) return []
  if (r.suspend) return [
    { label: `특별교통안전교육(법규준수교육 등) 이수`, value: `${r.daysEdu}일`, note: `정지 기간 −${EDU_RELIEF.days}일` },
    { label: '이어서 현장참여교육까지', value: `${r.daysEduField}일`, note: `${EDU_RELIEF.fieldExtraDays}일 추가 감경` },
    { label: '모범운전자', value: `${r.daysModel}일`, note: `집행 기간 ${MODEL_DRIVER_DIVISOR}분의 1(교통사고 벌점이 섞이면 제외)` },
  ]
  return [
    { label: '벌점감경교육 이수', value: `${r.disposalEdu ?? r.disposal}점`, note: `처분벌점 −${EDU_RELIEF.points}점(${SUSPEND_FROM}점 미만일 때)` },
  ]
}
export const EXPIRE_TEXT = `처분벌점이 ${EXPIRE.under}점 미만이면 마지막 위반·사고일부터 ${EXPIRE.years}년 동안 위반·사고가 없을 때 사라집니다`
export const PLEDGE_TEXT = `무위반·무사고 서약을 ${CREDITS.pledgeYears}년 지키면 ${CREDITS.pledgePoints}점씩 쌓이고, 면허 정지 때만 누산점수에서 뺍니다(취소에는 쓰지 않음)`
/** 서약 특혜점수를 뺄 수 없는 정지 — 별표 28 1.나.(3)(나) 단서 */
export const PLEDGE_EXCEPT_TEXT = '교통사고로 사람이 숨졌거나 음주운전·난폭운전 등으로 정지되는 경우에는 뺄 수 없습니다'
/** 범칙금 미납 벌점과 누산점수 — 별표 28 1.가.(2) 단서 */
export const COURT_COUNT_TEXT = `범칙금 미납으로 받은 벌점(${COURT_NEGLECT.points}점)은 원칙적으로 누산점수에 넣지 않지만, 그 벌점을 받은 날을 기준으로 지난 ${COURT_NEGLECT.countYears}년 동안 범칙금을 내지 않아 벌점을 받은 일이 ${COURT_NEGLECT.countTimes}회 이상 있었다면 넣습니다`
export const COURT_TEXT = `범칙금을 끝내 안 내고 납부기간 만료일부터 ${COURT_NEGLECT.days}일이 지나도록 즉결심판을 받지 않으면 벌점 ${COURT_NEGLECT.points}점이 매겨져 면허가 정지될 수 있습니다`

/* ─── 해설 표 ─── */
/** 표 — 속도 구간별 범칙금·과태료·벌점(일반 도로 / 보호구역) */
export function speedGuideRows(zone: Exclude<ZoneId, 'none'> | 'none') {
  return SPEED_BANDS.map(b => ({
    band: b.id,
    label: speedBandText(b.id),
    fine: zone === 'none' ? SPEED_FINE[b.id] : SPEED_FINE_ZONE[b.id],
    penalty: zone === 'none' ? SPEED_PENALTY[b.id] : SPEED_PENALTY_ZONE[b.id],
    points: zone === 'none' ? SPEED_POINTS[b.id] : SPEED_POINTS_ZONE[zone][b.id],
  }))
}
/** 표 — 위반별 범칙금·벌점·과태료 한눈에(차종 하나) */
export function violationGuideRows(v: VehicleClass) {
  return VIOLATIONS.filter(d => d.id !== 'speed' && violationAllowed(d.id, v)).map(d => {
    const r = RULES[d.id as Exclude<ViolationId, 'speed'>]
    return {
      id: d.id,
      label: d.label,
      article: d.article,
      fine: pick3(r.fine, v),
      points: r.points,
      penalty: r.penalty ? pick3(r.penalty, v) : null,
      reducible: !!r.reducible,
    }
  })
}
/** 표 — 보호구역에서 달라지는 것(승용자동차등 기준) */
export function zoneGuideRows(v: VehicleClass = 'car') {
  const row = (id: ViolationId, band: SpeedBand, label: string) => {
    const base = quoteViolation({ id, vehicle: v, zone: 'none', zoneHours: true, band, long: false })
    const child = quoteViolation({ id, vehicle: v, zone: 'child', zoneHours: true, band, long: false })
    const senior = quoteViolation({ id, vehicle: v, zone: 'senior', zoneHours: true, band, long: false })
    return { label, base, child, senior }
  }
  return [
    row('signal', 'to40', violationDef('signal').label),
    ...SPEED_BANDS.filter(b => b.id !== 'to100' && b.id !== 'over100').map(b => row('speed', b.id, `속도 ${speedBandText(b.id)}`)),
    row('crosswalk', 'to40', '횡단보도 보행자 보호 위반'),
    row('parking', 'to40', violationDef('parking').label),
  ]
}
export const vehicleShort = (v: VehicleClass) => vehicleDef(v).short
export const ZONE_HOURS_TEXT = zoneHoursText()
export const REVOKE_TEXT = REVOKE_THRESHOLDS.map(t => `${t.years}년 ${t.points}점`).join(' · ')
export const ZONE_POINTS_TEXT = { fixed: `${ZONE_POINTS_FIXED}점`, multiplier: `${ZONE_POINTS_MULTIPLIER}배` }
export const ZONE_FINE_CAP_TEXT = amountText(ZONE_SPEED_FINE_CAP)
