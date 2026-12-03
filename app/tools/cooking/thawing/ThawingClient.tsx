'use client'

import { useState, useMemo, useSyncExternalStore } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import s from './thawing.module.css'
import {
  FOOD_TIPS,
  KOREA_FROZEN_PRESETS,
  MICROWAVE_POWERS,
  QUICK_WARNINGS,
  evaluateRisk,
  reverseStartTime,
  type FoodKey,
  type Method,
} from './thawingUtils'
import ResultBand from '@/components/ResultBand'

type FrozenState = 'full' | 'partial'
type InitialTemp = 'fridge' | 'room' | 'hot'
type FreezerTemp = 'normal' | 'fast'

// thawFactor: 냉동 탭(얼리기) 계수 / fridgeFactor: 냉장 해동 식품 계수 / microFactor: 전자레인지 900W 기준 분/100g
const FOODS: { key: FoodKey; icon: string; label: string; thawFactor: number; microFactor: number; fridgeFactor: number; storageMin: number; storageMax: number; tip: string }[] = [
  { key: 'beef_pork', icon: '🥩', label: '소·돼지고기',   thawFactor: 2.5, microFactor: 1.8, fridgeFactor: 1.0,  storageMin: 3, storageMax: 6,  tip: '공기 최대한 제거·소분 냉동. 해동 후 24시간 내 조리 권장.' },
  { key: 'chicken',   icon: '🍗', label: '닭·가금류',     thawFactor: 2.0, microFactor: 1.7, fridgeFactor: 0.9,  storageMin: 2, storageMax: 3,  tip: '살모넬라 주의. 해동수 접촉 도구·도마 즉시 세척.' },
  { key: 'fish',      icon: '🐟', label: '생선·해산물',   thawFactor: 1.5, microFactor: 1.4, fridgeFactor: 0.8,  storageMin: 2, storageMax: 3,  tip: '해동 후 물기 제거. 비브리오 주의로 당일 조리 권장.' },
  { key: 'vegetable', icon: '🥦', label: '채소·과일',     thawFactor: 1.0, microFactor: 1.0, fridgeFactor: 0.5,  storageMin: 8, storageMax: 12, tip: '블랜칭 후 냉동 시 영양소·색 유지. 해동 없이 바로 조리 가능.' },
  { key: 'bread',     icon: '🍞', label: '빵·반죽',       thawFactor: 1.8, microFactor: 1.2, fridgeFactor: 0.45, storageMin: 2, storageMax: 3,  tip: '슬라이스 후 냉동하면 필요한 양만 해동 가능.' },
  { key: 'cooked',    icon: '🍱', label: '조리된 음식',   thawFactor: 1.2, microFactor: 1.5, fridgeFactor: 0.7,  storageMin: 1, storageMax: 3,  tip: '식힌 후 냉동. 해동 후 재가열 시 중심부 75°C에서 1분 이상 확인.' },
]

// 분 단위로 먼저 반올림한 뒤 시·분으로 나눔 ('1시간 60분' 방지)
function formatHours(h: number): { value: string; sub: string } {
  const totalMin = Math.round(h * 60)
  if (totalMin < 60) return { value: `${totalMin}`, sub: '분' }
  if (h < 10) {
    const hi = Math.floor(totalMin / 60)
    const mm = totalMin % 60
    return mm === 0 ? { value: `${hi}`, sub: '시간' } : { value: `${hi}시간 ${mm}분`, sub: '' }
  }
  return { value: `${Math.round(h * 10) / 10}`, sub: '시간' }
}

function formatMinutes(m: number): { value: string; sub: string } {
  const total = Math.round(m)
  if (total < 60) return { value: `${total}`, sub: '분' }
  const h = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? { value: `${h}`, sub: '시간' } : { value: `${h}시간 ${rest}분`, sub: '' }
}

/* 현재 시각 — SSR·하이드레이션 중엔 null(빌드 시각이 정적 HTML에 박히지 않도록),
   마운트 후 실제 시각을 쓰고 30초마다 갱신. 스냅샷은 모듈 변수에 캐시해 렌더 간 안정적으로 유지. */
let nowSnapshot = 0
const subscribeNow = (cb: () => void) => {
  nowSnapshot = Date.now()
  const id = setInterval(() => { nowSnapshot = Date.now(); cb() }, 30_000)
  return () => clearInterval(id)
}
const getNowSnapshot = () => nowSnapshot || (nowSnapshot = Date.now())
const getServerNowSnapshot = () => 0
function useNow(): Date | null {
  const ms = useSyncExternalStore(subscribeNow, getNowSnapshot, getServerNowSnapshot)
  return ms > 0 ? new Date(ms) : null
}

// 빈 값·하한 미만(0, 음수, 입력 중인 '5' 등) → 0(결과 숨김), 상한 초과만 max로 클램프.
// 하한으로 끌어올리면 입력칸과 다른 값의 결과가 나오므로 무효로 처리 (음수 두께 → NaN시간도 방지)
function clampPos(v: number, min: number, max: number): number {
  if (!Number.isFinite(v) || v < min) return 0
  return Math.min(max, v)
}

function addMinutesToNow(minutes: number, now: Date = new Date()): string {
  const eta = new Date(now.getTime() + minutes * 60 * 1000)
  const sameDay = eta.getDate() === now.getDate()
  const mm = String(eta.getMinutes()).padStart(2, '0')
  const hh = String(eta.getHours()).padStart(2, '0')
  if (sameDay) return `오늘 ${hh}:${mm}`
  const diffDays = Math.floor((eta.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / (24 * 60 * 60 * 1000))
  if (diffDays === 1) return `내일 ${hh}:${mm}`
  return `${eta.getMonth() + 1}월 ${eta.getDate()}일 ${hh}:${mm}`
}

// ── 해동 시간 탭 ──
function ThawTab() {
  const [food, setFood] = useState<FoodKey>('beef_pork')
  const [thickness, setThickness] = useState('3')
  const [weight, setWeight] = useState('500')
  const [frozen, setFrozen] = useState<FrozenState>('full')
  const [method, setMethod] = useState<Method>('fridge')
  const [copied, setCopied] = useState(false)
  // ★ 새 입력
  const [microPower, setMicroPower] = useState('700')
  const [reverseMode, setReverseMode] = useState(false)
  const [cookH, setCookH] = useState(19)
  const [cookM, setCookM] = useState(0)

  const f = FOODS.find(x => x.key === food)!
  // 입력 min/max로 클램프 (음수 → NaN시간 방지). 빈 값은 0으로 두어 결과를 숨김.
  const t = clampPos(parseFloat(thickness), 0.5, 20)
  const w = clampPos(parseFloat(weight), 50, 5000)
  const frozenFactor = frozen === 'full' ? 1.0 : 0.6
  const now = useNow()

  // 냉장 해동 기준 시간 (시간) — 질량 주도 모델 (USDA: 냉장 해동 약 10h/kg)
  // 10.8 × 식품계수 × 두께보정(√(두께/3)) × 무게보정((무게kg)^0.75) × 냉동상태보정
  const fridgeHours = useMemo(() => {
    if (!t || !w) return 0
    const thicknessFactor = Math.min(1.7, Math.max(0.5, Math.pow(t / 3, 0.5)))
    return 10.8 * f.fridgeFactor * thicknessFactor * Math.pow(w / 1000, 0.75) * frozenFactor
  }, [t, w, f.fridgeFactor, frozenFactor])

  const waterHours = fridgeHours / 7     // 흐르는 찬물 (냉장 대비 약 7배 빠름)
  const roomHours  = fridgeHours / 3     // 실온 (약 3배 빠름·비권장)
  // 전자레인지(900W 기준): 무게×식품계수 × 두께보정 × 냉동상태보정
  const microMinutes = useMemo(() => {
    if (!w || !t) return 0
    const thicknessFactor = Math.min(1.5, Math.max(0.7, Math.pow(t / 3, 0.4)))
    return (w / 100) * f.microFactor * thicknessFactor * frozenFactor
  }, [w, t, f.microFactor, frozenFactor])

  // 전자레인지 W 보정 — 선택한 출력을 결과(카드·히어로·ETA)에 반영
  const microPowerObj = MICROWAVE_POWERS.find(p => p.id === microPower) ?? MICROWAVE_POWERS[0]
  const adjustedMicroMinutes = microMinutes * microPowerObj.factor

  const methods: { key: Method; icon: string; name: string; sub: string; time: { value: string; sub: string }; totalMin: number; safety: { label: string; cls: string }; warning: string; cardCls: string; heroCls: string }[] = [
    {
      key: 'fridge',
      icon: '🧊',
      name: '냉장 해동 (4°C)',
      sub: '가장 안전한 방법',
      time: formatHours(fridgeHours),
      totalMin: fridgeHours * 60,
      safety: { label: '★★★★★ 안전', cls: s.safeHigh },
      warning: '세균 증식 억제. 해동 후 1~2일 내 조리.',
      cardCls: s.methodFridge,
      heroCls: '',
    },
    {
      key: 'water',
      icon: '💧',
      name: '흐르는 물 해동',
      sub: '15~20°C 물 · 밀봉 필수',
      time: formatHours(waterHours),
      totalMin: waterHours * 60,
      safety: { label: '★★★★ 주의', cls: s.safeMid },
      warning: '반드시 밀봉·흐르는 찬물. 최대 2시간 권장.',
      cardCls: s.methodWater,
      heroCls: '',
    },
    {
      key: 'room',
      icon: '🌡️',
      name: '실온 해동',
      sub: '비권장 · 위험 온도대',
      time: formatHours(roomHours),
      totalMin: roomHours * 60,
      safety: { label: '★★ 비권장', cls: s.safeLow },
      warning: '위험 온도대(4~60°C) 노출. 2시간 이상 금지.',
      cardCls: s.methodRoom,
      heroCls: s.heroRoom,
    },
    {
      key: 'micro',
      icon: '⚡',
      name: '전자레인지 해동',
      sub: '가장 빠르지만 즉시 조리',
      time: formatMinutes(adjustedMicroMinutes),
      totalMin: adjustedMicroMinutes,
      safety: { label: '★★★ 보통', cls: s.safeCaution },
      warning: '부분 가열 가능성 → 해동 후 즉시 조리 필수.',
      cardCls: s.methodMicro,
      heroCls: s.heroMicro,
    },
  ]

  const selected = methods.find(m => m.key === method)!

  const copyResult = async () => {
    const text = [
      `냉동·해동 시간 계산 결과`,
      `식품: ${f.label} (${f.icon})`,
      `두께 ${t}cm · 무게 ${w}g · ${frozen === 'full' ? '완전냉동' : '부분냉동'}`,
      ``,
      `■ 해동 방법 비교`,
      `• 냉장 해동: ${formatHours(fridgeHours).value}${formatHours(fridgeHours).sub}`,
      `• 흐르는 물: ${formatHours(waterHours).value}${formatHours(waterHours).sub}`,
      `• 실온 해동: ${formatHours(roomHours).value}${formatHours(roomHours).sub} (비권장)`,
      `• 전자레인지(${microPowerObj.power}W): ${formatMinutes(adjustedMicroMinutes).value}${formatMinutes(adjustedMicroMinutes).sub}`,
      ``,
      `선택: ${selected.name} → 완료 ${addMinutesToNow(selected.totalMin)}`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  // 빠른 경고 매칭
  const activeWarnings = useMemo(() => {
    const expectedHrs = method === 'fridge' ? fridgeHours
      : method === 'water' ? waterHours
      : method === 'room' ? roomHours
      : adjustedMicroMinutes / 60
    return QUICK_WARNINGS.filter(w => w.matches({
      foodKey: food,
      method,
      thicknessCm: t,
      expectedHours: expectedHrs,
    }))
  }, [food, method, t, fridgeHours, waterHours, roomHours, adjustedMicroMinutes])

  // 위험도 평가
  const expectedHours = method === 'fridge' ? fridgeHours
    : method === 'water' ? waterHours
    : method === 'room' ? roomHours
    : adjustedMicroMinutes / 60
  const risk = useMemo(() => evaluateRisk({
    foodKey: food,
    thicknessCm: t,
    weightG: w,
    method,
    expectedHours,
  }), [food, t, w, method, expectedHours])

  // 역산
  const reverseInfo = useMemo(() => {
    if (!reverseMode || !now || !fridgeHours) return null
    const totalMin = method === 'micro' ? adjustedMicroMinutes : selected.totalMin
    return reverseStartTime(cookH, cookM, totalMin, now)
  }, [reverseMode, cookH, cookM, method, adjustedMicroMinutes, selected.totalMin, now, fridgeHours])

  return (
    <div className={s.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="safety"
        related={[
          { href: '/tools/cooking/food-storage', label: '식품 보관 기간' },
          { href: '/tools/cooking/microwave', label: '전자레인지 환산' },
          { href: '/tools/cooking/egg-timer', label: '계란 삶는 시간' }
        ]}
      >
        해동 시간은 식재료 두께·형태·냉장고 성능에 따라 달라지는 <strong>참고용 추정</strong>입니다. 식중독 예방을 위해 <strong>상온 해동은 피하고 냉장(0~4℃)·찬물·전자레인지 해동</strong>을 이용하세요. 한 번 해동한 식품은 재냉동하지 말고, 해동 후에는 가급적 빨리 조리하세요.
      </Disclaimer>

      {/* ★ 한국 인기 프리셋 (NEW) */}
      <div className={s.card}>
        <span className={s.cardLabel}>한국 인기 냉동 식품 (빠른 입력)</span>
        <div className={s.presetGrid2}>
          {KOREA_FROZEN_PRESETS.map(p => (
            <button key={p.id} className={s.presetBtn2} onClick={() => {
              setFood(p.foodKey)
              setWeight(String(p.weightG))
              setThickness(String(p.thicknessCm))
            }}>
              <span className={s.presetBtnEmoji}>{p.emoji}</span>
              <div className={s.presetBtnName}>{p.name}</div>
              <div className={s.presetBtnSpec}>{p.weightG}g · {p.thicknessCm}cm</div>
            </button>
          ))}
        </div>
      </div>

      {/* 식품 선택 */}
      <div className={s.card}>
        <span className={s.cardLabel}>1. 식품 종류</span>
        <div className={s.foodGrid}>
          {FOODS.map(item => (
            <button
              key={item.key} type="button" aria-pressed={food === item.key}
              className={`${s.foodBtn} ${food === item.key ? s.foodActive : ''}`}
              onClick={() => setFood(item.key)}
            >
              <span className={s.foodBtnIcon}>{item.icon}</span>
              <span className={s.foodBtnText}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 두께 / 무게 */}
      <div className={s.card}>
        <span className={s.cardLabel}>2. 두께 / 무게</span>
        <div className={s.row2}>
          <div>
            <label className={s.fieldLabel} htmlFor="thawing-cm">두께 (cm)</label>
            <div className={s.valueRow}>
              <input id="thawing-cm"
                type="number" inputMode="decimal" step="0.5" min={0.5} max={20}
                className={s.valueInput}
                value={thickness} onChange={e => setThickness(e.target.value)}
              />
              <span className={s.valueUnit}>cm</span>
            </div>
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="thawing-weight">무게 (g)</label>
            <div className={s.valueRow}>
              <input id="thawing-weight"
                type="number" inputMode="decimal" step="50" min={50} max={5000}
                className={s.valueInput}
                value={weight} onChange={e => setWeight(e.target.value)}
              />
              <span className={s.valueUnit}>g</span>
            </div>
          </div>
        </div>
      </div>

      {/* 냉동 상태 */}
      <div className={s.card}>
        <span className={s.cardLabel}>3. 냉동 상태</span>
        <div className={s.btnGroup}>
          <button type="button" aria-pressed={frozen === 'full'}
            className={`${s.toggleBtn} ${frozen === 'full' ? s.toggleActive : ''}`}
            onClick={() => setFrozen('full')}
          >완전냉동 (−18°C)</button>
          <button type="button" aria-pressed={frozen === 'partial'}
            className={`${s.toggleBtn} ${frozen === 'partial' ? s.toggleActive : ''}`}
            onClick={() => setFrozen('partial')}
          >부분냉동 (−5°C)</button>
        </div>
      </div>

      {/* ★ 전자레인지 출력 (NEW) */}
      {method === 'micro' && (
        <div className={s.card}>
          <span className={s.cardLabel}>4. 전자레인지 출력 (W)</span>
          <div className={s.microPowerRow}>
            {MICROWAVE_POWERS.map(p => (
              <button key={p.id} type="button" aria-pressed={microPower === p.id}
                className={`${s.microPowerBtn} ${microPower === p.id ? s.microPowerBtnActive : ''}`}
                onClick={() => setMicroPower(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 8, lineHeight: 1.7 }}>
            본인 전자레인지 출력 확인: 본체 라벨 또는 매뉴얼의 「정격 출력 / Output Power」.
            한국 가정용은 보통 700~900W.
          </p>
          {microMinutes > 0 && (
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table className={s.microCompareTable}>
                <thead>
                  <tr><th scope="col">출력</th><th scope="col">해동 시간</th></tr>
                </thead>
                <tbody>
                  {MICROWAVE_POWERS.map(p => (
                    <tr key={p.id} className={microPower === p.id ? s.activePower : ''}>
                      <td>{p.name}</td>
                      <td>{Math.round(microMinutes * p.factor)}분</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 해동 방법 4카드 */}
      <div>
        <div className={s.cardTitle} style={{ padding: '0 4px', marginBottom: '10px' }}>해동 방법별 예상 시간</div>
        <div className={s.methodGrid}>
          {methods.map(m => {
            const isSelected = method === m.key
            return (
              <div
                key={m.key}
                className={`${s.methodCard} ${m.cardCls} ${isSelected ? s.methodSelected : ''}`}
                onClick={() => setMethod(m.key)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMethod(m.key) } }}
                role="button" aria-pressed={isSelected} tabIndex={0}
              >
                <div className={s.methodHead}>
                  <div>
                    <div className={s.methodName}><span style={{ marginRight: '6px' }}>{m.icon}</span>{m.name}</div>
                    <div className={s.methodSub}>{m.sub}</div>
                  </div>
                  <span className={`${s.safetyBadge} ${m.safety.cls}`}>{m.safety.label}</span>
                </div>
                <div>
                  <span className={s.methodTime}>{m.time.value}</span>
                  <span className={s.methodTimeSub}> {m.time.sub}</span>
                </div>
                <div className={s.methodTimeSub}>{m.warning}</div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 히어로 */}
      {fridgeHours > 0 && (
        <ResultBand>
          <div className={`${s.hero} ${selected.heroCls} ui-receipt`}>
            <div className={s.heroTop}>
              <div>
                <div className={s.heroLabel}>선택한 방법</div>
                <div className={s.heroMethod}>{selected.icon} {selected.name}</div>
              </div>
              <span className={`${s.safetyBadge} ${selected.safety.cls}`}>{selected.safety.label}</span>
            </div>
            {/* 라이브 리전은 결과 숫자에만 — 30초마다 갱신되는 완료 시각(etaBox)이 반복 낭독되지 않게 */}
            <div role="status">
              <span className={s.heroNum}><RollingNumber value={selected.time.value} /></span>
              <span className={s.heroUnit}>{selected.time.sub}</span>
            </div>
            <div className={s.heroSub}>{selected.warning}</div>
            <div className={s.etaBox}>
              <span className={s.etaLabel}>지금 시작하면 완료</span>
              <span className={s.etaTime}>{now ? addMinutesToNow(selected.totalMin, now) : '—'}</span>
            </div>
          </div>
        </ResultBand>
      )}

      {/* ★ 빠른 위험 경고 (NEW) */}
      {activeWarnings.length > 0 && (
        <div>
          {activeWarnings.map(w => (
            <div key={w.id} className={s.quickWarn}>{w.message}</div>
          ))}
        </div>
      )}

      {/* ★ 위험도 평가 카드 (NEW) */}
      {fridgeHours > 0 && (
        <div className={`${s.riskCard} ${
          risk.level === 'safe' ? s.riskCardSafe :
          risk.level === 'caution' ? s.riskCardCaution :
          risk.level === 'warning' ? s.riskCardWarning : s.riskCardDanger
        }`}>
          <div className={s.riskHeader}>
            <div className={s.riskTitle}>식품 안전 위험도 평가</div>
            <span className={s.riskBadge}
              style={{ background: `${risk.levelColor}20`, color: risk.levelColor, border: `1px solid ${risk.levelColor}55` }}>
              {risk.levelLabel}
            </span>
          </div>
          <div className={s.riskFactorList}>
            {risk.factors.map((f2, i) => (
              <div key={i} className={s.riskFactorRow}>
                <span className={s.riskFactorIcon}>{f2.icon}</span>
                <span className={s.riskFactorLabel}><strong>{f2.label}</strong>{f2.status}</span>
              </div>
            ))}
          </div>
          <div className={s.riskRecommendation}>{risk.recommendation}</div>
        </div>
      )}

      {/* 식품별 안전 ── */}
      <div className={s.infoBox}>
        <strong>{f.icon} {f.label} 맞춤 팁</strong><br/>
        {f.tip}
      </div>

      {/* ★ 역산: 조리 시각 → 해동 시작 (NEW) */}
      <div className={s.card}>
        <span className={s.cardLabel}>역산: 조리 예정 시각 → 해동 시작 시각</span>
        <div className={s.btnGroup} style={{ marginBottom: 10 }}>
          <button type="button" aria-pressed={!reverseMode} className={`${s.toggleBtn} ${!reverseMode ? s.toggleActive : ''}`}
            onClick={() => setReverseMode(false)}>정방향 (지금 시작)</button>
          <button type="button" aria-pressed={reverseMode} className={`${s.toggleBtn} ${reverseMode ? s.toggleActive : ''}`}
            onClick={() => setReverseMode(true)}>역산 (조리 예정)</button>
        </div>
        {reverseMode && (
          <>
            <div className={s.reverseRow}>
              <div>
                <label className={s.fieldLabel} htmlFor="thawing-cook-h">조리 예정 시각</label>
                <div className={s.btnGroup}>
                  <select id="thawing-cook-h" aria-label="조리 예정 시" value={cookH} onChange={e => setCookH(+e.target.value)}
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', fontSize: 15, fontFamily: 'var(--font-sans)', color: 'var(--text)', outline: 'none' }}>
                    {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{i < 10 ? '0' + i : i}시</option>)}
                  </select>
                  <select aria-label="조리 예정 분" value={cookM} onChange={e => setCookM(+e.target.value)}
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', fontSize: 15, fontFamily: 'var(--font-sans)', color: 'var(--text)', outline: 'none' }}>
                    {[0, 10, 20, 30, 40, 50].map(m => <option key={m} value={m}>{m < 10 ? '0' + m : m}분</option>)}
                  </select>
                </div>
              </div>
              <div>
                <span className={s.fieldLabel}>선택한 해동 방법</span>
                <div style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', fontSize: 15, color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
                  {selected.icon} {selected.name}
                </div>
              </div>
            </div>
            {reverseInfo && (
              <div className={s.reverseResultCard} style={{ marginTop: 10 }}>
                <div className={s.reverseResultRow}>
                  <span>조리 예정</span>
                  <span>{cookH < 10 ? '0' + cookH : cookH}:{cookM < 10 ? '0' + cookM : cookM}</span>
                </div>
                <div className={s.reverseResultRow}>
                  <span>해동 시작 권장</span>
                  <span style={{ color: '#A16207', fontSize: 16 }}>{reverseInfo.display}</span>
                </div>
                <div className={s.reverseResultRow}>
                  <span>현재 시점 대비</span>
                  <span>{reverseInfo.hoursAgo > 0 ? `${reverseInfo.hoursAgo.toFixed(1)}시간 전 시작 필요` : `${Math.abs(reverseInfo.hoursAgo).toFixed(1)}시간 후 시작 가능`}</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 위험 온도대 경고 */}
      {method === 'room' && (
        <div className={s.warnBox}>
          <strong>⚠️ 실온 해동은 비권장</strong><br/>
          실온(20~25°C)은 세균이 가장 빠르게 증식하는 위험 온도대입니다.
          식약처는 실온 해동을 권하지 않고 냉장, 21°C 이하 흐르는 물, 전자레인지 해동을 안내합니다.
          부득이한 경우에도 위험 온도대(4~60°C) 노출이 <strong>2시간</strong>을 넘지 않게 하세요(미국 USDA의 2시간 규칙).
          초과하면 살모넬라·대장균 등이 급증할 수 있습니다.
        </div>
      )}

      <button className={`${s.copyBtn} ${copied ? s.copyBtnDone : ''}`} onClick={copyResult}>
        {copied ? '✓ 복사 완료' : '결과 복사'}
      </button>
    </div>
  )
}

// ── 냉동 시간 탭 ──
function FreezeTab() {
  const [food, setFood] = useState<FoodKey>('beef_pork')
  const [thickness, setThickness] = useState('3')
  const [weight, setWeight] = useState('500')
  const [initialTemp, setInitialTemp] = useState<InitialTemp>('fridge')
  const [freezerTemp, setFreezerTemp] = useState<FreezerTemp>('normal')

  const f = FOODS.find(x => x.key === food)!
  const t = clampPos(parseFloat(thickness), 0.5, 20)
  const w = clampPos(parseFloat(weight), 50, 5000)
  const now = useNow()

  // 초기 온도 보정
  const initialFactor = initialTemp === 'fridge' ? 1.0 : initialTemp === 'room' ? 1.3 : 1.8
  const freezerFactor = freezerTemp === 'fast' ? 0.65 : 1.0

  const freezeHours = useMemo(() => {
    if (!t || !w) return 0
    const base = t * t * f.thawFactor / 3.5
    const weightAdj = Math.pow(w / 500, 1 / 3)
    return base * weightAdj * initialFactor * freezerFactor
  }, [t, w, f.thawFactor, initialFactor, freezerFactor])

  const ft = formatHours(freezeHours)

  // 보관 기간 바 최대값 (12개월)
  const maxStorage = 12

  return (
    <div className={s.wrap}>
      {/* 한국 인기 프리셋 — 해동과 동일 */}
      <div className={s.card}>
        <span className={s.cardLabel}>한국 인기 냉동 식품 (빠른 입력)</span>
        <div className={s.presetGrid2}>
          {KOREA_FROZEN_PRESETS.map(p => (
            <button key={p.id} className={s.presetBtn2} onClick={() => {
              setFood(p.foodKey)
              setWeight(String(p.weightG))
              setThickness(String(p.thicknessCm))
            }}>
              <span className={s.presetBtnEmoji}>{p.emoji}</span>
              <div className={s.presetBtnName}>{p.name}</div>
              <div className={s.presetBtnSpec}>{p.weightG}g · {p.thicknessCm}cm</div>
            </button>
          ))}
        </div>
      </div>

      {/* 식품 */}
      <div className={s.card}>
        <span className={s.cardLabel}>1. 식품 종류</span>
        <div className={s.foodGrid}>
          {FOODS.map(item => (
            <button
              key={item.key} type="button" aria-pressed={food === item.key}
              className={`${s.foodBtn} ${food === item.key ? s.foodActive : ''}`}
              onClick={() => setFood(item.key)}
            >
              <span className={s.foodBtnIcon}>{item.icon}</span>
              <span className={s.foodBtnText}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 두께/무게 */}
      <div className={s.card}>
        <span className={s.cardLabel}>2. 두께 / 무게</span>
        <div className={s.row2}>
          <div>
            <label className={s.fieldLabel} htmlFor="thawing-cm-2">두께 (cm)</label>
            <div className={s.valueRow}>
              <input id="thawing-cm-2"
                type="number" inputMode="decimal" step="0.5" min={0.5} max={20}
                className={s.valueInput}
                value={thickness} onChange={e => setThickness(e.target.value)}
              />
              <span className={s.valueUnit}>cm</span>
            </div>
          </div>
          <div>
            <label className={s.fieldLabel} htmlFor="thawing-weight-2">무게 (g)</label>
            <div className={s.valueRow}>
              <input id="thawing-weight-2"
                type="number" inputMode="decimal" step="50" min={50} max={5000}
                className={s.valueInput}
                value={weight} onChange={e => setWeight(e.target.value)}
              />
              <span className={s.valueUnit}>g</span>
            </div>
          </div>
        </div>
      </div>

      {/* 온도 설정 — 좌우 1줄, 라벨 미니멀 */}
      <div className={s.card}>
        <span className={s.cardLabel}>3. 초기 온도 · 냉동고 온도</span>
        <div className={s.row2}>
          <div>
            <span className={s.fieldLabel} id="thawing-init-temp">초기 온도</span>
            <div className={s.btnGroup} role="group" aria-labelledby="thawing-init-temp">
              <button type="button" aria-pressed={initialTemp === 'fridge'}
                className={`${s.toggleBtnMini} ${initialTemp === 'fridge' ? s.toggleActive : ''}`}
                onClick={() => setInitialTemp('fridge')}
              >냉장<small>4°C</small></button>
              <button type="button" aria-pressed={initialTemp === 'room'}
                className={`${s.toggleBtnMini} ${initialTemp === 'room' ? s.toggleActive : ''}`}
                onClick={() => setInitialTemp('room')}
              >실온<small>20°C</small></button>
              <button type="button" aria-pressed={initialTemp === 'hot'}
                className={`${s.toggleBtnMini} ${initialTemp === 'hot' ? s.toggleActive : ''}`}
                onClick={() => setInitialTemp('hot')}
              >조리 직후<small>70°C</small></button>
            </div>
          </div>
          <div>
            <span className={s.fieldLabel} id="thawing-freezer-temp">냉동고 온도</span>
            <div className={s.btnGroup} role="group" aria-labelledby="thawing-freezer-temp">
              <button type="button" aria-pressed={freezerTemp === 'normal'}
                className={`${s.toggleBtnMini} ${freezerTemp === 'normal' ? s.toggleActive : ''}`}
                onClick={() => setFreezerTemp('normal')}
              >일반<small>−18°C</small></button>
              <button type="button" aria-pressed={freezerTemp === 'fast'}
                className={`${s.toggleBtnMini} ${freezerTemp === 'fast' ? s.toggleActive : ''}`}
                onClick={() => setFreezerTemp('fast')}
              >급속<small>−24°C</small></button>
            </div>
          </div>
        </div>
      </div>

      {/* 히어로 */}
      {freezeHours > 0 && (
        <div className={`${s.hero} ${s.heroFreeze} ui-receipt`}>
          <div className={s.heroTop}>
            <div>
              <div className={s.heroLabel}>완전 냉동까지</div>
              <div className={s.heroMethod}>🧊 {freezerTemp === 'fast' ? '급속 냉동' : '일반 냉동'}</div>
            </div>
          </div>
          <div>
            <span className={s.heroNum} style={{ color: '#0284C7' }}><RollingNumber value={ft.value} /></span>
            <span className={s.heroUnit}>{ft.sub}</span>
          </div>
          <div className={s.heroSub}>
            {initialTemp === 'hot' && '⚠️ 조리 직후 식품은 실온에서 1시간 이내로 식힌 후 냉동하세요. '}
            {freezerTemp === 'fast' && '급속 냉동은 얼음 결정이 작게 형성돼 식품 조직 손상이 적습니다.'}
            {freezerTemp === 'normal' && initialTemp !== 'hot' && '소분 후 평평하게 펼쳐 냉동하면 더 빠르게 얼립니다.'}
          </div>
          <div className={s.etaBox}>
            <span className={s.etaLabel}>지금 넣으면 완료</span>
            <span className={s.etaTime}>{now ? addMinutesToNow(freezeHours * 60, now) : '—'}</span>
          </div>
        </div>
      )}

      {/* 보관 기간 */}
      <div className={s.card}>
        <span className={s.cardLabel}>식품별 냉동 보관 기간</span>
        <div className={s.storageList}>
          {FOODS.map(item => (
            <div key={item.key} className={s.storageRow} style={item.key === food ? { filter: 'none' } : { opacity: 0.55 }}>
              <div className={s.storageName}>{item.icon} {item.label}</div>
              <div className={s.storageBarTrack}>
                <div className={s.storageBarFill} style={{ width: `${Math.min(100, item.storageMax / maxStorage * 100)}%` }} />
              </div>
              <div className={s.storageTime}>{item.storageMin}~{item.storageMax}개월</div>
            </div>
          ))}
        </div>
      </div>

      {/* 팁 */}
      <div className={s.infoBox}>
        <strong>{f.icon} {f.label} 냉동 팁</strong><br/>
        {f.tip}
      </div>

      <div className={s.warnBox}>
        <strong>⚠️ 냉동 전 반드시 확인</strong><br/>
        · 조리 직후 식품은 <strong style={{ color: '#DC2626' }}>반드시 식힌 후</strong> 냉동 (1시간 이내)<br/>
        · 공기 최대한 제거 · 1회분씩 소분하면 재냉동 방지<br/>
        · 해동한 생 식품의 재냉동은 식중독 위험으로 권장하지 않습니다
      </div>
    </div>
  )
}

// ── 온도계 (공용 시각화) ──
function ThermometerBox() {
  return (
    <div className={s.thermBox}>
      <div className={s.thermHeader}>
        <div className={s.cardTitle} style={{ marginBottom: 0 }}>식품 안전 온도 구간</div>
        <span className={s.thermRule}>⚠ 2시간 규칙 · 위험 온도대 2시간 초과 노출 시 폐기 권장</span>
      </div>
      <svg className={s.thermSvg} viewBox="0 0 560 80" preserveAspectRatio="xMidYMid meet" role="img" aria-label="식품 안전 온도 구간 도해">
        {/* 4구간 바 */}
        {[
          { x: 0,   w: 140, color: '#0284C7', label: '냉동', range: '−24~−18°C' },
          { x: 140, w: 120, color: '#0891B2', label: '냉장', range: '0~4°C' },
          { x: 260, w: 160, color: '#DC2626', label: '위험 온도대', range: '4~60°C' },
          { x: 420, w: 140, color: '#EA580C', label: '조리 안전', range: '60°C 이상' },
        ].map((seg, i) => (
          <g key={i}>
            <rect x={seg.x} y={22} width={seg.w} height={34} fill={seg.color} opacity="0.85"
                  rx={i === 0 ? 6 : 0} ry={i === 0 ? 6 : 0} />
            <text x={seg.x + seg.w / 2} y={16} fill="var(--text)" fontSize="15" textAnchor="middle" fontWeight="700">
              {seg.label}
            </text>
            <text x={seg.x + seg.w / 2} y={74} fill="var(--muted)" fontSize="14" textAnchor="middle" fontWeight="600">
              {seg.range}
            </text>
          </g>
        ))}
        {/* 구분선 */}
        {[140, 260, 420].map((x, i) => (
          <line key={i} x1={x} x2={x} y1={22} y2={56} stroke="var(--bg)" strokeWidth="1.5" />
        ))}
      </svg>
    </div>
  )
}

// ── 식품별 가이드 탭 (NEW) ──
function GuideTab() {
  return (
    <div className={s.wrap}>
      <div className={s.infoBox2}>
        💡 <strong>식품별 정확한 해동 후 조리 팁</strong> — 6종 (소·돼지고기·닭·생선·채소·빵·조리음식). 살모넬라 등 고위험 식품은 별도 표시.
      </div>

      <div className={s.foodGuideGrid}>
        {FOOD_TIPS.map(food => (
          <div key={food.key} className={`${s.foodGuideCard} ${food.isHighRisk ? s.foodGuideCardHigh : ''}`}>
            <div className={s.foodGuideHeader}>
              <span className={s.foodGuideEmoji}>{food.emoji}</span>
              <span className={s.foodGuideName}>{food.name}</span>
              {food.isHighRisk && <span className={s.foodGuideHighRisk}>⚠️ 고위험</span>}
            </div>
            <ul className={s.foodGuideTipList}>
              {food.tips.map((tip, i) => <li key={i}>{tip}</li>)}
            </ul>
            <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 14, color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>
              ⏰ 해동 후 조리 권장: <strong style={{ color: 'var(--text)' }}>{food.cookingHours}시간 내</strong>
            </div>
          </div>
        ))}
      </div>

      <div className={s.disclaimerStrong2}>
        <strong>⚠️ 식품 안전 일반 가이드</strong>
        <ul>
          <li>실제 해동 시간은 냉동고 온도·식품 포장·냉장고 성능에 따라 다름</li>
          <li>위험 온도대 (4~60°C) 2시간 초과 시 폐기 권장</li>
          <li>의심스러운 냄새·색·식감 시 즉시 폐기</li>
          <li>면역력 약한 분 (임산부·고령자·환자·영유아) 더 엄격</li>
          <li>본 도구 결과 따라 식중독 발생 시 책임 X</li>
        </ul>
        <strong>식품 안전 도움</strong>
        <ul>
          <li>식약처 식품안전정보: <strong>1399</strong></li>
          <li>식품안전나라: foodsafetykorea.go.kr</li>
          <li>식중독 의심 시 응급: <strong>119</strong></li>
        </ul>
      </div>
    </div>
  )
}

// ── 메인 ──
export default function ThawingClient() {
  const [tab, setTab] = useState<'thaw' | 'freeze' | 'guide'>('thaw')

  return (
    <div className={s.wrap}>
      <div className={s.tabs} role="tablist" aria-label="해동·냉동 도구">
        <button type="button" role="tab" aria-selected={tab === 'thaw'}
          className={`${s.tab} ${tab === 'thaw' ? s.tabThawActive : ''}`}
          onClick={() => setTab('thaw')}
        >해동</button>
        <button type="button" role="tab" aria-selected={tab === 'freeze'}
          className={`${s.tab} ${tab === 'freeze' ? s.tabFreezeActive : ''}`}
          onClick={() => setTab('freeze')}
        >냉동</button>
        <button type="button" role="tab" aria-selected={tab === 'guide'}
          className={`${s.tab} ${tab === 'guide' ? s.tabGuideActive : ''}`}
          onClick={() => setTab('guide')}
        >식품별 가이드</button>
      </div>

      {/* 모든 탭을 마운트 유지 — 탭 전환 시 입력값 보존 (display 토글) */}
      <div style={{ display: tab === 'thaw' ? 'block' : 'none' }}><ThawTab /></div>
      <div style={{ display: tab === 'freeze' ? 'block' : 'none' }}><FreezeTab /></div>
      <div style={{ display: tab === 'guide' ? 'block' : 'none' }}><GuideTab /></div>

      <ThermometerBox />
    </div>
  )
}
