/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useState } from 'react'
import RollingNumber from '@/components/RollingNumber'
import s from './exposure.module.css'
import {
  APERTURES, SHUTTERS, ISOS, ND_FILTERS, CROPS, SCENES, VIDEO_FPS,
  type CropFactor,
  calcEV, generateEquivalents, dofRating, blurRating, noiseRating,
  rule500, calcNDStackedShutter, fmtShutter, fmt, fmtStop, getCrop,
  nearestApertureIdx, nearestShutterIdx, nearestIsoIdx, idxByValue, fmtStops, handheldCheck,
} from './exposureUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

type AxisId = 'aperture' | 'shutter' | 'iso'

type Tab = 'expo' | 'nd' | 'scene' | 'tradeoff'

const STORAGE_KEY = 'youtil_exposure_v2'  // v2: 1/3 stop ISO·셔터로 인덱스 체계 변경

export default function ExposureClient() {
  const [tab, setTab] = useState<Tab>('expo')

  /* 3축 슬라이더 인덱스 (기본 f/4 · 1/250 · ISO 200) */
  const [aptIdx, setAptIdx] = useState<number>(() => nearestApertureIdx(4))
  const [shIdx, setShIdx] = useState<number>(() => nearestShutterIdx(1 / 250))
  const [isoIdx, setIsoIdx] = useState<number>(() => nearestIsoIdx(200))

  /* 독립 잠금 — 각 축 토글 (최대 2개) */
  const [aptLocked, setAptLocked] = useState(false)
  const [shLocked,  setShLocked]  = useState(false)
  const [isoLocked, setIsoLocked] = useState(false)
  const lockCount = (aptLocked ? 1 : 0) + (shLocked ? 1 : 0) + (isoLocked ? 1 : 0)

  /* ND 필터 */
  const [ndId, setNdId] = useState<string>('nd8')
  const [ndStack, setNdStack] = useState<string>('none') // 추가 적층
  /* 추가 적층 접는 칸 — 저장된 적층이 있으면 펼친다 */
  const [stackOpen, setStackOpen] = useState(false)

  /* 가이드 */
  const [crop, setCrop] = useState<CropFactor>('ff')
  const [focalLength, setFocalLength] = useState<number>(20)

  /* localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j = JSON.parse(raw)
      /* ⚠️ 예전에는 `typeof === 'number'`만 보고 인덱스를 그대로 넣었다.
         저장값이 오염되거나(배열 밖·소수·NaN) 배열 길이가 바뀌면
         APERTURES[idx]가 undefined가 되고 바로 아래 apt.label에서 TypeError로 페이지가 죽는다.
         그래서 (1) 인덱스가 아니라 **값**으로 저장하고 (2) 복원 시 배열에서 되찾는다.
         값이 없거나 배열에 없는 값이면 기본값을 유지한다. */
      const a = idxByValue(APERTURES, j.aperture)
      const sh2 = idxByValue(SHUTTERS, j.shutter)
      const i2 = idxByValue(ISOS, j.iso)
      if (a !== null) setAptIdx(a)
      if (sh2 !== null) setShIdx(sh2)
      if (i2 !== null) setIsoIdx(i2)
      if (typeof j.aptLocked === 'boolean') setAptLocked(j.aptLocked)
      if (typeof j.shLocked === 'boolean') setShLocked(j.shLocked)
      if (typeof j.isoLocked === 'boolean') setIsoLocked(j.isoLocked)
      if (CROPS.some((c) => c.id === j.crop)) setCrop(j.crop as CropFactor)
      if (ND_FILTERS.some((f) => f.id === j.ndId)) setNdId(j.ndId)
      if (j.ndStack === 'none' || ND_FILTERS.some((f) => f.id === j.ndStack)) setNdStack(j.ndStack)
      if (ND_FILTERS.some((f) => f.id === j.ndStack)) setStackOpen(true)
      if (typeof j.focalLength === 'number' && Number.isFinite(j.focalLength) &&
          j.focalLength >= 8 && j.focalLength <= 400) setFocalLength(j.focalLength)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        aperture: APERTURES[aptIdx]?.value,
        shutter: SHUTTERS[shIdx]?.value,
        iso: ISOS[isoIdx]?.value,
        aptLocked, shLocked, isoLocked,
        crop, ndId, ndStack, focalLength,
      }))
    } catch {}
  }, [aptIdx, shIdx, isoIdx, aptLocked, shLocked, isoLocked, crop, ndId, ndStack, focalLength])

  /* 현재 값 — 인덱스가 어떤 경로로든 범위를 벗어나도 렌더가 죽지 않게 최종 방어 */
  const apt = APERTURES[aptIdx] ?? APERTURES[nearestApertureIdx(4)]
  const sh = SHUTTERS[shIdx] ?? SHUTTERS[nearestShutterIdx(1 / 250)]
  const iso = ISOS[isoIdx] ?? ISOS[nearestIsoIdx(200)]
  const ev = calcEV(apt.value, sh.value, iso.value)

  /* 베이스라인 (초기 셋팅 f/4·1/250·ISO 200) 대비 stop 변화 */
  const baselineEV = calcEV(4, 1 / 250, 200)
  const stopFromBaseline = ev - baselineEV

  /* 등가 노출 5종 */
  const equivalents = useMemo(
    () => generateEquivalents(aptIdx, shIdx, isoIdx, { aperture: aptLocked, shutter: shLocked, iso: isoLocked }),
    [aptIdx, shIdx, isoIdx, aptLocked, shLocked, isoLocked]
  )
  /* 안전 셔터 — 셔터 값만 보던 판정을 초점거리·크롭과 연결 */
  const handheld = useMemo(
    () => handheldCheck(sh.value, focalLength, getCrop(crop).factor),
    [sh.value, focalLength, crop]
  )

  /**
   * 슬라이더 변경:
   * - 자신이 잠겨있으면 무시
   * - 다른 두 축 중 정확히 1개가 잠겨있으면 → 나머지 1개로 보정 (등가 노출 유지)
   * - 그 외 (0개 또는 2개 잠금) → 그대로 EV 변화
   *
   * stop diff 부호:
   *  - aperture 인덱스 +1 = 1/3 stop 어두워짐
   *  - shutter  인덱스 +1 = 1 stop 어두워짐 (빠른 셔터)
   *  - iso      인덱스 +1 = 1 stop 밝아짐
   */
  /* 세 축 모두 1/3 stop 단계 → 보정은 동일 인덱스 양만큼 정확히 상쇄 (반올림·배수 불필요).
     ⚠️ 예전에는 보정 축이 끝(예: 셔터 30s)에 닿아도 원래 축은 요청만큼 움직여 EV가 조용히 바뀌었다 —
        화면은 '같은 EV가 유지됩니다'라고 안내하는 채로. 이제 보정할 수 있는 만큼만 움직이고 안내를 띄운다. */
  const [compLimit, setCompLimit] = useState<string | null>(null)

  /** 보정 축을 sign×d만큼 옮길 때 실제로 옮길 수 있는 d(부호 포함). */
  const reachable = (d: number, sign: 1 | -1, idx: number, len: number) =>
    sign * (clampIdx(idx + sign * d, len) - idx)

  const onApertureChange = (newIdx: number) => {
    if (aptLocked || newIdx === aptIdx) return
    let d = newIdx - aptIdx  // +d = 어두워짐
    let limit: string | null = null
    if (shLocked && !isoLocked) {
      const r = reachable(d, 1, isoIdx, ISOS.length)                // 어두워지면 ISO ↑
      if (r !== d) limit = 'ISO'
      d = r
      setIsoIdx(isoIdx + d)
    } else if (isoLocked && !shLocked) {
      const r = reachable(d, -1, shIdx, SHUTTERS.length)            // 어두워지면 셔터 느리게(↓)
      if (r !== d) limit = '셔터'
      d = r
      setShIdx(shIdx - d)
    }
    setCompLimit(limit)
    setAptIdx(aptIdx + d)
  }

  const onShutterChange = (newIdx: number) => {
    if (shLocked || newIdx === shIdx) return
    let d = newIdx - shIdx  // 인덱스 ↑ = 빠름 = 어두워짐
    let limit: string | null = null
    if (aptLocked && !isoLocked) {
      const r = reachable(d, 1, isoIdx, ISOS.length)                // 어두워지면 ISO ↑
      if (r !== d) limit = 'ISO'
      d = r
      setIsoIdx(isoIdx + d)
    } else if (isoLocked && !aptLocked) {
      const r = reachable(d, -1, aptIdx, APERTURES.length)          // 어두워지면 조리개 열기(↓)
      if (r !== d) limit = '조리개'
      d = r
      setAptIdx(aptIdx - d)
    }
    setCompLimit(limit)
    setShIdx(shIdx + d)
  }

  const onIsoChange = (newIdx: number) => {
    if (isoLocked || newIdx === isoIdx) return
    let d = newIdx - isoIdx  // 인덱스 ↑ = ISO ↑ = 밝아짐
    let limit: string | null = null
    if (aptLocked && !shLocked) {
      const r = reachable(d, 1, shIdx, SHUTTERS.length)             // 밝아지면 셔터 빠르게(↑)
      if (r !== d) limit = '셔터'
      d = r
      setShIdx(shIdx + d)
    } else if (shLocked && !aptLocked) {
      const r = reachable(d, 1, aptIdx, APERTURES.length)           // 밝아지면 조리개 닫기(↑)
      if (r !== d) limit = '조리개'
      d = r
      setAptIdx(aptIdx + d)
    }
    setCompLimit(limit)
    setIsoIdx(isoIdx + d)
  }

  /** 잠금 토글 — 이미 잠겨있으면 해제, 아니면 잠금. 단 잠금 갯수 ≥ 2일 때 새로 잠그는 건 거부. */
  const toggleLock = (axis: AxisId) => {
    setCompLimit(null)
    const isLocked =
      axis === 'aperture' ? aptLocked :
      axis === 'shutter'  ? shLocked :
      isoLocked
    if (!isLocked && lockCount >= 2) return
    if (axis === 'aperture') setAptLocked(!aptLocked)
    else if (axis === 'shutter') setShLocked(!shLocked)
    else setIsoLocked(!isoLocked)
  }

  const dof = dofRating(apt.value)
  const blur = blurRating(sh.value)
  const noise = noiseRating(iso.value)

  /* 시각 미리보기 파라미터 (근사 시뮬레이션) */
  const previewBrightness = Math.max(0.3, Math.min(2.2, Math.pow(2, -stopFromBaseline * 0.7)))
  const bokehBlur = Math.max(0, Math.min(22, Math.round(20 / apt.value)))     // 조리개 넓을수록(작은 f) 배경 흐림 ↑
  const motionBlur =
    sh.value >= 1 / 2   ? 16 :
    sh.value >= 1 / 15  ? 9  :
    sh.value >= 1 / 60  ? 4  :
    sh.value >= 1 / 250 ? 1.5 : 0                                              // 셔터 느릴수록 모션 블러 ↑
  const grainOpacity = ((noise.level - 1) / 4) * 0.55                          // ISO 높을수록 노이즈 ↑

  /* ND 필터 계산 */
  const nd = ND_FILTERS.find((f) => f.id === ndId) ?? ND_FILTERS[2]
  const ndStackFilter = ndStack === 'none' ? null : (ND_FILTERS.find((f) => f.id === ndStack) ?? null)
  const totalNDStops = nd.stops + (ndStackFilter ? ndStackFilter.stops : 0)
  const ndShutter = calcNDStackedShutter(sh.value, totalNDStops)

  /* 별 사진 500 룰 */
  const star500 = rule500(focalLength, crop)

  /* 씬 적용 */
  /* 상황 프리셋은 세 축을 모두 지정하므로 잠금과 공존할 수 없다.
     예전에는 잠금을 무시하고 값만 덮어써서 자물쇠가 켜진 채 값이 바뀌었다. */
  const applyScene = (scene: typeof SCENES[number]) => {
    setAptIdx(nearestApertureIdx(scene.aperture))
    setShIdx(nearestShutterIdx(scene.shutter))
    setIsoIdx(nearestIsoIdx(scene.iso))
    setAptLocked(false); setShLocked(false); setIsoLocked(false)
    setCompLimit(null)
  }

  return (
    <div className={s.wrap}>
      {/* 탭 */}
      <div className={`${s.tabs} ${s.tabs4}`}>
        <button type="button" aria-pressed={tab === 'expo'} className={`${s.tab} ${tab === 'expo' ? s.tabActive : ''}`} onClick={() => setTab('expo')}>노출 환산</button>
        <button type="button" aria-pressed={tab === 'nd'} className={`${s.tab} ${tab === 'nd' ? s.tabActive : ''}`} onClick={() => setTab('nd')}>ND 필터</button>
        <button type="button" aria-pressed={tab === 'scene'} className={`${s.tab} ${tab === 'scene' ? s.tabActive : ''}`} onClick={() => setTab('scene')}>상황 가이드</button>
        <button type="button" aria-pressed={tab === 'tradeoff'} className={`${s.tab} ${tab === 'tradeoff' ? s.tabActive : ''}`} onClick={() => setTab('tradeoff')}>트레이드오프</button>
      </div>

      {/* ───── 탭 1: 노출 환산 ───── */}
      {tab === 'expo' && (
        <>
          {/* 슬라이더 3축 — 먼저 자유롭게 움직여 보기 */}
          {/* 슬라이더 3축 + 축 잠금 — 카드 하나(구분선). 슬라이더마다 이름표가 있어 카드 이름표는 뺐다 */}
          <div className={s.card}>
            {/* 조리개 */}
            <div className={s.sliderBlock}>
              <div className={s.sliderHead}>
                <span className={s.sliderLabel}>조리개 (Aperture)</span>
                <span className={`${s.sliderValue} ${aptLocked ? s.locked : ''}`}>
                  {apt.label}{aptLocked && ' (고정)'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={APERTURES.length - 1}
                step={1}
                value={aptIdx}
                aria-label={`조리개 ${apt.label}`}
                onChange={(e) => onApertureChange(Number(e.target.value))}
                disabled={aptLocked}
                className={s.slider}
              />
              <div className={s.sliderTicks}>
                {APERTURES.filter((a) => a.isFull).map((a) => (
                  <span key={a.label}>{a.label.replace('f/', '')}</span>
                ))}
              </div>
            </div>

            {/* 셔터 */}
            <div className={s.sliderBlock}>
              <div className={s.sliderHead}>
                <span className={s.sliderLabel}>셔터스피드 (Shutter)</span>
                <span className={`${s.sliderValue} ${shLocked ? s.locked : ''}`}>
                  {sh.label}{shLocked && ' (고정)'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={SHUTTERS.length - 1}
                step={1}
                value={shIdx}
                aria-label={`셔터스피드 ${sh.label}`}
                onChange={(e) => onShutterChange(Number(e.target.value))}
                disabled={shLocked}
                className={s.slider}
              />
              <div className={s.sliderTicks}>
                <span>30s</span>
                <span>1s</span>
                <span>1/30</span>
                <span>1/500</span>
                <span>1/8000</span>
              </div>
            </div>

            {/* ISO */}
            <div className={s.sliderBlock}>
              <div className={s.sliderHead}>
                <span className={s.sliderLabel}>ISO 감도</span>
                <span className={`${s.sliderValue} ${isoLocked ? s.locked : ''}`}>
                  {iso.label}{isoLocked && ' (고정)'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={ISOS.length - 1}
                step={1}
                value={isoIdx}
                aria-label={iso.label}
                onChange={(e) => onIsoChange(Number(e.target.value))}
                disabled={isoLocked}
                className={s.slider}
              />
              <div className={s.sliderTicks}>
                <span>50</span>
                <span>200</span>
                <span>1600</span>
                <span>12800</span>
                <span>51200</span>
              </div>
            </div>

          {/* 잠금 토글 (옵션) — 각 축 독립, 최대 2개 */}
          <div className={s.sec}>
            <span className={s.cardLabel}>
              축 잠금 (옵션)
              <span className={s.lockCounter}>{lockCount}/2</span>
            </span>
            <div className={s.lockRow}>
              {([
                { id: 'aperture' as const, short: '조리개', locked: aptLocked },
                { id: 'shutter'  as const, short: '셔터',   locked: shLocked },
                { id: 'iso'      as const, short: 'ISO',    locked: isoLocked },
              ]).map((ax) => {
                const disabled = !ax.locked && lockCount >= 2
                return (
                  <button type="button"
                    key={ax.id}
                    className={`${s.lockBtn} ${ax.locked ? s.lockBtnActive : ''}`}
                    onClick={() => toggleLock(ax.id)}
                    disabled={disabled}
                    aria-pressed={ax.locked}
                  >
                    <span className={s.lockText}>{ax.short}</span>
                  </button>
                )
              })}
            </div>
            <p className={s.lockHint}>
              {lockCount === 0 && (
                <><strong>자유 모드</strong> — 각 슬라이더가 EV를 그대로 바꿉니다. 한 축을 잠그면 다른 축이 자동 보정되어 같은 노출을 유지합니다.</>
              )}
              {lockCount === 1 && (
                <><strong>등가 노출 모드</strong> — 잠긴 축은 고정. 나머지 두 축 중 하나를 움직이면 다른 하나가 자동 보정되어 같은 EV가 유지됩니다.</>
              )}
              {lockCount === 1 && compLimit && (
                <span role="status" className={s.warnHint} style={{ display: 'block', marginTop: 6 }}>
                  보정할 {compLimit} 값이 범위 끝에 닿아 더 움직일 수 없습니다 — 같은 EV를 지키려고 여기서 멈췄습니다.
                  더 바꾸려면 잠금을 풀거나 다른 축을 잠가 보세요.
                </span>
              )}
              {lockCount === 2 && (
                <><strong>1축 자유 모드</strong> — 두 축이 고정됐으므로 남은 한 축을 움직이면 EV가 바뀝니다(노출이 달라짐).</>
              )}
            </p>
          </div>
          </div>

          {/* EV 결과 */}
          <ResultBand>
            <div className={`${s.heroCard} ui-receipt`} role="status">
              <div>
                <p className={s.heroLabel}>현재 EV (ISO 100 기준 환산)</p>
                <p className={s.heroValue}>
                  EV <span className={s.heroNum}><RollingNumber value={fmt(ev, 1)} /></span>
                </p>
                <p className={s.heroSub}>
                  {Math.abs(stopFromBaseline) < 0.05 ? (
                    <>기본값(f/4 · 1/250 · ISO 200)과 <strong>동일한 밝기</strong></>
                  ) : (
                    <>
                      기본값(f/4 · 1/250 · ISO 200) 대비{' '}
                      <strong className={stopFromBaseline > 0 ? s.dark : s.bright}>{fmtStop(-stopFromBaseline)}</strong>
                      {stopFromBaseline > 0 ? ' 더 어두움' : ' 더 밝음'}
                    </>
                  )}
                </p>
              </div>
              <div className={s.heroRight}>
                <p className={s.heroEvDesc}>{describeEV(ev)}</p>
              </div>
            </div>
          </ResultBand>

          {/* 노출 시각 미리보기 */}
          <div className={s.card}>
            <span className={s.cardLabel}>노출 미리보기 (시뮬레이션)</span>
            <div className={s.previewBox}>
              <div className={s.previewScene} style={{ filter: `brightness(${previewBrightness.toFixed(2)})` }}>
                <div className={s.previewBg} style={{ filter: `blur(${bokehBlur}px)` }}>
                  <span className={s.previewLight} style={{ left: '18%', top: '32%', background: '#fde68a' }} />
                  <span className={s.previewLight} style={{ left: '64%', top: '24%', background: '#fca5a5' }} />
                  <span className={s.previewLight} style={{ left: '80%', top: '60%', background: '#93c5fd' }} />
                  <span className={s.previewLight} style={{ left: '38%', top: '66%', background: '#86efac' }} />
                </div>
              </div>
              <div className={s.previewGrain} style={{ opacity: grainOpacity.toFixed(2) }} />
            </div>
            <div className={s.previewLegend}>
              <span>밝기 <b>{stopFromBaseline <= -0.1 ? '밝음' : stopFromBaseline >= 0.1 ? '어두움' : '적정'}</b></span>
              <span>심도 <b>{dof.label}</b></span>
              <span>흔들림 <b>{blur.label}</b></span>
              <span>노이즈 <b>{noise.label}</b></span>
            </div>
            <p className={s.lockHint}>※ 입력값 기반 근사 시뮬레이션 — 밝기·배경 흐림(심도)·움직임 블러·노이즈를 시각화. 실제 촬영 결과와 다를 수 있습니다.</p>
          </div>

          {/* 등가 노출 5종 */}
          <div className={s.card}>
            <span className={s.cardLabel}>등가 노출 5종 (같은 밝기 다른 효과)</span>
            {lockCount > 0 && (
              <p className={s.lockHint} style={{ marginTop: 0 }}>
                잠긴 축({[aptLocked && '조리개', shLocked && '셔터', isoLocked && 'ISO'].filter(Boolean).join('·')})을
                그대로 두는 조합만 보여 줍니다.
              </p>
            )}
            {equivalents.length === 0 && (
              <p className={s.warnHint} role="status">
                두 축을 잠그면 남은 한 축만으로는 같은 EV를 만들 수 없어 등가 조합이 존재하지 않습니다.
                잠금을 하나 풀어 보세요.
              </p>
            )}
            <div className={s.equivList}>
              {equivalents.map((eq, i) => (
                <button type="button"
                  key={i}
                  className={s.equivItem}
                  onClick={() => { setAptIdx(eq.apertureIdx); setShIdx(eq.shutterIdx); setIsoIdx(eq.isoIdx); setCompLimit(null) }}
                >
                  <span className={s.equivAxis}>
                    <span className={s.equivVal}>{eq.apertureLabel}</span>
                  </span>
                  <span className={s.equivAxis}>
                    <span className={s.equivVal}>{eq.shutterLabel}</span>
                  </span>
                  <span className={s.equivAxis}>
                    <span className={s.equivVal}>{eq.isoLabel}</span>
                  </span>
                  <span className={s.equivApply}>적용 →</span>
                </button>
              ))}
            </div>
            <p className={s.lockHint}>
              같은 EV이지만 효과가 다릅니다. 조리개 ↓ = 보케 ↑ / 셔터 ↑ = 동작 정지 / ISO ↑ = 노이즈
            </p>
          </div>
        </>
      )}

      {/* ───── 탭 2: ND 필터 ───── */}
      {tab === 'nd' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>현재 노출</span>
            <div className={s.currentRow}>
              <span><strong>{apt.label}</strong></span>
              <span>·</span>
              <span><strong>{sh.label}</strong></span>
              <span>·</span>
              <span><strong>{iso.label}</strong></span>
              <span className={s.evBadge}>EV {fmt(ev, 1)}</span>
            </div>
            <p className={s.lockHint}>
              노출 환산 탭에서 설정한 값을 사용합니다. ND 적용 시 셔터스피드만 변경됩니다.
            </p>

          {/* 현재 노출과 한 카드(구분선). 휴대폰도 4칸 두 줄 */}
          <div className={s.sec}>
            <span className={s.cardLabel}>ND 필터 선택</span>
            <div className={s.ndGrid}>
              {ND_FILTERS.map((f) => (
                <button type="button"
                  key={f.id}
                  aria-pressed={ndId === f.id}
                  className={`${s.ndBtn} ${ndId === f.id ? s.ndBtnActive : ''}`}
                  onClick={() => setNdId(f.id)}
                >
                  <span className={s.ndLabel}>{f.label}</span>
                  <span className={s.ndStops}>{f.stopsLabel} stop</span>
                </button>
              ))}
            </div>
            <p className={s.ndUse}>{nd.use}</p>
          </div>
          </div>

          {/* 추가 적층 — 접는 칸(요약에 지금 적층). 저장된 적층이 있으면 펼친 채 */}
          <details className={`ui-opts ${s.opts}`} open={stackOpen} onToggle={(e) => setStackOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">추가 적층 (옵션)</span>
              <span className="ui-optsV">
                {ndStackFilter ? <>지금 <b>+{ndStackFilter.label}</b> (+{ndStackFilter.stopsLabel} stop)</> : '필터 두 장 겹쳐 끼우기 — 없음'}
              </span>
              <span className="ui-optsBtn">{stackOpen ? '접기' : '펼치기'}<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
            <div className={`${s.ndGrid} ${s.stackGrid}`}>
              <button type="button" aria-pressed={ndStack === 'none'} className={`${s.ndBtn} ${ndStack === 'none' ? s.ndBtnActive : ''}`} onClick={() => setNdStack('none')}>
                <span className={s.ndLabel}>없음</span>
                <span className={s.ndStops}>0 stop</span>
              </button>
              {ND_FILTERS.map((f) => (
                <button type="button"
                  key={`stack-${f.id}`}
                  aria-pressed={ndStack === f.id}
                  className={`${s.ndBtn} ${ndStack === f.id ? s.ndBtnActive : ''}`}
                  onClick={() => setNdStack(f.id)}
                >
                  <span className={s.ndLabel}>+{f.label}</span>
                  <span className={s.ndStops}>+{f.stopsLabel} stop</span>
                </button>
              ))}
            </div>
            <p className={s.lockHint}>두 ND 필터를 같이 끼우면 차단량이 곱해져 stop이 합산됩니다 (ND8 3 + ND64 6 = 9 stop).</p>
            </div>
          </details>

          <ResultBand>
            <div className={`${s.heroCard} ui-receipt`} role="status">
              <div>
                <p className={s.heroLabel}>ND 적용 셔터스피드</p>
                <p className={s.heroValue}>
                  <span className={s.heroNum}><RollingNumber value={fmtShutter(ndShutter)} wrap /></span>
                </p>
                <p className={s.heroSub}>
                  원본 <strong>{sh.label}</strong> → ND <strong>{fmtStops(totalNDStops)} stop</strong> 추가 → {fmtShutter(ndShutter)}
                </p>
              </div>
              <div className={s.heroRight}>
                <p className={s.heroEvDesc}>{describeShutter(ndShutter)}</p>
              </div>
            </div>
          </ResultBand>

          {/* ND 사용 시나리오 */}
          <div className={s.card}>
            <span className={s.cardLabel}>장노출 시나리오 — ND별 권장</span>
            <div className={s.tableScroll}><table className={`${s.dataTable} ${s.numCols}`}>
              <thead>
                <tr>
                  <th scope="col">효과</th>
                  <th scope="col">권장 셔터</th>
                  <th scope="col">권장 ND (대낮 기준)</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>물 흐름 살짝 흐림</td><td>1/15 ~ 1/4 초</td><td>ND4 ~ ND8</td></tr>
                <tr><td>폭포 실크 효과</td><td>1/2 ~ 2 초</td><td>ND16 ~ ND32</td></tr>
                <tr><td>파도 안개·구름 흐름</td><td>5 ~ 15 초</td><td>ND64(6) ~ ND400(약 8⅔)</td></tr>
                <tr><td>장노출 — 군중 사라짐</td><td>30초 ~ 2 분</td><td>ND400 ~ ND1000</td></tr>
                <tr><td>일주·구름 streak</td><td>2 ~ 5 분</td><td>ND1000 + ND8 적층</td></tr>
              </tbody>
            </table></div>
          </div>
        </>
      )}

      {/* ───── 탭 3: 상황 가이드 ───── */}
      {tab === 'scene' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>Sunny 16 — 8 상황별 권장 설정</span>
            <div className={s.sceneGrid}>
              {SCENES.map((sc) => (
                <button type="button" key={sc.id} className={s.sceneCard} onClick={() => { applyScene(sc); setTab('expo') }}>
                  <div className={s.sceneHead}>
                    <div>
                      <p className={s.sceneLabel}>{sc.label}</p>
                      <p className={s.sceneDesc}>{sc.desc}</p>
                    </div>
                    {sc.needTripod && <span className={s.tripodBadge}>삼각대</span>}
                  </div>
                  <div className={s.sceneSpec}>
                    <span>f/{sc.aperture}</span>
                    <span>·</span>
                    <span>{fmtShutter(sc.shutter)}</span>
                    <span>·</span>
                    <span>ISO {sc.iso}</span>
                    <span className={s.sceneEv}>EV {fmt(calcEV(sc.aperture, sc.shutter, sc.iso), 1)}</span>
                  </div>
                  <p className={s.sceneTip}>{sc.tip}</p>
                </button>
              ))}
            </div>
            <p className={s.lockHint}>카드를 클릭하면 노출 환산 탭에 자동 적용됩니다.</p>
          </div>

          {/* 별 사진 500 룰 */}
          <div className={s.card}>
            <span className={s.cardLabel}>별 사진 500 룰 (점광원 한계 셔터)</span>
            <div className={s.starInputs}>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="exposure-mm">초점거리 (mm)</label>
                <FocalInput id="exposure-mm" value={focalLength} onCommit={setFocalLength} className={s.input} />
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="exposure-f2">센서 크기</label>
                <select id="exposure-f2" value={crop} onChange={(e) => setCrop(e.target.value as CropFactor)} className={s.input}>
                  {CROPS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label} (×{c.factor})</option>
                  ))}
                </select>
              </div>
            </div>
            <div className={s.starResult}>
              <p className={s.starResultLabel}>500 룰 추정 — 점광원 유지 한계</p>
              <p className={s.starResultValue}>
                <span className={s.heroNum}>{star500.toFixed(1)}</span> 초
              </p>
              <p className={s.heroSub}>
                500 ÷ ({focalLength}mm × {getCrop(crop).factor}) = {star500.toFixed(2)} 초 ·
                보수적인 <strong>300 룰</strong>로는 {(star500 * 0.6).toFixed(2)} 초.
                이 시간을 넘으면 별이 점이 아니라 짧은 선으로 늘어납니다.
              </p>
              <p className={s.lockHint}>
                500 룰은 필름 시대 착란원 기준이라 최근 고화소 센서에서는 <strong>대체로 길게 나옵니다</strong>{' '}—
                구현사인 PhotoPills도 &ldquo;노출 시간을 너무 크게 준다&rdquo;고 밝힙니다. 확대해서 별이 늘어나 보이면 300 룰(300÷환산 초점거리)이나 NPF 룰을 쓰세요.
                {crop === 'inch1' && (
                  <><br />이 계열 간이 룰은 <strong>풀프레임·APS-C·M4/3 기준</strong>으로 만들어졌습니다. 1형(1인치) 이하 소형 센서에는 적용 근거가 없습니다.</>
                )}
              </p>
            </div>
          </div>

          {/* 영상 셔터 룰 */}
          <div className={s.card}>
            <span className={s.cardLabel}>영상 180° 셔터 룰 (자연스러운 모션 블러)</span>
            <div className={s.tableScroll}><table className={s.dataTable}>
              <thead>
                <tr>
                  <th scope="col">프레임레이트</th>
                  <th scope="col">권장 셔터</th>
                  <th scope="col">설명</th>
                </tr>
              </thead>
              <tbody>
                {VIDEO_FPS.map((v) => (
                  <tr key={v.fps}>
                    <td className={s.nowrap}><strong>{v.label}</strong></td>
                    <td className={`${s.mono} ${s.nowrap}`}>{v.shutterLabel}</td>
                    <td>fps × 2 = 셔터 분모 (180° = 1/(2×fps))</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <p className={s.lockHint}>
              셔터를 더 빠르게 하면 동작이 끊어보이고, 더 느리게 하면 흐름이 과해집니다. 자연스러운 영상은 180° 룰이 표준.
            </p>
          </div>
        </>
      )}

      {/* ───── 탭 4: 트레이드오프 ───── */}
      {tab === 'tradeoff' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>현재 설정의 효과</span>
            <div className={s.currentRow}>
              <span><strong>{apt.label}</strong></span>
              <span>·</span>
              <span><strong>{sh.label}</strong></span>
              <span>·</span>
              <span><strong>{iso.label}</strong></span>
              <span className={s.evBadge}>EV {fmt(ev, 1)}</span>
            </div>
          </div>

          {/* 심도 (조리개) */}
          <div className={s.tradeCard}>
            <div className={s.tradeHead}>
              <div>
                <p className={s.tradeAxis}>조리개 → 심도 (Depth of Field)</p>
                <p className={s.tradeLabel}>{dof.label}</p>
              </div>
            </div>
            <RatingBar level={dof.level} max={5} color="var(--cat-edu)" />
            <p className={s.tradeDesc}>{dof.desc}</p>
            <p className={s.tradeNote}>
              현재 {apt.label} → 5 단계 중 <strong>{dof.level}단계</strong>.
              심도는 조리개·초점거리·피사체 거리에 의해 결정됩니다.
            </p>
          </div>

          {/* 흔들림 (셔터) */}
          <div className={s.tradeCard}>
            <div className={s.tradeHead}>
              <div>
                <p className={s.tradeAxis}>셔터 → 흔들림 위험 (Motion Blur)</p>
                <p className={s.tradeLabel}>{blur.label}{blur.tripod && ' · 삼각대 권장'}</p>
              </div>
            </div>
            <RatingBar level={blur.level} max={5} color="var(--cat-cooking)" />
            <p className={s.muted} style={{ fontSize: 13, marginTop: -4 }}>막대가 길수록 흔들림 위험이 큽니다.</p>
            <p className={s.tradeDesc}>{blur.desc}</p>
            <div className={s.handheldBox} role="status">
              <p className={s.tradeNote} style={{ margin: 0 }}>
                안전 셔터 룰 <strong>1 / (초점거리 × 크롭 팩터)</strong> 기준 —
                {' '}{focalLength}mm × {getCrop(crop).factor} = 환산 <strong>{handheld.equivalentFocal.toFixed(0)}mm</strong>,
                {' '}필요 셔터 <strong>{fmtShutter(handheld.requiredShutter)}</strong> 이상
              </p>
              <p className={`${s.tradeNote} ${handheld.verdict === '부족' ? s.warnHint : ''}`} style={{ marginTop: 8 }}>
                현재 <strong>{sh.label}</strong> → {
                  handheld.verdict === '부족'
                    ? <>기준보다 <strong>{Math.abs(handheld.marginStops).toFixed(1)} stop 느림</strong> — 손떨림 위험</>
                    : handheld.verdict === '여유'
                      ? <>기준보다 <strong>{handheld.marginStops.toFixed(1)} stop 빠름</strong> — 여유 있음</>
                      : <>기준에 <strong>거의 맞음</strong></>
                }
                <br />
                <span className={s.muted}>
                  손떨림 보정(IBIS)이 있으면 그만큼 느린 셔터도 가능합니다. 이 룰은 표준이 아니라 필름 시대 경험칙입니다.
                </span>
              </p>
            </div>
            <div className={s.starInputs} style={{ marginTop: 10 }}>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="exposure-mm-2">초점거리 (mm)</label>
                <FocalInput id="exposure-mm-2" value={focalLength} onCommit={setFocalLength} className={s.input} />
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="exposure-crop-2">센서 크기</label>
                <select id="exposure-crop-2" value={crop} onChange={(e) => setCrop(e.target.value as CropFactor)} className={s.input}>
                  {CROPS.map((c) => <option key={c.id} value={c.id}>{c.label} (×{c.factor})</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* 노이즈 (ISO) */}
          <div className={s.tradeCard}>
            <div className={s.tradeHead}>
              <div>
                <p className={s.tradeAxis}>ISO → 노이즈 (Noise / Grain)</p>
                <p className={s.tradeLabel}>{noise.label}</p>
              </div>
            </div>
            <RatingBar level={noise.level} max={5} color="var(--cat-date)" />
            <p className={s.tradeDesc}>{noise.desc}</p>
            <p className={s.tradeNote}>
              최신 풀프레임 카메라(2020~)는 ISO 6400~12800까지 실용 가능.
              크롭/스마트폰은 ISO 1600 이상 노이즈 큼. 노이즈 제거 소프트웨어(Topaz, DxO)로 보정 가능.
            </p>
          </div>

          {/* 종합 트레이드오프 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>노출 3축 효과 요약</span>
            <div className={s.tableScroll}><table className={s.dataTable}>
              <thead>
                <tr>
                  <th scope="col">축</th>
                  <th scope="col">더 밝게</th>
                  <th scope="col">더 어둡게</th>
                  <th scope="col">부작용</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>조리개</strong></td>
                  <td>f 수 ↓ — f/1.4 (열림)</td>
                  <td>f 수 ↑ — f/22 (닫힘)</td>
                  <td>열기 → 심도 ↓ · 닫기 → 회절 흐림</td>
                </tr>
                <tr>
                  <td><strong>셔터</strong></td>
                  <td>시간 ↑ — 30s (느림)</td>
                  <td>시간 ↓ — 1/8000 (빠름)</td>
                  <td>느림 → 흔들림 · 빠름 → 광량 부족</td>
                </tr>
                <tr>
                  <td><strong>ISO</strong></td>
                  <td>감도 ↑ — ISO 51200</td>
                  <td>감도 ↓ — ISO 50</td>
                  <td>높음 → 노이즈 · 낮음 → 광량 부족</td>
                </tr>
              </tbody>
            </table></div>
          </div>
        </>
      )}
    </div>
  )
}

/* ─── 도우미 ─── */

function clampIdx(v: number, len: number): number {
  return Math.max(0, Math.min(len - 1, v))
}

const FOCAL_MIN = 8
const FOCAL_MAX = 400

/** 초점거리 입력 — 문자열로 두고 범위 안일 때만 즉시 반영, 벗어나면 blur/Enter에서 8~400으로 맞춘다.
    ⚠️ 예전에는 키 입력마다 8~400으로 클램프해서 '35'를 치면 '3'이 곧바로 8이 되어 85mm가 됐다. */
function FocalInput({ id, value, onCommit, className }: {
  id: string
  value: number
  onCommit: (v: number) => void
  className?: string
}) {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)
  /* 다른 입력칸·저장값 복원으로 값이 바뀌면 표시 문자열을 맞춘다(렌더 중 동기화 패턴) */
  if (shown !== value) {
    setShown(value)
    if (parseFloat(text) !== value) setText(String(value))
  }
  const commit = () => {
    const v = parseFloat(text)
    if (!Number.isFinite(v)) { setText(String(value)); return }
    const c = Math.max(FOCAL_MIN, Math.min(FOCAL_MAX, v))
    setText(String(c))
    if (c !== value) onCommit(c)
  }
  return (
    <input id={id}
      type="text" inputMode="decimal"
      value={text}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.]/g, '')
        setText(raw)
        const v = parseFloat(raw)
        if (Number.isFinite(v) && v >= FOCAL_MIN && v <= FOCAL_MAX) onCommit(v)
      }}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') commit() }}
      className={className}
    />
  )
}

/* ANSI PH2.7 계열 EV100 사다리. 경계를 0.5 낮게 둔 이유:
   Sunny 16 룰은 셔터 = 1/ISO이므로 ISO 100에서 1/100이 되고, 그때 f/16의 EV는 14.64로
   공칭값 15보다 0.36 낮다. 경계를 정수에 두면 자기 프리셋이 한 칸 아래로 설명된다. */
function describeEV(ev: number): string {
  if (ev >= 15.5) return '극도 밝음 — 눈·모래·물 반사'
  if (ev >= 14.5) return '맑은 한낮 — 그림자 뚜렷 (Sunny 16)'
  if (ev >= 13.5) return '엷은 구름 낀 해 — 그림자 부드러움'
  if (ev >= 12.5) return '흐림 — 그림자 거의 없음'
  if (ev >= 11.5) return '짙게 흐림 · 맑은 날 그늘'
  if (ev >= 9.5)  return '일몰 무렵 — 해 지기 직전·직후'
  if (ev >= 6.5)  return '실내 밝은 곳 — 창가·LED 조명'
  if (ev >= 3.5)  return '실내 어둑함 — 백열등·무대 조명'
  if (ev >= -0.5) return '야경·실내 어두움 — 삼각대 권장'
  return '극저광 — 달빛·별 (장노출 필수)'
}

function describeShutter(sec: number): string {
  if (sec >= 60) return '극장노출 — 일주·구름 streak (삼각대 + 케이블 릴리즈 필수)'
  if (sec >= 5)  return '장노출 — 안개 같은 파도·구름 (삼각대 필수)'
  if (sec >= 1)  return '중장노출 — 폭포 실크 효과'
  if (sec >= 1/15) return '느린 셔터 — 흐름 살짝 보임'
  return '일반 셔터 — 정지 사진'
}

/* 등급 막대 */
function RatingBar({ level, max, color }: { level: number; max: number; color: string }) {
  return (
    <div style={{ display: 'flex', gap: 4, marginTop: 8, marginBottom: 8 }}>
      {Array.from({ length: max }).map((_, i) => {
        const filled = i < level
        return (
          <div
            key={i}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 4,
              background: filled ? color : 'var(--bg3)',
              opacity: filled ? 1 : 0.4,
            }}
          />
        )
      })}
    </div>
  )
}
