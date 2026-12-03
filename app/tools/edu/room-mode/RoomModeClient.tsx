/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import s from './roomMode.module.css'
import {
  ROOM_PRESETS, TRAPS, MODE_COLORS, MODE_INKS, MODE_LABELS, WALKER,
  soundSpeed, buildAllModes, schroederFreq, largestGap, boomingRanges,
  diagnoseRatio, bonelloAnalysis, inBoltArea, pressureAt, listenerScore,
  fundamentalFreq, speakerFeedback,
  fmt,
} from './roomModeUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

type Tab = 'modes' | 'plan' | 'ratio' | 'traps'

const TAB_DEFS: { id: Tab; label: string }[] = [
  { id: 'modes', label: '모드 분석' },
  { id: 'plan',  label: '방 평면도' },
  { id: 'ratio', label: '비율 진단' },  // 360px에서 탭 네 개 한 줄 (본문도 '비율 진단 탭')
  { id: 'traps', label: '트랩·튜닝' },
]

const STORAGE_KEY = 'youtil_roommode_v1'

export default function RoomModeClient() {
  const [tab, setTab] = useState<Tab>('modes')

  /* 공통 입력 */
  const [W, setW] = useState('3.5')   // 가로
  const [L, setL] = useState('5.0')   // 세로
  const [H, setH] = useState('2.4')   // 높이
  const [tempC, setTempC] = useState('20')
  const [rt60, setRt60] = useState(0.4)
  // 온도·잔향(RT60) 접는 칸 — 기본값(20°C·0.40초)과 다른 값이 저장돼 있으면 열린 채로
  const [condOpen, setCondOpen] = useState(false)

  /* 탭 2: 평면도 */
  // 정규화 좌표 (0~1) — yRel = 길이 방향 (L), xRel = 가로 방향 (W)
  const [speakerL, setSpeakerL] = useState({ x: 0.25, y: 0.10 })
  const [speakerR, setSpeakerR] = useState({ x: 0.75, y: 0.10 })
  const [listener, setListener] = useState({ x: 0.50, y: 0.38 })
  const [posDrafts, setPosDrafts] = useState<Record<string, string>>({})

  /* localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j = JSON.parse(raw)
      /* 무검증 복원 금지 — 문자열·숫자 범위 확인 후만 반영 */
      const numStr = (v: unknown, min: number, max: number): v is string => {
        if (typeof v !== 'string') return false
        const n = parseFloat(v)
        return Number.isFinite(n) && n >= min && n <= max
      }
      const point = (v: unknown): v is { x: number; y: number } =>
        typeof v === 'object' && v !== null &&
        typeof (v as { x?: unknown }).x === 'number' && typeof (v as { y?: unknown }).y === 'number' &&
        (v as { x: number }).x >= 0 && (v as { x: number }).x <= 1 &&
        (v as { y: number }).y >= 0 && (v as { y: number }).y <= 1
      if (numStr(j.W, 0.5, 20)) setW(j.W)
      if (numStr(j.L, 0.5, 20)) setL(j.L)
      if (numStr(j.H, 1.5, 6)) setH(j.H)
      if (numStr(j.tempC, -10, 40)) { setTempC(j.tempC); if (parseFloat(j.tempC) !== 20) setCondOpen(true) }
      if (typeof j.rt60 === 'number' && j.rt60 >= 0.2 && j.rt60 <= 1.0) { setRt60(j.rt60); if (j.rt60 !== 0.4) setCondOpen(true) }
      if (point(j.speakerL)) setSpeakerL(j.speakerL)
      if (point(j.speakerR)) setSpeakerR(j.speakerR)
      if (point(j.listener)) setListener(j.listener)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ W, L, H, tempC, rt60, speakerL, speakerR, listener }))
    } catch {}
  }, [W, L, H, tempC, rt60, speakerL, speakerR, listener])

  /* 계산 */
  /* 음수·범위 밖 입력 클램프 — min/max 속성은 직접 타이핑을 막지 못한다 */
  const clampNum = (v: string, min: number, max: number, fb: number) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb
  }
  const Wn = clampNum(W, 0.5, 20, 3.5)
  const Ln = clampNum(L, 0.5, 20, 5.0)
  const Hn = clampNum(H, 1.5, 6, 2.4)
  const T = clampNum(tempC, -10, 40, 20)
  const c = soundSpeed(T)
  const modes = useMemo(() => buildAllModes(Ln, Wn, Hn, c, 300), [Ln, Wn, Hn, c])
  const fSchroeder = schroederFreq(Ln, Wn, Hn, rt60)
  /* R2: "1차 모드"는 20Hz 필터 뒤 첫 항목이 아니라 진짜 기본 모드로 */
  const fFund = fundamentalFreq(Ln, Wn, Hn, c)
  const firstShown = modes[0]?.freq ?? 0
  const gap = largestGap(modes)
  const booming = boomingRanges(modes)
  const ratio = diagnoseRatio(Wn, Ln, Hn)
  const bonello = bonelloAnalysis(modes)
  const maxBonello = Math.max(...bonello.map((b) => b.count), 1)

  return (
    <div className={s.wrap}>
      {/* 안내 */}
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/edu/cosmic-calendar', label: '코스믹 캘린더' },
          { href: '/tools/edu/planet-comparison', label: '행성 비교' },
          { href: '/tools/edu/cognitive-test', label: '인지 테스트' }
        ]}
      >
        사용 안내 룸 모드는 <strong>직사각형 방 가정</strong> — 비대칭·복도·가구 영향 큼. 표시 주파수는 <strong>이상 모델</strong> — 실제는 ±10Hz 변동. 정확한 측정은 <strong>REW (Room EQ Wizard) + 측정 마이크</strong>를 권장합니다.
      </Disclaimer>

      {/* 탭 — tablist 패턴 (화살표 키 이동 포함) */}
      <div className={`${s.tabs} ${s.tabs4}`} role="tablist" aria-label="분석 모드">
        {TAB_DEFS.map((t) => (
          <button
            key={t.id}
            id={`rm-tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`rm-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`${s.tab} ${tab === t.id ? s.tabActive : ''}`}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const i = TAB_DEFS.findIndex((x) => x.id === t.id)
              let next = -1
              if (e.key === 'ArrowRight') next = (i + 1) % TAB_DEFS.length
              else if (e.key === 'ArrowLeft') next = (i + TAB_DEFS.length - 1) % TAB_DEFS.length
              else if (e.key === 'Home') next = 0
              else if (e.key === 'End') next = TAB_DEFS.length - 1
              if (next >= 0) {
                e.preventDefault()
                setTab(TAB_DEFS[next].id)
                document.getElementById(`rm-tab-${TAB_DEFS[next].id}`)?.focus()
              }
            }}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 공통 입력 */}
      <div className={s.card}>
        <span className={s.cardLabel}>방 치수</span>
        <div className={s.field}>
          <label className={s.fieldLabel}>한국 거실 프리셋</label>
          <div className={s.pillRow}>
            {ROOM_PRESETS.map((p) => {
              const active = Wn === p.W && Ln === p.L && Hn === p.H
              return (
                <button
                  key={p.id}
                  className={`${s.pill} ${active ? s.pillActive : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setL(String(p.L)); setW(String(p.W)); setH(String(p.H))
                  }}
                  type="button"
                >
                  {p.label}
                </button>
              )
            })}
          </div>
        </div>
        <div className={s.row3}>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="room-mode-f1">가로 W (m)</label>
            <input id="room-mode-f1" type="number" inputMode="decimal" className={s.input} value={W} onChange={(e) => setW(e.target.value)} onBlur={() => setW(String(Wn))} min={0.5} max={20} step={0.1} />
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="room-mode-f2">세로 L (m)</label>
            <input id="room-mode-f2" type="number" inputMode="decimal" className={s.input} value={L} onChange={(e) => setL(e.target.value)} onBlur={() => setL(String(Ln))} min={0.5} max={20} step={0.1} />
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="room-mode-height">높이 H (m)</label>
            <input id="room-mode-height" type="number" inputMode="decimal" className={s.input} value={H} onChange={(e) => setH(e.target.value)} onBlur={() => setH(String(Hn))} min={1.5} max={6} step={0.05} />
          </div>
        </div>
        {/* 온도·RT60 — 바꿀 일이 적은 가정값이라 접는다 (요약 줄에 지금 값) */}
        <details className={`ui-opts ${s.opts}`} open={condOpen} onToggle={(e) => setCondOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">온도·잔향 가정</span>
            <span className="ui-optsV"><b>{tempC}°C</b> · 음속 <b>{fmt(c, 1)} m/s</b> · RT60 <b>{rt60.toFixed(2)}초</b></span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className={s.field} style={{ marginTop: 14 }}>
              <label className={s.fieldLabel} htmlFor="room-mode-temp">온도 ({tempC}°C → 음속 {fmt(c, 1)} m/s)</label>
              <input id="room-mode-temp" type="range" min={-10} max={40} step={1} value={tempC} onChange={(e) => setTempC(e.target.value)} className={s.slider} />
            </div>
            <div className={s.field} style={{ marginBottom: 0 }}>
              <label className={s.fieldLabel} htmlFor="room-mode-rt60">RT60 잔향시간 가정 ({rt60.toFixed(2)}초 — 슈로더 주파수에만 영향)</label>
              <input id="room-mode-rt60" type="range" min={0.2} max={1.0} step={0.05} value={rt60} onChange={(e) => setRt60(parseFloat(e.target.value))} className={s.slider} />
            </div>
          </div>
        </details>
        <p className={s.helpText}>
          체적 <strong>{fmt(Wn * Ln * Hn, 1)} m³</strong> ·
          슈로더 주파수 <strong className={s.cellAccent}>{fmt(fSchroeder, 1)} Hz</strong>
          {' '}— 이 미만에서 룸 모드 지배
        </p>
      </div>

      {/* ════════ 탭 1: 모드 분석 ════════ */}
      {tab === 'modes' && (
        <div role="tabpanel" id="rm-panel-modes" aria-labelledby="rm-tab-modes" className={s.tabPanel}>
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status">
              <p className={s.heroLabel}>룸 모드 분석</p>
              <p className={s.heroValue}>
                총 <strong><RollingNumber value={String(modes.length)} />개</strong> 모드 (20~300Hz)
              </p>
              <p className={s.heroSub}>
                기본 모드 <strong>{fmt(fFund, 1)}Hz</strong>{fFund < 20 ? ' (표시 범위 20Hz~ 밖)' : ''} ·
                20Hz 이상 첫 모드 <strong>{fmt(firstShown, 1)}Hz</strong> ·
                슈로더 <strong>{fmt(fSchroeder, 1)}Hz</strong>
                {gap.gap > 0 && ` · 최대 갭 ${fmt(gap.gap, 1)}Hz (${fmt(gap.from, 1)}→${fmt(gap.to, 1)})`}
              </p>
            </div>
          </ResultBand>

          {/* SVG 막대 차트 */}
          <div className={s.card}>
            <span className={s.cardLabel}>주파수별 모드 분포 (20~300Hz)</span>
            <ModeBarChart modes={modes} schroeder={fSchroeder} />
            <div className={s.legend}>
              <span><span className={s.legendDot} style={{ background: MODE_COLORS.axial }}/>{MODE_LABELS.axial}</span>
              <span><span className={s.legendDot} style={{ background: MODE_COLORS.tangential }}/>{MODE_LABELS.tangential}</span>
              <span><span className={s.legendDot} style={{ background: MODE_COLORS.oblique }}/>{MODE_LABELS.oblique}</span>
            </div>
            <p className={s.helpText}>
              막대 높이 = 상대 진폭 (축방향 1.0 / 접선 −3dB≈0.7 / 사선 −6dB=0.5)<br />
              점선 세로축 = 슈로더 주파수 ({fmt(fSchroeder, 1)} Hz). 이 미만에서 룸 모드가 지배.
            </p>
          </div>

          {/* 부밍 위험 구간 */}
          {booming.length > 0 && (
            <div className={s.warnCardStrong}>
              <strong>부밍 위험 구간 ({booming.length}곳)</strong>
              <p>
                다음 주파수 부근 5Hz 이내에 모드 3개 이상 몰림 — 부밍·먹먹함 위험:<br />
                {booming.map((b) => `${fmt(b.freq, 1)}Hz (×${b.count})`).join(' · ')}<br />
                → 이 구간에 베이스 트랩·EQ 보정 권장.
              </p>
            </div>
          )}

          {/* 모드 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>모드 상세 (낮은 주파수 순, 상위 25개)</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <thead>
                  <tr>
                    <th scope="col">주파수</th>
                    <th scope="col">종류</th>
                    <th scope="col">차수 (p,q,r)</th>
                    <th scope="col">강도</th>
                  </tr>
                </thead>
                <tbody>
                  {modes.slice(0, 25).map((m, i) => (
                    <tr key={i}>
                      <td className={s.cellMono} style={{ color: MODE_INKS[m.type] }}>{fmt(m.freq, 2)} Hz</td>
                      <td><span className={s.typeBadge} style={{ background: MODE_INKS[m.type], color: '#FFFFFF' }}>{MODE_LABELS[m.type].split(' ')[0]}</span></td>
                      <td className={s.cellMono}>({m.p}, {m.q}, {m.r})</td>
                      <td className={s.cellMono}>{m.strength.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {modes.length > 25 && <p className={s.helpText}>※ {modes.length - 25}개 더 있음 — 차트로 전체 확인</p>}
          </div>
        </div>
      )}

      {/* ════════ 탭 2: 방 평면도 ════════ */}
      {tab === 'plan' && (
        <div role="tabpanel" id="rm-panel-plan" aria-labelledby="rm-tab-plan" className={s.tabPanel}>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>{fmt(Wn, 1)}m × {fmt(Ln, 1)}m 평면도</p>
            <p className={s.heroValue}>
              청취 위치 점수 <strong>{listenerScore(listener.x, listener.y)} / 100</strong>
            </p>
            <p className={s.heroSub}>점수는 <strong>청취자 마커</strong> 기준 (38% 라인 + 정중앙·25% 노드 회피) — 스피커 마커는 아래 배치 가이드에 반영</p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>top-view (위에서 본 평면도)</span>
            <RoomPlanSVG
              W={Wn} L={Ln}
              speakerL={speakerL}
              speakerR={speakerR}
              listener={listener}
              onSpeakerLChange={setSpeakerL}
              onSpeakerRChange={setSpeakerR}
              onListenerChange={setListener}
            />
            <div className={s.legend}>
              <span><span className={s.legendBox} style={{ background: 'rgba(219, 39, 119, 0.5)' }}/>1차 모드 피크 (저음 부스트)</span>
              <span><span className={s.legendBox} style={{ background: 'rgba(13, 148, 136, 0.4)' }}/>1차 모드 딥 (저음 급감)</span>
              <span>스피커</span>
              <span>청취자</span>
              <span style={{ borderTop: '1px dashed var(--accent)', paddingTop: 2 }}>38% 라인</span>
            </div>
            <p className={s.helpText}>
              스피커·청취자 마커를 클릭/드래그해 위치를 조정. 피크(빨강)에선 저음이 부풀고
              딥(초록 중심 — 1차 모드 노드)에선 해당 저음이 급감합니다. 둘 다 피한 절충 위치(38% 라인 부근)가 좋습니다.
            </p>
          </div>

          {(() => {
            const fb = speakerFeedback(speakerL, speakerR, listener, Wn, Ln)
            return (
              <div className={s.card}>
                <span className={s.cardLabel}>스피커 배치 가이드 (마커 드래그 반영)</span>
                <p className={s.tipBox}>
                  좌우 대칭 {fb.symmetric ? '✓' : '✕ (좌우 스피커의 측벽 거리·앞벽 거리를 맞추세요)'}
                  {' · '}청취각 <strong>{fmt(fb.angleDeg, 0)}°</strong> (정삼각형 기준 60°)
                  {' · '}정삼각형 {fb.equilateral ? '✓ (±15% 이내)' : '✕'}
                </p>
              </div>
            )
          })()}

          <div className={s.card}>
            <span className={s.cardLabel}>위치 정보 (벽에서 거리, m — 직접 입력 가능)</span>
            {/* 단위 m는 머리로, 청취자 % 는 칸 아래 작은 줄 — 360px에서 '좌 스피커'·'m (38%)'가 두 줄로 꺾이던 것 */}
            <div className={s.tableScroll}>
              <table className={`${s.detailTable} ${s.posTable}`}>
                <thead>
                  <tr><th scope="col">위치</th><th scope="col">가로 W (m)</th><th scope="col">세로 L (m)</th><th scope="col">점수</th></tr>
                </thead>
                <tbody>
                  {([
                    { key: 'sL', label: '좌 스피커', p: speakerL, set: setSpeakerL, score: null },
                    { key: 'sR', label: '우 스피커', p: speakerR, set: setSpeakerR, score: null },
                    { key: 'ls', label: '청취자', p: listener, set: setListener, score: listenerScore(listener.x, listener.y) },
                  ] as const).map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td className={s.cellMono}>
                        <input
                          type="number" inputMode="decimal" step={0.05} min={0} max={Wn}
                          className={s.posInput}
                          aria-label={`${row.label} 가로 위치 (m)`}
                          value={posDrafts[`${row.key}x`] ?? String(Math.round(row.p.x * Wn * 100) / 100)}
                          onChange={(e) => {
                            setPosDrafts((prev) => ({ ...prev, [`${row.key}x`]: e.target.value }))
                            const n = parseFloat(e.target.value)
                            if (Number.isFinite(n) && n >= 0 && n <= Wn) row.set({ ...row.p, x: n / Wn })
                          }}
                          onBlur={() => setPosDrafts((prev) => { const next = { ...prev }; delete next[`${row.key}x`]; return next })}
                        />
                      </td>
                      <td className={s.cellMono}>
                        <input
                          type="number" inputMode="decimal" step={0.05} min={0} max={Ln}
                          className={s.posInput}
                          aria-label={`${row.label} 세로 위치 (m)`}
                          value={posDrafts[`${row.key}y`] ?? String(Math.round(row.p.y * Ln * 100) / 100)}
                          onChange={(e) => {
                            setPosDrafts((prev) => ({ ...prev, [`${row.key}y`]: e.target.value }))
                            const n = parseFloat(e.target.value)
                            if (Number.isFinite(n) && n >= 0 && n <= Ln) row.set({ ...row.p, y: n / Ln })
                          }}
                          onBlur={() => setPosDrafts((prev) => { const next = { ...prev }; delete next[`${row.key}y`]; return next })}
                        />
                        {row.key === 'ls' && <span className={s.posSub}>길이 {fmt(listener.y * 100, 0)}%</span>}
                      </td>
                      <td className={`${s.cellMono} ${row.score !== null ? s.cellAccent : ''}`}>{row.score !== null ? `${row.score}/100` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>38% 룰 (Wes Lachot)</strong>
            <p>
              스튜디오 디자이너 Wes Lachot이 널리 알린 가이드라인 — 청취자를 방 길이의
              {' '}<strong>38% 위치 (앞 벽에서)</strong>에 두면 1차 모드 노드(50%)·2차 노드(25%)와
              벽·중앙의 음압 최대점을 모두 피하는 절충 위치가 됩니다.<br />
              본인 방 기준 <strong>앞 벽에서 {fmt(Ln * 0.38, 2)}m</strong> 지점 (엄격한 룰이 아니라 출발점).<br />
              스피커는 청취자와 정삼각형(청취각 60°)이 표준 출발점 — 벽과의 거리는 일률 수치가 없고
              좌우 대칭을 지키며 청감·측정으로 조정하세요.
            </p>
          </div>
        </div>
      )}

      {/* ════════ 탭 3: 방 비율 진단 ════════ */}
      {tab === 'ratio' && (
        <div role="tabpanel" id="rm-panel-ratio" aria-labelledby="rm-tab-ratio" className={s.tabPanel}>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>방 비율 진단</p>
            <p className={s.heroValue} style={{ color: ratio.color }}>
              {ratio.diagnosis}등급 · <strong>{ratio.label}</strong>
            </p>
            <p className={s.heroSub}>
              본인 비율 <strong>{fmt(ratio.ratio.h, 2)} : {fmt(ratio.ratio.w, 2)} : {fmt(ratio.ratio.l, 2)}</strong>
              {' '}(H:W:L)
              {' · '}권장비 예 1 : 1.14 : 1.39 (Sepmeyer)
            </p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>진단 상세</span>
            <p className={s.tipBox}>{ratio.desc}</p>
            <div className={s.tableScroll} style={{ marginTop: 10 }}>
              <table className={s.detailTable}>
                <tbody>
                  <tr><td>본인 방 (H:W:L)</td><td className={s.cellMono}>1 : {fmt(Wn / Hn, 2)} : {fmt(Ln / Hn, 2)}</td></tr>
                  <tr><td>Sepmeyer 권장비 (A)</td><td className={s.cellMono}>1 : 1.14 : 1.39</td></tr>
                  <tr><td>Walker 조건식 (EBU·ITU)*</td><td className={s.cellMono} style={{ color: inBoltArea(Wn / Hn, Ln / Hn) ? 'var(--accent-ink)' : '#BE185D' }}>
                    {inBoltArea(Wn / Hn, Ln / Hn) ? '✓ 충족' : '✕ 미충족'}
                  </td></tr>
                </tbody>
              </table>
            </div>
            <p className={s.helpText}>
              * 권장 비율 등급과 Walker 조건식은 서로 다른 기준입니다 — Sepmeyer A처럼 권장 비율이면서
              Walker 영역 밖인 경우도 있습니다(아래 차트 참고).
            </p>
          </div>

          {/* Bolt Area 플로팅 */}
          <div className={s.card}>
            <span className={s.cardLabel}>Walker 권장 영역 (W/H × L/H) — Bolt Area의 공인 근사</span>
            <BoltAreaSVG W={Wn} L={Ln} H={Hn} />
            <p className={s.helpText}>
              Bolt(1946)가 정의한 곡선 영역의 공인 대수 근사 — Walker(BBC, 1993) 조건식
              1.1×(W/H) ≤ L/H ≤ 4.5×(W/H)−4, 그리고 L/H·W/H &lt; 3 (EBU Tech 3276·ITU-R BS.1116 채택.
              긴 변을 L로 평가). 본인 방 위치(&lsquo;내 방&rsquo; 표시 점)가 초록 영역 안에 있으면 저주파 모드 분포가 대체로 고른 비율.<br />
              ※ 권장 비율과 Walker 영역은 <strong>서로 다른 기준</strong>이라 어긋날 수 있습니다 —
              Sepmeyer A(⭐, 1:1.14:1.39)가 대표적으로 영역 밖입니다. 비율 등급이 좋으면 Walker 위반을
              과도하게 걱정할 필요는 없습니다.
            </p>
          </div>

          {/* Bonello criterion */}
          <div className={s.card}>
            <span className={s.cardLabel}>Bonello criterion (1/3 옥타브 모드 분포)</span>
            <div className={s.bonelloGrid}>
              {bonello.map((b, i) => {
                const w = (b.count / maxBonello) * 100
                const isPrev = i > 0 ? bonello[i - 1].count : 0
                const isWorse = i > 0 && b.count < isPrev   // 조건 ①: 위 대역에서 줄면 위반
                const bad = isWorse || b.coincidentViolation // 조건 ②: 중복 모드 + 대역 5개 미만
                return (
                  <div key={b.freq} className={s.bonelloRow}>
                    <span className={s.bonelloLabel}>{b.freq}Hz</span>
                    <div className={s.bonelloTrack}>
                      <div
                        className={s.bonelloFill}
                        style={{
                          width: `${Math.max(w, 4)}%`,
                          background: bad ? '#BE185D' : (b.count === 0 ? '#444' : 'var(--teal-700)'),
                        }}
                      >
                        <span className={s.bonelloVal}>{b.count}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            <p className={s.helpText}>
              Bonello(1981) 두 조건 — ✓ <strong style={{ color: 'var(--teal-700)' }}>비감소</strong>: 위 대역으로 갈수록 모드 수가 줄지 않아야
              (급증은 정상) · <strong style={{ color: '#BE185D' }}>중복 모드</strong>: 같은 주파수에 겹친 모드는
              그 대역 모드 수가 5개 이상일 때만 허용<br />
              ※ 원 기준 대역 10~200Hz 중 20Hz 이상 표시. 참고 지표 — 충족이 좋은 저역 응답을
              보장하지는 않습니다(Welti 2009, AES 7849).
            </p>
          </div>
        </div>
      )}

      {/* ════════ 탭 4: 트랩·튜닝 ════════ */}
      {tab === 'traps' && (
        <div role="tabpanel" id="rm-panel-traps" aria-labelledby="rm-tab-traps" className={s.tabPanel}>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>베이스 트랩 권장</p>
            <p className={s.heroValue}>
              슈로더 미만 모드 <strong><RollingNumber value={String(modes.filter((m) => m.freq < fSchroeder).length)} />개</strong>
            </p>
            <p className={s.heroSub}>
              표시 범위(20~300Hz) 중 {fmt(fSchroeder, 1)}Hz 미만 — 이 영역에 트랩 집중 권장
              {fSchroeder > 300 ? ' (슈로더가 표시 상한 300Hz를 넘어 실제 개수는 더 많음)' : ''}
            </p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>베이스 트랩 4종 비교</span>
            <div className={s.trapGrid}>
              {TRAPS.map((t) => (
                <div key={t.id} className={s.trapCard} style={{ borderTopColor: t.color }}>
                  <p className={s.trapHead}>
                    <strong>{t.label}</strong>
                  </p>
                  <p className={s.trapEffective}>유효 주파수 <strong>{t.effectiveFrom}Hz~</strong></p>
                  <p className={s.trapSpec}>두께: <strong>{t.thicknessMm}</strong></p>
                  <p className={s.trapSpec}>위치: {t.position}</p>
                  <p className={s.trapDesc}>{t.desc}</p>
                  <div className={s.trapPriceRow}>
                    <span>{t.diyPrice}</span>
                    <span>{t.proPrice}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>시공 가이드 (우선순위)</strong>
            <p>
              1. <strong>코너 트랩 3~4개</strong>를 앞 양쪽 코너 + 뒤 1개 (필수)<br />
              2. <strong>1차 반사 지점 벽 트랩</strong> 4개 (스피커-청취자 사이 측벽)<br />
              3. <strong>천장 클라우드</strong> 1~2개 (청취자 머리 위)<br />
              4. 부밍 주파수 특정되면 <strong>멤브레인·헬름홀츠</strong> 추가<br />
              5. 측정 마이크 + REW로 사후 검증<br />
              <br />
              일반 거실 기본 패키지 <strong>50~100만원 (DIY)</strong> / <strong>100~300만원 (완제품)</strong>
            </p>
          </div>

          <div className={s.warnCardStrong}>
            <strong>본인 방 권장 트랩 수량 (참고)</strong>
            <p>
              체적 <strong>{fmt(Wn * Ln * Hn, 1)} m³</strong> 기준:<br />
              • 코너 트랩: <strong>{Math.max(3, Math.min(8, Math.ceil(Wn * Ln * Hn / 15)))}개</strong><br />
              • 벽 트랩: <strong>{Math.max(2, Math.min(8, Math.ceil(Wn * Ln / 8)))}개</strong><br />
              • 천장 클라우드: <strong>{Math.max(1, Math.min(4, Math.ceil(Wn * Ln / 12)))}개</strong><br />
              ※ 일반 가이드 — 실제 측정으로 조정 필요
            </p>
          </div>
        </div>
      )}

      {/* 크로스링크 */}
      <Link href="/tools/edu/sound-speed" className={s.crossLink}>
        음속 계산기 → 천둥 거리·반향·RT60·에코까지
      </Link>
    </div>
  )
}

/* ─────────────────────────────────────────────
   ModeBarChart — 주파수 막대 차트
   ───────────────────────────────────────────── */
interface BarProps { modes: { freq: number; type: 'axial' | 'tangential' | 'oblique'; strength: number }[]; schroeder: number }

function ModeBarChart({ modes, schroeder }: BarProps) {
  /* 모바일에서 가로 스크롤이 생기지 않도록 viewBox를 좁혀 100% 폭에 맞춤 */
  const W = 480
  const H = 196
  const padL = 28
  const padR = 12
  const padT = 18
  const padB = 26
  const fMin = 20
  const fMax = 300
  const xScale = (f: number) => padL + ((f - fMin) / (fMax - fMin)) * (W - padL - padR)
  const yBase = H - padB
  const yMax = padT
  const yScale = (s: number) => yBase - s * (yBase - yMax)

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: '100%', height: 'auto', maxWidth: '100%', display: 'block' }}
    >
      {/* 격자 */}
      {[20, 50, 100, 150, 200, 250, 300].map((f) => (
        <g key={f}>
          <line x1={xScale(f)} y1={padT} x2={xScale(f)} y2={yBase} stroke="var(--border)" strokeWidth="0.5" />
          <text x={xScale(f)} y={H - 8} fill="var(--muted)" fontSize="13" textAnchor="middle">{f}</text>
        </g>
      ))}
      {/* 강도 라벨 */}
      {[0.5, 0.7, 1.0].map((s) => (
        <g key={s}>
          <line x1={padL} y1={yScale(s)} x2={W - padR} y2={yScale(s)} stroke="var(--border)" strokeWidth="0.3" strokeDasharray="2,3" />
          <text x={padL - 4} y={yScale(s) + 3} fill="var(--muted)" fontSize="11" textAnchor="end">{s}</text>
        </g>
      ))}
      {/* 슈로더 라인 */}
      {schroeder >= fMin && schroeder <= fMax && (
        <g>
          <line x1={xScale(schroeder)} y1={padT - 4} x2={xScale(schroeder)} y2={yBase + 4} stroke="#B45309" strokeWidth="1.5" strokeDasharray="3,2" />
          <text x={xScale(schroeder)} y={padT - 6} fill="#B45309" fontSize="12" textAnchor="middle" fontWeight="700">슈로더</text>
        </g>
      )}
      {/* 모드 막대 */}
      {modes.map((m, i) => {
        if (m.freq < fMin || m.freq > fMax) return null
        const x = xScale(m.freq)
        const y = yScale(m.strength)
        return (
          <rect
            key={i}
            x={x - 1.5}
            y={y}
            width={3}
            height={yBase - y}
            fill={MODE_COLORS[m.type]}
            opacity={0.8}
          >
            <title>{`${m.freq.toFixed(1)}Hz · ${MODE_LABELS[m.type]}`}</title>
          </rect>
        )
      })}
      {/* X축 + 단위 */}
      <line x1={padL} y1={yBase} x2={W - padR} y2={yBase} stroke="var(--text)" strokeWidth="1" />
      <text x={W - padR} y={padT + 2} fill="var(--muted)" fontSize="11" textAnchor="end">Hz</text>
    </svg>
  )
}

/* ─────────────────────────────────────────────
   RoomPlanSVG — 방 평면도 (인터랙티브)
   ───────────────────────────────────────────── */
interface PlanProps {
  W: number; L: number
  speakerL: { x: number; y: number }
  speakerR: { x: number; y: number }
  listener: { x: number; y: number }
  onSpeakerLChange: (p: { x: number; y: number }) => void
  onSpeakerRChange: (p: { x: number; y: number }) => void
  onListenerChange: (p: { x: number; y: number }) => void
}

function RoomPlanSVG({ W, L, speakerL, speakerR, listener, onSpeakerLChange, onSpeakerRChange, onListenerChange }: PlanProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [drag, setDrag] = useState<'sL' | 'sR' | 'listener' | null>(null)

  /* SVG 표시 영역 (정사각형 가까이 유지) */
  const maxDim = 360
  const aspect = W / L
  const w = aspect >= 1 ? maxDim : maxDim * aspect
  const h = aspect >= 1 ? maxDim / aspect : maxDim
  const pad = 30
  const totalW = w + pad * 2
  const totalH = h + pad * 2

  /* 음압 컬러맵: 격자 셀 */
  const cellsX = 24
  const cellsY = 24
  const cells: { x: number; y: number; p: number }[] = []
  for (let i = 0; i < cellsX; i++) {
    for (let j = 0; j < cellsY; j++) {
      const xRel = (i + 0.5) / cellsX
      const yRel = (j + 0.5) / cellsY
      cells.push({ x: i, y: j, p: pressureAt(xRel, yRel) })
    }
  }

  /* 마우스/터치 이벤트 */
  const moveMarkerByKey = (e: React.KeyboardEvent, which: 'sL' | 'sR' | 'listener') => {
    const step = e.shiftKey ? 0.005 : 0.02
    let dx = 0, dy = 0
    if (e.key === 'ArrowLeft') dx = -step
    else if (e.key === 'ArrowRight') dx = step
    else if (e.key === 'ArrowUp') dy = -step
    else if (e.key === 'ArrowDown') dy = step
    else return
    e.preventDefault()
    const cur = which === 'sL' ? speakerL : which === 'sR' ? speakerR : listener
    const next = { x: Math.max(0, Math.min(1, cur.x + dx)), y: Math.max(0, Math.min(1, cur.y + dy)) }
    if (which === 'sL') onSpeakerLChange(next)
    else if (which === 'sR') onSpeakerRChange(next)
    else onListenerChange(next)
  }

  const startDrag = (e: React.PointerEvent, which: 'sL' | 'sR' | 'listener') => {
    e.preventDefault()
    /* 캡처 없으면 마커 밖으로 나가는 순간 드래그가 끊긴다 */
    try { svgRef.current?.setPointerCapture(e.pointerId) } catch {}
    setDrag(which)
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const xRel = Math.max(0, Math.min(1, ((e.clientX - rect.left) / rect.width * totalW - pad) / w))
    const yRel = Math.max(0, Math.min(1, ((e.clientY - rect.top) / rect.height * totalH - pad) / h))
    if (drag === 'sL') onSpeakerLChange({ x: xRel, y: yRel })
    else if (drag === 'sR') onSpeakerRChange({ x: xRel, y: yRel })
    else if (drag === 'listener') onListenerChange({ x: xRel, y: yRel })
  }

  return (
    <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
      <svg
        ref={svgRef}
        width={totalW}
        height={totalH}
        viewBox={`0 0 ${totalW} ${totalH}`}
        style={{ touchAction: drag ? 'none' : 'auto', userSelect: 'none', maxWidth: '100%', height: 'auto' }}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        {/* 음압 컬러맵 */}
        {cells.map((c, i) => {
          const cellW = w / cellsX
          const cellH = h / cellsY
          const x = pad + c.x * cellW
          const y = pad + c.y * cellH
          // p (0~1) → 색상: 0=초록(노드, 좋음), 1=빨강(최대, 나쁨)
          const r = Math.floor(255 * c.p)
          const g = Math.floor(180 * (1 - c.p))
          const opacity = 0.18 + c.p * 0.25
          return (
            <rect key={i} x={x} y={y} width={cellW} height={cellH} fill={`rgb(${r},${g},90)`} opacity={opacity} />
          )
        })}
        {/* 방 외곽선 */}
        <rect x={pad} y={pad} width={w} height={h} fill="none" stroke="var(--text)" strokeWidth="2" />
        {/* 38% 라인 */}
        <line x1={pad} y1={pad + h * 0.38} x2={pad + w} y2={pad + h * 0.38} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="6,4" />
        <text x={pad + w + 4} y={pad + h * 0.38 + 4} fill="var(--accent-ink)" fontSize="10">38%</text>
        {/* 가로/세로 치수 */}
        <text x={pad + w / 2} y={pad - 8} fill="var(--muted)" fontSize="11" textAnchor="middle">{fmt(W, 1)}m (가로 W)</text>
        <text x={pad - 8} y={pad + h / 2} fill="var(--muted)" fontSize="11" textAnchor="middle" transform={`rotate(-90, ${pad - 8}, ${pad + h / 2})`}>
          {fmt(L, 1)}m (세로 L)
        </text>
        {/* 앞 벽 라벨 */}
        <text x={pad + w / 2} y={pad + 14} fill="var(--muted)" fontSize="11" textAnchor="middle">앞 벽 (스피커 면)</text>
        <text x={pad + w / 2} y={pad + h - 6} fill="var(--muted)" fontSize="11" textAnchor="middle">뒤 벽</text>

        {/* 청취자 (드래그) */}
        <g
          className={s.planMarker}
          role="button"
          tabIndex={0}
          aria-label="청취자 위치 — 화살표 키로 이동 (Shift: 미세 이동)"
          onPointerDown={(e) => startDrag(e, 'listener')}
          onKeyDown={(e) => moveMarkerByKey(e, 'listener')}
          style={{ cursor: 'pointer', touchAction: 'none' }}
        >
          <circle cx={pad + listener.x * w} cy={pad + listener.y * h} r={16} fill="color-mix(in srgb, var(--cyan-600) 25%, transparent)" />
          <circle cx={pad + listener.x * w} cy={pad + listener.y * h} r={12} fill="var(--cyan-600)" stroke="#000" strokeWidth="1.5" />
          <text x={pad + listener.x * w} y={pad + listener.y * h + 4} fontSize="14" textAnchor="middle">🪑</text>
        </g>

        {/* 좌 스피커 */}
        <g
          className={s.planMarker}
          role="button"
          tabIndex={0}
          aria-label="좌 스피커 위치 — 화살표 키로 이동 (Shift: 미세 이동)"
          onPointerDown={(e) => startDrag(e, 'sL')}
          onKeyDown={(e) => moveMarkerByKey(e, 'sL')}
          style={{ cursor: 'pointer', touchAction: 'none' }}
        >
          <circle cx={pad + speakerL.x * w} cy={pad + speakerL.y * h} r={11} fill="var(--orange-600)" stroke="#000" strokeWidth="1.5" />
          <text x={pad + speakerL.x * w} y={pad + speakerL.y * h + 4} fontSize="13" textAnchor="middle">L</text>
        </g>

        {/* 우 스피커 */}
        <g
          className={s.planMarker}
          role="button"
          tabIndex={0}
          aria-label="우 스피커 위치 — 화살표 키로 이동 (Shift: 미세 이동)"
          onPointerDown={(e) => startDrag(e, 'sR')}
          onKeyDown={(e) => moveMarkerByKey(e, 'sR')}
          style={{ cursor: 'pointer', touchAction: 'none' }}
        >
          <circle cx={pad + speakerR.x * w} cy={pad + speakerR.y * h} r={11} fill="var(--orange-600)" stroke="#000" strokeWidth="1.5" />
          <text x={pad + speakerR.x * w} y={pad + speakerR.y * h + 4} fontSize="13" textAnchor="middle">R</text>
        </g>

        {/* 스피커-청취자 정삼각형 가이드 */}
        <line x1={pad + speakerL.x * w} y1={pad + speakerL.y * h} x2={pad + listener.x * w} y2={pad + listener.y * h} stroke="rgba(234, 88, 12, 0.4)" strokeWidth="1" strokeDasharray="3,3" />
        <line x1={pad + speakerR.x * w} y1={pad + speakerR.y * h} x2={pad + listener.x * w} y2={pad + listener.y * h} stroke="rgba(234, 88, 12, 0.4)" strokeWidth="1" strokeDasharray="3,3" />
        <line x1={pad + speakerL.x * w} y1={pad + speakerL.y * h} x2={pad + speakerR.x * w} y2={pad + speakerR.y * h} stroke="rgba(234, 88, 12, 0.4)" strokeWidth="1" strokeDasharray="3,3" />
      </svg>
    </div>
  )
}

/* ─────────────────────────────────────────────
   BoltAreaSVG — Bolt Area 플로팅
   ───────────────────────────────────────────── */
function BoltAreaSVG({ W, L, H }: { W: number; L: number; H: number }) {
  /* 판정(inBoltArea)과 동일하게 긴 변을 L로 정규화 — W↔L 스왑 시 점·판정이 함께 움직인다 */
  const wlRatio = Math.min(W, L) / H
  const llRatio = Math.max(W, L) / H

  const svgW = 360
  const svgH = 280
  const padL = 36
  const padR = 12
  const padT = 12
  const padB = 28
  const xMin = 1.0, xMax = 2.6
  const yMin = 1.0, yMax = 2.6
  const xScale = (v: number) => padL + ((v - xMin) / (xMax - xMin)) * (svgW - padL - padR)
  const yScale = (v: number) => svgH - padB - ((v - yMin) / (yMax - yMin)) * (svgH - padT - padB)

  /* 안전 영역 — 판정 함수와 같은 Walker 쐐기식(EBU 3276·ITU-R BS.1116)을 차트 범위로 클리핑.
     꼭짓점: 두 직선 교점(1.176, 1.294) → 상한선이 y=2.6에 닿는 x=(2.6−(−4))/4.5 → 하한선 y=2.6의 x=2.6/1.1 */
  const apexX = (0 - WALKER.upIntercept) / (WALKER.upSlope - WALKER.lowSlope)
  const apexY = WALKER.lowSlope * apexX
  const upX = (yMax - WALKER.upIntercept) / WALKER.upSlope
  const lowX = Math.min(yMax / WALKER.lowSlope, xMax)
  const safePoly = `
    ${xScale(apexX)},${yScale(apexY)}
    ${xScale(upX)},${yScale(yMax)}
    ${xScale(lowX)},${yScale(Math.min(yMax, WALKER.lowSlope * lowX))}
  `
  /* 점이 차트 범위 밖이면 가장자리에 클램프해 표시(숨기면 판정과 대조 불가) */
  const dotWl = Math.min(xMax, Math.max(xMin, wlRatio))
  const dotLl = Math.min(yMax, Math.max(yMin, llRatio))
  const dotClamped = dotWl !== wlRatio || dotLl !== llRatio

  return (
    <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
      <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
        {/* 격자 */}
        {[1.0, 1.5, 2.0, 2.5].map((v) => (
          <g key={`gx-${v}`}>
            <line x1={xScale(v)} y1={padT} x2={xScale(v)} y2={svgH - padB} stroke="var(--border)" strokeWidth="0.4" />
            <text x={xScale(v)} y={svgH - 10} fill="var(--muted)" fontSize="10" textAnchor="middle">{v}</text>
          </g>
        ))}
        {[1.0, 1.5, 2.0, 2.5].map((v) => (
          <g key={`gy-${v}`}>
            <line x1={padL} y1={yScale(v)} x2={svgW - padR} y2={yScale(v)} stroke="var(--border)" strokeWidth="0.4" />
            <text x={padL - 6} y={yScale(v) + 3} fill="var(--muted)" fontSize="10" textAnchor="end">{v}</text>
          </g>
        ))}
        {/* 안전 영역 */}
        <polygon points={safePoly} fill="rgba(13, 148, 136, 0.18)" stroke="var(--teal-600)" strokeWidth="1.5" />
        {/* Sepmeyer 권장비 점 */}
        <circle cx={xScale(1.14)} cy={yScale(1.39)} r={6} fill="var(--amber-600)" stroke="#000" strokeWidth="0.5" />
        <text x={xScale(1.14) + 8} y={yScale(1.39) + 4} fill="#B45309" fontSize="9">Sepmeyer ⭐</text>
        {/* 정육면체 (위험) */}
        <circle cx={xScale(1.0)} cy={yScale(1.0)} r={5} fill="var(--pink-600)" stroke="#000" strokeWidth="0.5" />
        <text x={xScale(1.0) + 7} y={yScale(1.0) + 4} fill="#BE185D" fontSize="9">정육면체</text>
        {/* 본인 방 (범위 밖이면 가장자리 클램프 + 표시) */}
        <g>
          <circle cx={xScale(dotWl)} cy={yScale(dotLl)} r={9} fill="var(--accent)" stroke="#000" strokeWidth="1.5" />
          <text x={xScale(dotWl)} y={yScale(dotLl) - 14 < 10 ? yScale(dotLl) + 22 : yScale(dotLl) - 14} fill="var(--accent-ink)" fontSize="11" textAnchor="middle" fontWeight="700">
            내 방{dotClamped ? ' (차트 밖)' : ''}
          </text>
        </g>
        {/* 축 라벨 */}
        <text x={svgW / 2} y={svgH - 1} fill="var(--text)" fontSize="11" textAnchor="middle">W / H (가로/높이)</text>
        <text x={padL - 28} y={svgH / 2} fill="var(--text)" fontSize="11" textAnchor="middle" transform={`rotate(-90, ${padL - 28}, ${svgH / 2})`}>L / H (세로/높이)</text>
      </svg>
    </div>
  )
}
