'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useMemo, useState } from 'react'
import styles from './wallpaper.module.css'
import { calcWallpaper, stripsPerRollOf, parseClamp, TRIM_M } from './wallpaperUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { commaDisplay, stripComma } from '@/lib/numInput'

/* ID 카운터 (모듈 레벨 — render purity 유지) */
let _wpIdCounter = 0
const nextId = () => `wp-${++_wpIdCounter}`

interface WallInput {
  id: string
  label: string
  wallW: number
  wallH: number
  openings: Array<{ id: string; type: 'window' | 'door'; w: number; h: number }>
}
interface RoomInput {
  id: string
  name: string
  walls: WallInput[]
  pointOnly: boolean
  pointWallId: string | null
  includeCeiling: boolean
  ceilingW: number
  ceilingL: number
}

function makeWall(label: string, w = 4, h = 2.4): WallInput {
  return { id: nextId(), label, wallW: w, wallH: h, openings: [] }
}
function makeRoom(name: string): RoomInput {
  return {
    id: nextId(),
    name,
    walls: [
      makeWall('A — 정면', 5, 2.4),
      makeWall('B — 우측', 4, 2.4),
      makeWall('C — 후면', 5, 2.4),
      makeWall('D — 좌측', 4, 2.4),
    ],
    pointOnly: false,
    pointWallId: null,
    includeCeiling: false,
    ceilingW: 5,
    ceilingL: 4,
  }
}

/* ─────────────────────────────────────────────────────────
 * 벽지 종류 (한국 표준)
 * ───────────────────────────────────────────────────────── */
interface WallpaperType {
  id: string
  name: string
  /** 한 줄 버튼에 쓰는 짧은 이름 (결과·견적에는 name) */
  short: string
  width: number       // m
  rollLength: number  // m
  spec: string
  usage: string
  cls: string
  defaultPrice: number  // 1롤 가격 (원)
}
const WALLPAPER_TYPES: WallpaperType[] = [
  { id: 'silk',   name: '실크벽지', short: '실크', width: 1.06, rollLength: 15.6, spec: '폭 106cm × 길이 15.6m', usage: '주거용 일반', cls: 'wpSilk',   defaultPrice: 25000 },
  { id: 'sturdy', name: '합지벽지', short: '합지', width: 0.93, rollLength: 17.75, spec: '폭 93cm × 길이 17.75m', usage: '저렴·셀프 입문', cls: 'wpSturdy', defaultPrice: 12000 },
  { id: 'pvc',    name: 'PVC벽지', short: 'PVC', width: 1.06, rollLength: 15.6, spec: '폭 106cm × 길이 15.6m', usage: '욕실·주방 방수', cls: 'wpPvc',    defaultPrice: 40000 },
  { id: 'custom', name: '직접 입력', short: '직접 입력', width: 1.0,  rollLength: 15.0, spec: '폭·길이 직접',           usage: '',                cls: 'wpCustom',                          defaultPrice: 25000 },
]

/* 가격대 프리셋 */
const PRICE_TIERS = [
  { id: 'cheap',   label: '저렴',     price: 10000 },
  { id: 'normal',  label: '일반',     price: 25000 },
  { id: 'premium', label: '고급',     price: 45000 },
  { id: 'luxury',  label: '프리미엄', price: 80000 },
]

/* 로스율 — 한 줄 버튼(값) + 고른 값의 쓰임 한 줄 */
const LOSS_OPTIONS = [
  { v: 5,  label: '단색·작은 패턴',  cls: 'lossSafe' },
  { v: 10, label: '한국 표준',        cls: 'lossStd' },
  { v: 15, label: '큰 패턴',          cls: 'lossWarn' },
  { v: 20, label: '셀프 + 큰 패턴',  cls: 'lossDanger' },
]

/* 창문·문 프리셋 */
const OPENING_PRESETS = [
  { id: 'none',  label: '창문 없음',     w: 0,   h: 0,   count: 0 },
  { id: 'small', label: '작은 창 1개',  w: 1.0, h: 1.2, count: 1 },
  { id: 'std',   label: '표준 창 1개',  w: 1.5, h: 1.5, count: 1 },
  { id: 'big1',  label: '큰 창 1개',    w: 2.0, h: 1.8, count: 1 },
  { id: 'big2',  label: '큰 창 2개',    w: 2.0, h: 1.8, count: 2 },
  { id: 'custom', label: '직접 입력',   w: 0,   h: 0,   count: 0 },
]

const PYUNG_TO_M2 = 3.3058

/* 유틸 */
function n(v: string | number, min = 0): number {
  const x = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(x) || x < min) return min
  return x
}
function fmt(v: number, dec = 1): string {
  return (Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec)).toLocaleString('ko-KR')
}
function fmtKRW(amount: number): string {
  const v = Math.round(amount)
  if (v === 0) return '0원'
  const sign = v < 0 ? '-' : ''
  const abs = Math.abs(v)
  const eok = Math.floor(abs / 100_000_000)
  const man = Math.floor((abs % 100_000_000) / 10_000)
  const won = abs % 10_000
  const parts: string[] = []
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`)
  if (man > 0) parts.push(`${man.toLocaleString('ko-KR')}만`)
  if (won > 0) parts.push(`${won.toLocaleString('ko-KR')}`)
  if (parts.length === 0) return '0원'
  return `${sign}${parts.join(' ')}원`
}
function parseComma(s: string): number {
  const cleaned = s.replace(/[^0-9.-]/g, '')
  const v = Number(cleaned)
  return Number.isFinite(v) ? v : 0
}

/* ─────────────────────────────────────────────────────────
 * 메인
 * ───────────────────────────────────────────────────────── */
type TabId = 'simple' | 'detail' | 'quote'
type SizeMode = 'pyung' | 'meter'
type WindowPresetId = typeof OPENING_PRESETS[number]['id']

export default function WallpaperClient() {
  const [tab, setTab] = useState<TabId>('simple')
  /* 마지막으로 사용한 계산 탭 — 견적 탭이 어느 결과를 기준으로 할지 결정 */
  const [lastCalcTab, setLastCalcTab] = useState<'simple' | 'detail'>('simple')

  function switchTab(t: TabId) {
    setTab(t)
    if (t === 'simple' || t === 'detail') setLastCalcTab(t)
  }

  /* 공통 입력 (탭 1·2 결과와 탭 3 견적 모두 공유) */
  const [sizeMode, setSizeMode] = useState<SizeMode>('pyung')
  const [pyung, setPyung] = useState(15)
  const [pyungCustom, setPyungCustom] = useState<string | null>(null)
  const [widthM, setWidthM]   = useState('5.0')
  const [lengthM, setLengthM] = useState('4.0')
  // 천장 높이·평수 직접입력은 문자열로 보관하고 계산 시 클램프 — onChange 클램프는 '1.8' 입력을 1.58로 만든다
  const [heightStr, setHeightStr] = useState('2.4')
  const heightM = parseClamp(heightStr, 1.5, 5, 2.4)

  const [winPreset, setWinPreset] = useState<WindowPresetId>('std')
  const [winCount, setWinCount] = useState(1)
  const [winW, setWinW] = useState(1.5)
  const [winH, setWinH] = useState(1.5)
  const [doorCount, setDoorCount] = useState(1)
  const [doorW, setDoorW] = useState(0.9)
  const [doorH, setDoorH] = useState(2.1)

  const [wpId, setWpId] = useState('silk')
  const [wpCustomW, setWpCustomW] = useState('1.0')
  const [wpCustomLen, setWpCustomLen] = useState('15.0')

  const [lossPct, setLossPct] = useState(10)
  const [includeCeiling, setIncludeCeiling] = useState(false)

  const [rooms, setRooms] = useState<RoomInput[]>(() => [makeRoom('거실')])

  /* 탭 3: 견적 */
  const [pricePerRollStr, setPricePerRollStr] = useState('25000')
  const [priceTierId, setPriceTierId] = useState<string | null>('normal')
  const [pasteUnit, setPasteUnit] = useState(5000)   // 풀 1kg 가격
  const [toolCost, setToolCost]   = useState(30000)
  const [ladderCost, setLadderCost] = useState(0)   // 천장 미선택 시 자동 포함되지 않도록 기본 0
  const [proLaborPerRoll, setProLaborPerRoll] = useState(30000)

  /* 복사 */
  const [copied, setCopied] = useState(false)

  /* ─── 평수 ↔ 가로·세로 ─── */
  const effectivePyung = pyungCustom !== null ? parseClamp(pyungCustom, 1, 300) : pyung

  const tab1Dims = useMemo(() => {
    if (sizeMode === 'pyung') {
      // 정사각형 가정으로 가로 = 세로 = √(평×3.3058)
      const m2 = effectivePyung * PYUNG_TO_M2
      const side = Math.sqrt(m2)
      return { width: side, length: side, area: m2 }
    }
    const w = n(widthM), l = n(lengthM)
    return { width: w, length: l, area: w * l }
  }, [sizeMode, effectivePyung, widthM, lengthM])

  /* 창문·문 프리셋 적용 */
  function applyWinPreset(id: WindowPresetId) {
    setWinPreset(id)
    const p = OPENING_PRESETS.find(x => x.id === id)!
    if (p.id !== 'custom') {
      setWinCount(p.count)
      setWinW(p.w)
      setWinH(p.h)
    }
  }

  /* 벽지 사양 */
  const wp = WALLPAPER_TYPES.find(t => t.id === wpId)!
  const wpWidth = wpId === 'custom' ? parseClamp(wpCustomW, 0.1, 5, 1.0) : wp.width
  const rollLength = wpId === 'custom' ? parseClamp(wpCustomLen, 1, 100, 15) : wp.rollLength

  /* ─── 탭 1 핵심 계산 ─── */
  const t1 = useMemo(() => calcWallpaper({
    width: tab1Dims.width,
    length: tab1Dims.length,
    height: heightM,
    windowCount: winCount,
    windowW: winW,
    windowH: winH,
    doorCount: doorCount,
    doorW: doorW,
    doorH: doorH,
    wpWidth, rollLength,
    lossPct,
    includeCeiling,
  }), [tab1Dims, heightM, winCount, winW, winH, doorCount, doorW, doorH, wpWidth, rollLength, lossPct, includeCeiling])

  /* ─── 탭 2 방별 계산 ─── */
  const t2Rooms = useMemo(() => {
    return rooms.map(r => {
      // 사용할 벽들 (포인트 도배 시 1면만)
      const wallsToUse = r.pointOnly && r.pointWallId
        ? r.walls.filter(w => w.id === r.pointWallId)
        : r.walls
      // 벽별로 개구부를 차감 — 한 벽의 큰 개구부가 다른 벽 면적을 깎지 않도록 벽 단위로 max(0,…)
      const netWallArea = wallsToUse.reduce((sum, w) => {
        const openSum = w.openings.reduce((s, o) => s + o.w * o.h, 0)
        return sum + Math.max(0, w.wallW * w.wallH - openSum)
      }, 0)
      const ceilingArea = r.includeCeiling ? r.ceilingW * r.ceilingL : 0
      const totalArea = netWallArea + ceilingArea
      const requiredArea = totalArea * (1 + lossPct / 100)
      const areaPerRoll = wpWidth * rollLength
      const areaRolls = areaPerRoll > 0 ? Math.ceil(requiredArea / areaPerRoll) : 0
      // 장 수(스트립) 기준 — 간편 탭과 일관되게 부족분 방지(둘레가 넓고 천장이 낮을 때 면적 기준만으론 모자랄 수 있음)
      const maxWallH = Math.max(0.1, ...wallsToUse.map(w => w.wallH))
      const stripsPerRoll = stripsPerRollOf(rollLength, maxWallH)
      const totalStrips = wallsToUse.reduce((s, w) => s + Math.ceil(w.wallW / Math.max(0.1, wpWidth)), 0)
      const stripRolls = stripsPerRoll > 0 ? Math.ceil(totalStrips / stripsPerRoll) : 0
      const rollsNeeded = Math.max(areaRolls, stripRolls)
      return { id: r.id, name: r.name.trim() || '이름 없는 방', totalArea, requiredArea, rollsNeeded }
    })
  }, [rooms, wpWidth, rollLength, lossPct])

  const t2Total = useMemo(() => {
    const area = t2Rooms.reduce((s, r) => s + r.totalArea, 0)
    const roomRollSum = t2Rooms.reduce((s, r) => s + r.rollsNeeded, 0)
    // 통합 구매 (같은 벽지를 한 번에 구매·자투리 공유) — 전체 면적·장수를 한 번만 올림.
    // 방별로 올림한 뒤 합산하면 14.4㎡(=7.2㎡ 벽 2개)도 2롤로 과대 계산되므로, 통합 기준을 합계로 사용.
    let netSum = 0, totalStrips = 0, maxWallH = 0.1
    for (const r of rooms) {
      const wallsToUse = r.pointOnly && r.pointWallId
        ? r.walls.filter(w => w.id === r.pointWallId)
        : r.walls
      for (const w of wallsToUse) {
        const openSum = w.openings.reduce((a, o) => a + o.w * o.h, 0)
        netSum += Math.max(0, w.wallW * w.wallH - openSum)
        totalStrips += Math.ceil(w.wallW / Math.max(0.1, wpWidth))
        if (w.wallH > maxWallH) maxWallH = w.wallH
      }
      if (r.includeCeiling) netSum += r.ceilingW * r.ceilingL
    }
    const areaPerRoll = wpWidth * rollLength
    const areaRolls = areaPerRoll > 0 ? Math.ceil(netSum * (1 + lossPct / 100) / areaPerRoll) : 0
    const stripsPerRoll = stripsPerRollOf(rollLength, maxWallH)
    const stripRolls = Math.ceil(totalStrips / stripsPerRoll)
    const rolls = Math.max(areaRolls, stripRolls)
    return { area, rolls, roomRollSum }
  }, [t2Rooms, rooms, wpWidth, rollLength, lossPct])

  /* ─── 탭 3 견적 ─── */
  /* 마지막 계산 탭이 상세이고 결과가 있으면 상세 결과를, 아니면 간편 결과를 견적에 사용 */
  const quoteSource: 'simple' | 'detail' =
    lastCalcTab === 'detail' && t2Total.rolls > 0 ? 'detail' : 'simple'
  const usedRolls = quoteSource === 'detail' ? t2Total.rolls : t1.finalRolls
  const usedArea = quoteSource === 'detail' ? t2Total.area : t1.totalArea
  const pricePerRoll = parseComma(pricePerRollStr)
  const wpTotalCost = pricePerRoll * usedRolls
  const pasteKg = usedRolls * 3
  const pasteTotalCost = pasteKg * pasteUnit
  const selfTotal = wpTotalCost + pasteTotalCost + toolCost + ladderCost
  const proLaborTotal = proLaborPerRoll * usedRolls
  const proTotal = wpTotalCost + pasteTotalCost + proLaborTotal
  const usedPyung = usedArea / PYUNG_TO_M2   // 시공(벽) 면적의 평 환산 — 표시용
  // 바닥(floor) 평당 비용 — 업계 '평당' 견적은 바닥 평수 기준이므로 바닥 면적으로 환산해야 비교 가능.
  // 간편 계산은 바닥 면적(tab1Dims.area)을 알지만, 상세 탭은 벽만 모델링하므로 바닥 평수를 알 수 없음.
  const floorPyung = quoteSource === 'simple' ? tab1Dims.area / PYUNG_TO_M2 : 0
  const selfPerFloorPyung = floorPyung > 0 ? selfTotal / floorPyung : 0
  const proPerFloorPyung = floorPyung > 0 ? proTotal / floorPyung : 0

  function selectPriceTier(id: string) {
    setPriceTierId(id)
    const t = PRICE_TIERS.find(x => x.id === id)
    if (t) setPricePerRollStr(String(t.price))
  }

  /* 벽지 종류 선택 시 견적 단가를 해당 벽지 기본가로 갱신 (실크 25,000 / 합지 12,000 / PVC 40,000) */
  function selectWallpaper(id: string) {
    setWpId(id)
    const t = WALLPAPER_TYPES.find(x => x.id === id)
    if (t) { setPricePerRollStr(String(t.defaultPrice)); setPriceTierId(null) }
  }

  /* ─── 방 추가/삭제·벽 수정 ─── */
  function addRoom() {
    if (rooms.length >= 10) return
    setRooms([...rooms, makeRoom(`방 ${rooms.length + 1}`)])
  }
  function removeRoom(id: string) {
    setRooms(rooms.filter(r => r.id !== id))
  }
  function updateRoom(id: string, patch: Partial<RoomInput>) {
    setRooms(rooms.map(r => r.id === id ? { ...r, ...patch } : r))
  }
  function updateWall(roomId: string, wallId: string, patch: Partial<WallInput>) {
    setRooms(rooms.map(r => r.id === roomId
      ? { ...r, walls: r.walls.map(w => w.id === wallId ? { ...w, ...patch } : w) }
      : r))
  }
  function addOpening(roomId: string, wallId: string, type: 'window' | 'door') {
    setRooms(rooms.map(r => r.id === roomId
      ? {
        ...r,
        walls: r.walls.map(w => w.id === wallId
          ? {
            ...w,
            openings: [...w.openings, {
              id: nextId(),
              type,
              w: type === 'window' ? 1.5 : 0.9,
              h: type === 'window' ? 1.5 : 2.1,
            }],
          }
          : w),
      }
      : r))
  }
  function removeOpening(roomId: string, wallId: string, openingId: string) {
    setRooms(rooms.map(r => r.id === roomId
      ? {
        ...r,
        walls: r.walls.map(w => w.id === wallId
          ? { ...w, openings: w.openings.filter(o => o.id !== openingId) }
          : w),
      }
      : r))
  }
  function updateOpening(roomId: string, wallId: string, openingId: string, patch: Partial<{ w: number; h: number; type: 'window' | 'door' }>) {
    setRooms(rooms.map(r => r.id === roomId
      ? {
        ...r,
        walls: r.walls.map(w => w.id === wallId
          ? { ...w, openings: w.openings.map(o => o.id === openingId ? { ...o, ...patch } : o) }
          : w),
      }
      : r))
  }

  /* 결과 복사 */
  function handleCopy() {
    const lines: string[] = []
    if (tab === 'simple') {
      lines.push(
        '도배 소요량 계산 결과',
        `방: ${fmt(tab1Dims.area, 1)}㎡ (약 ${fmt(tab1Dims.area / PYUNG_TO_M2, 1)}평, 가로 ${tab1Dims.width.toFixed(2)}m × 세로 ${tab1Dims.length.toFixed(2)}m × 높이 ${heightM}m)`,
        `벽지: ${wp.name} (폭 ${wpWidth}m × ${rollLength}m)`,
        `시공 면적: ${fmt(t1.netWallArea + t1.ceilingArea)}㎡ (로스율 ${lossPct}% 포함 ${fmt(t1.requiredArea)}㎡)`,
        `필요 롤: ${t1.finalRolls}롤`,
      )
    } else if (tab === 'detail') {
      lines.push('도배 소요량 (상세)')
      t2Rooms.forEach(r => {
        lines.push(`  ${r.name}: ${fmt(r.totalArea)}㎡ → ${r.rollsNeeded}롤`)
      })
      lines.push(`합계: ${fmt(t2Total.area)}㎡ → ${t2Total.rolls}롤`)
    } else {
      lines.push(
        '도배 견적',
        `벽지(${wp.name}) ${usedRolls}롤 × ${fmtKRW(pricePerRoll)} = ${fmtKRW(wpTotalCost)}`,
        `셀프 시공 합계: ${fmtKRW(selfTotal)}`,
        `전문 시공 합계: ${fmtKRW(proTotal)}`,
      )
    }
    lines.push('youtil.kr/tools/interior/wallpaper')
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true); window.setTimeout(() => setCopied(false), 1500)
    })
  }

  /* 평수 옵션 */
  const pyungOptions = [5, 7, 10, 12, 15, 18, 20, 22, 25, 28, 30, 33, 35, 40]

  /* 접힌 '창문·문 차감' 요약 — 지금 계산에 쓰는 값 */
  const winSummary = winPreset === 'custom'
    ? (winCount > 0 ? `${winCount}개 ${winW}×${winH}m` : '없음')
    : (OPENING_PRESETS.find(p => p.id === winPreset)?.label ?? '')
  const doorSummary = doorW === 0.9 && doorH === 2.1 ? `${doorCount}개` : `${doorCount}개 ${doorW}×${doorH}m`

  /* ────────────────────────────── 렌더 ────────────────────────────── */
  return (
    <div className={styles.wrap}>

      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/interior/molding', label: '몰딩 계산' },
          { href: '/tools/interior/paint', label: '페인트 계산' },
          { href: '/tools/interior/room-area', label: '방 면적 계산' }
        ]}
      >
        본 계산기는 한국 표준(실크 폭 106cm·합지 93cm) 기준 참고용
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'simple'} className={`${styles.tabBtn} ${tab === 'simple' ? styles.tabActive : ''}`} onClick={() => switchTab('simple')}>간편 계산</button>
        <button type="button" role="tab" aria-selected={tab === 'detail'} className={`${styles.tabBtn} ${tab === 'detail' ? styles.tabActive : ''}`} onClick={() => switchTab('detail')}>상세 계산</button>
        <button type="button" role="tab" aria-selected={tab === 'quote'} className={`${styles.tabBtn} ${tab === 'quote' ? styles.tabActive : ''}`}  onClick={() => switchTab('quote')}>비용 견적</button>
      </div>

      {/* ────────────── 입력 — 방 크기·창문·문·벽지·로스율을 카드 하나에 (휴대폰에서 스크롤을 줄여 결과까지, 2026-12) ────────────── */}
      {tab !== 'quote' && (
        <div className={styles.card}>
          {tab === 'simple' && (
            <>
              <div className={styles.secHead}>
                <span className={styles.secLabel} id="wp-size-label">방 크기</span>
                <span className={styles.secHint}>한 공간(방 1개) 기준</span>
              </div>
              <div className={styles.modeToggle} role="group" aria-labelledby="wp-size-label">
                <button type="button" aria-pressed={sizeMode === 'pyung'} className={`${styles.modeBtn} ${styles.modePyung} ${sizeMode === 'pyung' ? styles.modeActive : ''}`} onClick={() => setSizeMode('pyung')}>평수로 입력</button>
                <button type="button" aria-pressed={sizeMode === 'meter'} className={`${styles.modeBtn} ${styles.modeMeter} ${sizeMode === 'meter' ? styles.modeActive : ''}`} onClick={() => setSizeMode('meter')}>가로×세로(m)</button>
              </div>

              {/* 평수(또는 가로·세로)와 천장 높이를 한 줄에 */}
              <div className={sizeMode === 'pyung' ? styles.dimGrid2 : styles.dimGrid3}>
                {sizeMode === 'pyung' ? (
                  <div className={styles.field}>
                    <label className={styles.fieldLabel} htmlFor="wp-pyung">평수</label>
                    <select id="wp-pyung" className={styles.pyungSelect} value={pyungCustom !== null ? 'custom' : pyung} onChange={e => {
                      if (e.target.value === 'custom') { setPyungCustom('15') }
                      else { setPyungCustom(null); setPyung(Number(e.target.value)) }
                    }}>
                      {pyungOptions.map(p => <option key={p} value={p}>{p}평</option>)}
                      <option value="custom">직접 입력…</option>
                    </select>
                    {pyungCustom !== null && (
                      <input
                        className={styles.smallInput}
                        style={{ marginTop: 8 }}
                        aria-label="평수 직접 입력"
                        type="number" inputMode="decimal"
                        min={1}
                        max={300}
                        value={pyungCustom}
                        onChange={e => setPyungCustom(e.target.value)}
                      />
                    )}
                  </div>
                ) : (
                  <>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel} htmlFor="wp-width">가로 (m)</label>
                      <input id="wp-width" className={styles.smallInput} type="number" inputMode="decimal" min={0.1} step={0.1} value={widthM} onChange={e => setWidthM(e.target.value)} />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.fieldLabel} htmlFor="wp-length">세로 (m)</label>
                      <input id="wp-length" className={styles.smallInput} type="number" inputMode="decimal" min={0.1} step={0.1} value={lengthM} onChange={e => setLengthM(e.target.value)} />
                    </div>
                  </>
                )}
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="wp-height">천장 높이 (m)</label>
                  <input id="wp-height" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={1.5} max={5} value={heightStr} onChange={e => setHeightStr(e.target.value)} />
                </div>
              </div>
              <div className={styles.pills} role="group" aria-label="천장 높이 빠른 선택">
                {[2.3, 2.4, 2.5, 2.7, 3.0].map(h => (
                  <button key={h} type="button" aria-pressed={heightM === h} className={`${styles.pill} ${heightM === h ? styles.pillActive : ''}`} onClick={() => setHeightStr(String(h))}>{h}m</button>
                ))}
              </div>
              <p className={styles.areaShow}>
                {sizeMode === 'pyung'
                  ? <>약 {fmt(tab1Dims.area)}㎡ (가로·세로 정사각형 가정)</>
                  : <>약 {fmt(tab1Dims.area)}㎡ (≈ {fmt(tab1Dims.area / PYUNG_TO_M2, 1)}평)</>}
              </p>
              <label className={styles.toggleRow}>
                <input type="checkbox" checked={includeCeiling} onChange={e => setIncludeCeiling(e.target.checked)} />
                <span>천장도 도배 (천장 면적 추가)</span>
              </label>

              {/* 창문·문 — 기본값(표준 창 1개·문 1개)이 있어 접어 둔다. 요약에 지금 값 */}
              <details className={`ui-opts ${styles.opts}`}>
                <summary>
                  <span className="ui-optsL">창문·문 차감</span>
                  <span className="ui-optsV">창문 <b>{winSummary}</b> · 문 <b>{doorSummary}</b></span>
                  <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
                </summary>
                <div className="ui-optsBody">
                  <span className={styles.secLabel} id="wp-win-label" style={{ marginTop: 14 }}>창문</span>
                  <div className={styles.presetGrid} role="group" aria-labelledby="wp-win-label">
                    {OPENING_PRESETS.map(p => (
                      <button key={p.id} type="button" aria-pressed={winPreset === p.id} className={`${styles.presetBtn} ${winPreset === p.id ? styles.presetActive : ''}`} onClick={() => applyWinPreset(p.id)}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {winPreset === 'custom' && (
                    <div className={styles.openingRow}>
                      <div>
                        <label className={styles.fieldLabel} htmlFor="wp-win-count">개수</label>
                        <input id="wp-win-count" className={styles.smallInput} type="number" inputMode="decimal" min={0} value={winCount} onChange={e => setWinCount(Math.max(0, Number(e.target.value) || 0))} />
                      </div>
                      <div>
                        <label className={styles.fieldLabel} htmlFor="wp-win-w">가로 (m)</label>
                        <input id="wp-win-w" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={0} value={winW} onChange={e => setWinW(n(e.target.value))} />
                      </div>
                      <div>
                        <label className={styles.fieldLabel} htmlFor="wp-win-h">세로 (m)</label>
                        <input id="wp-win-h" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={0} value={winH} onChange={e => setWinH(n(e.target.value))} />
                      </div>
                    </div>
                  )}

                  <div className={styles.secHead} style={{ marginTop: 14 }}>
                    <span className={styles.secLabel}>문</span>
                    <span className={styles.secHint}>기본 0.9m × 2.1m</span>
                  </div>
                  <div className={styles.openingRow}>
                    <div>
                      <label className={styles.fieldLabel} htmlFor="wp-door-count">개수</label>
                      <input id="wp-door-count" className={styles.smallInput} type="number" inputMode="decimal" min={0} value={doorCount} onChange={e => setDoorCount(Math.max(0, Number(e.target.value) || 0))} />
                    </div>
                    <div>
                      <label className={styles.fieldLabel} htmlFor="wp-door-w">가로 (m)</label>
                      <input id="wp-door-w" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={0} value={doorW} onChange={e => setDoorW(n(e.target.value))} />
                    </div>
                    <div>
                      <label className={styles.fieldLabel} htmlFor="wp-door-h">세로 (m)</label>
                      <input id="wp-door-h" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={0} value={doorH} onChange={e => setDoorH(n(e.target.value))} />
                    </div>
                  </div>
                </div>
              </details>
            </>
          )}

          {/* 벽지 종류 — 한 줄 버튼 4칸 + 고른 벽지 규격 한 줄 (예전엔 이름·규격·용도 세 줄 카드 4장이 한 열) */}
          <div className={tab === 'simple' ? styles.sec : undefined}>
            <div className={styles.secHead}>
              <span className={styles.secLabel} id="wp-type-label">벽지 종류</span>
              <span className={styles.secHint}>한국 표준</span>
            </div>
            <div className={styles.wallpaperGrid} role="group" aria-labelledby="wp-type-label">
              {WALLPAPER_TYPES.map(t => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={wpId === t.id}
                  className={`${styles.wallpaperCard} ${styles[t.cls]} ${wpId === t.id ? styles.wpActive : ''}`}
                  onClick={() => selectWallpaper(t.id)}
                >
                  {t.short}
                </button>
              ))}
            </div>
            <p className={styles.secNote}>{wp.name} · {wp.spec}{wp.usage && <> · {wp.usage}</>}</p>
            {wpId === 'custom' && (
              <div className={styles.customWpRow}>
                <div>
                  <label className={styles.fieldLabel} htmlFor="wp-custom-w">폭 (m)</label>
                  <input id="wp-custom-w" className={styles.smallInput} type="number" inputMode="decimal" step={0.01} min={0.1} value={wpCustomW} onChange={e => setWpCustomW(e.target.value)} />
                </div>
                <div>
                  <label className={styles.fieldLabel} htmlFor="wp-custom-len">1롤 길이 (m)</label>
                  <input id="wp-custom-len" className={styles.smallInput} type="number" inputMode="decimal" step={0.1} min={1} value={wpCustomLen} onChange={e => setWpCustomLen(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          <div className={styles.sec}>
            <div className={styles.secHead}>
              <span className={styles.secLabel} id="wp-loss-label">로스율 (여유분)</span>
              <span className={styles.secHint}>10% 표준 권장</span>
            </div>
            <div className={styles.lossGrid} role="group" aria-labelledby="wp-loss-label">
              {LOSS_OPTIONS.map(o => (
                <button
                  key={o.v}
                  type="button"
                  aria-pressed={lossPct === o.v}
                  className={`${styles.lossBtn} ${styles[o.cls]} ${lossPct === o.v ? styles.lossActive : ''}`}
                  onClick={() => setLossPct(o.v)}
                >
                  {o.v}%
                </button>
              ))}
            </div>
            <p className={styles.secNote}>{lossPct}% — {LOSS_OPTIONS.find(o => o.v === lossPct)?.label}</p>
          </div>
        </div>
      )}

      {/* ────────────── 탭 1 결과 ────────────── */}
      {tab === 'simple' && (
        <>
          <ResultBand>
            <div className={`${styles.hero} ui-receipt`} role="status">
              <p className={styles.heroLead}>필요한 벽지</p>
              <p className={styles.heroNum}><RollingNumber value={String(t1.finalRolls)} /><span className={styles.heroUnit}>롤</span></p>
              <p className={styles.heroSub}>{wp.name} 기준 (로스율 {lossPct}% 포함)</p>
            </div>
          </ResultBand>

          {/* 한 공간 기준 안내 — 입력 칸 사이에서 결과 아래로 옮김 */}
          <p className={styles.resultNote}>
            ※ 간편 계산은 <strong style={{ color: 'var(--text)' }}>한 공간(방 1개)</strong> 기준입니다 — 정사각형으로 가정하므로 칸막이 벽이 많은 <strong style={{ color: 'var(--text)' }}>아파트 전체</strong>보다 적게 나옵니다. 집 전체는 <strong style={{ color: 'var(--accent)' }}>[상세 계산]</strong> 탭에서 방·거실·주방을 각각 추가해 합산하세요.
          </p>

          <div className={styles.card}>
            <div className={styles.cardLabel}><span>면적 Breakdown</span></div>
            <table className={styles.breakdownTable}>
              <tbody>
                <tr><td>둘레 × 천장 높이</td><td>{fmt(t1.totalWallArea)}㎡</td></tr>
                {t1.windowArea > 0 && <tr className={styles.subRow}><td>창문 차감 ({winCount}개)</td><td>−{fmt(t1.windowArea)}㎡</td></tr>}
                {t1.doorArea > 0 && <tr className={styles.subRow}><td>문 차감 ({doorCount}개)</td><td>−{fmt(t1.doorArea)}㎡</td></tr>}
                {t1.ceilingArea > 0 && <tr className={styles.addRow}><td>천장 추가</td><td>+{fmt(t1.ceilingArea)}㎡</td></tr>}
                <tr><td>시공 면적</td><td>{fmt(t1.netWallArea + t1.ceilingArea)}㎡</td></tr>
                <tr className={styles.addRow}><td>로스율 {lossPct}% 추가</td><td>+{fmt(t1.requiredArea - (t1.netWallArea + t1.ceilingArea))}㎡</td></tr>
                <tr className={styles.totalRow}><td>필요 벽지 면적</td><td>{fmt(t1.requiredArea)}㎡</td></tr>
              </tbody>
            </table>
          </div>

          <div className={styles.rollCard}>
            <div className={styles.cardLabel} style={{ color: 'var(--accent)' }}><span>롤 수 계산</span></div>
            <div className={styles.rollGrid}>
              <div className={styles.rollCell}>
                <p className={styles.rollLabel}>1롤 면적</p>
                <p className={styles.rollValue}>{fmt(t1.areaPerRoll, 2)}㎡</p>
              </div>
              <div className={styles.rollCell}>
                <p className={styles.rollLabel}>정확한 필요 롤</p>
                <p className={styles.rollValue}>{fmt(t1.exactRolls, 2)}롤</p>
              </div>
              <div className={styles.rollCell}>
                <p className={styles.rollLabel}>추천 구매 롤</p>
                <p className={`${styles.rollValue} ${styles.rollValueAccent}`}>{t1.finalRolls}롤</p>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>장 수 환산 (참고)</span>
              <span className={styles.cardLabelHint}>면적 vs 장수 중 큰 값 채택</span>
            </div>
            <p style={{ fontSize: 15, color: 'var(--muted)', lineHeight: 1.85 }}>
              천장 높이 <strong style={{ color: 'var(--text)' }}>{heightM}m</strong> + 재단 여유 {Math.round(TRIM_M * 100)}cm 기준 1롤에서 <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}>{t1.stripsPerRoll}장</strong> 절단 가능 →
              둘레 {fmt(t1.perimeter)}m ÷ 폭 {wpWidth}m = <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}>{t1.totalStripsNeeded}장</strong> 필요 →
              장 수 기준 <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}>{t1.stripsRollsNeeded}롤</strong>
            </p>
          </div>

          {/* 평면도 SVG */}
          <div className={styles.card}>
            <div className={styles.cardLabel}><span>평면도 (단순화)</span></div>
            <div className={styles.floorPlanWrap}>
              {(() => {
                const VBW = 360, VBH = 240
                const padding = 40
                const w = tab1Dims.width
                const l = tab1Dims.length
                if (w <= 0 || l <= 0) {
                  return <p style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 15, lineHeight: 1.6 }}>가로·세로를 입력하면 평면도가 표시됩니다.</p>
                }
                const ratio = w / l
                let drawW = VBW - padding * 2
                let drawH = VBH - padding * 2
                if (ratio > drawW / drawH) drawH = drawW / ratio
                else drawW = drawH * ratio
                const x0 = (VBW - drawW) / 2
                const y0 = (VBH - drawH) / 2
                return (
                  <svg className={styles.floorPlanSvg} viewBox={`0 0 ${VBW} ${VBH}`} aria-hidden="true">
                    {/* 방 둘레 */}
                    <rect x={x0} y={y0} width={drawW} height={drawH} fill="rgba(234,88,12,0.05)" stroke="var(--border-hover)" strokeWidth={2} />
                    {/* 시공 라인 (둘레 점선) */}
                    <rect x={x0 + 4} y={y0 + 4} width={drawW - 8} height={drawH - 8} fill="none" stroke="var(--accent)" strokeWidth={1} strokeDasharray="5 4" opacity={0.7} />
                    {/* 가로 치수 */}
                    <text x={x0 + drawW / 2} y={y0 - 10} textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="monospace">{w.toFixed(2)}m</text>
                    {/* 세로 치수 */}
                    <text x={x0 - 8} y={y0 + drawH / 2} textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="monospace" transform={`rotate(-90 ${x0 - 8} ${y0 + drawH / 2})`}>{l.toFixed(2)}m</text>
                    {/* 둘레 표기 */}
                    <text x={x0 + drawW / 2} y={y0 + drawH + 22} textAnchor="middle" fill="var(--accent)" fontSize="11" fontFamily="monospace" fontWeight={700}>둘레 {fmt(t1.perimeter, 2)}m</text>
                    {/* 창문 (위) */}
                    {winCount > 0 && winW > 0 && (
                      <line
                        x1={x0 + drawW * 0.3}
                        y1={y0}
                        x2={x0 + drawW * 0.7}
                        y2={y0}
                        stroke="var(--cyan-600)"
                        strokeWidth={5}
                      />
                    )}
                    {winCount > 0 && (
                      <text x={x0 + drawW * 0.5} y={y0 + 18} textAnchor="middle" fill="var(--cyan-600)" fontSize="10" fontFamily="monospace">창</text>
                    )}
                    {/* 문 (아래) */}
                    {doorCount > 0 && doorW > 0 && (
                      <line
                        x1={x0 + drawW * 0.7}
                        y1={y0 + drawH}
                        x2={x0 + drawW * 0.85}
                        y2={y0 + drawH}
                        stroke="var(--orange-600)"
                        strokeWidth={5}
                      />
                    )}
                    {doorCount > 0 && (
                      <text x={x0 + drawW * 0.78} y={y0 + drawH - 8} textAnchor="middle" fill="var(--orange-600)" fontSize="10" fontFamily="monospace">문</text>
                    )}
                  </svg>
                )
              })()}
            </div>
          </div>
        </>
      )}

      {/* ────────────── 탭 2: 상세 계산 (방·벽별) ────────────── */}
      {tab === 'detail' && (
        <>
          {rooms.map(r => (
            <div key={r.id} className={styles.card}>
              <div className={styles.roomHeader}>
                <input
                  className={styles.roomHeaderInput}
                  aria-label="방 이름"
                  type="text"
                  value={r.name}
                  onChange={e => updateRoom(r.id, { name: e.target.value })}
                  placeholder="방 이름"
                />
                {rooms.length > 1 && (
                  <button type="button" className={styles.removeRoomBtn} onClick={() => removeRoom(r.id)}>방 삭제</button>
                )}
              </div>

              <label className={styles.toggleRow} style={{ marginTop: 0, marginBottom: 8 }}>
                <input type="checkbox" checked={r.pointOnly} onChange={e => updateRoom(r.id, { pointOnly: e.target.checked, pointWallId: e.target.checked ? r.walls[0]?.id ?? null : null })} />
                <span>포인트 도배 (1면만)</span>
              </label>

              {r.pointOnly && (
                <div style={{ marginBottom: 10 }}>
                  <span className={styles.subLabel}>포인트 벽 선택</span>
                  <div className={styles.presetGrid}>
                    {r.walls.map(w => (
                      <button
                        key={w.id}
                        type="button"
                        aria-pressed={r.pointWallId === w.id}
                        className={`${styles.presetBtn} ${r.pointWallId === w.id ? styles.presetActive : ''}`}
                        onClick={() => updateRoom(r.id, { pointWallId: w.id })}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <details open style={{ marginTop: 4 }}>
                <summary style={{ cursor: 'pointer', fontSize: 15, fontWeight: 700, color: 'var(--text)', padding: '6px 0' }}>
                  벽 입력 {r.pointOnly ? '(포인트 1면)' : '(4면)'}
                </summary>
              {r.walls.map(w => {
                const isHidden = r.pointOnly && r.pointWallId !== w.id
                if (isHidden) return null
                return (
                  <div key={w.id} className={styles.wallSubBlock}>
                    <div className={styles.wallLabel}>{w.label}</div>
                    <div className={styles.wallDimRow}>
                      <div>
                        <span className={styles.subLabel}>가로 (m)</span>
                        <input className={styles.smallInput} aria-label={`${w.label} 가로 (m)`} type="number" inputMode="decimal" step={0.1} min={0} value={w.wallW} onChange={e => updateWall(r.id, w.id, { wallW: n(e.target.value) })} />
                      </div>
                      <div>
                        <span className={styles.subLabel}>높이 (m)</span>
                        <input className={styles.smallInput} aria-label={`${w.label} 높이 (m)`} type="number" inputMode="decimal" step={0.1} min={0} value={w.wallH} onChange={e => updateWall(r.id, w.id, { wallH: n(e.target.value) })} />
                      </div>
                    </div>

                    <p className={styles.openingsHeader}>창문·문 ({w.openings.length}/5)</p>
                    {w.openings.map(o => (
                      <div key={o.id} className={styles.openingMiniRow}>
                        <button
                          type="button"
                          aria-label={o.type === 'window' ? '창문 (누르면 문으로 변경)' : '문 (누르면 창문으로 변경)'}
                          className={`${styles.openingTypeBtn} ${o.type === 'window' ? styles.openingWindow : styles.openingDoor}`}
                          onClick={() => updateOpening(r.id, w.id, o.id, { type: o.type === 'window' ? 'door' : 'window' })}
                        >
                          {o.type === 'window' ? '창문' : '문'}
                        </button>
                        <input className={styles.smallInput} aria-label="개구부 가로 (m)" type="number" inputMode="decimal" step={0.1} min={0} value={o.w} onChange={e => updateOpening(r.id, w.id, o.id, { w: n(e.target.value) })} placeholder="가로" />
                        <input className={styles.smallInput} aria-label="개구부 세로 (m)" type="number" inputMode="decimal" step={0.1} min={0} value={o.h} onChange={e => updateOpening(r.id, w.id, o.id, { h: n(e.target.value) })} placeholder="세로" />
                        <button type="button" className={`${styles.iconBtn} ${styles.removeBtn}`} onClick={() => removeOpening(r.id, w.id, o.id)}>✕</button>
                      </div>
                    ))}
                    {w.openings.length < 5 && (
                      <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                        <button type="button" className={`${styles.openingTypeBtn} ${styles.openingWindow}`} onClick={() => addOpening(r.id, w.id, 'window')}>+ 창문</button>
                        <button type="button" className={`${styles.openingTypeBtn} ${styles.openingDoor}`}   onClick={() => addOpening(r.id, w.id, 'door')}>+ 문</button>
                      </div>
                    )}
                  </div>
                )
              })}
              </details>

              <label className={styles.toggleRow}>
                <input type="checkbox" checked={r.includeCeiling} onChange={e => updateRoom(r.id, { includeCeiling: e.target.checked })} />
                <span>천장도 도배</span>
              </label>
              {r.includeCeiling && (
                <div className={styles.wallDimRow} style={{ marginTop: 8 }}>
                  <div>
                    <span className={styles.subLabel}>천장 가로 (m)</span>
                    <input className={styles.smallInput} aria-label="천장 가로 (m)" type="number" inputMode="decimal" step={0.1} min={0} value={r.ceilingW} onChange={e => updateRoom(r.id, { ceilingW: n(e.target.value) })} />
                  </div>
                  <div>
                    <span className={styles.subLabel}>천장 세로 (m)</span>
                    <input className={styles.smallInput} aria-label="천장 세로 (m)" type="number" inputMode="decimal" step={0.1} min={0} value={r.ceilingL} onChange={e => updateRoom(r.id, { ceilingL: n(e.target.value) })} />
                  </div>
                </div>
              )}
            </div>
          ))}

          {rooms.length < 10 && (
            <button type="button" className={styles.addBtn} onClick={addRoom}>+ 방 추가 ({rooms.length}/10)</button>
          )}

          {/* 합계 표 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>방별 합계</span>
              <span className={styles.cardLabelHint}>{wp.name} · 로스율 {lossPct}%</span>
            </div>
            <div style={{ overflowX: 'auto' }} role="status" aria-live="polite" aria-label="방별 벽지 롤 수 합계">
              <table className={styles.summaryTable}>
                <thead>
                  <tr><th scope="col">방</th><th scope="col">시공 면적</th><th scope="col">필요 롤</th></tr>
                </thead>
                <tbody>
                  {t2Rooms.map(r => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{fmt(r.totalArea)}㎡</td>
                      <td>{r.rollsNeeded}롤</td>
                    </tr>
                  ))}
                  <tr className={styles.summaryTotal}>
                    <td>합계 (통합 구매)</td>
                    <td>{fmt(t2Total.area)}㎡</td>
                    <td>{t2Total.rolls}롤</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
              합계는 <strong style={{ color: 'var(--text)' }}>같은 벽지를 한 번에 구매(자투리 공유)</strong>하는 기준입니다 — 방별로 따로 구매하면 {t2Total.roomRollSum}롤이 필요합니다. 전체 공사 시 안전 여유로 1~2롤 추가 구매를 권장합니다.
            </p>
          </div>
        </>
      )}

      {/* ────────────── 탭 3: 비용 견적 ────────────── */}
      {tab === 'quote' && (
        <>
          <div className={styles.card}>
            <span className={styles.secLabel}>견적 기준</span>
            <p className={styles.quoteBasis}>
              {quoteSource === 'detail' ? '상세' : '간편'} 계산 결과 기준 <strong className={styles.quoteAccent}>{usedRolls}롤</strong> · 시공 면적 <strong>{fmt(usedArea)}㎡</strong> ({fmt(usedPyung, 1)}평)
            </p>

            <div className={styles.sec}>
              <span className={styles.secLabel} id="wp-price-label">벽지 1롤 가격</span>
              <div className={styles.priceTierGrid} role="group" aria-labelledby="wp-price-label">
                {PRICE_TIERS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={priceTierId === t.id}
                    className={`${styles.priceTierBtn} ${priceTierId === t.id ? styles.priceTierActive : ''}`}
                    onClick={() => selectPriceTier(t.id)}
                  >
                    {t.label}
                    <small>{(t.price / 1000).toLocaleString()}k</small>
                  </button>
                ))}
              </div>
              <div className={styles.inputRow}>
                <input
                  className={styles.smallInput}
                  aria-label="벽지 1롤 가격 (원)"
                  type="text"
                  inputMode="numeric"
                  value={fmt(pricePerRoll, 0)}
                  onChange={e => { setPricePerRollStr(parseComma(e.target.value).toString()); setPriceTierId(null) }}
                />
                <span className={styles.unit}>원/롤</span>
              </div>
            </div>

            {/* 풀·도구·사다리·인건비 — 네 칸을 2×2로 (예전엔 한 칸씩 네 줄) */}
            <div className={styles.sec}>
              <span className={styles.secLabel}>풀·도구·인건비</span>
              <div className={styles.costGrid}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="wp-paste">도배풀 (1kg)</label>
                  <div className={styles.inputRow}>
                    <input id="wp-paste" className={styles.smallInput} type="text" inputMode="numeric" value={commaDisplay(pasteUnit)} onChange={e => setPasteUnit(n(stripComma(e.target.value)))} />
                    <span className={styles.unit}>원</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="wp-tool">도구비 (셀프)</label>
                  <div className={styles.inputRow}>
                    <input id="wp-tool" className={styles.smallInput} type="text" inputMode="numeric" value={commaDisplay(toolCost)} onChange={e => setToolCost(n(stripComma(e.target.value)))} />
                    <span className={styles.unit}>원</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="wp-ladder">사다리 (선택)</label>
                  <div className={styles.inputRow}>
                    <input id="wp-ladder" className={styles.smallInput} type="text" inputMode="numeric" value={commaDisplay(ladderCost)} onChange={e => setLadderCost(n(stripComma(e.target.value)))} />
                    <span className={styles.unit}>원</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="wp-labor">전문 인건비</label>
                  <div className={styles.inputRow}>
                    <input id="wp-labor" className={styles.smallInput} type="text" inputMode="numeric" value={commaDisplay(proLaborPerRoll)} onChange={e => setProLaborPerRoll(n(stripComma(e.target.value)))} />
                    <span className={styles.unit}>원/롤</span>
                  </div>
                </div>
              </div>
              <p className={styles.secNote}>도배풀은 보통 1kg 5,000원 · 도구비는 벽지칼·롤러·솔(셀프 시 1회) · 사다리는 천장·고소 작업용(필요 없으면 0) · 인건비는 1롤당</p>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardLabel}><span>견적표</span></div>
            <div style={{ overflowX: 'auto' }}>
              <table className={styles.quoteTable}>
                <thead>
                  <tr><th scope="col">항목</th><th scope="col">단가</th><th scope="col">수량</th><th scope="col">합계</th></tr>
                </thead>
                <tbody>
                  <tr className={styles.selfRow}>
                    <td>벽지 ({wp.name})<span className={styles.qUnit}>{fmt(pricePerRoll, 0)}원/롤</span></td>
                    <td>{fmt(pricePerRoll, 0)}원/롤</td>
                    <td>{usedRolls}롤</td>
                    <td>{fmtKRW(wpTotalCost)}</td>
                  </tr>
                  <tr className={styles.selfRow}>
                    <td>도배풀<span className={styles.qUnit}>{fmt(pasteUnit, 0)}원/kg</span></td>
                    <td>{fmt(pasteUnit, 0)}원/kg</td>
                    <td>{pasteKg}kg</td>
                    <td>{fmtKRW(pasteTotalCost)}</td>
                  </tr>
                  <tr className={styles.selfRow}>
                    <td>도구비 (셀프)</td>
                    <td>—</td>
                    <td>1세트</td>
                    <td>{fmtKRW(toolCost)}</td>
                  </tr>
                  <tr className={styles.selfRow}>
                    <td>사다리</td>
                    <td>—</td>
                    <td>—</td>
                    <td>{fmtKRW(ladderCost)}</td>
                  </tr>
                  <tr className={styles.totalRowSelf}>
                    <td>셀프 시공 합계</td>
                    <td></td>
                    <td></td>
                    <td>{fmtKRW(selfTotal)}</td>
                  </tr>
                  <tr className={styles.proRow}>
                    <td>전문 시공 인건비<span className={styles.qUnit}>{fmt(proLaborPerRoll, 0)}원/롤</span></td>
                    <td>{fmt(proLaborPerRoll, 0)}원/롤</td>
                    <td>{usedRolls}롤</td>
                    <td>{fmtKRW(proLaborTotal)}</td>
                  </tr>
                  <tr className={styles.totalRowPro}>
                    <td>전문 시공 합계</td>
                    <td></td>
                    <td></td>
                    <td>{fmtKRW(proTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.compareLine} role="status" aria-live="polite">
            {floorPyung > 0 ? (
              <>
                바닥 평당 비용 — 셀프 약 <strong>{fmt(selfPerFloorPyung, 0)}원/평</strong> · 전문 약 <strong>{fmt(proPerFloorPyung, 0)}원/평</strong> (바닥 {fmt(floorPyung, 1)}평 기준)
                <br />업계 평당 시세(실크 약 5~8만원·합지 약 3~5만원, 시공비 포함)는 방이 여러 개인 아파트 전체 기준이라, 한 공간만 계산한 이 결과와 곧바로 비교하면 낮게 나옵니다.
              </>
            ) : (
              <>
                현재 견적 — 셀프 <strong>{fmtKRW(selfTotal)}</strong> · 전문 <strong>{fmtKRW(proTotal)}</strong>
                <br />업계 &apos;바닥 평당&apos; 비교는 [간편 계산] 탭(평수·가로세로)에서 제공됩니다.
              </>
            )}
          </div>
        </>
      )}

      <button type="button" className={`${styles.copyBtn} ${copied ? styles.copied : ''}`} onClick={handleCopy}>
        {copied ? '✓ 복사 완료' : '결과 텍스트 복사'}
      </button>
    </div>
  )
}
