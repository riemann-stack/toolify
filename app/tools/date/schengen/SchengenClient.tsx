'use client'

import { useEffect, useMemo, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { todayStr } from '@/lib/date'
import s from './schengen.module.css'
import ResultBand from '@/components/ResultBand'

/* ─────────────────────────────────────────────────────────
 * 쉥겐 90/180 규칙
 *  - 임의의 날 기준 직전 180일(롤링) 동안 최대 90일 체류
 *  - 입국일·출국일 모두 '체류 1일'로 계산 (몇 시간이어도 하루)
 * ───────────────────────────────────────────────────────── */
const MS_DAY = 86_400_000
const WINDOW = 180
const LIMIT = 90
const WD = ['일', '월', '화', '수', '목', '금', '토']

const STORAGE_KEY = 'youtil_schengen_v1'

/** ISO(YYYY-MM-DD) → UTC 자정 기준 정수 일 번호. 2-31 같은 롤오버 날짜는 왕복 검증으로 거부 */
function isoToDay(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  const n = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_DAY
  if (!Number.isFinite(n)) return null
  return dayToISO(n) === iso ? n : null
}
function dayToISO(n: number): string {
  const d = new Date(n * MS_DAY)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
function dayToKr(n: number): string {
  const d = new Date(n * MS_DAY)
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WD[d.getUTCDay()]})`
}

/** 구간들의 [ws, we] 윈도우 내 '체류 일수' (중복 제거 후 합산) */
function countDays(intervals: [number, number][], ws: number, we: number): number {
  const clipped = intervals
    .map(([a, b]) => [Math.max(a, ws), Math.min(b, we)] as [number, number])
    .filter(([lo, hi]) => hi >= lo)
    .sort((a, b) => a[0] - b[0])
  if (clipped.length === 0) return 0
  let total = 0
  let [curLo, curHi] = clipped[0]
  for (let i = 1; i < clipped.length; i++) {
    const [lo, hi] = clipped[i]
    if (lo <= curHi + 1) curHi = Math.max(curHi, hi) // 인접·중복 병합
    else { total += curHi - curLo + 1; curLo = lo; curHi = hi }
  }
  total += curHi - curLo + 1
  return total
}

type Stay = { id: number; entry: string; exit: string }

export default function SchengenClient() {
  const [refDate, setRefDate] = useState('')
  const [stays, setStays] = useState<Stay[]>([{ id: 1, entry: '', exit: '' }])
  const [nextId, setNextId] = useState(2)
  const [hydrated, setHydrated] = useState(false)
  const [copied, setCopied] = useState(false)

  /* localStorage 복원 + 기준일은 항상 오늘로 시작 (하이드레이션 안전).
     저장된 기준일을 복원하면 재방문 시 '체류 중' 기록이 옛 기준일까지만 세어져 잔여일이 과대 표시된다. */
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const j = JSON.parse(raw)
        if (Array.isArray(j.stays) && j.stays.length > 0) {
          const cleaned: Stay[] = j.stays
            .filter((x: unknown): x is Stay => !!x && typeof (x as Stay).id === 'number')
            .map((x: Stay) => ({ id: x.id, entry: String(x.entry ?? ''), exit: String(x.exit ?? '') }))
          if (cleaned.length > 0) {
            setStays(cleaned)
            setNextId(Math.max(...cleaned.map((x) => x.id)) + 1)
          }
        }
      }
    } catch {}
    setRefDate(todayStr())
    setHydrated(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ stays })) } catch {}
  }, [stays, hydrated])

  function addStay() {
    setStays((prev) => [...prev, { id: nextId, entry: '', exit: '' }])
    setNextId((n) => n + 1)
  }
  function removeStay(id: number) {
    setStays((prev) => (prev.length > 1 ? prev.filter((st) => st.id !== id) : prev))
  }
  function updateStay(id: number, field: 'entry' | 'exit', value: string) {
    setStays((prev) => prev.map((st) => (st.id === id ? { ...st, [field]: value } : st)))
  }

  const calc = useMemo(() => {
    const refDay = isoToDay(refDate)
    if (refDay === null) return null

    const intervals: [number, number][] = []
    let invalid = 0
    let ongoing = 0
    for (const st of stays) {
      const a = isoToDay(st.entry)
      const b = isoToDay(st.exit)
      /* 출국일이 빈 기록은 '현재 체류 중'으로 보고 기준일까지 계산 (EU 계산기의 통제일 입력 관행) */
      if (a !== null && st.exit === '' && a <= refDay) { intervals.push([a, refDay]); ongoing++; continue }
      if (a === null || b === null) { if (st.entry || st.exit) invalid++; continue }
      if (b < a) { invalid++; continue }
      intervals.push([a, b])
    }

    /* 기록끼리 겹치는 구간 감지 — 계산은 유니온이지만 중복 입력일 수 있어 알림 */
    const sorted = [...intervals].sort((x, y) => x[0] - y[0])
    let overlap = false
    let maxEnd = -Infinity
    for (const [lo, hi] of sorted) {
      if (lo <= maxEnd) { overlap = true; break }
      maxEnd = Math.max(maxEnd, hi)
    }

    const winStart = refDay - (WINDOW - 1)
    const used = countDays(intervals, winStart, refDay)
    const remaining = LIMIT - used

    /* 기록 전 기간(미래 기록 포함) 일별 90/180 위반 스캔 — 과거 초과 체류도 감지 */
    let violFirst: number | null = null
    let violLast: number | null = null
    let violMax = 0
    if (intervals.length > 0) {
      const scanEnd = Math.max(refDay, ...intervals.map((iv) => iv[1]))
      const scanStart = Math.max(Math.min(...intervals.map((iv) => iv[0])), scanEnd - 3650)  // 최대 10년 범위 가드
      for (let x = scanStart; x <= scanEnd; x++) {
        const t = countDays(intervals, x - (WINDOW - 1), x)
        if (t > LIMIT) {
          if (violFirst === null) violFirst = x
          violLast = x
          if (t - LIMIT > violMax) violMax = t - LIMIT
        }
      }
    }

    /* 기준일에 입국 시 연속으로 머물 수 있는 최대 일수 */
    let lastDay = refDay - 1
    for (let d = refDay; d <= refDay + 200; d++) {
      const total = countDays([...intervals, [refDay, d]], d - (WINDOW - 1), d)
      if (total <= LIMIT) lastDay = d
      else break
    }
    const consecutive = lastDay >= refDay ? lastDay - refDay + 1 : 0

    /* 1일 이상 체류 가능한 가장 이른 입국일 */
    let nextEntry: number | null = null
    for (let d = refDay; d <= refDay + 366; d++) {
      const total = countDays([...intervals, [d, d]], d - (WINDOW - 1), d)
      if (total <= LIMIT) { nextEntry = d; break }
    }

    return { refDay, winStart, used, remaining, consecutive, lastDay, nextEntry, invalid, ongoing, overlap, violFirst, violLast, violMax, count: intervals.length }
  }, [refDate, stays])

  function handleCopy() {
    if (!calc) return
    const txt = [
      '── 쉥겐 90/180 체류일 ──',
      `기준일: ${dayToKr(calc.refDay)}`,
      `최근 180일(${dayToISO(calc.winStart)}~${dayToISO(calc.refDay)}) 중 ${calc.used}/90일 사용 · 잔여 ${Math.max(0, calc.remaining)}일`,
      calc.consecutive > 0
        ? `기준일 입국 시 최대 ${calc.consecutive}일 연속 체류 (마지막 체류일 ${dayToISO(calc.lastDay)})`
        : '기준일에는 입국 불가 (90일 소진)',
      calc.nextEntry !== null ? `다음 입국 가능일: ${dayToISO(calc.nextEntry)}` : '향후 1년 내 입국 가능일 없음',
      calc.violFirst !== null && calc.violLast !== null
        ? `${calc.violFirst > calc.refDay ? '계획대로면 초과 체류 예정' : '초과 체류 감지'}: ${dayToISO(calc.violFirst)}~${dayToISO(calc.violLast)} (최대 ${calc.violMax}일 초과)` : null,
      calc.ongoing > 0 ? `※ 출국일 미입력 ${calc.ongoing}건은 기준일까지 체류 중으로 계산` : null,
      calc.invalid > 0 ? `※ 잘못된 기록 ${calc.invalid}건은 계산에서 제외` : null,
      'youtil.kr/tools/date/schengen',
    ].filter((x): x is string => x !== null).join('\n')
    if (!navigator.clipboard) { window.alert('이 브라우저에서는 복사를 지원하지 않습니다.'); return }
    navigator.clipboard.writeText(txt).then(
      () => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1500)
      },
      () => window.alert('복사에 실패했습니다. 브라우저 권한을 확인해 주세요.'),
    )
  }

  const today = todayStr()
  const refIsToday = refDate === today

  const usedPct = calc ? Math.min(100, (calc.used / LIMIT) * 100) : 0
  const over = calc ? calc.remaining < 0 : false
  const remainColor = !calc ? 'var(--text)' : over ? 'var(--danger)' : calc.remaining <= 10 ? 'var(--cat-life)' : calc.remaining <= 30 ? 'var(--cat-sports)' : 'var(--success)'

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/date/timezone', label: '시간대 변환' },
          { href: '/tools/date/jet-lag', label: '시차 적응' },
          { href: '/tools/life/customs', label: '면세 한도' },
        ]}
      >
        쉥겐 회원국·규정은 변경될 수 있으며, 장기비자·거주허가 보유 시 별도 규칙이 적용됩니다. <strong>최종 입·출국 허가는 현지 입국심사관의 재량</strong>이며 본 계산은 참고용입니다.
      </Disclaimer>

      {/* 입력 — 기준일·출입국 기록을 카드 한 장에 (두 장이면 휴대폰에서 결과가 1,000px 가까이 밀렸다, 2026-12) */}
      <div className={s.card}>
        {/* 기준일 — 이름표 옆 칸 + [오늘] */}
        <div className={s.refRow}>
          <label className={s.refLabel} htmlFor="sg-ref">기준일</label>
          <input
            id="sg-ref"
            className={s.input}
            type="date"
            value={refDate}
            onChange={(e) => setRefDate(e.target.value)}
          />
          <button type="button" className={s.todayBtn} onClick={() => setRefDate(todayStr())}>오늘</button>
        </div>
        <p className={s.hintText}>이 날짜 기준 직전 180일을 계산합니다. 미래 여행 계획 시 <strong>입국 예정일</strong>로 바꿔보세요.</p>

        {/* 출입국 기록 */}
        <div className={s.sec}>
          <span className={s.cardLabel}>출입국 기록 (쉥겐 입·출국)</span>
          <div className={s.stayList}>
            {stays.map((st, i) => {
              const a = isoToDay(st.entry)
              const b = isoToDay(st.exit)
              const dur = a !== null && b !== null && b >= a ? b - a + 1 : null
              const bad = (st.entry !== '' && a === null) || (st.exit !== '' && b === null) || (a !== null && b !== null && b < a)
              const ongoing = a !== null && st.exit === '' && calc !== null && a <= calc.refDay  // 출국일 미정 → 기준일까지 체류 중으로 계산됨
              const needExit = a !== null && st.exit === '' && calc !== null && a > calc.refDay  // 기준일 이후 입국 예정 → 출국 예정일이 있어야 계산
              return (
                <div key={st.id} className={s.stayRow}>
                  <div className={s.stayFields}>
                    <div className={s.stayField}>
                      <label className={s.fieldLabel} htmlFor={`sg-entry-${st.id}`}>입국일</label>
                      <input id={`sg-entry-${st.id}`} className={s.input} type="date" value={st.entry} onChange={(e) => updateStay(st.id, 'entry', e.target.value)} />
                    </div>
                    <div className={s.stayField}>
                      <label className={s.fieldLabel} htmlFor={`sg-exit-${st.id}`}>출국일</label>
                      <input id={`sg-exit-${st.id}`} className={s.input} type="date" value={st.exit} onChange={(e) => updateStay(st.id, 'exit', e.target.value)} />
                    </div>
                  </div>
                  <div className={s.staySide}>
                    <span className={`${s.durBadge} ${bad || needExit ? s.durBad : ''} ${ongoing ? s.durOngoing : ''}`}>
                      {bad ? '날짜 오류' : dur !== null ? `${dur}일` : ongoing ? '체류 중' : needExit ? '출국일 필요' : '—'}
                    </span>
                    <button
                      type="button"
                      className={s.removeBtn}
                      onClick={() => removeStay(st.id)}
                      disabled={stays.length <= 1}
                      aria-label={`기록 ${i + 1} 삭제`}
                    >✕</button>
                  </div>
                </div>
              )
            })}
          </div>
          <button type="button" className={s.addBtn} onClick={addStay}>＋ 기록 추가</button>
          <p className={s.hintText}>
            출국일을 비워 두면 <strong>기준일까지 체류 중</strong>으로 계산합니다. 출국 예정일이 정해져 있으면 입력하세요.
          </p>
        </div>
      </div>

      {/* 결과 */}
      {calc && (
        <>
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status">
              <p className={s.heroLead}>최근 180일 잔여 체류 가능일</p>
              <div className={s.heroValue} style={{ color: remainColor }}>
                <RollingNumber value={String(over ? 0 : calc.remaining)} /><span className={s.heroUnit}>일</span>
              </div>
              <p className={s.heroSub}>
                {dayToISO(calc.winStart)} ~ {dayToISO(calc.refDay)} 중 <strong>{calc.used} / 90일</strong> 사용
              </p>
              {!refIsToday && (
                <p className={s.invalidNote}>
                  ※ 기준일이 오늘이 아니라 <strong>{refDate}</strong>입니다. 지금 남은 일수를 보려면{' '}
                  <button type="button" className={s.todayBtn} style={{ padding: '2px 10px', fontSize: 14 }} onClick={() => setRefDate(today)}>오늘로 바꾸기</button>
                </p>
              )}
              <div className={s.usageBar}>
                <div className={s.usageFill} style={{ width: `${usedPct}%`, background: remainColor }} />
              </div>
              {over && (
                <p className={s.overWarn}>이미 90일을 <strong>{-calc.remaining}일 초과</strong>했습니다. 초과 체류는 입국금지·벌금 대상이 될 수 있습니다.</p>
              )}
              {calc.violFirst !== null && calc.violLast !== null && (
                <p className={s.overWarn} role="alert">
                  {calc.violFirst > calc.refDay ? (
                    <>입력한 일정대로 머물면 <strong>{dayToISO(calc.violFirst)} ~ {dayToISO(calc.violLast)}</strong> 구간에서 90/180일 한도를 최대 <strong>{calc.violMax}일 초과</strong>하게 됩니다. 출국 예정일을 앞당겨 주세요.</>
                  ) : (
                    <>기록상 <strong>{dayToISO(calc.violFirst)} ~ {dayToISO(calc.violLast)}</strong> 구간에서 90/180일 한도를 최대 <strong>{calc.violMax}일 초과</strong>했습니다. 초과 체류는 EES에 기록되어 향후 입국 심사·재입국에 영향을 줄 수 있습니다.</>
                  )}
                </p>
              )}
              {calc.count === 0 && (
                <p className={s.invalidNote}>※ 최근 180일 내 쉥겐 체류가 <strong>없다는 가정</strong>의 결과입니다. 체류가 있었다면 위에 기록을 추가하세요.</p>
              )}
              {calc.ongoing > 0 && (
                <p className={s.invalidNote}>※ 출국일이 빈 기록 {calc.ongoing}건은 <strong>기준일까지 체류 중</strong>으로 계산했습니다.</p>
              )}
              {calc.overlap && (
                <p className={s.invalidNote}>※ 기록끼리 <strong>겹치는 구간</strong>이 있습니다 — 중복 입력이 아닌지 확인하세요. 계산은 겹친 날을 한 번만 셉니다.</p>
              )}
              {calc.invalid > 0 && (
                <p className={s.invalidNote}>※ 날짜가 비었거나 잘못된 기록 {calc.invalid}건은 계산에서 제외했습니다.</p>
              )}
            </div>
          </ResultBand>

          <div className={s.statGrid}>
            <div className={s.statCard}>
              <div className={s.statLabel}>기준일 입국 시 연속 체류</div>
              {calc.consecutive > 0 ? (
                <>
                  <div className={s.statValue}>{calc.consecutive}일</div>
                  <div className={s.statSub}>마지막 체류 가능일<br /><strong>{dayToKr(calc.lastDay)}</strong></div>
                </>
              ) : (
                <>
                  <div className={s.statValue} style={{ color: 'var(--danger)' }}>입국 불가</div>
                  <div className={s.statSub}>이 날짜엔 90일이 소진된 상태</div>
                </>
              )}
            </div>
            <div className={s.statCard}>
              <div className={s.statLabel}>다음 입국 가능일</div>
              {calc.nextEntry !== null ? (
                calc.nextEntry === calc.refDay ? (
                  <>
                    <div className={s.statValue} style={{ color: 'var(--success)' }}>{refIsToday ? '오늘 가능' : '기준일에 가능'}</div>
                    <div className={s.statSub}>기준일에 바로 입국할 수 있습니다</div>
                  </>
                ) : (
                  <>
                    <div className={s.statValue} style={{ fontSize: 18 }}>{dayToISO(calc.nextEntry)}</div>
                    <div className={s.statSub}>{dayToKr(calc.nextEntry)}<br />부터 1일 이상 체류 가능</div>
                  </>
                )
              ) : (
                <>
                  <div className={s.statValue} style={{ fontSize: 16 }}>1년 내 없음</div>
                  <div className={s.statSub}>기록을 확인해 주세요</div>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            className={`${s.copyBtn} ${copied ? s.copied : ''}`}
            onClick={handleCopy}
          >
            {copied ? '✓ 복사 완료' : '결과 텍스트 복사'}
          </button>

          <p className={s.note}>
            입력한 출입국 날짜는 <strong>이 브라우저에만 저장</strong>되며 서버로 전송되지 않습니다. 입국일·출국일은 각각 체류 1일로 계산합니다.
          </p>
        </>
      )}
    </div>
  )
}
