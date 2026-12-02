/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useState } from 'react'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, numParam } from '@/components/useUrlParams'
import styles from './military.module.css'
import RollingNumber from '@/components/RollingNumber'
import AddToHomeGuide from '@/components/AddToHomeGuide'
import { pinCountdown } from '@/lib/vault'

/* ─────────────────────────────────────────────────────────
 * 복무 형태 (2026년 병무청 기준)
 * ───────────────────────────────────────────────────────── */
interface ServiceType {
  id: string
  name: string
  months: number
  group: string
  cls: string
  /** 병 계급(이병·일병·상병·병장)이 있는 복무 형태인가.
      사회복무요원·전문연구요원·산업기능요원·대체복무요원은 계급이 없어 진급 마일스톤이 무의미하다. */
  ranked: boolean
  /** 현역 신병교육(훈련소)을 거치는가 — 상근예비역까지 true.
      전문연구·산업기능요원은 '군사교육소집'(30일 이내, 편입 후 6개월 내 별도 실시)이지 신병교육이 아니라 false. */
  bootcamp: boolean
  /** 복무 종료의 법정 용어 — 현역/예비역은 '전역', 사회복무·대체복무는 '소집해제', 나머지는 '복무만료'.
      화면 전체(히어로·D-day·배너·복사 텍스트·타임라인)가 이 값 하나를 따른다. */
  endTerm: '전역' | '소집해제' | '복무만료'
}

const SERVICE_TYPES: ServiceType[] = [
  // 18개월
  { id: 'army',                  name: '육군',                     months: 18, group: '현역병',    cls: 'svc18', ranked: true,  bootcamp: true, endTerm: '전역' },
  { id: 'marine',                name: '해병대',                   months: 18, group: '현역병',    cls: 'svc18', ranked: true,  bootcamp: true, endTerm: '전역' },
  { id: 'reserve',               name: '상근예비역',               months: 18, group: '현역병',    cls: 'svc18', ranked: true,  bootcamp: true, endTerm: '전역' },
  // 20개월
  { id: 'navy',                  name: '해군',                     months: 20, group: '현역병',    cls: 'svc20', ranked: true,  bootcamp: true, endTerm: '전역' },
  // 21개월
  { id: 'airforce',              name: '공군',                     months: 21, group: '현역병',    cls: 'svc21', ranked: true,  bootcamp: true, endTerm: '전역' },
  { id: 'social',                name: '사회복무요원',             months: 21, group: '보충역',    cls: 'svc21', ranked: false, bootcamp: false, endTerm: '소집해제' },
  // 23개월
  { id: 'industrial-supplement', name: '산업기능요원 (보충역)',     months: 23, group: '보충역',    cls: 'svc23', ranked: false, bootcamp: false, endTerm: '복무만료' },
  // 34개월
  { id: 'industrial-active',     name: '산업기능요원 (현역)',       months: 34, group: '대체복무',  cls: 'svc34', ranked: false, bootcamp: false, endTerm: '복무만료' },
  // 36개월
  { id: 'research',              name: '전문연구요원',             months: 36, group: '대체복무',  cls: 'svc36', ranked: false, bootcamp: false, endTerm: '복무만료' },
  { id: 'alternative',           name: '대체복무요원',             months: 36, group: '대체복무',  cls: 'svc36', ranked: false, bootcamp: false, endTerm: '소집해제' },
]

/* 병 진급 최저복무기간 — 「군인사법 시행규칙」 제32조제2항 (국방부령 제1207호, 시행 2026-03-01).
   원문 표는 군별 구분 열 없이 3행뿐 → 육·해·공·해병대 진급 시점이 동일하다.
     병장 = 상등병으로서 6개월 / 상등병 = 일등병으로서 6개월 / 일등병 = 이등병으로서 2개월
   따라서 입대 기준 누적 2·8·14개월. 군별로 다른 것은 진급 시점이 아니라 '병장으로 복무하는 잔여 기간'뿐.
   ※ 같은 조 제3항은 근무성적 우수자(총진급인원의 1/10 이내)에게 상병 4개월·병장 5개월 단축을 허용하고,
     제2항 단서는 참모총장이 국방부장관 승인을 받아 1개월 범위에서 연장할 수 있게 한다 → 개인차 있음.
   ※ 제32조제1항은 2024-02-29 개정으로 '진급심사를 거쳐' 진급시키도록 바뀌었다(자동 진급 아님).
   ※ 병 진급은 매월 1일 자로 일괄 시행 → 최저복무기간을 채운 날 이후 첫 1일이 진급일
     (1일 입대면 그대로, 5/2 입대 → 일병 8/1). promotionDate() 참고. */
const RANK_MONTHS = [
  { rank: '일병', from: '이병', months: 2 },
  { rank: '상병', from: '일병', months: 8 },
  { rank: '병장', from: '상병', months: 14 },
] as const

const SERVICE_GROUPS = [
  { months: 18, label: '🪖 18개월',  hint: '현역병·예비역' },
  { months: 20, label: '⚓ 20개월',  hint: '현역병' },
  { months: 21, label: '✈️ 21개월',  hint: '현역병·보충역' },
  { months: 23, label: '🏭 23개월',  hint: '대체복무' },
  { months: 34, label: '🏗️ 34개월',  hint: '대체복무' },
  { months: 36, label: '🔬 36개월',  hint: '대체복무' },
]

/* ─────────────────────────────────────────────────────────
 * 유틸
 * ───────────────────────────────────────────────────────── */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}
/** 입대일 + N개월의 '복무기간 만료일'(= 전역일).
 *  「병역법 시행령」 제27조제1항이 복무기간을 입영일부터 기산(초일 산입)하도록 정할 뿐
 *  만료일 규칙은 없어, 「민법」 제155조에 따라 민법 기간 규정이 준용된다.
 *   - §160② 해당일이 있으면 → 그 전일이 만료일  (통념 공식의 '−1일'의 정체)
 *   - §160③ 해당일이 없으면 → 그 달의 말일이 만료일 (여기서 −1을 또 하면 이중 차감)
 *  ex) 1/15 +18개월 → 7/15의 전일 = 7/14 · 8/31 +18개월 → 2/31 부존재 → 2월 말일
 *  구 코드는 setMonth 오버플로로 8/31 +18을 3/02로 계산했다(만료월이 2월인 경우만 어긋남).
 *  ※ 실무(병무청) 확인은 공백 — 병무청 공식 계산기가 없다. 민법 규정에 따른 산정임을 본문에 명시할 것. */
function dischargeDate(enlist: Date, months: number): Date {
  const y = enlist.getFullYear()
  const t = enlist.getMonth() + months
  const day = enlist.getDate()
  const last = new Date(y, t + 1, 0).getDate()
  // day-1 === 0이면 Date가 전월 말일로 롤백하는데, 그것이 곧 정답이다 (1/1 +18 → 6/30)
  const d = day > last ? new Date(y, t, last) : new Date(y, t, day - 1)
  d.setHours(0, 0, 0, 0)
  return d
}
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}
function pad(n: number): string {
  return String(n).padStart(2, '0')
}
function fmtISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function fmtKR(d: Date): string {
  const wd = ['일','월','화','수','목','금','토'][d.getDay()]
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`
}
function startOfDay(d: Date): Date {
  const r = new Date(d); r.setHours(0,0,0,0); return r
}
function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r
}
function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}
/** 진급일 — 입대 후 N개월(최저복무기간)을 채운 날 이후 첫 번째 '매월 1일'.
 *  'N개월이 지난' 시점 = N개월 기간 만료일(민법 §160, 전역일과 같은 규칙)의 다음 날. 그날이 1일이면 그대로. */
function promotionDate(enlist: Date, months: number): Date {
  const eligible = addDays(dischargeDate(enlist, months), 1)
  return eligible.getDate() === 1 ? eligible : new Date(eligible.getFullYear(), eligible.getMonth() + 1, 1)
}
/* ─────────────────────────────────────────────────────────
 * 메인
 * ───────────────────────────────────────────────────────── */
export default function MilitaryClient() {
  /* 오늘 (SSR 안전) */
  const [todayState, setTodayState] = useState<Date | null>(null)
  useEffect(() => { setTodayState(startOfDay(new Date())) }, [])

  /* 입대일 — 단일 source of truth: { y, m, d } */
  const initialEnlist = useMemo(() => {
    // setMonth(-6)은 월말에서 오버플로한다(3/31 → 9/31 부존재 → 10/1). 말일로 클램프.
    const now = new Date()
    const t = now.getMonth() - 6
    const last = new Date(now.getFullYear(), t + 1, 0).getDate()
    const d = new Date(now.getFullYear(), t, Math.min(now.getDate(), last))
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }
  }, [])
  const [enlistY, setEnlistY] = useState(initialEnlist.y)
  const [enlistM, setEnlistM] = useState(initialEnlist.m)
  const [enlistD, setEnlistD] = useState(initialEnlist.d)

  /* 입대일 Date 객체 */
  const enlistDate = useMemo(() => new Date(enlistY, enlistM - 1, enlistD), [enlistY, enlistM, enlistD])

  /* 복무 형태 */
  const [serviceId, setServiceId] = useState('army')
  const [customMonths, setCustomMonths] = useState(18)
  /* 숫자칸 입력 중 상태 — 지우자마자 1로 강제되지 않도록 문자열로 두고 blur 때 클램프 */
  const [customMonthsText, setCustomMonthsText] = useState('18')

  /* 기준일 */
  const [refMode, setRefMode] = useState<'today' | 'custom'>('today')
  const [refY, setRefY] = useState(initialEnlist.y)
  const [refM, setRefM] = useState(initialEnlist.m)
  const [refD, setRefD] = useState(initialEnlist.d)

  /* 복사 피드백 */
  const [copied, setCopied] = useState(false)
  /* 홈에 고정 피드백 — 고정한 주소를 기억해, 입력이 바뀌면(주소가 달라지면) 다시 누를 수 있게 */
  const [pinnedUrl, setPinnedUrl] = useState('')

  /* 공유 링크(?e=2026-06-02&s=army)로 열면 같은 입대일·복무 형태로 — 마운트 뒤 1회, 허용 값만 */
  useUrlParams((p) => {
    const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.get('e') ?? '')
    if (e) {
      const y = Number(e[1]), mo = Number(e[2]), d = Number(e[3])
      if (y >= 1990 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo)) {
        setEnlistY(y); setEnlistM(mo); setEnlistD(d)
      }
    }
    const svc = p.get('s')
    if (svc && (svc === 'custom' || SERVICE_TYPES.some(t => t.id === svc))) setServiceId(svc)
    const c = numParam(p, 'c', 1, 60)
    if (svc === 'custom' && c !== null && Number.isInteger(c)) { setCustomMonths(c); setCustomMonthsText(String(c)) }
  })

  /* ─── 복무 개월 계산 ─── */
  const serviceMonths = serviceId === 'custom'
    ? clamp(customMonths, 1, 60)
    : (SERVICE_TYPES.find(s => s.id === serviceId)?.months ?? 18)
  const serviceLabel = serviceId === 'custom'
    ? `직접 입력 (${serviceMonths}개월)`
    : SERVICE_TYPES.find(s => s.id === serviceId)?.name ?? ''

  /* ─── 빠른 입대일 프리셋 ─── */
  const presets = useMemo(() => {
    if (!todayState) return []
    return [
      { id: 'today',  label: '오늘 입대',  date: todayState },
      { id: 'd-1',    label: '어제 입대',  date: addDays(todayState, -1) },
      { id: 'd-7',    label: '1주 전',     date: addDays(todayState, -7) },
      { id: 'd-30',   label: '1개월 전',   date: addDays(todayState, -30) },
      { id: 'd-90',   label: '3개월 전',   date: addDays(todayState, -90) },
      { id: 'd-180',  label: '6개월 전',   date: addDays(todayState, -180) },
      { id: 'd-365',  label: '1년 전',     date: addDays(todayState, -365) },
    ]
  }, [todayState])

  function applyEnlistDate(d: Date) {
    setEnlistY(d.getFullYear())
    setEnlistM(d.getMonth() + 1)
    setEnlistD(d.getDate())
  }

  /* 프리셋 7개 × 버튼 7개 = 렌더마다 49회 비교였다 → 1회로. */
  const activePreset = useMemo(() => {
    if (!todayState) return null
    const en = startOfDay(enlistDate)
    return presets.find(p => diffDays(en, p.date) === 0)?.id ?? null
  }, [todayState, enlistDate, presets])

  /* ─── 드롭다운 변경 핸들러 (월·년 변경 시 일 보정) ─── */
  const dimOf = daysInMonth(enlistY, enlistM)
  function setMonth(m: number) {
    setEnlistM(m)
    const dim = daysInMonth(enlistY, m)
    if (enlistD > dim) setEnlistD(dim)
  }
  function setYear(y: number) {
    setEnlistY(y)
    const dim = daysInMonth(y, enlistM)
    if (enlistD > dim) setEnlistD(dim)
  }

  /* ─── 기준일 ─── */
  const referenceDate = useMemo(() => {
    if (!todayState) return null
    if (refMode === 'today') return todayState
    return startOfDay(new Date(refY, refM - 1, refD))
  }, [refMode, refY, refM, refD, todayState])

  /* ─── 핵심 계산 ─── */
  const result = useMemo(() => {
    if (!referenceDate) return null
    const enlist = startOfDay(enlistDate)
    const dischargeStart = dischargeDate(enlist, serviceMonths)

    /* 기준 통일: 입대일·전역일을 모두 포함하는 '복무 일수'로 센다.
       구 코드는 분모만 포함(+1)이고 분자는 미포함이라 전역 당일이 545/546일(99.8%)이었다. */
    const totalDays = diffDays(dischargeStart, enlist) + 1
    const rawPassed = diffDays(referenceDate, enlist) + 1   // 입대 당일 = 1일차
    const passedDays = clamp(rawPassed, 0, totalDays)
    const beforeEnlist = rawPassed <= 0
    const remainingDays = clamp(diffDays(dischargeStart, referenceDate), 0, totalDays)
    const progress = totalDays > 0 ? (passedDays / totalDays) * 100 : 0

    const dayN = (n: number) => addDays(enlist, n)
    /* D-N = 전역까지 N일 남은 날 = 전역일 − N. 카드 라벨(D-100/D-30)과 히어로의
       '전역까지 D-x'(= diffDays(discharge, ref))가 같은 값이 되도록 맞춘다.
       구 코드는 -99/-29라 D-100 마일스톤 당일에 히어로가 D-99를 표시했다. */
    const ms = {
      enlist:       enlist,
      day100:       dayN(99),                              // 입대 100일차 (입대일=1일차)
      halfway:      dayN(Math.ceil(totalDays / 2) - 1),
      threeQuarter: dayN(Math.ceil(totalDays * 0.75) - 1),
      last100:      addDays(dischargeStart, -100),
      last30:       addDays(dischargeStart, -30),
      discharge:    dischargeStart,
    }
    const svc = SERVICE_TYPES.find(s => s.id === serviceId)
    /* '직접 입력'은 현역병으로 가정한다 — ranked·bootcamp·endTerm 셋을 같은 가정으로 맞춰야
       '복무 시작일'인데 '일병 진급 가능'이 뜨는 식의 불일치가 안 생긴다. */
    const ranked   = svc?.ranked   ?? serviceId === 'custom'
    const bootcamp = svc?.bootcamp ?? serviceId === 'custom'
    const endTerm  = svc?.endTerm  ?? '전역'

    /* 짧은 복무(직접 입력 1~3개월)에선 D-100·입대100일이 복무 구간 밖으로 나간다.
       → 입대 첫날부터 '🔥 말년', 전역 뒤에 '입대 100일 D-8' 같은 표시를 막는다. */
    const showLast100 = diffDays(ms.last100, enlist) >= 0
    const showLast30  = diffDays(ms.last30, enlist) >= 0
    /* 100일 면회·휴가는 신병교육을 거치는 현역병 문화다 —
       출퇴근하는 사회복무요원·합숙하는 대체복무요원에겐 해당 없음. */
    const showDay100  = diffDays(dischargeStart, ms.day100) >= 0 && ranked

    /* 진급 마일스톤 — 계급이 있는 복무 형태에서만. 복무율에 억지로 끼우지 않고
       입대 기준 절대 시점(2·8·14개월)으로 계산한다. 전역일을 넘는 진급은 제외
       (예: 직접 입력 6개월이면 상병·병장 진급은 도달하지 않는다). */
    const promotions = ranked
      ? RANK_MONTHS
          // 최저복무기간을 채운 뒤 첫 '매월 1일' (병 진급은 매월 1일 자로 시행)
          .map(r => ({ ...r, date: promotionDate(enlist, r.months) }))
          .filter(r => diffDays(dischargeStart, r.date) >= 0)   // 전역 후 진급은 표시하지 않음
      : []

    const reached = (d: Date) => diffDays(referenceDate, d) >= 0
    const daysUntil = (d: Date) => diffDays(d, referenceDate)

    /* 오늘 마일스톤 알림 (today === referenceDate일 때만).
       100일은 '진급일'이 아니다 — 일병 진급 최저복무기간은 이병 2개월이고 매월 1일 진급이라
       일병 진급은 입대 약 60~92일차, 100일차엔 이미 일병이다(「군인사법 시행규칙」 제32조제2항). 문화적 기념일로만 표기. */
    let todayMilestone: { icon: string; text: string } | null = null
    if (todayState && diffDays(todayState, referenceDate) === 0) {
      if (diffDays(referenceDate, ms.discharge) === 0)          todayMilestone = { icon: '🎖️', text: `${endTerm} 축하합니다!` }
      else if (diffDays(referenceDate, ms.discharge) > 0)       todayMilestone = { icon: '🎖️', text: `이미 ${endTerm}하셨네요. 수고하셨습니다` }
      else if (showDay100 && diffDays(referenceDate, ms.day100) === 0) todayMilestone = { icon: '🎉', text: '오늘은 입대 100일! 면회·100일 휴가로 챙기는 첫 분기점이에요' }
      else if (diffDays(referenceDate, ms.halfway) === 0)       todayMilestone = { icon: '🎉', text: '오늘은 복무 절반 지점! 반환점 통과' }
      else if (showLast100 && diffDays(referenceDate, ms.last100) === 0) todayMilestone = { icon: '🎉', text: '오늘부터 말년 (D-100)' }
      else if (showLast30 && diffDays(referenceDate, ms.last30) === 0)   todayMilestone = { icon: '🎉', text: '오늘부터 왕고 (D-30)' }
    }

    return {
      enlist, discharge: dischargeStart,
      totalDays, passedDays, remainingDays,
      progress, beforeEnlist,
      milestones: ms,
      promotions: promotions.map(p => ({ ...p, reached: reached(p.date) })),
      bootcamp, endTerm,
      show: { day100: showDay100, last100: showLast100, last30: showLast30 },
      reached: {
        enlist:       reached(ms.enlist),
        day100:       reached(ms.day100),
        halfway:      reached(ms.halfway),
        threeQuarter: reached(ms.threeQuarter),
        last100:      reached(ms.last100),
        last30:       reached(ms.last30),
        discharge:    reached(ms.discharge),
      },
      countdown: {
        toDischarge: daysUntil(ms.discharge),
        toHalfway:   daysUntil(ms.halfway),
        toLast100:   daysUntil(ms.last100),
        toDay100:    daysUntil(ms.day100),
      },
      todayMilestone,
    }
    // serviceId 필수 — 공군(21)↔사회복무요원(21)처럼 개월수가 같아도 ranked/bootcamp가 달라진다.
  }, [enlistDate, serviceMonths, serviceId, referenceDate, todayState])

  /* ─── 복사 ─── */
  function handleCopy() {
    if (!result) return
    const txt = [
      '🎖️ 병역 복무 현황',
      `입대: ${fmtISO(result.enlist)} (${serviceLabel})`,
      `${result.endTerm}: ${fmtISO(result.discharge)} (D${result.countdown.toDischarge >= 0 ? '-' + result.countdown.toDischarge : '+' + Math.abs(result.countdown.toDischarge)})`,
      `복무율: ${result.progress.toFixed(1)}% · ${result.passedDays}/${result.totalDays}일`,
      'youtil.kr/tools/date/military',
    ].join('\n')
    // 비보안 컨텍스트(사내망 http://192.168.x.x 등)에선 navigator.clipboard가 undefined —
    // 구 코드는 `?.writeText(txt).then(...)`이라 .then에서 TypeError로 죽었다.
    navigator.clipboard?.writeText(txt).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 1500) },
      () => {},
    )
  }

  /* 입대일 연도 — 내년(입영 예정)부터 10년 전까지.
     직접 입력이 최대 60개월(5년)이고, 폐지 제도(의무경찰 등) 복무자도 "직접 입력"으로 초대하므로
     -4년으로는 그 시나리오를 커버 못 한다. 현재 enlistY가 범위 밖이면 항상 포함시켜 빈칸 렌더를 막는다. */
  const currentYear = todayState?.getFullYear() ?? new Date().getFullYear()
  const yearOptions = useMemo(() => {
    const from = Math.min(currentYear - 10, enlistY)
    const to = Math.max(currentYear + 1, enlistY)
    const arr: number[] = []
    for (let y = to; y >= from; y--) arr.push(y)
    return arr
  }, [currentYear, enlistY])

  /* 기준일 연도 — 입대 연도부터 전역 연도까지 전부 포함해야 한다.
     구 코드는 currentYear+1 고정이라 36개월 복무자가 자기 전역일을 기준일로 고를 수 없었다.
     ⚠️ 목록이 복무 형태에 따라 동적으로 줄어든다(36개월 → 18개월로 바꾸면 상한이 2년 당겨짐).
        그때 refY를 클램프하지 않으면 <select value={범위밖}>가 되어 셀렉트가 빈칸으로 렌더되고
        계산은 범위 밖 연도로 계속 돈다 → 현재 refY를 항상 목록에 포함시켜 그 상태 자체를 없앤다. */
  const refYearOptions = useMemo(() => {
    const dischargeY = result?.discharge.getFullYear() ?? currentYear + 1
    const from = Math.min(enlistY, currentYear - 4, refY)
    const to = Math.max(currentYear + 1, dischargeY, refY)
    const arr: number[] = []
    for (let y = to; y >= from; y--) arr.push(y)
    return arr
  }, [enlistY, currentYear, result, refY])

  /* 첫 마운트 전(SSR) — 스켈레톤 */
  if (!todayState) {
    return <div className={styles.empty}>로딩 중…</div>
  }

  /* 내 입대일·복무 형태가 담긴 주소 — 홈에 고정·홈 화면에 추가가 같이 쓴다(공유 링크와 같은 쿼리) */
  const myUrl = result
    ? `/tools/date/military?e=${fmtISO(result.enlist)}&s=${serviceId}${serviceId === 'custom' ? `&c=${serviceMonths}` : ''}`
    : '/tools/date/military'
  const pinned = pinnedUrl !== '' && pinnedUrl === myUrl

  return (
    <div className={styles.wrap}>

      {/* ─── 빠른 프리셋 ─── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>빠른 입대일 선택</span>
          <span className={styles.cardLabelHint}>좌우로 스크롤</span>
        </div>
        <div className={styles.presetScroll}>
          {presets.map(p => (
            <button
              key={p.id}
              type="button"
              aria-pressed={activePreset === p.id}
              className={`${styles.presetBtn} ${activePreset === p.id ? styles.presetActive : ''}`}
              onClick={() => applyEnlistDate(p.date)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 입대일 입력 (드롭다운만) ─── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>입대일</span>
          <span className={styles.cardLabelHint}>{fmtKR(enlistDate)}</span>
        </div>

        <div className={styles.dobRow}>
          <select aria-label="입대 연도" className={styles.dobSelect} value={enlistY} onChange={e => setYear(Number(e.target.value))}>
            {yearOptions.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          <select aria-label="입대 월" className={styles.dobSelect} value={enlistM} onChange={e => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
          </select>
          <select aria-label="입대 일" className={styles.dobSelect} value={enlistD} onChange={e => setEnlistD(Number(e.target.value))}>
            {Array.from({ length: dimOf }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}일</option>)}
          </select>
        </div>
      </div>

      {/* ─── 복무 형태 ─── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>복무 형태</span>
          <span className={styles.cardLabelHint}>2026년 병무청 기준</span>
        </div>

        {SERVICE_GROUPS.map(g => {
          const types = SERVICE_TYPES.filter(t => t.months === g.months)
          return (
            <div key={g.months} className={styles.serviceGroup}>
              <div className={styles.serviceGroupLabel}>
                <span>{g.label}</span>
                <small>{g.hint}</small>
              </div>
              <div className={styles.serviceRow}>
                {types.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={serviceId === t.id}
                    className={`${styles.serviceBtn} ${styles[t.cls]} ${serviceId === t.id ? styles.serviceActive : ''}`}
                    onClick={() => setServiceId(t.id)}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          )
        })}

        <div className={styles.serviceGroup}>
          <div className={styles.serviceGroupLabel}>
            <span>⚙️ 직접 입력</span>
            <small>예외 사항·연장복무</small>
          </div>
          <div className={styles.serviceRow}>
            <button
              type="button"
              aria-pressed={serviceId === 'custom'}
              className={`${styles.serviceBtn} ${styles.svcCustom} ${serviceId === 'custom' ? styles.serviceActive : ''}`}
              onClick={() => setServiceId('custom')}
            >
              직접 입력 ({customMonths}개월)
            </button>
          </div>
          {serviceId === 'custom' && (
            <div className={styles.sliderRow}>
              <input
                className={styles.slider}
                type="range"
                aria-label="복무 개월 수"
                aria-valuetext={`${customMonths}개월`}
                min={1}
                max={60}
                step={1}
                value={customMonths}
                onChange={e => { const v = Number(e.target.value); setCustomMonths(v); setCustomMonthsText(String(v)) }}
              />
              <input
                className={styles.smallNum}
                type="number" inputMode="numeric"
                aria-label="복무 개월 수 직접 입력"
                min={1}
                max={60}
                value={customMonthsText}
                onChange={e => {
                  const t = e.target.value
                  setCustomMonthsText(t)
                  const v = Math.trunc(Number(t))
                  if (t !== '' && Number.isFinite(v) && v >= 1) setCustomMonths(clamp(v, 1, 60))
                }}
                onBlur={() => setCustomMonthsText(String(customMonths))}
              />
            </div>
          )}
        </div>

        <div className={styles.deprecatedNote}>
          ⓘ 의무경찰·의무소방·해양경찰은 신규 선발이 종료됐습니다. 예술체육요원·승선근무예비역·공중보건의사 등
          병무청 분류의 나머지 복무 형태도 위 목록에 없으니, 해당하면
          <strong style={{ color: 'var(--text)' }}> 직접 입력</strong>으로 개월 수를 지정하세요.
        </div>
      </div>

      {/* ─── 기준일 ─── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>기준일</span>
          <span className={styles.cardLabelHint}>휴가 복귀일·생일 기준 미리보기</span>
        </div>
        <div className={styles.refToggle}>
          <button type="button" aria-pressed={refMode === 'today'} className={`${styles.refBtn} ${refMode === 'today' ? styles.refActive : ''}`}  onClick={() => setRefMode('today')}>오늘 기준</button>
          <button type="button" aria-pressed={refMode === 'custom'} className={`${styles.refBtn} ${refMode === 'custom' ? styles.refActive : ''}`} onClick={() => { setRefMode('custom'); setRefY(currentYear); setRefM(todayState.getMonth() + 1); setRefD(todayState.getDate()) }}>특정 날짜</button>
        </div>
        {refMode === 'custom' && (
          <>
            <p className={styles.subLabel} id="refDateLabel">특정 기준일</p>
            <div className={styles.dobRow}>
              <select aria-label="기준 연도" className={styles.dobSelect} value={refY} onChange={e => { const y = Number(e.target.value); setRefY(y); const dim = daysInMonth(y, refM); if (refD > dim) setRefD(dim) }}>
                {refYearOptions.map(y => <option key={y} value={y}>{y}년</option>)}
              </select>
              <select aria-label="기준 월" className={styles.dobSelect} value={refM} onChange={e => { const m = Number(e.target.value); setRefM(m); const dim = daysInMonth(refY, m); if (refD > dim) setRefD(dim) }}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
              </select>
              <select aria-label="기준 일" className={styles.dobSelect} value={refD} onChange={e => setRefD(Number(e.target.value))}>
                {Array.from({ length: daysInMonth(refY, refM) }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}일</option>)}
              </select>
            </div>
          </>
        )}
      </div>

      {/* ─── 결과 ─── */}
      {result && (
        <>
          {result.todayMilestone && (
            <div className={styles.todayBanner} role="status">
              <span style={{ fontSize: 22 }} aria-hidden>{result.todayMilestone.icon}</span>
              <strong>{result.todayMilestone.text}</strong>
            </div>
          )}

          {/* 히어로 — 진행바 + 핵심 정보 */}
          <div className={`${styles.heroWrap} ui-receipt`}>
            <div className={styles.heroProgressBlock}>
              <div
                className={styles.heroProgressBarWrap}
                role="progressbar"
                aria-label="복무 진행률"
                aria-valuenow={Math.round(result.progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuetext={`${result.progress.toFixed(1)}% · ${result.passedDays}/${result.totalDays}일`}
              >
                <div className={styles.heroProgressBarFill} style={{ width: `${result.progress}%` }} />
                {(() => {
                  const last100Pct = ((result.totalDays - 100) / result.totalDays) * 100
                  if (result.show.last100 && last100Pct > 0 && last100Pct < 100) {
                    return (
                      <div className={`${styles.progressBarMarker} ${styles.markerLast100}`} style={{ left: `${last100Pct}%` }}>
                        <span className={`${styles.progressBarMarkerLabel} ${styles.last100}`}>D-100</span>
                      </div>
                    )
                  }
                  return null
                })()}
                <div className={styles.progressBarCurrent} style={{ left: `${result.progress}%` }} title={`${result.progress.toFixed(1)}%`} />
              </div>
              <p className={styles.heroProgressStatus} role="status">
                {result.countdown.toDischarge < 0
                  ? `${result.endTerm} 완료 · ${result.endTerm} 후 ${Math.abs(result.countdown.toDischarge)}일`
                  : result.beforeEnlist
                    ? '입대 전'
                    : <><strong><RollingNumber value={result.progress.toFixed(1)} />%</strong> · {result.passedDays}/{result.totalDays}일</>
                }
              </p>
            </div>

            <div className={styles.heroInfo}>
              <div className={styles.heroInfoRow}>
                <span>입대일</span>
                <strong>{fmtKR(result.enlist)}</strong>
              </div>
              <div className={styles.heroInfoRow}>
                <span>{result.endTerm === '전역' ? '전역일' : `${result.endTerm}일`}</span>
                <strong className={styles.dischargeAccent}>{fmtKR(result.discharge)}</strong>
              </div>
              <div className={styles.heroInfoRow}>
                <span>복무 형태</span>
                <strong>{serviceLabel} ({serviceMonths}개월)</strong>
              </div>
              <div className={styles.heroInfoRow}>
                <span>총 복무 일수</span>
                <strong>{result.totalDays.toLocaleString()}일</strong>
              </div>
              {refMode === 'custom' && referenceDate && (
                <div className={styles.heroInfoRow}>
                  <span>기준일</span>
                  <strong>{fmtKR(referenceDate)}</strong>
                </div>
              )}
            </div>
          </div>

          {/* D-day 카드 4개 */}
          <div className={styles.dDayGrid}>
            <div className={styles.dDayCard}>
              <p className={styles.dDayLabel}>{result.endTerm}까지</p>
              <p className={`${styles.dDayValue} ${result.countdown.toDischarge < 0 ? styles.passed : result.countdown.toDischarge <= 100 ? styles.warn : ''}`}>
                {result.countdown.toDischarge < 0 ? `${result.endTerm} 완료` : <RollingNumber value={`D-${result.countdown.toDischarge}`} />}
              </p>
              <p className={styles.dDaySub}>{fmtKR(result.discharge)}</p>
            </div>

            <div className={styles.dDayCard}>
              <p className={styles.dDayLabel}>절반까지</p>
              <p className={`${styles.dDayValue} ${result.reached.halfway ? styles.passed : ''}`}>
                {result.reached.halfway
                  ? '✅ 통과'
                  : <RollingNumber value={`D-${result.countdown.toHalfway}`} />}
              </p>
              <p className={styles.dDaySub}>{fmtKR(result.milestones.halfway)}</p>
            </div>

            {/* 복무가 100일보다 짧으면(직접 입력 1~3개월) 말년·100일은 복무 구간 밖이라 숨긴다 */}
            {result.show.last100 && (
              <div className={styles.dDayCard}>
                <p className={styles.dDayLabel}>말년 시작 (D-100)</p>
                <p className={`${styles.dDayValue} ${result.reached.last100 ? styles.danger : ''}`}>
                  {result.reached.last100
                    ? '🔥 말년'
                    : <RollingNumber value={`D-${result.countdown.toLast100}`} />}
                </p>
                <p className={styles.dDaySub}>{fmtKR(result.milestones.last100)}</p>
              </div>
            )}

            {result.show.day100 && (
              <div className={styles.dDayCard}>
                <p className={styles.dDayLabel}>입대 100일</p>
                <p className={`${styles.dDayValue} ${result.reached.day100 ? styles.passed : ''}`}>
                  {result.countdown.toDay100 === 0
                    ? '🎉 오늘'
                    : result.reached.day100
                      ? `+${Math.abs(result.countdown.toDay100)}일`
                      : <RollingNumber value={`D-${result.countdown.toDay100}`} />}
                </p>
                <p className={styles.dDaySub}>{fmtKR(result.milestones.day100)}</p>
              </div>
            )}
          </div>

          {/* 마일스톤 타임라인 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>복무 마일스톤</span>
              <span className={styles.cardLabelHint}>도달 시점 자동 표시</span>
            </div>
            <div className={styles.milestoneTimeline}>
              {[
                { key: 'enlist', icon: '🎒', label: result.bootcamp ? '입대일' : '복무 시작일',
                  sub: result.bootcamp ? '신병교육 시작' : '복무 개시', date: result.milestones.enlist, reached: result.reached.enlist },
                ...(result.show.day100 ? [{ key: 'day100', icon: '🥇', label: '입대 100일',
                  sub: '면회·100일 휴가 (진급일 아님)', date: result.milestones.day100, reached: result.reached.day100 }] : []),
                /* 진급은 복무율이 아니라 입대 기준 절대 시점 — 계급이 있는 복무 형태에서만 */
                ...result.promotions.map(p => ({ key: `rank-${p.rank}`, icon: '🎖️', label: `${p.rank} 진급 가능`,
                  sub: `${p.from}으로서 ${p.rank === '일병' ? 2 : 6}개월 채운 뒤 첫 1일 (매월 1일 진급 기준)`, date: p.date, reached: p.reached })),
                { key: 'halfway', icon: '⏱️', label: '복무 50% (반환점)', sub: '절반 통과', date: result.milestones.halfway, reached: result.reached.halfway },
                { key: 'threeQuarter', icon: '🎯', label: '복무 75%', sub: '4분의 3 통과', date: result.milestones.threeQuarter, reached: result.reached.threeQuarter },
                ...(result.show.last100 ? [{ key: 'last100', icon: '🔥', label: `${result.endTerm} D-100 (말년 시작)`,
                  sub: `복무 ${(((result.totalDays - 100) / result.totalDays) * 100).toFixed(0)}% 통과`, date: result.milestones.last100, reached: result.reached.last100 }] : []),
                ...(result.show.last30 ? [{ key: 'last30', icon: '👑', label: `${result.endTerm} D-30 (왕고)`,
                  sub: '말년 후반', date: result.milestones.last30, reached: result.reached.last30 }] : []),
                { key: 'discharge', icon: '🎖️', label: result.endTerm === '전역' ? '전역일' : `${result.endTerm}일`,
                  sub: '수고하셨습니다', date: result.milestones.discharge, reached: result.reached.discharge },
              ].sort((a, b) => a.date.getTime() - b.date.getTime()).map(m => {
                const isToday = todayState && diffDays(todayState, m.date) === 0
                return (
                  <div key={m.key} className={`${styles.milestoneItem} ${m.reached ? styles.milestoneReached : ''} ${isToday ? styles.milestoneToday : ''}`}>
                    <span className={`${styles.milestoneIcon} ${m.reached ? styles.reached : styles.muted}`} aria-hidden>{isToday ? '🎉' : m.icon}</span>
                    <span className={styles.milestoneTitle}>
                      {m.label}
                      <small>{m.sub}</small>
                    </span>
                    <span className={styles.milestoneDate}>{fmtISO(m.date)}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 복무 형태 정보 */}
          {/* 연장 사유는 신분별로 다르다 — 「병역법」 제18조제3항은 현역병 조항이라
              사회복무요원(공무 외 병가 30일 초과분 연장)에 그대로 쓰면 본문 FAQ와 모순된다. */}
          <div className={styles.serviceInfoCard}>
            ⓘ 선택한 복무 형태 — <strong>{serviceLabel}</strong> ({serviceMonths}개월 / {result.totalDays}일).
            {result.endTerm === '전역' ? (
              <> 휴가는 전역일을 바꾸지 않습니다. 전역이 밀리는 건 「병역법」 제18조제3항의
                <strong> 형 집행일수·군기교육처분일수·복무이탈일수</strong>뿐이며, 해당 일수만큼 그대로 연기됩니다.</>
            ) : serviceId === 'social' ? (
              <> 복무 연장 사유는 현역병과 다릅니다 — 사회복무요원은 공무 외 질병·부상 병가가
                <strong> 통산 30일까지만 산입</strong>되고 초과분만큼 연장복무합니다.</>
            ) : (
              <> 복무 연장·단축 사유는 복무 형태별 규정을 따르므로 본 계산은 기본 복무기간만 반영합니다.</>
            )}{' '}
            정확한 {result.endTerm === '전역' ? '전역일' : `${result.endTerm}일`}은 복무기관·소속 부대 또는 병무청에 확인하세요.
          </div>

          {/* 결과 공유 — 입대일·복무 형태를 링크에 담는다(기준일은 받은 사람의 오늘) */}
          <ShareResult
            card={{
              tool: '군대 전역일 계산기',
              context: `${serviceLabel} · ${fmtISO(result.enlist)} 입대`,
              label: result.countdown.toDischarge > 0 ? `${result.endTerm}까지` : result.countdown.toDischarge === 0 ? `오늘 ${result.endTerm}` : `${result.endTerm}하고`,
              value: result.countdown.toDischarge > 0 ? `D-${result.countdown.toDischarge}` : result.countdown.toDischarge === 0 ? 'D-DAY' : `D+${-result.countdown.toDischarge}`,
              lines: [
                { label: `${result.endTerm}일`, value: fmtKR(result.discharge) },
                { label: '복무율', value: `${result.progress.toFixed(1)}% · ${result.passedDays}/${result.totalDays}일` },
              ],
              basis: '입대일을 1일차로 센 복무 일수 기준 · 연장 사유는 반영하지 않음',
            }}
            path="/tools/date/military"
            params={{ e: fmtISO(result.enlist), s: serviceId, c: serviceId === 'custom' ? serviceMonths : undefined }}
            text={result.countdown.toDischarge > 0
              ? `${result.endTerm}까지 D-${result.countdown.toDischarge} · 복무율 ${result.progress.toFixed(1)}%`
              : `${result.endTerm}일 ${fmtISO(result.discharge)}`}
            fileName="youtil-military"
          />

          <button type="button" className={`${styles.copyBtn} ${copied ? styles.copied : ''}`} onClick={handleCopy}>
            {copied ? '✓ 복사 완료' : '결과 텍스트 복사'}
          </button>

          {/* 홈에 고정(2026-12) — 남은 날은 값이 아니라 날짜로 저장해 홈·보관함에서 볼 때마다 다시 센다 */}
          <button type="button" className={`${styles.copyBtn} ${pinned ? styles.copied : ''}`} onClick={() => {
            const ok = pinCountdown({ href: '/tools/date/military', url: myUrl, title: result.endTerm, target: fmtISO(result.discharge) })
            setPinnedUrl(ok ? myUrl : '')
          }}>
            {pinned ? `✓ 홈 맨 위와 보관함에 고정했어요` : `${result.endTerm}일을 youtil 홈에 고정`}
          </button>

          <AddToHomeGuide
            title={`내 ${result.endTerm}일을 홈 화면에 추가하기`}
            lead={`휴대폰 홈 화면에 아이콘을 두면 매일 ${result.endTerm}까지 남은 날을 바로 열어 볼 수 있어요. 먼저 아래 버튼으로 지금 입대일·복무 형태를 주소에 담아 두세요.`}
            prepare={() => {
              try { window.history.replaceState(window.history.state, '', myUrl); return true } catch { return false }
            }}
            prepareLabel={`내 ${result.endTerm}일을 주소에 담기`}
          />
        </>
      )}
    </div>
  )
}
