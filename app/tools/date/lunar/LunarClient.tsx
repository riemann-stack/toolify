'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import s from './lunar.module.css'
import {
  LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, WEEKDAYS_KO, leapMonth, lunarMonthDays, solarToLunar, lunarToSolar, yearGanji,
  yearZodiac as zodiacOf,
} from '@/lib/krLunar'

// 음력 자료·변환·간지는 lib/krLunar(한국천문연구원 기준 단일 소스, tests/golden/lunar.test.mts)
const LUNAR_BASE_YEAR = LUNAR_FIRST_YEAR
const ZODIAC_EMOJI = ['🐭','🐮','🐯','🐰','🐲','🐍','🐴','🐑','🐵','🐔','🐶','🐷']
const WEEKDAYS = WEEKDAYS_KO
const leapDays = (y: number) => lunarMonthDays(y, leapMonth(y), true)
const monthDays = (y: number, m: number) => lunarMonthDays(y, m)
const yearZodiac = (y: number) => ({ name: zodiacOf(y), emoji: ZODIAC_EMOJI[yearGanji(y).branch] })

// SSR/CSR 일치를 위해 빌드 시점 연도 고정값 사용 (연도가 바뀌어도 범위 내 기본값이면 충분)
const YEAR_DEFAULT = 2026
const YEARS = Array.from({ length: LUNAR_LAST_YEAR - LUNAR_BASE_YEAR + 1 }, (_, i) => LUNAR_BASE_YEAR + i) // 1900-2049
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

export default function LunarClient() {
  const [dir, setDir] = useState<'s2l' | 'l2s'>('s2l')
  const [year, setYear] = useState(YEAR_DEFAULT)
  const [month, setMonth] = useState(1)
  const [day, setDay] = useState(1)
  const [isLeap, setIsLeap] = useState(false)

  // 마운트 후 실제 현재 연도로 (빌드 연도와 다를 때만 의미) — hydration mismatch 방지 패턴
  useEffect(() => {
    const now = new Date().getFullYear()
    if (now >= LUNAR_BASE_YEAR && now <= LUNAR_LAST_YEAR) setYear(now)
  }, [])

  const daysInMonth = useMemo(() => {
    if (dir === 's2l') {
      return new Date(year, month, 0).getDate()
    }
    if (isLeap) return leapDays(year)
    return monthDays(year, month)
  }, [dir, year, month, isLeap])

  const leapForYear = useMemo(() => (dir === 'l2s' ? leapMonth(year) : 0), [dir, year])
  const canLeap = dir === 'l2s' && leapForYear !== 0 && leapForYear === month

  // 양력 1900년 1월은 31일(음력 1900/1/1)부터만 데이터 존재 — 1~30일은 선택지에서 제외
  const minDay = dir === 's2l' && year === 1900 && month === 1 ? 31 : 1
  // day 가 현재 월 범위를 벗어나면 보정
  const safeDay = Math.min(Math.max(day, minDay), daysInMonth)

  const result = useMemo(() => {
    try {
      if (dir === 's2l') {
        const r = solarToLunar(year, month, safeDay)
        if (!r) return { error: '1900년 1월 31일(음력 1900년 1월 1일)부터 2049년 12월 31일까지 지원합니다.' }
        const gz = yearGanji(r.y)
        const zd = yearZodiac(r.y)
        const wd = WEEKDAYS[new Date(year, month - 1, safeDay).getDay()]
        return {
          text: `음력 ${r.y}년 ${r.isLeap ? '윤' : ''}${r.m}월 ${r.d}일 (${wd})`,
          sub: `${r.y} / ${r.isLeap ? '윤' : ''}${r.m} / ${r.d}`,
          ganji: gz,
          zodiac: zd,
          year: r.y,
        }
      } else {
        const useLeap = canLeap && isLeap
        const r = lunarToSolar(year, month, safeDay, useLeap)
        if (!r) return { error: '유효하지 않은 음력 날짜입니다.' }
        const gz = yearGanji(year)
        const zd = yearZodiac(year)
        const yyyy = r.y
        const mm = String(r.m).padStart(2, '0')
        const dd = String(r.d).padStart(2, '0')
        const wd = WEEKDAYS[new Date(Date.UTC(r.y, r.m - 1, r.d)).getUTCDay()]
        return {
          text: `양력 ${yyyy}년 ${mm}월 ${dd}일 (${wd})`,
          sub: `${yyyy}-${mm}-${dd}`,
          ganji: gz,
          zodiac: zd,
          year,
        }
      }
    } catch {
      return { error: '변환 중 오류가 발생했습니다.' }
    }
  }, [dir, year, month, safeDay, canLeap, isLeap])

  return (
    <div className={s.wrap}>
      {/* 입력 카드 */}
      <div className={s.card}>
        <span className={s.cardLabel}>변환 방향</span>
        <div className={s.dirRow}>
          <button
            type="button" aria-pressed={dir === 's2l'}
            className={`${s.dirBtn} ${dir === 's2l' ? s.dirActive : ''}`}
            onClick={() => { setDir('s2l'); setIsLeap(false) }}
          >
            양력 → 음력
          </button>
          <button
            type="button" aria-pressed={dir === 'l2s'}
            className={`${s.dirBtn} ${dir === 'l2s' ? s.dirActive : ''}`}
            onClick={() => { setDir('l2s'); setIsLeap(false) }}
          >
            음력 → 양력
          </button>
        </div>

        <div className={s.selectRow}>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="연도" value={year}
              onChange={(e) => { setYear(Number(e.target.value)); setIsLeap(false) }}>
              {YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}
            </select>
            <span className={s.selectArrow} aria-hidden="true">▼</span>
          </div>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="월" value={month} onChange={(e) => { setMonth(Number(e.target.value)); setIsLeap(false) }}>
              {MONTHS.map((m) => <option key={m} value={m}>{m}월</option>)}
            </select>
            <span className={s.selectArrow} aria-hidden="true">▼</span>
          </div>
          <div className={s.selectWrap}>
            <select className={s.select} aria-label="일" value={safeDay} onChange={(e) => setDay(Number(e.target.value))}>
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
              id="leap"
              type="checkbox"
              className={s.leapCheck}
              checked={isLeap}
              onChange={(e) => setIsLeap(e.target.checked)}
            />
            <label htmlFor="leap" className={s.leapLabel}>
              <strong>{year}년 윤{leapForYear}월</strong>로 계산
            </label>
          </div>
        )}
      </div>

      {/* 결과 */}
      {'error' in result ? (
        <div className={s.errorBox} role="alert">{result.error}</div>
      ) : (
        <div className={`${s.resultCard} ui-receipt`}>
          {/* role=status는 날짜·간지 블록만 — 링크 목록까지 낭독되지 않게 */}
          <div role="status">
            <p className={s.resultLead}>변환 결과</p>
            <div className={s.resultDate}>{result.text}</div>
            <p className={s.resultSub}>
              <span aria-hidden="true">{result.zodiac.emoji}</span> <strong>{result.zodiac.name}띠</strong> · {result.ganji.hanja}({result.ganji.hangul})년
            </p>
          </div>

          <div className={s.linkRow}>
            <Link href="/tools/life/zodiac" className={s.linkBtn}>
              <span className={s.linkEmoji}>🐲</span>
              <span>띠·별자리 계산기</span>
            </Link>
            <Link href="/tools/date/age" className={s.linkBtn}>
              <span className={s.linkEmoji}>🎂</span>
              <span>만 나이 계산기</span>
            </Link>
            <Link href="/tools/date/dday" className={s.linkBtn}>
              <span className={s.linkEmoji}>📅</span>
              <span>D-day 계산기</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
