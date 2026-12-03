/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useEffect, useState, useMemo, useRef } from 'react'
import { todayStr } from '@/lib/date'
import s from './golf-handicap.module.css'
import {
  loadRounds, saveRounds, loadCourses, saveCourses, newId, dateToTs,
  calcHandicapIndex, getProgressPoints, analyzeProgress, downloadCsv,
  getUsedCount, handicapIndexFromDiffs, lowRoundAdjustment,
  calcDifferential, looksLike18HoleCr, NINE_HOLE_CR_MAX,
  parseRoundsCsv, importRounds, MAX_ROUNDS,
  TEE_LABEL, WEATHER_LABEL,
  type RoundRecord, type SavedCourse, type TeeColor, type Weather,
} from './golfHandicapUtils'
import ResultBand from '@/components/ResultBand'

/** 9홀↔18홀 전환 시 CR을 같이 환산 (18홀 CR을 9홀에 그대로 두면 디퍼런셜이 −50대로 무너짐) */
function convertCrForHoles(cr: string, to9: boolean): string {
  const n = parseFloat(cr)
  if (!(n > 0)) return cr
  if (to9 && n > NINE_HOLE_CR_MAX) return (n / 2).toFixed(1)
  if (!to9 && n <= NINE_HOLE_CR_MAX) return (n * 2).toFixed(1)
  return cr
}

/** WHS 표기 — 0 미만 지수는 '+'를 붙인 절댓값으로 보여 준다(-3.3 → +3.3). 계산에는 음수 원값을 그대로 쓴다 */
function fmtIndex(v: number): string {
  return v < 0 ? `+${Math.abs(v).toFixed(1)}` : v.toFixed(1)
}

function getGrade(index: number): { label: string; cls: string } {
  if (index < 0) return { label: '플러스 핸디캐퍼', cls: s.gradeScratch }
  if (index === 0) return { label: '스크래치', cls: s.gradeScratch }
  if (index < 10) return { label: '로우 핸디캐퍼', cls: s.gradeLow }
  if (index < 19) return { label: '미드 핸디캐퍼', cls: s.gradeMid }
  if (index < 29) return { label: '하이 핸디캐퍼', cls: s.gradeHigh }
  return { label: '맥스 핸디캐퍼', cls: s.gradeMax }
}

function getDiffClass(diff: number): string {
  if (diff <= 5) return s.diffGood
  if (diff <= 18) return s.diffMid
  return s.diffBad
}

type Round = {
  id: number
  gross: string
  cr: string
  sr: string
  holes: 18 | 9
}

// ── 샘플 데이터 ──
const SAMPLE_ROUNDS: Omit<Round, 'id'>[] = [
  { gross: '92', cr: '72.3', sr: '128', holes: 18 },
  { gross: '88', cr: '71.8', sr: '122', holes: 18 },
  { gross: '95', cr: '72.5', sr: '130', holes: 18 },
  { gross: '90', cr: '72.0', sr: '125', holes: 18 },
  { gross: '86', cr: '71.5', sr: '120', holes: 18 },
  { gross: '93', cr: '72.3', sr: '128', holes: 18 },
  { gross: '89', cr: '72.0', sr: '125', holes: 18 },
  { gross: '91', cr: '71.8', sr: '123', holes: 18 },
]

// 스태블포드 표준 예시 홀별 파 (파 72) — 실제 코스의 홀별 파·스트로크 인덱스와 다를 수 있음
const STABLEFORD_PARS = [4, 4, 3, 4, 5, 3, 4, 4, 5, 4, 3, 5, 4, 4, 3, 4, 5, 4]

// ── 탭 1: 핸디캡 지수 계산기 ──
function HandicapIndexTab({
  rounds,
  setRounds,
  onSetIndex,
}: {
  rounds: Round[]
  setRounds: (r: Round[]) => void
  onSetIndex: (idx: number) => void
}) {
  const addRound = () => {
    if (rounds.length >= 20) return
    const nextId = rounds.length ? Math.max(...rounds.map(r => r.id)) + 1 : 1
    setRounds([...rounds, { id: nextId, gross: '', cr: '72.0', sr: '113', holes: 18 }])
  }

  const removeRound = (id: number) => {
    setRounds(rounds.filter(r => r.id !== id))
  }

  const updateRound = (id: number, field: keyof Round, value: string | number) => {
    setRounds(rounds.map(r => r.id === id ? { ...r, [field]: value } : r))
  }

  // 홀 수를 바꾸면 CR도 9홀/18홀 값으로 환산
  const setHoles = (id: number, holes: 18 | 9) => {
    setRounds(rounds.map(r => r.id === id && r.holes !== holes ? { ...r, holes, cr: convertCrForHoles(r.cr, holes === 9) } : r))
  }

  const loadSample = () => {
    setRounds(SAMPLE_ROUNDS.map((r, i) => ({ ...r, id: i + 1 })))
  }

  const clearAll = () => {
    setRounds([])
  }

  // 디퍼런셜 계산
  const roundsWithDiff = useMemo(() => {
    return rounds.map(r => {
      // 9홀은 18홀로 환산 (단순 2배 근사) — '내 기록' 탭과 같은 함수 사용
      const diff = calcDifferential(parseFloat(r.gross), parseFloat(r.cr), parseFloat(r.sr), r.holes === 9)
      return { ...r, diff: Number.isFinite(diff) ? diff : null }
    })
  }, [rounds])

  const validRounds = roundsWithDiff.filter(r => r.diff !== null)
  const usedCount = getUsedCount(validRounds.length)

  // 최저 N개 선택
  const usedIds = useMemo(() => {
    if (usedCount === 0) return new Set<number>()
    const sorted = [...validRounds].sort((a, b) => (a.diff as number) - (b.diff as number))
    return new Set(sorted.slice(0, usedCount).map(r => r.id))
  }, [validRounds, usedCount])

  const handicapIndex = useMemo(() => {
    return handicapIndexFromDiffs(validRounds.map(r => r.diff as number))
  }, [validRounds])

  const grade = handicapIndex !== null ? getGrade(handicapIndex) : null

  return (
    <div className={s.section}>
      {/* 히어로 결과 */}
      <div role="status">
        {handicapIndex !== null && grade && (
          <ResultBand>
            <div className={`${s.hero} ui-receipt`}>
              <div className={s.heroLeft}>
                <div className={s.heroLabel}>Handicap Index</div>
                <div className={s.heroNum}><RollingNumber value={fmtIndex(handicapIndex)} /></div>
                <div className={s.heroSub}>
                  {validRounds.length}라운드 중 최저 {usedCount}개 평균
                  {lowRoundAdjustment(validRounds.length) !== 0 ? ` ${lowRoundAdjustment(validRounds.length).toFixed(1)} 보정` : ''} (WHS)
                </div>
              </div>
              <div className={s.heroRight}>
                <span className={`${s.gradeBadge} ${grade.cls}`}>{grade.label}</span>
              </div>
            </div>
          </ResultBand>
        )}
      </div>

      {/* 라운드 입력 */}
      <div className={s.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span className={s.cardLabel} style={{ margin: 0 }}>라운드 기록 ({rounds.length}/20)</span>
          <span style={{ fontSize: '13px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>
            사용 {validRounds.length > 0 ? usedCount : 0}개
          </span>
        </div>

        <div className={s.roundList}>
          {roundsWithDiff.map((r, idx) => {
            const isUsed = usedIds.has(r.id)
            return (
              <div key={r.id} className={`${s.roundRow} ${isUsed ? s.roundRowUsed : ''}`}>
                <div className={s.roundNum}>#{idx + 1}</div>

                <div>
                  <label className={s.roundInputLabel} htmlFor={`gh-r${r.id}-gross`}>그로스</label>
                  <input id={`gh-r${r.id}-gross`}
                    type="number" inputMode="numeric" className={s.roundInput}
                    aria-label={`${idx + 1}번 라운드 그로스 스코어`}
                    value={r.gross} onChange={e => updateRound(r.id, 'gross', e.target.value)}
                    placeholder="92"
                  />
                </div>

                <div>
                  <label className={s.roundInputLabel} htmlFor={`gh-r${r.id}-cr`}>{r.holes === 9 ? '9홀 CR' : '코스 레이팅'}</label>
                  <input id={`gh-r${r.id}-cr`}
                    type="number" inputMode="decimal" step="0.1" className={s.roundInput}
                    aria-label={`${idx + 1}번 라운드 ${r.holes === 9 ? '9홀 ' : ''}코스 레이팅`}
                    value={r.cr} onChange={e => updateRound(r.id, 'cr', e.target.value)}
                    placeholder={r.holes === 9 ? '36.0' : '72.0'}
                  />
                </div>

                <div>
                  <label className={s.roundInputLabel} htmlFor={`gh-r${r.id}-sr`}>슬로프</label>
                  <input id={`gh-r${r.id}-sr`}
                    type="number" inputMode="numeric" className={s.roundInput}
                    aria-label={`${idx + 1}번 라운드 슬로프 레이팅`}
                    value={r.sr} onChange={e => updateRound(r.id, 'sr', e.target.value)}
                    placeholder="113"
                  />
                </div>

                <button type="button" className={s.roundDelete} onClick={() => removeRound(r.id)} aria-label={`${idx + 1}번 라운드 삭제`}>×</button>

                <div style={{ gridColumn: '1 / -1' }} className={s.roundMeta}>
                  <div className={s.holeToggle}>
                    <button type="button" aria-pressed={r.holes === 18}
                      className={`${s.holeBtn} ${r.holes === 18 ? s.holeBtnActive : ''}`}
                      onClick={() => setHoles(r.id, 18)}
                    >18홀</button>
                    <button type="button" aria-pressed={r.holes === 9}
                      className={`${s.holeBtn} ${r.holes === 9 ? s.holeBtnActive : ''}`}
                      onClick={() => setHoles(r.id, 9)}
                    >9홀</button>
                  </div>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>디퍼런셜</span>
                  <span className={`${s.roundDiff} ${r.diff !== null ? getDiffClass(r.diff) : ''}`}>
                    {r.diff !== null ? r.diff.toFixed(1) : '—'}
                  </span>
                  {looksLike18HoleCr(parseFloat(r.cr), r.holes === 9) && (
                    <span style={{ fontSize: '13px', color: 'var(--warning)' }}>18홀 CR로 보고 계산</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className={s.actionRow}>
          <button className={s.addBtn} onClick={addRound} disabled={rounds.length >= 20}>
            + 라운드 추가
          </button>
          {rounds.length === 0 ? (
            <button className={s.sampleBtn} onClick={loadSample}>샘플 8라운드 불러오기</button>
          ) : (
            <button className={s.sampleBtn} onClick={clearAll}>전체 삭제</button>
          )}
        </div>

        {rounds.length > 0 && rounds.length < 3 && (
          <p style={{ fontSize: '14px', color: 'var(--warning)', marginTop: '10px', textAlign: 'center' }}>
            핸디캡 지수 계산에는 최소 3라운드가 필요합니다. ({3 - rounds.length}라운드 더 입력)
          </p>
        )}
      </div>

      {handicapIndex !== null && (
        <button
          type="button"
          onClick={() => onSetIndex(handicapIndex)}
          style={{
            background: 'var(--bg2)', border: '1px solid var(--accent)',
            borderRadius: '10px', padding: '12px', color: 'var(--accent-ink)',
            fontSize: '15px', fontFamily: 'var(--font-sans)', cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          이 지수를 탭 2(코스 핸디캡)에 적용 →
        </button>
      )}
    </div>
  )
}

// ── 탭 2: 코스 핸디캡 계산기 ──
const COURSE_PRESETS = [
  { name: '표준 코스', cr: '72.0', sr: '113', par: '72' },
  { name: '어려운 코스', cr: '74.5', sr: '130', par: '72' },
  { name: '쉬운 코스', cr: '70.2', sr: '105', par: '72' },
]

function CourseHandicapTab({
  indexValue,
  setIndexValue,
}: {
  indexValue: string
  setIndexValue: (v: string) => void
}) {
  const [sr, setSr] = useState('125')
  const [cr, setCr] = useState('72.3')
  const [par, setPar] = useState('72')
  const [gross, setGross] = useState('')

  const idx = parseFloat(indexValue)
  const srN = parseFloat(sr)
  const crN = parseFloat(cr)
  const parN = parseFloat(par)

  // 반올림 전 코스 핸디캡 — WHS 2024 개정: 플레잉 핸디캡은 이 값에 허용률을 곱한 뒤 한 번만 반올림
  const courseHandicapRaw = useMemo(() => {
    if (!Number.isFinite(idx)) return null
    if (!srN || !crN || !parN) return null
    return idx * (srN / 113) + (crN - parN)
  }, [idx, srN, crN, parN])

  const courseHandicap = courseHandicapRaw === null ? null : Math.round(courseHandicapRaw)

  const playingHandicap = useMemo(() => {
    if (courseHandicapRaw === null) return null
    return Math.round(courseHandicapRaw * 0.95)
  }, [courseHandicapRaw])

  const grossN = parseFloat(gross)
  const netScore = useMemo(() => {
    if (!grossN || courseHandicap === null) return null
    return grossN - courseHandicap
  }, [grossN, courseHandicap])

  const applyPreset = (p: typeof COURSE_PRESETS[number]) => {
    setCr(p.cr); setSr(p.sr); setPar(p.par)
  }

  const activePreset = COURSE_PRESETS.findIndex(p => p.cr === cr && p.sr === sr && p.par === par)

  return (
    <div className={s.section}>
      <div className={s.card}>
        <label className={s.cardLabel} htmlFor="golf-handicap-index">핸디캡 지수</label>
        <div className={s.inputRow}>
          <input id="golf-handicap-index"
            type="number" inputMode="decimal" step="0.1"
            className={s.bigInput}
            value={indexValue} onChange={e => setIndexValue(e.target.value)}
            placeholder="12.5"
          />
          <span className={s.inputUnit}>HI</span>
        </div>

        {/* 핸디캡 지수·코스 정보를 한 카드로(구분선) */}
        <div className={s.sec}>
        <span className={s.cardLabel}>코스 정보</span>
        <div className={s.presetRow}>
          {COURSE_PRESETS.map((p, i) => (
            <button
              key={p.name} type="button" aria-pressed={activePreset === i}
              className={`${s.presetBtn} ${activePreset === i ? s.presetActive : ''}`}
              onClick={() => applyPreset(p)}
            >{p.name}</button>
          ))}
        </div>

        <div className={s.grid2}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-cr">코스 레이팅 (CR)</label>
            <input id="golf-handicap-cr"
              type="number" inputMode="decimal" step="0.1"
              className={s.bigInput}
              value={cr} onChange={e => setCr(e.target.value)}
            />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f2">슬로프 레이팅</label>
            <input id="golf-handicap-f2"
              type="number" inputMode="numeric"
              className={s.bigInput}
              value={sr} onChange={e => setSr(e.target.value)}
            />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-par">파 (Par)</label>
            <input id="golf-handicap-par"
              type="number" inputMode="numeric"
              className={s.bigInput}
              value={par} onChange={e => setPar(e.target.value)}
            />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f4">그로스 스코어 (선택)</label>
            <input id="golf-handicap-f4"
              type="number" inputMode="numeric"
              className={s.bigInput}
              value={gross} onChange={e => setGross(e.target.value)}
              placeholder="-"
            />
          </div>
        </div>
        </div>
      </div>

      {courseHandicap !== null && (
        <div className={s.resultGrid} role="status">
          <div className={s.resultCard}>
            <div className={s.resultTitle}>코스 핸디캡</div>
            <div className={s.resultNum}>{courseHandicap}</div>
            <div className={s.resultUnit}>strokes</div>
          </div>
          <div className={s.resultCard}>
            <div className={s.resultTitle}>플레잉 핸디캡<br/>(×0.95)</div>
            <div className={s.resultNum}>{playingHandicap}</div>
            <div className={s.resultUnit}>strokes</div>
          </div>
          <div className={s.resultCard}>
            <div className={s.resultTitle}>네트 스코어<br/>(그로스 − CH)</div>
            <div className={s.resultNum}>{netScore !== null ? netScore : '—'}</div>
            <div className={s.resultUnit}>{netScore !== null ? (netScore < parN ? `${parN - netScore}언더` : netScore > parN ? `${netScore - parN}오버` : '이븐') : 'gross 입력'}</div>
          </div>
        </div>
      )}

      <div className={s.infoBox}>
        <strong style={{ color: 'var(--text)' }}>공식</strong><br/>
        코스 핸디캡 = 핸디캡지수 × (슬로프 ÷ 113) + (코스레이팅 − 파)<br/>
        플레잉 핸디캡 = 반올림 전 코스 핸디캡 × 0.95 (스트로크 플레이 기준, WHS 2024 — 마지막에 한 번만 반올림)
      </div>
    </div>
  )
}

// ── 탭 3: 네트 스코어 & 스태블포드 ──
function ScoreTab({ courseHandicap, setCourseHandicap }: { courseHandicap: string; setCourseHandicap: (v: string) => void }) {
  const [mode, setMode] = useState<'stroke' | 'stable'>('stroke')
  const [totalGross, setTotalGross] = useState('')
  const [parTotal, setParTotal] = useState('72')

  // 홀별 (스태블포드)
  const [holes, setHoles] = useState<string[]>(Array(18).fill(''))
  const holePars = STABLEFORD_PARS

  const ch = parseInt(courseHandicap)
  const grossN = parseFloat(totalGross)
  const parN = parseFloat(parTotal)

  const netScore = useMemo(() => {
    if (!grossN || isNaN(ch)) return null
    return grossN - ch
  }, [grossN, ch])

  // 홀별 핸디캡 스트로크 분배 (코스핸디캡 만큼 홀 순서대로 1스트로크씩 — 실제는 스트로크 인덱스順)
  const holeStrokes = useMemo(() => {
    if (isNaN(ch) || ch <= 0) return Array(18).fill(0)
    // 18홀씩 한 바퀴 돌며 1타씩 나누는 것과 같은 닫힌 식 — 큰 입력에도 루프가 입력값만큼 돌지 않음(탭 멈춤 방지)
    return Array.from({ length: 18 }, (_, i) => Math.floor(ch / 18) + (i < ch % 18 ? 1 : 0))
  }, [ch])

  const stablefordPoints = useMemo(() => {
    return holes.map((scoreStr, i) => {
      const score = parseInt(scoreStr)
      if (!score) return null
      const par = holePars[i]
      const netHole = score - holeStrokes[i]
      const diff = netHole - par
      let pts = 0
      if (diff <= -3) pts = 5
      else if (diff === -2) pts = 4
      else if (diff === -1) pts = 3
      else if (diff === 0) pts = 2
      else if (diff === 1) pts = 1
      else pts = 0
      return pts
    })
  }, [holes, holeStrokes, holePars])

  const stableTotal = stablefordPoints.reduce((sum: number, p) => p !== null ? sum + p : sum, 0)
  const stableFilled = stablefordPoints.filter(p => p !== null).length

  const pointCls = (p: number) => {
    if (p >= 4) return s.pointEagle
    if (p === 3) return s.pointBirdie
    if (p === 2) return s.pointPar
    if (p === 1) return s.pointBogey
    return s.pointZero
  }

  return (
    <div className={s.section}>
      <div className={s.card}>
        <span className={s.cardLabel}>계산 방식</span>
        <div className={s.modeRow}>
          <button type="button" aria-pressed={mode === 'stroke'} className={`${s.modeBtn} ${mode === 'stroke' ? s.modeActive : ''}`} onClick={() => setMode('stroke')}>
            스트로크 플레이
          </button>
          <button type="button" aria-pressed={mode === 'stable'} className={`${s.modeBtn} ${mode === 'stable' ? s.modeActive : ''}`} onClick={() => setMode('stable')}>
            스태블포드
          </button>
        </div>

        <div className={s.grid2} style={{ marginBottom: mode === 'stroke' ? 0 : '12px' }}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f5">코스 핸디캡</label>
            <input id="golf-handicap-f5"
              type="number" inputMode="numeric"
              className={s.bigInput}
              value={courseHandicap} onChange={e => setCourseHandicap(e.target.value)}
              placeholder="14"
            />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-score-par">파 (Par)</label>
            <input id="golf-handicap-score-par"
              type="number" inputMode="numeric"
              className={s.bigInput}
              value={parTotal} onChange={e => setParTotal(e.target.value)}
            />
          </div>
        </div>

        {/* 스트로크 플레이: 그로스 스코어도 같은 카드의 구역으로 */}
        {mode === 'stroke' && (
          <div className={s.sec}>
            <label className={s.cardLabel} htmlFor="golf-handicap-score-gross">그로스 스코어 (18홀 총 타수)</label>
            <div className={s.inputRow}>
              <input id="golf-handicap-score-gross"
                type="number" inputMode="numeric"
                className={s.bigInput}
                value={totalGross} onChange={e => setTotalGross(e.target.value)}
                placeholder="92"
              />
              <span className={s.inputUnit}>strokes</span>
            </div>
          </div>
        )}
      </div>

      {mode === 'stroke' && (
        <>
          {netScore !== null && (
            <div className={s.resultGrid}>
              <div className={s.resultCard}>
                <div className={s.resultTitle}>그로스</div>
                <div className={s.resultNum}>{grossN}</div>
                <div className={s.resultUnit}>{grossN > parN ? `+${grossN - parN}` : grossN < parN ? `${grossN - parN}` : 'E'}</div>
              </div>
              <div className={s.resultCard}>
                <div className={s.resultTitle}>네트 스코어</div>
                <div className={s.resultNum}>{netScore}</div>
                <div className={s.resultUnit}>{netScore > parN ? `+${netScore - parN}` : netScore < parN ? `${netScore - parN}` : 'E'}</div>
              </div>
              <div className={s.resultCard}>
                <div className={s.resultTitle}>파 대비</div>
                <div className={s.resultNum} style={{
                  color: netScore < parN ? 'var(--success)' : netScore > parN ? 'var(--danger)' : 'var(--accent-ink)',
                }}>
                  {netScore === parN ? '이븐' : netScore < parN ? `${parN - netScore}↓` : `${netScore - parN}↑`}
                </div>
                <div className={s.resultUnit}>net vs par</div>
              </div>
            </div>
          )}
        </>
      )}

      {mode === 'stable' && (
        <>
          <div className={s.infoBox}>
            홀별 파는 <strong>표준 예시(파 72)</strong>이고, 핸디캡 스트로크는 1번 홀부터 순서대로 배분합니다. 실제 스태블포드는 코스의 홀별 파·<strong>스트로크 인덱스(난이도 순서)</strong>를 따르므로 결과가 다를 수 있어요.
          </div>
          <div className={s.card}>
            <span className={s.cardLabel}>홀별 스코어 (Out · 1~9홀)</span>
            <div className={s.holeGrid}>
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className={s.holeCell}>
                  <span className={s.holeLabel}>#{i + 1}</span>
                  <input
                    type="number" inputMode="numeric" className={s.holeScore}
                    aria-label={`${i + 1}번 홀 스코어`}
                    value={holes[i]}
                    onChange={e => {
                      const n = [...holes]; n[i] = e.target.value; setHoles(n)
                    }}
                    placeholder={`P${holePars[i]}`}
                  />
                  {stablefordPoints[i] !== null && (
                    <span className={`${s.holePoint} ${pointCls(stablefordPoints[i] as number)}`}>
                      {stablefordPoints[i]}pt
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>홀별 스코어 (In · 10~18홀)</span>
            <div className={s.holeGrid}>
              {Array.from({ length: 9 }, (_, i) => {
                const idx = i + 9
                return (
                  <div key={idx} className={s.holeCell}>
                    <span className={s.holeLabel}>#{idx + 1}</span>
                    <input
                      type="number" inputMode="numeric" className={s.holeScore}
                      aria-label={`${idx + 1}번 홀 스코어`}
                      value={holes[idx]}
                      onChange={e => {
                        const n = [...holes]; n[idx] = e.target.value; setHoles(n)
                      }}
                      placeholder={`P${holePars[idx]}`}
                    />
                    {stablefordPoints[idx] !== null && (
                      <span className={`${s.holePoint} ${pointCls(stablefordPoints[idx] as number)}`}>
                        {stablefordPoints[idx]}pt
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {stableFilled > 0 && (
            <div className={`${s.stableTotal} ui-receipt`}>
              <div>
                <div className={s.stableTotalLabel}>스태블포드 총점</div>
                <div style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '2px' }}>
                  {stableFilled}홀 입력 · 코스 핸디캡 {isNaN(ch) ? 0 : ch}타 분배
                </div>
              </div>
              <div className={s.stableTotalNum}><RollingNumber value={String(stableTotal)} />pt</div>
            </div>
          )}

          <div className={s.infoBox}>
            <strong style={{ color: 'var(--text)' }}>스태블포드 포인트</strong><br/>
            더블이글(−3) 5pt · 이글(−2) 4pt · 버디(−1) 3pt · 파 2pt · 보기(+1) 1pt · 더블 이상 0pt<br/>
            각 홀 네트 스코어 = 홀 스코어 − 홀 분배 스트로크
          </div>
        </>
      )}
    </div>
  )
}

// ── 메인 ──
export default function GolfHandicapClient() {
  const [tab, setTab] = useState<'index' | 'course' | 'score' | 'records'>('index')
  const [rounds, setRounds] = useState<Round[]>([])
  const [indexValue, setIndexValue] = useState('12.5')
  const [courseHandicap, setCourseHandicap] = useState('14')

  return (
    <div className={s.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="safety"
        related={[
          { href: '/tools/sports/race-predictor', label: '마라톤 예측' },
          { href: '/tools/sports/pace', label: '러닝 페이스' },
          { href: '/tools/sports/one-rm', label: '1RM 계산기' }
        ]}
      >
        WHS(세계 핸디캡 시스템) 기준 <strong>비공식 산출</strong>이며, 공식 핸디캡 인덱스는 대한골프협회(KGA)·소속 클럽을 통해 확인하세요.
      </Disclaimer>

      <div className={s.tabs4} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'index'} className={`${s.tab} ${tab === 'index' ? s.tabActive : ''}`} onClick={() => setTab('index')}>
          핸디캡 지수
        </button>
        <button type="button" role="tab" aria-selected={tab === 'course'} className={`${s.tab} ${tab === 'course' ? s.tabActive : ''}`} onClick={() => setTab('course')}>
          코스 핸디캡
        </button>
        <button type="button" role="tab" aria-selected={tab === 'score'} className={`${s.tab} ${tab === 'score' ? s.tabActive : ''}`} onClick={() => setTab('score')}>
          네트·스태블포드
        </button>
        <button type="button" role="tab" aria-selected={tab === 'records'} className={`${s.tab} ${tab === 'records' ? s.tabActive : ''}`} onClick={() => setTab('records')}>
          내 기록
        </button>
      </div>

      {tab === 'index' && (
        <HandicapIndexTab
          rounds={rounds}
          setRounds={setRounds}
          onSetIndex={(v) => { setIndexValue(v.toFixed(1)); setTab('course') }}
        />
      )}
      {tab === 'course' && (
        <CourseHandicapTab
          indexValue={indexValue}
          setIndexValue={setIndexValue}
        />
      )}
      {tab === 'score' && (
        <ScoreTab
          courseHandicap={courseHandicap}
          setCourseHandicap={setCourseHandicap}
        />
      )}
      {tab === 'records' && <RecordsTab />}
    </div>
  )
}

/* ──────────────────────── 내 기록 탭 (NEW) ──────────────────────── */
function RecordsTab() {
  const [records, setRecords] = useState<RoundRecord[]>([])
  const [courses, setCourses] = useState<SavedCourse[]>([])
  const [hydrated, setHydrated] = useState(false)

  // 라운드 입력 폼
  const [date, setDate] = useState(todayStr())
  const [courseSelect, setCourseSelect] = useState<string>('')
  const [courseInput, setCourseInput] = useState('')
  const [tee, setTee] = useState<TeeColor>('white')
  const [cr, setCr] = useState('72.0')
  const [slope, setSlope] = useState('124')
  const [par, setPar] = useState('72')
  const [grossScore, setGrossScore] = useState('')
  const [is9Holes, setIs9Holes] = useState(false)
  const [weather, setWeather] = useState<Weather>('')
  const [notes, setNotes] = useState('')

  // 골프장 저장 폼
  const [newCourseName, setNewCourseName] = useState('')

  useEffect(() => {
    setRecords(loadRounds())
    setCourses(loadCourses())
    setHydrated(true)
  }, [])

  const stats = useMemo(() => analyzeProgress(records), [records])
  const points = useMemo(() => getProgressPoints(records), [records])

  const handleAddRound = () => {
    const grossN = parseFloat(grossScore); const crN = parseFloat(cr)
    const slopeN = parseFloat(slope); const parN = parseFloat(par)
    if (!grossN || !crN || !slopeN || !parN) return
    // 날짜 칸을 비우면 ts가 NaN이 되어 정렬·추이 차트가 깨지므로 오늘로 대체
    const roundDate = Number.isFinite(dateToTs(date)) ? date : todayStr()
    const r: RoundRecord = {
      id: newId(),
      date: roundDate,
      ts: dateToTs(roundDate),
      course: courseInput.trim() || (courseSelect ? courses.find(c => c.id === courseSelect)?.name : undefined),
      tee, cr: crN, slope: slopeN, par: parN,
      grossScore: grossN,
      is9Holes,
      weather: weather || undefined,
      notes: notes.trim() || undefined,
    }
    const updated = [r, ...records]
    setRecords(updated); saveRounds(updated)
    // 폼 리셋 (날짜·코스 정보는 유지)
    setGrossScore(''); setNotes(''); setWeather(''); setDate(roundDate)
  }

  const [importMsg, setImportMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const handleImportCsv = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = parseRoundsCsv(await file.text())
      if (!parsed) { setImportMsg('이 도구에서 내보낸 CSV 형식이 아니에요.'); return }
      const { next, added, kept, dropped } = importRounds(records, parsed.rounds)
      setRecords(next); saveRounds(next)
      const dup = parsed.rounds.length - added
      setImportMsg(`${kept}개 라운드를 가져왔어요${dup > 0 ? ` (중복 ${dup}개 제외)` : ''}${parsed.skipped > 0 ? ` · 형식 오류 ${parsed.skipped}행 건너뜀` : ''}${dropped > 0 ? ` · 최근 ${MAX_ROUNDS}개만 보관해 오래된 라운드 ${dropped}개는 목록에서 빠졌어요` : ''}.`)
    } catch {
      setImportMsg('파일을 읽지 못했어요.')
    }
  }
  const importControl = (
    <>
      <button type="button" className={s.smallActionBtn} onClick={() => fileRef.current?.click()}>
        CSV 가져오기
      </button>
      <input ref={fileRef} type="file" accept=".csv,text/csv" hidden aria-label="라운드 CSV 파일 선택"
        onChange={e => { void handleImportCsv(e.target.files?.[0]); e.target.value = '' }} />
    </>
  )

  const handleDeleteRound = (id: string) => {
    const updated = records.filter(r => r.id !== id)
    setRecords(updated); saveRounds(updated)
  }

  const handleClearAll = () => {
    if (!confirm('모든 라운드 기록을 삭제하시겠습니까? 복구 불가.')) return
    setRecords([]); saveRounds([])
  }

  const handleApplyCourse = (c: SavedCourse) => {
    const teeData = c.tees.find(t => t.name === tee) || c.tees[0]
    if (teeData) {
      setCr(String(teeData.cr))
      setSlope(String(teeData.slope))
      setPar(String(teeData.par))
      setTee(teeData.name)
    }
    setCourseSelect(c.id)
    setCourseInput(c.name)
    // 마지막 사용일 갱신
    const updated = courses.map(x => x.id === c.id ? { ...x, lastUsed: todayStr() } : x)
    setCourses(updated); saveCourses(updated)
  }

  const handleSaveCourse = () => {
    if (!newCourseName.trim()) return
    const newCourse: SavedCourse = {
      id: newId(),
      name: newCourseName.trim(),
      tees: [{ name: tee, cr: parseFloat(cr), slope: parseFloat(slope), par: parseFloat(par) }],
      lastUsed: todayStr(),
    }
    const updated = [newCourse, ...courses]
    setCourses(updated); saveCourses(updated)
    setNewCourseName('')
  }

  const handleDeleteCourse = (id: string) => {
    const updated = courses.filter(c => c.id !== id)
    setCourses(updated); saveCourses(updated)
  }

  const currentIndex = useMemo(() => calcHandicapIndex(records), [records])

  if (!hydrated) return null

  return (
    <div className={s.section}>
      {/* 핸디캡 추이 차트 */}
      {points.length >= 2 && (
        <div className={s.card}>
          <span className={s.cardLabel}>발전 추이 ({records.length}라운드)</span>
          <ProgressChart points={points} />
          {stats.startIndex !== null && stats.currentIndex !== null && (
            <div className={s.chartStats}>
              <div>
                <span className={s.statLabel}>시작 핸디캡</span>
                <span className={s.statValue}>{fmtIndex(stats.startIndex)}</span>
              </div>
              <div>
                <span className={s.statLabel}>현재 핸디캡</span>
                <span className={s.statValue} style={{ color: 'var(--accent-ink)' }}>
                  {fmtIndex(stats.currentIndex)}
                </span>
              </div>
              <div>
                <span className={s.statLabel}>변화</span>
                <span className={s.statValue} style={{
                  color: (stats.change ?? 0) <= 0 ? 'var(--success)' : 'var(--warning)',
                }}>
                  {stats.change !== null ? `${stats.change > 0 ? '+' : ''}${stats.change.toFixed(1)}` : '—'}
                </span>
              </div>
              <div>
                <span className={s.statLabel}>월 평균</span>
                <span className={s.statValue}>{stats.monthlyAvg}회</span>
              </div>
            </div>
          )}
          {stats.bestDifferential !== null && (
            <p className={s.bestRound}>
              최고 라운드: {stats.bestRoundDate} (디퍼런셜 {stats.bestDifferential.toFixed(1)})
            </p>
          )}
          <p className={s.encourageHint}>
            꾸준한 발전이 가장 중요. 핸디캡은 결과, 즐거움이 본질. 부상 시 즉시 휴식·코치 상담.
          </p>
        </div>
      )}

      {/* 현재 핸디캡 (없으면 안내) */}
      {currentIndex !== null && (
        <div className={`${s.hero} ui-receipt`}>
          <div className={s.heroLeft}>
            <div className={s.heroLabel}>현재 핸디캡 지수 (저장된 {records.length}라운드 기준)</div>
            <div className={s.heroNum}><RollingNumber value={fmtIndex(currentIndex)} /></div>
          </div>
        </div>
      )}

      {/* 새 라운드 추가 */}
      <div className={s.card}>
        <span className={s.cardLabel}>새 라운드 추가</span>

        {courses.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f6">저장된 골프장 빠른 선택</label>
            <select id="golf-handicap-f6"
              className={s.bigInput}
              value={courseSelect}
              onChange={e => {
                const c = courses.find(x => x.id === e.target.value)
                if (c) handleApplyCourse(c)
                else setCourseSelect('')
              }}>
              <option value="">— 직접 입력 —</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} (CR {c.tees[0]?.cr} / Slope {c.tees[0]?.slope})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={s.grid2}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-date">날짜</label>
            <input id="golf-handicap-date" type="date" className={s.bigInput}
              value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f8">골프장 (선택)</label>
            <input id="golf-handicap-f8" type="text" className={s.bigInput}
              value={courseInput}
              onChange={e => setCourseInput(e.target.value)}
              placeholder="스카이힐 청주" maxLength={40} />
          </div>
        </div>

        <div className={s.grid2} style={{ marginTop: 10 }}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f9">티</label>
            <select id="golf-handicap-f9" className={s.bigInput} value={tee}
              onChange={e => setTee(e.target.value as TeeColor)}>
              {(Object.keys(TEE_LABEL) as TeeColor[]).map(t => (
                <option key={t} value={t}>{TEE_LABEL[t]}</option>
              ))}
            </select>
          </div>
          <div>
            <span className={s.fieldLabel}>홀</span>
            <div className={s.holeToggle} role="group" aria-label="홀 수">
              <button type="button" aria-pressed={!is9Holes} className={`${s.holeBtn} ${!is9Holes ? s.holeBtnActive : ''}`}
                onClick={() => { if (is9Holes) { setIs9Holes(false); setCr(v => convertCrForHoles(v, false)) } }}>18홀</button>
              <button type="button" aria-pressed={is9Holes} className={`${s.holeBtn} ${is9Holes ? s.holeBtnActive : ''}`}
                onClick={() => { if (!is9Holes) { setIs9Holes(true); setCr(v => convertCrForHoles(v, true)) } }}>9홀</button>
            </div>
          </div>
        </div>

        <div className={s.grid2} style={{ marginTop: 10 }}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-cr-2">{is9Holes ? '9홀 코스 레이팅 (CR)' : '코스 레이팅 (CR)'}</label>
            <input id="golf-handicap-cr-2" type="text" inputMode="decimal" className={s.bigInput}
              value={cr} onChange={e => setCr(e.target.value.replace(/[^0-9.]/g, ''))}
              placeholder={is9Holes ? '36.0' : '72.0'} />
            {looksLike18HoleCr(parseFloat(cr), is9Holes) && (
              <p className={s.helperText} style={{ color: 'var(--warning)', marginTop: 4 }}>18홀 CR로 보여 그대로 계산합니다. 9홀 CR이 있으면 그 값을 넣으세요.</p>
            )}
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f11">슬로프</label>
            <input id="golf-handicap-f11" type="text" inputMode="numeric" className={s.bigInput}
              value={slope} onChange={e => setSlope(e.target.value.replace(/[^0-9]/g, ''))} />
          </div>
        </div>

        <div className={s.grid2} style={{ marginTop: 10 }}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f12">파</label>
            <input id="golf-handicap-f12" type="text" inputMode="numeric" className={s.bigInput}
              value={par} onChange={e => setPar(e.target.value.replace(/[^0-9]/g, ''))} />
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f13">그로스 스코어 *</label>
            <input id="golf-handicap-f13" type="text" inputMode="numeric" className={s.bigInput}
              value={grossScore}
              onChange={e => setGrossScore(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="92" />
          </div>
        </div>

        <div className={s.grid2} style={{ marginTop: 10 }}>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-f14">날씨 (선택)</label>
            <select id="golf-handicap-f14" className={s.bigInput} value={weather}
              onChange={e => setWeather(e.target.value as Weather)}>
              {(Object.keys(WEATHER_LABEL) as Weather[]).map(w => (
                <option key={w} value={w}>{WEATHER_LABEL[w]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="golf-handicap-notes">메모 (선택)</label>
            <input id="golf-handicap-notes" type="text" className={s.bigInput}
              value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="컨디션·동반자 등" maxLength={60} />
          </div>
        </div>

        <button type="button" className={s.bigSaveBtn} onClick={handleAddRound}>
          라운드 저장
        </button>
      </div>

      {/* 골프장 저장 */}
      <div className={s.card}>
        <span className={s.cardLabel}>자주 가는 골프장 저장</span>
        <p className={s.helperText} style={{ marginBottom: 10 }}>
          위 입력한 CR·슬로프·파·티 값을 골프장 이름과 함께 저장. 다음 라운드 입력 시 한 번의 선택으로 자동 입력됩니다.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="text" className={s.bigInput} aria-label="저장할 골프장 이름"
            placeholder="골프장 이름 (예: 스카이힐 청주)"
            value={newCourseName}
            onChange={e => setNewCourseName(e.target.value)}
            maxLength={40} style={{ flex: 1 }} />
          <button type="button" className={s.smallSaveBtn}
            onClick={handleSaveCourse} disabled={!newCourseName.trim()}>
            저장
          </button>
        </div>

        {courses.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 8 }}>저장된 골프장 ({courses.length})</p>
            <div className={s.savedCourseList}>
              {courses.map(c => (
                <div key={c.id} className={s.savedCourseItem}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className={s.savedCourseName}>{c.name}</div>
                    <div className={s.savedCourseMeta}>
                      {TEE_LABEL[c.tees[0]?.name ?? 'white']} · CR {c.tees[0]?.cr} / Slope {c.tees[0]?.slope} / Par {c.tees[0]?.par}
                    </div>
                  </div>
                  <button type="button" className={s.smallDelBtn}
                    onClick={() => handleDeleteCourse(c.id)} aria-label={`${c.name} 삭제`}>×</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 저장된 라운드 목록 */}
      {records.length > 0 ? (
        <div className={s.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span className={s.cardLabel} style={{ marginBottom: 0 }}>저장된 라운드 ({records.length})</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={() => downloadCsv(records)}
                className={s.smallActionBtn}>
                CSV
              </button>
              {importControl}
              <button type="button" onClick={handleClearAll}
                className={s.smallActionBtn} style={{ color: 'var(--danger)' }}>
                전체 삭제
              </button>
            </div>
          </div>
          {importMsg && <p className={s.helperText} role="status" style={{ marginBottom: 8 }}>{importMsg}</p>}
          <div style={{ overflowX: 'auto' }}>
            <table className={s.recordsTable}>
              <thead>
                <tr>
                  <th scope="col">날짜</th>
                  <th scope="col">골프장</th>
                  <th scope="col" style={{ textAlign: 'right' }}>그로스</th>
                  <th scope="col" style={{ textAlign: 'right' }}>디퍼</th>
                  <th scope="col"></th>
                </tr>
              </thead>
              <tbody>
                {records.slice(0, 30).map(r => {
                  const d = calcDifferential(r.grossScore, r.cr, r.slope, r.is9Holes)
                  return (
                    <tr key={r.id}>
                      <td style={{ fontSize: 14, fontFamily: 'var(--font-sans)', color: 'var(--muted)' }}>
                        {r.date || '—'}
                        {r.is9Holes && <span style={{ marginLeft: 4, color: 'var(--warning)', fontSize: 13 }}>9H</span>}
                      </td>
                      <td style={{ fontSize: 14, color: 'var(--text)' }}>{r.course ?? '—'}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.grossScore}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--accent-ink)' }}>
                        {Number.isFinite(d) ? d.toFixed(1) : '—'}
                      </td>
                      <td>
                        <button type="button" aria-label={`${r.date || '날짜 없음'} ${r.course ?? ''} 라운드 삭제`}
                          onClick={() => handleDeleteRound(r.id)}
                          style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: 15 }}>×</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className={s.empty}>
          <strong>아직 저장된 라운드가 없습니다</strong>
          위에서 첫 라운드를 추가해 보세요. WHS 핸디캡은 20라운드 누적 시 안정화됩니다.
          <div style={{ marginTop: 10 }}>{importControl}</div>
          {importMsg && <p className={s.helperText} role="status" style={{ marginTop: 8 }}>{importMsg}</p>}
        </div>
      )}
    </div>
  )
}

/* ──────────────────────── 발전 추이 SVG 차트 ──────────────────────── */
function ProgressChart({ points }: { points: ReturnType<typeof getProgressPoints> }) {
  const W = 600
  const H = 200
  const padX = 30, padY = 20
  const plotW = W - padX * 2
  const plotH = H - padY * 2

  // 핸디캡 라인 (handicapAtTime 사용)
  const validPoints = points.filter(p => p.handicapAtTime !== null) as Array<typeof points[number] & { handicapAtTime: number }>
  if (validPoints.length < 2) {
    // 디퍼런셜만 표시
    const diffs = points.map(p => p.differential)
    const maxV = Math.max(...diffs, 30) * 1.05
    // 음수 디퍼런셜(플러스 핸디캡)도 그려지도록 0 하한을 두지 않음
    const minV = Math.min(0, Math.min(...diffs) - 1)
    const toX = (i: number) => padX + (i / Math.max(1, points.length - 1)) * plotW
    const toY = (v: number) => padY + plotH - ((v - minV) / (maxV - minV)) * plotH
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.differential).toFixed(1)}`).join(' ')
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={s.chart} preserveAspectRatio="xMidYMid meet">
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={i} cx={toX(i)} cy={toY(p.differential)} r="3" fill="var(--accent)" />
        ))}
      </svg>
    )
  }

  const handicaps = validPoints.map(p => p.handicapAtTime)
  const hiMax = Math.max(...handicaps)
  const maxV = hiMax + Math.max(1, Math.abs(hiMax) * 0.1)
  const minV = Math.min(...handicaps) - 1
  const toX = (i: number) => padX + (i / Math.max(1, validPoints.length - 1)) * plotW
  const toY = (v: number) => padY + plotH - ((v - minV) / (maxV - minV)) * plotH

  const path = validPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.handicapAtTime).toFixed(1)}`).join(' ')

  // Y축 눈금
  const yTicks = [Math.round(minV), Math.round((minV + maxV) / 2), Math.round(maxV)]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.chart} preserveAspectRatio="xMidYMid meet">
      {yTicks.map(y => (
        <g key={y}>
          <line x1={padX} x2={W - padX} y1={toY(y)} y2={toY(y)}
            stroke="var(--border)" strokeDasharray="2,2" />
          <text x={padX - 4} y={toY(y) + 4} textAnchor="end" fontSize="10" fill="var(--muted)">{y}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      {validPoints.map((p, i) => (
        <circle key={i} cx={toX(i)} cy={toY(p.handicapAtTime)} r="3" fill="var(--accent)" />
      ))}
      {/* 마지막 포인트 강조 */}
      {validPoints.length > 0 && (
        <circle
          cx={toX(validPoints.length - 1)}
          cy={toY(validPoints[validPoints.length - 1].handicapAtTime)}
          r="6" fill="var(--accent)" stroke="var(--bg2)" strokeWidth="2"
        />
      )}
    </svg>
  )
}
