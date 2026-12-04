'use client'

import { useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import ResultBand from '@/components/ResultBand'
import { AGENT_MAP, SITUATIONS, MIX_RISKS } from './cleaningData'
import s from './cleaning.module.css'

function recipe(sit: (typeof SITUATIONS)[number], volumeMl: number) {
  const agent = AGENT_MAP[sit.agentId]
  if (sit.gPerL && sit.gPerL > 0) {
    const g = Math.max(1, Math.round((volumeMl / 1000) * sit.gPerL))
    const tbsp = agent.gPerTbsp ? Math.round((g / agent.gPerTbsp) * 2) / 2 : null
    const sub = tbsp == null ? '' : tbsp >= 0.5 ? `약 ${tbsp}큰술` : '½큰술 미만'
    return { amount: `${g.toLocaleString('ko-KR')}g`, sub }
  }
  if (sit.mlPerL && sit.mlPerL > 0) {
    const ml = Math.max(1, Math.round((volumeMl / 1000) * sit.mlPerL))
    return { amount: `${ml.toLocaleString('ko-KR')}ml`, sub: sit.ratio || '' }
  }
  return { amount: '사용법 참고', sub: '' }
}

const VOL_MIN = 50
const VOL_MAX = 20000
/** 입력 문자열 → 계산용 ml (빈 값이면 null, 범위 밖은 50~20000으로 클램프) */
function parseVolume(raw: string): number | null {
  const n = parseFloat(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.min(VOL_MAX, Math.max(VOL_MIN, Math.round(n)))
}

const PRESETS = [
  { label: '분무기 500ml', v: 500 },
  { label: '세면대 2L', v: 2000 },
  { label: '양동이 5L', v: 5000 },
]

export default function CleaningClient() {
  const [sitId, setSitId] = useState('kitchen-oil')
  // 입력 중 값은 문자열로 그대로 두고(지우기·여러 자리 입력 가능), 계산할 때만 클램프
  const [volStr, setVolStr] = useState('500')
  const volume = parseVolume(volStr)

  const sit = SITUATIONS.find((x) => x.id === sitId) ?? SITUATIONS[0]
  const agent = AGENT_MAP[sit.agentId]
  const alt = sit.altId ? AGENT_MAP[sit.altId] : null
  const r = recipe(sit, volume ?? VOL_MIN)
  const usesVolume = !!((sit.gPerL && sit.gPerL > 0) || (sit.mlPerL && sit.mlPerL > 0))

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/life/laundry-dry', label: '빨래 건조 시간' },
          { href: '/tools/cooking/food-storage', label: '식재료 보관' },
          { href: '/tools/health/uv-protection', label: '자외선 지수' },
        ]}
      >
        <strong>안전이 최우선입니다.</strong> 한 번에 한 가지 세제만 쓰고, <strong>락스는 물로만 희석·단독·환기</strong>하세요. 락스를 산성(구연산·식초)·암모니아·과탄산과 섞으면 <strong>유독가스</strong>가 발생합니다. 희석량은 일반 권장 근사치이며 제품 라벨을 우선하세요.
      </Disclaimer>

      {/* 입력 — 청소 상황·물 용량을 카드 한 장에 */}
      <div className={s.card}>
        <span className={s.cardLabel} id="cl-sit-label">청소 상황 선택</span>
        <div className={s.sitGrid} role="group" aria-labelledby="cl-sit-label">
          {SITUATIONS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={sitId === x.id}
              aria-label={`${x.place} ${x.stain}`}
              className={`${s.sitBtn} ${sitId === x.id ? s.sitActive : ''}`}
              onClick={() => setSitId(x.id)}
            >
              <span className={s.sitPlace}>{x.place}</span>
              <span className={s.sitStain}>{x.stain}</span>
            </button>
          ))}
        </div>

        {/* 물 용량 (정량 사용 상황에선 숨김) — 이름표 옆 칸 */}
        {usesVolume && (
        <div className={s.sec}>
          <div className={s.volRow}>
            <label className={s.volLabel} htmlFor="cl-volume">만들 물 용량</label>
            <input
              id="cl-volume"
              className={s.input}
              type="text"
              inputMode="numeric"
              aria-label="만들 물 용량 (ml)"
              placeholder="50~20000"
              value={volStr}
              onChange={(e) => setVolStr(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
              onBlur={() => { const v = parseVolume(volStr); if (v != null) setVolStr(String(v)) }}
            />
            <span className={s.unit}>ml</span>
          </div>
          <div className={s.presetRow}>
            {PRESETS.map((p) => (
              <button
                key={p.v}
                type="button"
                aria-pressed={volume === p.v}
                className={`${s.preset} ${volume === p.v ? s.presetActive : ''}`}
                onClick={() => setVolStr(String(p.v))}
              >{p.label}</button>
            ))}
          </div>
        </div>
        )}
      </div>

      {/* 결과 — 레시피(결과 띠) */}
      <ResultBand>
      <div className={s.result}>
        <div className={s.resultHead}>
          {sit.place} · {sit.stain}
        </div>

        <div className={s.recipeBox} role="status">
          <span className={s.agentChip} style={{ background: agent.color }}>{agent.name}</span>
          <div className={s.recipeMain}>
            {usesVolume && volume == null ? (
              <>위에 만들 물 용량(ml)을 입력하세요</>
            ) : usesVolume && volume != null ? (
              <>물 <strong>{volume.toLocaleString('ko-KR')}ml</strong> + {agent.name} <strong style={{ color: agent.color }}>{r.amount}</strong></>
            ) : (
              <>{agent.name} <strong style={{ color: agent.color }}>정량 사용</strong> — 아래 사용법 참고</>
            )}
          </div>
          {r.sub && !(usesVolume && volume == null) && <div className={s.recipeSub}>{r.sub}{sit.hot ? ' · 따뜻한 물(40~60℃) 사용' : ''}</div>}
          {!r.sub && sit.hot && <div className={s.recipeSub}>따뜻한 물(40~60℃) 사용</div>}
        </div>

        <ol className={s.steps}>
          {sit.steps.map((st, i) => <li key={i}>{st}</li>)}
        </ol>

        <div className={s.metaRow}>
          {alt && (
            <div className={s.metaItem}>
              <span className={s.metaLabel}>대안 세제</span>
              <span>{alt.name} <span style={{ color: 'var(--muted)' }}>(농도·사용법이 다르니 제품 라벨 확인)</span></span>
            </div>
          )}
          <div className={s.metaItem}>
            <span className={s.metaLabel}>주의</span>
            <span>{sit.caution}</span>
          </div>
        </div>

        <div className={s.neverBox}>
          <strong>이 상황에서 함께 쓰지 마세요:</strong> {sit.never}
        </div>
      </div>
      </ResultBand>

      {/* 안전 — 혼합 금지 (항상 노출). 결과 바로 아래 — 입력 위에 두면 휴대폰에서 첫 입력칸이 1,000px 아래로 밀렸다(2026-12).
          고른 상황에서 피할 세제는 결과 카드의 '이 상황에서 함께 쓰지 마세요'가 먼저 보여 준다 */}
      <div className={s.safetyCard}>
        <div className={s.safetyHead}>절대 섞으면 안 되는 조합</div>
        <ul className={s.safetyList}>
          {MIX_RISKS.map((m, i) => (
            <li key={i} className={m.level === 'danger' ? s.riskDanger : s.riskCaution}>
              <strong>{m.combo}</strong> → {m.result}
            </li>
          ))}
        </ul>
        <p className={s.note} style={{ marginTop: 8 }}>
          아래 가이드의 <strong>세제별 특징 표</strong>에 10종의 pH·용도·주의사항이 정리돼 있습니다.
        </p>
      </div>

      {/* 응급 — 혼합 사고 시 */}
      <div className={s.safetyCard} style={{ background: 'rgba(234,88,12,0.06)', borderColor: 'rgba(234,88,12,0.35)' }}>
        <div className={s.safetyHead} style={{ color: 'color-mix(in srgb, var(--orange-600) 75%, var(--text))' }}>가스 흡입·혼합 사고 시</div>
        <ul className={s.safetyList}>
          <li>즉시 그 자리를 벗어나 창문·문을 열고 신선한 공기를 마신다</li>
          <li>피부·눈에 닿았으면 흐르는 물로 <strong>15분 이상</strong> 씻는다</li>
          <li>기침·호흡곤란·어지럼이 지속되면 <strong>119</strong>에 신고</li>
          <li>일반 면·부직포 마스크는 <strong>염소가스를 막지 못합니다</strong> — 애초에 섞지 않는 것이 유일한 예방입니다</li>
        </ul>
      </div>

      {/* 세제별 특징 10종 전체 표는 아래 가이드가 담당 — 같은 페이지 중복 노출 방지.
          여기서는 지금 고른 상황에 쓰이는 세제만 위 결과 카드에 표시된다. */}
    </div>
  )
}
