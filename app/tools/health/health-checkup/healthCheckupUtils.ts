/* app/tools/health/health-checkup/healthCheckupUtils.ts — 국가건강검진·암검진 대상 계산(순수 함수 — 서버·브라우저·테스트 공용)
   기준 값(나이·주기·본인부담·고시 번호)은 모두 lib/krHealthCheckup(연도 키 + 조회 함수)에서 꺼낸다. 여기서는
   검진 연도·출생연도(연 나이)·성별·가입 유형·고위험군 입력으로 '그해 대상인지'와 그 이유를 가린다.
   ─ 2년 주기(일반건강검진·위암·유방암·자궁경부암·폐암)는 출생연도 짝·홀로 받는 해를 나눈다(lib 머리 주석의 정책브리핑 안내·2016 시행령 부칙).
   ─ 페이지 표·예시·한 줄 답도 이 함수들로 만든다 — 계산기 결과와 늘 같은 값. */
import { todayStr, yearOf } from '@/lib/date'
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import {
  CANCER_COPAY_RATE, CANCER_SUPPORT_PREMIUM_PERCENTILE, CHEST_XRAY_CHANGE, INSURANCE_TYPES, LUNG_PACK_YEARS_MIN, LUNG_QUIT_YEARS_MAX,
  SEX_LABEL, cancerRulesFor, generalRulesFor, packYears,
  type AgeItem, type AgeSegment, type CancerRule, type GeneralRules, type InsuranceType, type Sex,
} from '@/lib/krHealthCheckup'

export type Status = 'due' | 'offYear' | 'conditional' | 'notEligible' | 'check'
export type SmokeStatus = 'none' | 'current' | 'quitAfterScreen'
export const SMOKE_STATUSES: readonly SmokeStatus[] = ['none', 'current', 'quitAfterScreen']
export const isSmokeStatus = (v: unknown): v is SmokeStatus => SMOKE_STATUSES.includes(v as SmokeStatus)

/** 출생연도 입력 범위 — 1900년생부터 검진 연도까지 */
export const BIRTH_YEAR_MIN = 1900
/** 흡연량 입력 상한(하루 갑·흡연 연수) — 오타로 큰 수가 들어가도 계산이 튀지 않게 */
export const PACKS_PER_DAY_MAX = 10
export const SMOKE_YEARS_MAX = 90

export interface CheckupInput {
  birthYear: number
  sex: Sex
  type: InsuranceType
  /** 검진 연도 */
  year: number
  /** 간암 고위험군(해당연도 전 2년 안에 그 질병으로 진료받음) */
  liverRisk?: boolean
  smoke?: SmokeStatus
  packsPerDay?: number
  smokeYears?: number
}

/** 나이 = 검진 연도 − 출생연도(연 나이 — lib 머리 주석: 질병관리청 '2025년 56세 = 1969년생') */
export const checkupAge = (birthYear: number, year: number) => year - birthYear
export const parityWord = (n: number) => (Math.abs(n) % 2 === 0 ? '짝수' : '홀수')
/** 2년 주기 검진의 차례 — 검진 연도와 출생연도의 짝·홀이 같으면(나이가 짝수면) 그해 */
export const sameParity = (birthYear: number, year: number) => Math.abs(year - birthYear) % 2 === 0

export const typeInfo = (t: InsuranceType) => INSURANCE_TYPES.find(x => x.id === t) ?? INSURANCE_TYPES[0]

/** 주제 조사 — 받침이 있으면 '은'('지역가입자 세대원은'), 없으면 '는'('피부양자는') */
export function topic(word: string): string {
  const c = word.charCodeAt(word.length - 1)
  const batchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0
  return `${word}${batchim ? '은' : '는'}`
}

/** 주기(년) 글자 — 1 → '해마다', 2 → '2년마다' */
export const yearsText = (n: number) => (n === 1 ? '해마다' : `${n}년마다`)

/** 나이 조건을 처음 채우는 해 — 2년 주기면 그 뒤 첫 차례 해(출생연도와 짝·홀이 같은 해) */
export function firstEligibleYear(birthYear: number, minAge: number, biennialCycle: boolean): number {
  const y = birthYear + minAge
  return biennialCycle && !sameParity(birthYear, y) ? y + 1 : y
}

/* ── 나이별 검사 ─────────────────────────────────────────── */
function segmentText(s: AgeSegment): string {
  const sex = s.sex ? `${SEX_LABEL[s.sex]} ` : ''
  let t: string
  if (s.ages) t = `${s.ages.join('·')}세${s.sex ? ` ${SEX_LABEL[s.sex]}` : ''}`
  else if (s.once) t = `${sex}${s.from}~${s.to}세 1회`
  else if (s.to !== undefined) t = `${sex}${s.from}~${s.to}세 ${s.every}년마다`
  else t = `${sex}${s.from}세 이상 ${s.every}년마다`
  return s.note ? `${t}(${s.note})` : t
}

/** 고시 표의 '실시시기' 칸 — '54·60·66세 여성', '남성 24세 이상 4년마다, 여성 40세 이상 4년마다' */
export function scheduleText(item: AgeItem): string {
  return item.segments.map(segmentText).join(', ')
}

export type HitKind = 'exact' | 'every' | 'once'
export interface AgeItemHit {
  item: AgeItem
  segment: AgeSegment
  kind: HitKind
  /** 화면 한 줄 — '40세에 받는 검사', '24세 이상 4년마다', '35~39세 중 1회' */
  when: string
}

function segmentApplies(s: AgeSegment, age: number, sex: Sex): boolean {
  if (s.sex && s.sex !== sex) return false
  if (s.ages) return s.ages.includes(age)
  const from = s.from ?? 0
  return age >= from && age <= (s.to ?? Number.POSITIVE_INFINITY)
}

/** 그 나이·성별에 해당하는 나이별 검사 — N년마다 검사는 '그 나이대'까지만 가린다(받는 해는 공단 안내) */
export function itemsForAge(items: readonly AgeItem[], age: number, sex: Sex): AgeItemHit[] {
  const out: AgeItemHit[] = []
  for (const item of items) {
    const segment = item.segments.find(s => segmentApplies(s, age, sex))
    if (!segment) continue
    const kind: HitKind = segment.ages ? 'exact' : segment.once ? 'once' : 'every'
    const when = kind === 'exact' ? `${age}세에 받는 검사`
      : kind === 'once' ? `${segment.from}~${segment.to}세 중 1회${segment.note ? `(${segment.note})` : ''}`
      : segment.to !== undefined ? `${segment.from}~${segment.to}세 ${segment.every}년마다` : `${segment.from}세 이상 ${segment.every}년마다`
    out.push({ item, segment, kind, when })
  }
  return out
}

/* ── 일반건강검진 ─────────────────────────────────────────── */
export type GeneralTrack = 'general' | 'aidTransition' | 'none'

export interface GeneralResult {
  track: GeneralTrack
  status: Status
  /** 주기(년) — 의료급여생애전환기검진처럼 확인하지 못한 주기는 null */
  cycleYears: number | null
  /** 올해가 아니면 다음 차례 해(나이가 모자라면 대상이 되는 첫해) */
  nextYear: number | null
  reason: string
  /** 나이별 검사를 본 해·나이(대상 해 — 올해가 아니면 다음 차례 해) */
  itemsYear: number | null
  itemsAge: number | null
  baseItems: readonly string[]
  items: AgeItemHit[]
  /** 검진 연도에 쓴 기준(2027년은 고시 전이라 2026년 기준 — fallback) */
  basisYear: number
  fallback: boolean
  notice: string
  /** 나이별 검사를 본 해의 기준(올해 차례가 아니면 다음 해 기준) */
  itemsBasisYear: number | null
  itemsFallback: boolean
  /** 고시 전 예정된 변경 알림 */
  notes: string[]
}

function biennial(i: CheckupInput, rules: GeneralRules): Pick<GeneralResult, 'status' | 'cycleYears' | 'nextYear' | 'reason'> {
  const cyc = rules.cycleYears
  if (sameParity(i.birthYear, i.year)) {
    return { status: 'due', cycleYears: cyc, nextYear: null, reason: `${yearsText(cyc)} · ${i.year}년(${parityWord(i.year)} 해)은 ${parityWord(i.birthYear)}년생 차례` }
  }
  const next = i.year + 1
  return { status: 'offYear', cycleYears: cyc, nextYear: next, reason: `${yearsText(cyc)} · ${parityWord(i.birthYear)}년생은 ${next}년(${parityWord(next)} 해) 차례` }
}

export function generalCheckup(i: CheckupInput): GeneralResult {
  const { rules, basisYear, fallback } = generalRulesFor(i.year)
  const age = checkupAge(i.birthYear, i.year)
  const full = typeInfo(i.type).full
  let track: GeneralTrack = 'general'
  let head: Pick<GeneralResult, 'status' | 'cycleYears' | 'nextYear' | 'reason'>

  switch (i.type) {
    case 'nonOffice':
      head = { status: 'due', cycleYears: rules.nonOfficeCycleYears, nextYear: null, reason: `사무직이 아닌 직장가입자는 ${yearsText(rules.nonOfficeCycleYears)} 받아요` }
      break
    case 'office':
    case 'regionalHead':
      head = biennial(i, rules)
      break
    case 'regionalMember':
    case 'dependent':
      if (age < rules.adultMinAge) {
        track = 'none'
        const first = firstEligibleYear(i.birthYear, rules.adultMinAge, true)
        head = { status: 'notEligible', cycleYears: null, nextYear: first, reason: `${topic(full)} ${rules.adultMinAge}세부터 — ${first}년부터 대상` }
      } else head = biennial(i, rules)
      break
    case 'medicalAid': {
      const [lo, hi] = rules.medicalAidGeneralAges
      const tMin = rules.medicalAidTransitionMinAge
      if (age >= lo && age <= hi) head = biennial(i, rules)
      else if (age >= tMin) {
        track = 'aidTransition'
        head = { status: 'check', cycleYears: null, nextYear: null,
          reason: `${tMin}세 이상 의료급여수급권자는 의료급여생애전환기검진 — 받는 해는 공단 조회` }
      } else if (age < lo) {
        track = 'none'
        const first = firstEligibleYear(i.birthYear, lo, true)
        head = { status: 'notEligible', cycleYears: null, nextYear: first, reason: `의료급여수급권자 일반건강검진은 ${lo}세부터 — ${first}년부터 대상` }
      } else {
        track = 'none'
        head = { status: 'check', cycleYears: null, nextYear: i.birthYear + tMin,
          reason: `${age}세는 의료급여 일반건강검진(${lo}~${hi}세)과 생애전환기검진(${tMin}세 이상) 사이 — 공단에 확인` }
      }
      break
    }
  }

  // 나이별 검사는 대상 해(올해 차례가 아니면 다음 차례 해)의 나이로 본다
  const itemsYear = track === 'none' ? null : head.status === 'offYear' ? head.nextYear : i.year
  const itemsRules = itemsYear !== null ? generalRulesFor(itemsYear) : null
  const itemsAge = itemsYear !== null ? checkupAge(i.birthYear, itemsYear) : null
  const items = itemsRules && itemsAge !== null
    ? itemsForAge(track === 'aidTransition' ? itemsRules.rules.aidTransitionItems : itemsRules.rules.ageItems, itemsAge, i.sex)
    : []
  const baseItems = track === 'aidTransition' ? rules.aidTransitionBaseItems : track === 'general' ? rules.baseItems : []

  // 고시 전 예정 — 흉부 방사선 촬영 나이 조정(그해 기준이 아직 없을 때만 알림)
  const notes: string[] = []
  if (track === 'general' && itemsYear !== null && itemsAge !== null && itemsRules?.fallback
      && itemsYear >= CHEST_XRAY_CHANGE.fromYear && itemsAge < CHEST_XRAY_CHANGE.minAge) {
    notes.push(`흉부 방사선 촬영은 ${CHEST_XRAY_CHANGE.fromYear}년부터 ${CHEST_XRAY_CHANGE.minAge}세 이상으로 바뀔 예정이라(${CHEST_XRAY_CHANGE.prevMinAge}~${CHEST_XRAY_CHANGE.minAge - 1}세는 고위험 직업군만) ${itemsYear}년 ${itemsAge}세 검진에서는 빠질 수 있어요 — 고시 개정 전`)
  }

  return {
    track, ...head, itemsYear, itemsAge, baseItems, items,
    basisYear, fallback, notice: rules.notice,
    itemsBasisYear: itemsRules ? itemsRules.basisYear : null, itemsFallback: itemsRules ? itemsRules.fallback : false,
    notes,
  }
}

/* ── 암검진 ─────────────────────────────────────────────── */
export interface CancerResult {
  rule: CancerRule
  status: Status
  reason: string
  /** 올해 차례가 아니면 다음 차례 해, 나이가 모자라면 대상이 되는 첫해 */
  nextYear: number | null
  cycle: string
  copay: string
}

export function cycleText(months: number): string {
  if (months === 12) return '해마다'
  if (months % 12 === 0) return `${months / 12}년마다`
  return `${months}개월마다`
}

export const pctOf = (r: number) => `${Math.round(r * 100)}%`

export function copayText(rule: CancerRule, type: InsuranceType): string {
  if (type === 'medicalAid') return '본인부담 없음(의료급여)'
  if (rule.noCopay) return '본인부담 없음'
  return `본인부담 ${pctOf(CANCER_COPAY_RATE)}(보험료 하위 ${CANCER_SUPPORT_PREMIUM_PERCENTILE}%는 없음)`
}

/** 대상 나이 글자 — '40세 이상', '54~74세' */
export const cancerAgeText = (r: CancerRule) => (r.maxAge !== undefined ? `${r.minAge}~${r.maxAge}세` : `${r.minAge}세 이상`)

export function cancerCheckup(rule: CancerRule, i: CheckupInput): CancerResult {
  const age = checkupAge(i.birthYear, i.year)
  const base = { rule, cycle: cycleText(rule.cycleMonths), copay: copayText(rule, i.type) }
  const no = (reason: string, nextYear: number | null = null): CancerResult => ({ ...base, status: 'notEligible', reason, nextYear })

  if (rule.sex && rule.sex !== i.sex) return no(`${SEX_LABEL[rule.sex]}만 대상`)
  if (age < rule.minAge) {
    const first = firstEligibleYear(i.birthYear, rule.minAge, rule.cycleMonths === 24)
    return no(rule.highRiskOnly
      ? `${cancerAgeText(rule)} 고위험군만 대상 — ${first}년(${checkupAge(i.birthYear, first)}세)부터 나이 해당`
      : `${rule.minAge}세부터 — ${first}년부터 대상`, first)
  }
  if (rule.maxAge !== undefined && age > rule.maxAge) return no(`${rule.maxAge}세까지 대상`)

  let lead = ''
  if (rule.id === 'liver') {
    if (!i.liverRisk) return { ...base, status: 'conditional', reason: `${cancerAgeText(rule)} 간암 고위험군만 대상`, nextYear: null }
    lead = '간암 고위험군 · '
  }
  if (rule.id === 'lung') {
    const smoke = i.smoke ?? 'none'
    if (smoke === 'none') {
      return { ...base, status: 'conditional', reason: `${LUNG_PACK_YEARS_MIN}갑년 이상 흡연한 현재 흡연자 등 고위험군만 대상`, nextYear: null }
    }
    if (smoke === 'current') {
      const py = packYears(i.packsPerDay ?? 0, i.smokeYears ?? 0)
      if (py < LUNG_PACK_YEARS_MIN) return no(`흡연력 ${fmtPack(py)}갑년 — ${LUNG_PACK_YEARS_MIN}갑년 이상부터 대상`)
      lead = `흡연력 ${fmtPack(py)}갑년 · `
    } else lead = `폐암검진 뒤 금연 ${LUNG_QUIT_YEARS_MAX}년 이내 · `
  }

  if (rule.cycleMonths === 24) {
    if (sameParity(i.birthYear, i.year)) {
      return { ...base, status: 'due', reason: `${lead}${base.cycle} · ${i.year}년은 ${parityWord(i.birthYear)}년생 차례`, nextYear: null }
    }
    const next = i.year + 1
    return { ...base, status: 'offYear', reason: `${lead}${base.cycle} · ${parityWord(i.birthYear)}년생은 ${next}년 차례`, nextYear: next }
  }
  return { ...base, status: 'due', reason: `${lead}${base.cycle}`, nextYear: null }
}

export const fmtPack = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })

/* ── 한 번에 ─────────────────────────────────────────────── */
export interface CheckupResult {
  age: number
  general: GeneralResult
  cancers: CancerResult[]
  /** 그해 받는 검진 수(일반건강검진 + 암검진) */
  dueCount: number
  dueNames: string[]
  /** 고위험군이면 대상(간암·폐암 — 입력 전) */
  conditionalNames: string[]
  /** 공단 조회가 필요한 것 */
  checkNames: string[]
  cancerBasisYear: number
  cancerFallback: boolean
  cancerNotice: string
}

export const GENERAL_NAME = '일반건강검진'
export const AID_TRANSITION_NAME = '의료급여생애전환기검진'
export const cancerName = (r: CancerRule) => `${r.name} 검진`

export function evaluateCheckup(i: CheckupInput): CheckupResult {
  const { rules: set, basisYear, fallback } = cancerRulesFor(i.year)
  const general = generalCheckup(i)
  const cancers = set.rules.map(r => cancerCheckup(r, i))
  const gName = general.track === 'aidTransition' ? AID_TRANSITION_NAME : GENERAL_NAME
  const dueNames = [...(general.status === 'due' ? [gName] : []), ...cancers.filter(c => c.status === 'due').map(c => cancerName(c.rule))]
  return {
    age: checkupAge(i.birthYear, i.year),
    general,
    cancers,
    dueCount: dueNames.length,
    dueNames,
    conditionalNames: cancers.filter(c => c.status === 'conditional').map(c => cancerName(c.rule)),
    checkNames: general.status === 'check' ? [gName] : [],
    cancerBasisYear: basisYear,
    cancerFallback: fallback,
    cancerNotice: set.notice,
  }
}

/* ── 입력 검사 ─────────────────────────────────────────────── */
/** 출생연도 칸 → 연도(4자리, BIRTH_YEAR_MIN~검진 연도). 아니면 null */
export function parseBirthYear(raw: string, year: number): number | null {
  if (!/^\d{4}$/.test(raw.trim())) return null
  const n = Number(raw.trim())
  return n >= BIRTH_YEAR_MIN && n <= year ? n : null
}

/** 화면 경고 — 빈 칸·입력 중(4자리 전)은 null */
export function birthYearError(raw: string, year: number): string | null {
  const t = raw.trim()
  if (t === '' || /^\d{1,3}$/.test(t)) return null
  if (!/^\d{4}$/.test(t)) return '출생연도는 숫자 4자리로 넣어 주세요(예: 1990)'
  const n = Number(t)
  if (n > year) return `${year}년 검진 기준이라 ${year}년 이전에 태어난 해를 넣어 주세요`
  if (n < BIRTH_YEAR_MIN) return `${BIRTH_YEAR_MIN}년 이후 출생연도를 넣어 주세요`
  return null
}

/** 숫자 칸(소수) → 0~max, 아니면 0 */
export function clampNum(raw: string, max: number): number {
  const n = parseFloat(raw)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(n, max)
}

/* ── 페이지 표·한 줄 답 ─────────────────────────────────────── */
export interface EligibilityRow { type: string; ages: string; cycle: string }

/** 표 1 — 가입 유형별 일반건강검진 대상·주기(그해 기준) */
export function generalEligibilityRows(year: number): EligibilityRow[] {
  const { rules: r } = generalRulesFor(year)
  const [lo, hi] = r.medicalAidGeneralAges
  const biennialText = `${yearsText(r.cycleYears)}(출생연도 짝·홀)`
  return INSURANCE_TYPES.map(t => {
    switch (t.id) {
      case 'office': return { type: t.full, ages: '나이 제한 없음', cycle: biennialText }
      case 'nonOffice': return { type: t.full, ages: '나이 제한 없음', cycle: yearsText(r.nonOfficeCycleYears) }
      case 'regionalHead': return { type: t.full, ages: '나이 제한 없음', cycle: biennialText }
      case 'regionalMember':
      case 'dependent': return { type: t.full, ages: `${r.adultMinAge}세 이상`, cycle: biennialText }
      case 'medicalAid': return { type: t.full, ages: `${lo}~${hi}세(${r.medicalAidTransitionMinAge}세 이상은 의료급여생애전환기검진)`, cycle: biennialText }
    }
  })
}

export interface CancerRow { name: string; who: string; cycle: string; method: string; copay: string }

/** 표 2 — 6대 암검진(그해 고시) */
export function cancerTableRows(year: number): CancerRow[] {
  return cancerRulesFor(year).rules.rules.map(r => ({
    name: r.name,
    who: `${cancerAgeText(r)} ${r.sex ? SEX_LABEL[r.sex] : '남녀'}${r.highRiskOnly ? ` 중 ${r.name} 고위험군` : ''}`,
    cycle: cycleText(r.cycleMonths),
    method: r.followUp ? `${r.method} → ${r.followUp}` : r.method,
    copay: r.noCopay ? '없음' : pctOf(CANCER_COPAY_RATE),
  }))
}

/** 한 줄 답 — '2026년 건강검진 대상은?' (빌드 날짜의 해 → 1월 1일 자동 재빌드로 새해 값) */
export function healthCheckupQuickAnswer(today: string = todayStr()): QuickAnswerSpec {
  const year = yearOf(today)
  const p = parityWord(year)
  const { rules } = generalRulesFor(year)
  // 예: 2026년 → 1980·1990·2000년생(46·36·26세 — 모두 피부양자 일반건강검진 대상 나이)
  const examples = [46, 36, 26].map(a => year - a).filter(b => generalCheckup({ birthYear: b, sex: 'M', type: 'dependent', year }).status === 'due')
  return {
    q: `${year}년 건강검진 대상은 누구인가요?`,
    a: `${year}년은 ${p} 해라 ${p} 해에 태어난 사람(${examples.join('·')}년생 등)이 ${yearsText(rules.cycleYears)} 받는 일반건강검진 대상입니다. 사무직이 아닌 직장가입자는 ${yearsText(rules.nonOfficeCycleYears)} 받아요.`,
    em: `${p} 해에 태어난 사람`,
    short: `${year}년 건강검진은 ${p}년생 차례`,
    note: `국민건강보험법 시행령 제25조(${yearsText(rules.cycleYears)}, 사무직이 아닌 직장가입자는 ${yearsText(rules.nonOfficeCycleYears)}) · 짝·홀 구분은 정책브리핑 안내 — 정확한 대상은 공단 '건강검진 대상 조회'`,
  }
}
