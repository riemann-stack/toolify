'use client'

import { useEffect, useMemo, useState } from 'react'
import RollingNumber from '@/components/RollingNumber'
import s from './fov.module.css'
import {
  SENSORS, POPULAR_FOCALS, USE_CASES, LENS_CATEGORIES, getSensor, getLensCategory,
  type SensorId, type SensorMeta,
  equiv35, aov, frameSize, equivAperture, rule500, rule300, safeNum, geoCrop,
  fmt, fmtInt, fmtDistance, aovDescription,
} from './fovUtils'
import ResultBand from '@/components/ResultBand'

type Tab = 'equiv' | 'frame' | 'compare' | 'guide'

const STORAGE_KEY = 'youtil_fov_v1'

export default function FovClient() {
  const [tab, setTab] = useState<Tab>('equiv')

  /* 공통 */
  const [sensorId, setSensorId] = useState<SensorId>('ff')
  const [focalLength, setFocalLength] = useState<number>(50) // 실제 mm
  const [aperture, setAperture] = useState<number>(2.8)

  /* 시야 너비 탭 */
  const [distance, setDistance] = useState<number>(3) // m

  /* 비교 탭 */
  const [compareSensorId, setCompareSensorId] = useState<SensorId>('ff')

  /* localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j = JSON.parse(raw)
      /* ⚠️ 예전에는 타입만 봤다 — focalLength가 0이면 aov가 180°, frameSize가 Infinity가 되고
         NaN·음수도 그대로 통과했다. 범위·enum 검증 후에만 복원한다. */
      if (SENSORS.some((x) => x.id === j.sensorId)) setSensorId(j.sensorId as SensorId)
      if (SENSORS.some((x) => x.id === j.compareSensorId)) setCompareSensorId(j.compareSensorId as SensorId)
      const f = safeNum(j.focalLength, 1, 2000); if (f !== null) setFocalLength(f)
      const a = safeNum(j.aperture, 0.7, 45); if (a !== null) setAperture(a)
      const d = safeNum(j.distance, 0.1, 1000); if (d !== null) setDistance(d)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sensorId, focalLength, aperture, distance, compareSensorId }))
    } catch {}
  }, [sensorId, focalLength, aperture, distance, compareSensorId])

  /* 계산 */
  const sensor = getSensor(sensorId)
  const fl35 = useMemo(() => equiv35(focalLength, sensor), [focalLength, sensor])
  const aovH = useMemo(() => aov(sensor.width, focalLength), [sensor, focalLength])
  const aovV = useMemo(() => aov(sensor.height, focalLength), [sensor, focalLength])
  const aovD = useMemo(() => aov(sensor.diagonal, focalLength), [sensor, focalLength])
  const lensCat = useMemo(() => getLensCategory(fl35), [fl35])
  const equivAp = useMemo(() => equivAperture(aperture, sensor.cropFactor), [aperture, sensor])

  const frameW = useMemo(() => frameSize(distance, sensor.width, focalLength), [distance, sensor, focalLength])
  const frameH = useMemo(() => frameSize(distance, sensor.height, focalLength), [distance, sensor, focalLength])

  const star500 = rule500(fl35)
  const star300 = rule300(fl35)

  return (
    <div className={s.wrap}>
      {/* 탭 */}
      <div className={`${s.tabs} ${s.tabs4}`}>
        {/* 휴대폰 한 줄 4칸 — '35mm 환산·화각'은 360px 칸에 들지 않아 '환산·화각'(탭 4 안내문도 이 이름) */}
        <button type="button" aria-pressed={tab === 'equiv'} className={`${s.tab} ${tab === 'equiv' ? s.tabActive : ''}`} onClick={() => setTab('equiv')}>환산·화각</button>
        <button type="button" aria-pressed={tab === 'frame'} className={`${s.tab} ${tab === 'frame' ? s.tabActive : ''}`} onClick={() => setTab('frame')}>시야 너비</button>
        <button type="button" aria-pressed={tab === 'compare'} className={`${s.tab} ${tab === 'compare' ? s.tabActive : ''}`} onClick={() => setTab('compare')}>화각 비교</button>
        <button type="button" aria-pressed={tab === 'guide'} className={`${s.tab} ${tab === 'guide' ? s.tabActive : ''}`} onClick={() => setTab('guide')}>용도별 가이드</button>
      </div>

      {/* ───── 탭 1: 35mm 환산·화각 ───── */}
      {tab === 'equiv' && (
        <>
          {/* 센서 · 초점거리 · 조리개 — 카드 하나(구분선) */}
          <div className={s.card}>
            <span className={`${s.cardLabel} ${s.cardLabelTight}`} id="fov-sensor-label">카메라 센서</span>
            <select aria-labelledby="fov-sensor-label" value={sensorId} onChange={(e) => setSensorId(e.target.value as SensorId)} className={s.input}>
              {SENSORS.map((sm) => (
                <option key={sm.id} value={sm.id}>
                  {sm.label} (×{sm.cropFactor})
                </option>
              ))}
            </select>
            <p className={s.hint}>
              <strong>{sensor.width} × {sensor.height} mm</strong> · 대각선 {fmt(sensor.diagonal, 2)} mm · 크롭 팩터 ×{sensor.cropFactor}
              {Math.abs(geoCrop(sensor) - sensor.cropFactor) > 0.01 && (
                <> <span className={s.muted}>(제조사 표기값 — 대각선으로 계산하면 ×{fmt(geoCrop(sensor), 3)})</span></>
              )}
              <br />
              <span className={s.muted}>예: {sensor.example}</span>
            </p>

            <div className={s.sec}>
            <div className={s.sliderHead}>
              <label className={s.sliderLabel} htmlFor="fov-fl-input">실제 초점거리 <span className={s.labelSub}>(렌즈 표기)</span></label>
              <span className={s.sliderValue}>
                <FocalInput id="fov-fl-input" value={focalLength} onCommit={setFocalLength} className={s.focalInput} /> mm
              </span>
            </div>
            <input
              type="range" min={4} max={800} step={1}
              aria-label="실제 초점거리(mm)"
              value={focalLength}
              onChange={(e) => setFocalLength(Number(e.target.value))}
              className={s.slider}
            />
            <div className={s.sliderTicks}>
              <span>4</span><span>14</span><span>50</span><span>200</span><span>400</span><span>800</span>
            </div>
            {/* 10개 칩 5칸 두 줄 (예전엔 자유 배치 세 줄) */}
            <div className={`${s.quickRow} ${s.quickGrid5}`}>
              {[14, 24, 35, 50, 85, 105, 200, 300, 400, 600].map((f) => (
                <button type="button" key={f} className={s.quickChip} onClick={() => setFocalLength(f)}>{f}mm</button>
              ))}
            </div>
            </div>

            <div className={s.sec}>
            <div className={s.sliderHead}>
              <span className={s.sliderLabel}>조리개 <span className={s.labelSub}>(등가 조리개 환산용)</span></span>
              <span className={s.sliderValue}>f/{fmt(aperture, 1)}</span>
            </div>
            <input
              aria-label={`조리개 f/${fmt(aperture, 1)}`}
              type="range" min={1.0} max={22} step={0.1}
              value={aperture}
              onChange={(e) => setAperture(Number(e.target.value))}
              className={s.slider}
            />
            <div className={s.sliderTicks}>
              <span>f/1</span><span>f/2.8</span><span>f/5.6</span><span>f/11</span><span>f/22</span>
            </div>
            </div>
          </div>


          {/* 결과 — 35mm 환산 */}
          <ResultBand>
            <div className={`${s.heroCard} ui-receipt`} role="status">
              <div>
                <p className={s.heroLabel}>35mm 환산 초점거리</p>
                <p className={s.heroValue}>
                  <span className={s.heroNum}><RollingNumber value={fmt(fl35, 0)} /></span> mm 환산
                </p>
                <p className={s.heroSub}>
                  실제 <strong>{focalLength}mm</strong> × 크롭 ×{sensor.cropFactor} = <strong>{fmt(fl35, 1)} mm</strong> (풀프레임 환산)
                </p>
              </div>
              <div className={s.heroRight}>
                <p className={s.heroEvDesc}>
                  <strong>{lensCat.name}</strong>
                  <br />
                  <span className={s.muted}>{lensCat.use}</span>
                </p>
              </div>
            </div>
          </ResultBand>

          {/* 어안 경고 — 결과 아래(입력과 결과 사이에 두면 광각에서 결과가 약 100px 내려간다) */}
          {fl35 < 24 && (
            <p className={s.warnHint}>
              <strong>어안(fisheye) 렌즈에는 이 화각이 맞지 않습니다.</strong> 여기 쓰는 공식은 직선사영(rectilinear) 전용이라,
              같은 초점거리라도 어안은 훨씬 넓습니다 — 15mm 어안은 실제 180°인데 이 공식은 약 110°를 냅니다.
              어안은 초점거리가 아니라 <strong>사영 방식</strong>으로 구분되므로 렌즈 사양의 화각 표기를 그대로 쓰세요.
            </p>
          )}

          {/* 화각 결과 */}
          <div className={s.card}>
            <span className={s.cardLabel}>화각 (Angle of View)</span>
            <div className={s.aovGrid}>
              <div className={s.aovCell}>
                <p className={s.aovLabel}>수평 (Horizontal)</p>
                <p className={s.aovValue}>{fmt(aovH, 1)}°</p>
              </div>
              <div className={s.aovCell}>
                <p className={s.aovLabel}>수직 (Vertical)</p>
                <p className={s.aovValue}>{fmt(aovV, 1)}°</p>
              </div>
              <div className={s.aovCell}>
                <p className={s.aovLabel}>대각 (Diagonal)</p>
                <p className={s.aovValue}>{fmt(aovD, 1)}°</p>
              </div>
            </div>
            <p className={s.hint}>
              {aovDescription(aovD)} · 공식: AOV = 2 × atan(센서변 / 2f)
            </p>

            {/* AOV SVG 시각화 */}
            <div className={s.aovSvgWrap}>
              <AovDiagram aovDegrees={aovH} color="var(--accent)" />
            </div>
          </div>

          {/* 등가 조리개 + 별 룰 */}
          <div className={s.card}>
            <span className={s.cardLabel}>추가 환산</span>
            <div className={s.tableSimple}>
              <div className={s.row}>
                <span className={s.rowKey}>등가 조리개 (심도 환산)</span>
                <span className={s.rowVal}>f/{fmt(equivAp, 1)}</span>
              </div>
              <div className={s.row}>
                <span className={s.rowKey}>별 사진 500룰 — 최대 셔터</span>
                <span className={s.rowVal}>{fmt(star500, 1)} 초</span>
              </div>
              <div className={s.row}>
                <span className={s.rowKey}>보수적 300룰</span>
                <span className={s.rowVal}>{fmt(star300, 1)} 초</span>
              </div>
              <div className={s.row}>
                <span className={s.rowKey}>안전 셔터 룰 (1/35mm환산)</span>
                <span className={s.rowVal}>1/{fmtInt(fl35)} 초</span>
              </div>
            </div>
            <p className={s.hint}>
              <strong>등가 조리개</strong> — 지금 설정(f/{fmt(aperture, 1)})으로 찍은 사진의 <strong>배경 흐림 정도</strong>가
              풀프레임 f/{fmt(equivAp, 1)}로 찍은 것과 비슷하다는 뜻입니다(같은 환산 화각·같은 거리·같은 출력 크기 기준).
            </p>
            {/* 풀프레임(×1.0)은 등가 조리개가 그대로라 '0.0 stop 어두워짐' 같은 무의미한 경고가 떴다 */}
            {sensor.cropFactor !== 1 && (
              <p className={s.warnHint}>
                <strong>카메라를 f/{fmt(equivAp, 1)}로 바꾸라는 뜻이 아닙니다.</strong> 노출은 센서 크기와 무관하므로
                그렇게 조이면 {fmt(2 * Math.log2(sensor.cropFactor), 1)} stop 어두워지기만 합니다.
                밝기까지 같게 맞추려면 ISO도 크롭²배(×{fmt(sensor.cropFactor * sensor.cropFactor, 1)}) 해야 합니다.
              </p>
            )}
          </div>
        </>
      )}

      {/* ───── 탭 2: 시야 너비 ───── */}
      {tab === 'frame' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>카메라 + 렌즈 + 거리</span>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="fov-f1">센서</label>
              <select id="fov-f1" value={sensorId} onChange={(e) => setSensorId(e.target.value as SensorId)} className={s.input}>
                {SENSORS.map((sm) => (
                  <option key={sm.id} value={sm.id}>{sm.label} (×{sm.cropFactor})</option>
                ))}
              </select>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="fov-mm-mm-mm-mm">실제 초점거리 {fmt(focalLength, 0)}mm · 35mm 환산 {fmt(fl35, 0)}mm</label>
              <input id="fov-mm-mm-mm-mm" type="range" min={4} max={800} step={1}
                value={focalLength}
                onChange={(e) => setFocalLength(Number(e.target.value))}
                className={s.slider} />
              {/* 직접 입력 + 칩 8개 — 5칸 두 줄 */}
              <div className={`${s.quickRow} ${s.quickGrid5}`}>
                <FocalInput value={focalLength} onCommit={setFocalLength} className={`${s.focalInput} ${s.focalInCell}`} ariaLabel="실제 초점거리 직접 입력(mm)" />
                {[14, 24, 35, 50, 85, 105, 200, 400].map((f) => (
                  <button type="button" key={f} className={s.quickChip} onClick={() => setFocalLength(f)}>{f}mm</button>
                ))}
              </div>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="fov-distance">피사체 거리 — {fmtDistance(distance)}</label>
              <input id="fov-distance" type="range" min={0.1} max={100} step={0.1}
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
                className={s.slider} />
              <div className={`${s.quickRow} ${s.quickGrid4}`}>
                {[0.5, 1, 2, 3, 5, 10, 20, 50].map((d) => (
                  <button type="button" key={d} className={s.quickChip} onClick={() => setDistance(d)}>{d < 1 ? `${d * 100}cm` : `${d}m`}</button>
                ))}
              </div>
            </div>
            {/* 근사의 한계(매크로·최단 촬영거리)는 계산기 바로 아래 '계산 전제와 한계'에 같은 내용이 있다 */}
            <p className={s.hint}>
              ⓘ <strong>무한원 초점의 직선사영 근사</strong>{' '}— 가까울수록 실제보다 넓게 나옵니다(아래 &lsquo;계산 전제와 한계&rsquo;).
            </p>
          </div>

          {/* 결과 — 시야 너비/높이 */}
          <ResultBand>
            <div className={`${s.heroCard} ui-receipt`} role="status">
              <div>
                <p className={s.heroLabel}>{fmtDistance(distance)} 거리에서 프레임 크기</p>
                <p className={s.heroValue}>
                  <span className={s.heroNum}><RollingNumber value={fmt(frameW, 2)} /></span> × <span className={s.heroNum}><RollingNumber value={fmt(frameH, 2)} /></span> m
                </p>
                <p className={s.heroSub}>
                  가로 {fmtDistance(frameW)} · 세로 {fmtDistance(frameH)}
                  {' · '}대각 {fmtDistance(Math.sqrt(frameW * frameW + frameH * frameH))}
                </p>
              </div>
              <div className={s.heroRight}>
                <p className={s.heroEvDesc}>
                  공식: 너비 = 거리 × 센서변 / 초점거리
                </p>
              </div>
            </div>
          </ResultBand>

          {/* 거리별 비교 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>같은 렌즈로 거리별 시야 너비</span>
            <div className={s.tableScroll}><table className={s.dataTable}>
              <thead>
                <tr>
                  <th scope="col">거리</th>
                  <th scope="col">가로</th>
                  <th scope="col">세로</th>
                  <th scope="col">비고</th>
                </tr>
              </thead>
              <tbody>
                {[0.5, 1, 2, 3, 5, 10, 20, 50, 100].map((d) => {
                  const w = frameSize(d, sensor.width, focalLength)
                  const h = frameSize(d, sensor.height, focalLength)
                  return (
                    <tr key={d} className={Math.abs(d - distance) < 0.01 ? s.rowHighlight : ''}>
                      <td className={s.mono}>{d < 1 ? `${d * 100}cm` : `${d}m`}</td>
                      <td className={s.mono}>{fmtDistance(w)}</td>
                      <td className={s.mono}>{fmtDistance(h)}</td>
                      <td className={s.muted}>
                        {d < 1 && '클로즈업·매크로'}
                        {d >= 1 && d < 3 && '인물·제품'}
                        {d >= 3 && d < 10 && '환경 인물·실내'}
                        {d >= 10 && d < 30 && '풍경·이벤트'}
                        {d >= 30 && '원거리·스포츠'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
            <p className={s.hint}>
              시야 너비는 <strong>거리에 비례</strong>합니다. 거리 2배 → 시야 너비 2배.
            </p>
          </div>
        </>
      )}

      {/* ───── 탭 3: 화각 비교 ───── */}
      {tab === 'compare' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel} id="fov-compare-label">비교 기준 센서</span>
            <select aria-labelledby="fov-compare-label" value={compareSensorId} onChange={(e) => setCompareSensorId(e.target.value as SensorId)} className={s.input}>
              {SENSORS.map((sm) => (
                <option key={sm.id} value={sm.id}>{sm.label} (×{sm.cropFactor})</option>
              ))}
            </select>
            <p className={s.hint}>
              ⓘ 35mm 환산 초점거리 8개를 모두 표시합니다. 선택한 센서의 실제 초점거리와 화각도 함께 보여요.
              <br />크롭 팩터는 <strong>대각 화각</strong>만 맞춥니다 — 가로세로비가 다르면(풀프레임 3:2 ↔ M4/3 4:3)
              같은 환산 초점거리라도 수평 화각은 달라집니다.
            </p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>35mm 환산별 화각 비교 (수평)</span>
            <div className={s.compareSvgWrap}>
              <CompareDiagram sensor={getSensor(compareSensorId)} />
            </div>
            <div className={s.tableScroll}><table className={`${s.dataTable} ${s.tableNowrap}`}>
              <thead>
                <tr>
                  <th scope="col">35mm 환산</th>
                  <th scope="col">{getSensor(compareSensorId).label.split(' ')[0]} 실제</th>
                  <th scope="col">수평 화각</th>
                  <th scope="col">대각 화각</th>
                  <th scope="col">분류</th>
                </tr>
              </thead>
              <tbody>
                {POPULAR_FOCALS.map((p) => {
                  const sensor = getSensor(compareSensorId)
                  const actualFL = p.fl / sensor.cropFactor
                  /* ⚠️ 예전에는 항상 aov(36, p.fl) — 즉 풀프레임 폭으로 계산해, 어떤 센서를 골라도
                     같은 수평 화각을 보여 줬다. 크롭 팩터는 **대각** 화각만 맞추고 가로세로비가
                     다르면 수평 화각은 달라진다(M4/3 25mm = 38.2°, 풀프레임 50mm = 39.6°). */
                  const aovHorz = aov(sensor.width, actualFL)
                  const aovDiag = aov(sensor.diagonal, actualFL)
                  const cat = getLensCategory(p.fl)
                  return (
                    <tr key={p.fl}>
                      <td className={s.mono} style={{ color: p.color }}>{p.label}</td>
                      <td className={s.mono}>{fmt(actualFL, 1)} mm</td>
                      <td className={s.mono}>{fmt(aovHorz, 1)}°</td>
                      <td className={s.mono}>{fmt(aovDiag, 1)}°</td>
                      <td>{cat.name}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </div>

          {/* 렌즈 카테고리 가이드 */}
          <div className={s.card}>
            <span className={s.cardLabel}>35mm 환산 렌즈 카테고리</span>
            <div className={s.lensCatList}>
              {LENS_CATEGORIES.map((cat, i) => (
                <div key={i} className={s.lensCatCard}>
                  <p className={s.lensCatName}><strong>{cat.name}</strong> · {cat.range[0]}–{cat.range[1] === 1200 ? '∞' : cat.range[1]}mm</p>
                  <p className={s.lensCatUse}>{cat.use}</p>
                  <p className={s.lensCatExamples}>예: {cat.examples}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ───── 탭 4: 용도별 가이드 ───── */}
      {tab === 'guide' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>10 용도별 추천 — 35mm 환산</span>
            <div className={s.useCaseGrid}>
              {USE_CASES.map((u) => (
                <button type="button" key={u.id} className={s.useCaseCard} onClick={() => {
                  /* 첫 추천 환산값을 현재 센서의 실제 mm로 환산 적용 */
                  const sensorObj = getSensor(sensorId)
                  setFocalLength(Math.round((u.primary / sensorObj.cropFactor) * 10) / 10)
                  setTab('equiv')
                }}>
                  <div className={s.useHead}>
                    <div>
                      <p className={s.useName}>{u.name}</p>
                      <p className={s.usePrimary}>주력 {u.primary}mm 환산</p>
                    </div>
                  </div>
                  <div className={s.useChips}>
                    {u.recommended.map((f) => (
                      <span key={f} className={s.useChip}>{f}mm</span>
                    ))}
                  </div>
                  <p className={s.useTip}>{u.tip}</p>
                </button>
              ))}
            </div>
            <p className={s.hint}>
              카드 클릭 시 35mm 환산 추천값을 현재 센서(<strong>{sensor.label}</strong>)의 <strong>실제 mm</strong>로 환산해 환산·화각 탭에 적용됩니다.
            </p>
          </div>

          {/* 환산 빠른 참고 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>35mm 환산 ↔ 실제 mm 변환표</span>
            <div className={s.tableScroll}><table className={s.dataTable}>
              <thead>
                <tr>
                  <th scope="col">35mm 환산</th>
                  {SENSORS.slice(0, 5).map((sm) => (
                    <th scope="col" key={sm.id}>{sm.label.split(' ')[0]} (×{sm.cropFactor})</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[14, 24, 35, 50, 85, 135, 200, 400].map((fl35) => (
                  <tr key={fl35}>
                    <td className={s.mono}>{fl35} mm</td>
                    {SENSORS.slice(0, 5).map((sm) => (
                      <td key={sm.id} className={s.mono}>{fmt(fl35 / sm.cropFactor, 1)} mm</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table></div>
            <p className={s.hint}>
              ⓘ 표의 의미 — &quot;APS-C(×1.5)에서 35mm 환산 50mm 화각을 얻으려면 실제 33.3mm 렌즈가 필요&quot;.
            </p>
          </div>
        </>
      )}
    </div>
  )
}

/* ─── SVG 화각 도식 (단일 렌즈) ─── */
function AovDiagram({ aovDegrees, color }: { aovDegrees: number; color: string }) {
  const W = 360, H = 180
  const cx = W / 2, cy = H - 18
  const R = 150
  const aovRad = aovDegrees * Math.PI / 180
  const halfA = aovRad / 2
  const x1 = cx - R * Math.sin(halfA)
  const y1 = cy - R * Math.cos(halfA)
  const x2 = cx + R * Math.sin(halfA)
  const y2 = cy - R * Math.cos(halfA)
  const largeArc = aovDegrees > 180 ? 1 : 0
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 420, display: 'block', margin: '0 auto' }}>
      {/* 배경 호 (180°) */}
      <path
        d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
        stroke="var(--bg3)" strokeWidth={1.5} fill="none"
      />
      {/* 화각 영역 */}
      <path
        d={`M ${cx} ${cy} L ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} Z`}
        fill={color} fillOpacity={0.20} stroke={color} strokeWidth={1.5}
      />
      {/* 카메라 점 */}
      <circle cx={cx} cy={cy} r={4} fill={color} />
      {/* 각도 텍스트 */}
      <text x={cx} y={cy - R - 4} textAnchor="middle" fill={color} fontSize={14} fontWeight={700}>
        {aovDegrees.toFixed(1)}°
      </text>
    </svg>
  )
}

/* ─── SVG 비교 도식 (여러 초점거리 겹침) ─── */
function CompareDiagram({ sensor }: { sensor: SensorMeta }) {
  const W = 480, H = 240
  const cx = W / 2, cy = H - 24
  const R = 200
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 540, display: 'block', margin: '0 auto' }}>
      {/* 배경 호 */}
      <path
        d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
        stroke="var(--bg3)" strokeWidth={1.5} fill="none"
      />
      {POPULAR_FOCALS.map((p) => {
        /* 선택한 센서의 실제 초점거리·센서 폭으로 수평 화각 — 아래 표와 같은 값.
           ⚠️ 예전에는 항상 aov(36, p.fl)(풀프레임 폭)이라 M4/3을 골라도 도식은 40°, 표는 38.2°였다. */
        const aovDeg = aov(sensor.width, p.fl / sensor.cropFactor)
        const aovRad = aovDeg * Math.PI / 180
        const halfA = aovRad / 2
        // 화각이 클수록 호가 길어 보이도록 안에서 바깥으로 단계 적용
        const idxR = R - (POPULAR_FOCALS.indexOf(p) * 6)
        const x1 = cx - idxR * Math.sin(halfA)
        const y1 = cy - idxR * Math.cos(halfA)
        const x2 = cx + idxR * Math.sin(halfA)
        const y2 = cy - idxR * Math.cos(halfA)
        return (
          <g key={p.fl}>
            <path
              d={`M ${cx} ${cy} L ${x1} ${y1} A ${idxR} ${idxR} 0 0 1 ${x2} ${y2} Z`}
              fill={p.color} fillOpacity={0.10} stroke={p.color} strokeWidth={1.2}
            />
            <text
              x={x2 + 4} y={y2 + 4}
              fill={p.color} fontSize={11} fontWeight={700}
            >
              {p.label} ({aovDeg.toFixed(0)}°)
            </text>
          </g>
        )
      })}
      {/* 카메라 점 */}
      <circle cx={cx} cy={cy} r={5} fill="var(--text)" />
      <text x={cx} y={cy + 18} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        카메라 (센서 폭 {sensor.width}mm)
      </text>
    </svg>
  )
}

const FOCAL_MIN = 4
const FOCAL_MAX = 800

/** 초점거리 직접 입력 — 4–800mm 슬라이더는 모바일에서 1mm 단위로 멈추기 어렵다(23·56mm 등).
    문자열로 두고 범위 안 값은 즉시, 밖이면 blur/Enter에서 4~800으로 맞춘다. */
function FocalInput({ id, value, onCommit, className, ariaLabel }: {
  id?: string
  value: number
  onCommit: (v: number) => void
  className?: string
  ariaLabel?: string
}) {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)
  /* 슬라이더·칩·저장값 복원으로 값이 바뀌면 표시를 맞춘다(렌더 중 동기화 패턴) */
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
      aria-label={ariaLabel}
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
