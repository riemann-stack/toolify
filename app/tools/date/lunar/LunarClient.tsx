'use client'
/* 양력 ↔ 음력 변환기 — 입력·결과. 음력 자료·변환·간지는 lib/krLunar(한국천문연구원 기준 단일 소스, tests/golden/lunar.test.mts).
   ─ 첫 화면은 오늘: 서버·하이드레이션은 빌드 날짜(buildDate), 그 뒤 기기 날짜(useSyncExternalStore) — 입력을 고치기 전까지 오늘을 따른다.
   ─ 방향을 바꾸면 지금 결과를 입력으로 넘긴다(양력 2026-12-03 → 음력 2026년 10월 25일).
   ─ 음력 → 양력이면 결과 아래 '앞으로 10년' — 그 음력 날짜(생일·기일)의 해마다 양력 날짜(윤달·30일 보정과 안내 포함).
     양력 → 음력이면 [이 음력 날짜, 해마다 양력으로 보기]가 방향을 바꿔 그 목록을 연다.
   ─ 결과 status에 data-result-label(입력 날짜) — 보관함·레일이 '양력 …의 음력'과 결과 날짜를 그대로 읽는다.
     결과는 '2025년 11월 13일 (목요일)'처럼 요일을 '(목요일)'로 끝낸다 — '(목)'이면 resultProbe가 '일 (목)'을 단위로 떼어
     '13 일 (목)'으로 저장한다.
   ─ 결과 공유(2026-12): 결과 아래 [결과 이미지 공유]·[링크 공유] — 링크 ?c=s|l&d=YYYY-MM-DD(&leap=1)는 lunarUtils가 만들고 읽는다. */
import { useId, useMemo, useState, useSyncExternalStore } from 'react'
import RollingNumber from '@/components/RollingNumber'
import { todayStr } from '@/lib/date'
import {
  LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, WEEKDAYS_KO, leapMonth, lunarMonthDays, solarToLunar, lunarToSolar,
  yearGanji, yearZodiac, monthGanji, dayGanji, weekdayOf, lunarAnniversaries, type LunarDate, type SolarDate,
} from '@/lib/krLunar'
import s from './lunar.module.css'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import { useUrlParams } from '@/components/useUrlParams'
import { lunarShare, lunarShareInput } from './lunarUtils'

type Dir = 's2l' | 'l2s'
interface Input { dir: Dir; y: number; m: number; d: number; leap: boolean }
type Result = { solar: SolarDate; lunar: LunarDate } | { error: string }

const YEARS = Array.from({ length: LUNAR_LAST_YEAR - LUNAR_FIRST_YEAR + 1 }, (_, i) => LUNAR_FIRST_YEAR + i)
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
const noopSubscribe = () => () => {}
const DAY_MS = 86_400_000
const utcOf = (s: SolarDate) => Date.UTC(s.y, s.m - 1, s.d)

/** 'YYYY-MM-DD'(양력) → 양력 입력. 지원 범위(1900-01-31 ~ 2049-12-31) 밖이면 가까운 끝 날짜 */
function solarInput(ymd: string): Input {
  const [y, m, d] = ymd.split('-').map(Number)
  if (solarToLunar(y, m, d)) return { dir: 's2l', y, m, d, leap: false }
  return Date.UTC(y, m - 1, d) < Date.UTC(LUNAR_FIRST_YEAR, 0, 31)
    ? { dir: 's2l', y: LUNAR_FIRST_YEAR, m: 1, d: 31, leap: false }
    : { dir: 's2l', y: LUNAR_LAST_YEAR, m: 12, d: 31, leap: false }
}

export default function LunarClient({ buildDate }: { buildDate: string }) {
  // 오늘 — 서버·하이드레이션은 빌드 날짜, 하이드레이션 뒤 기기 날짜(4-insurance와 같은 방식, SSG 불일치 없음)
  const today = useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
  const [edited, setEdited] = useState<Input | null>(null) // null = 오늘(양력 → 음력)
  // 공유 링크(?c=l&d=2027-03-15&leap=1)로 열면 그 날짜로 — 마운트 뒤 1회, 있는 날짜만(lunarShareInput)
  useUrlParams((p) => {
    const i = lunarShareInput(p)
    if (i) setEdited({ dir: i.dir, y: i.y, m: i.m, d: i.d, leap: i.leap })
  })
  const inp = edited ?? solarInput(today)
  const { dir, y: year, m: month, d: day } = inp
  const set = (patch: Partial<Input>) => setEdited({ ...inp, ...patch })
  const dateLabelId = useId()
  const leapId = useId()

  const leapOfYear = dir === 'l2s' ? leapMonth(year) : 0
  const canLeap = leapOfYear !== 0 && leapOfYear === month
  const useLeap = canLeap && inp.leap
  const daysInMonth = dir === 's2l'
    ? new Date(Date.UTC(year, month, 0)).getUTCDate()
    : lunarMonthDays(year, month, useLeap)
  // 양력 1900년 1월은 31일(음력 1900년 1월 1일)부터만 자료가 있다
  const minDay = dir === 's2l' && year === LUNAR_FIRST_YEAR && month === 1 ? 31 : 1
  const safeDay = Math.min(Math.max(day, minDay), daysInMonth)
  // 음력 30일을 골랐는데 그해 그달이 29일까지 — 29일로 계산하고 알린다(30일 생일·기일)
  const clamped = dir === 'l2s' && day > daysInMonth

  const result = useMemo<Result>(() => {
    if (dir === 's2l') {
      const lunar = solarToLunar(year, month, safeDay)
      return lunar
        ? { solar: { y: year, m: month, d: safeDay }, lunar }
        : { error: '양력 1900년 1월 31일(음력 1900년 1월 1일)부터 2049년 12월 31일까지 바꿀 수 있습니다.' }
    }
    const solar = lunarToSolar(year, month, safeDay, useLeap)
    return solar ? { solar, lunar: { y: year, m: month, d: safeDay, isLeap: useLeap } } : { error: '없는 음력 날짜입니다.' }
  }, [dir, year, month, safeDay, useLeap])

  /** 방향 바꾸기 — 지금 결과를 새 입력으로 */
  const switchDir = (next: Dir) => {
    if (next === dir) return
    if ('error' in result) { set({ dir: next, leap: false }); return }
    if (next === 'l2s') {
      const l = result.lunar
      setEdited({ dir: 'l2s', y: l.y, m: l.m, d: l.d, leap: l.isLeap })
      return
    }
    const sol = result.solar // 음력 2049년 12월 8일부터는 양력 2050년 — 양력 입력 범위 끝으로
    setEdited(sol.y > LUNAR_LAST_YEAR ? solarInput('2049-12-31') : { dir: 's2l', y: sol.y, m: sol.m, d: sol.d, leap: false })
  }

  /** 오늘 — 양력이면 오늘, 음력이면 오늘의 음력 날짜 */
  const goToday = () => {
    if (dir === 's2l') { setEdited(null); return }
    const t = solarInput(todayStr())
    const l = solarToLunar(t.y, t.m, t.d)
    if (l) setEdited({ dir: 'l2s', y: l.y, m: l.m, d: l.d, leap: l.isLeap })
  }

  const label = dir === 's2l'
    ? `양력 ${year}년 ${month}월 ${safeDay}일의 음력`
    : `음력 ${year}년 ${useLeap ? '윤' : ''}${month}월 ${safeDay}일의 양력`

  return (
    <div className={s.wrap}>
      {/* 입력 카드 */}
      <div className={s.card}>
        <span className={s.cardLabel}>변환 방향</span>
        <div className={s.dirRow}>
          {(['s2l', 'l2s'] as const).map(d => (
            <button
              key={d} type="button" aria-pressed={dir === d}
              className={`${s.dirBtn} ${dir === d ? s.dirActive : ''}`}
              onClick={() => switchDir(d)}
            >
              {d === 's2l' ? '양력 → 음력' : '음력 → 양력'}
            </button>
          ))}
        </div>

        <div className={s.dateHead}>
          <span className={s.cardLabel} id={dateLabelId}>{dir === 's2l' ? '양력 날짜' : '음력 날짜'}</span>
          <button type="button" className={s.todayBtn} onClick={goToday}>오늘</button>
        </div>
        <div className={s.selectRow} role="group" aria-labelledby={dateLabelId}>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="연도" value={year}
              onChange={(e) => set({ y: Number(e.target.value), leap: false })}>
              {YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}
            </select>
            <span className={s.selectArrow} aria-hidden="true">▼</span>
          </div>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="월" value={month}
              onChange={(e) => set({ m: Number(e.target.value), leap: false })}>
              {MONTHS.map((m) => <option key={m} value={m}>{m}월</option>)}
            </select>
            <span className={s.selectArrow} aria-hidden="true">▼</span>
          </div>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="일" value={safeDay} onChange={(e) => set({ d: Number(e.target.value) })}>
              {Array.from({ length: daysInMonth - minDay + 1 }, (_, i) => minDay + i).map((d) => (
                <option key={d} value={d}>{d}일</option>
              ))}
            </select>
            <span className={s.selectArrow} aria-hidden="true">▼</span>
          </div>
        </div>

        {canLeap && (
          <div className={s.leapRow}>
            <input
              id={leapId}
              type="checkbox"
              className={s.leapCheck}
              checked={inp.leap}
              onChange={(e) => set({ leap: e.target.checked })}
            />
            <label htmlFor={leapId} className={s.leapLabel}>
              <strong>{year}년 윤{leapOfYear}월</strong>로 계산
            </label>
          </div>
        )}

        {clamped && (
          <p className={s.clampNote}>
            {year}년 음력 {useLeap ? '윤' : ''}{month}월은 {daysInMonth}일까지라 {day}일 대신 {daysInMonth}일로 계산했습니다.
            30일이 없는 해에 생일이나 제사를 언제 챙길지는 집안 관례를 따르세요.
          </p>
        )}
      </div>

      {/* 결과 */}
      {'error' in result ? (
        <div className={s.errorBox} role="alert">{result.error}</div>
      ) : (
        <>
          <ResultCard dir={dir} label={label} solar={result.solar} lunar={result.lunar} />
          <LunarShare dir={dir} y={year} m={month} d={safeDay} leap={useLeap} />
          {dir === 'l2s' ? (
            /* 음력 생일·기일 — 고른 연도와 상관없이 오늘부터. 날짜는 요청한 날(30일이면 30일 — 29일까지인 해는 목록에서 보정) */
            <Anniversaries m={month} d={day} isLeap={useLeap} today={today} />
          ) : (
            <button type="button" className={s.annSwitch} onClick={() => switchDir('l2s')}>
              이 음력 날짜, 해마다 양력으로 보기
            </button>
          )}
        </>
      )}
    </div>
  )
}

function ResultCard({ dir, label, solar, lunar }: { dir: Dir; label: string; solar: SolarDate; lunar: LunarDate }) {
  const main = dir === 's2l'
    ? `${lunar.y}년 ${lunar.isLeap ? '윤' : ''}${lunar.m}월 ${lunar.d}일`
    : `${solar.y}년 ${solar.m}월 ${solar.d}일`
  const wd = WEEKDAYS_KO[weekdayOf(solar.y, solar.m, solar.d)]
  const yg = yearGanji(lunar.y)
  const mg = monthGanji(lunar.y, lunar.m)
  const dg = dayGanji(solar.y, solar.m, solar.d)
  return (
    <ResultBand>
      <div className={`${s.resultCard} ui-receipt`}>
        {/* role=status는 결과 날짜만 — 간지 칸까지 낭독되지 않게 */}
        <div role="status" data-result-label={label}>
          <p className={s.resultLead}>{dir === 's2l' ? '음력' : '양력'}</p>
          <p className={s.resultDate}>
            <RollingNumber value={main} />{' '}
            <span className={s.resultWd}>({wd}요일)</span>
          </p>
        </div>
        <dl className={s.ganjiGrid}>
          <div className={s.ganjiItem}><dt>띠</dt><dd>{yearZodiac(lunar.y)}띠</dd></div>
          <div className={s.ganjiItem}><dt>세차</dt><dd>{yg.hangul}년<span className={s.ganjiHanja}>{yg.hanja}</span></dd></div>
          <div className={s.ganjiItem}><dt>월건</dt><dd>{mg.hangul}월<span className={s.ganjiHanja}>{mg.hanja}</span></dd></div>
          <div className={s.ganjiItem}><dt>일진</dt><dd>{dg.hangul}일<span className={s.ganjiHanja}>{dg.hanja}</span></dd></div>
        </dl>
        <p className={s.ganjiNote}>
          띠·세차는 설날에, 월건은 음력 초하루에 바뀝니다{lunar.isLeap ? ` — 윤달은 평달 ${lunar.m}월과 같은 월건으로 적습니다` : ''}.
          사주는 입춘·절기로 해와 달을 나눠 다를 수 있습니다.
        </p>
      </div>
    </ResultBand>
  )
}

/** 결과 공유 — 계산에 쓴 날짜(30일이 없는 달은 29일)를 링크에 담는다 */
function LunarShare({ dir, y, m, d, leap }: { dir: 's2l' | 'l2s'; y: number; m: number; d: number; leap: boolean }) {
  const share = useMemo(() => lunarShare({ dir, y, m, d, leap }), [dir, y, m, d, leap])
  return share ? <ShareResult {...share} path="/tools/date/lunar" fileName="youtil-lunar" /> : null
}

/** 음력 날짜(생일·기일)의 앞으로 10년 양력 날짜 — 오늘이 든 음력 해부터, 오늘 이후만.
 *  윤달 날짜는 같은 윤달이 있는 해만 윤달로, 다른 해는 평달로. 30일은 29일까지인 해에 29일로(lib/krLunar lunarAnniversaries). */
function Anniversaries({ m, d, isLeap, today }: { m: number; d: number; isLeap: boolean; today: string }) {
  const titleId = useId()
  const [ty, tm, td] = today.split('-').map(Number)
  const todayLunar = solarToLunar(ty, tm, td)
  if (!todayLunar) return null
  const todayUtc = Date.UTC(ty, tm - 1, td)
  // 앞 음력 해의 날짜는 모두 설날(오늘 이전) 전이라 오늘이 든 음력 해부터 본다. 그해 날짜가 지났으면 11번째 해까지
  const rows = lunarAnniversaries(m, d, isLeap, todayLunar.y, 11).filter((r) => utcOf(r.solar) >= todayUtc).slice(0, 10)
  if (rows.length === 0) return null
  const leapYears = rows.filter((r) => r.lunar.isLeap).map((r) => r.year)
  const clampedCount = rows.filter((r) => r.clamped).length
  const daysToNext = Math.round((utcOf(rows[0].solar) - todayUtc) / DAY_MS)
  const leapName = `윤${m}월`
  const foot: string[] = []
  if (isLeap) {
    foot.push(leapYears.length > 0
      ? `${leapName}은 이 가운데 ${leapYears.join('·')}년에만 있어 그해만 윤달로, 다른 해는 평달 ${m}월 같은 날로 계산했습니다.`
      : `이 가운데 ${leapName}이 있는 해가 없어 모두 평달 ${m}월 같은 날로 계산했습니다.`)
  }
  if (clampedCount > 0) foot.push(`그달이 29일까지인 해(${clampedCount}번)는 29일로 계산했습니다.`)
  if (foot.length > 0) foot.push(`${isLeap ? '윤달' : '30일'} 생일이나 기일을 어느 날 챙길지는 집안 관례를 따르세요.`)

  return (
    <section className={s.card} aria-labelledby={titleId}>
      <p className={s.annTitle} id={titleId}>음력 {isLeap ? '윤' : ''}{m}월 {d}일, 앞으로 {rows.length}년</p>
      <ol className={s.annList}>
        {rows.map((r, i) => {
          // 계산에 쓴 음력 날짜가 요청과 다르거나(평달·29일) 윤달일 때만 한 줄 — 까닭은 아래 안내에
          const note = isLeap
            ? `${r.lunar.isLeap ? leapName : `평달 ${m}월`} ${r.lunar.d}일${r.clamped ? ' — 30일이 없는 달' : ''}`
            : r.clamped ? `${m}월 ${r.lunar.d}일로 — 그해 ${m}월은 ${r.lunar.d}일까지` : ''
          return (
            <li key={r.year} className={s.annRow}>
              <span className={s.annDate}>{r.solar.y}년 {r.solar.m}월 {r.solar.d}일</span>
              <span className={s.annWd}>{WEEKDAYS_KO[weekdayOf(r.solar.y, r.solar.m, r.solar.d)]}요일</span>
              {i === 0 && <span className={s.annBadge}>{daysToNext === 0 ? '오늘' : `D-${daysToNext}`}</span>}
              {note && <span className={`${s.annNote} ${r.lunar.isLeap ? s.annNoteLeap : ''}`}>{note}</span>}
            </li>
          )
        })}
      </ol>
      {foot.length > 0 && <p className={s.annFoot}>{foot.join(' ')}</p>}
      {rows.length < 10 && (
        <p className={s.annFoot}>음력 자료가 {LUNAR_LAST_YEAR}년까지라 그 뒤는 계산하지 않습니다.</p>
      )}
    </section>
  )
}
