/* eslint-disable react-hooks/set-state-in-effect */
'use client'
import { useEffect, useState, useMemo } from 'react'
import styles from './history-era.module.css'
import RollingNumber from '@/components/RollingNumber'

// ─── 상수 ───────────────────────────────────────────────────────────────────

const STEMS_KR    = ['갑','을','병','정','무','기','경','신','임','계']
const BRANCHES_KR = ['자','축','인','묘','진','사','오','미','신','유','술','해']
const STEMS_HJ    = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸']
const BRANCHES_HJ = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']
const ANIMALS     = ['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지']
const ANIMAL_EMOJI = ['🐀','🐂','🐅','🐇','🐉','🐍','🐎','🐑','🐒','🐓','🐕','🐖']

// 천문학적 연도 기준 (year 0 = 기원전 1년)
function ganjjiOf(y: number) {
  const s = ((y - 4) % 10 + 10) % 10
  const b = ((y - 4) % 12 + 12) % 12
  return { s, b }
}

function ganjjiLabel(y: number): string {
  const { s, b } = ganjjiOf(y)
  return `${STEMS_KR[s]}${BRANCHES_KR[b]}년 (${STEMS_HJ[s]}${BRANCHES_HJ[b]}) · ${ANIMALS[b]}의 해`
}

// 천문학적 연도 → 표시용 문자열
function adDisplay(y: number): string {
  if (y > 0) return `서기 ${y}년`
  if (y === 0) return '기원전 1년'
  return `기원전 ${1 - y}년`
}

// select 옵션 등 짧은 표기용
function adShort(y: number): string {
  return y > 0 ? String(y) : `기원전 ${1 - y}`
}

// ─── 연호 데이터 ─────────────────────────────────────────────────────────────

interface Era {
  id: string; name: string; hanja: string; group: string
  baseYear: number; startAD: number; endAD?: number
}

// baseYear: 서기(천문학) = 연호년 + baseYear
const ERAS: Era[] = [
  { id:'dangi',    name:'단기',    hanja:'檀紀', group:'korean',   baseYear:-2333, startAD:-2332 },
  { id:'bulgi',    name:'불기',    hanja:'佛紀', group:'korean',   baseYear:-544,  startAD:-543  },
  // 광무·융희: 대한제국 연호 — 개원한 해가 원년 (광무 1897·융희 1907). 융희 4년 = 1910 경술국치.
  { id:'gwangmu',  name:'광무',    hanja:'光武', group:'korean',   baseYear:1896,  startAD:1897, endAD:1907 },
  { id:'yunghui',  name:'융희',    hanja:'隆熙', group:'korean',   baseYear:1906,  startAD:1907, endAD:1910 },
  // 황기(皇紀)는 일본 기년(진무천황 원년 BC 660) — §1 표 비고 "일본 초대 천황"과 일치시켜 japanese로 분류
  { id:'hwanggi',  name:'황기',    hanja:'皇紀', group:'japanese', baseYear:-660,  startAD:-659  },
  { id:'meiji',    name:'메이지',  hanja:'明治', group:'japanese', baseYear:1867,  startAD:1868, endAD:1912 },
  { id:'taisho',   name:'다이쇼',  hanja:'大正', group:'japanese', baseYear:1911,  startAD:1912, endAD:1926 },
  { id:'showa',    name:'쇼와',    hanja:'昭和', group:'japanese', baseYear:1925,  startAD:1926, endAD:1989 },
  { id:'heisei',   name:'헤이세이',hanja:'平成', group:'japanese', baseYear:1988,  startAD:1989, endAD:2019 },
  { id:'reiwa',    name:'레이와',  hanja:'令和', group:'japanese', baseYear:2018,  startAD:2019  },
  { id:'hongwu',   name:'홍무',    hanja:'洪武', group:'chinese',  baseYear:1367,  startAD:1368, endAD:1398 },
  { id:'yongle',   name:'영락',    hanja:'永樂', group:'chinese',  baseYear:1402,  startAD:1403, endAD:1424 },
  { id:'kangxi',   name:'강희',    hanja:'康熙', group:'chinese',  baseYear:1661,  startAD:1662, endAD:1722 },
  { id:'qianlong', name:'건륭',    hanja:'乾隆', group:'chinese',  baseYear:1735,  startAD:1736, endAD:1795 },
  { id:'guangxu',  name:'광서',    hanja:'光緖', group:'chinese',  baseYear:1874,  startAD:1875, endAD:1908 },
  // 선통은 3년(1911)까지만 실재 — 퇴위 조서(1912-02-12)가 음력 선통 3년 12월이라 '선통 4년'은 개원된 적 없음
  { id:'xuantong', name:'선통',    hanja:'宣統', group:'chinese',  baseYear:1908,  startAD:1909, endAD:1911 },
  // 민국은 대만(중화민국)에서 현행 사용 (2026 = 민국 115년) — 대륙은 1949년 이후 서기만 사용
  { id:'minguo',   name:'민국 (대만 현행)', hanja:'民國', group:'chinese', baseYear:1911, startAD:1912 },
]

const ERAS_BY: Record<string, Era[]> = {
  korean:   ERAS.filter(e => e.group === 'korean'),
  japanese: ERAS.filter(e => e.group === 'japanese'),
  chinese:  ERAS.filter(e => e.group === 'chinese'),
}

/* accAD: 즉위 연도(표시용 재위 시작) · wonAD: 실록 기년 원년(재위 1년 — 계산용) · endAD: 마지막 기년.
   조선 실록 기년은 원칙적으로 유년칭원법(즉위 이듬해 = 원년)이라 대부분 wonAD = accAD + 1.
   예외(즉위한 해가 곧 원년): 태조(개국)·세조·중종·인조(찬탈·반정) — 실록 연대목록에 즉위년 항목 없이 1년부터 시작.
   순종은 실록 기년(원년 1908)과 융희 연호 기년(원년 1907)이 갈리는데, 통용 표기 '순종 4년 = 1910 경술국치'가
   융희 기년이므로 융희(1907)를 채택하고 이름에 명시. 전 왕 sillok.history.go.kr 연대목록 대조 (2026-07). */
interface King { num: number; name: string; accAD: number; wonAD: number; endAD: number }

const JOSEON_KINGS: King[] = [
  {num:1, name:'태조',       accAD:1392, wonAD:1392, endAD:1398},  // 개국년칭원
  {num:2, name:'정종',       accAD:1398, wonAD:1399, endAD:1400},
  {num:3, name:'태종',       accAD:1400, wonAD:1401, endAD:1418},
  {num:4, name:'세종',       accAD:1418, wonAD:1419, endAD:1450},  // 세종 28년 = 1446 훈민정음
  {num:5, name:'문종',       accAD:1450, wonAD:1451, endAD:1452},
  {num:6, name:'단종',       accAD:1452, wonAD:1453, endAD:1455},  // 계유정난 1453 = 단종 1년
  {num:7, name:'세조',       accAD:1455, wonAD:1455, endAD:1468},  // 즉위년칭원
  {num:8, name:'예종',       accAD:1468, wonAD:1469, endAD:1469},
  {num:9, name:'성종',       accAD:1469, wonAD:1470, endAD:1494},  // 성종 16년 = 1485 경국대전
  {num:10,name:'연산군',     accAD:1494, wonAD:1495, endAD:1506},  // 연산 10년 = 1504 갑자사화
  {num:11,name:'중종',       accAD:1506, wonAD:1506, endAD:1544},  // 즉위년칭원(반정) — 기묘사화 1519 = 중종 14년
  {num:12,name:'인종',       accAD:1544, wonAD:1545, endAD:1545},
  {num:13,name:'명종',       accAD:1545, wonAD:1546, endAD:1567},  // 을사사화 1545는 '명종 즉위년' 사건
  {num:14,name:'선조',       accAD:1567, wonAD:1568, endAD:1608},  // 선조 25년 = 1592 임진왜란
  {num:15,name:'광해군',     accAD:1608, wonAD:1609, endAD:1623},
  {num:16,name:'인조',       accAD:1623, wonAD:1623, endAD:1649},  // 즉위년칭원(반정) — 병자호란 1636 = 인조 14년
  {num:17,name:'효종',       accAD:1649, wonAD:1650, endAD:1659},
  {num:18,name:'현종',       accAD:1659, wonAD:1660, endAD:1674},
  {num:19,name:'숙종',       accAD:1674, wonAD:1675, endAD:1720},
  {num:20,name:'경종',       accAD:1720, wonAD:1721, endAD:1724},
  {num:21,name:'영조',       accAD:1724, wonAD:1725, endAD:1776},  // 영조 26년 = 1750 균역법, 52년 = 1776
  {num:22,name:'정조',       accAD:1776, wonAD:1777, endAD:1800},
  {num:23,name:'순조',       accAD:1800, wonAD:1801, endAD:1834},  // 신유박해 1801 = 순조 1년
  {num:24,name:'헌종',       accAD:1834, wonAD:1835, endAD:1849},
  {num:25,name:'철종',       accAD:1849, wonAD:1850, endAD:1863},
  {num:26,name:'고종',       accAD:1863, wonAD:1864, endAD:1907},  // 고종 13년 = 1876 강화도조약, 31년 = 1894 갑오개혁
  {num:27,name:'순종(융희)', accAD:1907, wonAD:1907, endAD:1910},  // 융희 기년 — 융희 4년 = 1910 경술국치
]

// 역사 이벤트: 천문학적 연도 사용 (기원전 N년 = -(N-1))
const EVENTS: [number, string][] = [
  [-2332,'고조선 건국 (단군왕검)'],
  [-193, '위만조선 건국'],  // 기원전 194년 (천문학적 -193)
  [-107, '고조선 멸망·한사군 설치'],
  [-56,  '신라 건국 (박혁거세)'],
  [-36,  '고구려 건국 (주몽)'],
  [-17,  '백제 건국 (온조)'],
  [42,   '가야 건국 (김수로왕)'],
  [313,  '낙랑군 멸망 (고구려)'],
  [372,  '고구려 불교 전래·태학 설립'],
  [384,  '백제 불교 전래'],
  [391,  '광개토대왕 즉위 (영락 원년)'],  // 광개토왕릉비 기준 신묘년
  [427,  '고구려 평양 천도'],
  [475,  '백제 한성 함락 (장수왕)'],
  [527,  '신라 불교 공인'],
  [562,  '대가야 멸망'],
  [612,  '살수대첩 (을지문덕)'],
  [645,  '안시성 전투 (고구려·당)'],
  [660,  '백제 멸망'],
  [668,  '고구려 멸망'],
  [676,  '신라 삼국통일'],
  [698,  '발해 건국 (대조영)'],
  [900,  '후백제 건국 (견훤, 완산주)'],  // 892는 거병(무진주), 국호 선포는 900
  [901,  '후고구려 건국 (궁예)'],
  [918,  '고려 건국 (왕건)'],
  [926,  '발해 멸망'],
  [935,  '신라 멸망 (경순왕 항복)'],
  [936,  '후삼국 통일'],
  [958,  '과거제 도입 (광종)'],
  [993,  '거란 1차 침입·서희 담판'],
  [1019, '귀주대첩 (강감찬)'],
  [1126, '이자겸의 난'],
  [1170, '무신정변'],
  [1231, '몽골 1차 침략'],
  [1270, '개경 환도·삼별초 항쟁'],
  [1377, '직지심체요절 인쇄'],
  [1388, '위화도 회군 (이성계)'],
  [1392, '조선 건국 (태조)'],
  [1394, '한양 천도'],
  [1418, '세종 즉위'],
  [1446, '훈민정음 반포'],
  [1453, '계유정난 (수양대군)'],
  [1485, '경국대전 완성'],
  [1504, '갑자사화'],
  [1592, '임진왜란 발발'],
  [1597, '정유재란'],
  [1636, '병자호란'],
  [1776, '정조 즉위·규장각 설립'],
  [1796, '수원 화성 완공'],
  [1801, '신유박해'],
  [1811, '홍경래의 난'],
  [1860, '동학 창시 (최제우)'],
  [1866, '병인양요'],
  [1871, '신미양요'],
  [1876, '강화도 조약'],
  [1882, '임오군란'],
  [1884, '갑신정변'],
  [1894, '갑오개혁·동학농민운동·청일전쟁'],
  [1895, '을미사변·단발령'],
  [1897, '대한제국 선포'],
  [1905, '을사늑약'],
  [1910, '국권 피탈 (경술국치)'],
  [1919, '3·1 운동·임시정부 수립'],
  [1932, '윤봉길 의거'],
  [1945, '광복 (8·15)'],
  [1948, '대한민국 정부 수립'],
  [1950, '6·25 전쟁 발발'],
  [1953, '6·25 전쟁 휴전'],
  [1960, '4·19 혁명'],
  [1961, '5·16 군사정변'],
  [1972, '7·4 남북공동성명'],
  [1980, '5·18 광주민주화운동'],
  [1987, '6·10 민주항쟁'],
  [1988, '서울 올림픽'],
  [1997, 'IMF 외환위기'],
  [2000, '6·15 남북공동선언'],
  [2002, '한일 FIFA 월드컵'],
  [2018, '평창 동계올림픽'],
]

const GROUP_LABELS: Record<string, string> = {
  korean: '한국 기년', japanese: '일본 연호', chinese: '중국·기타', joseon: '조선 왕실',
}

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────

type TabId = 'era2ad' | 'ad2era' | 'ganjji' | 'timeline'
const TAB_LABELS: [TabId, string][] = [
  ['era2ad','연호→서기'], ['ad2era','서기→연호'], ['ganjji','간지 변환'], ['timeline','역사 연표'],
]

export default function HistoryEraClient() {
  const [tab, setTab] = useState<TabId>('era2ad')
  return (
    <div className={styles.wrap}>
      {/* 오늘은 무슨 해? 자동 카드 */}
      <TodayHero />

      <nav className={styles.tabs}>
        {TAB_LABELS.map(([t, label]) => (
          <button key={t} type="button" aria-pressed={tab === t}
            className={`${styles.tab}${tab === t ? ' ' + styles.tabActive : ''}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'era2ad'   && <EraToADTab />}
      {tab === 'ad2era'   && <ADToEraTab />}
      {tab === 'ganjji'   && <GanjjiTab />}
      {tab === 'timeline' && <TimelineTab />}
    </div>
  )
}

/* ──────────────────────── 오늘은 무슨 해? 자동 카드 ──────────────────────── */
function TodayHero() {
  // SSR/CSR 일치를 위해 build 시점 연도 fallback, 클라이언트 마운트 시 실제 연도
  const [year, setYear] = useState<number>(2026)
  useEffect(() => {
    setYear(new Date().getFullYear())
  }, [])
  return <TodayHeroDisplay year={year} />
}

function TodayHeroDisplay({ year }: { year: number }) {
  const dangi = year + 2333
  const bulgi = year + 544
  const hwanggi = year + 660
  const minguo = year - 1911
  const reiwa = year - 2018  // 레이와 1년 = 2019
  const ganjji = ganjjiLabel(year)

  return (
    <div className={styles.todayHero}>
      <div className={styles.todayHead}>
        <span className={styles.todayLabel}>오늘은 무슨 해?</span>
        <span className={styles.todayYear}>{year}년 {ganjji.split(' · ')[0]}</span>
      </div>
      <div className={styles.todayGrid}>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">🌐</span> 서기 (AD)</span>
          <span className={styles.todayItemValue}>{year}년</span>
        </div>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">🇰🇷</span> 단기</span>
          <span className={styles.todayItemValue}>{dangi}년</span>
        </div>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">☸️</span> 불기</span>
          <span className={styles.todayItemValue}>{bulgi}년</span>
        </div>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">🇯🇵</span> 황기</span>
          <span className={styles.todayItemValue}>{hwanggi}년</span>
        </div>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">🇯🇵</span> 레이와</span>
          <span className={styles.todayItemValue}>{reiwa > 0 ? `${reiwa}년` : '—'}</span>
        </div>
        <div className={styles.todayItem}>
          <span className={styles.todayItemLabel}><span aria-hidden="true">🇹🇼</span> 민국 (대만)</span>
          <span className={styles.todayItemValue}>{minguo > 0 ? `${minguo}년` : '—'}</span>
        </div>
      </div>
      <p className={styles.todayGanjji}><span aria-hidden="true">{ANIMAL_EMOJI[ganjjiOf(year).b]}</span> {ganjji}</p>
    </div>
  )
}

// ─── Tab 1: 연호 → 서기 ─────────────────────────────────────────────────────

type EraType = 'korean' | 'joseon' | 'japanese' | 'chinese'
type E2AResult = { ad: number; ganjji: string } | { error: string } | null

const ERA_TYPE_LABELS: [EraType, string][] = [
  ['korean','한국 기년'], ['joseon','조선 왕'], ['japanese','일본 연호'], ['chinese','중국·기타'],
]

function EraToADTab() {
  const [eraType, setEraType] = useState<EraType>('korean')
  const [eraId,   setEraId]   = useState('dangi')
  const [kingIdx, setKingIdx] = useState(0)
  const [yearStr, setYearStr] = useState('')

  const currentEra  = ERAS.find(e => e.id === eraId)
  const currentKing = JOSEON_KINGS[kingIdx]

  const result = useMemo<E2AResult>(() => {
    // 정수만 허용 — parseInt는 '28.5'→28, '1e3'→1로 조용히 절사해 입력 에코와 결과가 어긋난다
    if (!/^\d{1,4}$/.test(yearStr.trim())) return null
    const y = parseInt(yearStr, 10)
    if (y < 1) return null

    if (eraType === 'joseon') {
      const maxYear = currentKing.endAD - currentKing.wonAD + 1
      if (y > maxYear)
        return { error: `${currentKing.name}의 기년은 ${maxYear}년까지입니다 (원년 ${currentKing.wonAD}년 · 재위 ${currentKing.accAD}~${currentKing.endAD})` }
      const ad = currentKing.wonAD + y - 1
      return { ad, ganjji: ganjjiLabel(ad) }
    }

    const era = currentEra
    if (!era) return null
    const ad = y + era.baseYear
    if (era.endAD !== undefined && ad > era.endAD)
      return { error: `${era.name}의 마지막 연도는 ${era.endAD - era.baseYear}년입니다 (${adDisplay(era.endAD)})` }
    return { ad, ganjji: ganjjiLabel(ad) }
  }, [eraType, eraId, kingIdx, yearStr, currentEra, currentKing])

  function changeEraType(t: EraType) {
    setEraType(t)
    setYearStr('')
    if (t !== 'joseon') {
      const first = ERAS_BY[t]?.[0]
      if (first) setEraId(first.id)
    }
  }

  const placeholder = eraType === 'joseon'
    ? `1 ~ ${currentKing.endAD - currentKing.wonAD + 1}`
    : currentEra ? `1 ~ ${currentEra.endAD ? currentEra.endAD - currentEra.baseYear : '현재'}` : ''

  const inputLabel = eraType === 'joseon'
    ? `${currentKing.name} 재위 년도`
    : currentEra ? `${currentEra.name} (${currentEra.hanja}) 년도` : '년도'

  // 개원·퇴위(즉위·전위)가 있던 해 — 연 단위 변환이라 월일에 따라 두 연호가 병존
  const isBoundaryYear = result !== null && !('error' in result) && (
    eraType === 'joseon'
      ? result.ad === currentKing.accAD || result.ad === currentKing.endAD
      : !!currentEra && (result.ad === currentEra.startAD || result.ad === currentEra.endAD)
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
            onChange={e => { setKingIdx(Number(e.target.value)); setYearStr('') }}>
            {JOSEON_KINGS.map((k, i) => (
              <option key={i} value={i}>{k.num}대 {k.name} (재위 {k.accAD}~{k.endAD})</option>
            ))}
          </select>
        </div>
      ) : (
        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="history-era-f2">연호</label>
          <select id="history-era-f2" className={styles.select} value={eraId}
            onChange={e => { setEraId(e.target.value); setYearStr('') }}>
            {(ERAS_BY[eraType] ?? []).map(e => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.hanja}) {e.endAD ? `${adShort(e.startAD)}~${e.endAD}` : `${adShort(e.startAD)}~`}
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
          value={yearStr} onChange={e => setYearStr(e.target.value)}
          placeholder={placeholder}
        />
      </div>

      {result && (
        'error' in result ? (
          <p className={styles.errorMsg} role="alert">{result.error}</p>
        ) : (
          <div className={`${styles.resultBox} ui-receipt`} role="status">
            <div className={styles.resultBig}><RollingNumber value={adDisplay(result.ad)} /></div>
            <div className={styles.resultSub}>{result.ganjji}</div>
            {eraType === 'joseon' && (
              <div className={styles.resultSub}>조선 {currentKing.num}대 {currentKing.name} {yearStr}년</div>
            )}
            {isBoundaryYear && (
              <p className={styles.mutedNote}>
                이 해는 연호(기년)가 바뀐 경계 연도입니다. 변환은 연 단위이므로 실제 월일에 따라
                이전·다음 연호가 함께 쓰였습니다.
              </p>
            )}
          </div>
        )
      )}
    </div>
  )
}

// ─── Tab 2: 서기 → 연호 ─────────────────────────────────────────────────────

function ADToEraTab() {
  const [yearStr, setYearStr] = useState('')
  const [bce,     setBce]     = useState(false)

  const adYear = useMemo<number | null>(() => {
    if (!/^\d{1,4}$/.test(yearStr.trim())) return null
    const y = parseInt(yearStr, 10)
    if (y < 1) return null
    return bce ? 1 - y : y
  }, [yearStr, bce])

  const matches = useMemo<{ label: string; value: string; group: string }[]>(() => {
    if (adYear === null) return []
    const y = adYear
    const res: { label: string; value: string; group: string }[] = []
    for (const era of ERAS) {
      const ey = y - era.baseYear
      if (ey >= 1 && y >= era.startAD && (era.endAD === undefined || y <= era.endAD))
        res.push({ label: `${era.name} (${era.hanja})`, value: `${ey}년`, group: era.group })
    }
    for (const king of JOSEON_KINGS) {
      if (y >= king.accAD && y <= king.endAD) {
        // 즉위년칭원이 아닌 왕은 즉위한 해가 기년 0 (= 즉위년) — 이듬해부터 원년
        const ky = y - king.wonAD + 1
        res.push({ label: `조선 ${king.num}대 ${king.name}`, value: ky >= 1 ? `${ky}년` : '즉위년', group: 'joseon' })
      }
    }
    return res
  }, [adYear])

  // 이 해에 개원·종료(즉위·전위)된 연호가 있으면 연 단위 변환 한계 안내
  const isBoundaryYear = adYear !== null && (
    ERAS.some(e => adYear === e.startAD || adYear === e.endAD) ||
    JOSEON_KINGS.some(k => adYear === k.accAD || adYear === k.endAD)
  )

  return (
    <div className={styles.section}>
      <div className={styles.bceRow}>
        <input
          type="text" inputMode="numeric" maxLength={4} className={styles.numInputWide}
          aria-label="서기 연도"
          value={yearStr} onChange={e => setYearStr(e.target.value)}
          placeholder="연도 입력 (예: 1446)"
        />
        <label className={`${styles.bceToggle}${bce ? ' ' + styles.bceActive : ''}`}>
          <input type="checkbox" checked={bce} onChange={e => setBce(e.target.checked)} />
          기원전
        </label>
      </div>

      {adYear !== null && (
        <div className={`${styles.resultBox} ui-receipt`} role="status">
          <div className={styles.resultBig}>{adDisplay(adYear)}</div>
          <div className={styles.resultSub}>{ganjjiLabel(adYear)}</div>
          {matches.length > 0 ? (
            <div className="tableScroll" style={{ marginTop: '14px' }}>
              <table className={styles.eraTable}>
                <thead>
                  <tr><th scope="col">연호</th><th scope="col">재위·기년</th><th scope="col">구분</th></tr>
                </thead>
                <tbody>
                  {matches.map((m, i) => (
                    <tr key={i}>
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
          {isBoundaryYear && matches.length > 0 && (
            <p className={styles.mutedNote}>
              이 해에 개원·종료된 연호가 있습니다. 변환은 연 단위이므로 실제 월일에 따라
              연호가 달라질 수 있습니다 (예: 1989년은 1월 7일까지 쇼와 64년, 1월 8일부터 헤이세이 원년).
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Tab 3: 간지 변환 ────────────────────────────────────────────────────────

function GanjjiTab() {
  const [stemIdx,   setStemIdx]   = useState(0)
  const [branchIdx, setBranchIdx] = useState(0)
  const curYear = new Date().getFullYear()

  const isValid = stemIdx % 2 === branchIdx % 2

  const recentYears = useMemo<number[]>(() => {
    if (!isValid) return []
    let cyclePos = -1
    for (let i = 0; i < 60; i++) {
      if (i % 10 === stemIdx && i % 12 === branchIdx) { cyclePos = i; break }
    }
    if (cyclePos < 0) return []
    const baseY = 4 + cyclePos
    const k = Math.floor((curYear - baseY) / 60)
    return Array.from({ length: 6 }, (_, j) => baseY + (k - 2 + j) * 60)
  }, [stemIdx, branchIdx, isValid, curYear])

  return (
    <div className={styles.section}>
      <div className={styles.ganjjiPicker}>
        <div className={styles.pickerCol}>
          <p className={styles.pickerTitle}>천간 (天干)</p>
          <div className={styles.stemGrid}>
            {STEMS_KR.map((s, i) => (
              <button key={i} type="button" aria-pressed={stemIdx === i}
                className={`${styles.pickerBtn}${stemIdx === i ? ' ' + styles.pickerActive : ''}`}
                onClick={() => setStemIdx(i)}>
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
              <button key={i} type="button" aria-pressed={branchIdx === i}
                className={`${styles.pickerBtn}${branchIdx === i ? ' ' + styles.pickerActive : ''}`}
                onClick={() => setBranchIdx(i)}>
                <span className={styles.pickerKr}>{b}</span>
                <span className={styles.pickerHj}>{BRANCHES_HJ[i]}</span>
                <span className={styles.pickerAnimal}>{ANIMALS[i]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {!isValid && (
        <p className={styles.errorMsg} role="alert">
          {STEMS_KR[stemIdx]}{BRANCHES_KR[branchIdx]} ({STEMS_HJ[stemIdx]}{BRANCHES_HJ[branchIdx]})는
          유효하지 않은 간지 조합입니다. 천간과 지지는 양음이 일치해야 합니다.
        </p>
      )}

      {isValid && recentYears.length > 0 && (
        <div className={`${styles.resultBox} ui-receipt`} role="status">
          <div className={styles.resultBig}>
            {STEMS_KR[stemIdx]}{BRANCHES_KR[branchIdx]}년 ({STEMS_HJ[stemIdx]}{BRANCHES_HJ[branchIdx]})
          </div>
          <div className={styles.resultSub}>{ANIMALS[branchIdx]}의 해 · 60년 주기</div>
          <div className={styles.yearList}>
            {recentYears.map(y => {
              const isCur    = y === curYear
              const isNext   = y > curYear && y <= curYear + 60
              return (
                <div key={y} className={`${styles.yearItem}${isCur ? ' ' + styles.yearCurrent : y > curYear ? ' ' + styles.yearFuture : ''}`}>
                  <span className={styles.yearNum}>{y > 0 ? y : `기원전 ${1 - y}`}</span>
                  {y > 0 && <span className={styles.yearSub}>{ganjjiLabel(y)}</span>}
                  {isCur  && <span className={styles.yearBadge}>올해</span>}
                  {isNext && !isCur && <span className={styles.yearBadgeNext}>다음</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Tab 4: 역사 연표 ────────────────────────────────────────────────────────

type Period = 'all' | 'ancient' | 'medieval' | 'joseon' | 'modern'
const PERIOD_LABELS: [Period, string][] = [
  // medieval 필터 범위는 669~1391 — 삼국시대(~668)는 ancient에 속하므로 '남북국·고려'
  ['all','전체'], ['ancient','고대 (~668)'], ['medieval','남북국·고려'], ['joseon','조선'], ['modern','근현대'],
]

function TimelineTab() {
  const [period,    setPeriod]    = useState<Period>('all')
  const [searchStr, setSearchStr] = useState('')

  const filtered = useMemo(() => {
    let list = EVENTS
    if (period === 'ancient')  list = list.filter(([y]) => y < 669)
    if (period === 'medieval') list = list.filter(([y]) => y >= 669 && y < 1392)
    if (period === 'joseon')   list = list.filter(([y]) => y >= 1392 && y < 1897)
    if (period === 'modern')   list = list.filter(([y]) => y >= 1897)
    if (searchStr.trim()) {
      const q = searchStr.trim()
      list = list.filter(([y, label]) => {
        const displayY = y > 0 ? String(y) : `기원전 ${1 - y}`
        return displayY.includes(q) || label.includes(q)
      })
    }
    return list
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
      <input
        type="text" className={styles.searchInput} aria-label="연도 또는 사건 검색"
        placeholder="연도 또는 사건 검색..."
        value={searchStr} onChange={e => setSearchStr(e.target.value)}
      />
      <div className={styles.timeline}>
        {filtered.map(([y, label]) => {
          const { s, b } = ganjjiOf(y)
          return (
            <div key={y} className={styles.timelineRow}>
              <div className={styles.timelineLeft}>
                <span className={styles.tlYear}>
                  {y > 0 ? y : y === 0 ? '기원전 1' : `기원전 ${1 - y}`}
                </span>
                {y > 0 && <span className={styles.tlGanjji}>{STEMS_KR[s]}{BRANCHES_KR[b]}</span>}
              </div>
              <div className={styles.timelineLine}><div className={styles.timelineDot} /></div>
              <div className={styles.tlLabel}>{label}</div>
            </div>
          )
        })}
        {filtered.length === 0 && <p className={styles.mutedNote}>검색 결과가 없습니다.</p>}
      </div>
    </div>
  )
}
