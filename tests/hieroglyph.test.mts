/* 이집트 상형문자 이름 변환기(2026-12-09) — 기호 표·한글/영문 규칙·카르투슈 배치·공유 값 검산
   ─ 기호: 코드 포인트가 유니코드 이름표(NamesList 19.0.0 'EGYPTIAN HIEROGLYPH G001' …)의 그 가디너 번호인지,
     미리보기 그림 글꼴(assets/og-fonts 부분 글꼴)이 모든 기호를 담고 글자 폭이 배치 표(m)와 같은지
     — 기호를 바꾸면 여기서 멈춘다 → npx tsx scripts/build-og-fonts.mts 로 부분 글꼴을 다시 만든다
   ─ 한글: 11,172자 모두 기호가 되고(건너뜀 없음) 단자음 기호만 쓰는지, 첫소리 19·모음 21이 국어의 로마자 표기법 표(제2장)와 같은지,
     받침 27개가 표준 발음법 제8~11항의 대표음(ㅎ·ㄶ·ㅀ은 이 도구의 약속)인지, ㄹ 받침 뒤 ㄹ은 ll인지
   ─ 영문: 두 글자 소리(ch·sh·kh·ph·th), c(e·i·y 앞 s), x(k+s), 악센트, 낱말 나눔(띄어쓰기·붙임표·작은따옴표)
   ─ 배치: 이름 × 가로/세로 × 카르투슈 있음/없음에서 기호가 겹치지 않고 그림 안·테 안에 있으며 읽는 순서대로 놓이는지, 묶음 줄이 끝에 있는지
   ─ 공유: 링크 검증, 링크 → 결과 → 링크가 같은지, 한 줄에 못 그리는 긴 이름은 공유하지 않는지(미리보기 그림 최소 글자 크기에서도 한 줄) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readFont } from '../lib/fontTables'
import { OG_FONT_DIR, OG_FONT_FILES } from '../lib/toolOgCard'
import { RESULT_VALUE_SIZE, resultValueLayout } from '../lib/resultOgCard'
import { shareQuery } from '../lib/shareSpec'
import { allTools } from '../lib/tools'
import {
  SIGNS, UNILITERAL_ORDER, HIERO_GLYPHS, TRANSLIT_TEXT, HIERO_FONT_CSS_URL, HIERO_FAMILY, CODA_GROUPS, NAME_MAX,
  SHARE_MAX_EM, EXAMPLES, EXAMPLE_NAME, TOOL_NAME, RING_STROKE, TIE_STROKE, DET_SIGN,
  convertName, nameSigns, glyphText, emWidth, layoutCartouche, legendRows, signUse, signSound,
  consonantRows, vowelRows, isShareName, hieroglyphShareInput, hieroglyphShare,
  type SignId, type Det, type CartoucheLayout,
} from '../app/tools/art/hieroglyph/hieroglyphData'

const root = new URL('../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')
const ids = (name: string) => convertName(name).signs

/* ── 기호 ─────────────────────────────────────────────── */

test('기호 31개 — 코드 포인트가 유니코드 이름표의 그 가디너 번호(NamesList 19.0.0)', () => {
  const NAMES: Record<SignId, [number, string]> = {
    G1: [0x1313f, 'G001'], M17: [0x131cb, 'M017'], M17A: [0x131cc, 'M017A'], D36: [0x1309d, 'D036'], G43: [0x13171, 'G043'],
    D58: [0x130c0, 'D058'], Q3: [0x132aa, 'Q003'], I9: [0x13191, 'I009'], G17: [0x13153, 'G017'], N35: [0x13216, 'N035'],
    D21: [0x1308b, 'D021'], O4: [0x13254, 'O004'], V28: [0x1339b, 'V028'], Aa1: [0x1340d, 'AA001'], F32: [0x13121, 'F032'],
    O34: [0x13283, 'O034'], S29: [0x132f4, 'S029'], N37: [0x13219, 'N037'], N29: [0x1320e, 'N029'], V31: [0x133a1, 'V031'],
    W11: [0x133bc, 'W011'], X1: [0x133cf, 'X001'], V13: [0x1337f, 'V013'], D46: [0x130a7, 'D046'], I10: [0x13193, 'I010'],
    E23: [0x130ed, 'E023'], A1: [0x13000, 'A001'], B1: [0x13050, 'B001'], V10: [0x13377, 'V010'], V11A: [0x13379, 'V011A'], V11B: [0x1337a, 'V011B'],
  }
  assert.deepEqual(Object.keys(SIGNS).sort(), Object.keys(NAMES).sort())
  for (const [id, [cp, gardiner]] of Object.entries(NAMES) as [SignId, [number, string]][]) {
    const g = SIGNS[id]
    assert.equal(g.cp, cp, `${id}(${gardiner})`)
    assert.equal(g.ch, String.fromCodePoint(cp))
    // 가디너 번호 표기: G001 → G1, AA001 → Aa1, M017A → M17A
    assert.equal(gardiner.replace(/^AA/, 'Aa').replace(/(\D)0+(\d)/, '$1$2'), id)
  }
  const chars = Array.from(HIERO_GLYPHS)
  assert.equal(chars.length, 31)
  assert.equal(new Set(chars).size, 31, '기호 글자가 겹친다')
  for (const ch of chars) assert.ok(ch.codePointAt(0)! >= 0x13000 && ch.codePointAt(0)! <= 0x1342f, ch)
  // 표 1: 단자음 25칸(y 포함) + 누운 사자(l)
  assert.equal(UNILITERAL_ORDER.length, 26)
  assert.equal(new Set(UNILITERAL_ORDER).size, 26)
  assert.deepEqual(UNILITERAL_ORDER.map(id => SIGNS[id].tr).join(' '), 'ꜣ ꞽ y ꜥ w b p f m n r h ḥ ḫ ẖ z s š q k g t ṯ d ḏ l')
})

test('미리보기 그림 글꼴(부분 글꼴)이 모든 기호를 담고, 글자 폭이 배치 표와 같다', () => {
  const entry = OG_FONT_FILES.find(f => f.name === 'Egyptian')
  assert.ok(entry, 'lib/toolOgCard OG_FONT_FILES에 상형문자 글꼴이 없다')
  const font = readFont(readFileSync(`${OG_FONT_DIR}/${entry.file}`))
  const missing = Array.from(HIERO_GLYPHS).filter(ch => !font.codePoints.has(ch.codePointAt(0)!))
  assert.deepEqual(missing, [], '기호를 바꿨다면 npx tsx scripts/build-og-fonts.mts')
  for (const g of Object.values(SIGNS)) assert.equal(Math.round(font.advance(g.cp)! * 1000), g.m[0], `${g.id} 폭`)
  // 라이선스 전문을 함께 둔다
  assert.match(read('assets/og-fonts/OFL-NotoSansEgyptianHieroglyphs.txt'), /SIL OPEN FONT LICENSE Version 1\.1/)
})

test('웹 글꼴 주소 — 두 글꼴(상형문자·옮겨 적기)을 이 도구가 쓰는 글자만 받는다', () => {
  const u = new URL(HIERO_FONT_CSS_URL)
  assert.equal(u.origin, 'https://fonts.googleapis.com')
  assert.deepEqual(u.searchParams.getAll('family'), [HIERO_FAMILY, 'Noto Sans'])
  assert.equal(u.searchParams.get('display'), 'swap')
  assert.equal(u.searchParams.get('text'), HIERO_GLYPHS + TRANSLIT_TEXT)
  // 옮겨 적기 칸(.tr)에 쓰는 글자는 모두 Noto Sans 부분 글꼴에 — 한 낱말 안에서 글꼴이 섞이지 않게
  const tr = new Set(Array.from(TRANSLIT_TEXT))
  for (const g of Object.values(SIGNS)) for (const ch of g.tr) assert.ok(tr.has(ch), `${g.id} ${ch}`)
  const page = read('app/tools/art/hieroglyph/page.tsx')
  const spans = [
    ...page.matchAll(/className=\{s\.tr\}>([^<{]*)</g), // 해설 문단
    ...page.matchAll(/class="\$\{s\.tr\}">([^<]*)</g), // 자주 묻는 질문(HTML 조각)
    ...page.matchAll(/ tr: '([^']*)'/g), // 표 2 역사 속 옮겨 적기
  ].map(m => m[1])
  assert.ok(spans.length >= 8)
  for (const t of spans) for (const ch of t) if (ch !== ' ') assert.ok(tr.has(ch), `해설의 옮겨 적기 '${t}'의 ${ch}`)
})

/* ── 한글 ─────────────────────────────────────────────── */

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINALS = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const syl = (l: number, v: number, t: number) => String.fromCodePoint(0xac00 + l * 588 + v * 28 + t)

test('한글 11,172자 — 모두 기호가 되고(건너뜀 없음) 단자음 기호만 쓴다', () => {
  const allowed = new Set<SignId>(UNILITERAL_ORDER)
  const used = new Set<SignId>()
  for (let cp = 0xac00; cp <= 0xd7a3; cp++) {
    const ch = String.fromCodePoint(cp)
    const c = convertName(ch)
    assert.equal(c.name, ch)
    assert.deepEqual(c.skipped, [])
    assert.equal(c.units.length, 1)
    assert.ok(c.signs.length >= 1 && c.signs.length <= 6, ch) // 가장 긴 것: 꿩 = ㄲ(2) + ㅝ(2) + 받침 ㅇ(2)
    assert.match(c.sound, /^[a-z]+$/, ch)
    for (const id of c.signs) { assert.ok(allowed.has(id), `${ch} → ${id}`); used.add(id) }
  }
  // 한글이 쓰지 않는 단자음: ḥ(꼰 심지)·ẖ(짐승의 배)는 표 1에만, ḫ·š·q·z·f는 영문 kh·sh·q·z·f·v·ph에서만
  assert.deepEqual([...allowed].filter(id => !used.has(id)).sort(), ['Aa1', 'F32', 'I9', 'N29', 'N37', 'O34', 'V28'])
})

test('첫소리 19 · 모음 21 — 국어의 로마자 표기법 제2장 표의 소리값(모음 앞 ㄱ·ㄷ·ㅂ·ㄹ은 g·d·b·r)', () => {
  // 제2장 제1항 모음, 제2항 자음(모음 앞) — 문화체육관광부고시 제2024-27호
  const RR_V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
  const RR_C = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
  assert.deepEqual(vowelRows().map(r => r.sound), RR_V)
  assert.deepEqual(consonantRows().map(r => r.sound), RR_C)
  for (let v = 0; v < 21; v++) assert.equal(convertName(syl(11, v, 0)).sound, RR_V[v], `ㅇ+${VOWELS[v]}`)
  for (let l = 0; l < 19; l++) assert.equal(convertName(syl(l, 0, 0)).sound, `${RR_C[l]}a`, `${INITIALS[l]}+ㅏ`)
  // 쌍자음은 같은 기호 두 번, 첫소리 ㅇ은 기호 없음
  for (const [j, one] of [['ㄲ', 'V31'], ['ㄸ', 'X1'], ['ㅃ', 'Q3'], ['ㅆ', 'S29'], ['ㅉ', 'I10']] as const) {
    assert.deepEqual(consonantRows().find(r => r.jamo === j)!.signs, [one, one], j)
  }
  assert.deepEqual(consonantRows().find(r => r.jamo === 'ㅇ')!.signs, [])
  assert.deepEqual(ids('이'), ['M17'])
  assert.deepEqual(ids('아'), ['G1'])
  // 로마자 표기법 제3장 제4항의 인명 예시 — 글자마다 따로 적어도 같은 소리(이름의 음운 변화는 반영하지 않는다)
  for (const [n, rr] of [['민용하', 'min·yong·ha'], ['송나리', 'song·na·ri'], ['한복남', 'han·bok·nam'], ['홍빛나', 'hong·bit·na']]) {
    assert.equal(convertName(n).sound, rr, n)
  }
})

test('받침 27개 — 표준 발음법 제8~11항의 대표음 7개(ㅎ·ㄶ·ㅀ은 이 도구의 약속: t·n·l)', () => {
  const REP: Record<string, string> = {
    'ㄱ': 'k', 'ㄲ': 'k', 'ㅋ': 'k', 'ㄳ': 'k', 'ㄺ': 'k', // 제9·10·11항
    'ㄴ': 'n', 'ㄵ': 'n', 'ㄶ': 'n',
    'ㄷ': 't', 'ㅅ': 't', 'ㅆ': 't', 'ㅈ': 't', 'ㅊ': 't', 'ㅌ': 't', 'ㅎ': 't',
    'ㄹ': 'l', 'ㄼ': 'l', 'ㄽ': 'l', 'ㄾ': 'l', 'ㅀ': 'l',
    'ㅁ': 'm', 'ㄻ': 'm',
    'ㅂ': 'p', 'ㅍ': 'p', 'ㅄ': 'p', 'ㄿ': 'p',
    'ㅇ': 'ng',
  }
  assert.equal(Object.keys(REP).length, 27)
  for (let t = 1; t < 28; t++) assert.equal(convertName(syl(0, 0, t)).sound, `ga${REP[FINALS[t]]}`, `가+${FINALS[t]}`)
  assert.equal(CODA_GROUPS.length, 7)
  assert.equal(CODA_GROUPS.map(g => g.jamo).join('').length, 27)
  assert.deepEqual(convertName('강').signs, ['W11', 'G1', 'N35', 'W11'], '받침 ㅇ = 잔물결 + 항아리 받침')
  // 받침을 다음 글자로 넘기지 않는다(소리가 바뀌는 대로 적지 않음 — 로마자 표기법 제3장 제4항처럼)
  assert.equal(convertName('선량').sound, 'seon·ryang')
  assert.equal(convertName('백암').sound, 'baek·am')
})

test('ㄹ — 첫소리 r(입), 받침 l(누운 사자), ㄹ 받침 뒤 ㄹ은 ll(로마자 표기법 제2장 제2항 붙임 2)', () => {
  assert.equal(convertName('홍길동').sound, 'hong·gil·dong')
  assert.deepEqual(ids('홍길동'), ['O4', 'G43', 'N35', 'W11', 'W11', 'M17', 'E23', 'D46', 'G43', 'N35', 'W11'])
  assert.equal(convertName('달래').sound, 'dal·lae')
  assert.deepEqual(ids('달래'), ['D46', 'G1', 'E23', 'E23', 'M17'])
  assert.equal(convertName('울릉').sound, 'ul·leung')
  assert.equal(convertName('칠곡').sound, 'chil·gok')
  assert.equal(convertName('라라').sound, 'ra·ra')
  // 낱말이 바뀌면 ll이 아니다
  assert.equal(convertName('달 래').sound, 'dal rae')
  // 겹받침 ㄼ(대표음 l) 뒤도 ll
  assert.equal(convertName('여덟라').sound, 'yeo·deol·la')
})

test('모음 — y가 붙으면 갈대 두 줄기, w가 붙으면 메추라기 새끼를 먼저', () => {
  for (const r of vowelRows()) {
    if (r.sound.startsWith('y')) assert.equal(r.signs[0], 'M17A', r.jamo)
    if (r.sound.startsWith('w')) assert.equal(r.signs[0], 'G43', r.jamo)
    assert.ok(r.signs.length >= 1 && r.signs.length <= 2)
  }
  assert.deepEqual(ids('이서연'), ['M17', 'S29', 'D36', 'M17A', 'D36', 'N35'])
  assert.equal(convertName('이서연').sound, 'i·seo·yeon')
  assert.equal(convertName('빠찌꼬').sound, 'ppa·jji·kko')
})

/* ── 영문·나눔·건너뜀 ───────────────────────────────────── */

test('영문 — 두 글자 소리·c·x·악센트, 대소문자 무시', () => {
  const cases: [string, string, SignId[]][] = [
    ['Cleopatra', 'kleopatra', ['V31', 'E23', 'M17', 'G43', 'Q3', 'G1', 'X1', 'D21', 'G1']],
    ['CLEOPATRA', 'kleopatra', ['V31', 'E23', 'M17', 'G43', 'Q3', 'G1', 'X1', 'D21', 'G1']],
    ['Cecil', 'sesil', ['S29', 'M17', 'S29', 'M17', 'E23']],
    ['Philip', 'filip', ['I9', 'M17', 'E23', 'M17', 'Q3']],
    ['Thomas', 'tomas', ['X1', 'G43', 'G17', 'G1', 'S29']],
    ['Shawn', 'shawn', ['N37', 'G1', 'G43', 'N35']],
    ['Khan', 'khan', ['Aa1', 'G1', 'N35']],
    ['Chloe', 'chloe', ['V13', 'E23', 'G43', 'M17']],
    ['Max', 'maks', ['G17', 'G1', 'V31', 'S29']],
    ['Quinn', 'quinn', ['N29', 'G43', 'M17', 'N35', 'N35']],
    ['Zoe', 'zoe', ['O34', 'G43', 'M17']],
    ['Yves', 'yves', ['M17A', 'I9', 'M17', 'S29']],
  ]
  for (const [n, sound, signs] of cases) {
    const c = convertName(n)
    assert.equal(c.sound, sound, n)
    assert.deepEqual(c.signs, signs, n)
    assert.deepEqual(c.skipped, [], n)
  }
  const jose = convertName('José')
  assert.equal(jose.name, 'Jose')
  assert.equal(jose.sound, 'jose')
  assert.equal(convertName('Zoë').name, 'Zoe')
})

test('낱말 나눔 — 띄어쓰기·붙임표·작은따옴표·가운뎃점, 앞뒤·겹친 빈칸은 정리', () => {
  const cases: [string, string, string][] = [
    ['  홍  길동 ', '홍 길동', 'hong gil·dong'],
    ["O'Brien", "O'Brien", 'o brien'],
    ['O’Brien', "O'Brien", 'o brien'],
    ['Jean-Luc', 'Jean-Luc', 'jean luk'],
    ['홍·길동', '홍 길동', 'hong gil·dong'],
    ['Mary.Ann', 'Mary Ann', 'mary ann'],
    ['-홍-', '홍', 'hong'],
    ['Elizabeth Taylor', 'Elizabeth Taylor', 'elizabet taylor'],
  ]
  for (const [raw, name, sound] of cases) {
    const c = convertName(raw)
    assert.equal(c.name, name, raw)
    assert.equal(c.sound, sound, raw)
  }
  // 한글과 영문이 붙어 있으면 한 낱말
  assert.equal(convertName('Kim민준').name, 'Kim민준')
})

test('숫자·기호·한자는 건너뛰고 알린다, 혼자 쓴 자모(입력 중)는 조용히 건너뛴다', () => {
  assert.deepEqual(convertName('김민준!!').skipped, ['!'])
  assert.equal(convertName('김민준!').name, '김민준')
  const hanja = convertName('金민준')
  assert.equal(hanja.name, '민준')
  assert.deepEqual(hanja.skipped, ['金'])
  assert.deepEqual(convertName('1234').skipped, ['1', '2', '3', '4'])
  assert.deepEqual(convertName('1234').signs, [])
  for (const jamo of ['ㄱ', '홍ㄱ', 'ㅎㅇ']) assert.deepEqual(convertName(jamo).skipped, [], jamo)
  assert.equal(convertName('ㄱ').name, '')
  assert.equal(convertName('홍ㄱ').name, '홍')
  assert.deepEqual(convertName('').signs, [])
})

/* ── 끝 기호·복사 글자·폭 ────────────────────────────────── */

test('끝 기호(한정사)·복사 글자(카르투슈 시작·끝 기호)·글자 폭', () => {
  const base = ids('홍길동')
  assert.deepEqual(nameSigns(base, 'none'), base)
  assert.deepEqual(nameSigns(base, 'man'), [...base, 'A1'])
  assert.deepEqual(nameSigns(base, 'woman'), [...base, 'B1'])
  assert.deepEqual(DET_SIGN, { man: 'A1', woman: 'B1' })
  const plain = glyphText(base, false)
  assert.equal(plain, base.map(id => SIGNS[id].ch).join(''))
  assert.equal(glyphText(base, true), SIGNS.V11A.ch + plain + SIGNS.V11B.ch)
  assert.equal(glyphText(base, true), '𓍹𓉔𓅱𓈖𓎼𓎼𓇋𓃭𓂧𓅱𓈖𓎼𓍺')
  const w = base.reduce((a, id) => a + SIGNS[id].m[0] / 1000, 0)
  assert.ok(Math.abs(emWidth(plain) - w) < 1e-9)
  assert.equal(emWidth('a'), 1, '모르는 글자는 1em')
})

/* ── 카르투슈 배치 ────────────────────────────────────── */

const LAYOUT_NAMES = [
  '이', '김', '홍길동', '이서연', '달래', '선량', '빠찌꼬', '황보찬혁', '남궁민수', '제갈공명', '닭삶읊값앉', '꿩꿩꿩',
  'Cleopatra', 'Max', 'Philip', "O'Brien", 'Jean-Luc', 'Elizabeth Taylor', 'Maximilian Alexander',
  '가나다라마바사아자차카타파하가나다라마바',
]
const EPS = 1e-9
const overlap = (a: number[], b: number[]) => a[0] < b[2] - EPS && b[0] < a[2] - EPS && a[1] < b[3] - EPS && b[1] < a[3] - EPS

/** 점이 둥근 테(트랙 모양) 안쪽(선 두께의 안쪽 가장자리)에 있는지 */
function insideRing(L: CartoucheLayout, x: number, y: number): boolean {
  const r = L.ring!
  const inner = r.r - RING_STROKE / 2
  if (r.w >= r.h) {
    const cx = Math.min(Math.max(x, r.x + r.r), r.x + r.w - r.r)
    return Math.hypot(x - cx, y - (r.y + r.r)) <= inner + EPS
  }
  const cy = Math.min(Math.max(y, r.y + r.r), r.y + r.h - r.r)
  return Math.hypot(x - (r.x + r.r), y - cy) <= inner + EPS
}

test('카르투슈 배치 — 기호가 겹치지 않고 그림·테 안에, 읽는 순서대로, 묶음 줄은 끝에', () => {
  const dets: Det[] = ['none', 'man', 'woman']
  let checked = 0
  for (const n of LAYOUT_NAMES) {
    for (const det of dets) {
      const list = nameSigns(ids(n), det)
      for (const vertical of [false, true]) {
        for (const cartouche of [true, false]) {
          const tag = `${n}/${det}/${vertical ? '세로' : '가로'}/${cartouche ? '테' : '없음'}`
          const L = layoutCartouche(list, { vertical, cartouche })
          assert.deepEqual(L.signs.map(p => p.id), list, `${tag} 순서`)
          for (const p of L.signs) {
            const [l, t, r, b] = p.box
            assert.ok(l >= -EPS && t >= -EPS && r <= L.w + EPS && b <= L.h + EPS, `${tag} ${p.id} 그림 밖`)
            assert.ok(p.s > 0 && p.s <= 1 + EPS, `${tag} ${p.id} 크기`)
            if (vertical) assert.ok(r - l <= 1.3 + EPS, `${tag} ${p.id} 줄 폭`)
            else assert.ok(b - t <= 1 + EPS && r - l <= 1.25 + EPS, `${tag} ${p.id} 칸`)
            // 잉크 상자 = 글자 원점 + 글꼴 상자 × 크기
            const [, x0, , , y1] = SIGNS[p.id].m
            assert.ok(Math.abs(p.x + (x0 / 1000) * p.s - l) < 1e-9 && Math.abs(p.y - (y1 / 1000) * p.s - t) < 1e-9, `${tag} ${p.id} 원점`)
            if (cartouche) {
              for (const [x, y] of [[l, t], [r, t], [l, b], [r, b]]) assert.ok(insideRing(L, x, y), `${tag} ${p.id} 테 밖`)
            }
          }
          for (let i = 0; i < L.signs.length; i++) {
            for (let j = i + 1; j < L.signs.length; j++) assert.ok(!overlap(L.signs[i].box, L.signs[j].box), `${tag} ${L.signs[i].id}·${L.signs[j].id} 겹침`)
          }
          // 읽는 순서: 가로 = 다음 칸(오른쪽) 또는 같은 칸의 아래, 세로 = 다음 줄(아래) 또는 같은 줄의 오른쪽
          for (let i = 1; i < L.signs.length; i++) {
            const a = L.signs[i - 1].box
            const b = L.signs[i].box
            const ok = vertical ? b[1] >= a[3] - EPS || (b[0] >= a[2] - EPS && b[1] < a[3]) : b[0] >= a[2] - EPS || (b[1] >= a[3] - EPS && b[0] < a[2])
            assert.ok(ok, `${tag} ${i}번째 읽는 순서`)
          }
          if (cartouche) {
            assert.ok(L.ring && L.tie, tag)
            if (vertical) {
              assert.equal(L.tie.y1, L.tie.y2)
              assert.ok(L.ring.h > L.ring.w, `${tag} 세로 테`)
              assert.ok(L.signs.every(p => p.box[3] < L.tie!.y1), `${tag} 줄이 아래 끝`)
              assert.ok(L.tie.y1 + TIE_STROKE / 2 <= L.h + EPS)
            } else {
              assert.equal(L.tie.x1, L.tie.x2)
              assert.ok(L.ring.w > L.ring.h, `${tag} 가로 테`)
              assert.ok(L.signs.every(p => p.box[2] < L.tie!.x1), `${tag} 줄이 오른쪽 끝`)
              assert.ok(L.tie.x1 + TIE_STROKE / 2 <= L.w + EPS)
            }
            assert.ok(L.ring.x - RING_STROKE / 2 >= -EPS && L.ring.y - RING_STROKE / 2 >= -EPS)
            assert.ok(L.ring.x + L.ring.w + RING_STROKE / 2 <= L.w + EPS && L.ring.y + L.ring.h + RING_STROKE / 2 <= L.h + EPS)
          } else {
            assert.equal(L.ring, null)
            assert.equal(L.tie, null)
          }
          checked++
        }
      }
    }
  }
  assert.equal(checked, LAYOUT_NAMES.length * 3 * 2 * 2)
})

test('가로쓰기는 낮고 넓은 기호를 두세 개씩 한 칸에 쌓는다(잔물결·입·빵 덩이)', () => {
  const L = layoutCartouche(ids('홍길동'), { vertical: false, cartouche: false })
  // 잔물결(n) 위에 항아리 받침(g)이 한 칸 — 같은 칸이면 왼쪽 끝이 겹치는 x 구간
  const n = L.signs[2].box
  const g = L.signs[3].box
  assert.ok(g[1] >= n[3] && g[0] < n[2], '받침 ㅇ의 n·g가 한 칸에 위아래로')
  // 가로 칸 수 < 기호 수
  const cols = new Set(L.signs.map(p => Math.round(((p.box[0] + p.box[2]) / 2) * 100)))
  assert.ok(cols.size < L.signs.length)
})

/* ── 기호 풀이·해설 표 ──────────────────────────────────── */

test('기호 풀이 — 기호마다 어느 글자에서 왔는지(처음 나온 순서)', () => {
  assert.deepEqual(legendRows(convertName('홍길동').units), [
    { id: 'O4', from: ['ㅎ'] }, { id: 'G43', from: ['ㅗ'] }, { id: 'N35', from: ['받침 ㅇ'] },
    { id: 'W11', from: ['받침 ㅇ', 'ㄱ'] }, { id: 'M17', from: ['ㅣ'] }, { id: 'E23', from: ['받침 ㄹ'] }, { id: 'D46', from: ['ㄷ'] },
  ])
  assert.deepEqual(legendRows(convertName('달래').units).find(r => r.id === 'E23')!.from, ['받침 ㄹ', 'ㄹ(ㄹ 뒤)'])
  assert.deepEqual(legendRows(convertName('Max').units).map(r => [r.id, r.from.join()]), [['G17', 'm'], ['G1', 'a'], ['V31', 'x'], ['S29', 'x']])
  assert.equal(signSound('G1'), 'ꜣ(a)')
  assert.equal(signSound('N35'), 'n')
  assert.equal(signSound('V13'), 'ṯ(ch)')
  assert.equal(signSound('A1'), '')
})

test('해설 표 1의 ‘이 도구에서’ 칸 — 변환 규칙에서 뽑은 글자', () => {
  assert.equal(signUse('G1'), '한글 ㅏ·ㅑ·ㅘ / 영문 a')
  assert.equal(signUse('M17A'), '한글 ㅑ·ㅒ·ㅕ·ㅖ·ㅛ·ㅠ / 영문 y')
  assert.equal(signUse('D36'), '한글 ㅓ·ㅕ·ㅝ')
  assert.equal(signUse('N35'), '한글 ㄴ·받침 ㄴ·받침 ㅇ / 영문 n')
  assert.equal(signUse('W11'), '한글 ㄱ·받침 ㅇ / 영문 g')
  assert.equal(signUse('E23'), '한글 ㄹ(ㄹ 뒤)·받침 ㄹ / 영문 l')
  assert.equal(signUse('S29'), '한글 ㅅ·ㅆ / 영문 s·x·c(e·i·y 앞)')
  assert.equal(signUse('I9'), '영문 f·v·ph')
  for (const id of ['V28', 'F32', 'A1', 'B1'] as SignId[]) assert.equal(signUse(id), '쓰지 않음', id)
  // 변환에 쓰는 기호는 모두 표 1에 있다
  const inTable = new Set<SignId>(UNILITERAL_ORDER)
  for (const r of consonantRows()) for (const id of [...r.signs, ...(r.coda?.signs ?? [])]) assert.ok(inTable.has(id), `${r.jamo} ${id}`)
  for (const r of vowelRows()) for (const id of r.signs) assert.ok(inTable.has(id), `${r.jamo} ${id}`)
  assert.equal(consonantRows().length, 19)
  assert.deepEqual(consonantRows().filter(r => r.coda === null).map(r => r.jamo), ['ㄸ', 'ㅃ', 'ㅉ'])
  assert.equal(vowelRows().length, 21)
})

/* ── 공유 ─────────────────────────────────────────────── */

test('공유 링크 검증 — 한글·영문 이름(낱말 사이 한 칸·붙임표·작은따옴표, 20자까지)만', () => {
  for (const n of ['홍길동', 'Cleopatra', "O'Brien", 'Jean-Luc', 'Elizabeth Taylor', '김 민준', 'Kim민준']) assert.ok(isShareName(n), n)
  for (const n of ['', ' 홍길동', '홍길동 ', '홍  길동', '김민준!', '金민준', 'ㄱㄴ', '1234', "O''Brien", '-홍', 'a'.repeat(NAME_MAX + 1)]) assert.ok(!isShareName(n), n)
  assert.equal(hieroglyphShareInput(new URLSearchParams('')), null)
  assert.equal(hieroglyphShareInput(new URLSearchParams('n=')), null)
  assert.deepEqual(hieroglyphShareInput(new URLSearchParams('n=홍길동')), { name: '홍길동', det: 'none', cartouche: true, vertical: false })
  assert.deepEqual(hieroglyphShareInput(new URLSearchParams('n=이서연&d=f&c=0&o=v')), { name: '이서연', det: 'woman', cartouche: false, vertical: true })
  // 모르는 값은 기본값으로
  assert.deepEqual(hieroglyphShareInput(new URLSearchParams('n=Max&d=x&c=2&o=h')), { name: 'Max', det: 'none', cartouche: true, vertical: false })
})

test('공유 — 링크 → 결과 → 링크가 같고, 카드 값은 복사 글자와 같다', () => {
  const dets: Det[] = ['none', 'man', 'woman']
  for (const name of ['홍길동', '이서연', 'Cleopatra', "O'Brien", 'Jean-Luc']) {
    for (const det of dets) {
      for (const cartouche of [true, false]) {
        for (const vertical of [false, true]) {
          const input = { name, det, cartouche, vertical }
          const spec = hieroglyphShare(input)
          assert.ok(spec, name)
          assert.deepEqual(hieroglyphShareInput(new URLSearchParams(shareQuery(spec.params))), input)
          const list = nameSigns(ids(name), det)
          assert.equal(spec.card.value, glyphText(list, cartouche))
          assert.equal(spec.card.lines!.find(l => l.label === '기호')!.value, `${list.length}개`)
          assert.equal(spec.text, `이집트 상형문자로 쓴 ‘${name}’`)
          assert.ok(!/\d/.test(spec.card.value), '큰 값은 상형문자 글자뿐(숫자 글꼴을 쓰지 않는다)')
        }
      }
    }
  }
  const hong = hieroglyphShare({ name: '홍길동', det: 'none', cartouche: true, vertical: false })!
  assert.equal(hong.card.tool, TOOL_NAME)
  assert.deepEqual(hong.card.lines, [
    { label: '소리', value: 'hong·gil·dong' }, { label: '기호', value: '11개' }, { label: '끝 기호', value: '없음' },
  ])
  assert.deepEqual(hong.params, { n: '홍길동', d: undefined, c: undefined, o: undefined })
})

test('공유 — 한 줄에 못 그리는 긴 이름은 공유하지 않는다(미리보기 그림 최소 글자 크기에서도 한 줄)', () => {
  assert.equal(hieroglyphShare({ name: 'Maximilian Alexander', det: 'none', cartouche: true, vertical: false }), null)
  assert.ok(hieroglyphShare({ name: '황보찬혁', det: 'none', cartouche: true, vertical: false }))
  assert.equal(hieroglyphShare({ name: '황보찬혁', det: 'man', cartouche: true, vertical: false }), null)
  // 링크로 받은 이름이 정리한 이름과 다르면(소리 없는 글자만 있는 낱말 등) 공유하지 않는다
  assert.equal(hieroglyphShare({ name: 'ㄱㄴ', det: 'none', cartouche: true, vertical: false }), null)
  for (const e of EXAMPLES) assert.ok(hieroglyphShare({ name: e, det: 'none', cartouche: true, vertical: false }), e)
  // 받아 주는 가장 넓은 값(SHARE_MAX_EM 바로 아래 — 가장 넓은 기호 '손'을 늘어놓음)도 미리보기 그림에서 한 줄, 최소 크기 이상
  const widest = Array(Math.floor(SHARE_MAX_EM / (SIGNS.D46.m[0] / 1000))).fill('D46') as SignId[]
  const value = glyphText(widest, false)
  assert.ok(emWidth(value) <= SHARE_MAX_EM && emWidth(value) > SHARE_MAX_EM - 1.6)
  const L = resultValueLayout(value)
  assert.equal(L.text, value, '잘리면(…) 안 된다')
  assert.ok(L.size >= RESULT_VALUE_SIZE.min)
  assert.equal(L.mono, false)
  // 짧은 이름은 96px까지만(기호가 위아래로 길다)
  assert.ok(resultValueLayout(glyphText(ids('이'), true)).size <= 96)
})

/* ── 화면·레지스트리 ──────────────────────────────────── */

test('화면 — 이름을 저장하지 않고, 결과 띠·영수증·상태 1개, 공유는 같은 함수로', () => {
  const src = read('app/tools/art/hieroglyph/HieroglyphClient.tsx')
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '') // 주석('localStorage 없음')은 빼고
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(code), '이름은 저장하지 않는다')
  assert.equal(code.match(/role="status"/g)?.length, 1)
  assert.match(src, /<ResultBand>/)
  assert.match(src, /ui-receipt/)
  assert.match(src, /<RollingNumber /)
  assert.match(src, /hieroglyphShare\(/)
  assert.match(src, /path="\/tools\/art\/hieroglyph"/)
  assert.match(src, /setTimeout\(\(\) => setMsg\(''\), 1500\)/)
  assert.ok(!/Date\.now|Math\.random|performance\.now/.test(code))
  const tool = allTools.find(t => t.href === '/tools/art/hieroglyph')
  assert.ok(tool)
  assert.equal(tool.name, TOOL_NAME)
  assert.equal(tool.lineIcon, 'ankh')
  assert.equal(convertName(EXAMPLE_NAME).skipped.length, 0)
})
