import HieroglyphClient from './HieroglyphClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import UpdatedMeta from '@/components/UpdatedMeta'
import {
  CODA_GROUPS, EXAMPLE_NAME, SIGNS, UNILITERAL_ORDER,
  consonantRows, convertName, glyphText, signUse, vowelRows, type SignId,
} from './hieroglyphData'
import s from './hieroglyph.module.css'

export const metadata = buildMetadata({
  path: '/tools/art/hieroglyph',
  title: '이집트 상형문자 이름 변환기 — 한글·영문 이름을 카르투슈로',
  description:
    '이름을 넣으면 고대 이집트 단자음 기호로 소리를 옮겨 카르투슈(왕의 이름 테)에 담아 줍니다. 기호마다 그림·소리·가디너 번호 풀이, 유니코드 글자 복사, 결과 이미지·링크 공유까지.',
  keywords: ['이집트 상형문자', '상형문자 이름', '상형문자 변환기', '이집트 상형문자 이름', '카르투슈', '히에로글리프', '로제타석', '가디너 기호', '상형문자 번역', 'hieroglyph name'],
})

/* ── 해설 표·예시 — 계산기와 같은 함수(convertName·signUse·consonantRows·vowelRows)로 빌드 때 만든다 ── */
const glyphs = (ids: readonly SignId[]) => ids.map(id => SIGNS[id].ch).join('')
const names = (ids: readonly SignId[]) => ids.map(id => SIGNS[id].ko).join(' + ')
const UNI_ROWS = UNILITERAL_ORDER.map(id => ({ id, g: SIGNS[id], use: signUse(id) }))
const CONS_ROWS = consonantRows()
const VOWEL_ROWS = vowelRows()
const EX = convertName(EXAMPLE_NAME)
const EX_PARTS = EX.units.map(u => ({
  text: u.text,
  parts: u.pieces.filter(p => p.signs.length > 0).map(p => ({ label: p.role === 'coda' ? `받침 ${p.src}` : p.src, sound: p.sound })),
}))
const SILENT = convertName('이')
const GIM = convertName('김')
const LINKED = convertName('선량')
/* 역사 속 카르투슈 — 위키백과 Egyptian hieroglyphs: 프톨레마이오스 p:t-wA-l:M-i-i-s('Simple examples'),
   클레오파트라 q:E23-i-V4-p:d:r-A-t:H8 = qljwꜣpdrꜣ.t('Cartouche' 절). '이 도구' 칸은 같은 철자를 변환기에 넣은 결과 */
const HISTORIC = [
  { name: 'Ptolemaios', ko: '프톨레마이오스', tr: 'p · t · wꜣ · l · m · y · s', extra: '', conv: convertName('Ptolemaios') },
  { name: 'Kleopatra', ko: '클레오파트라', tr: 'q · l · ꞽ · wꜣ · p · d · r · ꜣ.t', extra: ' + 알(H8)', conv: convertName('Kleopatra') },
]
const CODA_T = CODA_GROUPS.find(g => g.key === 'ㄷ')!
const CODA_NG = CODA_GROUPS.find(g => g.key === 'ㅇ')!

const FAQ_LD = [
  {
    q: '이름을 정확히 번역해 주는 건가요?',
    a: `아니요. 이 도구는 뜻을 옮기는 번역이 아니라 이름의 <strong>소리</strong>를 단자음 기호로 옮겨 적습니다(음역). 고대 이집트어에는 한국 이름에 해당하는 낱말이 없고, 이집트인도 프톨레마이오스·클레오파트라 같은 외국 이름은 소리글자로 옮겨 카르투슈에 적었습니다. 다만 어떤 기호를 고를지는 시대와 서기관마다 달랐고, 이 도구의 규칙(모음을 적는 기호·받침 대표음 등)은 그 원리를 빌려 이 도구가 정한 약속이라 이집트학의 표준 표기는 아닙니다.`,
  },
  {
    q: '왜 친구 폰에서는 네모(□)로 보이나요?',
    a: `상형문자는 유니코드 글자(U+13000~)라 복사·붙여 넣기는 어디서나 되지만, 화면에 그리려면 그 기호를 담은 글꼴이 기기에 있고 앱이 그 글꼴로 그려 주어야 합니다. 이 페이지는 Noto Sans Egyptian Hieroglyphs 웹 글꼴을 따로 받아 그리지만, 메신저·메모 앱은 기기의 글꼴로 그립니다. 윈도우 10에는 이 기호를 담은 Segoe UI Historic 글꼴이 들어 있고(위키백과 Egyptian hieroglyphs), 애플 개발자 사이트의 글꼴 목록에는 iOS용 Noto Sans Egyptian Hieroglyphs(2.000판)가 앱 화면용 ‘시스템 글꼴’이 아닌 ‘문서 기반 앱 지원(Document-based app support)’ 글꼴로 올라 있습니다. 안드로이드는 오픈소스 프로젝트(AOSP)의 글꼴 목록에 이 글꼴이 있지만 제조사·버전마다 다를 수 있습니다. 그래서 받는 사람의 기기·앱에 따라 □로 보일 수 있습니다 — 확실하게 보내려면 <strong>[결과 이미지 공유]</strong>로 그림을 보내세요.`,
  },
  {
    q: '모음은 왜 빠지거나 다른 기호로 바뀌나요?',
    a: `이집트 상형문자는 보통 모음을 적지 않아 ‘모음 없는 알파벳(아브자드)’이라 부르기도 하고, 이집트학자는 읽을 때 자음 사이에 e를 넣는 관례를 씁니다. 그래도 프톨레마이오스 시대 서기관들은 그리스 이름을 적을 때 약한 자음 기호로 모음을 나타냈습니다 — 클레오파트라(<span class="${s.tr}">q·l·ꞽ·wꜣ·p·d·r·ꜣ.t</span>)에서 e는 꽃 핀 갈대(<span class="${s.tr}">ꞽ</span>), o는 올가미(<span class="${s.tr}">wꜣ</span>), 끝의 a는 이집트대머리수리(<span class="${s.tr}">ꜣ</span>)입니다. 이 도구도 같은 생각으로 ㅏ는 대머리수리, ㅓ는 팔뚝, ㅗ·ㅜ는 메추라기 새끼(w — 요즘 u로도 읽음), ㅣ·ㅔ·ㅐ·ㅡ는 꽃 핀 갈대로 적습니다. 기호가 모자라 ㅗ와 ㅜ, ㅣ·ㅔ·ㅐ·ㅡ가 같은 기호가 되므로 결과만 보고 원래 이름을 되살릴 수는 없습니다.`,
  },
  {
    q: '세로로 쓰나요, 가로로 쓰나요?',
    a: '둘 다 썼습니다. 상형문자는 가로줄·세로줄 모두에 썼고, 이집트인이 즐겨 쓴 방향은 오른쪽에서 왼쪽이며, 사람·동물 기호가 바라보는 쪽부터 읽습니다. 카르투슈는 보통 세로로 세우고 아래에 가로 줄을 그었지만, 이름이 잘 들어가도록 가로로 눕히고 읽는 방향 끝에 세로 줄을 긋기도 했습니다(위키백과 Cartouche). 이 도구는 [쓰는 방식]에서 가로쓰기(왼쪽 → 오른쪽)와 세로쓰기(위 → 아래)를 고를 수 있고, 글자로 복사할 때는 한 줄(왼쪽 → 오른쪽)로 들어갑니다.',
  },
  {
    q: '끝 기호(앉은 남자·앉은 여자)는 무엇인가요?',
    a: `<strong>한정사</strong>라고 하는, 소리 없이 낱말의 갈래만 알려 주는 기호입니다. 이름 뒤에 앉은 남자(A1)를 붙이면 사람, 앉은 여자(B1)를 붙이면 여자를 가리키는 낱말이라는 표시가 됩니다(유니코드 이름표의 풀이 — A001 classifier human being, B001 classifier female). 클레오파트라 카르투슈 끝에도 옮겨 적기에는 들어가지 않는(읽지 않는) 알 모양 기호(H8)가 붙어 있습니다. 소리에는 영향이 없어 [쓰는 방식]에서 넣거나 뺄 수 있습니다.`,
  },
  {
    q: '‘김’은 왜 Kim의 k가 아니라 g로 시작하나요?',
    a: `국어의 로마자 표기법은 모음 앞의 ㄱ·ㄷ·ㅂ을 g·d·b로 적습니다(제2장 제2항 붙임 1). 이 도구는 그 소리값을 따라 ‘김’을 ${GIM.sound}(${GIM.signs.map(id => SIGNS[id].ko).join('·')})로 적습니다. 여권처럼 오래 써 온 영문 이름으로 적고 싶다면 영문으로 Kim을 넣으세요 — k(손잡이 달린 바구니)로 시작합니다. 로마자 표기법 제3장 제7항도 인명은 그동안 써 온 표기를 쓸 수 있다고 정합니다.`,
  },
  {
    q: '받침 ㅇ은 왜 기호가 두 개인가요?',
    a: `이집트 단자음 기호에는 ng 한 소리를 적는 기호가 없어서 n과 g 두 소리로 나눠 ${CODA_NG.signs.map(id => `${SIGNS[id].ko}(${id})`).join(' + ')}로 이어 적습니다. 로마자 표기법도 받침 ㅇ을 ng 두 글자로 적습니다. 반대로 첫소리 ㅇ은 소리가 없어 아무 기호도 적지 않습니다 — ‘이’는 ${SILENT.signs.map(id => SIGNS[id].ko).join(' + ')} 하나뿐입니다.`,
  },
]

export default function Page() {
  return (
    <ToolPage width={760} slug="/tools/art/hieroglyph">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/art/hieroglyph" />이집트 상형문자 이름 변환기
      </h1>
      <p className="tp-lead">
        이름을 한글이나 영문으로 넣으면 고대 이집트의 단자음 기호로 소리를 옮겨, 왕의 이름을 두르던 테인 <strong>카르투슈</strong> 안에 그려 줍니다. 뜻을 옮기는 번역이 아니라 소리를 옮겨 적는 방식이고, 기호마다 무슨 그림이고 어떤 소리인지 함께 보여 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="가디너 기호 목록의 단자음 기호와 이집트학 옮겨 적기 관례, 한글 소리값은 국어의 로마자 표기법(2024-05-23 시행)·표준 발음법의 받침 대표음 7개 기준 — 모음·받침을 어느 기호로 적을지는 이 도구의 규칙"
        sources={[
          { label: '국어의 로마자 표기법(국가법령정보센터)', href: 'https://www.law.go.kr/행정규칙/국어의로마자표기법' },
          { label: '표준어 규정 — 제2부 표준 발음법(국가법령정보센터)', href: 'https://www.law.go.kr/행정규칙/표준어규정' },
          { label: 'Egyptian hieroglyphs(위키백과)', href: 'https://en.wikipedia.org/wiki/Egyptian_hieroglyphs' },
          { label: 'Transliteration of Ancient Egyptian(위키백과)', href: 'https://en.wikipedia.org/wiki/Transliteration_of_Ancient_Egyptian' },
          { label: "Gardiner's sign list(위키백과)", href: 'https://en.wikipedia.org/wiki/Gardiner%27s_sign_list' },
          { label: 'Egyptian Hieroglyphs 유니코드 블록(위키백과)', href: 'https://en.wikipedia.org/wiki/Egyptian_Hieroglyphs_(Unicode_block)' },
        ]}
      />

      <HieroglyphClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 뜻글자이자 소리글자 ── */}
        <section>
          <h2 className="g-h2">상형문자는 뜻글자이자 소리글자</h2>
          <p className="g-p">
            이집트 상형문자(히에로글리프)는 그림 모양이지만 그림으로만 뜻을 나타내는 글자는 아닙니다. 같은 기호가 문맥에 따라 그 물건이나 낱말 자체를 나타내는 <strong>뜻글자</strong>(로고그램), 소리만 빌려 쓰는 <strong>소리글자</strong>(포노그램), 읽지 않고 낱말의 갈래만 알려 주는 <strong>한정사</strong>로 쓰였습니다. 소리글자는 자음 하나를 적는 단자음 기호, 둘을 적는 이자음 기호, 셋을 적는 삼자음 기호로 나뉘고, 그 가운데 단자음 기호 24개가 알파벳 노릇을 했습니다.
          </p>
          <p className="g-p">
            그렇다고 이집트인이 이 기호들만으로 글을 쓰지는 않았습니다. 모든 낱말을 단자음 기호로만 적을 수도 있었지만 그렇게 하지 않았고, 모음도 보통 적지 않았습니다. 오늘날 이집트학자는 기호를 <span className={s.tr}>ꜣ·ꞽ·ꜥ·ḥ·ḫ·š·ṯ·ḏ</span> 같은 라틴 글자로 옮겨 적고(옮겨 적기), 읽을 때는 자음 사이에 e를 넣는 관례를 씁니다. 이 도구가 쓰는 것은 소리글자인 단자음 기호입니다. 이름의 소리를 하나씩 기호로 바꾸므로 뜻은 옮겨지지 않습니다 — 예시 ‘{EXAMPLE_NAME}’은 소리({EX.sound})를 기호 {EX.signs.length}개로 적습니다.
          </p>
        </section>

        {/* ── 2. 단자음 기호 표 ── */}
        <section>
          <h2 className="g-h2">단자음 기호 표 — 그림·소리·가디너 번호</h2>
          <p className="g-p">
            표 1은 위키백과 단자음 표에서 소리마다 대표 기호를 하나씩(y 포함 25개) 고르고, 이 도구가 l에 쓰는 누운 사자를 더한 것입니다. ‘이 도구에서’ 칸은 그 기호가 어느 한글 자모·영문 글자에서 나오는지를 변환 규칙에서 그대로 뽑았습니다.
          </p>
          <DataFigure
            n={1}
            title="단자음 기호와 이 도구에서 쓰는 곳"
            unit="번호는 가디너 기호 목록 · 소리는 이집트학 옮겨 적기(요즘 읽는 소리)"
            fold
            source={<>자료: 위키백과 Transliteration of Ancient Egyptian(단자음 표 — 읽기는 Allen 2000의 영어식 읽기 ah·ee·oo를 로마자로 줄여 적음) · Gardiner&apos;s sign list · 코드 포인트는 유니코드 이름(EGYPTIAN HIEROGLYPH …)과 대조</>}
          >
            <table>
              <thead>
                <tr><th scope="col">기호</th><th scope="col">번호 · 그림</th><th scope="col">소리</th><th scope="col">이 도구에서</th></tr>
              </thead>
              <tbody>
                {UNI_ROWS.map(r => (
                  <tr key={r.id}>
                    <td><span className={s.gGlyph} aria-hidden="true">{r.g.ch}</span></td>
                    <td className="wrap"><span className={s.gCode}>{r.id}</span> {r.g.ko}</td>
                    <td><span className={s.tr}>{r.g.tr}</span>{r.g.say && r.g.say !== r.g.tr ? ` (${r.g.say})` : ''}</td>
                    <td className="wrap">{r.use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            가디너 번호의 앞 글자는 그림의 갈래입니다. 이 도구가 쓰는 기호만 추리면 A 남자와 그 일, B 여자와 그 일, D 사람 몸의 부분, E 포유류, F 포유류 몸의 부분, G 새, I 양서류·파충류, M 나무·식물, N 하늘·땅·물, O 건물, Q 집과 장례용 가구, S 왕관·옷·지팡이, V 밧줄·섬유·바구니, W 돌·흙 그릇, X 빵과 과자, Aa 갈래 없음입니다. 이집트학자 앨런 가디너가 1927년 『이집트 문법(Egyptian Grammar)』의 부록으로 처음 펴낸 목록이라 지금도 기호를 부르는 표준 번호로 씁니다. 누운 사자(E23)는 유니코드 이름표에 rw 소리로 올라 있는 기호인데, 클레오파트라 카르투슈에서 그리스 이름의 l을 적는 데 쓰였습니다.
          </p>
        </section>

        {/* ── 3. 카르투슈와 로제타석 ── */}
        <section>
          <h2 className="g-h2">카르투슈와 로제타석 — 외국 이름을 소리로 적은 기록</h2>
          <p className="g-p">
            카르투슈는 한쪽 끝에 줄이 맞닿은 타원으로, 그 안의 글이 왕의 이름이라는 표시입니다. 3왕조 말 파라오들에게서 처음 보이고 4왕조 스네프루 왕 때부터 널리 쓰였으며, 왕의 다섯 이름 가운데 즉위명과 태어날 때 받은 ‘라의 아들’ 이름을 이 테 안에 적었습니다. 카르투슈라는 말은 이집트 원정에 나선 프랑스 병사들이 이 모양을 종이 탄약포(cartouche)에 빗댄 데서 왔고, 기호로는 가디너 목록의 V10(<span className={s.gGlyphs}>{SIGNS.V10.ch}</span>)이며 낱말 ‘이름(rn)’을 나타내기도 합니다.
          </p>
          <p className="g-p">
            로제타석은 기원전 196년 프톨레마이오스 5세 때 내린 칙령을 상형문자·민중문자(데모틱)·그리스 문자의 세 가지로 새긴 비석입니다. 1799년 7월 나일강 삼각주의 로제타(라시드) 근처에서 프랑스 병사들이 찾아냈고, 1802년부터 영국 박물관에 전시돼 있습니다. 토머스 영은 상형문자 부분에서 그리스 이름 프톨레마이오스를 적은 소리글자 <span className={s.tr}>p·t·w·l·m·y·s</span>를 찾아냈고, 장프랑수아 샹폴리옹은 1822년 필레 오벨리스크에 적힌 프톨레마이오스·클레오파트라 이름과 로제타석의 외국 이름으로 소리글자 표를 만들어 그해 9월 27일 프랑스 학술원 강연에서 발표했습니다. 해독의 실마리가 바로 이 도구처럼 <strong>외국 이름을 소리로 적은 카르투슈</strong>였던 셈입니다.
          </p>
          <DataFigure
            n={2}
            title="역사 속 카르투슈와 이 도구의 표기"
            source={<>자료: 위키백과 Egyptian hieroglyphs(프톨레마이오스 p:t-wA-l:M-i-i-s, 클레오파트라 q:E23-i-V4-p:d:r-A-t:H8) · Rosetta Stone — ‘이 도구’는 같은 철자를 이 변환기에 넣은 결과</>}
          >
            <table>
              <thead>
                <tr><th scope="col">이름</th><th scope="col">역사 속 옮겨 적기</th><th scope="col">이 도구</th></tr>
              </thead>
              <tbody>
                {HISTORIC.map(h => (
                  <tr key={h.name}>
                    <td>{h.ko}<br />{h.name}</td>
                    <td className="wrap"><span className={s.tr}>{h.tr}</span>{h.extra}</td>
                    <td className="wrap"><span className={s.gGlyphs} aria-hidden="true">{glyphText(h.conv.signs, false)}</span><br />{h.conv.sound} · 기호 {h.conv.signs.length}개</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <Callout tone="note" title="같은 이름도 다르게 적을 수 있다">
            이 도구는 철자를 한 글자씩 옮기므로 서기관이 적지 않은 모음까지 모두 기호로 적고, o를 올가미(<span className={s.tr}>wꜣ</span>) 대신 메추라기 새끼(w)로 적습니다. 클레오파트라의 k는 모래 언덕 비탈(q) 대신 바구니(k)로, 그리스어 t는 손(d) 대신 빵 덩이(t)로 적고, 끝에 붙은 여성형 어미(<span className={s.tr}>.t</span>)와 읽지 않는 알 모양 기호(H8)도 붙이지 않습니다. 이집트 글에서도 거의 모든 낱말에 여러 철자가 있었던 것처럼, 결과는 가능한 표기 가운데 하나입니다.
          </Callout>
        </section>

        {/* ── 4. 한글 이름 규칙 ── */}
        <section>
          <h2 className="g-h2">한글 이름을 바꾸는 이 도구의 규칙</h2>
          <p className="g-p">
            한글은 글자마다 첫소리·가운뎃소리·받침으로 나눈 뒤 <strong>국어의 로마자 표기법</strong>의 소리값으로 바꾸고, 그 소리에 맞는 단자음 기호를 고릅니다. 예시 ‘{EXAMPLE_NAME}’은{' '}
            {EX_PARTS.map((u, i) => (
              <span key={i}>{i > 0 ? ', ' : ''}{u.text} = {u.parts.map(p => `${p.label}(${p.sound})`).join(' + ')}</span>
            ))}
            {' '}— 이렇게 자음·모음마다 기호를 하나씩, 받침 ㅇ·쌍자음과 ㅑ처럼 소리가 둘인 모음은 둘씩 씁니다.
          </p>
          <ul className="g-list">
            <li><strong>ㄱ·ㄷ·ㅂ은 g·d·b</strong> — 로마자 표기법이 모음 앞의 ㄱ·ㄷ·ㅂ을 g·d·b로 적는 것과 같습니다. ㅋ·ㅌ·ㅍ은 k·t·p, 쌍자음 ㄲ·ㄸ·ㅃ·ㅆ·ㅉ은 같은 기호를 두 번(kk·tt·pp·ss·jj) 씁니다.</li>
            <li><strong>ㄹ은 첫소리 r(입), 받침 l(누운 사자)</strong> — ㄹ 받침 뒤의 ㄹ은 로마자 표기법처럼 ll로 보아 사자를 한 번 더 씁니다.</li>
            <li><strong>ㅇ은 첫소리면 적지 않고, 받침이면 ng</strong> — ng 한 소리를 적는 기호가 없어 잔물결(n)과 항아리 받침(g) 두 기호로 적습니다.</li>
            <li><strong>ㅈ은 코브라, ㅊ은 묶는 밧줄</strong> — 이집트학의 <span className={s.tr}>ḏ·ṯ</span>를 요즘 j·ch로 읽는 데서 골랐습니다. ㅅ은 접은 천(s), ㅎ은 갈대 오두막(h)입니다.</li>
            <li><strong>받침은 대표음 7개로</strong> — 표준 발음법 제8~11항처럼 받침을 ㄱ·ㄴ·ㄷ·ㄹ·ㅁ·ㅂ·ㅇ 소리로 묶어 적습니다(표 4). 받침 ㅎ은 이 도구가 ㄷ 묶음({CODA_T.sound}, 빵 덩이)에 넣습니다.</li>
            <li><strong>소리가 바뀌는 대로 적지 않습니다</strong> — 로마자 표기법이 이름에서 일어나는 음운 변화를 표기에 반영하지 않는 것처럼(제3장 제4항), ‘선량’은 [설량]으로 소리 나도 글자마다 적습니다 — {LINKED.sound}.</li>
            <li><strong>모음은 약한 자음 기호로</strong> — ㅏ 대머리수리, ㅓ 팔뚝, ㅗ·ㅜ 메추라기 새끼, ㅣ·ㅔ·ㅐ·ㅡ 꽃 핀 갈대. 앞에 y가 붙는 모음은 갈대 두 줄기를, w가 붙는 모음은 메추라기 새끼를 먼저 씁니다(표 5).</li>
          </ul>
          <DataFigure n={3} title="자음 19개 — 첫소리와 받침" unit="받침은 대표음" fold source={<>자료: 국어의 로마자 표기법 제2장 제2항(문화체육관광부고시 제2024-27호) · 표준 발음법 제8~11항 — 기호는 이 도구의 규칙(변환기와 같은 표)</>}>
            <table>
              <thead>
                <tr><th scope="col">자음</th><th scope="col">첫소리</th><th scope="col">받침</th></tr>
              </thead>
              <tbody>
                {CONS_ROWS.map(r => (
                  <tr key={r.jamo}>
                    <td>{r.jamo}</td>
                    <td>{r.signs.length ? <><span className={s.gGlyphs} aria-hidden="true">{glyphs(r.signs)}</span> {r.sound}</> : '소리 없음(적지 않음)'}</td>
                    <td>{r.coda ? <><span className={s.gGlyphs} aria-hidden="true">{glyphs(r.coda.signs)}</span> {r.coda.sound}</> : '받침에 오지 않음'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <DataFigure n={4} title="받침 대표음 7개와 묶이는 받침" source={<>자료: 표준 발음법 제8항(받침소리 7개)·제9항(ㄲ·ㅋ / ㅅ·ㅆ·ㅈ·ㅊ·ㅌ / ㅍ)·제10~11항(겹받침) — ㅎ·ㄶ·ㅀ을 어느 묶음에 넣을지는 이 도구의 약속</>}>
            <table>
              <thead>
                <tr><th scope="col">대표음</th><th scope="col">기호</th><th scope="col">이 소리로 적는 받침</th></tr>
              </thead>
              <tbody>
                {CODA_GROUPS.map(g => (
                  <tr key={g.key}>
                    <td>{g.key} ({g.sound})</td>
                    <td className="wrap"><span className={s.gGlyphs} aria-hidden="true">{glyphs(g.signs)}</span> {names(g.signs)}</td>
                    <td className="wrap">{Array.from(g.jamo).join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <DataFigure n={5} title="모음 21개" fold source={<>자료: 국어의 로마자 표기법 제2장 제1항(모음 표기) — 기호는 이 도구의 규칙</>}>
            <table>
              <thead>
                <tr><th scope="col">모음</th><th scope="col">로마자</th><th scope="col">기호</th></tr>
              </thead>
              <tbody>
                {VOWEL_ROWS.map(r => (
                  <tr key={r.jamo}>
                    <td>{r.jamo}</td>
                    <td>{r.sound}</td>
                    <td className="wrap"><span className={s.gGlyphs} aria-hidden="true">{glyphs(r.signs)}</span> {names(r.signs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            영문 이름은 철자를 한 글자씩 옮깁니다. ch·sh·kh·ph·th는 두 글자를 한 소리로 보고(ph는 f, th는 t), c는 e·i·y 앞에서 s, 그 밖에는 k로, x는 k+s, v는 f(뿔 달린 독사), q는 모래 언덕 비탈, z는 빗장으로 적습니다. 모음 글자 a·e·i·o·u와 y는 한글 모음과 같은 기호를 씁니다. 숫자·기호·한자처럼 소리를 정할 수 없는 글자는 건너뛰고 결과 아래에 알려 줍니다.
          </p>
        </section>

        {/* ── 5. 읽는 방향 ── */}
        <section>
          <h2 className="g-h2">읽는 방향 — 기호가 바라보는 쪽부터</h2>
          <p className="g-p">
            상형문자는 가로줄로도 세로줄로도 썼고, 줄과 줄 안의 기호 모두 위에 있는 것을 아래 것보다 먼저 읽습니다. 이집트인이 즐겨 쓴 방향은 오른쪽에서 왼쪽이고, 왼쪽에서 오른쪽으로 쓴 글은 드뭅니다. 방향은 사람·동물 기호가 바라보는 쪽으로 알 수 있습니다 — 기호들이 왼쪽을 보고 있으면 왼쪽부터 읽습니다. 요즘 책은 편의상 왼쪽에서 오른쪽으로 바꿔 싣는 일이 많습니다.
          </p>
          <p className="g-p">
            이 도구의 가로쓰기는 왼쪽에서 오른쪽으로 읽고, 잔물결·입·빵 덩이처럼 낮고 넓은 기호는 두세 개를 위아래로 쌓아 한 칸에 넣습니다 — 쌓인 칸은 위에서 아래로 읽으면 됩니다. 세로쓰기는 위에서 아래로, 폭이 좁은 기호 둘은 한 줄에 나란히 놓습니다. 카르투슈의 줄은 이름이 끝나는 쪽(가로쓰기는 오른쪽, 세로쓰기는 아래)에 붙습니다.
          </p>
          <p className="g-p">
            컴퓨터 글자로서의 상형문자는 2009년 10월 유니코드 5.2에 1,071자로 들어갔고(U+13000~1342E), 기호를 쌓거나 카르투슈로 묶는 서식 문자는 2019년 유니코드 12.0에 들어갔습니다. 이 도구가 쓰는 Noto Sans Egyptian Hieroglyphs 웹 글꼴(2.002판)에는 그 서식 문자가 없어, 복사 글자는 기호를 한 줄로 늘어놓고 카르투슈 시작(<span className={s.gGlyphs}>{SIGNS.V11A.ch}</span>)·끝(<span className={s.gGlyphs}>{SIGNS.V11B.ch}</span>) 기호로 감쌉니다.
          </p>
        </section>

        <Faq items={FAQ_LD} />

        <Disclaimer
          variant="default"
          sources={[
            { label: 'Cartouche(위키백과)', href: 'https://en.wikipedia.org/wiki/Cartouche' },
            { label: 'Rosetta Stone(위키백과)', href: 'https://en.wikipedia.org/wiki/Rosetta_Stone' },
          ]}
        >
          이 도구의 결과는 이름의 소리를 고대 이집트 단자음 기호로 옮겨 적은 놀이용 표기입니다. 이집트학의 표준 표기나 뜻 번역이 아니며, 같은 이름도 기호를 고르는 방식에 따라 다르게 적을 수 있습니다. 문신·각인처럼 오래 남길 곳에 쓰기 전에는 기호의 모양과 뜻을 전문 자료로 한 번 더 확인하세요.
        </Disclaimer>

        {/* ── 관련 도구 — 앞 3개가 결과 아래 '이어서 해 볼 계산' ── */}
        <RelatedTools items={[
          { href: '/tools/art/morse-code', desc: '이름을 모스 부호로 — 또 하나의 소리 옮겨 적기' },
          { href: '/tools/life/zodiac', desc: '내 띠·별자리를 한 장의 카드로' },
          { href: '/tools/date/history-era', desc: '단기·조선 왕·간지 연호를 서기로' },
          { href: '/tools/art/charcount', desc: '이름·글의 글자 수 세기' },
        ]} />

      </div>
    </ToolPage>
  )
}
