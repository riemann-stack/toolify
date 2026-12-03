/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useState, useMemo, useEffect } from 'react'
import Disclaimer from '@/components/Disclaimer'
import UiIcon from '@/components/UiIcon'
import styles from './laundry-dry.module.css'
import {
  LAUNDRY_EQUIPMENT, recommendCombos, evaluateCombo,
  fmtMinutes, fmtKrw, tempFactorOf, humidFactorOf, KRW_PER_KWH,
  type Priority,
} from './laundryUtils'
import ResultBand from '@/components/ResultBand'

type TabId = 'main' | 'combo' | 'target'

/* ──────────────────────── 상수 ──────────────────────── */
type EnvId      = 'indoor' | 'balcony' | 'outdoor'
type WindId     = 'none' | 'weak' | 'moderate' | 'strong'
type SunId      = 'none' | 'indirect' | 'direct'
type MaterialId = 'cotton' | 'synthetic' | 'wool' | 'denim' | 'blend'
type ThickId    = 'thin' | 'normal' | 'thick'
type SpinId     = 'weak' | 'normal' | 'strong'
type SpaceId    = 'narrow' | 'normal' | 'wide'
type ItemId     = 'tshirt' | 'shirt' | 'pants' | 'towel' | 'jeans' | 'hoodie' | 'bedcover' | 'socks'

const BASE_DRY_HOURS: Record<ItemId, number> = {
  tshirt: 2,  shirt: 3,  pants: 4,  towel: 3,
  jeans:  6,  hoodie: 5, bedcover: 7, socks: 1.5,
}

const ITEM_META: { id: ItemId; name: string }[] = [
  { id: 'tshirt',   name: '티셔츠' },
  { id: 'shirt',    name: '셔츠' },
  { id: 'pants',    name: '바지' },
  { id: 'towel',    name: '수건' },
  { id: 'jeans',    name: '청바지' },
  { id: 'hoodie',   name: '후드티' },
  { id: 'bedcover', name: '이불커버' },
  { id: 'socks',    name: '양말·속옷' },
]

const ENV_META: { id: EnvId; name: string; sub: string }[] = [
  { id: 'indoor',  name: '실내',   sub: '환기 가능한 실내' },
  { id: 'balcony', name: '베란다', sub: '반외부 공간' },
  { id: 'outdoor', name: '실외',   sub: '직접 야외 건조' },
]

const WIND_META: { id: WindId; label: string }[] = [
  { id: 'none',     label: '없음' },
  { id: 'weak',     label: '약함' },
  { id: 'moderate', label: '보통' },
  { id: 'strong',   label: '강함' },
]

const SUN_META: { id: SunId; label: string }[] = [
  { id: 'none',     label: '없음' },
  { id: 'indirect', label: '간접광' },
  { id: 'direct',   label: '직사광' },
]

const MATERIAL_META: { id: MaterialId; name: string; factor: number }[] = [
  { id: 'cotton',    name: '면',        factor: 1.0  },
  { id: 'synthetic', name: '합성섬유',   factor: 0.7  },
  { id: 'wool',      name: '울',         factor: 1.4  },
  { id: 'denim',     name: '데님',       factor: 1.3  },
  { id: 'blend',     name: '혼방',       factor: 0.85 },
]

const THICK_META: { id: ThickId; label: string; factor: number }[] = [
  { id: 'thin',   label: '얇음',   factor: 0.7 },
  { id: 'normal', label: '보통',   factor: 1.0 },
  { id: 'thick',  label: '두꺼움', factor: 1.5 },
]

const SPIN_META: { id: SpinId; label: string; factor: number }[] = [
  { id: 'weak',   label: '약',   factor: 1.4  },
  { id: 'normal', label: '보통', factor: 1.0  },
  { id: 'strong', label: '강',   factor: 0.75 },
]

const SPACE_META: { id: SpaceId; label: string; factor: number }[] = [
  { id: 'narrow', label: '좁음', factor: 1.3  },
  { id: 'normal', label: '보통', factor: 1.0  },
  { id: 'wide',   label: '넓음', factor: 0.85 },
]

/* ──────────────────────── 계산 ──────────────────────── */
/* tempFactorOf · humidFactorOf 는 laundryUtils에서 공유 (메인·조합 탭 동일 곡선) */
const WIND_FACTOR: Record<WindId, number> = { none: 1.3, weak: 1.0, moderate: 0.75, strong: 0.55 }
const SUN_FACTOR:  Record<SunId, number>  = { none: 1.2, indirect: 0.9, direct: 0.65 }
const ENV_FACTOR:  Record<EnvId, number>  = { indoor: 1.4, balcony: 1.1, outdoor: 1.0 }

function bumpWind(w: WindId): WindId {
  return w === 'none' ? 'weak' : w === 'weak' ? 'moderate' : w === 'moderate' ? 'strong' : 'strong'
}

function getDrySpeed(totalFactor: number): { label: string; color: string } {
  if (totalFactor < 0.7) return { label: '매우 빠른 편',  color: 'var(--emerald-600)' }
  if (totalFactor < 0.9) return { label: '빠른 편',       color: 'var(--sky-500)' }
  if (totalFactor < 1.1) return { label: '보통',         color: 'var(--sky-500)' }
  if (totalFactor < 1.4) return { label: '느린 편',       color: 'var(--orange-600)' }
  return                         { label: '매우 느린 편', color: 'var(--red-600)' }
}

function formatHours(h: number): string {
  if (h < 1) return `${Math.round(h * 60)}분`
  const hrs = Math.floor(h)
  const mins = Math.round((h - hrs) * 60)
  if (mins === 0) return `${hrs}시간`
  if (mins === 60) return `${hrs + 1}시간`
  return `${hrs}시간 ${mins}분`
}

function addHours(date: Date, h: number): Date {
  return new Date(date.getTime() + h * 3600 * 1000)
}

function formatTime(d: Date): string {
  const hh = d.getHours()
  const mm = d.getMinutes()
  const ap = hh < 12 ? '오전' : '오후'
  const h12 = hh % 12 || 12
  return `${ap} ${h12}시 ${mm.toString().padStart(2, '0')}분`
}

/* 완료 시각 — 날짜를 넘기면 '내일/모레/N일 후'를 붙인다 */
function formatFinishTime(target: Date, start: Date): string {
  const dayKey = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const dayDiff = Math.round((dayKey(target) - dayKey(start)) / 86400000)
  const t = formatTime(target)
  if (dayDiff <= 0) return t
  if (dayDiff === 1) return `내일 ${t}`
  if (dayDiff === 2) return `모레 ${t}`
  return `${dayDiff}일 후 ${t}`
}

/* ──────────────────────── 메인 ──────────────────────── */
export default function LaundryDryClient() {
  const [tab, setTab] = useState<TabId>('main')
  const [env, setEnv]             = useState<EnvId>('balcony')
  const [temp, setTemp]           = useState(18)
  const [humidity, setHumidity]   = useState(60)
  const [wind, setWind]           = useState<WindId>('weak')
  const [sun, setSun]             = useState<SunId>('indirect')
  const [items, setItems]         = useState<Set<ItemId>>(new Set(['tshirt']))
  const [material, setMaterial]   = useState<MaterialId>('cotton')
  const [thick, setThick]         = useState<ThickId>('normal')
  const [spin, setSpin]           = useState<SpinId>('normal')
  const [space, setSpace]         = useState<SpaceId>('normal')
  const [fan, setFan]             = useState(false)
  const [dehumid, setDehumid]     = useState(false)
  const [heating, setHeating]     = useState(false)
  const [windowOpen, setWindowOpen] = useState(false)
  /* 접어 둔 입력 — 소재·두께·탈수·간격, 추가 옵션 */
  const [detailOpen, setDetailOpen] = useState(false)
  const [optOpen, setOptOpen]       = useState(false)

  /* 실내 아닐 때 창문 개방 리셋 */
  useEffect(() => {
    if (env !== 'indoor' && windowOpen) setWindowOpen(false)
  }, [env, windowOpen])

  /* 실내 선택 시 햇빛 자동 없음 */
  useEffect(() => {
    if (env === 'indoor' && sun !== 'none') setSun('none')
  }, [env, sun])

  /* 현재 시각 (1분마다 업데이트) */
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])

  const toggleItem = (id: ItemId) => {
    setItems(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        if (next.size > 1) next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  /* 계산 */
  const result = useMemo(() => {
    // 옵션 보정
    const adjTemp = temp + (heating ? 5 : 0)
    const adjHumidity = humidity + (dehumid ? -15 : 0)
    const adjWind = (env === 'indoor' && windowOpen) ? bumpWind(wind) : wind

    const baseHours = Math.max(...Array.from(items).map(id => BASE_DRY_HOURS[id]))

    const materialF = MATERIAL_META.find(m => m.id === material)!.factor
    const thickF    = THICK_META.find(t => t.id === thick)!.factor
    const spinF     = SPIN_META.find(s => s.id === spin)!.factor
    const spaceF    = SPACE_META.find(s => s.id === space)!.factor
    const itemFactor = materialF * thickF * spinF * spaceF

    const tF = tempFactorOf(adjTemp)
    const hF = humidFactorOf(Math.max(10, adjHumidity))
    const wF = WIND_FACTOR[adjWind]
    const sF = SUN_FACTOR[sun]
    const eF = ENV_FACTOR[env]
    const envFactor = tF * hF * wF * sF * eF

    const optionFactor = (fan ? 0.70 : 1.0)

    const totalFactor = itemFactor * envFactor * optionFactor
    const dryHours = baseHours * totalFactor

    // 장비(난방·제습기 등 조합 탭 장비) 영향 제외 baseline — 조합 추천·역산 탭용.
    // 단, 창문 개방(adjWind)은 환경 설정이므로 baseline에 포함한다.
    const baselineHours = baseHours * itemFactor * (
      tempFactorOf(temp) * humidFactorOf(humidity) * WIND_FACTOR[adjWind] * SUN_FACTOR[sun] * eF
    )

    return {
      dryHours,
      surfaceDry: dryHours * 0.6,
      minHours: dryHours * 0.8,
      maxHours: dryHours * 1.2,
      totalFactor,
      tF, hF, wF, sF, eF, materialF, thickF, spinF, spaceF, optionFactor,
      adjTemp, adjHumidity, adjWind,
      baselineHours,
    }
  }, [env, temp, humidity, wind, sun, items, material, thick, spin, space, fan, dehumid, heating, windowOpen])

  const speed = getDrySpeed(result.totalFactor)

  /* 영향 요인 분석 */
  type Impact = { label: string; pct: number; kind: 'good' | 'bad' | 'neutral' }
  const impacts = useMemo<Impact[]>(() => {
    const list: Impact[] = []
    const toPct = (f: number) => Math.round((f - 1) * 100)
    const add = (label: string, f: number) => {
      const p = toPct(f)
      if (p === 0) return
      list.push({ label, pct: p, kind: p > 0 ? 'bad' : 'good' })
    }
    add(`온도 ${result.adjTemp}°C${heating ? ' (난방 +5°C)' : ''}`, result.tF)
    add(`습도 ${result.adjHumidity}%${dehumid ? ' (제습기 -15%)' : ''}`, result.hF)
    add(`바람: ${WIND_META.find(w => w.id === result.adjWind)!.label}${env === 'indoor' && windowOpen ? ' (창문 개방)' : ''}`, result.wF)
    add(`햇빛: ${SUN_META.find(s => s.id === sun)!.label}`, result.sF)
    add(`환경: ${ENV_META.find(e => e.id === env)!.name}`, result.eF)
    add(`소재: ${MATERIAL_META.find(m => m.id === material)!.name}`, result.materialF)
    add(`두께: ${THICK_META.find(t => t.id === thick)!.label}`, result.thickF)
    add(`탈수: ${SPIN_META.find(s => s.id === spin)!.label}`, result.spinF)
    add(`간격: ${SPACE_META.find(s => s.id === space)!.label}`, result.spaceF)
    if (fan) add('선풍기·서큘레이터', result.optionFactor)
    return list.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
  }, [result, heating, dehumid, env, windowOpen, sun, material, thick, spin, space, fan])

  /* 동적 팁 */
  const tips = useMemo(() => {
    const out: { text: string }[] = []
    if (!fan) out.push({ text: '선풍기/서큘레이터 사용 시 약 30% 시간 단축' })
    if (result.adjHumidity >= 70 && !dehumid) out.push({ text: '제습기 사용 시 약 1~3시간 단축' })
    if (space === 'narrow') out.push({ text: '빨래 간격을 넓히면 건조 속도 25% 향상' })
    if (env === 'indoor' && wind === 'none' && !windowOpen) out.push({ text: '창문 열면 통풍으로 약 1시간 단축' })
    if (items.has('jeans') || items.has('hoodie')) out.push({ text: '청바지·후드는 뒤집어서 건조하면 균일하게 마름' })
    if (env === 'indoor' && result.adjTemp < 15 && !heating) out.push({ text: '겨울 실내는 난방 + 제습 조합을 권장합니다' })
    if (spin !== 'strong') out.push({ text: '탈수를 한 번 더 강하게 돌리면 15~20% 단축' })
    if (result.adjHumidity >= 85) out.push({ text: '장마철엔 욕실에 넣고 환풍기를 24시간 틀면 효과적' })
    return out.slice(0, 5)
  }, [fan, result, dehumid, space, env, wind, windowOpen, items, heating, spin])

  /* 완료 시각은 '지금 넌 시점'(anchor)에 고정 — 진행바와 같은 기준. 매분 밀리지 않음.
     1초 진행 커서는 TimelineCursor가 자체 타이머로 그려 루트 전체가 매초 리렌더되지 않게 한다. */
  const [anchorMs, setAnchorMs] = useState<number | null>(null)
  useEffect(() => {
    setAnchorMs(Date.now())
  }, [result.dryHours, result.surfaceDry])
  const finishAt = anchorMs != null ? addHours(new Date(anchorMs), result.dryHours) : null
  const surfaceAt = anchorMs != null ? addHours(new Date(anchorMs), result.surfaceDry) : null
  const surfacePct = 60

  // 조합·역산 탭 useMemo 의존성이 매 렌더 새 객체로 무효화되지 않게 고정
  const envCtx = useMemo(() => ({ temp, humidity }), [temp, humidity])
  // 한 번 연 탭은 숨김(hidden)으로 유지 — 탭을 오가도 보유 장비·목표 시각 선택이 초기화되지 않게
  const [visitedTabs, setVisitedTabs] = useState<TabId[]>(['main'])
  const selectTab = (id: TabId) => {
    setTab(id)
    setVisitedTabs(v => (v.includes(id) ? v : [...v, id]))
  }

  return (
    <div className={styles.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/life/packing', label: '여행 짐 체크리스트' },
          { href: '/tools/life/unit-price', label: '단위당 가격 비교' },
          { href: '/tools/life/pomodoro', label: '뽀모도로 타이머' }
        ]}
      >
        건조 시간은 옷감·두께·습도·통풍·기온에 따라 크게 달라지는 <strong>참고용 추정</strong>입니다. 실제 건조 상태를 직접 확인하시고, 건조기 등 가전은 제조사 사용 설명서를 따르세요.
      </Disclaimer>

      {/* ── 탭 네비 ── */}
      <div className={styles.tabs} role="tablist" aria-label="건조 계산 모드">
        {([
          { id: 'main',   label: '건조 시간 계산' },
          { id: 'combo',  label: '최단 조합 추천' },
          { id: 'target', label: '목표 시간 역산' },
        ] as { id: TabId; label: string }[]).map(t => (
          <button key={t.id}
            type="button" role="tab" aria-selected={tab === t.id}
            id={`ld-tab-${t.id}`} aria-controls={visitedTabs.includes(t.id) ? `ld-panel-${t.id}` : undefined}
            className={`${styles.tabBtn} ${tab === t.id ? styles.tabBtnActive : ''}`}
            onClick={() => selectTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {visitedTabs.includes('combo') && (
        <div role="tabpanel" id="ld-panel-combo" aria-labelledby="ld-tab-combo" hidden={tab !== 'combo'}>
          <ComboTab baselineHours={result.baselineHours} env={env} envCtx={envCtx} />
        </div>
      )}
      {visitedTabs.includes('target') && (
        <div role="tabpanel" id="ld-panel-target" aria-labelledby="ld-tab-target" hidden={tab !== 'target'}>
          <TargetTab baselineHours={result.baselineHours} now={now} envCtx={envCtx} />
        </div>
      )}
      {tab !== 'main' && (
          /* 면책 */
          <p style={{ fontSize: 13, color: 'var(--muted)', padding: '12px 14px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, lineHeight: 1.7, marginTop: 4 }}>
            본 추천은 일반 가이드입니다. 실제 건조 시간은 의류 두께·소재·빨래량·통풍·날씨에 따라 ±20% 차이 가능. 전기료는 기본요금·부가세 등을 포함한 가구 평균 약 {KRW_PER_KWH}원/kWh 기준이며, 누진 단계와 사용량에 따라 실제와 차이가 날 수 있습니다. 정확한 요금은 한국전력 고객센터 <strong style={{ color: 'var(--orange-600)' }}>123</strong>에서 확인하세요.
          </p>
      )}

      <div role="tabpanel" id="ld-panel-main" aria-labelledby="ld-tab-main" hidden={tab !== 'main'} className={styles.panel}>
      {/* ── 섹션 1: 환경 — 환경·온도·습도·바람·햇빛을 카드 하나에 (휴대폰에서 스크롤을 줄여 결과까지, 2026-12) ── */}
      <div className={styles.card}>
        <div className={styles.cardLabel} id="ld-env-label">① 건조 환경</div>
        <div className={styles.envRow} role="group" aria-labelledby="ld-env-label">
          {ENV_META.map(e => (
            <button
              key={e.id}
              type="button"
              aria-pressed={env === e.id}
              className={`${styles.envBtn} ${styles['envBtn_' + e.id]} ${env === e.id ? styles.envBtnActive : ''}`}
              onClick={() => setEnv(e.id)}
            >
              {e.name}
            </button>
          ))}
        </div>
        {/* 고른 환경의 설명 한 줄 (예전엔 버튼마다 두 줄 — 360px에서 '환기 가능한 실내'가 넘침) */}
        <p className={styles.envDesc}>{ENV_META.find(e => e.id === env)!.sub}</p>

        {/* 온도 */}
        <div className={styles.sec}>
          <div className={styles.rowLabel}>
            <span className={styles.secLabel}>온도</span>
            <span className={`${styles.rowValue} ${tempColorClass(temp, styles)}`}>{temp}°C</span>
          </div>
          <input
            className={`${styles.slider} ${styles.sliderTemp}`}
            type="range" min={-10} max={40} step={1}
            value={temp}
            aria-label="온도"
            aria-valuetext={`${temp}°C`}
            onChange={e => setTemp(parseInt(e.target.value))}
          />
          <div className={styles.presetRow}>
            {[
              { t: 5,  label: '겨울' },
              { t: 18, label: '봄·가을' },
              { t: 28, label: '여름' },
              { t: 35, label: '한여름' },
            ].map(p => (
              <button
                key={p.t}
                type="button"
                aria-pressed={temp === p.t}
                className={`${styles.pBtn} ${temp === p.t ? styles.pBtnActive : ''}`}
                onClick={() => setTemp(p.t)}
              >
                <span className={styles.pBtnLabel}>{p.label}</span>
                <span className={styles.pBtnVal}>{p.t}°C</span>
              </button>
            ))}
          </div>
        </div>

        {/* 습도 */}
        <div className={styles.sec}>
          <div className={styles.rowLabel}>
            <span className={styles.secLabel}>습도</span>
            <span className={`${styles.rowValue} ${humidColorClass(humidity, styles)}`}>{humidity}%</span>
          </div>
          <input
            className={`${styles.slider} ${styles.sliderHumid}`}
            type="range" min={20} max={100} step={5}
            value={humidity}
            aria-label="습도"
            aria-valuetext={`${humidity}%`}
            onChange={e => setHumidity(parseInt(e.target.value))}
          />
          <div className={styles.presetRow}>
            {[
              { h: 30, label: '건조' },
              { h: 50, label: '쾌적' },
              { h: 65, label: '보통' },
              { h: 80, label: '습함' },
              { h: 90, label: '장마' },
            ].map(p => (
              <button
                key={p.h}
                type="button"
                aria-pressed={humidity === p.h}
                className={`${styles.pBtn} ${humidity === p.h ? styles.pBtnActive : ''}`}
                onClick={() => setHumidity(p.h)}
              >
                <span className={styles.pBtnLabel}>{p.label}</span>
                <span className={styles.pBtnVal}>{p.h}%</span>
              </button>
            ))}
          </div>
        </div>

        {/* 바람·햇빛 — 이름표를 왼쪽에 두고 한 줄씩 */}
        <div className={styles.sec}>
          <div className={styles.inlineRow}>
            <span className={styles.inlineLabel} id="ld-wind-label">바람</span>
            <div className={styles.segRow4} role="group" aria-labelledby="ld-wind-label">
              {WIND_META.map(w => (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={wind === w.id}
                  className={`${styles.segBtn} ${wind === w.id ? styles.segBtnActive : ''}`}
                  onClick={() => setWind(w.id)}
                >{w.label}</button>
              ))}
            </div>
          </div>
          <div className={styles.inlineRow}>
            <span className={styles.inlineLabel} id="ld-sun-label">햇빛</span>
            <div className={styles.segRow3} role="group" aria-labelledby="ld-sun-label">
              {SUN_META.map(s => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={sun === s.id}
                  className={`${styles.segBtn} ${sun === s.id ? styles.segBtnActive : ''}`}
                  onClick={() => setSun(s.id)}
                  disabled={env === 'indoor' && s.id !== 'none'}
                >
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
          {env === 'indoor' && (
            <p className={styles.note}>실내 환경에서는 햇빛이 자동으로 &lsquo;없음&rsquo;으로 설정됩니다</p>
          )}
        </div>
      </div>

      {/* ── 섹션 2: 세탁물 — 한 줄 칩 4칸 ── */}
      <div className={styles.card}>
        <div className={styles.cardLabel} id="ld-items-label">② 세탁물 종류 (복수 선택 가능)</div>
        <div className={styles.itemGrid} role="group" aria-labelledby="ld-items-label">
          {ITEM_META.map(it => {
            const active = items.has(it.id)
            return (
              <button
                key={it.id}
                type="button"
                aria-pressed={active}
                className={`${styles.itemBtn} ${active ? styles.itemBtnActive : ''}`}
                onClick={() => toggleItem(it.id)}
              >
                {it.name}
              </button>
            )
          })}
        </div>
        {items.size > 1 && (
          <p className={styles.note}>가장 오래 걸리는 항목({
            ITEM_META.find(m => m.id === Array.from(items).reduce((a, b) =>
              BASE_DRY_HOURS[a] > BASE_DRY_HOURS[b] ? a : b
            ))!.name
          }) 기준으로 계산합니다 · 소재·두께는 공통 적용, 빨래 <strong>양(장수)</strong>은 반영하지 않습니다</p>
        )}
      </div>

      {/* 소재·두께·탈수·간격 — 기본값(면·보통)이 대부분이라 접어 두고 요약에 지금 값 */}
      <details className={`ui-opts ${styles.opts}`} open={detailOpen} onToggle={e => setDetailOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">소재·두께·탈수·간격</span>
          <span className="ui-optsV">
            <b>{MATERIAL_META.find(m => m.id === material)!.name}</b>
            {' · '}두께 <b>{THICK_META.find(t => t.id === thick)!.label}</b>
            {' · '}탈수 <b>{SPIN_META.find(s => s.id === spin)!.label}</b>
            {' · '}간격 <b>{SPACE_META.find(s => s.id === space)!.label}</b>
          </span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={styles.optsSec}>
            <span className={styles.secLabel} id="ld-material-label">소재</span>
            <div className={styles.segRow5} role="group" aria-labelledby="ld-material-label">
              {MATERIAL_META.map(m => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={material === m.id}
                  className={`${styles.segBtn} ${material === m.id ? styles.segBtnActive : ''}`}
                  onClick={() => setMaterial(m.id)}
                >
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className={styles.inlineRow}>
            <span className={styles.inlineLabel} id="ld-thick-label">두께</span>
            <div className={styles.segRow3} role="group" aria-labelledby="ld-thick-label">
              {THICK_META.map(t => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={thick === t.id}
                  className={`${styles.segBtn} ${thick === t.id ? styles.segBtnActive : ''}`}
                  onClick={() => setThick(t.id)}
                >{t.label}</button>
              ))}
            </div>
          </div>
          <div className={styles.inlineRow}>
            <span className={styles.inlineLabel} id="ld-spin-label">탈수 강도</span>
            <div className={styles.segRow3} role="group" aria-labelledby="ld-spin-label">
              {SPIN_META.map(s => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={spin === s.id}
                  className={`${styles.segBtn} ${spin === s.id ? styles.segBtnActive : ''}`}
                  onClick={() => setSpin(s.id)}
                >{s.label}</button>
              ))}
            </div>
          </div>
          <div className={styles.inlineRow}>
            <span className={styles.inlineLabel} id="ld-space-label">널기 간격</span>
            <div className={styles.segRow3} role="group" aria-labelledby="ld-space-label">
              {SPACE_META.map(s => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={space === s.id}
                  className={`${styles.segBtn} ${space === s.id ? styles.segBtnActive : ''}`}
                  onClick={() => setSpace(s.id)}
                >{s.label}</button>
              ))}
            </div>
          </div>
          {space === 'narrow' && (
            <p className={styles.noteWarn}>빨래 간격이 좁으면 통풍이 안 돼 건조 시간이 30% 이상 늘어납니다</p>
          )}
        </div>
      </details>

      {/* ── 섹션 3: 추가 옵션 — 모두 꺼진 채 시작하므로 접어 두고 요약에 켬·끔 ── */}
      <details className={`ui-opts ${styles.opts}`} open={optOpen} onToggle={e => setOptOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">③ 추가 옵션</span>
          <span className="ui-optsV">
            선풍기 <b>{fan ? '켬' : '끔'}</b>
            {' · '}제습기 <b>{dehumid ? '켬' : '끔'}</b>
            {' · '}난방 <b>{heating ? '켬' : '끔'}</b>
            {env === 'indoor' && <>{' · '}창문 <b>{windowOpen ? '엶' : '닫음'}</b></>}
          </span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={styles.optList}>
            <ToggleRow label="선풍기·서큘레이터 사용" sub="건조 시간 약 30% 단축" on={fan} onChange={setFan} />
            <ToggleRow label="제습기 사용"            sub="습도 -15% 보정"        on={dehumid} onChange={setDehumid} />
            <ToggleRow label="실내 난방"              sub="온도 +5°C 보정"        on={heating} onChange={setHeating} />
            {env === 'indoor' && (
              <ToggleRow label="창문 개방" sub="바람 한 단계 상향" on={windowOpen} onChange={setWindowOpen} />
            )}
          </div>
        </div>
      </details>
      {/* ── 결과 ── */}
      <ResultBand>
        <div className={`${styles.hero} ui-receipt`}>
          <div className={styles.heroLabel}>예상 건조 시간</div>
          <div className={styles.heroRow}>
            <div className={styles.heroBlock}>
              <div className={styles.heroSub}>겉마름</div>
              <div className={styles.heroNum}>{formatHours(result.surfaceDry)}</div>
              <div className={styles.heroRange}>
                {formatHours(result.surfaceDry * 0.85)}~{formatHours(result.surfaceDry * 1.15)}
              </div>
              {surfaceAt && anchorMs != null && (
                <div className={styles.heroTime}>{formatFinishTime(surfaceAt, new Date(anchorMs))}까지</div>
              )}
            </div>
            <div className={styles.heroDivider} aria-hidden />
            <div className={styles.heroBlock}>
              <div className={styles.heroSubAccent}>완전 건조</div>
              <div className={styles.heroNumMain}>{formatHours(result.dryHours)}</div>
              <div className={styles.heroRange}>
                {formatHours(result.minHours)}~{formatHours(result.maxHours)}
              </div>
              {finishAt && anchorMs != null && (
                <div className={styles.heroTimeMain}>{formatFinishTime(finishAt, new Date(anchorMs))}까지</div>
              )}
            </div>
          </div>
          <div className={styles.speedBadge} style={{ color: speed.color, borderColor: `color-mix(in srgb, ${speed.color} 33%, transparent)` }}>
            현재 조건은 <strong>{speed.label}</strong>입니다
          </div>
          <span role="status" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>
            완전 건조 예상 {formatHours(result.dryHours)}{finishAt && anchorMs != null ? `, ${formatFinishTime(finishAt, new Date(anchorMs))}까지` : ''} · {speed.label}
          </span>
        </div>
      </ResultBand>

      {/* 타임라인 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>건조 진행 시뮬레이션</div>
        <div className={styles.timelineWrap}>
          <div className={styles.timeline}>
            <div className={styles.timelineSurface} style={{ width: `${surfacePct}%` }} />
            <div className={styles.timelineFull} style={{ left: `${surfacePct}%`, right: 0 }} />
            <div className={styles.timelineMarker} style={{ left: `${surfacePct}%` }}>
              <div className={styles.timelineMarkerLine} />
              <div className={styles.timelineMarkerLabelTop}>겉마름</div>
            </div>
            <div className={styles.timelineMarker} style={{ left: '100%' }}>
              <div className={styles.timelineMarkerLine} />
              <div className={styles.timelineMarkerLabelBottom}>완전 건조</div>
            </div>
            <TimelineCursor anchorMs={anchorMs} totalMs={result.dryHours * 3600 * 1000} />
          </div>
          <div className={styles.timelineLegend}>
            <span>지금</span>
            <span>{formatHours(result.surfaceDry)} 후</span>
            <span>{formatHours(result.dryHours)} 후</span>
          </div>
        </div>
      </div>

      {/* 영향 요인 분석 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>영향 요인 분석</div>
        <div className={styles.impactList}>
          {impacts.map((imp, i) => (
            <div key={i} className={`${styles.impactRow} ${imp.kind === 'good' ? styles.impactGood : imp.kind === 'bad' ? styles.impactBad : styles.impactNeutral}`}>
              <span className={styles.impactLabel}>{imp.label}</span>
              <span className={styles.impactVal}>
                {imp.pct > 0 ? '+' : ''}{imp.pct}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 팁 */}
      {tips.length > 0 && (
        <div className={styles.card}>
          <div className={styles.cardLabel}>더 빨리 말리는 팁</div>
          <div className={styles.tipList}>
            {tips.map((tip, i) => (
              <div key={i} className={styles.tipItem}>
                <span className={styles.tipText}>{tip.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  )
}

/* 진행 커서 — 자체 1초 타이머로 커서만 다시 그린다 (루트·조합 탭은 매초 리렌더되지 않음) */
function TimelineCursor({ anchorMs, totalMs }: { anchorMs: number | null; totalMs: number }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (anchorMs == null) return
    const tick = () => setElapsed(Date.now() - anchorMs)
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [anchorMs])
  const pct = totalMs > 0 ? Math.min(100, (elapsed / totalMs) * 100) : 0
  return <div className={styles.timelineCursor} style={{ left: `${pct}%` }} aria-hidden />
}

/* ──────────────────────── 최단 조합 추천 탭 ──────────────────────── */
function ComboTab({ baselineHours, env, envCtx }: { baselineHours: number; env: EnvId; envCtx: { temp: number; humidity: number } }) {
  const [owned, setOwned] = useState<Set<string>>(() => new Set(['fan', 'dehumidifier', 'extra-spin']))
  const [priority, setPriority] = useState<Priority>('speed')
  const [bathroomMode, setBathroomMode] = useState(false)

  const toggleEq = (id: string) => {
    setOwned(prev => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  const baseMin = Math.max(30, baselineHours * 60)

  // 욕실 모드면 욕실 환풍기 자동 포함
  const effectiveOwned = useMemo(() => {
    const arr = Array.from(owned)
    if (bathroomMode && !arr.includes('bathroom-fan')) arr.push('bathroom-fan')
    return arr
  }, [owned, bathroomMode])

  const recommendations = useMemo(() => {
    return recommendCombos(effectiveOwned, baseMin, priority, envCtx).slice(0, 6)
  }, [effectiveOwned, baseMin, priority, envCtx])

  const best = recommendations[0]
  const noEq = useMemo(() => evaluateCombo([], baseMin, envCtx), [baseMin, envCtx])

  return (
    <div className={styles.tabContent}>
      <div className={styles.card}>
        <div className={styles.cardLabel}>① 보유 장비 (체크)</div>
        <div className={styles.eqGrid}>
          {LAUNDRY_EQUIPMENT.map(eq => (
            <button key={eq.id}
              type="button"
              aria-pressed={owned.has(eq.id)}
              className={`${styles.eqCard} ${owned.has(eq.id) ? styles.eqCardActive : ''}`}
              onClick={() => toggleEq(eq.id)}>
              <span className={styles.eqName}>{eq.name}</span>
              <span className={styles.eqMeta}>{eq.powerW > 0 ? `${eq.powerW}W` : '전력 0'}</span>
              <span className={styles.eqDesc}>{eq.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardLabel}>② 우선순위</div>
        <div className={styles.segRow3}>
          {([
            { id: 'speed',    label: '시간 최우선' },
            { id: 'balanced', label: '균형 (추천)' },
            { id: 'cost',     label: '전기료 최저' },
          ] as { id: Priority; label: string }[]).map(p => (
            <button key={p.id}
              type="button"
              aria-pressed={priority === p.id}
              className={`${styles.segBtn} ${priority === p.id ? styles.segBtnActive : ''}`}
              onClick={() => setPriority(p.id)}>
              {p.label}
            </button>
          ))}
        </div>

        {env === 'indoor' && (
          <button
            type="button"
            role="switch"
            aria-checked={bathroomMode}
            className={`${styles.toggleRow} ${bathroomMode ? styles.toggleRowOn : ''}`}
            style={{ marginTop: 10 }}
            onClick={() => setBathroomMode(!bathroomMode)}>
            <span className={styles.toggleBody}>
              <span className={styles.toggleLabel}>욕실 건조 모드 (한국 가정 인기)</span>
              <span className={styles.toggleSub}>욕실 환풍기 자동 추가 (-25%) · 1~2명분만 권장</span>
            </span>
            <span className={`${styles.toggle} ${bathroomMode ? styles.toggleOn : ''}`} aria-hidden>
              <span className={styles.toggleKnob} />
            </span>
          </button>
        )}
      </div>

      {best ? (
        <>
          {/* 최우선 추천 */}
          <div className={`${styles.hero} ui-receipt`}>
            <div className={styles.heroLabel}>⭐ 최우선 추천 조합</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
              {best.combo.map(id => {
                const eq = LAUNDRY_EQUIPMENT.find(e => e.id === id)
                return eq ? (
                  <span key={id} className={styles.eqChip}>{eq.name}</span>
                ) : null
              })}
            </div>
            <div className={styles.heroRow}>
              <div className={styles.heroBlock}>
                <div className={styles.heroSub}>예상 시간</div>
                <div className={styles.heroNumMain}>{fmtMinutes(best.minutes)}</div>
                <div className={styles.heroRange}>기본 {fmtMinutes(noEq.minutes)} 대비 -{best.reductionPct}%</div>
              </div>
              <div className={styles.heroDivider} aria-hidden />
              <div className={styles.heroBlock}>
                <div className={styles.heroSubAccent}>예상 전기료</div>
                <div className={styles.heroNumMain} style={{ color: best.cost < 50 ? 'var(--emerald-600)' : best.cost < 300 ? 'var(--accent)' : 'var(--orange-600)' }}>{fmtKrw(best.cost)}</div>
                <div className={styles.heroRange}>{best.kwh} kWh · {KRW_PER_KWH}원/kWh 기준</div>
              </div>
            </div>
          </div>

          {/* 차순위 비교 */}
          {recommendations.length > 1 && (
            <div className={styles.card}>
              <div className={styles.cardLabel}>다른 조합 비교 (상위 6개)</div>
              <div style={{ overflowX: 'auto' }}>
                <table className={styles.compareTable}>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">조합</th>
                      <th scope="col" style={{ textAlign: 'right' }}>시간</th>
                      <th scope="col" style={{ textAlign: 'right' }}>전기료</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recommendations.map((r, i) => (
                      <tr key={i}>
                        <td style={{ color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{i === 0 ? '⭐' : i + 1}</td>
                        <td style={{ fontSize: 13 }}>
                          <span style={{ color: 'var(--muted)' }}>
                            {r.combo.map(id => LAUNDRY_EQUIPMENT.find(e => e.id === id)?.name).join(' + ')}
                          </span>
                        </td>
                        <td className={styles.tableNum}>{fmtMinutes(r.minutes)}</td>
                        <td className={styles.tableNum} style={{ color: r.cost < 50 ? 'var(--emerald-600)' : 'var(--text)' }}>{fmtKrw(r.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={styles.note} style={{ marginTop: 10 }}>
                가장 저렴한 옵션을 원하면 우선순위를 [전기료 최저]로 변경. 같은 카테고리(예: 선풍기 + 서큘레이터)는 효과가 큰 쪽만 적용됩니다.
              </p>
            </div>
          )}

          {bathroomMode && (
            <div className={styles.card} style={{ background: 'rgba(234,88,12,0.06)', borderColor: 'rgba(234,88,12,0.3)' }}>
              <p style={{ fontSize: 14, color: 'var(--orange-600)', fontWeight: 600, marginBottom: 6 }}>욕실 건조 시 주의</p>
              <ul style={{ margin: 0, padding: '0 0 0 18px', fontSize: 14, color: 'var(--muted)', lineHeight: 1.8 }}>
                <li>욕실 사전 환기 필수 (사용 후 24시간+ 환풍기 가동)</li>
                <li>1~2명분 빨래만 권장 (이불·다수 X)</li>
                <li>곰팡이 발생 위험 ↑ — 사용 후 욕실 청소</li>
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className={styles.empty}>보유 장비를 1개 이상 선택하세요</div>
      )}
    </div>
  )
}

/* ──────────────────────── 목표 시간 역산 탭 ──────────────────────── */
function TargetTab({ baselineHours, now, envCtx }: { baselineHours: number; now: Date | null; envCtx: { temp: number; humidity: number } }) {
  const [targetTime, setTargetTime] = useState('18:00')
  const [owned, setOwned] = useState<Set<string>>(() => new Set(['fan', 'dehumidifier', 'circulator', 'extra-spin']))

  const toggleEq = (id: string) => {
    setOwned(prev => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  const baseMin = Math.max(30, baselineHours * 60)

  const target = useMemo(() => {
    if (!now || !targetTime) return null
    const [hh, mm] = targetTime.split(':').map(n => parseInt(n))
    if (isNaN(hh) || isNaN(mm)) return null
    const t = new Date(now)
    t.setHours(hh, mm, 0, 0)
    if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1)
    return t
  }, [targetTime, now])

  const minutesAvailable = target && now ? Math.round((target.getTime() - now.getTime()) / 60000) : null

  const scenarios = useMemo(() => {
    if (!minutesAvailable) return null
    const ownedArr = Array.from(owned)
    const natural = evaluateCombo([], baseMin, envCtx)
    // 장비가 없어도 자연 건조 시간·달성 여부는 보여준다
    if (ownedArr.length === 0) {
      return { fastest: natural, balanced: natural, cheapest: natural, natural }
    }
    const fastest = recommendCombos(ownedArr, baseMin, 'speed', envCtx)[0] ?? natural
    const balanced = recommendCombos(ownedArr, baseMin, 'balanced', envCtx)[0] ?? natural
    const cheapest = recommendCombos(ownedArr, baseMin, 'cost', envCtx).filter(c => c.minutes <= minutesAvailable)[0]
      ?? recommendCombos(ownedArr, baseMin, 'cost', envCtx)[0] ?? natural
    return { fastest, balanced, cheapest, natural }
  }, [owned, baseMin, minutesAvailable, envCtx])

  const noEq = useMemo(() => evaluateCombo([], baseMin, envCtx), [baseMin, envCtx])

  return (
    <div className={styles.tabContent}>
      <div className={styles.card}>
        <div className={styles.cardLabel}>① 목표 완료 시각</div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="time"
            value={targetTime}
            aria-label="목표 완료 시각"
            onChange={e => setTargetTime(e.target.value)}
            style={{
              background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)',
              borderRadius: 10, padding: '10px 14px', fontSize: 16,
              fontFamily: 'var(--font-sans)', fontWeight: 700,
            }}
          />
          {minutesAvailable !== null && (
            <span style={{ fontSize: 15, color: 'var(--muted)' }}>
              지금부터 <strong style={{ color: 'var(--accent)' }}>{fmtMinutes(minutesAvailable)}</strong> 남음
            </span>
          )}
        </div>
        <p className={styles.note}>현재 시각이 지난 시간을 입력하면 내일로 자동 처리됩니다.</p>
      </div>

      <div className={styles.card}>
        <div className={styles.cardLabel}>② 보유 장비</div>
        <div className={styles.eqGrid}>
          {LAUNDRY_EQUIPMENT.map(eq => (
            <button key={eq.id}
              type="button"
              aria-pressed={owned.has(eq.id)}
              className={`${styles.eqCard} ${owned.has(eq.id) ? styles.eqCardActive : ''}`}
              onClick={() => toggleEq(eq.id)}>
              <span className={styles.eqName}>{eq.name}</span>
              <span className={styles.eqMeta}>{eq.powerW > 0 ? `${eq.powerW}W` : '전력 0'}</span>
            </button>
          ))}
        </div>
      </div>

      {scenarios && minutesAvailable !== null && scenarios.fastest ? (
        <>
          <div className={`${styles.hero} ui-receipt`}>
            <div className={styles.heroLabel}>목표 시간까지</div>
            <div className={styles.heroNumMain}>
              {scenarios.fastest.minutes <= minutesAvailable
                ? '✓ 가능'
                : '시간 부족'}
            </div>
            <p className={styles.heroRange} style={{ marginTop: 4 }}>
              가장 빠른 조합: <strong style={{ color: 'var(--accent)' }}>{fmtMinutes(scenarios.fastest.minutes)}</strong>
              {scenarios.fastest.minutes <= minutesAvailable
                ? ` · 여유 ${fmtMinutes(minutesAvailable - scenarios.fastest.minutes)}`
                : ` · 부족 ${fmtMinutes(scenarios.fastest.minutes - minutesAvailable)}`}
            </p>
          </div>

          <div className={styles.card}>
            <div className={styles.cardLabel}>3가지 시나리오 비교</div>
            <div style={{ overflowX: 'auto' }}>
              <table className={styles.compareTable}>
                <thead>
                  <tr>
                    <th scope="col">시나리오</th>
                    <th scope="col">장비</th>
                    <th scope="col" style={{ textAlign: 'right' }}>시간</th>
                    <th scope="col" style={{ textAlign: 'right' }}>전기료</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ color: 'var(--emerald-600)', fontWeight: 700 }}>가장 빠른</td>
                    <td style={{ fontSize: 13, color: 'var(--muted)' }}>
                      {scenarios.fastest.combo.map(id => LAUNDRY_EQUIPMENT.find(e => e.id === id)?.name).join(' + ')}
                    </td>
                    <td className={styles.tableNum}>{fmtMinutes(scenarios.fastest.minutes)}</td>
                    <td className={styles.tableNum}>{fmtKrw(scenarios.fastest.cost)}</td>
                  </tr>
                  <tr>
                    <td style={{ color: 'var(--accent)', fontWeight: 700 }}>균형</td>
                    <td style={{ fontSize: 13, color: 'var(--muted)' }}>
                      {scenarios.balanced.combo.map(id => LAUNDRY_EQUIPMENT.find(e => e.id === id)?.name).join(' + ')}
                    </td>
                    <td className={styles.tableNum}>{fmtMinutes(scenarios.balanced.minutes)}</td>
                    <td className={styles.tableNum}>{fmtKrw(scenarios.balanced.cost)}</td>
                  </tr>
                  <tr>
                    <td style={{ color: 'var(--cyan-600)', fontWeight: 700 }}>최저 비용</td>
                    <td style={{ fontSize: 13, color: 'var(--muted)' }}>
                      {scenarios.cheapest?.combo.map(id => LAUNDRY_EQUIPMENT.find(e => e.id === id)?.name).join(' + ') ?? '—'}
                    </td>
                    <td className={styles.tableNum}>{scenarios.cheapest ? fmtMinutes(scenarios.cheapest.minutes) : '—'}</td>
                    <td className={styles.tableNum}>{scenarios.cheapest ? fmtKrw(scenarios.cheapest.cost) : '—'}</td>
                  </tr>
                  <tr>
                    <td style={{ color: 'var(--muted)' }}>자연 건조</td>
                    <td style={{ fontSize: 13, color: 'var(--muted)' }}>—</td>
                    <td className={styles.tableNum}>{fmtMinutes(scenarios.natural.minutes)}</td>
                    <td className={styles.tableNum} style={{ color: 'var(--emerald-600)' }}>0원</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {scenarios.fastest.minutes > minutesAvailable && (
              <p className={styles.note} style={{ marginTop: 10, color: 'var(--orange-600)' }}>
                가장 빠른 조합도 목표 시간 안에 어렵습니다. 권장: ① 보유 장비 추가 ② 목표 시간 {fmtMinutes(scenarios.fastest.minutes - minutesAvailable)} 늦추기 ③ 욕실 건조 모드 (-25%)
              </p>
            )}
            <p className={styles.note} style={{ marginTop: 8 }}>
              기본 (장비 없음): {fmtMinutes(noEq.minutes)} · 환경 데이터는 [건조 시간 계산] 탭에서 조정 — 현재 환경 그대로 반영됩니다.
            </p>
          </div>
        </>
      ) : (
        <div className={styles.empty}>목표 시각과 보유 장비를 입력하세요</div>
      )}
    </div>
  )
}


/* ──────────────────────── 보조 ──────────────────────── */
function tempColorClass(t: number, styles: { [k: string]: string }): string {
  if (t <= 5)  return styles.valCold
  if (t <= 15) return styles.valCool
  if (t <= 25) return styles.valGood
  return styles.valHot
}
function humidColorClass(h: number, styles: { [k: string]: string }): string {
  if (h <= 40) return styles.valGoodAccent
  if (h <= 60) return styles.valGood
  if (h <= 75) return styles.valWarn
  if (h <= 85) return styles.valHot
  return styles.valBad
}

function ToggleRow({ label, sub, on, onChange }: {
  label: string; sub: string; on: boolean; onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={`${styles.toggleRow} ${on ? styles.toggleRowOn : ''}`}
      onClick={() => onChange(!on)}
    >
      <span className={styles.toggleBody}>
        <span className={styles.toggleLabel}>{label}</span>
        <span className={styles.toggleSub}>{sub}</span>
      </span>
      <span className={`${styles.toggle} ${on ? styles.toggleOn : ''}`} aria-hidden>
        <span className={styles.toggleKnob} />
      </span>
    </button>
  )
}
