/* 연호·연대 변환기 — 연호·조선 왕 기년·역사 사건 자료와 계산
   ─ HistoryEraClient(변환기)·page(가이드 표)·tests/golden/historyEra.test.mts가 같이 쓴다(조선 왕 표가 두 벌이던 것을 하나로, 2026-12).
   ─ 연도는 천문학식: 0년 = 기원전 1년, 기원전 N년 = 1 − N. 화면에 보일 때만 '기원전 N년'으로 바꾼다.
   ─ 간지 이름은 lib/krLunar(간지 단일 소스). 여기 간지는 서기 해에 붙인다 — 띠·간지가 실제로 바뀌는 날은 설날(사주는 입춘)이라
     연초~설날 전날 사이는 화면에서 따로 안내한다. */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import { STEMS_HANGUL, STEMS_HANJA, BRANCHES_HANGUL, BRANCHES_HANJA, ZODIAC_ANIMALS } from '@/lib/krLunar'
import { intParam, type ShareSpec } from '@/lib/shareSpec'
import { todayStr } from '@/lib/date'

export const STEMS_KR = STEMS_HANGUL
export const STEMS_HJ = STEMS_HANJA
export const BRANCHES_KR = BRANCHES_HANGUL
export const BRANCHES_HJ = BRANCHES_HANJA
export const ANIMALS = ZODIAC_ANIMALS

/* ── 간지 ── 서기 4년 = 갑자년. 천문학식 연도를 넣어야 기원전도 맞는다(기원전 2333년 = −2332 = 무진년) */
export function ganjjiOf(y: number): { s: number; b: number } {
  return { s: (((y - 4) % 10) + 10) % 10, b: (((y - 4) % 12) + 12) % 12 }
}
/** '병오' */
export function ganjjiName(y: number): string {
  const { s, b } = ganjjiOf(y)
  return `${STEMS_KR[s]}${BRANCHES_KR[b]}`
}
/** '병오년 (丙午) · 말의 해' */
export function ganjjiLabel(y: number): string {
  const { s, b } = ganjjiOf(y)
  return `${STEMS_KR[s]}${BRANCHES_KR[b]}년 (${STEMS_HJ[s]}${BRANCHES_HJ[b]}) · ${ANIMALS[b]}의 해`
}

/* ── 연도 표기 ── */
export function adDisplay(y: number): string {
  if (y > 0) return `서기 ${y}년`
  return `기원전 ${1 - y}년`
}
/** select 옵션 등 짧은 표기 */
export function adShort(y: number): string {
  return y > 0 ? String(y) : `기원전 ${1 - y}`
}

/* ── 연호·기년 ──
   baseYear: 서기(천문학식) = 연호년 + baseYear. startAD·endAD: 그 연호를 쓴 첫·마지막 해(개원·폐지한 해는 두 연호가 함께 있다).
   epoch: 개원·퇴위가 없는 기원 연도(단기·불기·황기) — '연호가 바뀐 경계 연도' 안내를 붙이지 않는다. */
export type EraGroup = 'korean' | 'japanese' | 'chinese'
export interface Era {
  id: string
  /** 짧은 이름 — 결과 제목·공식에 쓴다 */
  name: string
  hanja: string
  group: EraGroup
  baseYear: number
  startAD: number
  endAD?: number
  /** 이름 뒤 괄호 설명(선택 목록·결과 표) */
  note?: string
  epoch?: boolean
}

export const ERAS: Era[] = [
  // 단기 = 서기 + 2333(단기 1년 = 기원전 2333년, 동국통감의 무진년) · 불기 = 서기 + 544(한국 불교 기준, 2026년 = 불기 2570)
  { id: 'dangi', name: '단기', hanja: '檀紀', group: 'korean', baseYear: -2333, startAD: -2332, epoch: true },
  { id: 'bulgi', name: '불기', hanja: '佛紀', group: 'korean', baseYear: -544, startAD: -543, epoch: true },
  // 건양: 을미개혁으로 양력을 쓰면서 개원(1896-01-01 = 건양 원년) — 1897년 8월 광무 개원까지. 건양 2년 = 1897
  //   (한국민족문화대백과사전 '건양' E0002006 · '광무' E0037005. 양력 음력 변환기 가이드의 '양력 1896년 1월 1일(건양 원년)'과 같다)
  { id: 'geonyang', name: '건양', hanja: '建陽', group: 'korean', baseYear: 1895, startAD: 1896, endAD: 1897 },
  // 광무·융희: 대한제국 연호 — 개원한 해가 원년 (광무 1897·융희 1907). 융희 4년 = 1910 경술국치.
  { id: 'gwangmu', name: '광무', hanja: '光武', group: 'korean', baseYear: 1896, startAD: 1897, endAD: 1907 },
  { id: 'yunghui', name: '융희', hanja: '隆熙', group: 'korean', baseYear: 1906, startAD: 1907, endAD: 1910 },
  // 대한민국 임시정부 기년: 대한민국 1년 = 1919. 정부 수립 뒤 관보 제1호(1948-09-01)도 '대한민국 30년'(1918 + 30 = 1948),
  //   1948-09-25 「연호에 관한 법률」로 단기를 공용 연호로 삼았다(가이드 '한국 주요 역사 사건 20선'·'어떤 기년법을 쓰나'와 같은 근거)
  { id: 'imjeong', name: '대한민국', hanja: '大韓民國', group: 'korean', baseYear: 1918, startAD: 1919, endAD: 1948, note: '임시정부 기년' },
  { id: 'meiji', name: '메이지', hanja: '明治', group: 'japanese', baseYear: 1867, startAD: 1868, endAD: 1912 },
  { id: 'taisho', name: '다이쇼', hanja: '大正', group: 'japanese', baseYear: 1911, startAD: 1912, endAD: 1926 },
  { id: 'showa', name: '쇼와', hanja: '昭和', group: 'japanese', baseYear: 1925, startAD: 1926, endAD: 1989 },
  { id: 'heisei', name: '헤이세이', hanja: '平成', group: 'japanese', baseYear: 1988, startAD: 1989, endAD: 2019 },
  { id: 'reiwa', name: '레이와', hanja: '令和', group: 'japanese', baseYear: 2018, startAD: 2019 },
  // 황기(皇紀): 일본 기년(진무천황 즉위 기원전 660년) — 일본 연호 목록이 메이지부터 열리게 맨 뒤
  { id: 'hwanggi', name: '황기', hanja: '皇紀', group: 'japanese', baseYear: -660, startAD: -659, epoch: true },
  { id: 'hongwu', name: '홍무', hanja: '洪武', group: 'chinese', baseYear: 1367, startAD: 1368, endAD: 1398 },
  { id: 'yongle', name: '영락', hanja: '永樂', group: 'chinese', baseYear: 1402, startAD: 1403, endAD: 1424 },
  { id: 'kangxi', name: '강희', hanja: '康熙', group: 'chinese', baseYear: 1661, startAD: 1662, endAD: 1722 },
  { id: 'qianlong', name: '건륭', hanja: '乾隆', group: 'chinese', baseYear: 1735, startAD: 1736, endAD: 1795 },
  { id: 'guangxu', name: '광서', hanja: '光緖', group: 'chinese', baseYear: 1874, startAD: 1875, endAD: 1908 },
  // 선통은 3년(1911)까지만 실재 — 퇴위 조서(1912-02-12)가 음력 선통 3년 12월이라 '선통 4년'은 개원된 적 없음
  { id: 'xuantong', name: '선통', hanja: '宣統', group: 'chinese', baseYear: 1908, startAD: 1909, endAD: 1911 },
  // 민국은 대만(중화민국)에서 현행 사용 (2026 = 민국 115년) — 대륙은 1949년 이후 서기만 사용
  { id: 'minguo', name: '민국', hanja: '民國', group: 'chinese', baseYear: 1911, startAD: 1912, note: '대만 현행' },
]

/** '대한민국 (임시정부 기년)' — 이름 + 괄호 설명 */
export const eraFullName = (e: Era): string => (e.note ? `${e.name} (${e.note})` : e.name)

/** 연호 n년 → 서기. 그 연호의 마지막 해를 넘으면 null */
export function eraToAD(era: Era, n: number): number | null {
  const ad = n + era.baseYear
  return n >= 1 && (era.endAD === undefined || ad <= era.endAD) ? ad : null
}

/* ── 조선 왕 기년 ──
   accAD: 즉위 연도(표시용 재위 시작) · wonAD: 실록 기년 원년(재위 1년 — 계산용) · endAD: 마지막 기년 · event: 가이드 표의 주요 사건.
   조선 실록 기년은 원칙적으로 유년칭원법(즉위 이듬해 = 원년)이라 대부분 wonAD = accAD + 1.
   예외(즉위한 해가 곧 원년): 태조(개국)·세조·중종·인조(찬탈·반정) — 실록 연대목록에 즉위년 항목 없이 1년부터 시작.
   순종은 실록 기년(원년 1908)과 융희 연호 기년(원년 1907)이 갈리는데, 통용 표기 '순종 4년 = 1910 경술국치'가
   융희 기년이므로 융희(1907)를 채택하고 이름에 명시(alias). 전 왕 sillok.history.go.kr 연대목록 대조 (2026-07). */
export interface King { num: number; name: string; alias?: string; accAD: number; wonAD: number; endAD: number; event: string }

export const JOSEON_KINGS: King[] = [
  { num: 1, name: '태조', accAD: 1392, wonAD: 1392, endAD: 1398, event: '조선 건국' }, // 개국년칭원
  { num: 2, name: '정종', accAD: 1398, wonAD: 1399, endAD: 1400, event: '' },
  { num: 3, name: '태종', accAD: 1400, wonAD: 1401, endAD: 1418, event: '한양 재천도' },
  { num: 4, name: '세종', accAD: 1418, wonAD: 1419, endAD: 1450, event: '훈민정음 반포 (1446)' }, // 세종 28년 = 1446
  { num: 5, name: '문종', accAD: 1450, wonAD: 1451, endAD: 1452, event: '' },
  { num: 6, name: '단종', accAD: 1452, wonAD: 1453, endAD: 1455, event: '계유정난 (1453)' }, // 계유정난 1453 = 단종 1년
  { num: 7, name: '세조', accAD: 1455, wonAD: 1455, endAD: 1468, event: '경국대전 편찬 착수' }, // 즉위년칭원
  { num: 8, name: '예종', accAD: 1468, wonAD: 1469, endAD: 1469, event: '' },
  { num: 9, name: '성종', accAD: 1469, wonAD: 1470, endAD: 1494, event: '경국대전 완성 (1485)' }, // 성종 16년 = 1485
  { num: 10, name: '연산군', accAD: 1494, wonAD: 1495, endAD: 1506, event: '갑자사화 (1504)' }, // 연산 10년 = 1504
  { num: 11, name: '중종', accAD: 1506, wonAD: 1506, endAD: 1544, event: '조광조 개혁' }, // 즉위년칭원(반정) — 기묘사화 1519 = 중종 14년
  { num: 12, name: '인종', accAD: 1544, wonAD: 1545, endAD: 1545, event: '' },
  { num: 13, name: '명종', accAD: 1545, wonAD: 1546, endAD: 1567, event: '을사사화 (1545 즉위년)' },
  { num: 14, name: '선조', accAD: 1567, wonAD: 1568, endAD: 1608, event: '임진왜란 (1592)' }, // 선조 25년 = 1592
  { num: 15, name: '광해군', accAD: 1608, wonAD: 1609, endAD: 1623, event: '중립 외교 정책' },
  { num: 16, name: '인조', accAD: 1623, wonAD: 1623, endAD: 1649, event: '병자호란 (1636)' }, // 즉위년칭원(반정) — 병자호란 1636 = 인조 14년
  { num: 17, name: '효종', accAD: 1649, wonAD: 1650, endAD: 1659, event: '북벌 운동' },
  { num: 18, name: '현종', accAD: 1659, wonAD: 1660, endAD: 1674, event: '예송논쟁' },
  { num: 19, name: '숙종', accAD: 1674, wonAD: 1675, endAD: 1720, event: '대동법 확대' },
  { num: 20, name: '경종', accAD: 1720, wonAD: 1721, endAD: 1724, event: '' },
  { num: 21, name: '영조', accAD: 1724, wonAD: 1725, endAD: 1776, event: '탕평책·균역법 (1750)' }, // 영조 26년 = 1750, 52년 = 1776
  { num: 22, name: '정조', accAD: 1776, wonAD: 1777, endAD: 1800, event: '규장각 설립·수원 화성' },
  { num: 23, name: '순조', accAD: 1800, wonAD: 1801, endAD: 1834, event: '신유박해 (1801)' }, // 신유박해 1801 = 순조 1년
  { num: 24, name: '헌종', accAD: 1834, wonAD: 1835, endAD: 1849, event: '' },
  { num: 25, name: '철종', accAD: 1849, wonAD: 1850, endAD: 1863, event: '' },
  { num: 26, name: '고종', accAD: 1863, wonAD: 1864, endAD: 1907, event: '대한제국 선포 (1897)' }, // 고종 13년 = 1876, 31년 = 1894
  { num: 27, name: '순종', alias: '융희', accAD: 1907, wonAD: 1907, endAD: 1910, event: '경술국치 (1910) — 융희 기년' },
]

/** '순종(융희)' */
export const kingName = (k: King): string => (k.alias ? `${k.name}(${k.alias})` : k.name)
/** 왕 n년 → 서기. 마지막 기년을 넘으면 null */
export function kingToAD(k: King, n: number): number | null {
  return n >= 1 && n <= k.endAD - k.wonAD + 1 ? k.wonAD + n - 1 : null
}

/* ── 서기 → 그해의 연호 ── */
export interface EraMatch {
  /** 결과 표 왼쪽 칸 — '대한민국 (임시정부 기년) (大韓民國)'·'조선 14대 선조' */
  label: string
  /** 결과 제목에 쓰는 짧은 표기 — '광무 2년'·'선조 25년'·'문종 즉위년' */
  short: string
  /** '25년'·'즉위년' */
  value: string
  group: EraGroup | 'joseon'
  epoch: boolean
}

export function erasOfYear(y: number): EraMatch[] {
  const res: EraMatch[] = []
  for (const era of ERAS) {
    const ey = y - era.baseYear
    if (ey >= 1 && y >= era.startAD && (era.endAD === undefined || y <= era.endAD))
      res.push({ label: `${eraFullName(era)} (${era.hanja})`, short: `${era.name} ${ey}년`, value: `${ey}년`, group: era.group, epoch: !!era.epoch })
  }
  for (const k of JOSEON_KINGS) {
    if (y >= k.accAD && y <= k.endAD) {
      // 즉위년칭원이 아닌 왕은 즉위한 해가 기년 0(= 즉위년) — 이듬해부터 원년
      const ky = y - k.wonAD + 1
      const value = ky >= 1 ? `${ky}년` : '즉위년'
      res.push({ label: `조선 ${k.num}대 ${kingName(k)}`, short: `${k.name} ${value}`, value, group: 'joseon', epoch: false })
    }
  }
  return res
}

/** 서기 → 결과 제목: 조선 왕 기년 → 한국 연호(건양·광무·융희·임시정부) → 단기, 끝에 그해 간지.
 *  1592 → '선조 25년 · 임진년', 1450 → '세종 32년 · 문종 즉위년 · 경오년', 2026 → '단기 4359년 · 병오년'.
 *  끝을 '· ○○년'으로 맺어 보관함·레일이 '년'을 단위로 떼어 '25 년'처럼 띄우지 않는다(components/resultProbe의 단위 6자). */
export function eraHeadline(y: number, matches: EraMatch[] = erasOfYear(y)): string {
  const kings = matches.filter((m) => m.group === 'joseon').map((m) => m.short)
  const korean = matches.filter((m) => m.group === 'korean' && !m.epoch).map((m) => m.short)
  const dangi = matches.find((m) => m.group === 'korean' && m.epoch)
  const lead = kings.length ? kings : korean.length ? korean : dangi ? [dangi.short] : []
  return [...lead, `${ganjjiName(y)}년`].join(' · ')
}

/** 이 해에 연호가 바뀌었는지(개원·폐지, 즉위·전위) — 기원 연도(단기·불기·황기)는 빼고 */
export function isEraBoundary(y: number): boolean {
  return ERAS.some((e) => !e.epoch && (y === e.startAD || y === e.endAD))
    || JOSEON_KINGS.some((k) => y === k.accAD || y === k.endAD)
}

/* ── 역사 사건(연표 탭) — 천문학식 연도 ── */
export const EVENTS: [number, string][] = [
  [-2332, '고조선 건국 (단군왕검)'],
  [-193, '위만조선 건국'], // 기원전 194년 (천문학적 -193)
  [-107, '고조선 멸망·한사군 설치'],
  [-56, '신라 건국 (박혁거세)'],
  [-36, '고구려 건국 (주몽)'],
  [-17, '백제 건국 (온조)'],
  [42, '가야 건국 (김수로왕)'],
  [313, '낙랑군 멸망 (고구려)'],
  [372, '고구려 불교 전래·태학 설립'],
  [384, '백제 불교 전래'],
  [391, '광개토대왕 즉위 (영락 원년)'], // 광개토왕릉비 기준 신묘년
  [427, '고구려 평양 천도'],
  [475, '백제 한성 함락 (장수왕)'],
  [527, '신라 불교 공인'],
  [562, '대가야 멸망'],
  [612, '살수대첩 (을지문덕)'],
  [645, '안시성 전투 (고구려·당)'],
  [660, '백제 멸망'],
  [668, '고구려 멸망'],
  [676, '신라 삼국통일'],
  [698, '발해 건국 (대조영)'],
  [900, '후백제 건국 (견훤, 완산주)'], // 892는 거병(무진주), 국호 선포는 900
  [901, '후고구려 건국 (궁예)'],
  [918, '고려 건국 (왕건)'],
  [926, '발해 멸망'],
  [935, '신라 멸망 (경순왕 항복)'],
  [936, '후삼국 통일'],
  [958, '과거제 도입 (광종)'],
  [993, '거란 1차 침입·서희 담판'],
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

/* ── 연표 검색 ── '6.25'·'6-25'·'6 25'도 '6·25'로 찾고, 흔한 다른 이름(한국전쟁·삼일운동)은 연표의 이름으로 바꿔 찾는다.
   구분 기호가 든 검색어('3·1')는 사건 이름에서만 찾는다 — 기호를 지운 '31'이 1231년 같은 연도에 걸리지 않게. */
export const normSearch = (t: string): string => t.replace(/[\s.·ㆍ・\-_]/g, '').toLowerCase()
const SEARCH_ALIAS: Record<string, string> = { 한국전쟁: '6·25', 삼일운동: '3·1', '31운동': '3·1' }
export function searchEvents(list: [number, string][], query: string): [number, string][] {
  const raw = query.trim()
  if (!raw) return list
  const target = SEARCH_ALIAS[normSearch(raw)] ?? raw
  const q = normSearch(target)
  if (!q) return list
  const byYear = !/[.·ㆍ・\-_]/.test(target)
  return list.filter(([y, label]) =>
    (byYear && normSearch(y > 0 ? String(y) : `기원전 ${1 - y}`).includes(q)) || normSearch(label).includes(q))
}

/* ─── 결과 공유(2026-12, lib/shareSpec) — 연호→서기·서기→연호 탭 ───
   링크 ?tab=era2ad&e=dangi&y=4359 · ?tab=era2ad&k=4&y=28(조선 4대 세종 28년) · ?tab=ad2era&y=1592 · ?tab=ad2era&y=57&bce=1.
   tab은 useInitialTab이 읽고, 나머지는 각 탭이 마운트 뒤 읽는다(useUrlParams). 카드에는 한자를 넣지 않는다(미리보기 글꼴). */
export type HistoryEraShareInput =
  | { tab: 'era2ad'; eraId: string; y: number }
  | { tab: 'era2ad'; kingNum: number; y: number }
  | { tab: 'ad2era'; y: number; bce: boolean }

const YEAR_MAX = 9999

export function historyEraShareInput(p: URLSearchParams): HistoryEraShareInput | null {
  const tab = p.get('tab')
  const y = intParam(p, 'y', 1, YEAR_MAX)
  if (y === null) return null
  if (tab === 'ad2era') return { tab, y, bce: p.get('bce') === '1' }
  if (tab !== 'era2ad') return null
  const k = intParam(p, 'k', 1, JOSEON_KINGS.length)
  if (k !== null) {
    const king = JOSEON_KINGS.find(x => x.num === k)
    return king && kingToAD(king, y) !== null ? { tab, kingNum: k, y } : null
  }
  const era = ERAS.find(x => x.id === p.get('e'))
  return era && eraToAD(era, y) !== null ? { tab, eraId: era.id, y } : null
}

export function historyEraShare(i: HistoryEraShareInput): ShareSpec | null {
  if (i.tab === 'ad2era') {
    const ad = i.bce ? 1 - i.y : i.y
    const matches = erasOfYear(ad)
    const { b } = ganjjiOf(ad)
    // 표의 연호 줄 2개 — 조선 왕 → 한국 연호 → 단기 → 일본 → 중국 → 불기 순으로 고르고, 끝의 한자 괄호는 뺀다
    // ('대한민국 (임시정부 기년) (大韓民國)' → '대한민국 (임시정부 기년)') + 간지 줄
    const rank = (m: EraMatch) =>
      m.group === 'joseon' ? 0 : m.group === 'korean' && !m.epoch ? 1 : m.short.startsWith('단기 ') ? 2
        : m.group === 'japanese' ? 3 : m.group === 'chinese' ? 4 : 5
    const lines = [...matches].sort((a, b) => rank(a) - rank(b)).slice(0, 2)
      .map(m => ({ label: m.label.replace(/\s*\([^)]*[\u3400-\u9fff][^)]*\)$/u, ''), value: m.value }))
    lines.push({ label: '간지·띠', value: `${ganjjiName(ad)}년 · ${ANIMALS[b]}띠` })
    return {
      card: {
        tool: '연호·연대 변환기',
        context: adDisplay(ad),
        label: matches.length > 0 ? '그해의 연호·기년' : '그해의 간지',
        value: eraHeadline(ad, matches),
        lines,
        basis: '연 단위 변환 · 연호가 바뀐 해는 월일에 따라 다를 수 있음',
      },
      params: { tab: 'ad2era', y: i.y, bce: i.bce ? 1 : undefined },
      text: `${adDisplay(ad)}은 ${eraHeadline(ad, matches)}`,
    }
  }
  let ad: number | null
  let from: string
  let params: ShareSpec['params']
  let reign: string | null = null
  if ('kingNum' in i) {
    const king = JOSEON_KINGS.find(x => x.num === i.kingNum)
    if (!king) return null
    ad = kingToAD(king, i.y)
    from = `조선 ${king.name} ${i.y}년`
    reign = `${king.num}대 ${kingName(king)} · 재위 ${king.accAD}~${king.endAD}`
    params = { tab: 'era2ad', k: king.num, y: i.y }
  } else {
    const era = ERAS.find(x => x.id === i.eraId)
    if (!era) return null
    ad = eraToAD(era, i.y)
    from = `${eraFullName(era)} ${i.y}년`
    params = { tab: 'era2ad', e: era.id, y: i.y }
  }
  if (ad === null) return null
  const { b } = ganjjiOf(ad)
  const lines = [
    { label: '간지', value: `${ganjjiName(ad)}년` },
    { label: '띠', value: `${ANIMALS[b]}띠` },
  ]
  if (reign) lines.push({ label: '조선', value: reign })
  return {
    card: {
      tool: '연호·연대 변환기',
      context: from,
      label: '서기로는',
      value: adDisplay(ad),
      lines,
      basis: '연 단위 변환 · 연호가 바뀐 해는 월일에 따라 다를 수 있음',
    },
    params,
    text: `${from}은 ${adDisplay(ad)} (${ganjjiName(ad)}년)`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
/** today(YYYY-MM-DD, 빌드 날짜)의 해 — 연도를 밝혀 적는다 */
export function historyEraQuickAnswer(today: string = todayStr()): QuickAnswerSpec {
  const y = Number(today.slice(0, 4))
  const era = (id: string) => {
    const e = ERAS.find(x => x.id === id)
    if (!e) throw new Error(`historyEraQuickAnswer: ${id} 없음`)
    return e
  }
  const dangi = era('dangi'), bulgi = era('bulgi'), reiwa = era('reiwa')
  const d = `단기 ${y - dangi.baseYear}년`
  const { b } = ganjjiOf(y)
  return {
    q: `${y}년은 단기·불기로 몇 년일까?`,
    a: `${y}년은 ${d}, 불기 ${y - bulgi.baseYear}년이고 간지로는 ${ganjjiName(y)}년(${ANIMALS[b]}의 해)이에요. 일본 연호로는 ${reiwa.name} ${y - reiwa.baseYear}년입니다.`,
    em: d,
    short: `${y}년 = ${d} · ${ganjjiName(y)}년`,
    note: `단기 = 서기 + ${-dangi.baseYear} · 불기 = 서기 + ${-bulgi.baseYear}(한국 불교 기준)`,
  }
}
