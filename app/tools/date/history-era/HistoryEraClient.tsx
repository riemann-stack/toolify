'use client'
/* 연호·연대 변환기 — 입력·결과. 연호·조선 왕·사건 자료와 계산은 historyEraData(가이드 표·골든 테스트와 같은 원천).
   ─ 첫 화면에 입력칸이 들어오게 '오늘은 무슨 해?' 카드는 변환기 아래(모바일 390×664 규칙).
   ─ 오늘: 서버·하이드레이션은 빌드 날짜(buildDate), 그 뒤 기기 날짜(useSyncExternalStore) — 올해·간지 탭 기준 해·설날 안내.
   ─ 결과 status는 제목·한 줄만(표·목록은 밖) + data-result-label(입력) — 보관함·레일이 '서기 1592년' → '선조 25년 · 임진년'을 읽는다.
     제목은 '· ○○년'(간지)으로 끝낸다 — resultProbe가 끝의 '년'을 단위로 떼어 '25 년'처럼 띄우지 않게.
   ─ ?tab=era2ad|ad2era|ganjji|timeline 딥링크(useInitialTab).
   ─ 결과 공유(2026-12): 연호→서기·서기→연호 결과 아래 [결과 이미지 공유]·[링크 공유] — 링크 값은 historyEraData의
     historyEraShareInput·historyEraShare가 만들고 읽는다(각 탭이 마운트 뒤 useUrlParams로). */
import { useId, useMemo, useState, useSyncExternalStore } from 'react'
import styles from './history-era.module.css'
import RollingNumber from '@/components/RollingNumber'
import { useInitialTab } from '@/components/useInitialTab'
import { useUrlParams } from '@/components/useUrlParams'
import ShareResult from '@/components/ShareResult'
import { todayStr } from '@/lib/date'
import { lunarToSolar } from '@/lib/krLunar'
import {
  ANIMALS, BRANCHES_HJ, BRANCHES_KR, ERAS, EVENTS, JOSEON_KINGS, STEMS_HJ, STEMS_KR,
  adDisplay, adShort, eraFullName, eraHeadline, eraToAD, erasOfYear, ganjjiName, ganjjiOf, isEraBoundary, kingName, kingToAD,
  searchEvents, historyEraShare, historyEraShareInput, type EraGroup,
} from './historyEraData'
import ResultBand from '@/components/ResultBand'

const noopSubscribe = () => () => {}

/** '丙午 · 말의 해' — 제목에 한글 간지가 있으니 보조 줄은 한자·띠만 */
function ganjjiSub(y: number): string {
  const { s, b } = ganjjiOf(y)
  return `${STEMS_HJ[s]}${BRANCHES_HJ[b]} · ${ANIMALS[b]}의 해`
}

const ERAS_BY: Record<EraGroup, typeof ERAS> = {
  korean: ERAS.filter((e) => e.group === 'korean'),
  japanese: ERAS.filter((e) => e.group === 'japanese'),
  chinese: ERAS.filter((e) => e.group === 'chinese'),
}

const GROUP_LABELS: Record<string, string> = {
  korean: '한국 기년', japanese: '일본 연호', chinese: '중국·기타', joseon: '조선 왕실',
}

/** 1~4자리 정수만 — parseInt는 '28.5'→28, '1e3'→1로 조용히 절사해 입력과 결과가 어긋난다 */
function parseYear(str: string): number | null {
  const t = str.trim()
  if (!/^\d{1,4}$/.test(t)) return null
  const y = parseInt(t, 10)
  return y >= 1 ? y : null
}
const YEAR_HINT = '1 이상의 정수(최대 4자리)를 입력하세요.'

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────

const TAB_IDS = ['era2ad', 'ad2era', 'ganjji', 'timeline'] as const
type TabId = (typeof TAB_IDS)[number]
const TAB_LABELS: [TabId, string][] = [
  ['era2ad', '연호→서기'], ['ad2era', '서기→연호'], ['ganjji', '간지 변환'], ['timeline', '역사 연표'],
]

export default function HistoryEraClient({ buildDate }: { buildDate: string }) {
  const today = useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
  const [tab, setTab] = useState<TabId>('era2ad')
  useInitialTab(TAB_IDS, setTab)
  const year = Number(today.slice(0, 4))
  return (
    <div className={styles.wrap}>
      <nav className={styles.tabs} aria-label="변환 종류">
        {TAB_LABELS.map(([t, label]) => (
          <button key={t} type="button" aria-pressed={tab === t}
            className={`${styles.tab}${tab === t ? ' ' + styles.tabActive : ''}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'era2ad' && <EraToADTab />}
      {tab === 'ad2era' && <ADToEraTab />}
      {tab === 'ganjji' && <GanjjiTab curYear={year} />}
      {tab === 'timeline' && <TimelineTab />}

      {/* 입력칸이 첫 화면에 들어오게 변환기 아래 (390×664 규칙) */}
      <TodayHero today={today} />
    </div>
  )
}

/* ──────────────────────── 오늘은 무슨 해? ──────────────────────── */
function TodayHero({ today }: { today: string }) {
  const [year, month, day] = today.split('-').map(Number)
  const dangi = year + 2333
  const bulgi = year + 544
  const reiwa = year - 2018 // 레이와 1년 = 2019
  const minguo = year - 1911
  const { b } = ganjjiOf(year)
  // 간지·띠가 바뀌는 날은 설날(lib/krLunar, 2049년까지) — 1월 1일~설날 전날은 아직 지난해 간지
  const seol = lunarToSolar(year, 1, 1)
  const beforeSeol = !!seol && (month < seol.m || (month === seol.m && day < seol.d))
  const items: [string, string][] = [
    ['서기', `${year}년`],
    ['단기', `${dangi}년`],
    ['불기', `${bulgi}년`],
    ['레이와 (일본)', reiwa > 0 ? `${reiwa}년` : '—'],
    ['민국 (대만)', minguo > 0 ? `${minguo}년` : '—'],
    ['띠', `${ANIMALS[b]}띠`],
  ]
  return (
    <section className={styles.todayHero} aria-label="오늘은 무슨 해?">
      <div className={styles.todayHead}>
        <span className={styles.todayLabel}>오늘은 무슨 해?</span>
        <span className={styles.todayYear}>{year}년 {ganjjiName(year)}년</span>
      </div>
      <dl className={styles.todayGrid}>
        {items.map(([label, value]) => (
          <div key={label} className={styles.todayItem}>
            <dt className={styles.todayItemLabel}>{label}</dt>
            <dd className={styles.todayItemValue}>{value}</dd>
          </div>
        ))}
      </dl>
      {seol && (
        <p className={styles.todayNote}>
          간지·띠는 설날({seol.m}월 {seol.d}일)에 바뀝니다
          {beforeSeol ? ` — 지금은 음력으로 아직 ${ganjjiName(year - 1)}년(${ANIMALS[ganjjiOf(year - 1).b]}띠)입니다.` : '.'}
        </p>
      )}
    </section>
  )
}

// ─── Tab 1: 연호 → 서기 ─────────────────────────────────────────────────────

type EraType = 'korean' | 'joseon' | 'japanese' | 'chinese'
type E2AResult = { ad: number } | { error: string } | null

const ERA_TYPE_LABELS: [EraType, string][] = [
  ['korean', '한국 기년'], ['joseon', '조선 왕'], ['japanese', '일본 연호'], ['chinese', '중국·기타'],
]

function EraToADTab() {
  const [eraType, setEraType] = useState<EraType>('korean')
  const [eraId, setEraId] = useState('dangi')
  const [kingIdx, setKingIdx] = useState(0)
  const [yearStr, setYearStr] = useState('')
  const hintId = useId()

  // 공유 링크(?tab=era2ad&e=dangi&y=4359 · &k=4&y=28)로 열면 같은 입력으로 — 마운트 뒤 1회, 있는 연호·연도만
  useUrlParams((p) => {
    const i = historyEraShareInput(p)
    if (!i || i.tab !== 'era2ad') return
    if ('kingNum' in i) {
      setEraType('joseon')
      setKingIdx(Math.max(0, JOSEON_KINGS.findIndex((k) => k.num === i.kingNum)))
    } else {
      const era = ERAS.find((e) => e.id === i.eraId)
      if (!era) return
      setEraType(era.group)
      setEraId(era.id)
    }
    setYearStr(String(i.y))
  })

  const currentEra = ERAS.find((e) => e.id === eraId)
  const currentKing = JOSEON_KINGS[kingIdx]
  const y = parseYear(yearStr)
  const invalid = yearStr.trim() !== '' && y === null

  const result = useMemo<E2AResult>(() => {
    if (y === null) return null
    if (eraType === 'joseon') {
      const ad = kingToAD(currentKing, y)
      const maxYear = currentKing.endAD - currentKing.wonAD + 1
      return ad === null
        ? { error: `${currentKing.name}의 기년은 ${maxYear}년까지입니다 (원년 ${currentKing.wonAD}년 · 재위 ${currentKing.accAD}~${currentKing.endAD})` }
        : { ad }
    }
    if (!currentEra) return null
    const ad = eraToAD(currentEra, y)
    return ad === null && currentEra.endAD !== undefined
      ? { error: `${currentEra.name}의 마지막 연도는 ${currentEra.endAD - currentEra.baseYear}년입니다 (${adDisplay(currentEra.endAD)})` }
      : ad === null ? null : { ad }
  }, [eraType, y, currentEra, currentKing])

  function changeEraType(t: EraType) {
    setEraType(t)
    setYearStr('')
    if (t !== 'joseon') {
      const first = ERAS_BY[t][0]
      if (first) setEraId(first.id)
    }
  }

  const placeholder = eraType === 'joseon'
    ? `1 ~ ${currentKing.endAD - currentKing.wonAD + 1}`
    : currentEra ? `1 ~ ${currentEra.endAD ? currentEra.endAD - currentEra.baseYear : '현재'}` : ''

  const inputLabel = eraType === 'joseon'
    ? `${currentKing.name} 재위 연도`
    : currentEra ? `${currentEra.name} (${currentEra.hanja}) 연도` : '연도'

  // 보관함·레일 라벨 — 넣은 연호 그대로('조선 세종 28년'·'단기 4359년')
  const inputDesc = y === null ? '' : eraType === 'joseon'
    ? `조선 ${currentKing.name} ${y}년`
    : currentEra ? `${eraFullName(currentEra)} ${y}년` : ''

  const share = useMemo(() => {
    if (y === null || result === null || 'error' in result) return null
    return historyEraShare(eraType === 'joseon' ? { tab: 'era2ad', kingNum: currentKing.num, y } : { tab: 'era2ad', eraId, y })
  }, [y, result, eraType, currentKing, eraId])

  // 개원·퇴위(즉위·전위)가 있던 해 — 연 단위 변환이라 월일에 따라 두 연호가 병존. 단기·불기·황기 같은 기원 연도는 해당 없음
  const isBoundaryYear = result !== null && !('error' in result) && (
    eraType === 'joseon'
      ? result.ad === currentKing.accAD || result.ad === currentKing.endAD
      : !!currentEra && !currentEra.epoch && (result.ad === currentEra.startAD || result.ad === currentEra.endAD)
  )

  return (
    <div className={styles.section}>
      <div className={styles.radioGroup}>
        {ERA_TYPE_LABELS.map(([t, label]) => (
          <label key={t} className={`${styles.radioLabel}${eraType === t ? ' ' + styles.radioActive : ''}`}>
            <input type="radio" name="eraType" value={t} checked={eraType === t} onChange={() => changeEraType(t)} />
            {label}
          </label>
        ))}
      </div>

      {eraType === 'joseon' ? (
        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="history-era-f1">왕</label>
          <select id="history-era-f1" className={styles.select} value={kingIdx}
            onChange={(e) => { setKingIdx(Number(e.target.value)); setYearStr('') }}>
            {JOSEON_KINGS.map((k, i) => (
              <option key={k.num} value={i}>{k.num}대 {kingName(k)} (재위 {k.accAD}~{k.endAD})</option>
            ))}
          </select>
        </div>
      ) : (
        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="history-era-f2">연호</label>
          <select id="history-era-f2" className={styles.select} value={eraId}
            onChange={(e) => { setEraId(e.target.value); setYearStr('') }}>
            {ERAS_BY[eraType].map((e) => (
              <option key={e.id} value={e.id}>
                {eraFullName(e)} ({e.hanja}) {e.endAD ? `${adShort(e.startAD)}~${e.endAD}` : `${adShort(e.startAD)}~`}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className={styles.fieldRow}>
        <label className={styles.fieldLabel} htmlFor="history-era-y1">{inputLabel}</label>
        <input
          id="history-era-y1"
          type="text" inputMode="numeric" maxLength={4} className={styles.numInput}
          value={yearStr} onChange={(e) => setYearStr(e.target.value)}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? hintId : undefined}
        />
      </div>
      {invalid && <p className={styles.inputHint} id={hintId}>{YEAR_HINT}</p>}

      {result && (
        'error' in result ? (
          <p className={styles.errorMsg} role="alert">{result.error}</p>
        ) : (
          <ResultBand>
            <div className={`${styles.resultBox} ui-receipt`}>
              <div role="status" data-result-label={inputDesc} className={styles.resultMain}>
                <div className={styles.resultBig}><RollingNumber value={`${adDisplay(result.ad)} · ${ganjjiName(result.ad)}년`} wrap /></div>
                <div className={styles.resultSub}>{ganjjiSub(result.ad)}</div>
                {eraType === 'joseon' && (
                  <div className={styles.resultSub}>조선 {currentKing.num}대 {kingName(currentKing)} {y}년</div>
                )}
              </div>
              {isBoundaryYear && (
                <p className={styles.mutedNote}>
                  이 해는 연호(기년)가 바뀐 경계 연도입니다. 변환은 연 단위이므로 실제 월일에 따라
                  이전·다음 연호가 함께 쓰였습니다.
                </p>
              )}
            </div>
          </ResultBand>
        )
      )}
      {share && <ShareResult {...share} path="/tools/date/history-era" fileName="youtil-history-era" />}
    </div>
  )
}

// ─── Tab 2: 서기 → 연호 ─────────────────────────────────────────────────────

function ADToEraTab() {
  const [yearStr, setYearStr] = useState('')
  const [bce, setBce] = useState(false)
  const hintId = useId()

  // 공유 링크(?tab=ad2era&y=1592 · &bce=1)로 열면 같은 연도로 — 마운트 뒤 1회
  useUrlParams((p) => {
    const i = historyEraShareInput(p)
    if (!i || i.tab !== 'ad2era') return
    setYearStr(String(i.y))
    setBce(i.bce)
  })

  const y = parseYear(yearStr)
  const invalid = yearStr.trim() !== '' && y === null
  const adYear = y === null ? null : bce ? 1 - y : y
  const matches = useMemo(() => (adYear === null ? [] : erasOfYear(adYear)), [adYear])
  const headline = adYear === null ? '' : eraHeadline(adYear, matches)
  // 이 해에 개원·종료(즉위·전위)된 연호가 있으면 연 단위 변환 한계 안내(단기·불기·황기의 기원 해는 빼고)
  const boundary = adYear !== null && isEraBoundary(adYear)
  const share = useMemo(() => (y === null ? null : historyEraShare({ tab: 'ad2era', y, bce })), [y, bce])

  return (
    <div className={styles.section}>
      <div className={styles.bceRow}>
        <label className="srOnly" htmlFor="history-era-ad">서기 연도</label>
        <input
          id="history-era-ad"
          type="text" inputMode="numeric" maxLength={4} className={styles.numInputWide}
          value={yearStr} onChange={(e) => setYearStr(e.target.value)}
          placeholder="연도 입력 (예: 1446)"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? hintId : undefined}
        />
        <label className={`${styles.bceToggle}${bce ? ' ' + styles.bceActive : ''}`}>
          <input type="checkbox" checked={bce} onChange={(e) => setBce(e.target.checked)} />
          기원전
        </label>
      </div>
      {invalid && <p className={styles.inputHint} id={hintId}>{YEAR_HINT}</p>}

      {adYear !== null && (
        <ResultBand>
          <div className={`${styles.resultBox} ui-receipt`}>
            {/* status는 제목·한 줄만 — 표까지 감싸면 입력할 때마다 표 전체를 다시 읽는다 */}
            <div role="status" data-result-label={adDisplay(adYear)} className={styles.resultMain}>
              <div className={styles.resultBig}><RollingNumber value={headline} wrap /></div>
              <div className={styles.resultSub}>{adDisplay(adYear)} · {ganjjiSub(adYear)}</div>
            </div>
            {matches.length > 0 ? (
              <div className="tableScroll" style={{ marginTop: '14px' }}>
                <table className={styles.eraTable}>
                  <thead>
                    <tr><th scope="col">연호</th><th scope="col">재위·기년</th><th scope="col">구분</th></tr>
                  </thead>
                  <tbody>
                    {matches.map((m) => (
                      <tr key={m.label}>
                        <td>{m.label}</td>
                        <td className={styles.eraYear}>{m.value}</td>
                        <td className={styles.eraGroup}>{GROUP_LABELS[m.group] ?? m.group}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.mutedNote}>해당 연도에 매핑되는 연호가 없습니다.</p>
            )}
            {boundary && matches.length > 0 && (
              <p className={styles.mutedNote}>
                이 해에 개원·종료된 연호가 있습니다. 변환은 연 단위이므로 실제 월일에 따라
                연호가 달라질 수 있습니다 (예: 1989년은 1월 7일까지 쇼와 64년, 1월 8일부터 헤이세이 원년).
              </p>
            )}
          </div>
        </ResultBand>
      )}
      {share && <ShareResult {...share} path="/tools/date/history-era" fileName="youtil-history-era" />}
    </div>
  )
}

// ─── Tab 3: 간지 변환 ────────────────────────────────────────────────────────

function GanjjiTab({ curYear }: { curYear: number }) {
  const [stemIdx, setStemIdx] = useState(0)
  const [branchIdx, setBranchIdx] = useState(0)

  // 천간·지지는 양은 양끼리, 음은 음끼리만 짝 — 다른 쪽 지지는 고를 수 없게 하고, 천간을 바꾸면 지지를 짝 맞는 다음 것으로
  const pickStem = (i: number) => {
    setStemIdx(i)
    if (branchIdx % 2 !== i % 2) setBranchIdx((branchIdx + 1) % 12)
  }

  const years = useMemo<number[]>(() => {
    let cyclePos = -1
    for (let i = 0; i < 60; i++) {
      if (i % 10 === stemIdx && i % 12 === branchIdx) { cyclePos = i; break }
    }
    if (cyclePos < 0) return []
    const baseY = 4 + cyclePos // 서기 4년 = 갑자년
    const k = Math.floor((curYear - baseY) / 60)
    return Array.from({ length: 6 }, (_, j) => baseY + (k - 2 + j) * 60)
  }, [stemIdx, branchIdx, curYear])

  // 결과 제목 — 올해에서 가장 가까운 해(같으면 지난 해)
  const nearest = years.reduce<number | null>((best, yy) =>
    best === null || Math.abs(yy - curYear) < Math.abs(best - curYear) ? yy : best, null)
  const name = `${STEMS_KR[stemIdx]}${BRANCHES_KR[branchIdx]}`
  const hanja = `${STEMS_HJ[stemIdx]}${BRANCHES_HJ[branchIdx]}`
  const gap = nearest === null ? 0 : nearest - curYear

  return (
    <div className={styles.section}>
      <div className={styles.ganjjiPicker}>
        <div className={styles.pickerCol}>
          <p className={styles.pickerTitle}>천간 (天干)</p>
          <div className={styles.stemGrid}>
            {STEMS_KR.map((s, i) => (
              <button key={s} type="button" aria-pressed={stemIdx === i}
                className={`${styles.pickerBtn}${stemIdx === i ? ' ' + styles.pickerActive : ''}`}
                onClick={() => pickStem(i)}>
                <span className={styles.pickerKr}>{s}</span>
                <span className={styles.pickerHj}>{STEMS_HJ[i]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.pickerCol}>
          <p className={styles.pickerTitle}>지지 (地支)</p>
          <div className={styles.branchGrid}>
            {BRANCHES_KR.map((b, i) => (
              <button key={b + i} type="button" aria-pressed={branchIdx === i}
                disabled={i % 2 !== stemIdx % 2}
                className={`${styles.pickerBtn}${branchIdx === i ? ' ' + styles.pickerActive : ''}`}
                onClick={() => setBranchIdx(i)}>
                <span className={styles.pickerKr}>{b}</span>
                <span className={styles.pickerHj}>{BRANCHES_HJ[i]}</span>
                <span className={styles.pickerAnimal}>{ANIMALS[i]}</span>
              </button>
            ))}
          </div>
          <p className={styles.pickerHelp}>천간과 음양이 맞는 지지만 고를 수 있습니다(갑축·을자 같은 간지는 없습니다).</p>
        </div>
      </div>

      {nearest !== null && (
        <ResultBand>
          <div className={`${styles.resultBox} ui-receipt`}>
            <div role="status" data-result-label={`${name}년(${hanja})`} className={styles.resultMain}>
              <div className={styles.resultBig}><RollingNumber value={`${nearest}년 · ${name}년`} wrap /></div>
              <div className={styles.resultSub}>
                {gap === 0 ? '올해' : gap < 0 ? `${-gap}년 전` : `${gap}년 뒤`}가 가장 가까운 {name}년 · {ANIMALS[branchIdx]}의 해 · 60년마다
              </div>
            </div>
            <div className={styles.yearList}>
              {years.map((yy) => {
                const isCur = yy === curYear
                const isNext = yy > curYear && yy <= curYear + 60
                const d = curYear - yy
                // 지난 해는 '그해 태어났다면 올해 생일에 만 N세'(100년 넘게 전이면 생략), 60이면 환갑. 올해는 배지만
                const sub = isCur ? ''
                  : d > 0 ? `${d}년 전${d <= 100 ? ` · 그해 태어났다면 올해 생일에 만 ${d}세${d === 60 ? '(환갑)' : ''}` : ''}`
                  : `${-d}년 뒤`
                return (
                  <div key={yy} className={`${styles.yearItem}${isCur ? ' ' + styles.yearCurrent : yy > curYear ? ' ' + styles.yearFuture : ''}`}>
                    <span className={styles.yearNum}>{yy > 0 ? yy : `기원전 ${1 - yy}`}</span>
                    <span className={styles.yearSub}>{sub}</span>
                    {isCur && <span className={styles.yearBadge}>올해</span>}
                    {isNext && !isCur && <span className={styles.yearBadgeNext}>다음</span>}
                  </div>
                )
              })}
            </div>
          </div>
        </ResultBand>
      )}
    </div>
  )
}

// ─── Tab 4: 역사 연표 ────────────────────────────────────────────────────────

type Period = 'all' | 'ancient' | 'medieval' | 'joseon' | 'modern'
const PERIOD_LABELS: [Period, string][] = [
  // medieval 필터 범위는 669~1391 — 삼국시대(~668)는 ancient에 속하므로 '남북국·고려'
  ['all', '전체'], ['ancient', '고대 (~668)'], ['medieval', '남북국·고려'], ['joseon', '조선'], ['modern', '근현대'],
]

function TimelineTab() {
  const [period, setPeriod] = useState<Period>('all')
  const [searchStr, setSearchStr] = useState('')

  const filtered = useMemo(() => {
    let list = EVENTS
    if (period === 'ancient') list = list.filter(([y]) => y < 669)
    if (period === 'medieval') list = list.filter(([y]) => y >= 669 && y < 1392)
    if (period === 'joseon') list = list.filter(([y]) => y >= 1392 && y < 1897)
    if (period === 'modern') list = list.filter(([y]) => y >= 1897)
    return searchEvents(list, searchStr) // '6.25'·'한국전쟁'·'삼일운동'도 찾는다
  }, [period, searchStr])

  return (
    <div className={styles.section}>
      <div className={styles.filterRow}>
        {PERIOD_LABELS.map(([p, label]) => (
          <button key={p} type="button" aria-pressed={period === p}
            className={`${styles.filterBtn}${period === p ? ' ' + styles.filterActive : ''}`}
            onClick={() => setPeriod(p)}>
            {label}
          </button>
        ))}
      </div>
      <label className="srOnly" htmlFor="history-era-search">연도 또는 사건 검색</label>
      <input
        id="history-era-search"
        type="text" className={styles.searchInput}
        placeholder="연도 또는 사건 검색 (예: 1592, 한국전쟁)"
        value={searchStr} onChange={(e) => setSearchStr(e.target.value)}
      />
      <div className={styles.timeline}>
        {filtered.map(([y, label]) => (
          <div key={y} className={styles.timelineRow}>
            <div className={styles.timelineLeft}>
              <span className={styles.tlYear}>{y > 0 ? y : `기원전 ${1 - y}`}</span>
              {y > 0 && <span className={styles.tlGanjji}>{ganjjiName(y)}</span>}
            </div>
            <div className={styles.timelineLine}><div className={styles.timelineDot} /></div>
            <div className={styles.tlLabel}>{label}</div>
          </div>
        ))}
        {filtered.length === 0 && <p className={styles.mutedNote}>검색 결과가 없습니다.</p>}
      </div>
    </div>
  )
}
