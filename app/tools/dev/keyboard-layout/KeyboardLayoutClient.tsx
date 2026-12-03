'use client'

import { useMemo, useState } from 'react'
import s from '../dev.module.css'
import kb from './keyboard-layout.module.css'
import UiIcon from '@/components/UiIcon'

// ─────────────────────────────────────────────
// 두벌식 ↔ QWERTY 매핑
// ─────────────────────────────────────────────
const EN_TO_JAMO: Record<string, string> = {
  q: 'ㅂ', w: 'ㅈ', e: 'ㄷ', r: 'ㄱ', t: 'ㅅ', y: 'ㅛ', u: 'ㅕ', i: 'ㅑ', o: 'ㅐ', p: 'ㅔ',
  a: 'ㅁ', s: 'ㄴ', d: 'ㅇ', f: 'ㄹ', g: 'ㅎ', h: 'ㅗ', j: 'ㅓ', k: 'ㅏ', l: 'ㅣ',
  z: 'ㅋ', x: 'ㅌ', c: 'ㅊ', v: 'ㅍ', b: 'ㅠ', n: 'ㅜ', m: 'ㅡ',
  Q: 'ㅃ', W: 'ㅉ', E: 'ㄸ', R: 'ㄲ', T: 'ㅆ', Y: 'ㅛ', U: 'ㅕ', I: 'ㅑ', O: 'ㅒ', P: 'ㅖ',
  A: 'ㅁ', S: 'ㄴ', D: 'ㅇ', F: 'ㄹ', G: 'ㅎ', H: 'ㅗ', J: 'ㅓ', K: 'ㅏ', L: 'ㅣ',
  Z: 'ㅋ', X: 'ㅌ', C: 'ㅊ', V: 'ㅍ', B: 'ㅠ', N: 'ㅜ', M: 'ㅡ',
}

// 자모 → 영문 키 (소문자 우선). 쌍자모·된소리·일부 이중모음은 Shift 키
const JAMO_TO_EN: Record<string, string> = {}
for (const [en, jamo] of Object.entries(EN_TO_JAMO)) {
  if (!(jamo in JAMO_TO_EN)) JAMO_TO_EN[jamo] = en
}
const SHIFT_JAMO: Record<string, string> = {
  'ㅃ': 'Q', 'ㅉ': 'W', 'ㄸ': 'E', 'ㄲ': 'R', 'ㅆ': 'T', 'ㅒ': 'O', 'ㅖ': 'P',
}
for (const [jamo, en] of Object.entries(SHIFT_JAMO)) JAMO_TO_EN[jamo] = en

// ─────────────────────────────────────────────
// 초·중·종 테이블 (유니코드 조합 순서)
// ─────────────────────────────────────────────
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ']
const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ']
const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ']

const CHO_IDX: Record<string, number> = {}; CHO.forEach((c, i) => { CHO_IDX[c] = i })
const JUNG_IDX: Record<string, number> = {}; JUNG.forEach((c, i) => { JUNG_IDX[c] = i })
const JONG_IDX: Record<string, number> = {}; JONG.forEach((c, i) => { if (c) JONG_IDX[c] = i })

// 겹받침 결합: (앞받침 + 뒤자음) → 합성받침
const JONG_COMBINE: Record<string, string> = {
  'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ',
}
const JONG_SPLIT: Record<string, [string, string]> = {}
for (const [k, v] of Object.entries(JONG_COMBINE)) JONG_SPLIT[v] = [k[0], k[1]]

// 이중모음 결합: (앞모음 + 뒤모음) → 합성모음
const JUNG_COMBINE: Record<string, string> = {
  'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ',
}
const JUNG_SPLIT: Record<string, [string, string]> = {}
for (const [k, v] of Object.entries(JUNG_COMBINE)) JUNG_SPLIT[v] = [k[0], k[1]]

const isCho = (j: string) => j in CHO_IDX
const isJung = (j: string) => j in JUNG_IDX
const isJong = (j: string) => j in JONG_IDX

function compose(cho: number, jung: number, jong: number): string {
  return String.fromCharCode(0xAC00 + (cho * 21 + jung) * 28 + jong)
}

// ─────────────────────────────────────────────
// 영문 → 한글 (두벌식 오토마타)
// ─────────────────────────────────────────────
function enToKo(input: string): string {
  const tokens: string[] = []
  for (const ch of input) tokens.push(EN_TO_JAMO[ch] ?? ch)

  let out = ''
  let cho = -1, jung = -1, jong = -1

  const flush = () => {
    if (cho >= 0 && jung >= 0) out += compose(cho, jung, jong < 0 ? 0 : jong)
    else if (cho >= 0) out += CHO[cho]
    else if (jung >= 0) out += JUNG[jung]
    else if (jong >= 0) out += JONG[jong]
    cho = -1; jung = -1; jong = -1
  }

  for (const t of tokens) {
    const isC = isCho(t)
    const isV = isJung(t)

    if (!isC && !isV) { flush(); out += t; continue }

    if (isV) {
      if (cho < 0 && jung < 0 && jong < 0) {
        jung = JUNG_IDX[t]
      } else if (cho >= 0 && jung < 0) {
        jung = JUNG_IDX[t]
      } else if (jung >= 0 && jong < 0) {
        const combined = JUNG_COMBINE[JUNG[jung] + t]
        if (combined) jung = JUNG_IDX[combined]
        else { flush(); jung = JUNG_IDX[t] }
      } else if (jong >= 0) {
        // 종성 + 모음 → 종성(의 뒷자음)이 다음 음절 초성으로 넘어감
        const jongJamo = JONG[jong]
        if (jongJamo in JONG_SPLIT) {
          const [first, second] = JONG_SPLIT[jongJamo]
          jong = JONG_IDX[first]
          flush()
          cho = CHO_IDX[second]; jung = JUNG_IDX[t]
        } else {
          const moved = jongJamo
          jong = -1
          flush()
          cho = isCho(moved) ? CHO_IDX[moved] : -1
          if (cho < 0) out += moved
          jung = JUNG_IDX[t]
        }
      } else {
        flush(); jung = JUNG_IDX[t]
      }
      continue
    }

    // 자음
    if (cho < 0 && jung < 0 && jong < 0) {
      cho = CHO_IDX[t]
    } else if (cho >= 0 && jung < 0) {
      flush(); cho = CHO_IDX[t]
    } else if (jung >= 0 && jong < 0) {
      // 초성 없이 모음만 있는 상태(ㅠ·ㅜ 등)에서는 받침을 붙이지 않고 새 음절 시작 — 'nnzz' → ㅜㅜㅋㅋ
      if (cho >= 0 && isJong(t)) jong = JONG_IDX[t]
      else { flush(); cho = CHO_IDX[t] }
    } else if (jong >= 0) {
      const combined = JONG_COMBINE[JONG[jong] + t]
      if (combined) jong = JONG_IDX[combined]
      else { flush(); cho = CHO_IDX[t] }
    }
  }
  flush()
  return out
}

// ─────────────────────────────────────────────
// 한글 → 영문 (자모 분해 후 역매핑)
// ─────────────────────────────────────────────
function jamoToEn(jamo: string): string {
  if (jamo in JONG_SPLIT) {
    const [a, b] = JONG_SPLIT[jamo]
    return (JAMO_TO_EN[a] ?? '') + (JAMO_TO_EN[b] ?? '')
  }
  if (jamo in JUNG_SPLIT) {
    const [a, b] = JUNG_SPLIT[jamo]
    return (JAMO_TO_EN[a] ?? '') + (JAMO_TO_EN[b] ?? '')
  }
  return JAMO_TO_EN[jamo] ?? jamo
}

function koToEn(input: string): string {
  let out = ''
  for (const ch of input) {
    const code = ch.charCodeAt(0)
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const sIdx = code - 0xAC00
      const cho = Math.floor(sIdx / (21 * 28))
      const jung = Math.floor((sIdx % (21 * 28)) / 28)
      const jong = sIdx % 28
      out += jamoToEn(CHO[cho]) + jamoToEn(JUNG[jung]) + (jong > 0 ? jamoToEn(JONG[jong]) : '')
    } else if (ch in JAMO_TO_EN || ch in JONG_SPLIT || ch in JUNG_SPLIT) {
      out += jamoToEn(ch)
    } else {
      out += ch
    }
  }
  return out
}

// 입력에 한글이 섞여 있는지 (방향 자동 추정용)
function looksKorean(text: string): boolean {
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x3163)) return true
  }
  return false
}

const hasLatin = (text: string) => /[A-Za-z]/.test(text)

// 한글·영문이 섞인 입력('오늘 dkssud') — 이미 한글인 부분은 두고 영문 구간만 한글로
function enRunsToKo(text: string): string {
  return text.replace(/[A-Za-z]+/g, run => enToKo(run))
}

type Dir = 'enToKo' | 'koToEn'

// ─────────────────────────────────────────────
// 자판 행 (자판 표 시각화)
// ─────────────────────────────────────────────
const KB_ROWS: { en: string; ko: string; shift?: string }[][] = [
  [
    { en: 'Q', ko: 'ㅂ', shift: 'ㅃ' }, { en: 'W', ko: 'ㅈ', shift: 'ㅉ' }, { en: 'E', ko: 'ㄷ', shift: 'ㄸ' },
    { en: 'R', ko: 'ㄱ', shift: 'ㄲ' }, { en: 'T', ko: 'ㅅ', shift: 'ㅆ' }, { en: 'Y', ko: 'ㅛ' },
    { en: 'U', ko: 'ㅕ' }, { en: 'I', ko: 'ㅑ' }, { en: 'O', ko: 'ㅐ', shift: 'ㅒ' }, { en: 'P', ko: 'ㅔ', shift: 'ㅖ' },
  ],
  [
    { en: 'A', ko: 'ㅁ' }, { en: 'S', ko: 'ㄴ' }, { en: 'D', ko: 'ㅇ' }, { en: 'F', ko: 'ㄹ' },
    { en: 'G', ko: 'ㅎ' }, { en: 'H', ko: 'ㅗ' }, { en: 'J', ko: 'ㅓ' }, { en: 'K', ko: 'ㅏ' }, { en: 'L', ko: 'ㅣ' },
  ],
  [
    { en: 'Z', ko: 'ㅋ' }, { en: 'X', ko: 'ㅌ' }, { en: 'C', ko: 'ㅊ' }, { en: 'V', ko: 'ㅍ' },
    { en: 'B', ko: 'ㅠ' }, { en: 'N', ko: 'ㅜ' }, { en: 'M', ko: 'ㅡ' },
  ],
]

const EXAMPLES: { label: string; dir: Dir; text: string }[] = [
  { label: 'dkssudgktpdy', dir: 'enToKo', text: 'dkssudgktpdy' },
  { label: 'rkatkgkqslek', dir: 'enToKo', text: 'rkatkgkqslek' },
  { label: 'rhoscksgdkdy', dir: 'enToKo', text: 'rhoscksgdkdy' },
  { label: 'ㅗ디ㅣㅐ', dir: 'koToEn', text: 'ㅗ디ㅣㅐ' },
  { label: '안녕하세요', dir: 'koToEn', text: '안녕하세요' },
]

// ─────────────────────────────────────────────
// 컴포넌트
// ─────────────────────────────────────────────
export default function KeyboardLayoutClient() {
  const [dir, setDir] = useState<Dir>('enToKo')
  const [auto, setAuto] = useState<boolean>(true)
  const [input, setInput] = useState<string>('dkssudgktpdy')
  const [copied, setCopied] = useState<boolean>(false)
  const [dirOpen, setDirOpen] = useState<boolean>(false)

  // 자동 방향 추정 (auto일 때만): 한글만 있으면 한→영, 영문이 있으면 영→한, 섞여 있으면 영문 구간만 영→한
  const mixed = auto && looksKorean(input) && hasLatin(input)
  const effectiveDir: Dir = useMemo(() => {
    if (!auto) return dir
    return looksKorean(input) && !hasLatin(input) ? 'koToEn' : 'enToKo'
  }, [auto, dir, input])

  const output = useMemo(() => {
    if (!input) return ''
    if (mixed) return enRunsToKo(input)
    return effectiveDir === 'enToKo' ? enToKo(input) : koToEn(input)
  }, [input, effectiveDir, mixed])

  function copy() {
    if (!output || typeof navigator === 'undefined' || !navigator.clipboard) return
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => { /* 권한 거부 등 — '복사됨'을 띄우지 않음 */ })
  }

  // 입력↔출력 스왑: 변환 결과를 입력으로 옮기고 방향 반전
  function swap() {
    if (!output) return
    setInput(output)
    if (!auto) setDir(d => (d === 'enToKo' ? 'koToEn' : 'enToKo'))
  }

  const dirLabel = mixed ? '영문 부분만 → 한글' : effectiveDir === 'enToKo' ? '영문 자판 → 한글' : '한글 → 영문 자판'

  return (
    <div className={`${s.wrap} ${kb.root}`}>
      {/* 입력 */}
      <div className={`${s.card} ${kb.card}`}>
        <div className={s.cardTop}>
          <label className={s.cardLabel} htmlFor="kbl-input">
            입력 ({effectiveDir === 'enToKo' ? '영문 그대로 친 글자' : '한글'})
          </label>
          {input && <button type="button" className={s.clearBtn} onClick={() => setInput('')}>지우기</button>}
        </div>
        <textarea
          id="kbl-input"
          className={`${s.textarea} ${kb.ta}`}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={effectiveDir === 'enToKo' ? 'dkssudgktpdy' : '안녕하세요'}
          spellCheck={false}
          rows={3}
          style={{ fontSize: 16, minHeight: 84 }}
        />
        <div className={s.subActionRow} style={{ marginTop: 10 }}>
          {EXAMPLES.map(ex => (
            <button
              key={ex.label}
              type="button"
              className={s.subActionBtn}
              onClick={() => { setAuto(false); setDir(ex.dir); setInput(ex.text) }}
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* 변환 방향 — 자동 감지가 기본이라 접는 칸에, 요약에 지금 방향(입력 위에 카드 한 장으로 펼쳐 있던 것) */}
      <details className={`ui-opts ${kb.opts}`} open={dirOpen} onToggle={(e) => setDirOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">변환 방향</span>
          <span className="ui-optsV">{auto ? '자동 감지 · ' : '수동 고정 · '}<b>{dirLabel}</b></span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={`${s.modeRow} ${kb.modeRow}`}>
            <button
              type="button"
              aria-pressed={effectiveDir === 'enToKo'}
              className={`${s.modeBtn} ${kb.modeBtn} ${effectiveDir === 'enToKo' ? s.modeBtnActive : ''}`}
              onClick={() => { setAuto(false); setDir('enToKo') }}
            >
              <span className={kb.modeName}>영문 → 한글</span>{' '}
              <span className={kb.modeEx}>(dkssud → 안녕)</span>
            </button>
            <button
              type="button"
              aria-pressed={effectiveDir === 'koToEn'}
              className={`${s.modeBtn} ${kb.modeBtn} ${effectiveDir === 'koToEn' ? s.modeBtnActive : ''}`}
              onClick={() => { setAuto(false); setDir('koToEn') }}
            >
              <span className={kb.modeName}>한글 → 영문</span>{' '}
              <span className={kb.modeEx}>(안녕 → dkssud)</span>
            </button>
          </div>
          <label className={kb.autoLabel}>
            <input
              type="checkbox"
              checked={auto}
              onChange={e => setAuto(e.target.checked)}
            />
            한글 감지 시 자동 전환
          </label>
          {auto && (
            <p className={kb.autoNote}>
              현재 입력 기준 <strong>{dirLabel}</strong>{dirLabel.endsWith('한글') ? '로' : '으로'} 변환 중입니다.{mixed && ' 한글과 영문이 섞여 있어 이미 한글인 부분은 그대로 둡니다.'} 버튼을 누르면 수동 고정됩니다.
            </p>
          )}
        </div>
      </details>

      {/* 출력 */}
      <div className={`${s.card} ${kb.card}`}>
        <div className={s.cardTop}>
          <label className={s.cardLabel} htmlFor="kbl-output">변환 결과 ({dirLabel})</label>
          <button type="button" className={s.copyBtn} onClick={copy} disabled={!output}>
            {copied ? '✓ 복사됨' : '복사'}
          </button>
        </div>
        <div
          id="kbl-output"
          role="status"
          aria-live="polite"
          className={`${s.outputBox} ${!output ? s.outputPlaceholder : ''}`}
          style={{ fontSize: 18, minHeight: 84 }}
        >
          {output || '결과가 여기 표시됩니다.'}
        </div>
        {/* 스왑 — 결과 아래(입력과 결과 사이에 따로 한 줄이던 것) */}
        <div className={kb.swapRow}>
          <button
            type="button"
            className={s.swapCenterBtn}
            onClick={swap}
            disabled={!output}
            title="변환 결과를 입력으로 옮기고 방향을 뒤집습니다"
          >
            ⇅ 결과를 입력으로
          </button>
        </div>
      </div>

      {/* 자판 매핑 표 */}
      <div className={`${s.card} ${kb.card}`}>
        <div className={s.cardTop}>
          <label className={s.cardLabel}>두벌식 자판 배열 (QWERTY 기준)</label>
        </div>
        <div className={kb.kbRows}>
          {KB_ROWS.map((row, ri) => (
            <div key={ri} className={kb.kbRow} style={{ paddingLeft: ri * 12 }}>
              {row.map(key => (
                <div key={key.en} className={kb.key}>
                  <div className={kb.keyEn}>{key.en}</div>
                  <div className={kb.keyKo}>{key.ko}</div>
                  {key.shift && (
                    <div className={kb.keyShift}><span className={kb.shiftMark}>⇧</span>{key.shift}</div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.6 }}>
          ⇧ 표시는 Shift를 함께 눌렀을 때의 자모(된소리 ㅃㅉㄸㄲㅆ, 이중모음 ㅒㅖ)입니다.
          영문 외 문자(공백·숫자·기호)는 변환하지 않고 그대로 둡니다.
        </p>
      </div>
    </div>
  )
}
