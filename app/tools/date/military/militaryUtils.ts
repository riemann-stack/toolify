/* ──────────────────────────────────────────────────────
   date/military/militaryUtils.ts
   전역일·진급일·D-day 계산 — 순수 함수 (화면 MilitaryClient와 tests/military.test.mts가 같이 쓴다)
   날짜는 모두 기기 로컬 0시 Date로 다룬다(new Date('YYYY-MM-DD')는 UTC로 읽혀 쓰지 않는다).
   ────────────────────────────────────────────────────── */

import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { intParam, type ShareSpec } from '@/lib/shareSpec'
import { todayStr } from '@/lib/date'

/* ─── 복무 형태 (병무청 병역이행안내 기준 — 2026년 7월 확인) ─── */
export interface ServiceType {
  id: string
  name: string
  months: number
  /** 병 계급(이병·일병·상병·병장)이 있는 복무 형태인가.
      사회복무요원·전문연구요원·산업기능요원·대체복무요원은 계급이 없어 진급 마일스톤이 무의미하다. */
  ranked: boolean
  /** 현역 신병교육(훈련소)을 거치는가 — 상근예비역까지 true.
      전문연구·산업기능요원은 '군사교육소집'(30일 이내, 편입 후 6개월 내 별도 실시)이지 신병교육이 아니라 false. */
  bootcamp: boolean
  /** 복무 종료의 법정 용어 — 현역/예비역은 '전역', 사회복무·대체복무는 '소집해제', 나머지는 '복무만료'.
      화면 전체(히어로·D-day·복사 텍스트·타임라인)가 이 값 하나를 따른다. */
  endTerm: '전역' | '소집해제' | '복무만료'
}

export const SERVICE_TYPES: ServiceType[] = [
  { id: 'army',                  name: '육군',                 months: 18, ranked: true,  bootcamp: true,  endTerm: '전역' },
  { id: 'marine',                name: '해병대',               months: 18, ranked: true,  bootcamp: true,  endTerm: '전역' },
  { id: 'reserve',               name: '상근예비역',           months: 18, ranked: true,  bootcamp: true,  endTerm: '전역' },
  { id: 'navy',                  name: '해군',                 months: 20, ranked: true,  bootcamp: true,  endTerm: '전역' },
  { id: 'airforce',              name: '공군',                 months: 21, ranked: true,  bootcamp: true,  endTerm: '전역' },
  { id: 'social',                name: '사회복무요원',         months: 21, ranked: false, bootcamp: false, endTerm: '소집해제' },
  { id: 'industrial-supplement', name: '산업기능요원 (보충역)', months: 23, ranked: false, bootcamp: false, endTerm: '복무만료' },
  { id: 'industrial-active',     name: '산업기능요원 (현역)',   months: 34, ranked: false, bootcamp: false, endTerm: '복무만료' },
  { id: 'research',              name: '전문연구요원',         months: 36, ranked: false, bootcamp: false, endTerm: '복무만료' },
  { id: 'alternative',           name: '대체복무요원',         months: 36, ranked: false, bootcamp: false, endTerm: '소집해제' },
]

/* 병 진급 최저복무기간 — 「군인사법 시행규칙」 제32조제2항.
   현행 국방부령 제1217호(2026-08-04 시행)는 제32조를 고치지 않았다 — 제32조의 마지막 개정은
   국방부령 제1191호(2025-10-24, 제4항)다(2026-12-03 국가법령정보센터 제·개정문 목록 확인).
   원문 표는 군별 구분 열 없이 3행뿐 → 육·해·공·해병대 진급 시점이 같다.
     병장 = 상등병으로서 6개월 / 상등병 = 일등병으로서 6개월 / 일등병 = 이등병으로서 2개월
   따라서 입대 기준 누적 2·8·14개월. 군별로 다른 것은 진급 시점이 아니라 '병장으로 복무하는 잔여 기간'뿐.
   ※ 같은 조 제3항은 근무성적 우수자(총진급인원의 1/10 이내)에게 상병 4개월·병장 5개월 단축을 허용하고,
     제2항 단서는 참모총장이 국방부장관 승인을 받아 1개월 범위에서 연장할 수 있게 한다 → 개인차 있음.
   ※ 제32조제1항은 2024-02-29 개정으로 '진급심사를 거쳐' 진급시키도록 바뀌었다(자동 진급 아님).
   ※ 병 진급은 매월 1일 자로 일괄 시행 → 최저복무기간을 채운 날 이후 첫 1일이 진급일
     (1일 입대면 그대로, 5/2 입대 → 일병 8/1). promotionDate() 참고. */
export const RANK_MONTHS = [
  { rank: '일병', from: '이병', months: 2 },
  { rank: '상병', from: '일병', months: 8 },
  { rank: '병장', from: '상병', months: 14 },
] as const

/* ─── 날짜 기본 연산 ─── */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}
export function startOfDay(d: Date): Date {
  const r = new Date(d); r.setHours(0, 0, 0, 0); return r
}
export function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r
}
/** a − b 일수 (서머타임이 있는 시간대에서도 반올림으로 정수 일) */
export function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}
/** 'YYYY-MM-DD' → 그 날 0시(기기 로컬) */
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** n개월 전 같은 날 — 그 달에 그 날이 없으면 말일(3/31의 1개월 전 → 2/28·29).
 *  '6개월 전'이 180일 전이 아니라 달력으로 6개월 전이 되게 한다. setMonth(-n)은 말일에서 다음 달로 넘친다. */
export function monthsBefore(d: Date, n: number): Date {
  const t = d.getMonth() - n
  const last = new Date(d.getFullYear(), t + 1, 0).getDate()
  return new Date(d.getFullYear(), t, Math.min(d.getDate(), last))
}

/** 입대일 + N개월의 '복무기간 만료일'(= 전역일).
 *  「병역법 시행령」 제27조제1항이 복무기간을 입영일부터 기산(초일 산입)하도록 정할 뿐
 *  만료일 규칙은 없어, 「행정기본법」 제6조제1항(행정에 관한 기간 계산은 「민법」 준용)에 따라 민법 기간 규정을 쓴다.
 *   - 「민법」 §160② 해당일이 있으면 → 그 전일이 만료일  (통념 공식의 '−1일'의 정체)
 *   - 「민법」 §160③ 해당일이 없으면 → 그 달의 말일이 만료일 (여기서 −1을 또 하면 이중 차감)
 *  ex) 1/15 +18개월 → 7/15의 전일 = 7/14 · 8/31 +18개월 → 2/31 부존재 → 2월 말일
 *  구 코드는 setMonth 오버플로로 8/31 +18을 3/02로 계산했다(만료월이 2월인 경우만 어긋남).
 *  ※ 실무(병무청) 확인은 공백 — 병무청 공식 계산기가 없다. 민법 규정에 따른 산정임을 본문에 명시한다. */
export function dischargeDate(enlist: Date, months: number): Date {
  const y = enlist.getFullYear()
  const t = enlist.getMonth() + months
  const day = enlist.getDate()
  const last = new Date(y, t + 1, 0).getDate()
  // day-1 === 0이면 Date가 전월 말일로 롤백하는데, 그것이 곧 정답이다 (1/1 +18 → 6/30)
  const d = day > last ? new Date(y, t, last) : new Date(y, t, day - 1)
  d.setHours(0, 0, 0, 0)
  return d
}

/** 진급일 — 입대 후 N개월(최저복무기간)을 채운 날 이후 첫 번째 '매월 1일'.
 *  'N개월이 지난' 시점 = N개월 기간 만료일(전역일과 같은 규칙)의 다음 날. 그날이 1일이면 그대로. */
export function promotionDate(enlist: Date, months: number): Date {
  const eligible = addDays(dischargeDate(enlist, months), 1)
  return eligible.getDate() === 1 ? eligible : new Date(eligible.getFullYear(), eligible.getMonth() + 1, 1)
}

/** D-day 표기 하나 — 남은 날 D-N, 당일 D-DAY, 지난 뒤 D+N (히어로·카드·복사 문구·공유 카드가 같이 쓴다) */
export function ddayLabel(daysLeft: number): string {
  if (daysLeft > 0) return `D-${daysLeft}`
  if (daysLeft === 0) return 'D-DAY'
  return `D+${-daysLeft}`
}

/* 국방개혁 2.0 복무기간 단축 — 육군·해병대는 21개월에서 2017-01-03 입대자부터 2주마다 1일씩 줄어
   2020-06-15 입대자부터 18개월이 됐다(2018-10-01 전역자부터 단축, 2021-12-14 전역자에서 완료 — 국방부 발표).
   그 전 입대자는 18개월보다 길게 복무했으므로 이 계산기(현재 기간 18개월)의 결과보다 실제 전역일이 늦다.
   단계별 일정은 구현하지 않고 안내만 띄운다. 해군·공군·사회복무요원은 단축 폭·시작 시점이 달라 넣지 않았다. */
export const PHASED_REDUCTION_SERVICE_IDS: readonly string[] = ['army', 'marine']
export const FULL_18_MONTHS_FROM = new Date(2020, 5, 15) // 2020-06-15 입대자부터 18개월

/** 현재 기간(18개월)으로 셈하면 실제보다 이른 전역일이 나오는 입대일인가 (육군·해병대, 2020-06-14 이전 입대) */
export function servedLongerThanNow(serviceId: string, enlist: Date): boolean {
  return PHASED_REDUCTION_SERVICE_IDS.includes(serviceId) && startOfDay(enlist).getTime() < FULL_18_MONTHS_FROM.getTime()
}

/* ─── 표기·결과 공유(2026-12, lib/shareSpec) ───
   미리보기(/s/date/military, 카카오톡)는 주소마다 한 번 그려 캐시되므로 여는 날에 따라 바뀌는 D-day·복무율을 넣지 않고
   전역일(날짜)만 그린다. 화면의 [결과 이미지 공유] 카드는 MilitaryClient가 이 값에 기준일의 D-day·복무율을 덧붙인다. */
const pad2 = (n: number) => String(n).padStart(2, '0')
/** 2026-12-04 */
export function fmtISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
/** 2026년 12월 4일 (금) */
export function fmtKR(d: Date): string {
  const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`
}

/** 직접 입력 복무 개월 범위 */
export const CUSTOM_MONTHS = { min: 1, max: 60 } as const
/** 링크로 받는 입대 연도 범위 */
export const SHARE_YEARS = { min: 1990, max: 2100 } as const

export interface MilitaryShareInput { y: number; m: number; d: number; serviceId: string; months: number }

/** 공유 링크 ?e=2025-06-02&s=army (&c=개월, 직접 입력일 때만) — 모두 맞아야 한다 */
export function militaryShareInput(p: URLSearchParams): MilitaryShareInput | null {
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.get('e') ?? '')
  if (!e) return null
  const y = Number(e[1]), m = Number(e[2]), d = Number(e[3])
  if (y < SHARE_YEARS.min || y > SHARE_YEARS.max || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null
  const s = p.get('s')
  if (s === 'custom') {
    const c = intParam(p, 'c', CUSTOM_MONTHS.min, CUSTOM_MONTHS.max)
    return c === null ? null : { y, m, d, serviceId: 'custom', months: c }
  }
  const t = SERVICE_TYPES.find((x) => x.id === s)
  return t ? { y, m, d, serviceId: t.id, months: t.months } : null
}

/** 날짜와 무관한 공유 값(미리보기 카드 = 전역일) — 없는 복무 형태·날짜면 null */
export function militaryShare(i: MilitaryShareInput): ShareSpec | null {
  const type = SERVICE_TYPES.find((t) => t.id === i.serviceId)
  if (!type && i.serviceId !== 'custom') return null
  if (!Number.isInteger(i.months) || i.months < CUSTOM_MONTHS.min || i.months > CUSTOM_MONTHS.max) return null
  const enlist = new Date(i.y, i.m - 1, i.d)
  if (enlist.getFullYear() !== i.y || enlist.getMonth() !== i.m - 1 || enlist.getDate() !== i.d) return null
  const discharge = dischargeDate(enlist, i.months)
  const totalDays = diffDays(discharge, enlist) + 1
  const endTerm = type?.endTerm ?? '전역'
  const endDayLabel = endTerm === '전역' ? '전역일' : `${endTerm}일`
  const serviceText = `${type ? type.name : '직접 입력'} ${i.months}개월`
  return {
    card: {
      tool: '군대 전역일 계산기',
      context: `${serviceText} · ${fmtISO(enlist)} 입대`,
      label: endDayLabel,
      value: fmtKR(discharge),
      lines: [
        { label: '입대일', value: fmtKR(enlist) },
        { label: '복무 일수', value: `${totalDays.toLocaleString('ko-KR')}일` },
      ],
      basis: '입대일을 1일차로 센 복무 일수 기준 · 연장 사유는 반영하지 않음',
    },
    params: { e: fmtISO(enlist), s: i.serviceId, c: i.serviceId === 'custom' ? i.months : undefined },
    text: `${serviceText} · ${fmtISO(enlist)} 입대 → ${endDayLabel} ${fmtISO(discharge)}`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
/** today(YYYY-MM-DD, 빌드 날짜)의 해 1월 15일 입대 예시 — 연도를 밝혀 적는다 */
export function militaryQuickAnswer(today: string = todayStr()): QuickAnswerSpec {
  const t = (id: string) => {
    const x = SERVICE_TYPES.find(s => s.id === id)
    if (!x) throw new Error(`militaryQuickAnswer: ${id} 없음`)
    return x
  }
  const army = t('army'), marine = t('marine'), navy = t('navy'), air = t('airforce'), social = t('social')
  const y = Number(today.slice(0, 4))
  const dis = dischargeDate(new Date(y, 0, 15), army.months)
  const lead = army.months === marine.months ? `${army.name}·${marine.name} ${army.months}개월` : `${army.name} ${army.months}개월, ${marine.name} ${marine.months}개월`
  return {
    q: '군 복무기간과 전역일, 어떻게 셀까?',
    a: `${lead}, ${navy.name} ${navy.months}개월, ${air.name} ${air.months}개월, ${social.name} ${social.months}개월이에요. 전역일은 입대일에 복무 개월을 더한 날의 하루 전이라, ${y}년 1월 15일 ${army.name} 입대면 ${fmtKR(dis)}입니다.`,
    em: lead,
    short: `${army.name} ${army.months} · ${navy.name} ${navy.months} · ${air.name} ${air.months}개월`,
    note: '「민법」 제160조에 따른 계산 · 형 집행·군기교육·복무이탈 일수만큼 전역일이 밀려요',
  }
}
