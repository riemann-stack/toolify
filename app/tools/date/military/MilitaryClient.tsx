/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useState } from 'react'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, numParam } from '@/components/useUrlParams'
import { useToday } from '@/components/useToday'
import styles from './military.module.css'
import RollingNumber from '@/components/RollingNumber'
import AddToHomeGuide from '@/components/AddToHomeGuide'
import { pinCountdown } from '@/lib/vault'
import { todayStr } from '@/lib/date'
import {
  SERVICE_TYPES, RANK_MONTHS,
  daysInMonth, startOfDay, addDays, diffDays, parseYmd, monthsBefore,
  dischargeDate, promotionDate, ddayLabel, servedLongerThanNow,
} from './militaryUtils'
import ResultBand from '@/components/ResultBand'

/* 칩으로 바로 고르는 복무 형태 — 현역 4군 + 사회복무요원. 나머지(상근예비역·산업기능·전문연구·대체복무)와 직접 입력은 아래 목록 */
const QUICK_IDS: readonly string[] = ['army', 'marine', 'navy', 'airforce', 'social']
const MORE_TYPES = SERVICE_TYPES.filter(t => !QUICK_IDS.includes(t.id))

/* ─────────────────────────────────────────────────────────
 * 표시 유틸 (계산은 ./militaryUtils)
 * ───────────────────────────────────────────────────────── */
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

/* ─────────────────────────────────────────────────────────
 * 메인 — buildDate: page.tsx가 빌드 때 넘긴 todayStr(). 서버 HTML·하이드레이션 첫 렌더가 이 날짜로 같은 결과를 그리고,
 * 그 뒤 기기 날짜로 다시 그린다(components/useToday — 자정·앱 복귀 때도 다시 읽음).
 * ───────────────────────────────────────────────────────── */
export default function MilitaryClient({ buildDate }: { buildDate: string }) {
  const todayISO = useToday(buildDate)
  const todayState = useMemo(() => parseYmd(todayISO), [todayISO])

  /* 입대일 — 단일 source of truth: { y, m, d }. 기본값 = 오늘의 6개월 전(달력 기준).
     첫 렌더는 buildDate 기준이라 서버 HTML과 같고, 마운트 뒤 아래 effect가 기기 날짜 기준으로 한 번 맞춘다. */
  const [initial] = useState(() => {
    const d = monthsBefore(parseYmd(buildDate), 6)
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }
  })
  const [enlistY, setEnlistY] = useState(initial.y)
  const [enlistM, setEnlistM] = useState(initial.m)
  const [enlistD, setEnlistD] = useState(initial.d)

  /* 입대일 Date 객체 */
  const enlistDate = useMemo(() => new Date(enlistY, enlistM - 1, enlistD), [enlistY, enlistM, enlistD])

  /* 복무 형태 */
  const [serviceId, setServiceId] = useState('army')
  const [customMonths, setCustomMonths] = useState(18)
  /* 숫자칸 입력 중 상태 — 지우자마자 1로 강제되지 않도록 문자열로 두고 blur 때 클램프 */
  const [customMonthsText, setCustomMonthsText] = useState('18')

  /* 기준일 */
  const [refMode, setRefMode] = useState<'today' | 'custom'>('today')
  const [refY, setRefY] = useState(initial.y)
  const [refM, setRefM] = useState(initial.m)
  const [refD, setRefD] = useState(initial.d)

  /* 복사 피드백 */
  const [copied, setCopied] = useState(false)
  /* 홈에 고정 피드백 — 고정한 주소를 기억해, 입력이 바뀌면(주소가 달라지면) 다시 누를 수 있게 */
  const [pinnedUrl, setPinnedUrl] = useState('')

  /* 기본 입대일을 기기 날짜 기준으로 — 빌드한 날과 여는 날이 다르면 여기서 바뀐다.
     useUrlParams보다 먼저 선언한다(effect는 선언 순서대로 실행 → 공유 링크 값이 이긴다). */
  useEffect(() => {
    const d = monthsBefore(parseYmd(todayStr()), 6)
    setEnlistY(d.getFullYear()); setEnlistM(d.getMonth() + 1); setEnlistD(d.getDate())
  }, [])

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

  /* ─── 복무 개월 ─── */
  const serviceType = SERVICE_TYPES.find(s => s.id === serviceId)
  const serviceMonths = serviceId === 'custom' ? clamp(customMonths, 1, 60) : (serviceType?.months ?? 18)
  /* 이름에는 개월 수를 넣지 않는다 — 화면·복사 문구가 개월 수를 따로 붙인다('직접 입력 (2개월) (2개월)' 중복 방지) */
  const serviceName = serviceId === 'custom' ? '직접 입력' : serviceType?.name ?? ''
  const serviceText = `${serviceName} ${serviceMonths}개월`

  /* ─── 빠른 입대일 — 'n개월 전'은 달력 기준(monthsBefore). 일수(30·90·180·365일)로 빼면 기본 입대일과 어긋난다 ─── */
  const presets = useMemo(() => [
    { id: 'today', label: '오늘 입대', date: todayState },
    { id: 'd-1',   label: '어제 입대', date: addDays(todayState, -1) },
    { id: 'd-7',   label: '1주 전',    date: addDays(todayState, -7) },
    { id: 'm-1',   label: '1개월 전',  date: monthsBefore(todayState, 1) },
    { id: 'm-3',   label: '3개월 전',  date: monthsBefore(todayState, 3) },
    { id: 'm-6',   label: '6개월 전',  date: monthsBefore(todayState, 6) },
    { id: 'm-12',  label: '1년 전',    date: monthsBefore(todayState, 12) },
  ], [todayState])

  function applyEnlistDate(d: Date) {
    setEnlistY(d.getFullYear())
    setEnlistM(d.getMonth() + 1)
    setEnlistD(d.getDate())
  }

  const activePreset = useMemo(() => {
    const en = startOfDay(enlistDate)
    return presets.find(p => diffDays(en, p.date) === 0)?.id ?? null
  }, [enlistDate, presets])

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
    if (refMode === 'today') return todayState
    return startOfDay(new Date(refY, refM - 1, refD))
  }, [refMode, refY, refM, refD, todayState])

  /* ─── 핵심 계산 ─── */
  const result = useMemo(() => {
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
       '전역까지 D-x'(= diffDays(discharge, ref))가 같은 값이 되도록 맞춘다. */
    const ms = {
      enlist:       enlist,
      day100:       dayN(99),                              // 입대 100일차 (입대일=1일차)
      halfway:      dayN(Math.ceil(totalDays / 2) - 1),
      threeQuarter: dayN(Math.ceil(totalDays * 0.75) - 1),
      last100:      addDays(dischargeStart, -100),
      last30:       addDays(dischargeStart, -30),
      discharge:    dischargeStart,
    }
    /* '직접 입력'은 현역병으로 가정한다 — ranked·bootcamp·endTerm 셋을 같은 가정으로 맞춰야
       '복무 시작일'인데 '일병 진급 가능'이 뜨는 식의 불일치가 안 생긴다. */
    const ranked   = serviceType?.ranked   ?? serviceId === 'custom'
    const bootcamp = serviceType?.bootcamp ?? serviceId === 'custom'
    const endTerm  = serviceType?.endTerm  ?? '전역'

    /* 짧은 복무(직접 입력 1~3개월)에선 D-100·입대100일이 복무 구간 밖으로 나간다.
       → 입대 첫날부터 '말년', 전역 뒤에 '입대 100일 D-8' 같은 표시를 막는다. */
    const showLast100 = diffDays(ms.last100, enlist) >= 0
    const showLast30  = diffDays(ms.last30, enlist) >= 0
    /* 100일 면회·휴가는 신병교육을 거치는 현역병 문화다 —
       출퇴근하는 사회복무요원·합숙하는 대체복무요원에겐 해당 없음. */
    const showDay100  = diffDays(dischargeStart, ms.day100) >= 0 && ranked

    /* 진급 마일스톤 — 계급이 있는 복무 형태에서만. 입대 기준 절대 시점(2·8·14개월)으로 계산하고
       전역일을 넘는 진급은 제외(예: 직접 입력 6개월이면 상병·병장 진급은 도달하지 않는다). */
    const promotions = ranked
      ? RANK_MONTHS
          // 최저복무기간을 채운 뒤 첫 '매월 1일' (병 진급은 매월 1일 자로 시행)
          .map(r => ({ ...r, date: promotionDate(enlist, r.months) }))
          .filter(r => diffDays(dischargeStart, r.date) >= 0)
      : []

    const reached = (d: Date) => diffDays(referenceDate, d) >= 0
    const daysUntil = (d: Date) => diffDays(d, referenceDate)

    /* 오늘 마일스톤 알림 (기준일이 오늘일 때만).
       100일은 '진급일'이 아니다 — 일병 진급 최저복무기간은 이병 2개월이고 매월 1일 진급이라
       일병 진급은 입대 약 60~92일차, 100일차엔 이미 일병이다(「군인사법 시행규칙」 제32조제2항). 문화적 기념일로만 표기. */
    let todayMilestone: string | null = null
    if (diffDays(todayState, referenceDate) === 0) {
      if (diffDays(referenceDate, ms.discharge) === 0)          todayMilestone = `${endTerm} 축하합니다! 수고하셨습니다`
      else if (diffDays(referenceDate, ms.discharge) > 0)       todayMilestone = `이미 ${endTerm}하셨네요. 수고하셨습니다`
      else if (showDay100 && diffDays(referenceDate, ms.day100) === 0) todayMilestone = '오늘은 입대 100일 — 면회·100일 휴가로 챙기는 첫 분기점'
      else if (diffDays(referenceDate, ms.halfway) === 0)       todayMilestone = '오늘은 복무 절반 지점 — 반환점 통과'
      else if (showLast100 && diffDays(referenceDate, ms.last100) === 0) todayMilestone = `오늘부터 말년 (${endTerm} D-100)`
      else if (showLast30 && diffDays(referenceDate, ms.last30) === 0)   todayMilestone = `오늘부터 왕고 (${endTerm} D-30)`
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
        toEnlist:    daysUntil(ms.enlist),
        toHalfway:   daysUntil(ms.halfway),
        toLast100:   daysUntil(ms.last100),
        toDay100:    daysUntil(ms.day100),
      },
      todayMilestone,
    }
    // serviceId 필수 — 공군(21)↔사회복무요원(21)처럼 개월수가 같아도 ranked/bootcamp가 달라진다.
  }, [enlistDate, serviceMonths, serviceId, serviceType, referenceDate, todayState])

  const toD = result.countdown.toDischarge
  /* 히어로 머리말 = 공유 카드 라벨 — 남은 날 '전역까지', 당일 '오늘 전역', 지난 뒤 '전역 후' */
  const heroLead = toD > 0 ? `${result.endTerm}까지` : toD === 0 ? `오늘 ${result.endTerm}` : `${result.endTerm} 후`
  const endDayLabel = result.endTerm === '전역' ? '전역일' : `${result.endTerm}일`

  /* ─── 복사 ─── */
  function handleCopy() {
    const txt = [
      '병역 복무 현황',
      `입대: ${fmtISO(result.enlist)} (${serviceText})`,
      `${result.endTerm}: ${fmtISO(result.discharge)} (${ddayLabel(toD)})`,
      `복무율: ${result.progress.toFixed(1)}% · ${result.passedDays}/${result.totalDays}일`,
      'youtil.kr/tools/date/military',
    ].join('\n')
    // 비보안 컨텍스트(사내망 http://192.168.x.x 등)에선 navigator.clipboard가 undefined — ?.로 건너뛴다
    navigator.clipboard?.writeText(txt).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 1500) },
      () => {},
    )
  }

  /* 입대일 연도 — 내년(입영 예정)부터 10년 전까지.
     직접 입력이 최대 60개월(5년)이고, 폐지 제도(의무경찰 등) 복무자도 "직접 입력"으로 초대하므로
     -4년으로는 그 시나리오를 커버 못 한다. 현재 enlistY가 범위 밖이면 항상 포함시켜 빈칸 렌더를 막는다. */
  const currentYear = todayState.getFullYear()
  const yearOptions = useMemo(() => {
    const from = Math.min(currentYear - 10, enlistY)
    const to = Math.max(currentYear + 1, enlistY)
    const arr: number[] = []
    for (let y = to; y >= from; y--) arr.push(y)
    return arr
  }, [currentYear, enlistY])

  /* 기준일 연도 — 입대 연도부터 전역 연도까지 전부 포함해야 한다(36개월 복무자도 자기 전역일을 기준일로 고를 수 있게).
     주의: 목록이 복무 형태에 따라 동적으로 줄어든다(36개월 → 18개월로 바꾸면 상한이 2년 당겨짐).
        현재 refY를 항상 목록에 포함시켜 <select value={범위밖}>(빈칸 렌더) 상태 자체를 없앤다. */
  const refYearOptions = useMemo(() => {
    const dischargeY = result.discharge.getFullYear()
    const from = Math.min(enlistY, currentYear - 4, refY)
    const to = Math.max(currentYear + 1, dischargeY, refY)
    const arr: number[] = []
    for (let y = to; y >= from; y--) arr.push(y)
    return arr
  }, [enlistY, currentYear, result, refY])

  /* 내 입대일·복무 형태가 담긴 주소 — 홈에 고정·홈 화면에 추가가 같이 쓴다(공유 링크와 같은 쿼리) */
  const myUrl = `/tools/date/military?e=${fmtISO(result.enlist)}&s=${serviceId}${serviceId === 'custom' ? `&c=${serviceMonths}` : ''}`
  const pinned = pinnedUrl !== '' && pinnedUrl === myUrl
  const last100Pct = ((result.totalDays - 100) / result.totalDays) * 100

  return (
    <div className={styles.wrap}>

      {/* ─── 입대일 (드롭다운) ─── */}
      <fieldset className={`${styles.card} ${styles.fieldset}`}>
        <legend className={`${styles.cardLabel} ${styles.legend}`}>
          <span>입대일</span>
          <span className={styles.cardLabelHint}>{fmtKR(enlistDate)}</span>
        </legend>
        <div className={styles.dobRow}>
          <label htmlFor="mil-enlist-y" className="srOnly">입대 연도</label>
          <select id="mil-enlist-y" className={styles.dobSelect} value={enlistY} onChange={e => setYear(Number(e.target.value))}>
            {yearOptions.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          <label htmlFor="mil-enlist-m" className="srOnly">입대 월</label>
          <select id="mil-enlist-m" className={styles.dobSelect} value={enlistM} onChange={e => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
          </select>
          <label htmlFor="mil-enlist-d" className="srOnly">입대 일</label>
          <select id="mil-enlist-d" className={styles.dobSelect} value={enlistD} onChange={e => setEnlistD(Number(e.target.value))}>
            {Array.from({ length: dimOf }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}일</option>)}
          </select>
        </div>
      </fieldset>

      {/* ─── 복무 형태 — 칩 5개 + 그 밖의 형태 목록 ─── */}
      <fieldset className={`${styles.card} ${styles.fieldset}`}>
        <legend className={`${styles.cardLabel} ${styles.legend}`}>
          <span>복무 형태</span>
          <span className={styles.cardLabelHint}>병무청 기준 복무기간</span>
        </legend>
        <div className={styles.serviceChips}>
          {QUICK_IDS.map(id => {
            const t = SERVICE_TYPES.find(s => s.id === id)!
            return (
              <button
                key={id}
                type="button"
                aria-pressed={serviceId === id}
                className={`${styles.serviceBtn} ${serviceId === id ? styles.serviceActive : ''}`}
                onClick={() => setServiceId(id)}
              >
                {t.name}
                <small>{t.months}개월</small>
              </button>
            )
          })}
        </div>
        <label htmlFor="mil-service-more" className="srOnly">그 밖의 복무 형태</label>
        <select
          id="mil-service-more"
          className={`${styles.dobSelect} ${styles.moreSelect} ${QUICK_IDS.includes(serviceId) ? '' : styles.moreSelectActive}`}
          value={QUICK_IDS.includes(serviceId) ? '' : serviceId}
          onChange={e => { if (e.target.value) setServiceId(e.target.value) }}
        >
          <option value="">그 밖의 복무 형태 고르기</option>
          {MORE_TYPES.map(t => <option key={t.id} value={t.id}>{t.name} · {t.months}개월</option>)}
          <option value="custom">직접 입력 — 목록에 없는 형태 (개월 수)</option>
        </select>
        {serviceId === 'custom' && (
          <>
            <div className={styles.sliderRow}>
              <label htmlFor="mil-custom-range" className="srOnly">복무 개월 수</label>
              <input
                id="mil-custom-range"
                className={styles.slider}
                type="range"
                aria-valuetext={`${customMonths}개월`}
                min={1}
                max={60}
                step={1}
                value={customMonths}
                onChange={e => { const v = Number(e.target.value); setCustomMonths(v); setCustomMonthsText(String(v)) }}
              />
              <label htmlFor="mil-custom-num" className="srOnly">복무 개월 수 직접 입력</label>
              <div className={styles.numWithUnit}>
                <input
                  id="mil-custom-num"
                  className={styles.smallNum}
                  type="number" inputMode="numeric"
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
                <span aria-hidden>개월</span>
              </div>
            </div>
            <p className={styles.deprecatedNote}>
              의무경찰·의무소방·해양경찰(2023년 신규 선발 종료), 예술체육요원·승선근무예비역·공중보건의사처럼
              목록에 없는 복무 형태는 개월 수를 직접 넣으세요. 계급·진급은 현역병으로 가정해 표시합니다.
            </p>
          </>
        )}
      </fieldset>

      {/* ─── 결과 — 히어로(주 결과는 role="status" 하나) ─── */}
      <ResultBand>
        <div className={`${styles.heroWrap} ui-receipt`} role="status">
          <div className={styles.heroTop}>
            <p className={styles.heroLead}>{heroLead}</p>
            <p className={styles.heroBig}><RollingNumber value={ddayLabel(toD)} /></p>
            <p className={styles.heroDate}>{fmtKR(result.discharge)} {result.endTerm}</p>
            {result.todayMilestone && <p className={styles.heroBadge}>{result.todayMilestone}</p>}
          </div>
  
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
              {result.show.last100 && last100Pct > 0 && last100Pct < 100 && (
                <div className={`${styles.progressBarMarker} ${styles.markerLast100}`} style={{ left: `${last100Pct}%` }}>
                  {/* 표지 글자는 막대 위에 — 화면 읽기에서는 빼서 '33.6%' 앞에 'D-100'이 붙어 읽히지 않게 */}
                  <span className={`${styles.progressBarMarkerLabel} ${styles.last100}`} aria-hidden="true">D-100</span>
                </div>
              )}
              <div className={styles.progressBarCurrent} style={{ left: `${result.progress}%` }} />
            </div>
            <p className={styles.heroProgressStatus}>
              {result.beforeEnlist
                ? <>입대 전 · 입대까지 <strong>{ddayLabel(result.countdown.toEnlist)}</strong></>
                : <>복무율 <strong><RollingNumber value={result.progress.toFixed(1)} />%</strong> · {result.passedDays.toLocaleString('ko-KR')}/{result.totalDays.toLocaleString('ko-KR')}일</>}
            </p>
          </div>
  
          <div className={styles.heroInfo}>
            <div className={styles.heroInfoRow}>
              <span>입대일</span>
              <strong>{fmtKR(result.enlist)}</strong>
            </div>
            <div className={styles.heroInfoRow}>
              <span>복무 형태</span>
              <strong>{serviceName} · {serviceMonths}개월</strong>
            </div>
            <div className={styles.heroInfoRow}>
              <span>총 복무 일수</span>
              <strong>{result.totalDays.toLocaleString('ko-KR')}일</strong>
            </div>
            {refMode === 'custom' && (
              <div className={styles.heroInfoRow}>
                <span>기준일</span>
                <strong>{fmtKR(referenceDate)}</strong>
              </div>
            )}
          </div>
        </div>
      </ResultBand>

      {/* 국방개혁 2.0 단계적 단축 전·중 입대자 — 일정은 구현하지 않고 안내만 */}
      {servedLongerThanNow(serviceId, result.enlist) && (
        <p className={styles.resultNote}>
          2020년 6월 14일 이전에 입대한 육군·해병대는 복무기간이 18개월보다 길었습니다(단계적 단축 전·중). 실제 전역일은 이 결과보다 늦습니다.
        </p>
      )}

      {/* D-day 카드 — 전역까지 남은 날은 히어로에 있으니 여기서는 중간 지점만. 전역 당일·이후에는 숨긴다 */}
      {toD > 0 && (
        <div className={styles.dDayGrid}>
          <div className={styles.dDayCard}>
            <p className={styles.dDayLabel}>절반까지</p>
            <p className={`${styles.dDayValue} ${result.reached.halfway ? styles.passed : ''}`}>
              {result.reached.halfway ? '통과' : <RollingNumber value={ddayLabel(result.countdown.toHalfway)} />}
            </p>
            <p className={styles.dDaySub}>{fmtKR(result.milestones.halfway)}</p>
          </div>

          {/* 복무가 100일보다 짧으면(직접 입력 1~3개월) 말년·100일은 복무 구간 밖이라 숨긴다 */}
          {result.show.last100 && (
            <div className={styles.dDayCard}>
              <p className={styles.dDayLabel}>말년 시작 (D-100)</p>
              <p className={`${styles.dDayValue} ${result.reached.last100 ? styles.danger : ''}`}>
                {result.reached.last100 ? '말년' : <RollingNumber value={ddayLabel(result.countdown.toLast100)} />}
              </p>
              <p className={styles.dDaySub}>{fmtKR(result.milestones.last100)}</p>
            </div>
          )}

          {result.show.day100 && (
            <div className={styles.dDayCard}>
              <p className={styles.dDayLabel}>입대 100일</p>
              {/* 지난 뒤에도 같은 표기(D+N) — 히어로·복사 문구와 한 함수 */}
              <p className={`${styles.dDayValue} ${result.reached.day100 ? styles.passed : ''}`}>
                <RollingNumber value={ddayLabel(result.countdown.toDay100)} />
              </p>
              <p className={styles.dDaySub}>{fmtKR(result.milestones.day100)}</p>
            </div>
          )}
        </div>
      )}

      {/* ─── 다른 날짜로 보기 — 빠른 입대일·기준일 (결과 아래로 옮김: 첫 화면은 입력 → 결과) ─── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>빠른 입대일</span>
          <span className={styles.cardLabelHint}>누르면 맨 위 입대일이 바뀝니다</span>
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

        <fieldset className={`${styles.fieldset} ${styles.refFieldset}`}>
          <legend className={`${styles.cardLabel} ${styles.legend}`}>
            <span>기준일</span>
            <span className={styles.cardLabelHint}>휴가 복귀일·생일 기준 미리보기</span>
          </legend>
          <div className={styles.refToggle}>
            <button type="button" aria-pressed={refMode === 'today'} className={`${styles.refBtn} ${refMode === 'today' ? styles.refActive : ''}`} onClick={() => setRefMode('today')}>오늘 기준</button>
            <button type="button" aria-pressed={refMode === 'custom'} className={`${styles.refBtn} ${refMode === 'custom' ? styles.refActive : ''}`} onClick={() => { setRefMode('custom'); setRefY(currentYear); setRefM(todayState.getMonth() + 1); setRefD(todayState.getDate()) }}>특정 날짜</button>
          </div>
          {refMode === 'custom' && (
            <div className={styles.dobRow}>
              <label htmlFor="mil-ref-y" className="srOnly">기준 연도</label>
              <select id="mil-ref-y" className={styles.dobSelect} value={refY} onChange={e => { const y = Number(e.target.value); setRefY(y); const dim = daysInMonth(y, refM); if (refD > dim) setRefD(dim) }}>
                {refYearOptions.map(y => <option key={y} value={y}>{y}년</option>)}
              </select>
              <label htmlFor="mil-ref-m" className="srOnly">기준 월</label>
              <select id="mil-ref-m" className={styles.dobSelect} value={refM} onChange={e => { const m = Number(e.target.value); setRefM(m); const dim = daysInMonth(refY, m); if (refD > dim) setRefD(dim) }}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
              </select>
              <label htmlFor="mil-ref-d" className="srOnly">기준 일</label>
              <select id="mil-ref-d" className={styles.dobSelect} value={refD} onChange={e => setRefD(Number(e.target.value))}>
                {Array.from({ length: daysInMonth(refY, refM) }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}일</option>)}
              </select>
            </div>
          )}
        </fieldset>
      </div>

      {/* 마일스톤 타임라인 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>복무 마일스톤</span>
          <span className={styles.cardLabelHint}>도달 시점 자동 표시</span>
        </div>
        <ol className={styles.milestoneTimeline}>
          {[
            { key: 'enlist', label: result.bootcamp ? '입대일' : '복무 시작일',
              sub: result.bootcamp ? '신병교육 시작' : '복무 개시', date: result.milestones.enlist, reached: result.reached.enlist },
            ...(result.show.day100 ? [{ key: 'day100', label: '입대 100일',
              sub: '면회·휴가 (진급일 아님)', date: result.milestones.day100, reached: result.reached.day100 }] : []),
            /* 진급은 복무율이 아니라 입대 기준 절대 시점 — 계급이 있는 복무 형태에서만 */
            ...result.promotions.map(p => ({ key: `rank-${p.rank}`, label: `${p.rank} 진급 가능`,
              sub: `${p.from} ${p.rank === '일병' ? 2 : 6}개월 뒤 첫 1일`, date: p.date, reached: p.reached })),
            { key: 'halfway', label: '복무 50%', sub: '반환점', date: result.milestones.halfway, reached: result.reached.halfway },
            { key: 'threeQuarter', label: '복무 75%', sub: '4분의 3 통과', date: result.milestones.threeQuarter, reached: result.reached.threeQuarter },
            ...(result.show.last100 ? [{ key: 'last100', label: `${result.endTerm} D-100`,
              sub: `말년 시작 · 복무 ${(((result.totalDays - 100) / result.totalDays) * 100).toFixed(0)}% 통과`, date: result.milestones.last100, reached: result.reached.last100 }] : []),
            ...(result.show.last30 ? [{ key: 'last30', label: `${result.endTerm} D-30`,
              sub: '왕고 · 말년 후반', date: result.milestones.last30, reached: result.reached.last30 }] : []),
            { key: 'discharge', label: endDayLabel,
              sub: '수고하셨습니다', date: result.milestones.discharge, reached: result.reached.discharge },
          ].sort((a, b) => a.date.getTime() - b.date.getTime()).map(m => {
            const isToday = diffDays(todayState, m.date) === 0
            return (
              <li key={m.key} className={`${styles.milestoneItem} ${m.reached ? styles.milestoneReached : ''} ${isToday ? styles.milestoneToday : ''}`}>
                <span className={`${styles.milestoneDot} ${m.reached ? styles.dotReached : ''}`} aria-hidden="true" />
                <span className={styles.milestoneTitle}>
                  {m.label}{isToday ? ' · 오늘' : ''}
                  <small>{m.sub}</small>
                </span>
                <span className={styles.milestoneDate}>{fmtISO(m.date)}</span>
              </li>
            )
          })}
        </ol>
      </div>

      {/* 복무 형태 정보 */}
      {/* 연장 사유는 신분별로 다르다 — 「병역법」 제18조제3항은 현역병 조항이라
          사회복무요원(공무 외 병가 30일 초과분 연장)에 그대로 쓰면 본문 FAQ와 모순된다. */}
      <div className={styles.serviceInfoCard}>
        선택한 복무 형태 — <strong>{serviceName}</strong> ({serviceMonths}개월 / {result.totalDays.toLocaleString('ko-KR')}일).
        {result.endTerm === '전역' ? (
          <> 휴가는 전역일을 바꾸지 않습니다. 전역이 밀리는 건 「병역법」 제18조제3항의
            <strong> 형 집행일수·군기교육처분일수·복무이탈일수</strong>뿐이며, 해당 일수만큼 그대로 연기됩니다.</>
        ) : serviceId === 'social' ? (
          <> 복무 연장 사유는 현역병과 다릅니다 — 사회복무요원은 공무 외 질병·부상 병가가
            <strong> 통산 30일까지만 산입</strong>되고 초과분만큼 연장복무합니다.</>
        ) : (
          <> 복무 연장·단축 사유는 복무 형태별 규정을 따르므로 본 계산은 기본 복무기간만 반영합니다.</>
        )}{' '}
        정확한 {endDayLabel}은 복무기관·소속 부대 또는 병무청에 확인하세요.
      </div>

      {/* 결과 공유 — 입대일·복무 형태를 링크에 담는다(기준일은 받은 사람의 오늘) */}
      <ShareResult
        card={{
          tool: '군대 전역일 계산기',
          context: `${serviceText} · ${fmtISO(result.enlist)} 입대`,
          label: heroLead,
          value: ddayLabel(toD),
          lines: [
            { label: endDayLabel, value: fmtKR(result.discharge) },
            { label: '복무율', value: `${result.progress.toFixed(1)}% · ${result.passedDays}/${result.totalDays}일` },
          ],
          basis: '입대일을 1일차로 센 복무 일수 기준 · 연장 사유는 반영하지 않음',
        }}
        path="/tools/date/military"
        params={{ e: fmtISO(result.enlist), s: serviceId, c: serviceId === 'custom' ? serviceMonths : undefined }}
        text={toD > 0
          ? `${result.endTerm}까지 ${ddayLabel(toD)} · 복무율 ${result.progress.toFixed(1)}%`
          : `${endDayLabel} ${fmtISO(result.discharge)}`}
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
        {pinned ? '✓ 홈 맨 위와 보관함에 고정했어요' : `${endDayLabel}을 youtil 홈에 고정`}
      </button>

      <AddToHomeGuide
        title={`내 ${endDayLabel}을 홈 화면에 추가하기`}
        lead={`휴대폰 홈 화면에 아이콘을 두면 매일 ${result.endTerm}까지 남은 날을 바로 열어 볼 수 있어요. 먼저 아래 버튼으로 지금 입대일·복무 형태를 주소에 담아 두세요.`}
        prepare={() => {
          try { window.history.replaceState(window.history.state, '', myUrl); return true } catch { return false }
        }}
        prepareLabel={`내 ${endDayLabel}을 주소에 담기`}
      />
    </div>
  )
}
