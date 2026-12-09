/* 이집트 상형문자 이름 변환기(2026-12-09) — 이름(한글·영문)을 고대 이집트 단자음 기호로 옮겨 적는 규칙·기호 표·배치·공유 값.
   화면(HieroglyphClient)·해설(page.tsx)·결과 미리보기(lib/shareRegistry)·미리보기 그림 글꼴(scripts/build-og-fonts.mts)이 같이 쓴다.
   ─ 뜻을 옮기는 번역이 아니라 소리를 옮겨 적는다. 역사적 바탕: 프톨레마이오스 왕조 때 이집트인은 그리스 이름(Ptolemaios·Kleopatra)을
     단자음 기호로 카르투슈 안에 적었다(로제타석·필레 오벨리스크 — 해독의 실마리). 이 도구의 규칙은 그 원리를 빌린 놀이용 규칙이다.
   ─ 기호와 코드 포인트: Unicode 이름(EGYPTIAN HIEROGLYPH G001 …)을 Python unicodedata(Unicode 15.1)로 하나씩 대조했다(2026-12-09).
     그림·옮겨 적기·요즘 읽는 소리: Wikipedia 'Transliteration of Ancient Egyptian' 단자음 표(읽는 소리는 Allen 2000, 2026-12-09 확인).
     누운 사자(E23)를 l로 쓰는 것: Wikipedia 'Egyptian hieroglyphs' 카르투슈 절의 클레오파트라(qljwꜣpdrꜣ.t = q:E23-i-V4-p:d:r-A-t:H8).
   ─ 글자 폭·상자(m): Noto Sans Egyptian Hieroglyphs Regular 2.002판(Google Fonts가 내려 주는 판 = npm @fontsource 5.3.1, SIL OFL 1.1)의
     hmtx·glyf 값(1000 단위, [폭, xMin, yMin, xMax, yMax], y는 기준선 위가 +). 배치(layoutCartouche)와 공유 그림 폭 계산에 쓴다.
   ─ 한글: 국어의 로마자 표기법(문화체육관광부고시 제2024-27호, 2024-05-23 시행)의 자음·모음 표를 바탕으로 — ㄱ·ㄷ·ㅂ은 모음 앞 g·d·b,
     ㄹ은 모음 앞 r·받침 l·ㄹㄹ은 ll, 이름은 소리가 바뀌는 대로 적지 않는다(제3장 제4항). 받침은 표준 발음법(표준어 규정 제2부,
     문화체육관광부고시 제2017-13호) 제8~11항의 대표음 7개(ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ)로 묶는다. 받침을 다음 글자로 넘기지 않고
     글자마다 따로 적는 것, 모음을 약한 자음 기호로 적는 것, ㅎ 받침을 t로 보는 것은 이 도구의 규칙이다(해설·화면에 밝힌다). */
import { pickParam, type ShareSpec } from '@/lib/shareSpec'

/* ── 기호 ─────────────────────────────────────────────── */

export type SignId =
  | 'G1' | 'M17' | 'M17A' | 'D36' | 'G43' | 'D58' | 'Q3' | 'I9' | 'G17' | 'N35' | 'D21'
  | 'O4' | 'V28' | 'Aa1' | 'F32' | 'O34' | 'S29' | 'N37' | 'N29' | 'V31' | 'W11' | 'X1' | 'V13' | 'D46' | 'I10'
  | 'E23' | 'A1' | 'B1' | 'V10' | 'V11A' | 'V11B'

export interface SignInfo {
  id: SignId
  /** 코드 포인트(U+13000~1342F) */
  cp: number
  /** 기호 글자 */
  ch: string
  /** 이집트학의 옮겨 적기(ꜣ ꞽ ꜥ ḥ ḫ ẖ š ṯ ḏ …) */
  tr: string
  /** 요즘 읽는 소리(Allen 2000) — 없으면 '' */
  say: string
  /** 그림 */
  ko: string
  /** [폭, xMin, yMin, xMax, yMax] — 글꼴 1000 단위 */
  m: readonly [number, number, number, number, number]
}

type Row = [SignId, number, string, string, string, readonly [number, number, number, number, number]]
const ROWS: Row[] = [
  // 단자음 — 'Transliteration of Ancient Egyptian' 표의 소리마다 대표 기호 하나(y 포함 25개), 표 순서
  ['G1', 0x1313f, 'ꜣ', 'a', '이집트대머리수리', [985, 49, 0, 937, 996]],
  ['M17', 0x131cb, 'ꞽ', 'i', '꽃 핀 갈대', [342, 49, 0, 293, 1001]],
  ['M17A', 0x131cc, 'y', 'y', '갈대 두 줄기', [654, 49, 0, 605, 1001]],
  ['D36', 0x1309d, 'ꜥ', 'a', '팔뚝', [1506, 49, 0, 1457, 580]],
  ['G43', 0x13171, 'w', 'w·u', '메추라기 새끼', [860, 49, -13, 811, 1002]],
  ['D58', 0x130c0, 'b', 'b', '종아리와 발', [897, 49, -293, 849, 1001]],
  ['Q3', 0x132aa, 'p', 'p', '갈대 돗자리·걸상', [402, 49, -24, 354, 345]],
  ['I9', 0x13191, 'f', 'f', '뿔 달린 독사', [1502, 47, -11, 1455, 383]],
  ['G17', 0x13153, 'm', 'm', '올빼미', [1116, 49, -18, 1067, 1001]],
  ['N35', 0x13216, 'n', 'n', '잔물결', [1197, 49, -81, 1148, 115]],
  ['D21', 0x1308b, 'r', 'r', '입', [1177, 49, -5, 1128, 281]],
  ['O4', 0x13254, 'h', 'h', '갈대 오두막', [1121, 49, -21, 1072, 846]],
  ['V28', 0x1339b, 'ḥ', 'h', '꼰 심지', [438, 49, -3, 389, 1001]],
  ['Aa1', 0x1340d, 'ḫ', 'kh', '체 또는 태반', [676, 49, -83, 627, 495]],
  ['F32', 0x13121, 'ẖ', 'kh', '짐승의 배와 꼬리', [1176, 49, 191, 1127, 465]],
  ['O34', 0x13283, 'z', 'z·s', '빗장', [1357, 49, -37, 1308, 146]],
  ['S29', 0x132f4, 's', 's', '접은 천', [418, 49, -244, 369, 1012]],
  ['N37', 0x13219, 'š', 'sh', '정원 연못', [1305, 49, -74, 1256, 305]],
  ['N29', 0x1320e, 'q', 'q', '모래 언덕 비탈', [722, 49, -78, 673, 528]],
  ['V31', 0x133a1, 'k', 'k', '손잡이 달린 바구니', [1079, 49, 269, 1030, 551]],
  ['W11', 0x133bc, 'g', 'g', '항아리 받침', [598, 49, 241, 549, 680]],
  ['X1', 0x133cf, 't', 't', '빵 덩이', [633, 49, 202, 584, 466]],
  ['V13', 0x1337f, 'ṯ', 'ch', '묶는 밧줄', [920, 49, 169, 871, 405]],
  ['D46', 0x130a7, 'd', 'd', '손', [1574, 49, 78, 1525, 603]],
  ['I10', 0x13193, 'ḏ', 'j', '코브라', [1070, 49, -10, 1021, 1002]],
  // 프톨레마이오스 시대 그리스 이름의 l(클레오파트라) — Unicode 이름표의 본디 소리값은 rw
  ['E23', 0x130ed, 'l', 'l', '누운 사자', [1360, 49, -4, 1311, 507]],
  // 한정사(읽지 않는 끝 기호) — Unicode 이름표: A001 'classifier human being', B001 'classifier female'
  ['A1', 0x13000, '', '', '앉은 남자', [898, 49, 0, 849, 1001]],
  ['B1', 0x13050, '', '', '앉은 여자', [677, 49, 0, 628, 1001]],
  // 카르투슈 — V10은 낱말 '이름'(rn), V11A·V11B는 글자로 쓰는 카르투슈의 시작·끝(복사 글자)
  ['V10', 0x13377, 'rn', '', '카르투슈(이름)', [938, 49, 187, 890, 606]],
  ['V11A', 0x13379, '', '', '카르투슈 시작', [602, 49, -260, 552, 967]],
  ['V11B', 0x1337a, '', '', '카르투슈 끝', [602, 50, -260, 553, 967]],
]

export const SIGNS: Record<SignId, SignInfo> = Object.fromEntries(
  ROWS.map(([id, cp, tr, say, ko, m]) => [id, { id, cp, ch: String.fromCodePoint(cp), tr, say, ko, m }]),
) as Record<SignId, SignInfo>

/** 코드 포인트 → 기호 */
const BY_CP = new Map<number, SignInfo>(ROWS.map(([id]) => [SIGNS[id].cp, SIGNS[id]]))

/** 해설 표 1의 순서 — 단자음 25칸(y 포함) + l(사자) */
export const UNILITERAL_ORDER: SignId[] = [
  'G1', 'M17', 'M17A', 'D36', 'G43', 'D58', 'Q3', 'I9', 'G17', 'N35', 'D21', 'O4', 'V28',
  'Aa1', 'F32', 'O34', 'S29', 'N37', 'N29', 'V31', 'W11', 'X1', 'V13', 'D46', 'I10', 'E23',
]

/** 웹 글꼴 — Google Fonts(OFL). 이 페이지에서만 받는다(HieroglyphClient). */
export const HIERO_FAMILY = 'Noto Sans Egyptian Hieroglyphs'
/** 이 도구가 그리는 기호 전부(화면·해설·공유 그림) — 웹 글꼴 부분 집합과 미리보기 그림 글꼴(assets/og-fonts)이 이 글자를 담는다 */
export const HIERO_GLYPHS = ROWS.map(([id]) => SIGNS[id].ch).join('')
/** 이집트학 옮겨 적기 글자 — ꜣ·ꞽ·ꜥ·ḥ·ḫ… 는 사이트 글꼴(IBM Plex Sans KR)에 없어 Noto Sans 부분 글꼴로 받는다.
    옮겨 적기 칸(.tr)의 평범한 로마자·점도 함께 담아 한 낱말('wꜣ', 'ꜣ.t') 안에서 글꼴이 섞이지 않게 한다 */
export const TRANSLIT_TEXT = 'ꜣꞽꜥḥḫẖšṯḏbdfghklmnpqrstwyz.·'
/** 두 글꼴을 한 번에(text= 부분 집합 — 몇 KB) */
export const HIERO_FONT_CSS_URL =
  `https://fonts.googleapis.com/css2?family=Noto+Sans+Egyptian+Hieroglyphs&family=Noto+Sans&display=swap&text=${encodeURIComponent(HIERO_GLYPHS + TRANSLIT_TEXT)}`

/** 상형문자가 든 글인지(공유 이미지가 글꼴을 고르는 데 쓴다) */
export const HAS_HIEROGLYPH = /[\u{13000}-\u{1345F}]/u

/* ── 한글 규칙 ─────────────────────────────────────────── */

type Map1 = readonly [string, readonly SignId[]]
const INITIAL_JAMO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const VOWEL_JAMO = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINAL_JAMO = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']

/** 첫소리 — 로마자 표기법의 모음 앞 글자. 쌍자음은 그 글자를 두 번(kk·tt·pp·ss·jj). ㅇ은 소리 없음 */
export const INITIAL: Record<string, Map1> = {
  'ㄱ': ['g', ['W11']], 'ㄲ': ['kk', ['V31', 'V31']], 'ㄴ': ['n', ['N35']], 'ㄷ': ['d', ['D46']], 'ㄸ': ['tt', ['X1', 'X1']],
  'ㄹ': ['r', ['D21']], 'ㅁ': ['m', ['G17']], 'ㅂ': ['b', ['D58']], 'ㅃ': ['pp', ['Q3', 'Q3']], 'ㅅ': ['s', ['S29']],
  'ㅆ': ['ss', ['S29', 'S29']], 'ㅇ': ['', []], 'ㅈ': ['j', ['I10']], 'ㅉ': ['jj', ['I10', 'I10']], 'ㅊ': ['ch', ['V13']],
  'ㅋ': ['k', ['V31']], 'ㅌ': ['t', ['X1']], 'ㅍ': ['p', ['Q3']], 'ㅎ': ['h', ['O4']],
}
/** ㄹ 받침 뒤의 ㄹ — 'ㄹㄹ'은 ll(로마자 표기법 제2장 제2항 붙임 2) */
const INITIAL_L_AFTER_L: Map1 = ['l', ['E23']]

/** 모음 — 소리값은 로마자 표기. 뼈대: ㅏ 대머리수리 · ㅓ 팔뚝 · ㅗㅜ 메추라기 · ㅣㅔㅐㅡ 갈대, 앞의 y는 갈대 두 줄기 · w는 메추라기 */
export const VOWEL: Record<string, Map1> = {
  'ㅏ': ['a', ['G1']], 'ㅐ': ['ae', ['M17']], 'ㅑ': ['ya', ['M17A', 'G1']], 'ㅒ': ['yae', ['M17A', 'M17']],
  'ㅓ': ['eo', ['D36']], 'ㅔ': ['e', ['M17']], 'ㅕ': ['yeo', ['M17A', 'D36']], 'ㅖ': ['ye', ['M17A', 'M17']],
  'ㅗ': ['o', ['G43']], 'ㅘ': ['wa', ['G43', 'G1']], 'ㅙ': ['wae', ['G43', 'M17']], 'ㅚ': ['oe', ['G43', 'M17']],
  'ㅛ': ['yo', ['M17A', 'G43']], 'ㅜ': ['u', ['G43']], 'ㅝ': ['wo', ['G43', 'D36']], 'ㅞ': ['we', ['G43', 'M17']],
  'ㅟ': ['wi', ['G43', 'M17']], 'ㅠ': ['yu', ['M17A', 'G43']], 'ㅡ': ['eu', ['M17']], 'ㅢ': ['ui', ['G43', 'M17']],
  'ㅣ': ['i', ['M17']],
}

/** 받침 대표음 7개(표준 발음법 제8~11항) — 묶음 이름, 소리, 기호, 받침 글자 */
export const CODA_GROUPS: readonly { key: string; sound: string; signs: readonly SignId[]; jamo: string }[] = [
  { key: 'ㄱ', sound: 'k', signs: ['V31'], jamo: 'ㄱㄲㅋㄳㄺ' },
  { key: 'ㄴ', sound: 'n', signs: ['N35'], jamo: 'ㄴㄵㄶ' },
  { key: 'ㄷ', sound: 't', signs: ['X1'], jamo: 'ㄷㅅㅆㅈㅊㅌㅎ' },
  { key: 'ㄹ', sound: 'l', signs: ['E23'], jamo: 'ㄹㄼㄽㄾㅀ' },
  { key: 'ㅁ', sound: 'm', signs: ['G17'], jamo: 'ㅁㄻ' },
  { key: 'ㅂ', sound: 'p', signs: ['Q3'], jamo: 'ㅂㅍㅄㄿ' },
  { key: 'ㅇ', sound: 'ng', signs: ['N35', 'W11'], jamo: 'ㅇ' },
]
const CODA: Record<string, Map1> = Object.fromEntries(
  CODA_GROUPS.flatMap(g => Array.from(g.jamo).map(j => [j, [g.sound, g.signs] as Map1])),
)

/* ── 영문 규칙 ─────────────────────────────────────────── */

/** 두 글자 소리(ch·sh·kh·ph·th) — 먼저 찾는다 */
export const LATIN_DIGRAPH: Record<string, Map1> = {
  ch: ['ch', ['V13']], sh: ['sh', ['N37']], kh: ['kh', ['Aa1']], ph: ['f', ['I9']], th: ['t', ['X1']],
}
/** 한 글자 — c는 e·i·y 앞에서 s, 그 밖에는 k. x는 k+s */
export const LATIN: Record<string, Map1> = {
  a: ['a', ['G1']], b: ['b', ['D58']], c: ['k', ['V31']], d: ['d', ['D46']], e: ['e', ['M17']], f: ['f', ['I9']],
  g: ['g', ['W11']], h: ['h', ['O4']], i: ['i', ['M17']], j: ['j', ['I10']], k: ['k', ['V31']], l: ['l', ['E23']],
  m: ['m', ['G17']], n: ['n', ['N35']], o: ['o', ['G43']], p: ['p', ['Q3']], q: ['q', ['N29']], r: ['r', ['D21']],
  s: ['s', ['S29']], t: ['t', ['X1']], u: ['u', ['G43']], v: ['v', ['I9']], w: ['w', ['G43']], x: ['ks', ['V31', 'S29']],
  y: ['y', ['M17A']], z: ['z', ['O34']],
}
const LATIN_SOFT_C: Map1 = ['s', ['S29']]

/* ── 변환 ─────────────────────────────────────────────── */

export type Role = 'onset' | 'vowel' | 'coda' | 'letter'
export interface Piece {
  /** 원래 글자 — 'ㄱ', 'ch' */
  src: string
  role: Role
  /** 로마자 소리 — 'g', 'ng', 'ya' ('' = 소리 없는 ㅇ) */
  sound: string
  signs: SignId[]
  /** ㄹ 받침 뒤의 ㄹ(ll) */
  ll?: boolean
}
export interface Unit {
  /** 한글 한 글자 또는 영문 한 낱말 */
  text: string
  /** 몇 번째 낱말(띄어쓰기·붙임표로 나눔) */
  word: number
  pieces: Piece[]
}
export interface Conversion {
  /** 정리한 이름(옮긴 글자 + 낱말 사이 한 칸) — 화면 제목·공유 링크 */
  name: string
  units: Unit[]
  /** 이름의 기호(한정사·카르투슈 끝 제외) */
  signs: SignId[]
  /** 소리 — 'gim·min·jun', 낱말 사이는 띄어 씀 */
  sound: string
  /** 옮기지 못하고 건너뛴 글자(숫자·기호·한자 등, 겹치지 않게) */
  skipped: string[]
}

/** 이름에 쓰는 글자 수 상한(입력칸·링크) */
export const NAME_MAX = 20
const HANGUL_FIRST = 0xac00
const HANGUL_LAST = 0xd7a3
/** 낱말 사이(띄어쓰기·붙임표·작은따옴표·마침표·가운뎃점) */
const SEP = /[\s\-'’‘`.·・_]/
/** 혼자 쓴 자모(입력 중 조합 글자) — 조용히 건너뛴다 */
const JAMO = /[ᄀ-ᇿㄱ-ㆎꥠ-꥿ힰ-퟿]/

/** 악센트 붙은 라틴 글자 → 기본 글자(é → e). 기본 글자 하나로 안 떨어지면 null */
function baseLatin(ch: string): string | null {
  if (/^[A-Za-z]$/.test(ch)) return ch
  if (!/[À-ɏ]/.test(ch)) return null
  const b = ch.normalize('NFD').replace(/\p{M}/gu, '')
  return /^[A-Za-z]$/.test(b) ? b : null
}

function latinPieces(word: string): Piece[] {
  const low = word.toLowerCase()
  const out: Piece[] = []
  for (let i = 0; i < low.length; i++) {
    const two = low.slice(i, i + 2)
    if (two.length === 2 && LATIN_DIGRAPH[two]) {
      const [sound, signs] = LATIN_DIGRAPH[two]
      out.push({ src: two, role: 'letter', sound, signs: [...signs] })
      i++
      continue
    }
    const c = low[i]
    const [sound, signs] = c === 'c' && /[eiy]/.test(low[i + 1] ?? '') ? LATIN_SOFT_C : LATIN[c]
    out.push({ src: c, role: 'letter', sound, signs: [...signs] })
  }
  return out
}

function hangulPieces(ch: string, afterL: boolean): { pieces: Piece[]; codaL: boolean } {
  const code = ch.codePointAt(0)! - HANGUL_FIRST
  const l = INITIAL_JAMO[Math.floor(code / 588)]
  const v = VOWEL_JAMO[Math.floor((code % 588) / 28)]
  const t = FINAL_JAMO[code % 28]
  const pieces: Piece[] = []
  if (l === 'ㄹ' && afterL) pieces.push({ src: l, role: 'onset', sound: INITIAL_L_AFTER_L[0], signs: [...INITIAL_L_AFTER_L[1]], ll: true })
  else pieces.push({ src: l, role: 'onset', sound: INITIAL[l][0], signs: [...INITIAL[l][1]] })
  pieces.push({ src: v, role: 'vowel', sound: VOWEL[v][0], signs: [...VOWEL[v][1]] })
  if (t) pieces.push({ src: t, role: 'coda', sound: CODA[t][0], signs: [...CODA[t][1]] })
  return { pieces, codaL: !!t && CODA[t][0] === 'l' }
}

/** 이름 → 기호. 한글은 글자마다(받침을 넘기지 않음), 영문은 낱말마다 왼쪽부터 */
export function convertName(raw: string): Conversion {
  const units: Unit[] = []
  const skipped: string[] = []
  const words: string[][] = [] // 낱말마다 정리한 글자
  const seps: string[] = [] // 낱말 앞의 나눔 글자(첫 낱말은 '')
  let word = -1
  let open = false // 지금 낱말이 열려 있는지
  let pendingSep: string | null = null // 낱말이 끝난 뒤 처음 만난 나눔 글자
  let latin = '' // 모으는 중인 영문
  let latinText = ''
  let afterL = false

  const flushLatin = () => {
    if (!latin) return
    units.push({ text: latinText, word, pieces: latinPieces(latin) })
    latin = ''
    latinText = ''
  }
  const startWord = () => {
    if (open) return
    word++
    words.push([])
    seps.push(word === 0 ? '' : pendingSep ?? ' ')
    pendingSep = null
    open = true
  }
  const endWord = () => { flushLatin(); open = false; afterL = false }

  for (const ch of raw) {
    const cp = ch.codePointAt(0)!
    if (SEP.test(ch)) {
      if (open || word >= 0) pendingSep ??= ch === '-' ? '-' : /['’‘`]/.test(ch) ? "'" : ' '
      endWord()
      continue
    }
    if (cp >= HANGUL_FIRST && cp <= HANGUL_LAST) {
      flushLatin()
      startWord()
      const { pieces, codaL } = hangulPieces(ch, afterL)
      units.push({ text: ch, word, pieces })
      words[word].push(ch)
      afterL = codaL
      continue
    }
    const b = baseLatin(ch)
    if (b) {
      startWord()
      latin += b
      latinText += b
      words[word].push(b)
      afterL = false
      continue
    }
    if (JAMO.test(ch)) continue
    if (!skipped.includes(ch)) skipped.push(ch)
  }
  endWord()

  const name = words.map((w, i) => seps[i] + w.join('')).join('')
  const signs = units.flatMap(u => u.pieces.flatMap(p => p.signs))
  const byWord = new Map<number, string[]>()
  for (const u of units) byWord.set(u.word, [...(byWord.get(u.word) ?? []), u.pieces.map(p => p.sound).join('')])
  const sound = [...byWord.values()].map(s => s.join('·')).join(' ')
  return { name, units, signs, sound, skipped }
}

/* ── 끝 기호(한정사)·카르투슈 ──────────────────────────── */

export type Det = 'none' | 'man' | 'woman'
export const DET_SIGN: Record<Exclude<Det, 'none'>, SignId> = { man: 'A1', woman: 'B1' }
export const DET_LABEL: Record<Det, string> = { none: '없음', man: '앉은 남자', woman: '앉은 여자' }

/** 그릴 기호 — 이름 + (한정사) */
export function nameSigns(signs: readonly SignId[], det: Det): SignId[] {
  return det === 'none' ? [...signs] : [...signs, DET_SIGN[det]]
}

/** 복사·공유 글자 — 카르투슈를 두르면 시작(𓍹)·끝(𓍺) 기호로 감싼다 */
export function glyphText(ids: readonly SignId[], cartouche: boolean): string {
  const body = ids.map(id => SIGNS[id].ch).join('')
  return cartouche ? SIGNS.V11A.ch + body + SIGNS.V11B.ch : body
}

/** 한 줄로 늘어놓은 글자의 폭(em) — 글꼴 hmtx */
export function emWidth(text: string): number {
  let w = 0
  for (const ch of text) w += (BY_CP.get(ch.codePointAt(0)!)?.m[0] ?? 1000) / 1000
  return w
}

/* ── 카르투슈 배치 ─────────────────────────────────────
   이집트 글씨처럼 낮고 넓은 기호(물결·입·빵·손…)는 두세 개를 위아래로 쌓아 한 칸(사각형)에 넣는다 — 읽는 순서는 위 → 아래.
   가로쓰기: 칸을 왼쪽에서 오른쪽으로(요즘 책의 방향, 기호는 글의 시작 쪽인 왼쪽을 본다), 묶음 줄은 오른쪽 끝에 세로로.
   세로쓰기: 위에서 아래로, 좁은 기호 둘은 한 줄에 나란히, 묶음 줄은 아래 끝에 가로로.
   단위는 em(글꼴 크기 1), 좌표는 SVG처럼 아래가 +. 글자 원점(x, y)은 기준선 왼쪽 — 상자(box)가 그 기호의 실제 잉크 자리다. */

export interface PlacedSign {
  id: SignId
  /** 글자 원점 x(em) */
  x: number
  /** 기준선 y(em) */
  y: number
  /** 글자 크기(em) */
  s: number
  /** 잉크 상자 [왼, 위, 오른, 아래](em) */
  box: [number, number, number, number]
}
export interface CartoucheLayout {
  w: number
  h: number
  signs: PlacedSign[]
  ring: { x: number; y: number; w: number; h: number; r: number } | null
  tie: { x1: number; y1: number; x2: number; y2: number } | null
}

const CELL = 1 // 한 칸 높이
const COL_GAP = 0.12
const STACK_GAP = 0.08
const MAX_W = 1.25 // 가로쓰기 기호 폭 상한
const LOW_H = 0.62 // 이보다 낮으면 쌓을 수 있는 기호
const COL_W = 1.3 // 세로쓰기 줄 폭
const ROW_GAP = 0.1
const PAIR_W = 0.62 // 세로쓰기에서 나란히 놓을 수 있는 폭
const PAIR_GAP = 0.08
export const RING_STROKE = 0.07
export const TIE_STROKE = 0.12
const MARGIN = 0.06

interface Box { id: SignId; s: number; w: number; h: number }

function sized(id: SignId, maxW: number): Box {
  const [, x0, y0, x1, y1] = SIGNS[id].m
  const w0 = (x1 - x0) / 1000
  const h0 = (y1 - y0) / 1000
  const s = Math.min(1, CELL / h0, maxW / w0)
  return { id, s, w: w0 * s, h: h0 * s }
}

function place(b: Box, left: number, top: number): PlacedSign {
  const [, x0, , , y1] = SIGNS[b.id].m
  return { id: b.id, s: b.s, x: left - (x0 / 1000) * b.s, y: top + (y1 / 1000) * b.s, box: [left, top, left + b.w, top + b.h] }
}

function shift(p: PlacedSign, dx: number, dy: number): PlacedSign {
  return { ...p, x: p.x + dx, y: p.y + dy, box: [p.box[0] + dx, p.box[1] + dy, p.box[2] + dx, p.box[3] + dy] }
}

export function layoutCartouche(ids: readonly SignId[], o: { vertical: boolean; cartouche: boolean }): CartoucheLayout {
  const placed: PlacedSign[] = []
  let cw: number // 기호 묶음 폭
  let chh: number // 기호 묶음 높이
  if (!o.vertical) {
    const cols: Box[][] = []
    for (const id of ids) {
      const b = sized(id, MAX_W)
      const cur = cols[cols.length - 1]
      const used = cur ? cur.reduce((a, c) => a + c.h + STACK_GAP, 0) : 0
      if (cur && b.h <= LOW_H && cur.length < 3 && cur.every(c => c.h <= LOW_H) && used + b.h <= CELL) cur.push(b)
      else cols.push([b])
    }
    let x = 0
    for (const col of cols) {
      const w = Math.max(...col.map(c => c.w))
      const sh = col.reduce((a, c) => a + c.h, 0) + STACK_GAP * (col.length - 1)
      let y = (CELL - sh) / 2
      for (const c of col) { placed.push(place(c, x + (w - c.w) / 2, y)); y += c.h + STACK_GAP }
      x += w + COL_GAP
    }
    cw = Math.max(0, x - COL_GAP)
    chh = CELL
  } else {
    const rows: Box[][] = []
    for (const id of ids) {
      const b = sized(id, COL_W)
      const cur = rows[rows.length - 1]
      if (cur && cur.length === 1 && cur[0].w <= PAIR_W && b.w <= PAIR_W && cur[0].w + b.w + PAIR_GAP <= COL_W) cur.push(b)
      else rows.push([b])
    }
    let y = 0
    for (const row of rows) {
      const rh = Math.max(...row.map(r => r.h))
      const rw = row.reduce((a, r) => a + r.w, 0) + PAIR_GAP * (row.length - 1)
      let x = (COL_W - rw) / 2
      for (const r of row) { placed.push(place(r, x, y + (rh - r.h) / 2)); x += r.w + PAIR_GAP }
      y += rh + ROW_GAP
    }
    cw = COL_W
    chh = Math.max(0, y - ROW_GAP)
  }

  if (!o.cartouche) {
    const pad = 0.12
    return { w: cw + pad * 2, h: chh + pad * 2, signs: placed.map(p => shift(p, pad, pad)), ring: null, tie: null }
  }

  const edge = MARGIN + RING_STROKE / 2
  if (!o.vertical) {
    const padY = 0.2
    const ringH = chh + padY * 2
    const ringW = Math.max(cw + 0.4 * 2, ringH + 0.3)
    const ring = { x: edge, y: edge, w: ringW, h: ringH, r: ringH / 2 }
    const tieX = ring.x + ringW + TIE_STROKE / 2
    return {
      w: tieX + TIE_STROKE / 2 + MARGIN,
      h: ring.y + ringH + RING_STROKE / 2 + MARGIN,
      signs: placed.map(p => shift(p, ring.x + (ringW - cw) / 2, ring.y + padY)),
      ring,
      tie: { x1: tieX, y1: ring.y, x2: tieX, y2: ring.y + ringH },
    }
  }
  const padX = 0.2
  const ringW = cw + padX * 2
  const ringH = Math.max(chh + 0.45 * 2, ringW + 0.3)
  const ring = { x: edge, y: edge, w: ringW, h: ringH, r: ringW / 2 }
  const tieY = ring.y + ringH + TIE_STROKE / 2
  return {
    w: ring.x + ringW + RING_STROKE / 2 + MARGIN,
    h: tieY + TIE_STROKE / 2 + MARGIN,
    signs: placed.map(p => shift(p, ring.x + padX, ring.y + (ringH - chh) / 2)),
    ring,
    tie: { x1: ring.x, y1: tieY, x2: ring.x + ringW, y2: tieY },
  }
}

/* ── 기호 풀이(화면) ────────────────────────────────────── */

export interface LegendRow {
  id: SignId
  /** 이 이름에서 이 기호가 된 글자들 — 'ㅁ', '받침 ㅁ', 'ㅑ' */
  from: string[]
}

/** 쓴 기호마다 어떤 글자에서 왔는지(처음 나온 순서) */
export function legendRows(units: readonly Unit[]): LegendRow[] {
  const rows = new Map<SignId, string[]>()
  for (const u of units) {
    for (const p of u.pieces) {
      const label = p.role === 'coda' ? `받침 ${p.src}` : p.ll ? `ㄹ(ㄹ 뒤)` : p.src
      for (const id of p.signs) {
        const from = rows.get(id) ?? []
        if (!from.includes(label)) from.push(label)
        rows.set(id, from)
      }
    }
  }
  return [...rows].map(([id, from]) => ({ id, from }))
}

/** 옮겨 적기 + 읽는 소리 — 'ꜣ(a)', 'n' */
export function signSound(id: SignId): string {
  const s = SIGNS[id]
  if (!s.tr) return ''
  return s.say && s.say !== s.tr ? `${s.tr}(${s.say})` : s.tr
}

/* ── 해설 표(빌드 때 계산) ──────────────────────────────── */

/** 이 기호를 이 도구가 어디에 쓰는지 — '한글 ㅏ·ㅑ·ㅘ · 영문 a' */
export function signUse(id: SignId): string {
  const ko = new Set<string>()
  for (const [j, [, s]] of Object.entries(INITIAL)) if (s.includes(id)) ko.add(j)
  if (INITIAL_L_AFTER_L[1].includes(id)) ko.add('ㄹ(ㄹ 뒤)')
  for (const [j, [, s]] of Object.entries(VOWEL)) if (s.includes(id)) ko.add(j)
  for (const g of CODA_GROUPS) if (g.signs.includes(id)) ko.add(`받침 ${g.key}`)
  const en = new Set<string>()
  for (const [l, [, s]] of Object.entries(LATIN)) if (s.includes(id)) en.add(l)
  if (LATIN_SOFT_C[1].includes(id)) en.add('c(e·i·y 앞)')
  for (const [l, [, s]] of Object.entries(LATIN_DIGRAPH)) if (s.includes(id)) en.add(l)
  const parts = [ko.size ? `한글 ${[...ko].join('·')}` : '', en.size ? `영문 ${[...en].join('·')}` : ''].filter(Boolean)
  return parts.length ? parts.join(' / ') : '쓰지 않음'
}

/** 표 2 — 자음 19개: 첫소리 로마자·기호, 받침이 될 때 대표음·기호(쌍자음 ㄸ·ㅃ·ㅉ은 받침에 오지 않는다) */
export function consonantRows(): { jamo: string; sound: string; signs: SignId[]; coda: { sound: string; signs: SignId[] } | null }[] {
  return Array.from(INITIAL_JAMO).map(j => ({
    jamo: j,
    sound: INITIAL[j][0],
    signs: [...INITIAL[j][1]],
    coda: CODA[j] ? { sound: CODA[j][0], signs: [...CODA[j][1]] } : null,
  }))
}

/** 표 3 — 모음 21개 */
export function vowelRows(): { jamo: string; sound: string; signs: SignId[] }[] {
  return Array.from(VOWEL_JAMO).map(j => ({ jamo: j, sound: VOWEL[j][0], signs: [...VOWEL[j][1]] }))
}

/* ── 결과 공유(카카오톡 미리보기·이미지·링크) ──────────────
   링크: ?n=이름(한글·영문, 낱말 사이 한 칸·붙임표·작은따옴표, 20자까지) &d=m|f(끝 기호) &c=0(카르투슈 빼기) &o=v(세로쓰기).
   카드의 큰 값은 상형문자 글자(복사 글자와 같다) — 공유 이미지·미리보기 그림이 한 줄에 그릴 수 있는 폭(SHARE_MAX_EM)까지만 공유한다. */

export interface HieroShareInput { name: string; det: Det; cartouche: boolean; vertical: boolean }

/** 공유 이미지(1080px 카드 안쪽 808px)·미리보기 그림(안쪽 865px, 최소 52px)이 상형문자를 한 줄로 그릴 수 있는 폭 */
export const SHARE_MAX_EM = 16
const SHARE_NAME = /^[가-힣A-Za-z]+(?:[ '\-][가-힣A-Za-z]+)*$/

export function isShareName(n: string): boolean {
  return n.length > 0 && n.length <= NAME_MAX && SHARE_NAME.test(n)
}

export function hieroglyphShareInput(p: URLSearchParams): HieroShareInput | null {
  const n = p.get('n')
  if (n === null || !isShareName(n)) return null
  const d = pickParam(p, 'd', ['m', 'f'] as const)
  return { name: n, det: d === 'm' ? 'man' : d === 'f' ? 'woman' : 'none', cartouche: p.get('c') !== '0', vertical: p.get('o') === 'v' }
}

export const TOOL_NAME = '이집트 상형문자 이름 변환기'

export function hieroglyphShare(i: HieroShareInput): ShareSpec | null {
  if (!isShareName(i.name)) return null
  const conv = convertName(i.name)
  if (conv.name !== i.name || conv.signs.length === 0) return null
  const ids = nameSigns(conv.signs, i.det)
  const value = glyphText(ids, i.cartouche)
  if (emWidth(value) > SHARE_MAX_EM) return null
  const label = `이집트 상형문자로 쓴 ‘${conv.name}’`
  return {
    card: {
      tool: TOOL_NAME,
      context: `소리로 옮긴 이름 · ${i.cartouche ? '카르투슈 안에' : '카르투슈 없이'}`,
      label,
      value,
      lines: [
        { label: '소리', value: conv.sound },
        { label: '기호', value: `${ids.length}개` },
        { label: '끝 기호', value: DET_LABEL[i.det] },
      ],
      basis: '가디너 단자음 기호로 소리만 옮겨 적음 · 번역 아님',
    },
    params: { n: conv.name, d: i.det === 'man' ? 'm' : i.det === 'woman' ? 'f' : undefined, c: i.cartouche ? undefined : '0', o: i.vertical ? 'v' : undefined },
    text: label,
  }
}

/* ── 예시 ─────────────────────────────────────────────── */

/** 빈 칸일 때 보여 주는 예시(서식의 이름 자리에 흔히 쓰는 이름) */
export const EXAMPLE_NAME = '홍길동'
/** 입력칸 아래 예시 칩 — ㅇ·ㄹ 받침, 소리 없는 ㅇ·ㅓ·ㅕ, 역사 속 카르투슈 */
export const EXAMPLES = ['홍길동', '이서연', 'Cleopatra'] as const
