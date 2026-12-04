'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import styles from './lighting.module.css'
import {
  parseClamp, parseField, type FieldError,
  PYUNG_LIMIT, ROOM_SIDE_M_LIMIT, CEILING_M_LIMIT, LUMEN_PER_LIGHT_LIMIT, INPUT_W_LIMIT, INPUT_LM_LIMIT, KWH_PRICE_LIMIT,
  KEPCO_RESIDENTIAL_TIER_KRW, DEFAULT_KRW_PER_KWH,
  PYUNG_TO_M2, CEILING_BASE_M, CEILING_STEP_PER_M, INTENSITY, INTENSITY_IDS, LIGHTING_TYPE, LIGHTING_TYPE_IDS,
  type IntensityId, type LightingTypeId, type BulbId,
  ceilingFactor, neededLumens, lightCountFor,
  SPACE_TYPES, spaceById, colorTempTone, LED_PRESETS, DEFAULT_LUMEN_PER_LIGHT,
  BULB_EFFICIENCY, bulbById, lumensFromWatts, equivalentRows, annualCost, DAILY_HOURS,
  INCANDESCENT_EQUIV, quickRefRows, recommendLeds, gridLayout,
  lightingShare, lightingShareInput,
} from './lightingUtils'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import { useUrlParams } from '@/components/useUrlParams'
import { commaDisplay, stripComma } from '@/lib/numInput'

/* ─────────────────────────────────────────────────────────
 * 표시 유틸
 * ───────────────────────────────────────────────────────── */
function fmt(v: number, dec = 0): string {
  return (Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec)).toLocaleString('ko-KR')
}
/** 입력 안내 — 빈 값·범위 밖을 결과 대신 보여 준다. what은 조사까지 포함('평수를') */
function fieldMsg(err: FieldError, what: string, lim: { min: number; max: number }, unit: string): string | null {
  if (err === 'empty') return `${what} 입력하세요`
  if (err === 'min') return `${fmt(lim.min, 1)}${unit} 이상으로 넣으세요`
  if (err === 'max') return `${fmt(lim.max, 1)}${unit} 이하로 넣으세요`
  return null
}

type TabId = 'calc' | 'convert' | 'guide'
const TABS: { id: TabId; label: string }[] = [
  { id: 'calc', label: '밝기 계산' },
  { id: 'convert', label: 'W ↔ 루멘 환산' },
  { id: 'guide', label: '공간별 가이드' },
]
type SizeMode = 'pyung' | 'meter'
const PYUNG_OPTIONS = [5, 7, 10, 12, 15, 18, 20, 22, 25, 28, 30, 33, 35, 40]
const HEIGHT_PILLS = [2.3, 2.4, 2.5, 2.7, 3.0]

/* ─────────────────────────────────────────────────────────
 * 메인
 * ───────────────────────────────────────────────────────── */
export default function LightingClient() {
  const [tab, setTab] = useState<TabId>('calc')
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({ calc: null, convert: null, guide: null })
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const i = TABS.findIndex(t => t.id === tab)
    const ni = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1
      : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length
    const next = TABS[ni].id
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  /* 방 크기 — 평수(정사각형 가정) 또는 가로×세로 */
  const [sizeMode, setSizeMode] = useState<SizeMode>('pyung')
  const [pyung, setPyung] = useState(15)
  const [pyungCustom, setPyungCustom] = useState<string | null>(null)
  const [widthM, setWidthM]   = useState('5.0')
  const [lengthM, setLengthM] = useState('4.0')
  const [heightStr, setHeightStr] = useState(String(CEILING_BASE_M))

  const [spaceId, setSpaceId] = useState('livingRoom')
  const [intensity, setIntensity] = useState<IntensityId>('standard')
  const [lightingType, setLightingType] = useState<LightingTypeId>('direct')

  /* 조명 1개당 루멘 — 문자열로 두고 계산 단계에서 검사(빈 값·50 lm 미만은 결과 대신 안내) */
  const [lumenPerLight, setLumenPerLight] = useState(String(DEFAULT_LUMEN_PER_LIGHT))
  const [ledPresetW, setLedPresetW] = useState<number | null>(15)

  /* 탭 2: 환산 */
  const [convertMode, setConvertMode] = useState<'w-to-lm' | 'lm-to-w'>('w-to-lm')
  const [inputWStr, setInputWStr] = useState('60')
  const [inputLmStr, setInputLmStr] = useState('800')
  const [referenceBulb, setReferenceBulb] = useState<BulbId>('incandescent')
  const [kwhPriceStr, setKwhPriceStr] = useState(String(DEFAULT_KRW_PER_KWH))   // 전기 단가 (원/kWh) — 사용자 조정 가능
  const kwhPrice = parseClamp(kwhPriceStr, KWH_PRICE_LIMIT.min, KWH_PRICE_LIMIT.max, DEFAULT_KRW_PER_KWH)

  const [copied, setCopied] = useState(false)
  /** 세부 조정 펼침 — 링크 값이 기본값과 다르면 열린 채로 */
  const [adjustOpen, setAdjustOpen] = useState(false)

  // 공유 링크(?s=livingRoom&py=15 · ?s=bedroom&w=3.2&l=4, 세부 조정 h·i·k·lm)로 열면 같은 입력으로 — 마운트 뒤 1회, 범위 안 값만
  useUrlParams((p) => {
    const i = lightingShareInput(p)
    if (!i) return
    setTab('calc')
    setSpaceId(i.spaceId)
    if (i.pyung !== null) {
      setSizeMode('pyung')
      if (PYUNG_OPTIONS.includes(i.pyung)) { setPyung(i.pyung); setPyungCustom(null) } else setPyungCustom(String(i.pyung))
    } else {
      setSizeMode('meter')
      setWidthM(String(i.widthM))
      setLengthM(String(i.lengthM))
    }
    setHeightStr(String(i.heightM))
    setIntensity(i.intensity)
    setLightingType(i.type)
    setLumenPerLight(String(i.lumenPerLight))
    setLedPresetW(LED_PRESETS.find(x => x.lm === i.lumenPerLight)?.w ?? null)
    if (i.heightM !== CEILING_BASE_M || i.intensity !== 'standard' || i.type !== 'direct' || i.lumenPerLight !== DEFAULT_LUMEN_PER_LIGHT) setAdjustOpen(true)
  })

  /* ─── 입력 검사 ─── */
  const pyungField = pyungCustom !== null ? parseField(pyungCustom, PYUNG_LIMIT.min, PYUNG_LIMIT.max) : { value: pyung, error: null as FieldError }
  const widthField = parseField(widthM, ROOM_SIDE_M_LIMIT.min, ROOM_SIDE_M_LIMIT.max)
  const lengthField = parseField(lengthM, ROOM_SIDE_M_LIMIT.min, ROOM_SIDE_M_LIMIT.max)
  const heightField = parseField(heightStr, CEILING_M_LIMIT.min, CEILING_M_LIMIT.max)
  const lumenField = parseField(lumenPerLight, LUMEN_PER_LIGHT_LIMIT.min, LUMEN_PER_LIGHT_LIMIT.max)

  const pyungMsg = fieldMsg(pyungField.error, '평수를', PYUNG_LIMIT, '평')
  const widthMsg = fieldMsg(widthField.error, '가로 길이를', ROOM_SIDE_M_LIMIT, 'm')
  const lengthMsg = fieldMsg(lengthField.error, '세로 길이를', ROOM_SIDE_M_LIMIT, 'm')
  const heightMsg = fieldMsg(heightField.error, '천장 높이를', CEILING_M_LIMIT, 'm')
  const lumenMsg = fieldMsg(lumenField.error, '조명 1개당 루멘을', LUMEN_PER_LIGHT_LIMIT, ' lm')

  /* ─── 방 크기 ─── */
  const dims = useMemo(() => {
    if (sizeMode === 'pyung') {
      if (pyungField.value === null) return null
      const m2 = pyungField.value * PYUNG_TO_M2
      const side = Math.sqrt(m2)
      return { width: side, length: side, area: m2, square: true }
    }
    if (widthField.value === null || lengthField.value === null) return null
    return { width: widthField.value, length: lengthField.value, area: widthField.value * lengthField.value, square: false }
  }, [sizeMode, pyungField.value, widthField.value, lengthField.value])
  const areaMsg = sizeMode === 'pyung' ? pyungMsg : (widthMsg ? `가로: ${widthMsg}` : lengthMsg ? `세로: ${lengthMsg}` : null)

  const space = spaceById(spaceId)

  /* ─── 핵심 계산 — 입력이 하나라도 비었거나 범위 밖이면 null(결과 대신 안내) ─── */
  const calc = useMemo(() => {
    if (!dims || heightField.value === null || lumenField.value === null) return null
    const area = dims.area
    const heightM = heightField.value
    const lpl = lumenField.value
    const cf = ceilingFactor(heightM)
    const tf = LIGHTING_TYPE[lightingType].factor
    const targetLux = space.lux * INTENSITY[intensity].factor
    const totalLumens = neededLumens(area, space.lux, heightM, lightingType, intensity)
    const lightCount = lightCountFor(totalLumens, lpl)
    const installedLumens = lightCount * lpl
    return {
      area, heightM, targetLux, ceilingFactor: cf, typeFactor: tf, totalLumens, lpl, lightCount, installedLumens,
      installedLux: installedLumens / (area * cf * tf),   // 보정을 되돌린 체감 lux
      installedLuxRaw: installedLumens / area,             // 단순 광량 (lm/㎡)
    }
  }, [dims, heightField.value, lumenField.value, space, intensity, lightingType])
  const calcMsg = areaMsg ?? heightMsg ?? lumenMsg
  const heightLabel = heightField.value !== null ? `천장 ${fmt(heightField.value, 2)}m` : '천장 —'
  const lplLabel = lumenField.value !== null ? `1개 ${fmt(lumenField.value)} lm` : '1개 — lm'

  const recommendations = useMemo(() => (calc ? recommendLeds(calc.totalLumens) : []), [calc])

  /* 결과 공유 — 지금 입력(평수 또는 가로×세로, 세부 조정)을 링크에 담는다 */
  const share = useMemo(() => {
    if (!calc || !dims) return null
    return lightingShare({
      spaceId,
      pyung: sizeMode === 'pyung' ? pyungField.value : null,
      widthM: dims.width,
      lengthM: dims.length,
      heightM: calc.heightM,
      intensity,
      type: lightingType,
      lumenPerLight: calc.lpl,
    })
  }, [calc, dims, spaceId, sizeMode, pyungField.value, intensity, lightingType])

  function selectLed(w: number) {
    const led = LED_PRESETS.find(p => p.w === w)
    if (led) { setLumenPerLight(String(led.lm)); setLedPresetW(w) }
  }

  /* ─── 탭 2 환산 ─── */
  const bulb = bulbById(referenceBulb)
  const wField = parseField(inputWStr, INPUT_W_LIMIT.min, INPUT_W_LIMIT.max)
  const lmField = parseField(inputLmStr, INPUT_LM_LIMIT.min, INPUT_LM_LIMIT.max)
  const convertMsg = convertMode === 'w-to-lm'
    ? fieldMsg(wField.error, '와트(W)를', INPUT_W_LIMIT, 'W')
    : fieldMsg(lmField.error, '루멘(lm)을', INPUT_LM_LIMIT, ' lm')
  const convert = useMemo(() => {
    const lm = convertMode === 'w-to-lm'
      ? (wField.value === null ? null : lumensFromWatts(referenceBulb, wField.value))
      : lmField.value
    if (lm === null) return null
    const rows = equivalentRows(lm)
    const wOf = (id: BulbId) => rows.find(r => r.id === id)!.w
    return { lm, rows, ledW: wOf('led'), incW: wOf('incandescent'), fluoW: wOf('fluorescent') }
  }, [convertMode, wField.value, lmField.value, referenceBulb])
  const cost = useMemo(() => (convert ? annualCost(convert.incW, convert.ledW, kwhPrice) : null), [convert, kwhPrice])

  /* 색온도 마커 위치 (2700~6500K → 0~100%) */
  const colorTempMarkerPct = (((space.kMin + space.kMax) / 2 - 2700) / (6500 - 2700)) * 100

  /* ─── 결과 복사 ─── */
  function handleCopy() {
    const lines: string[] = []
    if (tab === 'calc' && calc) {
      lines.push(
        '조명 밝기 계산 결과',
        `공간: ${space.name} ${fmt(calc.area, 1)}㎡ (${fmt(calc.area / PYUNG_TO_M2, 1)}평) · 천장 ${fmt(calc.heightM, 2)}m`,
        `가정: ${space.lux} lux × ${INTENSITY[intensity].label} ${INTENSITY[intensity].factor} × 천장 ${calc.ceilingFactor.toFixed(2)} × ${LIGHTING_TYPE[lightingType].name} ${calc.typeFactor}`,
        `필요 총 루멘: ${fmt(calc.totalLumens)} lm (조명률·보수율 미반영 약식)`,
        `조명 1개 ${fmt(calc.lpl)} lm → ${calc.lightCount}개`,
      )
    } else if (tab === 'convert' && convert) {
      lines.push(
        'W ↔ 루멘 환산',
        convertMode === 'w-to-lm'
          ? `${bulb.name} ${fmt(wField.value ?? 0, 1)}W ≈ ${fmt(convert.lm)} lm`
          : `${fmt(convert.lm)} lm ≈ LED ${fmt(convert.ledW, 1)}W · 백열전구 ${fmt(convert.incW)}W · 형광등 ${fmt(convert.fluoW, 1)}W`,
      )
    } else return
    lines.push('youtil.kr/tools/interior/lighting')
    // 비보안 컨텍스트에선 navigator.clipboard가 없다(?.), 권한 거부는 조용히 무시
    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 1500) },
      () => {},
    )
  }
  const canCopy = (tab === 'calc' && calc !== null) || (tab === 'convert' && convert !== null)

  /* 조명 배치 SVG — 글자는 SVG 밖 HTML 캡션으로(휴대폰에서 SVG 글자가 7~8px로 줄어들던 문제) */
  function renderLayout() {
    if (!calc || !dims) return null
    if (calc.lightCount > 40) {
      return <p className={styles.layoutCaption}>조명 <strong>{calc.lightCount}개</strong> — 개수가 많아 배치도는 생략합니다. 공간을 나눠 구역별로 분산 설치하세요.</p>
    }
    const VBW = 360, VBH = 220, padding = 16
    const ratio = dims.width / dims.length
    let drawW = VBW - padding * 2
    let drawH = VBH - padding * 2
    if (ratio > drawW / drawH) drawH = drawW / ratio
    else drawW = drawH * ratio
    const x0 = (VBW - drawW) / 2
    const y0 = (VBH - drawH) / 2
    const { rows, perRow } = gridLayout(calc.lightCount)
    const positions: Array<{ x: number; y: number }> = []
    perRow.forEach((n, r) => {
      for (let c = 0; c < n; c++) positions.push({ x: x0 + drawW * ((c + 1) / (n + 1)), y: y0 + drawH * ((r + 1) / (rows + 1)) })
    })
    const glowR = Math.min(drawW, drawH) * 0.18
    return (
      <figure className={styles.layoutFigure}>
        <div className={styles.layoutWrap}>
          <svg className={styles.layoutSvg} viewBox={`0 0 ${VBW} ${VBH}`} aria-hidden="true">
            <rect className={styles.svgRoom} x={x0} y={y0} width={drawW} height={drawH} />
            {positions.map((p, i) => <circle key={`g-${i}`} className={styles.svgGlow} cx={p.x} cy={p.y} r={glowR} />)}
            {positions.map((p, i) => (
              <g key={`l-${i}`}>
                <circle className={styles.svgDot} cx={p.x} cy={p.y} r={5} />
                <circle className={styles.svgRing} cx={p.x} cy={p.y} r={9} />
              </g>
            ))}
          </svg>
        </div>
        <figcaption className={styles.layoutCaption}>
          <strong>{calc.lightCount}개 · {rows}줄 배치</strong> — {dims.square
            ? `${fmt(dims.width, 1)}m × ${fmt(dims.length, 1)}m 정사각형 가정`
            : `${fmt(dims.width, 1)}m × ${fmt(dims.length, 1)}m 방`}
        </figcaption>
      </figure>
    )
  }

  return (
    <div className={styles.wrap}>

      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/interior/wallpaper', label: '도배 소요량' },
          { href: '/tools/interior/paint', label: '페인트 계산' },
          { href: '/tools/interior/room-area', label: '방 면적 계산' }
        ]}
      >
        공간별 lux와 보정 계수는 이 계산기의 가정값이고, LED 평균 효율(1W ≈ 100 lm) 기준의 참고용 결과입니다.
      </Disclaimer>

      <div className={styles.tabs} role="tablist" aria-label="계산 종류">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`lt-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="lt-panel"
            tabIndex={tab === t.id ? 0 : -1}
            ref={el => { tabRefs.current[t.id] = el }}
            className={`${styles.tabBtn} ${tab === t.id ? styles.tabActive : ''}`}
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKey}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="lt-panel" aria-labelledby={`lt-tab-${tab}`} className={styles.panel}>

      {/* ────────────── 탭 1: 밝기 계산 ────────────── */}
      {tab === 'calc' && (
        <>
          {/* 방 바닥 면적 — 아파트 평형이 아니라 조명을 달 방 하나. 입력 방식 토글은 제목 줄에(첫 화면 높이를 아낀다) */}
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <span className={styles.cardTitle} id="lt-area-title">이 방의 바닥 면적</span>
              <div className={styles.unitToggle} role="group" aria-label="면적 입력 방식">
                <button type="button" aria-pressed={sizeMode === 'pyung'} className={`${styles.unitBtn} ${sizeMode === 'pyung' ? styles.unitActive : ''}`} onClick={() => setSizeMode('pyung')}>평수</button>
                <button type="button" aria-pressed={sizeMode === 'meter'} className={`${styles.unitBtn} ${sizeMode === 'meter' ? styles.unitActive : ''}`} onClick={() => setSizeMode('meter')}>가로×세로</button>
              </div>
            </div>

            {sizeMode === 'pyung' ? (
              <>
                <label htmlFor="lt-pyung" className="srOnly">이 방의 바닥 면적 (평, 아파트 평형 아님)</label>
                <select id="lt-pyung" className={styles.pyungSelect} value={pyungCustom !== null ? 'custom' : pyung} onChange={e => {
                  if (e.target.value === 'custom') setPyungCustom(String(pyung))
                  else { setPyungCustom(null); setPyung(Number(e.target.value)) }
                }}>
                  {PYUNG_OPTIONS.map(p => <option key={p} value={p}>{p}평</option>)}
                  <option value="custom">직접 입력</option>
                </select>
                {pyungCustom !== null && (
                  <div className={styles.inlineField}>
                    <label htmlFor="lt-pyung-custom" className={styles.fieldLabel}>평수 직접 입력</label>
                    <div className={styles.inputRow}>
                      <input id="lt-pyung-custom" className={styles.smallInput} type="text" inputMode="decimal" autoComplete="off"
                        aria-invalid={pyungMsg ? true : undefined} aria-describedby="lt-area-msg"
                        value={pyungCustom} onChange={e => setPyungCustom(e.target.value)} />
                      <span className={styles.unit}>평</span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className={styles.dimRow}>
                <div className={styles.dimField}>
                  <label htmlFor="lt-width" className={styles.fieldLabel}>가로 (m)</label>
                  <input id="lt-width" className={styles.bigInput} type="text" inputMode="decimal" autoComplete="off"
                    aria-invalid={widthMsg ? true : undefined} aria-describedby="lt-area-msg"
                    value={widthM} onChange={e => setWidthM(e.target.value)} />
                </div>
                <span className={styles.dimSep} aria-hidden="true">×</span>
                <div className={styles.dimField}>
                  <label htmlFor="lt-length" className={styles.fieldLabel}>세로 (m)</label>
                  <input id="lt-length" className={styles.bigInput} type="text" inputMode="decimal" autoComplete="off"
                    aria-invalid={lengthMsg ? true : undefined} aria-describedby="lt-area-msg"
                    value={lengthM} onChange={e => setLengthM(e.target.value)} />
                </div>
              </div>
            )}
            <p id="lt-area-msg" className={`${styles.areaShow} ${areaMsg ? styles.fieldErr : ''}`}>
              {areaMsg
                ? areaMsg
                : dims && (sizeMode === 'pyung'
                  ? <>약 {fmt(dims.area, 1)}㎡ · <strong>아파트 평형 아님</strong>, 조명을 달 방 하나의 넓이</>
                  : <>약 {fmt(dims.area, 1)}㎡ (≈ {fmt(dims.area / PYUNG_TO_M2, 1)}평)</>)}
            </p>
          </div>

          {/* 공간 용도 — 한 줄 칩(휴대폰은 좌우로 넘김) */}
          <fieldset className={`${styles.card} ${styles.fieldset}`}>
            <legend className={`${styles.cardLabel} ${styles.legend}`}>
              <span>공간 용도</span>
              <span className={styles.cardLabelHint}>lux는 계산기 가정값</span>
            </legend>
            <div className="ui-chips ui-scroll">
              {SPACE_TYPES.map(s => (
                <button key={s.id} type="button" aria-pressed={spaceId === s.id} className="ui-chip" onClick={() => setSpaceId(s.id)}>
                  {s.name}
                </button>
              ))}
            </div>
            <p className={styles.spaceNote}>
              <strong>{space.name}</strong> {space.lux} lux로 계산 (범위 {space.luxMin}~{space.luxMax})
            </p>
          </fieldset>

          {/* 결과 — HERO (주 결과는 role="status" 하나) */}
          <ResultBand>
            <div className={`${styles.hero} ui-receipt`} role="status">
              <p className={styles.heroLead}>필요 조명 개수</p>
              {calc ? (
                <>
                  <p className={styles.heroNum}><RollingNumber value={String(calc.lightCount)} /><span className={styles.heroUnit}>개</span></p>
                  <p className={styles.heroSub}>총 <strong className={styles.heroSubAccent}>{fmt(calc.totalLumens)} lm</strong> 필요</p>
                  <p className={styles.heroMeta}>{space.name} {fmt(calc.area, 1)}㎡ · {lplLabel} 기준</p>
                </>
              ) : (
                <p className={styles.heroGuide}>{calcMsg ?? '값을 확인하세요'}</p>
              )}
            </div>
          </ResultBand>

          {/* 결과 공유 — 이미지·링크(공간·면적·세부 조정을 담는다) */}
          {share && <ShareResult {...share} path="/tools/interior/lighting" fileName="youtil-lighting" />}

          {/* 세부 조정 — 기본값(천장 2.4m·표준·직접·1,500 lm)으로 접어 두고 요약에 지금 값을 보인다 */}
          <details className={`${styles.card} ${styles.adjust}`} open={adjustOpen} onToggle={e => setAdjustOpen(e.currentTarget.open)}>
            <summary className={styles.adjustSummary}>
              <span className={styles.adjustTitle}>세부 조정</span>
              <span className={styles.adjustValues}>
                {heightLabel} · {INTENSITY[intensity].label} · {LIGHTING_TYPE[lightingType].label} · {lplLabel}
              </span>
            </summary>

            <div className={styles.adjustBody}>
              <div className={styles.adjustBlock}>
                <label htmlFor="lt-height" className={styles.fieldLabel}>
                  천장 높이 <span className={styles.fieldHint}>({CEILING_BASE_M}m 넘는 1m마다 +{Math.round(CEILING_STEP_PER_M * 100)}%)</span>
                </label>
                <div className={styles.inputRow}>
                  <input id="lt-height" className={styles.smallInput} type="text" inputMode="decimal" autoComplete="off"
                    aria-invalid={heightMsg ? true : undefined} aria-describedby={heightMsg ? 'lt-height-msg' : undefined}
                    value={heightStr} onChange={e => setHeightStr(e.target.value)} />
                  <span className={styles.unit}>m</span>
                </div>
                {heightMsg && <p id="lt-height-msg" className={`${styles.helper} ${styles.fieldErr}`}>{heightMsg}</p>}
                <div className={styles.pills}>
                  {HEIGHT_PILLS.map(h => (
                    <button key={h} type="button" aria-pressed={heightField.value === h} className={`${styles.pill} ${heightField.value === h ? styles.pillActive : ''}`} onClick={() => setHeightStr(String(h))}>{h}m</button>
                  ))}
                </div>
              </div>

              <fieldset className={`${styles.fieldset} ${styles.adjustBlock}`}>
                <legend className={styles.fieldLabel}>밝기 강도</legend>
                <div className={styles.optGrid}>
                  {INTENSITY_IDS.map(id => (
                    <button key={id} type="button" aria-pressed={intensity === id} className={`${styles.optBtn} ${intensity === id ? styles.optActive : ''}`} onClick={() => setIntensity(id)}>
                      {INTENSITY[id].label}<small>×{INTENSITY[id].factor} {INTENSITY[id].note}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className={`${styles.fieldset} ${styles.adjustBlock}`}>
                <legend className={styles.fieldLabel}>조명 방식</legend>
                <div className={`${styles.optGrid} ${styles.optGridStack}`}>
                  {LIGHTING_TYPE_IDS.map(id => (
                    <button key={id} type="button" aria-pressed={lightingType === id} className={`${styles.optBtn} ${lightingType === id ? styles.optActive : ''}`} onClick={() => setLightingType(id)}>
                      {LIGHTING_TYPE[id].name}<small>×{LIGHTING_TYPE[id].factor} {LIGHTING_TYPE[id].note}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className={`${styles.fieldset} ${styles.adjustBlock}`}>
                <legend className={styles.fieldLabel}>
                  조명 1개당 루멘 <span className={styles.fieldHint}>(LED 1W ≈ 100 lm 가정)</span>
                </legend>
                <div className={styles.ledGrid}>
                  {LED_PRESETS.map(p => (
                    <button key={p.w} type="button" aria-pressed={ledPresetW === p.w} className={`${styles.ledBtn} ${ledPresetW === p.w ? styles.ledActive : ''}`} onClick={() => selectLed(p.w)}>
                      <span>
                        {p.name}
                        <span className={styles.ledRoom}>{p.room}</span>
                      </span>
                      <small>{p.lm.toLocaleString('ko-KR')} lm</small>
                    </button>
                  ))}
                </div>
                <label htmlFor="lt-lpl" className={styles.fieldLabel}>또는 직접 입력</label>
                <div className={styles.inputRow}>
                  <input id="lt-lpl" className={styles.smallInput} type="text" inputMode="decimal" autoComplete="off"
                    aria-invalid={lumenMsg ? true : undefined} aria-describedby={lumenMsg ? 'lt-lpl-msg' : undefined}
                    value={lumenPerLight} onChange={e => { setLumenPerLight(e.target.value); setLedPresetW(null) }} />
                  <span className={styles.unit}>lm</span>
                </div>
                {lumenMsg && <p id="lt-lpl-msg" className={`${styles.helper} ${styles.fieldErr}`}>{lumenMsg}</p>}
              </fieldset>
            </div>
          </details>

          {calc && (
            <>
              <div className={styles.card}>
                <div className={styles.cardLabel}><span>밝기 분석</span></div>
                <table className={styles.analysisTable}>
                  <tbody>
                    <tr><td>공간 면적</td><td>{fmt(calc.area, 1)}㎡ ({fmt(calc.area / PYUNG_TO_M2, 1)}평)</td></tr>
                    <tr><td>계산 lux ({space.name} · {INTENSITY[intensity].label})</td><td>{fmt(calc.targetLux)} lux</td></tr>
                    <tr><td>천장 높이 보정 ({fmt(calc.heightM, 2)}m)</td><td>× {calc.ceilingFactor.toFixed(2)}</td></tr>
                    <tr><td>조명 방식 보정 ({LIGHTING_TYPE[lightingType].label})</td><td>× {calc.typeFactor.toFixed(1)}</td></tr>
                    <tr className={styles.totalRow}><td>필요 총 루멘</td><td>{fmt(calc.totalLumens)} lm</td></tr>
                    <tr><td>조명 1개당</td><td>{fmt(calc.lpl)} lm</td></tr>
                    <tr className={styles.totalRow}><td>필요 조명 개수</td><td>{calc.lightCount}개</td></tr>
                    <tr><td>설치 총 광량 (면적당)</td><td>{fmt(calc.installedLuxRaw)} lm/㎡</td></tr>
                    <tr>
                      <td>필요 광량 대비 설치 광량</td>
                      <td>
                        {fmt((calc.installedLumens / calc.totalLumens) * 100)}%{' '}
                        {calc.installedLux <= calc.targetLux * 1.4
                          ? <span className={`${styles.badge} ${styles.badgeOk}`}>적정</span>
                          : <span className={`${styles.badge} ${styles.badgeWarn}`}>과다</span>}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className={styles.note}>
                  ※ 조명률·보수율을 1로 둔 약식이라 결과는 &lsquo;조명 광속 합계의 최솟값&rsquo;입니다. 실제 바닥·책상 면 조도는 기구·천장 높이·벽 마감에 따라
                  이보다 낮습니다(아래 해설 &lsquo;천장 높이·벽 반사율에 따른 루멘 보정&rsquo;). 어둡게 느껴지면 한 단계 밝은 제품을 고르거나 보조 조명을 더하세요.
                </p>
              </div>

              <div className={styles.card}>
                <div className={styles.cardLabel}>
                  <span>조명 추천 조합</span>
                  <span className={styles.cardLabelHint}>필요 {fmt(calc.totalLumens)} lm의 1.5배 이내</span>
                </div>
                <div className={styles.recOptionGrid}>
                  {recommendations.map(opt => (
                    <div key={opt.title} className={styles.recOption}>
                      <div>
                        <p className={styles.recOptionTitle}>{opt.title}</p>
                        <p className={styles.recOptionDesc}>{opt.desc}</p>
                      </div>
                      <p className={styles.recOptionLm}>{fmt(opt.total)} lm</p>
                    </div>
                  ))}
                </div>
                {recommendations.some(o => o.oversized) && (
                  <p className={styles.note}>필요량이 작아 목록의 조명은 모두 넉넉합니다. 밝기 조절(디밍)이 되는 제품이나 더 작은 와트 제품도 살펴보세요.</p>
                )}
              </div>
            </>
          )}

          {/* 색온도 — K 숫자를 앞세운다(제품 이름이 가리키는 K는 회사마다 다름) */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>{space.name} 추천 색온도</span>
              <span className={styles.cardLabelHint}>계산기 추천값</span>
            </div>
            <p className={styles.kBig}>{space.kMin}~{space.kMax}K <span>{colorTempTone(space.kMin, space.kMax)}</span></p>
            <div className={styles.colorTempBar} aria-hidden="true">
              <div className={styles.colorTempMarker} style={{ left: `${colorTempMarkerPct}%` }} />
            </div>
            <div className={styles.colorTempLabels} aria-hidden="true">
              <span>2700K 노란빛</span>
              <span>6500K 푸른빛</span>
            </div>
            <p className={styles.note}>
              포장의 &lsquo;전구색·주백색·주광색&rsquo; 같은 이름이 가리키는 K 값은 회사마다 다릅니다. 이름보다 K 숫자로 고르세요.
            </p>
          </div>

          {calc && (
            <div className={styles.card}>
              <div className={styles.cardLabel}>
                <span>조명 배치 예시</span>
                <span className={styles.cardLabelHint}>균등 분산</span>
              </div>
              {renderLayout()}
            </div>
          )}
        </>
      )}

      {/* ────────────── 탭 2: W ↔ lm 환산 ────────────── */}
      {tab === 'convert' && (
        <>
          <div className={styles.card}>
            <fieldset className={styles.fieldset}>
              <legend className={styles.fieldLabel}>변환 방향</legend>
              <div className={styles.convertModeRow}>
                <button type="button" aria-pressed={convertMode === 'w-to-lm'} className={`${styles.convertModeBtn} ${convertMode === 'w-to-lm' ? styles.convertModeActive : ''}`} onClick={() => setConvertMode('w-to-lm')}>W → lm</button>
                <button type="button" aria-pressed={convertMode === 'lm-to-w'} className={`${styles.convertModeBtn} ${convertMode === 'lm-to-w' ? styles.convertModeActive : ''}`} onClick={() => setConvertMode('lm-to-w')}>lm → W</button>
              </div>
            </fieldset>

            {convertMode === 'w-to-lm' ? (
              <>
                {/* 기준 종류는 W → lm에서만 의미가 있다(lm → W는 아래 표가 종류별 W를 모두 보여 준다) */}
                <fieldset className={`${styles.fieldset} ${styles.adjustBlock}`}>
                  <legend className={styles.fieldLabel}>지금 쓰는 조명 종류</legend>
                  <div className={styles.bulbGrid}>
                    {BULB_EFFICIENCY.map(b => (
                      <button key={b.id} type="button" aria-pressed={referenceBulb === b.id} className={`${styles.bulbBtn} ${referenceBulb === b.id ? styles.bulbActive : ''}`} onClick={() => setReferenceBulb(b.id)}>
                        {b.name}
                        <small>{b.effLabel} lm/W</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className={styles.adjustBlock}>
                  <label htmlFor="lt-in-w" className={styles.fieldLabel}>와트 (W)</label>
                  <div className={styles.inputRow}>
                    <input id="lt-in-w" className={styles.bigInput} type="text" inputMode="decimal" autoComplete="off"
                      aria-invalid={convertMsg ? true : undefined} value={inputWStr} onChange={e => setInputWStr(e.target.value)} />
                    <span className={styles.unit}>W</span>
                  </div>
                </div>
              </>
            ) : (
              <div className={styles.adjustBlock}>
                <label htmlFor="lt-in-lm" className={styles.fieldLabel}>루멘 (lm) — 포장에 적힌 밝기</label>
                <div className={styles.inputRow}>
                  <input id="lt-in-lm" className={styles.bigInput} type="text" inputMode="decimal" autoComplete="off"
                    aria-invalid={convertMsg ? true : undefined} value={inputLmStr} onChange={e => setInputLmStr(e.target.value)} />
                  <span className={styles.unit}>lm</span>
                </div>
              </div>
            )}
          </div>

          <ResultBand>
            <div className={`${styles.hero} ui-receipt`} role="status">
              {!convert ? (
                <>
                  <p className={styles.heroLead}>{convertMode === 'w-to-lm' ? '같은 밝기' : '같은 밝기를 내는 LED'}</p>
                  <p className={styles.heroGuide}>{convertMsg ?? '값을 확인하세요'}</p>
                </>
              ) : convertMode === 'w-to-lm' ? (
                <>
                  <p className={styles.heroLead}>{bulb.name} {fmt(wField.value ?? 0, 1)}W의 밝기</p>
                  <p className={styles.heroNum}><RollingNumber value={fmt(convert.lm)} /><span className={styles.heroUnit}>lm</span></p>
                  <p className={styles.heroSub}>LED로는 약 <strong className={styles.heroSubAccent}>{fmt(convert.ledW, 1)}W</strong></p>
                </>
              ) : (
                <>
                  <p className={styles.heroLead}>{fmt(convert.lm)} lm을 내는 LED</p>
                  <p className={styles.heroNum}><RollingNumber value={fmt(convert.ledW, 1)} /><span className={styles.heroUnit}>W</span></p>
                  <p className={styles.heroSub}>백열전구로는 약 <strong className={styles.heroSubAccent}>{fmt(convert.incW)}W</strong></p>
                  <p className={styles.heroMeta}>형광등으로는 약 {fmt(convert.fluoW, 1)}W</p>
                </>
              )}
            </div>
          </ResultBand>

          {convert && (
            <>
              <div className={styles.card}>
                <div className={styles.cardLabel}>
                  <span>같은 밝기({fmt(convert.lm)} lm)를 내는 종류별 와트</span>
                </div>
                <div className="tableScroll">
                  <table className={styles.convertTable}>
                    <thead>
                      <tr><th scope="col">종류</th><th scope="col">효율 (lm/W)</th><th scope="col">같은 밝기 W</th><th scope="col">수명(대표값)</th></tr>
                    </thead>
                    <tbody>
                      {convert.rows.map(r => (
                        <tr key={r.id} className={r.id === 'led' || r.id === 'ledHigh' ? styles.rowLed : undefined}>
                          <td>{r.name}</td>
                          <td>{r.effLabel}</td>
                          <td>{fmt(r.w, 1)}W</td>
                          <td className={styles.cellMuted}>{r.lifespan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className={styles.note}>
                  ※ 백열전구는 미국 에너지부의 백열 등가표({INCANDESCENT_EQUIV.map(p => `${p.w}W ${p.lm.toLocaleString('ko-KR')} lm`).join(' · ')})를
                  보간했습니다(표 밖은 끝점 효율로 비례한 어림값). 나머지 종류는 계산기 평균 효율로 나눈 값이라 실제 제품과 다를 수 있으니 포장의 루멘을 확인하세요.
                </p>
              </div>

              {/* 연간 전기료 비교 — 단가·사용 시간 가정은 그대로(운영자 결정) */}
              {cost && (
                <div className={`${styles.card} ${styles.savingCard}`}>
                  <div className={styles.cardLabel}>
                    <span>연간 전기료 비교</span>
                    <span className={styles.cardLabelHint}>1일 {DAILY_HOURS}시간 사용 기준</span>
                  </div>
                  <p className={styles.savingLead}>같은 밝기를 내는 백열전구 vs LED 1년 전기료</p>
                  <div className={styles.inputRow} style={{ marginBottom: 8 }}>
                    <label htmlFor="lt-kwh" className={styles.fieldLabelInline}>전기 단가</label>
                    <input id="lt-kwh" className={styles.smallInput} type="text" inputMode="decimal" value={commaDisplay(kwhPriceStr)} onChange={e => setKwhPriceStr(stripComma(e.target.value, true))} />
                    <span className={styles.unit}>원/kWh</span>
                  </div>
                  <div className={styles.savingBars}>
                    <div className={styles.savingBar}>
                      <span className={styles.savingBarName}>백열전구</span>
                      <div className={styles.savingBarTrack}>
                        <div className={`${styles.savingBarFill} ${styles.savingBarFillInc}`} style={{ width: `${(cost.incCost / cost.max) * 100}%` }} />
                      </div>
                      <span className={styles.savingBarVal}>{fmt(cost.incCost)}원</span>
                    </div>
                    <div className={styles.savingBar}>
                      <span className={styles.savingBarName}>LED</span>
                      <div className={styles.savingBarTrack}>
                        <div className={`${styles.savingBarFill} ${styles.savingBarFillLed}`} style={{ width: `${(cost.ledCost / cost.max) * 100}%` }} />
                      </div>
                      <span className={styles.savingBarVal}>{fmt(cost.ledCost)}원</span>
                    </div>
                  </div>
                  <p className={styles.savingDelta}>
                    LED 절감액 — <strong>{fmt(cost.saving)}원/년</strong>
                    {cost.incCost > 0 && <> <span className={styles.nowrap}>(약 <strong>{fmt(cost.savingPct)}%</strong> 절감)</span></>}
                  </p>
                  <p className={styles.note}>
                    ※ 단순 참고 단가입니다. 주택용 전력량요금은 누진 구간에 따라 {KEPCO_RESIDENTIAL_TIER_KRW[0]}원·{KEPCO_RESIDENTIAL_TIER_KRW[1]}원·{KEPCO_RESIDENTIAL_TIER_KRW[2]}원/kWh로 오르며(한전 주택용 저압), 기후환경·연료비조정요금과 부가세는 별도입니다.
                  </p>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* ────────────── 탭 3: 가이드 ────────────── */}
      {tab === 'guide' && (
        <>
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>공간별 계산 기준</span>
              <span className={styles.cardLabelHint}>계산기 가정값</span>
            </div>
            <div className="tableScroll">
              <table className={styles.guideTable}>
                <thead>
                  <tr><th scope="col">공간</th><th scope="col">계산 lux (범위)</th><th scope="col">추천 색온도</th></tr>
                </thead>
                <tbody>
                  {SPACE_TYPES.map(s => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.lux} <span className={styles.cellMuted}>({s.luxMin}~{s.luxMax})</span></td>
                      <td>{s.kMin}~{s.kMax}K</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardLabel}><span>조명 종류별 활용</span></div>
            <div className={styles.lightingKindGrid}>
              <div className={styles.lightingKindCard}>
                <p className={styles.lkTitle}>메인 조명 (천장등)</p>
                <p className={styles.lkBody}><strong>공간 전체를 고르게.</strong> 면적에 맞는 큰 루멘. 천장 중앙·격자 배치. 루멘의 대부분을 맡습니다.</p>
              </div>
              <div className={styles.lightingKindCard}>
                <p className={styles.lkTitle}>보조 조명 (펜던트·다운라이트)</p>
                <p className={styles.lkBody}><strong>특정 자리를 강조.</strong> 식탁·소파·아일랜드 위. 메인과 다른 색온도를 쓸 수 있습니다.</p>
              </div>
              <div className={styles.lightingKindCard}>
                <p className={styles.lkTitle}>무드 조명 (스탠드·간접·LED 줄조명)</p>
                <p className={styles.lkBody}><strong>분위기 연출.</strong> 낮은 루멘에 낮은 K(2700~3000K)를 쓰면 따뜻한 느낌이 납니다.</p>
              </div>
            </div>
            <p className={styles.note}>
              루멘 배분 &lsquo;메인 70% · 보조 20% · 무드 10%&rsquo;는 표준 값이 아닌 어림 출발점입니다. 생활에 맞게 조정하세요.
            </p>
          </div>

          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>루멘 vs 와트 빠른 참조</span>
              <span className={styles.cardLabelHint}>같은 밝기 비교</span>
            </div>
            <div className="tableScroll">
              <table className={styles.convertTable}>
                <thead>
                  <tr><th scope="col">루멘</th><th scope="col">백열전구</th><th scope="col">할로겐</th><th scope="col">형광등</th><th scope="col">LED</th></tr>
                </thead>
                <tbody>
                  {quickRefRows().map(r => (
                    <tr key={r.lm}>
                      <td>{r.lm.toLocaleString('ko-KR')} lm</td>
                      <td>{r.inc}W</td>
                      <td>{fmt(r.halogen)}W</td>
                      <td>{fmt(r.fluo)}W</td>
                      <td className={styles.cellStrong}>{fmt(r.led, 1)}W</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={styles.note}>※ 백열전구 열은 미국 에너지부 등가표, 나머지는 계산기 평균 효율(할로겐 18 · 형광등 65 · LED 100 lm/W)로 나눈 값입니다.</p>
          </div>
        </>
      )}

      </div>

      {tab !== 'guide' && (
        <button type="button" className={`${styles.copyBtn} ${copied ? styles.copied : ''}`} onClick={handleCopy} disabled={!canCopy}>
          {copied ? '✓ 복사 완료' : '결과 텍스트 복사'}
        </button>
      )}
    </div>
  )
}
