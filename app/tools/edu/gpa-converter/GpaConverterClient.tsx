'use client'

import { useEffect, useMemo, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import s from './gpaConverter.module.css'
import {
  SCALES, METHODS, KOREAN_UNIS, LETTER_TABLE, KR_SCALES,
  convertGpa, toPercent, reverseFromUs, crossConvert,
  type ScaleId, type MethodId,
} from './gpaData'
import ResultBand from '@/components/ResultBand'

const STORAGE_KEY = 'youtil_gpa_v1'
// 환산 방식 버튼 — 360px에서 세 칸 한 줄에 들어가는 짧은 이름 (선택한 방식의 전체 이름·설명은 버튼 아래 한 줄)
const METHOD_LABEL: Record<MethodId, string> = { linear: '비례 환산', wes: 'WES 기준', korean: '한국 평어' }

export default function GpaConverterClient() {
  const [scale, setScale] = useState<ScaleId>('4.5')
  const [input, setInput] = useState('4.0')
  const [activeMethod, setActiveMethod] = useState<MethodId>('wes')
  const [reverseUs, setReverseUs] = useState('3.5')
  const [reverseScale, setReverseScale] = useState<ScaleId>('4.5')

  // localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: unknown = JSON.parse(raw)
      if (!j || typeof j !== 'object') return
      const o = j as Record<string, unknown>
      // 저장값 enum 검증 — 잘못된 scale/method가 들어오면 SCALES.find(...)!가 undefined가 되어 크래시
      const isScale = (v: unknown): v is ScaleId => typeof v === 'string' && SCALES.some(x => x.id === v)
      const isMethod = (v: unknown): v is MethodId => typeof v === 'string' && METHODS.some(x => x.id === v)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (isScale(o.scale)) setScale(o.scale)
      if (typeof o.input === 'string') setInput(o.input)
      if (isMethod(o.activeMethod)) setActiveMethod(o.activeMethod)
      if (typeof o.reverseUs === 'string') setReverseUs(o.reverseUs)
      if (isScale(o.reverseScale)) setReverseScale(o.reverseScale)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ scale, input, activeMethod, reverseUs, reverseScale }))
    } catch {}
  }, [scale, input, activeMethod, reverseUs, reverseScale])

  const gpa = parseFloat(input) || 0
  const scaleObj = SCALES.find(x => x.id === scale) ?? SCALES[0]
  const valid = gpa > 0 && gpa <= scaleObj.max

  const results = useMemo(() => ({
    linear: convertGpa(gpa, scale, 'linear'),
    wes:    convertGpa(gpa, scale, 'wes'),
    korean: convertGpa(gpa, scale, 'korean'),
  }), [gpa, scale])

  const percent = useMemo(() => toPercent(gpa, scale), [gpa, scale])
  const active = results[activeMethod]
  const activeMethodObj = METHODS.find(m => m.id === activeMethod) ?? METHODS[0]

  // 역산
  const reverseUsNum = parseFloat(reverseUs) || 0
  const reverseValid = reverseUsNum > 0 && reverseUsNum <= 4.0
  const reversed = useMemo(() => reverseFromUs(reverseUsNum, reverseScale), [reverseUsNum, reverseScale])

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/edu/cognitive-test', label: '인지 능력 테스트' },
          { href: '/tools/edu/review-interval', label: '복습 간격 계산기' },
          { href: '/tools/edu/fermi-estimate', label: '페르미 추정' },
        ]}
      >
        GPA 환산표는 평가 기관(WES·ECE 등)·대학·국가마다 다릅니다. 본 도구는 가장 널리 쓰이는 3가지 방식을 비교 제공하는 <strong>추정용</strong>이며, 실제 유학·취업 지원 시에는 지원 기관·학교의 공식 환산을 우선하세요.
      </Disclaimer>

      {/* 입력 */}
      <div className={s.card}>
        <span className={s.cardLabel}>1. 한국 학점 입력</span>
        <div className={s.scaleRow} role="group" aria-label="만점 기준">
          {SCALES.map((sc) => (
            <button key={sc.id} type="button" aria-pressed={scale === sc.id}
              className={`${s.scaleBtn} ${scale === sc.id ? s.scaleBtnActive : ''}`}
              onClick={() => {
                setScale(sc.id)
                // 만점 변경 시 합리적 기본값으로 보정
                const cur = parseFloat(input) || 0
                if (cur > sc.max) {
                  setInput(sc.id === '100' ? '90' : (sc.max - 0.5).toFixed(1))
                }
              }}>
              {sc.id === '100' ? '백분율' : `${sc.short} 만점`}
            </button>
          ))}
        </div>
        <div className={s.inputRow}>
          <input
            id="gpa-converter-kr-gpa"
            aria-label={`한국 학점 (${scaleObj.label})`}
            type="number"
            inputMode="decimal"
            step={scale === '100' ? 0.1 : 0.01}
            min={0}
            max={scaleObj.max}
            className={s.gpaInput}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <span className={s.inputUnit}>/ {scaleObj.short}</span>
          <span className={s.percentBadge}>
            ≈ <strong>{percent.toFixed(1)}%</strong>
          </span>
        </div>
        {!valid && (
          <p className={s.warn}>학점은 0 초과 {scaleObj.max} 이하 값이어야 합니다.</p>
        )}

        {/* 환산 방식 — 한 줄 버튼 3칸 + 고른 방식 설명 한 줄 */}
        <div className={s.sec}>
          <span className={s.cardLabel} id="gpa-method-label">2. 환산 방식 선택</span>
          <div className={s.methodRow} role="group" aria-labelledby="gpa-method-label">
            {METHODS.map((m) => (
              <button key={m.id} type="button" aria-pressed={activeMethod === m.id}
                className={`${s.methodBtn} ${activeMethod === m.id ? s.methodBtnActive : ''}`}
                onClick={() => setActiveMethod(m.id)}>
                {METHOD_LABEL[m.id]}
              </button>
            ))}
          </div>
          <p className={s.methodLine}>
            <strong>{activeMethodObj.name}</strong> — {activeMethodObj.desc}
          </p>
        </div>
      </div>

      {/* 히어로 — 상시 래퍼: 첫 결과부터 스크린리더 낭독 */}
      <div role="status">
      {valid && (
        <ResultBand>
          <div className={`${s.hero} ui-receipt`}>
            <div className={s.heroLabel}>{activeMethodObj.name} 결과</div>
            <div className={s.heroRow}>
              <div className={s.heroBlock}>
                <div className={s.heroSub}>미국 4.0 GPA</div>
                <div className={s.heroNum}><RollingNumber value={active.usGpa.toFixed(2)} /></div>
                <div className={s.heroNote}>평어 <strong>{active.letter}</strong></div>
              </div>
              <div className={s.heroDivider} />
              <div className={s.heroBlock}>
                <div className={s.heroSub}>영국 학위 등급</div>
                <div className={s.heroUk} style={{ color: active.ukClass.color }}>
                  {active.ukClass.abbr}
                </div>
                <div className={s.heroNote}>{active.ukClass.name}</div>
              </div>
            </div>
          </div>
        </ResultBand>
      )}
      </div>
      {valid && (
        <p className={s.note}>
          영국 등급은 4.5 만점 First≈3.5·2:1≈3.0, 4.3 만점 First≈3.3·2:1≈2.8 기준의 대략값입니다. 영국 대학마다 국가별 동등표가 다르니 지원 학교 기준을 확인하세요.
          {scale === '5.0' && ' 5.0 만점의 WES·평어 결과는 4.5 만점으로 비례 환산한 뒤 평어를 매핑한 근사값입니다.'}
        </p>
      )}

      {/* 3-방식 비교 */}
      {valid && (
        <div className={s.card}>
          <span className={s.cardLabel}>
            세 가지 방식 비교
            <span className={s.cardHint}>{gpa.toFixed(2)} / {scaleObj.short} · {percent.toFixed(1)}%</span>
          </span>
          <div className={s.compareGrid}>
            {METHODS.map((m) => {
              const r = results[m.id]
              const isActive = m.id === activeMethod
              return (
                <div key={m.id} className={`${s.compareCard} ${isActive ? s.compareCardActive : ''}`}>
                  <div className={s.compareHead}>
                    <strong>{m.shortName}</strong>
                    <span className={s.letterBadge}>{r.letter}</span>
                  </div>
                  <div className={s.compareUs}>{r.usGpa.toFixed(2)} <small>/ 4.0</small></div>
                  <div className={s.compareUk} style={{ color: `color-mix(in srgb, ${r.ukClass.color} 75%, var(--text))` }}>
                    {r.ukClass.abbr} · {r.ukClass.name.replace(/ \(.+\)/, '')}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 한국 만점 상호 환산 — 4.3 ↔ 4.5 ↔ 5.0 */}
      {valid && (
        <div className={s.card}>
          <span className={s.cardLabel}>
            한국 만점 상호 환산
            <span className={s.cardHint}>4.3 ↔ 4.5 ↔ 5.0 (백분율 비례)</span>
          </span>
          <div className={s.crossGrid}>
            {KR_SCALES.map((target) => {
              const isSource = target === scale
              const val = isSource ? gpa : crossConvert(gpa, scale, target)
              return (
                <div key={target} className={`${s.crossCell} ${isSource ? s.crossCellSource : ''}`}>
                  <span className={s.crossScale}>{target} 만점</span>
                  <span className={s.crossValue}>{val.toFixed(2)}</span>
                  <span className={s.crossMax}>/ {target}</span>
                  {isSource && <span className={s.crossSourceTag}>입력값</span>}
                </div>
              )
            })}
          </div>
          <p className={s.note}>
            백분율을 경유한 단순 비례 환산입니다. 평어(A+/B0 등) 분포가 만점별로 달라 실제 성적표 환산과 차이가 날 수 있으니 참고용으로만 사용하세요.
          </p>
        </div>
      )}

      {/* 역산 */}
      <div className={s.card}>
        <span className={s.cardLabel}>
          역산 — 목표 미국 GPA → 한국 학점
          <span className={s.cardHint}>지원 학교 평균 GPA 입력</span>
        </span>
        <div className={s.reverseRow}>
          <div className={s.reverseInputs}>
            <div>
              <label className={s.miniLabel} htmlFor="gpa-converter-us-gpa">목표 US GPA</label>
              <input id="gpa-converter-us-gpa"
                type="number" inputMode="decimal" step={0.01} min={0} max={4.0}
                className={s.gpaInput}
                value={reverseUs}
                onChange={(e) => setReverseUs(e.target.value)}
              />
            </div>
            <div>
              <label className={s.miniLabel} htmlFor="gpa-converter-f2">변환할 한국 만점</label>
              <select id="gpa-converter-f2"
                className={s.select}
                value={reverseScale}
                onChange={(e) => setReverseScale(e.target.value as ScaleId)}
              >
                {SCALES.map((sc) => (
                  <option key={sc.id} value={sc.id}>{sc.label}</option>
                ))}
              </select>
            </div>
          </div>
          {reverseValid && (
            <div className={s.reverseResult}>
              <span>{reverseUsNum.toFixed(2)} / 4.0 →</span>
              <strong>{reversed.toFixed(2)}</strong>
              <small>/ {SCALES.find(x => x.id === reverseScale)?.short}</small>
            </div>
          )}
        </div>
        <p className={s.note}>단순 비례 환산입니다. 학교마다 최저 컷오프 표기 방식이 다르므로 참고용으로만 사용하세요.</p>
      </div>

      {/* 한국 대학별 만점 */}
      <div className={s.card}>
        <span className={s.cardLabel}>한국 대학별 만점 기준</span>
        <div className={s.uniGrid}>
          {KOREAN_UNIS.map((u) => (
            <div key={u.name} className={s.uniRow}>
              <span className={s.uniName}>{u.name}</span>
              <span className={`${s.uniScale} ${u.scale === '4.3' ? s.uniScale43 : s.uniScale45}`}>
                {u.scale} 만점
              </span>
              {u.note && <span className={s.uniNote}>{u.note}</span>}
            </div>
          ))}
        </div>
      </div>

      {/* 평어 매핑표 */}
      <div className={s.card}>
        <span className={s.cardLabel}>평어 ↔ GPA 매핑 참고표</span>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              {/* 머리 두 줄(한국 / 4.5·4.3, 미국 / 4.0) — 360px에서 '한국 4.5'가 두 줄로 꺾이던 것 */}
              <tr>
                <th scope="col" rowSpan={2} className={s.thBottom}>평어</th>
                <th scope="col" rowSpan={2} className={s.thBottom}>백분율</th>
                <th scope="colgroup" colSpan={2} className={s.thGroup}>한국</th>
                <th scope="col">미국</th>
              </tr>
              <tr>
                <th scope="col">4.5</th>
                <th scope="col">4.3</th>
                <th scope="col">4.0</th>
              </tr>
            </thead>
            <tbody>
              {LETTER_TABLE.map((row) => (
                <tr key={row.letter}>
                  <td className={s.letterCell}>{row.letter}</td>
                  <td>{row.percent}</td>
                  <td>{row.kr45 === null ? '—' : row.kr45.toFixed(1)}</td>
                  <td>{row.kr43.toFixed(1)}</td>
                  <td>{row.us40.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.note}>4.5 만점은 A+·A0처럼 +/0 두 단계(A-·B- 없음), 4.3 만점은 +/0/- 세 단계를 씁니다. 백분율 열은 이 도구의 100점 입력 구간이며, 실제 매핑은 학교마다 다를 수 있습니다.</p>
      </div>
    </div>
  )
}
