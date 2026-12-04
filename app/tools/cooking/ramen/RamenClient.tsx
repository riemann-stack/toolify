'use client'

import Link from 'next/link'
import { useState, useMemo, useRef, useEffect, type KeyboardEvent } from 'react'
import styles from './ramen.module.css'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import {
  RAMEN_TYPES,
  BROTH_STRENGTH,
  NOODLE_TEXTURE,
  TOPPINGS,
  DEFAULT_TEXTURE_ID,
  WHO_DAILY_SODIUM,
  KR_DAILY_VALUE,
  MEAL_KCAL,
  calcRamen,
  buildTimeline,
  formatTime,
  ramenShare,
  ramenShareInput,
  type RamenType,
} from './ramenUtils'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import { useUrlParams } from '@/components/useUrlParams'

type TabId = 'main' | 'topping' | 'preset' | 'nutrition'

const TABS: { id: TabId; label: string }[] = [
  { id: 'main',      label: '물양 계산' },
  { id: 'topping',   label: '토핑·시간' },
  { id: 'preset',    label: '라면 목록' },
  { id: 'nutrition', label: '영양 정보' },
]

const QUICK_RAMEN_IDS = ['shin', 'jin', 'ansung', 'neoguri', 'jjapaghetti', 'buldak', 'bibim']
const COUNTS = [1, 2, 3, 4, 5]

/** 라면 목록 탭의 묶음 — 이름은 조리 방식으로(이모지 없이) */
const PRESET_GROUPS: { title: string; match: (r: RamenType) => boolean }[] = [
  { title: '매운 국물',          match: r => r.type === 'broth' && (r.category.includes('매운') || r.category.includes('해물')) },
  { title: '구수한 국물',        match: r => r.type === 'broth' && !(r.category.includes('매운') || r.category.includes('해물')) },
  { title: '짜장 (물 따라내기)', match: r => r.type === 'jjajang' },
  { title: '볶음 (물 따라내기)', match: r => r.type === 'stir' },
  { title: '비빔 (찬물 헹굼)',   match: r => r.type === 'cold' },
  { title: '컵라면',             match: r => r.type === 'cup' },
]

/** 토핑 추천 조합 — 열량·나트륨은 토핑 표(TOPPINGS)에서 더한다 */
const COMBOS: { ids: string[]; note: string }[] = [
  { ids: ['egg', 'green-onion'],     note: '가장 손쉬운 기본 조합' },
  { ids: ['rice-cake', 'dumpling'],  note: '떡만두라면 — 든든하게' },
  { ids: ['beansprouts', 'kimchi'],  note: '시원하고 얼큰한 국물' },
  { ids: ['cheese', 'spam'],         note: '부대찌개 스타일 — 나트륨이 크게 늘어요' },
  { ids: ['tofu', 'beansprouts'],    note: '열량이 적은 조합' },
]

const ml = (v: number) => `${v.toLocaleString('ko-KR')}ml`
const signedMl = (v: number) => (v > 0 ? `+${v}ml` : v < 0 ? `−${Math.abs(v)}ml` : '0ml')
const signedSec = (v: number) => (v === 0 ? '봉지 표기 시간' : `봉지보다 ${formatTime(Math.abs(v))} ${v > 0 ? '길게' : '짧게'}`)
const shortName = (r: RamenType) => r.short ?? r.name

export default function RamenClient() {
  const [tab, setTab] = useState<TabId>('main')

  // 입력 상태
  const [ramenId, setRamenId] = useState('shin')
  const [count, setCount] = useState(1)
  const [brothId, setBrothId] = useState('normal')
  const [textureId, setTextureId] = useState(DEFAULT_TEXTURE_ID)
  const [toppings, setToppings] = useState<string[]>([])
  /** 세부 조정 펼침 — 링크 값이 기본값과 다르면 열린 채로 */
  const [optsOpen, setOptsOpen] = useState(false)

  // 공유 링크(?r=shin&n=2&b=mild&t=firm&p=egg)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만(ramenShareInput)
  useUrlParams((p) => {
    const i = ramenShareInput(p)
    if (!i) return
    setRamenId(i.ramenId)
    setCount(i.count)
    setBrothId(i.brothId)
    setTextureId(i.textureId)
    setToppings(i.toppings)
    if (i.brothId !== 'normal' || i.textureId !== DEFAULT_TEXTURE_ID || i.toppings.length > 0) setOptsOpen(true)
  })

  const result = useMemo(() => calcRamen({
    ramenId, count, brothStrengthId: brothId, textureId, toppings,
  }), [ramenId, count, brothId, textureId, toppings])
  const timeline = useMemo(() => (result ? buildTimeline(result) : []), [result])
  const share = useMemo(() => ramenShare({ ramenId, count, brothId, textureId, toppings }), [ramenId, count, brothId, textureId, toppings])

  const ramen = RAMEN_TYPES.find(r => r.id === ramenId)
  // 빠른 선택 칩 — 목록 탭에서 고른 다른 라면은 맨 앞에 붙여 선택이 보이게
  const chipRamens = useMemo(() => {
    const quick = QUICK_RAMEN_IDS.map(id => RAMEN_TYPES.find(r => r.id === id)).filter((r): r is RamenType => !!r)
    return quick.some(r => r.id === ramenId) || !ramen ? quick : [ramen, ...quick]
  }, [ramenId, ramen])
  // 국물 농도·다개수 비교는 국물 라면에만 의미 — 짜장·볶음·비빔은 따라내고, 컵은 물선까지 부음
  const showBroth = ramen?.type === 'broth'
  const isCup = ramen?.type === 'cup'
  const broth = BROTH_STRENGTH.find(b => b.id === brothId) ?? BROTH_STRENGTH[2]
  const texture = NOODLE_TEXTURE.find(t => t.id === textureId) ?? NOODLE_TEXTURE[2]
  const toppingSum = useMemo(() => {
    const list = toppings.map(id => TOPPINGS.find(t => t.id === id)).filter((t): t is (typeof TOPPINGS)[number] => !!t)
    return { water: list.reduce((s, t) => s + t.waterDelta, 0), kcal: list.reduce((s, t) => s + t.kcal, 0) }
  }, [toppings])

  const toggleTopping = (id: string) => {
    setToppings(prev => (prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]))
  }

  /* ── 탭: 화살표·Home·End로 옮기고 포커스도 따라감 ── */
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({})
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.findIndex(t => t.id === tab)
    const n =
      e.key === 'ArrowRight' ? (i + 1) % TABS.length :
      e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length :
      e.key === 'Home' ? 0 :
      e.key === 'End' ? TABS.length - 1 : -1
    if (n < 0) return
    e.preventDefault()
    setTab(TABS[n].id)
    tabRefs.current[TABS[n].id]?.focus()
  }

  /* ── 개수: 라디오 그룹 — 화살표로 고르기 ── */
  const countRefs = useRef<(HTMLButtonElement | null)[]>([])
  const onCountKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = (COUNTS.indexOf(count) + step + COUNTS.length) % COUNTS.length
    setCount(COUNTS[i])
    countRefs.current[i]?.focus()
  }

  /* ── 결과 복사 — 실패하면 실패라고, 토스트 리셋 1500ms ── */
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current) }, [])
  const copyResult = async () => {
    if (!result || !ramen) return
    const toppingNames = result.toppingTimeline.map(t => t.topping).join(', ')
    const text = [
      `${ramen.name} ${count}개 — 권장 물양 ${ml(result.recommendedWater)} (${ml(result.rangeMin)}~${ml(result.rangeMax)})`,
      `조리 시간 ${formatTime(result.cookTimeSeconds)}${isCup ? ' (물 부은 뒤)' : ' (면 넣은 뒤)'}`,
      isCup ? '컵 안쪽 물선까지' : `냄비 ${result.potDiameter}cm (${result.potLiters}L)`,
      toppingNames ? `토핑: ${toppingNames}` : '',
      `열량 ${result.totalKcal.toLocaleString('ko-KR')}kcal · 나트륨 ${(result.totalSodium / 1000).toFixed(1)}g`,
    ].filter(Boolean).join('\n') + '\n\nyoutil.kr 라면 물양 계산기'
    let ok = false
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        ok = true
      }
    } catch {
      ok = false
    }
    setCopyState(ok ? 'ok' : 'fail')
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopyState('idle'), 1500)
  }

  const sodiumPct = result ? Math.round(result.totalSodium / WHO_DAILY_SODIUM * 100) : 0

  return (
    <div className={styles.wrap}>
      {/* 탭 */}
      <div className={`ui-seg ${styles.tabs}`} role="tablist" aria-label="라면 계산기 메뉴">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" id={`rm-tab-${t.id}`}
            aria-selected={tab === t.id} aria-controls="rm-panel" tabIndex={tab === t.id ? 0 : -1}
            ref={el => { tabRefs.current[t.id] = el }}
            onClick={() => setTab(t.id)} onKeyDown={onTabKey}
          >{t.label}</button>
        ))}
      </div>

      <div role="tabpanel" id="rm-panel" aria-labelledby={`rm-tab-${tab}`} className={styles.panel}>

      {/* ──────────── TAB 1: 물양 계산 ──────────── */}
      {tab === 'main' && (
        <>
          <div className={`ui-card ${styles.calcCard}`}>
            <div className={styles.fieldHead}>
              <span id="rm-ramen-label">라면 종류</span>
              <button type="button" className={styles.linkBtn} onClick={() => setTab('preset')}>
                전체 {RAMEN_TYPES.length}종<UiIcon name="chev-r" size={16} />
              </button>
            </div>
            <div className="ui-chips ui-scroll" role="group" aria-labelledby="rm-ramen-label">
              {chipRamens.map(r => (
                <button key={r.id} type="button" className="ui-chip" aria-pressed={ramenId === r.id}
                  onClick={() => setRamenId(r.id)}>
                  {shortName(r)}
                </button>
              ))}
            </div>

            <div className={`${styles.fieldHead} ${styles.fieldGap}`}>
              <span id="rm-count-label">개수</span>
            </div>
            <div className={`ui-numgrid ${styles.countGrid}`} role="radiogroup" aria-labelledby="rm-count-label">
              {COUNTS.map((n, i) => (
                <button key={n} type="button" role="radio" aria-checked={count === n}
                  tabIndex={count === n ? 0 : -1}
                  ref={el => { countRefs.current[i] = el }}
                  onClick={() => setCount(n)} onKeyDown={onCountKey}>
                  {n}개
                </button>
              ))}
            </div>
          </div>

          {/* 결과 — 개수 바로 아래 */}
          {result && ramen && (
            <ResultBand>
              <div className={`${styles.hero} ui-receipt`} role="status"
                data-result-label={`${shortName(ramen)} ${count}개 권장 물양`}>
                <p className={styles.heroLabel}>권장 물양</p>
                <p className={styles.heroNum}>
                  <RollingNumber value={result.recommendedWater.toLocaleString('ko-KR')} /><span className={styles.heroUnit}>ml</span>
                </p>
                <p className={styles.heroSub}>
                  {isCup ? '물 붓고' : '면 넣고'} <b>{formatTime(result.cookTimeSeconds)}</b>
                  {' · '}{isCup ? '컵 안쪽 물선까지' : <><b>{result.potDiameter}cm</b> 냄비</>}
                </p>
                <p className={styles.heroDesc}>{ramen.name} {count}개{isCup && count > 1 ? ' 합계' : ''} 기준</p>
                <p className={styles.heroRange}>범위 {result.rangeMin.toLocaleString('ko-KR')}~{ml(result.rangeMax)}</p>
              </div>
            </ResultBand>
          )}

          {/* 경고 — 결과 바로 아래 */}
          {result && result.warnings.length > 0 && (
            <div className={styles.warnBox}>
              <strong>확인해 주세요</strong>
              <ul className={styles.warnList}>
                {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          {/* 결과 공유 — 이미지·링크(라면·개수·국물·익힘·토핑을 담는다) */}
          {share && <ShareResult {...share} path="/tools/cooking/ramen" fileName="youtil-ramen" />}

          {/* 세부 조정 — 농도·익힘·토핑을 접어 두고 요약 줄에 지금 값 */}
          <details className={`ui-opts ${styles.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">세부 조정</span>
              <span className="ui-optsV">
                {showBroth && <>국물 <b>{broth.name}</b> · </>}익힘 <b>{texture.name}</b> · 토핑 <b>{toppings.length ? `${toppings.length}개` : '없음'}</b>
              </span>
              <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
              {showBroth && (
                <div className={styles.optGroup}>
                  <div className={styles.fieldHead}>
                    <span id="rm-broth-label">국물 농도</span>
                    <span className={styles.fieldHint}>{broth.delta === 0 ? '봉지 권장량' : `1개당 ${signedMl(broth.delta)}`}</span>
                  </div>
                  <div className="ui-chips" role="group" aria-labelledby="rm-broth-label">
                    {BROTH_STRENGTH.map(b => (
                      <button key={b.id} type="button" className="ui-chip" aria-pressed={brothId === b.id}
                        onClick={() => setBrothId(b.id)}>{b.name}</button>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.optGroup}>
                <div className={styles.fieldHead}>
                  <span id="rm-texture-label">면 익힘</span>
                  <span className={styles.fieldHint}>{signedSec(texture.timeDelta)}</span>
                </div>
                <div className="ui-chips" role="group" aria-labelledby="rm-texture-label">
                  {NOODLE_TEXTURE.map(t => (
                    <button key={t.id} type="button" className="ui-chip" aria-pressed={textureId === t.id}
                      onClick={() => setTextureId(t.id)}>{t.name}</button>
                  ))}
                </div>
              </div>

              <div className={styles.optGroup}>
                <div className={styles.fieldHead}>
                  <span id="rm-topping-label">토핑 <span className={styles.fieldHint}>여러 개 선택</span></span>
                  <span className={styles.fieldHint}>{toppings.length}/{TOPPINGS.length}</span>
                </div>
                <div className="ui-chips" role="group" aria-labelledby="rm-topping-label">
                  {TOPPINGS.map(t => (
                    <button key={t.id} type="button" className="ui-chip" aria-pressed={toppings.includes(t.id)}
                      onClick={() => toggleTopping(t.id)}>{t.name}</button>
                  ))}
                </div>
                {toppings.length > 0 && (
                  <p className={styles.optNote}>
                    {showBroth
                      ? <>고른 토핑: 물 <b>{signedMl(toppingSum.water)}</b> · 열량 <b>+{toppingSum.kcal.toLocaleString('ko-KR')}kcal</b></>
                      : isCup
                        ? '컵라면은 물선까지 붓기 때문에 토핑을 넣어도 물양은 그대로예요. 떡·만두처럼 익혀야 하는 재료는 미리 익혀서 얹으세요.'
                        : '물을 따라내는 라면이라 토핑을 넣어도 끓일 물은 그대로예요.'}
                  </p>
                )}
              </div>
            </div>
          </details>

          {result && ramen && (
            <>
              {/* 다개수 비교 (국물 라면 2개 이상) */}
              {count >= 2 && showBroth && (
                <div className={styles.card}>
                  <p className={styles.cardLabel}>{count}개를 {count}배로 넣으면 싱거워요</p>
                  <div className={styles.compareBox}>
                    <div className={styles.compareRow}>
                      <span>{ml(ramen.baseWater)} × {count}</span>
                      <span className={styles.compareBad}>{ml(ramen.baseWater * count)}</span>
                    </div>
                    <div className={styles.compareRow}>
                      <span>{ml(ramen.baseWater)} × {result.multiplier.toFixed(2)}배</span>
                      <span className={styles.compareGood}>{ml(result.waterByCount)}</span>
                    </div>
                    {result.recommendedWater !== result.waterByCount && (
                      <div className={styles.compareRow}>
                        <span>국물 농도·토핑 보정 뒤</span>
                        <span className={styles.compareGood}>{ml(result.recommendedWater)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 짜장·볶음·비빔·컵 안내 */}
              {result.drainAdvice && (
                <div className={styles.adviceBox}>
                  <strong>조리 안내</strong> {result.drainAdvice}
                </div>
              )}
              {isCup && (
                <div className={styles.adviceBox}>
                  <strong>컵라면 조리</strong> 냄비가 아니라 <b>뚜껑 안쪽 물선까지</b> 끓는 물(약 {ml(result.recommendedWater)}{count > 1 ? ` · 컵 ${count}개 합계` : ''})을 붓고 뚜껑을 덮어 {formatTime(result.cookTimeSeconds)} 기다린 뒤 잘 저어 드세요.
                </div>
              )}

              {/* 조리 타임라인 */}
              <div className={styles.card}>
                <p className={styles.cardLabel}>조리 순서 <span className={styles.cardHint}>{isCup ? '물 붓는 때' : '면 넣는 때'}가 0:00</span></p>
                <ol className={styles.timelineList}>
                  {timeline.map((s, i) => (
                    <li key={i} className={`${styles.timelineRow} ${s.kind === 'start' ? styles.timelineRowStart : ''} ${s.kind === 'done' ? styles.timelineRowFinal : ''}`}>
                      <span className={styles.timelineTime}>{s.at}</span>
                      <div>
                        <div className={styles.timelineLabel}>{s.label}</div>
                        <div className={styles.timelineNote}>{s.note}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {/* 열량·나트륨 — 한 카드에 두 줄 */}
              <div className={styles.card}>
                <div className={styles.metricRow}>
                  <span className={styles.metricLabel}>열량{toppings.length > 0 && <span className={styles.metricHint}>토핑 포함</span>}</span>
                  <span className={`${styles.metricValue} ${result.totalKcal > 1500 ? styles.metricValueDanger : ''}`}>
                    {result.totalKcal.toLocaleString('ko-KR')}<span className={styles.metricUnit}>kcal</span>
                  </span>
                </div>
                <p className={styles.metricSub}>한 끼 기준(약 {MEAL_KCAL}kcal)의 {Math.round(result.totalKcal / MEAL_KCAL * 100)}%</p>
                <div className={`${styles.metricRow} ${styles.metricRowSep}`}>
                  <span className={styles.metricLabel}>나트륨{toppings.length > 0 && <span className={styles.metricHint}>토핑 포함</span>}</span>
                  <span className={`${styles.metricValue} ${result.totalSodium > WHO_DAILY_SODIUM ? styles.metricValueDanger : styles.metricValueWarn}`}>
                    {result.totalSodium.toLocaleString('ko-KR')}<span className={styles.metricUnit}>mg</span>
                  </span>
                </div>
                <p className={styles.metricSub}>WHO 하루 권고량({WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg 미만)의 {sodiumPct}%</p>
              </div>

              {/* 액션 */}
              <button type="button" className={`${styles.copyBtn} ${copyState === 'ok' ? styles.copied : ''} ${copyState === 'fail' ? styles.copyFail : ''}`} onClick={copyResult}>
                {copyState === 'ok' ? '복사했어요' : copyState === 'fail' ? '복사하지 못했어요' : '결과 글로 복사'}
              </button>
              <div className={styles.actionGrid}>
                <button type="button" className={styles.actionBtn} onClick={() => setTab('topping')}>토핑·시간 자세히</button>
                <button type="button" className={styles.actionBtn} onClick={() => setTab('preset')}>라면 {RAMEN_TYPES.length}종 보기</button>
                <button type="button" className={styles.actionBtn} onClick={() => setTab('nutrition')}>영양 정보</button>
              </div>
            </>
          )}

          {!result && (
            <div className={styles.empty}>라면을 선택해주세요.</div>
          )}
        </>
      )}

      {/* ──────────── TAB 2: 토핑·시간 ──────────── */}
      {tab === 'topping' && (
        <>
          <div className={styles.infoBox}>
            <strong>토핑별 물양 보정과 넣는 때</strong>를 한 번에 확인하세요. 「물양 계산」 탭의 세부 조정에서 고른 토핑은 표에 표시되고 결과에 자동으로 반영됩니다.
          </div>

          <div className={styles.card}>
            <p className={styles.cardLabel}>토핑별 영향 <span className={styles.cardHint}>전체 {TOPPINGS.length}종</span></p>
            <div className="tableScroll">
              <table className={`${styles.dataTable} ${styles.toppingTable}`}>
                <thead>
                  <tr>
                    <th scope="col">토핑</th>
                    <th scope="col" className={styles.textCell}>넣는 때</th>
                    <th scope="col">물양 보정</th>
                    <th scope="col">열량</th>
                    <th scope="col">나트륨</th>
                    <th scope="col">단백질</th>
                  </tr>
                </thead>
                <tbody>
                  {TOPPINGS.map(t => {
                    const on = toppings.includes(t.id)
                    return (
                      <tr key={t.id} className={on ? styles.selRow : undefined}>
                        <th scope="row">{t.name}{on && <span className={styles.selTag}>선택</span>}</th>
                        <td className={styles.textCell}>{t.timeAt}</td>
                        <td>{signedMl(t.waterDelta)}</td>
                        <td>+{t.kcal}kcal</td>
                        <td>+{(t.sodium ?? 0).toLocaleString('ko-KR')}mg</td>
                        <td>{t.protein ?? 0}g</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className={styles.cardHint} style={{ marginTop: 8 }}>
              물양 보정은 국물라면에만 더해요. 짜장·볶음·비빔면은 물을 따라내고, 컵라면은 물선까지만 붓기 때문이에요.
            </p>
          </div>

          <div className={styles.card}>
            <p className={styles.cardLabel}>면 익힘 정도별 시간</p>
            <div className="tableScroll">
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th scope="col">익힘</th>
                    <th scope="col">봉지 대비</th>
                    <th scope="col" className={styles.textCell}>설명</th>
                  </tr>
                </thead>
                <tbody>
                  {NOODLE_TEXTURE.map(t => {
                    const on = textureId === t.id
                    return (
                      <tr key={t.id} className={on ? styles.selRow : undefined}>
                        <th scope="row">{t.name}{on && <span className={styles.selTag}>선택</span>}</th>
                        <td>{t.timeDelta === 0 ? '기준' : `${t.timeDelta > 0 ? '+' : '−'}${Math.abs(t.timeDelta)}초`}</td>
                        <td className={styles.textCell}>{t.desc}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.adviceBox}>
            <strong>토핑 조합 예</strong>
            <ul className={styles.tipList}>
              {COMBOS.map(c => {
                const list = c.ids.map(id => TOPPINGS.find(t => t.id === id)).filter((t): t is (typeof TOPPINGS)[number] => !!t)
                const kcal = list.reduce((s, t) => s + t.kcal, 0)
                const sodium = list.reduce((s, t) => s + (t.sodium ?? 0), 0)
                return (
                  <li key={c.ids.join('+')}>
                    <b>{list.map(t => t.name).join(' + ')}</b> — {c.note} <span className={styles.tipMeta}>(+{kcal}kcal · 나트륨 +{sodium.toLocaleString('ko-KR')}mg)</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}

      {/* ──────────── TAB 3: 라면 목록 ──────────── */}
      {tab === 'preset' && (
        <>
          <div className={styles.infoBox}>
            <strong>한국 인기 라면 {RAMEN_TYPES.length}종</strong> — 카드를 누르면 「물양 계산」 탭에 바로 들어갑니다. 짜장·볶음·비빔면은 일반 라면과 조리법이 달라요.
          </div>

          <div className={styles.presetSection}>
            {PRESET_GROUPS.map(g => {
              const list = RAMEN_TYPES.filter(g.match)
              if (list.length === 0) return null
              return (
                <div key={g.title} className={styles.presetCategory}>
                  <p className={styles.presetCategoryTitle}>{g.title}</p>
                  <div className={styles.presetGrid}>
                    {list.map(r => (
                      <button key={r.id} type="button" aria-pressed={ramenId === r.id}
                        className={`${styles.presetCard} ${ramenId === r.id ? styles.presetCardActive : ''}`}
                        onClick={() => { setRamenId(r.id); setTab('main') }}>
                        <span className={styles.presetCardName}>{r.name}</span>
                        <span className={styles.presetCardSpec}>{r.baseWater}ml · {formatTime(r.cookTime)}</span>
                        <span className={styles.presetCardBrand}>{r.brand}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          <div className={styles.adviceBox}>
            <strong>짜장·볶음·비빔면 조리법 (일반 라면과 다름)</strong>
            <ul className={styles.tipList}>
              {RAMEN_TYPES.filter(r => r.type !== 'broth' && r.type !== 'cup' && r.desc).map(r => (
                <li key={r.id}><b>{r.name}</b>: 물 {r.baseWater}ml · {formatTime(r.cookTime)} — {r.desc}</li>
              ))}
            </ul>
          </div>
        </>
      )}

      {/* ──────────── TAB 4: 영양 정보 ──────────── */}
      {tab === 'nutrition' && result && ramen && (
        <>
          <div className={styles.infoBox}>
            <strong>지금 입력한 라면의 영양</strong> — 라면 + 토핑 합계, 식약처 1일 영양성분 기준치 대비.
          </div>

          <div className={styles.nutriHero}>
            <p className={styles.heroLabel}>라면 {count}개{toppings.length > 0 ? ` + 토핑 ${toppings.length}개` : ''} 열량</p>
            <p className={styles.nutriHeroNum}>
              {result.totalKcal.toLocaleString('ko-KR')}<span className={styles.nutriHeroUnit}>kcal</span>
            </p>
            <p className={styles.heroDesc}>
              한 끼 기준(약 {MEAL_KCAL}kcal)의 {Math.round(result.totalKcal / MEAL_KCAL * 100)}% · 1일 기준치({KR_DAILY_VALUE.kcal.toLocaleString('ko-KR')}kcal)의 {Math.round(result.totalKcal / KR_DAILY_VALUE.kcal * 100)}%
            </p>
          </div>

          <div className={styles.card}>
            <p className={styles.cardLabel}>{result.ramenInfo.name} 영양 <span className={styles.cardHint}>제조사 표기 · {result.ramenInfo.servingG}g 기준</span></p>
            <div className="tableScroll">
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th scope="col">항목</th>
                    <th scope="col">1개</th>
                    <th scope="col">합계 ({count}개{toppings.length > 0 ? '+토핑' : ''})</th>
                    <th scope="col">1일 기준치 대비</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">열량</th>
                    <td>{result.ramenInfo.kcal}kcal</td>
                    <td className={result.totalKcal > 1500 ? styles.dangerCell : undefined}>{result.totalKcal.toLocaleString('ko-KR')}kcal</td>
                    <td>{Math.round(result.totalKcal / KR_DAILY_VALUE.kcal * 100)}%</td>
                  </tr>
                  <tr>
                    <th scope="row">나트륨</th>
                    <td>{result.ramenInfo.sodium.toLocaleString('ko-KR')}mg</td>
                    <td className={styles.warnCell}>{result.totalSodium.toLocaleString('ko-KR')}mg</td>
                    <td className={result.totalSodium > KR_DAILY_VALUE.sodium ? styles.dangerCell : styles.warnCell}>
                      {Math.round(result.totalSodium / KR_DAILY_VALUE.sodium * 100)}%
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">단백질</th>
                    <td>{result.ramenInfo.protein}g</td>
                    <td>{result.totalProtein}g</td>
                    <td>{Math.round(result.totalProtein / KR_DAILY_VALUE.protein * 100)}%</td>
                  </tr>
                  <tr>
                    <th scope="row">지방</th>
                    <td>{result.ramenInfo.fat}g</td>
                    <td>{result.totalFat}g</td>
                    <td>{Math.round(result.totalFat / KR_DAILY_VALUE.fat * 100)}%</td>
                  </tr>
                  <tr>
                    <th scope="row">탄수화물</th>
                    <td>{result.ramenInfo.carb}g</td>
                    <td>{result.totalCarb}g</td>
                    <td>{Math.round(result.totalCarb / KR_DAILY_VALUE.carb * 100)}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className={styles.cardHint} style={{ marginTop: 8 }}>
              합계는 라면 제품 표기값 + 토핑 영양(<strong>일반 평균 추정치</strong> — 제품·분량 차이 큼)입니다. 국물을 남기면 실제 나트륨 섭취량은 더 줄어듭니다.
              %는 식약처 1일 영양성분 기준치(열량 {KR_DAILY_VALUE.kcal.toLocaleString('ko-KR')}kcal · 나트륨 {KR_DAILY_VALUE.sodium.toLocaleString('ko-KR')}mg · 단백질 {KR_DAILY_VALUE.protein}g · 지방 {KR_DAILY_VALUE.fat}g · 탄수화물 {KR_DAILY_VALUE.carb}g) 대비입니다.
            </p>
          </div>

          <div className={styles.card}>
            <p className={styles.cardLabel}>나트륨 <span className={styles.cardHint}>WHO 하루 권고량({WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg 미만) 대비</span></p>
            <div className={styles.nutritionBar}>
              <div className={result.totalSodium > WHO_DAILY_SODIUM ? styles.nutritionBarFillDanger : styles.nutritionBarFillWarn}
                style={{ width: `${Math.min(100, result.totalSodium / WHO_DAILY_SODIUM * 100)}%` }} />
            </div>
            <p className={styles.cardHint} style={{ marginTop: 6, textAlign: 'right' }}>
              {result.totalSodium.toLocaleString('ko-KR')}mg / {WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg ({sodiumPct}%)
            </p>
          </div>

          <div className={styles.adviceBox}>
            <strong>나트륨·열량을 줄이는 방법</strong>
            <ul className={styles.tipList}>
              {ramen.type === 'broth' || ramen.type === 'cup'
                ? <li>국물을 남길수록 나트륨 섭취가 줄어요. 스프를 덜 넣{ramen.type === 'broth' ? '거나 국물 농도를 「싱겁게」로 두' : ''}는 것도 같은 효과예요.</li>
                : <li>스프·소스를 다 넣지 않고 맛을 보며 덜어 넣으면 나트륨이 줄어요.</li>}
              <li>계란·두부·만두처럼 단백질 토핑을 더하면 식사가 한쪽으로 덜 치우쳐요.</li>
              <li>콩나물·대파·양파 같은 채소를 곁들이세요.</li>
              <li>라면을 먹은 날은 다른 끼니를 싱겁게 해 하루 나트륨을 맞추세요.</li>
            </ul>
          </div>

          <div className={styles.actionGrid}>
            <Link href="/tools/health/bmr" className={styles.actionBtn}>기초대사량 계산기 (하루 필요 열량)</Link>
            <Link href="/tools/health/bmi" className={styles.actionBtn}>BMI 계산기</Link>
            <Link href="/tools/cooking/serving" className={styles.actionBtn}>1인분 분량 계산기</Link>
          </div>

          <div className={styles.noteBox}>
            라면은 한 봉지만으로 하루 나트륨 권고량에 가까워지는 음식이에요. 자주 먹는다면 국물을 남기고 다른 끼니를 싱겁게 하세요.
            체중을 관리 중이라면 기초대사량 계산기로 하루 필요 열량을 먼저 확인해 보세요.
          </div>
        </>
      )}

      {tab === 'nutrition' && !result && (
        <div className={styles.empty}>먼저 「물양 계산」 탭에서 라면을 선택해주세요.</div>
      )}
      </div>
    </div>
  )
}
