'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import s from './kinship.module.css'
import {
  STEPS, NODES, MAX_DEPTH, PRESETS,
  resolvePath, allowedSteps, isBackStep, pick, isLegalRelative, pathText, stepLabelAt,
  searchKin, describeNode, treeLayout, treeName, treeNameBreak, jong,
  type Gender, type StepId, type KinHit,
} from './kinshipData'
import ResultBand from '@/components/ResultBand'

const STORAGE_KEY = 'youtil:kinship:state-v1'
const VALID_STEPS = new Set(STEPS.map((st) => st.id))
const GENDER_KO: Record<Gender, string> = { male: '남성', female: '여성' }

export default function KinshipClient() {
  const [gender, setGender] = useState<Gender>('male')
  const [steps, setSteps] = useState<StepId[]>(['F', 'OB'])
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /* 호칭으로 찾기 — 검색어는 저장하지 않는다(경로·성별만 저장) */
  const [q, setQ] = useState('')
  const [searchNote, setSearchNote] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  /* localStorage — 무검증 복원 금지 */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j = JSON.parse(raw)
      const g: Gender | null = j.gender === 'male' || j.gender === 'female' ? j.gender : null
      const st: StepId[] | null = Array.isArray(j.steps) && j.steps.length <= MAX_DEPTH && j.steps.every((x: unknown) => typeof x === 'string' && VALID_STEPS.has(x as StepId))
        ? (j.steps as StepId[]) : null
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 1회 localStorage 복원 (dsr 패턴)
      if (g) setGender(g)
      /* 경로는 성별 게이트 통과 여부까지 확인 후 복원 */
      if (g && st && resolvePath(st, g).blockedAt === null) setSteps(st)
    } catch {}
  }, [])
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ gender, steps })) } catch {}
  }, [gender, steps])

  const result = useMemo(() => resolvePath(steps, gender), [steps, gender])
  const allowed = useMemo(() => new Set(allowedSteps(steps, gender)), [steps, gender])
  const hits = useMemo(() => searchKin(q, gender), [q, gender])
  const node = result.node
  const legal = node && node.id !== 'me' ? isLegalRelative(node) : null

  const [resetNotice, setResetNotice] = useState(false)

  function switchGender(g: Gender) {
    setGender(g)
    setSearchNote(null)
    /* 성별 전환으로 경로가 무효화되면(남편/아내 시작) 초기화 */
    if (resolvePath(steps, g).blockedAt !== null) {
      setSteps([])
      setResetNotice(true)
    }
  }

  function pushStep(id: StepId) {
    if (steps.length >= MAX_DEPTH) return
    if (!allowed.has(id)) return
    setResetNotice(false)
    setSearchNote(null)
    setSteps([...steps, id])
  }

  /** 찾은 호칭 열기 — 그 말을 쓰는 화자 성별로 맞추고, 가장 짧은 경로로 */
  function openHit(h: KinHit) {
    const g = h.genders.includes(gender) ? gender : h.genders[0]
    const path = h.steps[g]
    if (!path) return
    setGender(g)
    setSteps(path)
    setResetNotice(false)
    setQ('')
    setSearchNote(g !== gender ? `「${h.term}」${jong(h.term) ? '은' : '는'} ${GENDER_KO[g]} 화자가 쓰는 말이라 '나는 ${GENDER_KO[g]}'으로 바꿨어요.` : null)
    searchRef.current?.blur() // 휴대폰 키보드를 닫아 결과가 보이게
  }

  async function copyResult() {
    if (!node || node.id === 'me') return
    const lines = [
      `[가족 호칭 계산기]`,
      `${pathText(steps, gender)} = ${pick(node.call, gender)}`,
      node.ref ? `지칭: ${node.ref}` : '',
      chonText(node),
      ``,
      `https://youtil.kr/tools/life/kinship`,
    ].filter(Boolean)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
    copyTimer.current = setTimeout(() => setCopied('idle'), 1500)
  }

  const query = q.trim()

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        sources={[
          { label: '국립국어원 표준 언어 예절 (2011)', href: 'https://www.korean.go.kr/front/reportData/reportDataView.do?mn_id=207&report_seq=772' },
          { label: '국립국어원 우리, 뭐라고 부를까요? (2020)', href: 'https://www.korean.go.kr/front/etcData/etcDataView.do?mn_id=208&etc_seq=648' },
          { label: '민법 제767~777조 (친족·촌수)', href: 'https://www.law.go.kr/법령/민법' },
        ]}
        related={[
          { href: '/tools/date/age', label: '나이 계산기' },
          { href: '/tools/life/zodiac', label: '띠·별자리' },
          { href: '/tools/date/lunar', label: '양력↔음력' },
        ]}
      >
        호칭어(부를 때)와 지칭어(남에게 말할 때)는 다를 수 있습니다. 표준 언어 예절 기준이며, 집안·지역 관행과 다를 수 있습니다.
      </Disclaimer>

      {/* 입력 — 호칭 찾기·성별·관계 따라가기를 카드 한 장에 (휴대폰에서 스크롤을 줄여 결과까지, 2026-12) */}
      <div className={s.card}>
        {/* 호칭으로 찾기 — '매형'·'외삼촌'을 넣으면 그 관계로 (2026-12-09) */}
        <form
          role="search"
          className={s.search}
          onSubmit={(e) => { e.preventDefault(); if (hits[0]) openHit(hits[0]) }}
        >
          <label htmlFor="ks-q" className={s.secLabel}>호칭으로 찾기</label>
          <div className={`ui-input ui-text ${s.searchBox}`}>
            <svg className={s.searchIcon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="10" cy="10" r="6.5" />
              <path d="M15 15l5.5 5.5" />
            </svg>
            <input
              ref={searchRef}
              id="ks-q"
              type="search"
              value={q}
              onChange={(e) => { setQ(e.target.value); setSearchNote(null) }}
              placeholder="예: 매형, 외삼촌, 처남댁, 사돈총각"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby="ks-q-status"
            />
          </div>
          <p id="ks-q-status" className="srOnly" aria-live="polite">
            {query ? (hits.length ? `찾은 관계 ${hits.length}개` : '맞는 호칭이 없습니다') : ''}
          </p>
          {query && (hits.length > 0 ? (
            <ul className={s.hitList}>
              {hits.map((h) => {
                const g = h.genders.includes(gender) ? gender : h.genders[0]
                const n = NODES[h.id]
                return (
                  <li key={h.id}>
                    <button type="button" className={s.hitBtn} onClick={() => openHit(h)}>
                      <span className={s.hitTop}>
                        <strong className={s.hitTerm}>{h.term}</strong>
                        <span className={s.hitDesc}>{describeNode(h.id, g)}</span>
                      </span>
                      <span className={s.hitSub}>
                        부를 때 {pick(n.call, g)}{h.genders.length === 1 ? ` · ${GENDER_KO[g]} 화자` : ''}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className={s.hitEmpty}>
              「{query}」에 맞는 호칭을 찾지 못했어요. 띄어쓰기를 빼고 다시 써 보거나, 아래 버튼으로 관계를 따라가 보세요.
            </p>
          ))}
          {searchNote && <p className={s.searchNote}>{searchNote}</p>}
        </form>

        {/* 나의 성별 — 이름표 옆 두 칸 */}
        <div className={`${s.sec} ${s.genderLine}`}>
          <span className={s.secLabel} id="ks-gender-label">나는</span>
          <div className={s.genderRow} role="group" aria-labelledby="ks-gender-label">
            <button type="button" aria-pressed={gender === 'male'} className={`${s.genderBtn} ${gender === 'male' ? s.genderActive : ''}`} onClick={() => switchGender('male')}>남성</button>
            <button type="button" aria-pressed={gender === 'female'} className={`${s.genderBtn} ${gender === 'female' ? s.genderActive : ''}`} onClick={() => switchGender('female')}>여성</button>
          </div>
        </div>
        <p className={s.note}>형/오빠·매형/형부처럼 화자 성별에 따라 갈리는 호칭에 반영됩니다. 배우자 경로(남편/아내)도 성별에 맞게 열립니다.</p>

        {/* 경로 빌더 — '처음부터'는 구역 머리 오른쪽 */}
        <div className={s.sec}>
          <div className={s.secHead}>
            <span className={s.secLabel}>관계 따라가기 <span className={s.cardLabelHint}>({steps.length}/{MAX_DEPTH}단계)</span></span>
            <button type="button" className={s.resetBtn} onClick={() => { setSteps([]); setSearchNote(null) }}>처음부터</button>
          </div>
          <div className={s.chipRow} aria-label="현재 관계 경로">
            <span className={s.chipMe}>나</span>
            {steps.map((id, i) => (
              <span key={i} className={s.chip}>
                <span className={s.chipArrow}>→</span>
                {stepLabelAt(result.trail[i] ?? 'me', id, gender)}
              </span>
            ))}
            {steps.length > 0 && (
              <button type="button" className={s.chipUndo} onClick={() => { setSteps(steps.slice(0, -1)); setSearchNote(null) }} aria-label="마지막 단계 되돌리기">⌫ 되돌리기</button>
            )}
          </div>
          <div className={s.stepGrid}>
            {STEPS.map((st) => {
              const ok = allowed.has(st.id)
              return (
                <button
                  key={st.id}
                  type="button"
                  className={s.stepBtn}
                  disabled={!ok}
                  title={ok ? `${st.label} 단계 추가` : steps.length === 0 && (st.id === 'H' || st.id === 'W') ? '화자 성별에 따라 열리는 경로입니다 (남편 = 여성 화자 · 아내 = 남성 화자)' : steps.length >= MAX_DEPTH ? '최대 5단계까지 지원합니다' : isBackStep(result.trail, st.id) ? '바로 앞 사람으로 되돌아가는 단계입니다 — ⌫ 되돌리기를 누르세요' : '이 관계에서는 표준 호칭이 특정되지 않아 지원하지 않습니다'}
                  onClick={() => pushStep(st.id)}
                >
                  {st.label}
                </button>
              )
            })}
          </div>
          <p className={s.note}>
            버튼이 꺼져 있으면 그 방향은 표준 호칭이 특정되지 않는 경로입니다 (예: 아버지의 아들 = 나 또는 형제 — 형제는 첫 단계에서 선택). 남편/아내 버튼은 화자 성별에 따라 한쪽만 열립니다.{resetNotice && <strong> 배우자에서 시작한 경로는 성별 전환 시 초기화됩니다.</strong>}
          </p>
        </div>
      </div>
      {/* 결과 HERO */}
      {node && node.id !== 'me' ? (
        <ResultBand>
          <div className={`${s.hero} ui-receipt`} role="status">
            <p className={s.heroLead}>{pathText(steps, gender)}</p>
            <p className={s.heroValue}>{pick(node.call, gender)}</p>
            {node.ageVariant && (
              <p className={s.heroAge}>
                {node.ageVariant.basis ? `${node.ageVariant.basis} 나보다 위면 ` : '연상이면 '}
                <strong>{pick(node.ageVariant.older, gender)}</strong>
                {node.ageVariant.basis ? ' · 아래면 ' : ' · 연하면 '}
                <strong>{pick(node.ageVariant.younger, gender)}</strong>
              </p>
            )}
            <div className={s.heroMeta}>
              {node.ref && <span>지칭 <strong>{node.ref}</strong></span>}
              {node.hanja && <span>한자 <strong>{node.hanja}</strong></span>}
              <span>{chonText(node)}</span>
              <span className={s.groupBadge}>{node.group}</span>
            </div>
            {node.note && <p className={s.heroNote}>※ {node.note}</p>}
          </div>
        </ResultBand>
      ) : (
        <div className={s.heroEmpty} role="status">
          위 버튼으로 관계를 따라가거나 호칭으로 찾으면 여기 표시됩니다.
        </div>
      )}

      {/* 역방향 + 민법 */}
      {node && node.id !== 'me' && (
        <div className={s.twoCol}>
          <div className={s.card}>
            <span className={s.cardLabel}>거꾸로 — 그 사람은 나를</span>
            <p className={s.reverseText}>{pick(node.reverse, gender)}</p>
          </div>
          <div className={s.card}>
            <span className={s.cardLabel}>민법상 친족인가요?</span>
            <p className={s.legalText}>
              {legal?.relative ? '✓ 친족' : '✕ 친족 아님'}
              <span className={s.legalBasis}>{legal?.basis}</span>
            </p>
          </div>
        </div>
      )}

      {/* 가계도 — 화면 폭에 맞춘 세대 줄 배치(가로 스크롤 없음) */}
      {node && node.id !== 'me' && (
        <div className={s.card}>
          <span className={s.cardLabel}>관계 가계도</span>
          <TrailTree trail={result.trail} steps={steps} gender={gender} />
          <p className={s.treeLegend}>
            <span><LegendLine kind="parent" />부모·자녀</span>
            <span><LegendLine kind="sibling" />형제·자매</span>
            <span><LegendLine kind="spouse" />부부</span>
            <span>위가 윗세대</span>
          </p>
        </div>
      )}

      {node && node.id !== 'me' && (
        <button className={`${s.copyBtn} ${copied === 'ok' ? s.copied : ''}`} onClick={copyResult} type="button">
          {copied === 'ok' ? '✓ 복사됨' : copied === 'fail' ? '복사 실패 — 결과를 직접 선택해 주세요' : '결과 복사하기'}
        </button>
      )}

      {/* 프리셋 */}
      <div className={s.card}>
        <span className={s.cardLabel}>자주 찾는 관계</span>
        <div className={s.presetGrid}>
          {PRESETS.map((p) => {
            const needsGender = p.gender && p.gender !== gender
            return (
              <button
                key={p.label}
                type="button"
                className={s.presetBtn}
                onClick={() => {
                  if (p.gender) setGender(p.gender)
                  setResetNotice(false)
                  setSearchNote(null)
                  setSteps(p.steps)
                }}
              >
                {p.label}
                {needsGender && <span className={s.presetHint}>{p.gender === 'male' ? '남성 화자' : '여성 화자'} 기준</span>}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function chonText(node: { chon: number | null; kind: string }): string {
  if (node.kind === 'spouse') return '무촌 (배우자)'
  if (node.kind === 'none') return '촌수 없음'
  if (node.chon === null) return ''
  return node.kind === 'blood' ? `${node.chon}촌 혈족` : `인척 ${node.chon}촌`
}

/* ─────────────────────────────────────────────
   TrailTree — 경로 가계도 (2026-12-09 화면 폭 맞춤)
   세대 = 줄(위가 윗세대), 형제·배우자 = 오른쪽 칸. 칸은 CSS 그리드로 화면 폭을 나눠 쓰고(최대 4칸),
   선은 칸 가운데끼리 잇는 SVG(가로 비율만 늘어나고 선 굵기는 그대로) — 칸 상자가 선 위를 덮는다.
   ───────────────────────────────────────────── */
const TREE_ROW = 64

function TrailTree({ trail, steps, gender }: { trail: string[]; steps: StepId[]; gender: Gender }) {
  const L = treeLayout(trail, steps)
  const names = L.cells.map((c) => treeName(NODES[c.id], gender))
  const tight = L.cols >= 4 // 4칸이면 칸이 좁아(360px에서 약 70px) 글자를 13px로
  const last = L.cells.length - 1
  const cx = (i: number) => (L.cells[i].col + 0.5) * 100
  const cy = (i: number) => (L.genTop - L.cells[i].gen + 0.5) * TREE_ROW
  return (
    <div
      className={`${s.tree} ${tight ? s.treeTight : ''}`}
      role="img"
      aria-label={`가계도: 나에서 ${names[last]}까지 — ${pathText(steps, gender)}`}
      style={{
        gridTemplateColumns: `repeat(${L.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${L.rows}, ${TREE_ROW}px)`,
        maxWidth: L.cols * 150,
      }}
    >
      <svg className={s.treeLines} viewBox={`0 0 ${L.cols * 100} ${L.rows * TREE_ROW}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {L.links.map((k, i) => {
          const x1 = cx(k.a), y1 = cy(k.a), x2 = cx(k.b), y2 = cy(k.b)
          if (k.kind === 'spouse') {
            return (
              <g key={i} className={s.treeSpouse}>
                <line x1={x1} y1={y1 - 2.5} x2={x2} y2={y2 - 2.5} />
                <line x1={x1} y1={y1 + 2.5} x2={x2} y2={y2 + 2.5} />
              </g>
            )
          }
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
      </svg>
      {L.cells.map((c, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`${s.treeBox} ${i === last ? s.treeLast : i === 0 ? s.treeMe : ''}`}
          style={{ gridColumn: c.col + 1, gridRow: L.genTop - c.gen + 1 }}
        >
          {treeNameBreak(names[i])}
        </span>
      ))}
    </div>
  )
}

function LegendLine({ kind }: { kind: 'parent' | 'sibling' | 'spouse' }) {
  return (
    <svg viewBox="0 0 22 12" aria-hidden="true" focusable="false">
      {kind === 'parent' && <line x1="11" y1="0" x2="11" y2="12" />}
      {kind === 'sibling' && <line x1="0" y1="6" x2="22" y2="6" />}
      {kind === 'spouse' && (<g className={s.treeSpouse}><line x1="0" y1="3.5" x2="22" y2="3.5" /><line x1="0" y1="8.5" x2="22" y2="8.5" /></g>)}
    </svg>
  )
}
