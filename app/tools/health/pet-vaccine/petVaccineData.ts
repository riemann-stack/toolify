/* 반려동물 예방접종 일정 계산기(2026-12-09) — 접종 기준값·백신 분류표·일정 계산(순수 함수)
   화면(PetVaccineClient)·페이지 해설(page.tsx)·검산(tests/pet-vaccine.test.mts)이 모두 이 파일을 쓴다.
   한국 세법·노동법 수치가 아니라 수의 지침과 법 조문 요약이라 lib/kr*.ts가 아니라 도구 폴더에 둔다.

   출처(2026-12-09 원문 확인)
   ① WSAVA 2024 개·고양이 백신 지침 — Squires RA, Crawford C, Marcondes M, Whitley N.
      2024 guidelines for the vaccination of dogs and cats. J Small Anim Pract 2024;65:277–316, doi:10.1111/jsap.13718
      본문 https://wsava.org/wp-content/uploads/2024/04/WSAVA-Vaccination-guidelines-2024.pdf
      요약표 https://wsava.org/wp-content/uploads/2025/06/Dogs-Vaccination-Table.pdf
             https://wsava.org/wp-content/uploads/2025/06/Cats-Vaccination-Table.pdf
      · 코어 첫 접종 생후 6~8주(표: 6주보다 이르지 않게), 2~4주마다(표: 3~4주, 2주보다 자주는 권하지 않음), 마지막은 16주 이상
      · 고위험 지역은 18~20주까지(FAQ) · 16주 이후 접종 뒤 20주 이후 항체검사 또는 26주(약 6개월)에 한 번 더
        — 예전 '12~16개월 첫 추가접종'을 대신(2016년판은 26~52주)
      · 26주 이후 접종을 했으면 다음은 3살에, 그 뒤로 3년보다 자주 하지 않음(개, '저위험' 고양이)
      · 16주 넘어 시작: 개는 1회로 대부분 보호(일부 제조사 2~4주 간격 2회), 고양이는 2~4주 간격 2회 권장
      · 접종 이력을 모르는 26주 넘은 개: MLV 1회로 충분할 가능성이 매우 높음(고위험이면 2~4주 뒤 1회 더)
      · 접종 이력을 모르는 성묘: 2~4주 간격 2회(제조사 권장, 지침위원회 동의)
      · 광견병: 지역 법규가 먼저. 일부 지역은 12주에 1회 + 1년 뒤. 1살에(또는 첫 접종 1년 뒤) 추가는 필수
   ② 가축전염병 예방법(법률 제21504호, 2026-10-01 시행) https://www.law.go.kr/법령/가축전염병예방법
      제2조 1호(가축에 개)·2호 나목(광견병 = 제2종 가축전염병), 제15조 ①(시장·군수·구청장의 예방접종 명령),
      제20조 ④(광견병 예방주사를 맞지 않은 개·고양이 등이 건물 밖 배회 → 소유자 부담으로 억류·살처분 등),
      제60조 ② 4호(제15조 ① 명령 위반 — 1천만원 이하 과태료)
      시행령(대통령령 제36267호, 2026-04-21 시행) 제2조 1호(고양이도 가축) · 제16조(과태료 부과기준 = 별표 3)
      시행규칙(농림축산식품부령 제793호, 2026-10-01 시행) 제17조 ①(접종 명령은 실시 10일 전까지 목적·지역·대상 가축과
      질병·실시기간을 고시) · 제23조 ⑤(억류 등은 10일 전까지 공고)
      → 법령은 광견병 접종 나이·주기를 직접 정하지 않는다. 시·군·구의 접종 명령 고시가 정한다(고시 원문은 이 도구가 확인하지 못함).
   ③ 정책브리핑 「[슬기로운 반려생활] 반려동물 건강, 이렇게 챙겨요! - ③건강 편」(2022-03-07, 자료: 농림수산식품교육문화정보원)
      https://www.korea.kr/news/cultureColumnView.do?newsId=148899015
      · 광견병 '생후 3개월 이후 접종할 수 있으며, 추후 1년에 1회 접종' · 혼합백신 '생후 6~8주부터 2주 간격으로 5차까지, 추후 1년에 1회'
      · 예방접종은 급격한 환경 변화가 있으면 적응 기간을 가진 뒤 진행 */
import { todayStr } from '@/lib/date'

export type Species = 'dog' | 'cat'
export type IntervalWeeks = 2 | 3 | 4
/** 생활 환경 — 논코어 상의 거리 문구만 바꾼다(날짜는 바꾸지 않음). none = 고르지 않음 */
export type Lifestyle = 'none' | 'indoor' | 'social'
export type AgeUnit = 'week' | 'month'

export const SPECIES_LABEL: Record<Species, string> = { dog: '강아지', cat: '고양이' }
export const INTERVALS: IntervalWeeks[] = [2, 3, 4]
/** 기본 간격 3주 — WSAVA 본문(2~4주)과 요약표(3~4주)에 모두 드는 값 */
export const DEFAULT_INTERVAL: IntervalWeeks = 3
export const LIFESTYLE_LABEL: Record<Species, Record<Exclude<Lifestyle, 'none'>, string>> = {
  dog: { indoor: '주로 집 안', social: '산책·애견카페·호텔' },
  cat: { indoor: '집 안에서만', social: '바깥 출입·호텔·여러 마리' },
}

/** WSAVA 2024 코어 백신 시점(주 단위) — 위 출처 ① */
export const WSAVA = {
  coreStartMinWeeks: 6,     // 'Start no earlier than 6 weeks of age' · 본문 'at 6 to 8 weeks of age'
  coreStartMaxWeeks: 8,
  intervalMinWeeks: 2,      // 'Vaccinating more frequently than every 2 weeks is not advised'
  intervalMaxWeeks: 4,      // 'every 2 to 4 weeks'
  finalMinWeeks: 16,        // 'the final dose being delivered at 16 weeks of age or older'
  highRiskFinalWeeks: 20,   // FAQ '18 to 20 weeks may be more appropriate in regions where there is a particularly high risk'
  serologyFromWeeks: 20,    // 'serological testing at least 4 weeks after the last puppy vaccination (i.e. at or after 20 weeks)'
  boosterWeeks: 26,         // 'an additional vaccination at or shortly after 26 weeks of age'
  revaccinateAtYears: 3,    // 'the next dose might be given at 3 years of age'
  revaccinateEveryYears: 3, // 'no more often than triennially'
  minGapDays: 14,           // 2주
} as const

/** 광견병 일정 — 정책브리핑(출처 ③) '생후 3개월 이후, 추후 1년에 1회' · WSAVA '12주 첫 접종 + 1년 뒤'(출처 ①) */
export const RABIES = { firstMonths: 3, repeatYears: 1 } as const

/** 광견병 관련 조문(출처 ②) — 해설·결과 문구가 같은 글을 쓴다 */
export const RABIES_LAW = {
  lawName: '가축전염병 예방법',
  lawUrl: 'https://www.law.go.kr/법령/가축전염병예방법',
  order: '제15조 제1항',      // 시장·군수·구청장의 예방접종 명령
  roaming: '제20조 제4항',    // 광견병 예방주사를 맞지 않은 개·고양이 배회 → 억류·살처분 등
  fine: '제60조 제2항 제4호', // 명령 위반 과태료
  fineCapManwon: 1000,       // 1천만원 이하
  notice: '시행규칙 제17조 제1항', // 실시 10일 전까지 고시
  noticeDays: 10,
} as const

// ── 날짜 도우미(로컬 날짜 — new Date('YYYY-MM-DD') 금지) ─────────────────────
const WD = ['일', '월', '화', '수', '목', '금', '토']

/** 'YYYY-MM-DD' → 로컬 Date(없는 날짜면 null) */
export function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
  const dt = new Date(y, mo - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return dt
}
export const ymd = (d: Date): string => todayStr(d)
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 달 더하기 — 그달에 없는 날은 말일로(1월 31일 + 1달 = 2월 28·29일) */
export function addMonths(d: Date, n: number): Date {
  const y = d.getFullYear(), m = d.getMonth() + n
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(d.getDate(), last))
}
export const addYears = (d: Date, n: number): Date => addMonths(d, 12 * n)
/** b − a (일) — 서머타임과 무관하게 달력 날짜로 센다 */
export function diffDays(a: Date, b: Date): number {
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000)
}
const later = (a: Date, b: Date): Date => (diffDays(a, b) > 0 ? b : a)

/** '2027.01.06 (수)' */
export function fmtDate(s: string): string {
  const d = parseYmd(s)
  if (!d) return s
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${WD[d.getDay()]})`
}

/** 접종일의 나이 — 1살 전은 '생후 N주', 그 뒤는 'N살 M개월'(만 나이) */
export function ageText(birth: Date, d: Date): string {
  const days = diffDays(birth, d)
  if (days < 0) return '태어나기 전'
  const w = Math.floor(days / 7)
  if (w < 52) return `생후 ${w}주`
  let months = (d.getFullYear() - birth.getFullYear()) * 12 + (d.getMonth() - birth.getMonth())
  const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  if (d.getDate() < birth.getDate() && d.getDate() !== monthEnd) months--
  const y = Math.floor(months / 12), mo = months % 12
  if (y < 1) return `생후 ${months}개월`
  return mo ? `${y}살 ${mo}개월` : `${y}살`
}
const weeksOld = (birth: Date, d: Date): number => diffDays(birth, d) / 7

/** 'D-12' · 'D-DAY' */
export const ddayText = (n: number): string => (n <= 0 ? 'D-DAY' : `D-${n}`)

/** 생일을 모를 때 — 데려온 날에서 그때 나이(주·개월)를 빼 추정 생일 */
export function estimateBirth(adopt: string, age: number, unit: AgeUnit): string | null {
  const a = parseYmd(adopt)
  if (!a || !Number.isFinite(age) || age < 0) return null
  if (unit === 'week' ? age > 1560 : age > 360) return null // 30년
  return ymd(unit === 'week' ? addDays(a, -Math.round(age * 7)) : addMonths(a, -Math.round(age)))
}

/** 생후 startWeek주에 시작해 interval주마다 맞힐 때 기초 접종 주령 — 16주 이상인 접종에서 끝난다(WSAVA) */
export function seriesWeeks(startWeek: number, interval: number): number[] {
  const out = [startWeek]
  while (out[out.length - 1] < WSAVA.finalMinWeeks) out.push(out[out.length - 1] + interval)
  return out
}

// ── 일정 계산 ─────────────────────────────────────────────────────────────
export interface VaccineInput {
  species: Species
  /** 생일(모르면 estimateBirth로 만든 추정 생일) 'YYYY-MM-DD' */
  birth: string
  /** 이미 맞은 종합백신(코어) 횟수 0~5(5 = 5회 이상) */
  coreGiven: number
  /** coreGiven ≥ 1일 때 마지막 종합백신 날짜 */
  coreLast: string
  /** 광견병을 맞았으면 마지막 접종일, 아니면 '' */
  rabiesLast: string
  interval: IntervalWeeks
  /** 기준일(오늘) */
  today: string
}

export type DoseKind = 'core' | 'rabies'
export type DoseStage = 'series' | 'late' | 'booster26' | 'revaccinate' | 'rabies-first' | 'rabies-repeat'

export interface Dose {
  id: string
  kind: DoseKind
  stage: DoseStage
  /** '종합백신 3차' */
  title: string
  /** 맞힐 날 — 계산된 날이 지났으면 오늘로 당긴다 */
  date: string
  /** 계산된 원래 날(당기기 전) */
  planned: string
  /** 오늘로 당겼는지 */
  clamped: boolean
  /** 정해진 간격의 예정일이 지났는지(첫 접종의 '가장 이른 날'이 지난 것은 아님) */
  overdue: boolean
  ageText: string
  ageWeeks: number
  /** date − today(일), 0 = 오늘 */
  dday: number
  note: string
  /** 그 뒤 반복 — '이후 3년마다' */
  repeat?: string
}

export type VaccineError = 'birth' | 'future-birth' | 'too-old' | 'core-last' | 'core-last-range' | 'rabies-last-range'

export const ERROR_TEXT: Record<VaccineError, string> = {
  'birth': '생일(또는 데려온 날과 그때 나이)을 넣어 주세요.',
  'future-birth': '생일이 오늘보다 뒤예요. 날짜를 확인해 주세요.',
  'too-old': '30살이 넘는 생일이에요. 날짜를 확인해 주세요.',
  'core-last': '이미 맞은 종합백신이 있으면 마지막으로 맞은 날을 넣어 주세요.',
  'core-last-range': '마지막 종합백신 날짜는 생일과 오늘 사이여야 해요.',
  'rabies-last-range': '광견병 접종일은 생일과 오늘 사이여야 해요.',
}

export interface VaccinePlanOk {
  ok: true
  species: Species
  birth: string
  today: string
  ageTextToday: string
  /** 앞으로 맞을 접종(날짜순 — 같은 날이면 종합백신 먼저) */
  doses: Dose[]
  next: Dose
  /** 입력한 마지막 종합백신·광견병(완료 표시용) */
  lastCore: { date: string; ageText: string; count: number } | null
  lastRabies: { date: string; ageText: string } | null
  /** 기초 접종을 16주 넘어 시작(또는 끊겼다 다시) — 결과 머리 설명 */
  path: 'young' | 'late' | 'adult'
}
export type VaccinePlan = VaccinePlanOk | { ok: false; error: VaccineError }

const MAX_AGE_DAYS = 30 * 366

export function planVaccines(inp: VaccineInput): VaccinePlan {
  const B = parseYmd(inp.birth)
  const T = parseYmd(inp.today)
  if (!B || !T) return { ok: false, error: 'birth' }
  if (diffDays(B, T) < 0) return { ok: false, error: 'future-birth' }
  if (diffDays(B, T) > MAX_AGE_DAYS) return { ok: false, error: 'too-old' }
  const I = Math.min(WSAVA.intervalMaxWeeks, Math.max(WSAVA.intervalMinWeeks, Math.round(inp.interval))) * 7
  const given = Math.min(5, Math.max(0, Math.floor(Number.isFinite(inp.coreGiven) ? inp.coreGiven : 0)))
  let L: Date | null = null
  if (given > 0) {
    L = parseYmd(inp.coreLast)
    if (!L) return { ok: false, error: 'core-last' }
    if (diffDays(B, L) < 0 || diffDays(L, T) < 0) return { ok: false, error: 'core-last-range' }
  }
  let R: Date | null = null
  if (inp.rabiesLast) {
    R = parseYmd(inp.rabiesLast)
    if (!R || diffDays(B, R) < 0 || diffDays(R, T) < 0) return { ok: false, error: 'rabies-last-range' }
  }
  const cat = inp.species === 'cat'
  const iw = I / 7
  const doses: Dose[] = []
  const add = (o: { id: string; kind: DoseKind; stage: DoseStage; title: string; planned: Date; note: string; repeat?: string; age?: string; first?: boolean }): Date => {
    const d = later(o.planned, T)
    const clamped = diffDays(o.planned, T) > 0
    doses.push({
      id: o.id, kind: o.kind, stage: o.stage, title: o.title,
      date: ymd(d), planned: ymd(o.planned), clamped, overdue: clamped && !o.first,
      ageText: !clamped && o.age ? o.age : ageText(B, d),
      ageWeeks: Math.floor(weeksOld(B, d)),
      dday: diffDays(T, d), note: o.note, repeat: o.repeat,
    })
    return d
  }

  // ── 종합백신(코어: 개 = 홍역·전염성 간염·파보, 고양이 = 범백·허피스·칼리시) ──
  let n = given
  let prev: Date | null = L
  let path: VaccinePlanOk['path'] = 'young'
  if (n === 0) {
    const first = addDays(B, WSAVA.coreStartMinWeeks * 7)
    const startAt = later(first, T)
    const w = weeksOld(B, startAt)
    path = w < WSAVA.finalMinWeeks ? 'young' : w < WSAVA.boosterWeeks ? 'late' : 'adult'
    const note = path === 'young'
      ? (diffDays(first, T) > 0 ? '생후 6~8주에 시작하는 첫 접종 — 이미 지났으니 가까운 날 맞히세요' : '생후 6~8주 사이에 시작 — 이 날은 가장 이른 날(6주)')
      : path === 'late'
        ? (cat ? '16주 넘어 시작한 고양이는 2~4주 간격 2회가 권장됩니다' : '16주 넘은 강아지는 1회로 대부분 보호됩니다(일부 제조사는 2~4주 간격 2회)')
        : (cat ? '접종 이력을 모르는 성묘는 2~4주 간격 2회' : '접종 이력을 모르는 26주 넘은 개는 1회로 충분할 가능성이 매우 높습니다(집단 발생 등 고위험이면 2~4주 뒤 1회 더)')
    prev = add({ id: 'core-1', kind: 'core', stage: path === 'young' ? 'series' : 'late', title: '종합백신 1차', planned: first, note, first: true })
    n = 1
  } else if (L && weeksOld(B, L) >= WSAVA.finalMinWeeks && n === 1) {
    path = weeksOld(B, L) < WSAVA.boosterWeeks ? 'late' : 'adult'
  } else if (L && weeksOld(B, L) >= WSAVA.boosterWeeks) {
    path = 'adult'
  }

  // 기초 접종 이어 가기 — 마지막 접종이 16주 미만이면 간격마다 한 번씩, 16주 이상인 접종에서 끝
  let catchUpOld = false // 끊겼다 다시 맞히는 첫 접종이 26주 이상(이력이 불완전한 어른)
  while (prev && weeksOld(B, prev) < WSAVA.finalMinWeeks) {
    const planned = addDays(prev, I)
    const at = later(planned, T)
    const w = weeksOld(B, at)
    const finalOne = w >= WSAVA.finalMinWeeks
    if (finalOne && w >= WSAVA.boosterWeeks) catchUpOld = true
    prev = add({
      id: `core-${n + 1}`, kind: 'core', stage: 'series', title: `종합백신 ${n + 1}차`, planned,
      note: finalOne
        ? (w >= WSAVA.boosterWeeks
          ? (cat ? '기초 접종이 끊긴 성묘 — 2~4주 간격 2회로 다시 맞힙니다' : '기초 접종이 끊긴 26주 넘은 개 — 1회로 충분할 가능성이 매우 높습니다')
          : '16주 이상에 맞는 마지막 기초 접종 — 가장 중요한 한 번')
        : `${iw}주 간격 기초 접종`,
    })
    n++
    if (finalOne && w >= WSAVA.boosterWeeks) path = 'adult'
  }

  // 고양이 — 16주 넘어 시작했거나 이력이 불완전하면 2~4주 간격 2회(WSAVA 표 'Cats > 16 weeks' · 성묘 FAQ)
  if (cat && prev) {
    const startedLate = given === 0 ? path !== 'young' : (given === 1 && L !== null && weeksOld(B, L) >= WSAVA.finalMinWeeks)
    if (startedLate || catchUpOld) {
      prev = add({ id: `core-${n + 1}`, kind: 'core', stage: 'late', title: `종합백신 ${n + 1}차`, planned: addDays(prev, I), note: `앞 접종과 ${iw}주 간격 — 16주 넘어 맞히는 고양이는 2회가 권장됩니다` })
      n++
    }
  }

  // 26주(약 6개월) 추가 — 마지막 기초 접종이 26주 전이면
  if (prev && weeksOld(B, prev) < WSAVA.boosterWeeks) {
    const planned = later(addDays(B, WSAVA.boosterWeeks * 7), addDays(prev, WSAVA.minGapDays))
    prev = add({
      id: 'core-26w', kind: 'core', stage: 'booster26', title: '종합백신 추가(생후 26주)', planned,
      age: diffDays(addDays(B, WSAVA.boosterWeeks * 7), planned) === 0 ? '생후 26주(약 6개월)' : undefined,
      note: '16주 접종 때 모체 항체 탓에 반응하지 못한 소수를 위한 한 번 — 20주 이후 항체검사로 보호가 확인되면 생략',
    })
  }

  // 그 뒤 — 26주~1살 사이에 맞았으면 3살에, 그 뒤로는 마지막 접종 3년 뒤(3년보다 자주 하지 않음)
  if (prev) {
    const atAge3 = weeksOld(B, prev) < 52
    const planned = atAge3 ? addYears(B, WSAVA.revaccinateAtYears) : addYears(prev, WSAVA.revaccinateEveryYears)
    add({
      id: 'core-3y', kind: 'core', stage: 'revaccinate', title: atAge3 ? '종합백신 추가(3살)' : '종합백신 추가(3년 뒤)', planned,
      note: cat
        ? '혼자 지내는 실내묘(저위험) 기준 — 호텔·바깥 출입이 잦으면 허피스·칼리시는 매년까지 고려'
        : 'MLV 코어 백신 기준 — 제품·병원에 따라 매년 맞히기도 하니 병원 안내를 따르세요',
      repeat: '이후 3년마다(그보다 자주 맞히지 않음)',
    })
  }

  // ── 광견병 ──
  if (R) {
    add({ id: 'rabies-y', kind: 'rabies', stage: 'rabies-repeat', title: '광견병 추가 접종', planned: addYears(R, RABIES.repeatYears), note: '지난 접종 1년 뒤 — 사는 시·군·구 접종 명령 고시도 확인하세요', repeat: '이후 1년에 1회' })
  } else {
    const firstPlanned = addMonths(B, RABIES.firstMonths)
    const d1 = add({ id: 'rabies-1', kind: 'rabies', stage: 'rabies-first', title: '광견병 1차', planned: firstPlanned, age: '생후 3개월', note: '생후 3개월 이후 — 접종 나이·기간은 사는 시·군·구 고시 기준', first: true })
    add({ id: 'rabies-2', kind: 'rabies', stage: 'rabies-repeat', title: '광견병 추가(1년 뒤)', planned: addYears(d1, RABIES.repeatYears), note: '첫 접종 1년 뒤 — WSAVA도 1살(또는 첫 접종 1년 뒤) 추가를 필수로 봅니다', repeat: '이후 1년에 1회' })
  }

  doses.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === 'core' ? -1 : 1))
  return {
    ok: true, species: inp.species, birth: ymd(B), today: ymd(T), ageTextToday: ageText(B, T),
    doses, next: doses[0],
    lastCore: L ? { date: ymd(L), ageText: ageText(B, L), count: given } : null,
    lastRabies: R ? { date: ymd(R), ageText: ageText(B, R) } : null,
    path,
  }
}

// ── 백신 분류표(WSAVA 2024 — 출처 ①) ──────────────────────────────────────
export type VaccineClass = 'core' | 'regional' | 'noncore' | 'notrec'
export const CLASS_LABEL: Record<VaccineClass, string> = {
  core: '코어(모두)',
  regional: '지역·조건에 따라 코어',
  noncore: '논코어(생활에 따라)',
  notrec: '권장하지 않음',
}
export interface VaccineInfo {
  species: Species
  name: string
  cls: VaccineClass
  /** WSAVA 표의 접종 시점 요약 */
  timing: string
  /** 상의 거리(생활 환경 문구) — 논코어·지역 코어만 */
  when?: string
  /** 생활 환경 'social'에서 먼저 보인다 */
  social?: boolean
}
export const VACCINES: VaccineInfo[] = [
  { species: 'dog', name: '홍역·전염성 간염·파보(종합백신)', cls: 'core', timing: '6~8주 시작, 2~4주마다 16주 이상까지 → 26주 → 3살, 이후 3년마다' },
  { species: 'dog', name: '광견병', cls: 'regional', timing: '지역 법규 우선 — 국내 안내는 생후 3개월 이후, 1년에 1회', when: '발생 지역이거나 법이 요구하는 곳에서는 코어' },
  { species: 'dog', name: '렙토스피라', cls: 'regional', timing: '보통 8주부터, 2~4주 뒤 2차, 이후 매년', when: '개 렙토스피라증이 있고 원인 혈청군에 맞는 백신이 있는 지역에서는 모든 개에게 권장 — 국내 상황은 동물병원에 확인' },
  { species: 'dog', name: '켄넬코프(보르데텔라·파라인플루엔자)', cls: 'noncore', timing: '코·입 백신 1회, 주사 백신 2~4주 간격 2회 · 이후 매년', when: '감염을 막지는 못하고 증상을 줄이는 백신 — 다른 개와 자주 어울리면 상의', social: true },
  { species: 'dog', name: '개 인플루엔자(H3N2·H3N8)', cls: 'noncore', timing: '6주부터 2회(보통 2~4주 간격) · 이후 매년', when: '호텔·유치원·애견 행사처럼 여러 개가 함께 지내는 곳에서 고려 — 허가 제품은 나라마다 달라 병원에 확인', social: true },
  { species: 'dog', name: '코로나 장염', cls: 'notrec', timing: '—', when: '성견에서 중요한 원인이라는 근거가 약하고, 강아지 설사는 대개 가볍다는 판단' },
  { species: 'cat', name: '범백·허피스·칼리시(종합백신)', cls: 'core', timing: '6~8주 시작, 2~4주마다 16주 이상까지 → 26주 → 3살, 이후 3년마다(고위험은 허피스·칼리시 매년까지)' },
  { species: 'cat', name: '광견병', cls: 'regional', timing: '지역 법규 우선 — 국내 안내는 생후 3개월 이후, 1년에 1회', when: '발생 지역에서는 코어' },
  { species: 'cat', name: '고양이 백혈병(FeLV)', cls: 'regional', timing: '8주부터, 3~4주 뒤 2차 → 1년 뒤 추가 · 접종 전 FeLV 음성 검사', when: '유행 지역에서는 1살 미만과 바깥 출입하는 성묘(또는 그런 고양이와 사는 고양이)에게 코어', social: true },
  { species: 'cat', name: '클라미디아', cls: 'noncore', timing: '8~9주부터, 2~4주 뒤 2차 · 위험이 이어지면 매년', when: '여러 마리가 함께 살고 이 병이 확인된 곳에서', social: true },
  { species: 'cat', name: '보르데텔라', cls: 'noncore', timing: '4주부터 코로 1회 · 위험이 이어지면 매년', when: '큰 무리로 지내는 고양이에게 고려' },
  { species: 'cat', name: '복막염(FIP)', cls: 'notrec', timing: '—', when: '쓸 근거가 부족하다는 판단' },
]

/** 결과 아래 '생활에 따라 수의사와 상의할 백신' — 생활 환경을 고르면 그에 맞는 문장을 앞에 둔다(날짜는 만들지 않음) */
export function adviceFor(species: Species, life: Lifestyle): { lead: string; items: VaccineInfo[] } {
  const items = VACCINES.filter(v => v.species === species && v.cls !== 'core' && v.name !== '광견병')
  const sorted = life === 'social' ? [...items.filter(v => v.social), ...items.filter(v => !v.social)] : items
  const lead = species === 'dog'
    ? life === 'social'
      ? '다른 개와 자주 어울리는 생활 — 켄넬코프·인플루엔자처럼 함께 지내는 곳에서 퍼지는 병의 백신을 수의사와 상의해 보세요.'
      : life === 'indoor'
        ? '집 안에서 주로 지내도 종합백신·광견병은 모두에게 맞힙니다. 아래 백신은 사는 지역과 생활에 따라 정합니다.'
        : '아래 백신은 사는 지역·생활에 따라 수의사와 정하는 것들이라 날짜를 만들지 않았습니다.'
    : life === 'social'
      ? '바깥 출입·호텔·여러 마리 생활은 WSAVA가 말하는 \u2018고위험\u2019 — 허피스·칼리시는 매년까지, 호텔에 가기 1~2주 전 접종을 고려하고 백혈병(FeLV)을 상의해 보세요.'
      : life === 'indoor'
        ? '혼자 지내는 실내묘는 WSAVA가 말하는 \u2018저위험\u2019 — 종합백신 추가는 3년 이상 간격. 1살 미만이면 백혈병(FeLV)은 유행 지역에서 코어입니다.'
        : '아래 백신은 사는 지역·생활에 따라 수의사와 정하는 것들이라 날짜를 만들지 않았습니다.'
  return { lead, items: sorted }
}

// ── 캘린더 파일(.ics) — 서버 없이 기기에서 만든다 ─────────────────────────────
const icsEscape = (s: string): string => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const ENC = new TextEncoder()
/** 한 줄 75바이트(UTF-8) 넘으면 접는다(RFC 5545 3.1) — 한글 글자 중간에서 자르지 않는다 */
function fold(line: string): string {
  const out: string[] = []
  let cur = '', bytes = 0
  for (const ch of line) {
    const b = ENC.encode(ch).length
    const limit = out.length === 0 ? 75 : 74 // 이어지는 줄은 앞의 공백 1바이트
    if (bytes + b > limit) { out.push(cur); cur = ''; bytes = 0 }
    cur += ch; bytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}
const icsDate = (s: string): string => s.replace(/-/g, '')
const icsStamp = (d: Date): string => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export const ICS_FILE_NAME = 'youtil-pet-vaccine.ics'

/** 앞으로 맞을 접종을 하루 종일 일정으로 — 전날 오전 9시 알림(TRIGGER -PT15H) */
export function buildIcs(plan: VaccinePlanOk, now: Date): string {
  const who = SPECIES_LABEL[plan.species]
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//youtil.kr//pet-vaccine//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  ]
  for (const d of plan.doses) {
    const end = ymd(addDays(parseYmd(d.date)!, 1))
    const desc = [`${d.ageText} · ${d.note}`, d.repeat ? `${d.repeat}.` : '', '예정일 계산 결과입니다. 실제 일정은 동물병원 안내를 따르세요.', 'youtil.kr/tools/health/pet-vaccine'].filter(Boolean).join('\n')
    lines.push(
      'BEGIN:VEVENT',
      `UID:pet-vaccine-${plan.species}-${d.id}-${icsDate(d.date)}@youtil.kr`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART;VALUE=DATE:${icsDate(d.date)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${icsEscape(`${who} ${d.title} (예정)`)}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(`내일 ${who} ${d.title}`)}`, 'TRIGGER:-PT15H', 'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
