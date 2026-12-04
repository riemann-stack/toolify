import Link from 'next/link'
import HistoryEraClient from './HistoryEraClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import QuickAnswer from '@/components/QuickAnswer'
import FoldTable from '@/components/FoldTable'
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Disclaimer from '@/components/Disclaimer'
import ToolPage from '@/components/ToolPage'
import RelatedTools from '@/components/RelatedTools'
import { todayStr } from '@/lib/date'
import { ERAS, JOSEON_KINGS, adShort, type Era, historyEraQuickAnswer } from './historyEraData'

export const metadata = buildMetadata({
  path: '/tools/date/history-era',
  title: '연호·연대 변환기 — 단기·조선왕·간지·한·중·일 동시',
  description: '단기·불기·조선왕·간지·일본·중국 연호를 서기와 동시 변환. 단군~현재 통합 연표, 조선 27대 왕 재위·기년표, 한·중·일 연호 비교표까지 한 화면에.',
  keywords: ['역사연호변환기','단기변환','조선왕연호','간지변환기','60갑자','불기변환','연호계산기','한국사연표','임진왜란연도','훈민정음연도','메이지 다이쇼 쇼와','한국 통합 연표','동아시아 연호','오늘 단기'],
})

/* 연호 공식 표 — 값은 변환기와 같은 ERAS(historyEraData)에서. 비고만 여기서 */
const FORMULA_IDS = ['dangi', 'bulgi', 'geonyang', 'gwangmu', 'yunghui', 'imjeong', 'hwanggi', 'meiji', 'taisho', 'showa', 'heisei', 'reiwa', 'minguo']
const FORMULA_NOTE: Record<string, string> = {
  dangi: '고조선 건국 기준', bulgi: '부처 열반 기준', hwanggi: '일본 초대 천황', minguo: '중화민국 — 대만 현행',
}
const FORMULA_PREFIX: Record<string, string> = { geonyang: '조선 ', gwangmu: '대한제국 ', yunghui: '대한제국 ', imjeong: '임시정부 ' }
const formulaNote = (e: Era) =>
  FORMULA_NOTE[e.id] ?? `${FORMULA_PREFIX[e.id] ?? ''}${e.startAD}~${e.endAD ?? '현재'}${e.id === 'geonyang' ? ' (양력 채택)' : ''}`
const FORMULA_ROWS = FORMULA_IDS.map((id) => ERAS.find((e) => e.id === id)!).map((e) => [
  e.name, e.hanja, adShort(e.baseYear + 1),
  e.baseYear < 0 ? `서기 = ${e.name} − ${-e.baseYear}` : `서기 = ${e.name} + ${e.baseYear}`,
  formulaNote(e),
])

const FAQ_LD = [
              {
                q: '단기 4359년은 서기 몇 년인가요?',
                a: '단기에서 2333을 빼면 서기가 됩니다. 4359 − 2333 = 서기 2026년입니다. 반대로 서기에 2333을 더하면 단기가 됩니다 — 서기 2030년은 단기 2030 + 2333 = 4363년입니다.',
              },
              {
                q: '조선 세종 28년은 서기 몇 년인가요?',
                a: '세종은 1418년에 즉위했지만, 조선왕조실록의 기년은 유년칭원법에 따라 즉위한 이듬해인 1419년을 원년(1년)으로 셉니다. 따라서 세종 N년 = 서기 (1419 + N − 1)년이고, 세종 28년 = 서기 1446년 — 훈민정음이 반포된 해입니다.',
              },
              {
                q: '일본 쇼와 64년은 서기 몇 년인가요?',
                a: '쇼와의 서기 기준 연도는 1925년이므로, 쇼와 64년 = 1925 + 64 = 서기 1989년입니다. 쇼와 64년은 1989년 1월 7일 쇼와 천황(히로히토)이 사망한 날까지이고, 다음 날인 1월 8일부터 헤이세이가 시작됩니다.',
              },
              {
                q: '60갑자에서 유효하지 않은 조합이 있나요?',
                a: '있습니다. 천간이 양(갑·병·무·경·임)이면 지지도 반드시 양(자·인·진·오·신·술)이어야 하고, 천간이 음이면 지지도 음이어야 합니다. 예를 들어 갑축(甲丑)이나 을자(乙子)는 실존하지 않는 간지입니다. 본 도구의 [간지 변환] 탭에서는 고른 천간과 음양이 맞는 지지만 고를 수 있습니다.',
              },
              {
                q: '불기 2570년은 서기 몇 년인가요?',
                a: '불기에서 544를 빼면 서기가 됩니다. 불기 2570 − 544 = 서기 2026년입니다. 한국 불교에서는 석가모니 열반을 기원전 544년으로 계산합니다.',
              },
              {
                q: '단군 시대부터 현재까지 한국사를 한눈에 볼 수 있나요?',
                a: '본 도구의 [역사 연표] 탭 활용. 70+ 사건을 시대별 필터(고대·남북국·고려·조선·근현대)로 조회 가능.<br/>• 고조선 (BC 2333~108)<br/>• 삼국시대 (BC 57~AD 668)<br/>• 통일신라·발해 (676~935)<br/>• 고려 34대 (918~1392)<br/>• 조선 27대 (1392~1897)<br/>• 대한제국 (1897~1910)<br/>• 일제강점기 (1910~1945)<br/>• 대한민국 (1948~현재)',
              },
              {
                q: '"임진왜란" 같은 사건명만 알고 연도를 모를 때?',
                a: '본 도구의 [역사 연표] 탭 검색창에 사건명 입력. 예: "임진왜란" → 1592년 / "광복" → 1945년 / "훈민정음" → 1446년 / "3·1" → 1919년. "6.25"·"한국전쟁"·"삼일운동"처럼 적어도 찾습니다. 70+ 한국사 사건이 매칭됩니다. 학교 과제·시험 준비에 활용.',
              },
              {
                q: '1910년 한국·중국·일본은 동시에 어떤 시대였나요?',
                a: '동아시아 격동의 시기:<br/>• <strong>한국</strong>: 대한제국 융희 4년(순종), 경술국치 (8월 29일)<br/>• <strong>일본</strong>: 메이지 43년, 한국 병합 단행<br/>• <strong>중국</strong>: 청 선통 2년, 신해혁명 1년 전<br/>본 도구의 [서기→연호] 탭에 1910 입력 시 모든 매핑 한 화면 표시.',
              },
              {
                q: '60갑자가 60년마다 정말 같이 반복되나요?',
                a: '네, 정확히 60년입니다. 10천간과 12지지의 최소공배수 LCM(10, 12) = 60이기 때문입니다. 예를 들어 2026년 = 병오년(말띠)이고, 60년 뒤인 2086년에 다시 병오년이 됩니다. 환갑(60세)은 본인 출생 간지가 다시 돌아오는 해입니다. 변환기 아래 [오늘은 무슨 해?] 카드에 올해 간지·띠가 표시되며, 천간·지지 구성과 연도별 간지·띠 일람은 양력 음력 변환기(/tools/date/lunar)를 참고하세요.',
              },
              {
                q: '한국에서 어떤 기년법을 어떻게 쓰나요?',
                a: '상황별 기년법:<br/>• <strong>서기 (표준)</strong> — 학교·관공서·일반 공식 문서<br/>• <strong>불기</strong> — 사찰·법회·경전·불교 기념일<br/>• <strong>단기</strong> — 1948~1961년 대한민국 공용 연호, 현재는 대종교·개천절 행사 등<br/>• <strong>서기 + 간지</strong> — 결혼식·택일·돌잔치·환갑·제사<br/>• <strong>띠</strong> — 돌·궁합·인연 (12지지)<br/>본 도구로 모두 즉시 양방향 변환 가능.',
              },
            ]

export default function HistoryEraPage() {
  return (
    <ToolPage width={760} slug="/tools/date/history-era">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/date/history-era" />연호·연대 변환기
      </h1>
      <p className="tp-lead">
        연호·왕의 재위 연도·단기·불기·간지를 서기로, 서기를 그해의 연호로 바꿉니다. 단군부터 현재까지의 <strong style={{ color: 'var(--text)' }}>사건 연표</strong>도 찾아볼 수 있습니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="조선왕조실록 기년(유년칭원법) 기준 · 건양·광무·융희·임시정부 기년 포함"
        sources={[
          { label: '조선왕조실록', href: 'https://sillok.history.go.kr' },
          { label: '한국사데이터베이스', href: 'https://db.history.go.kr' },
          { label: '우리역사넷', href: 'http://contents.history.go.kr' },
          { label: '연호에 관한 법률', href: 'https://www.law.go.kr/법령/연호에관한법률' },
        ]}
      />

      {/* 올해·간지 탭 기준 해는 빌드 날짜로 그리고 기기 날짜로 맞춘다(4-insurance 패턴) */}
      <HistoryEraClient buildDate={todayStr()} />

      <GuideDivider />
      <QuickAnswer {...historyEraQuickAnswer()} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 연호 계산 방법 ── */}
        <div>
          <h2 className="g-h2">연호 ↔ 서기 변환 원리</h2>
          <p className="g-p">
            모든 연호·기년법은 <strong style={{ color: 'var(--text)' }}>기준 연도(원년) + 재위년 - 1</strong> 공식으로 서기로 변환됩니다.
            아래 기준 연도를 알면 암산으로도 쉽게 계산할 수 있습니다.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['연호','한자','원년 (서기)','공식','비고'].map((h, i) => (
                      <th scope="col" key={i} style={{ padding: '9px 10px', textAlign: i < 2 ? 'left' : 'center', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {FORMULA_ROWS.map((row, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '9px 10px', fontWeight: 600, color: 'var(--text)' }}>{row[0]}</td>
                      <td style={{ padding: '9px 10px', color: 'var(--muted)', fontFamily: 'serif' }}>{row[1]}</td>
                      <td style={{ padding: '9px 10px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--cat-date)' }}>{row[2]}</td>
                      <td style={{ padding: '9px 10px', textAlign: 'center', fontFamily: 'var(--font-sans)', color: 'var(--text)', fontSize: '13px' }}>{row[3]}</td>
                      <td style={{ padding: '9px 10px', textAlign: 'center', color: 'var(--muted)', fontSize: '13px' }}>{row[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <p className="g-p" style={{ marginTop: 16 }}>
            주의할 점은 <strong>기원전과 서기 사이에 「0년」이 없다</strong>는 것입니다. 서기 1년의 바로 앞 해가 기원전 1년이라, 결과가 기원전으로 넘어가면 단순 뺄셈이 1년 어긋납니다.
            예컨대 단기 1년에 공식을 그대로 적용하면 1 − 2333 = −2332가 나오지만 실제로는 <strong>기원전 2333년</strong>입니다.
            본 도구는 내부적으로 천문학식 연도(0년 = 기원전 1년)로 계산한 뒤 표시할 때 「기원전 N년」으로 바꾸므로 이 차이를 자동으로 처리합니다.
            간지 공식도 같은 천문학식 연도를 넣어야 맞습니다.
          </p>
        </div>

        {/* ── 2. 조선 27대 왕 연호표 ── */}
        <div>
          <h2 className="g-h2">조선 27대 왕 재위·기년표</h2>
          <p className="g-p">
            조선왕조실록의 기년은 원칙적으로 <strong style={{ color: 'var(--text)' }}>유년칭원법</strong> — 왕이 즉위한 <strong style={{ color: 'var(--text)' }}>이듬해</strong>를 원년(1년)으로 셉니다.
            예: 세종은 1418년에 즉위했고 원년은 1419년이므로, 세종 28년 = 1419 + 28 − 1 = <strong style={{ color: 'var(--text)' }}>1446년</strong> (훈민정음 반포).
            태조(개국)·세조·중종·인조(반정)는 예외로 즉위한 해가 곧 원년입니다.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['대수','왕명','재위 (서기)','원년 (1년)','주요 사건'].map((h, i) => (
                      <th scope="col" key={i} style={{ padding: '8px 10px', textAlign: i < 2 ? 'left' : 'center', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {JOSEON_KINGS.map((k, i) => (
                    <tr key={k.num} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '7px 10px', color: 'var(--muted)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{k.num}대</td>
                      <td style={{ padding: '7px 10px', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap' }}>{k.name}</td>
                      <td style={{ padding: '7px 10px', textAlign: 'center', fontFamily: 'var(--font-sans)', color: 'var(--text)', whiteSpace: 'nowrap' }}>{k.accAD}~{k.endAD}</td>
                      <td style={{ padding: '7px 10px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--cat-date)' }}>{k.wonAD}</td>
                      <td style={{ padding: '7px 10px', color: 'var(--muted)' }}>{k.event}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <p className="g-note">
            * 순종은 통용 표기(융희 4년 = 1910 경술국치)에 맞춰 융희 연호 기년(원년 1907)을 사용합니다.
            조선왕조실록의 순종 기년(원년 1908)과는 1년 차이가 있습니다.
          </p>
        </div>

        {/* ── 3. 60갑자 ── */}
        <div>
          <h2 className="g-h2">60갑자(六十甲子)란?</h2>
          <p className="g-p">
            10개의 천간(甲~癸)과 12개의 지지(子~亥)를 순서대로 짝지어 60년마다 반복되는 연도 표기입니다 (예: 2026년 = 병오년).
            천간이 양(갑·병·무·경·임)이면 지지도 양(자·인·진·오·신·술), 음이면 음이어야 하므로 갑축(甲丑) 같은 조합은 존재하지 않습니다 — 본 도구의 [간지 변환] 탭이 이를 자동 검증합니다.
            천간·지지의 전체 구성과 띠·환갑 등 60갑자 순환 원리는{' '}
            <Link href="/tools/date/lunar" style={{ color: 'var(--accent)', fontWeight: 600 }}>양력 음력 변환기</Link>에서 자세히 다룹니다.
          </p>
          <div style={{ background: 'var(--bg2)', border: '1px solid color-mix(in srgb, var(--cat-date) 20%, transparent)', borderRadius: 'var(--radius-m)', padding: '16px 18px' }}>
            <p style={{ fontSize: '13px', color: 'var(--cat-date-ink)', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '8px' }}>간지 공식</p>
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: '16px', fontWeight: 700, color: 'var(--text)', lineHeight: 1.7 }}>
              천간 = ((서기년 − 4) mod 10 + 10) mod 10<br />
              지지 = ((서기년 − 4) mod 12 + 12) mod 12
            </p>
          </div>
        </div>

        {/* ── 4. 한국 통합 연표 (단군~현재) (NEW) ── */}
        <div>
          <h2 className="g-h2">한국 통합 연표 (단군~현재)</h2>
          <p className="g-p">
            본 도구의 [역사 연표] 탭에서 70+ 사건을 시대별 필터로 조회 가능. 시대 구조:
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>시대</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>기간</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>주요 사건</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { e: '고조선', p: 'BC 2333 ~ BC 108', ev: '단군 건국 / 위만조선 / 한사군' },
                  { e: '삼국시대', p: 'BC 57 ~ AD 668', ev: '신라·고구려·백제 건국 / 살수대첩(612)' },
                  { e: '통일신라·발해', p: '676 ~ 935', ev: '삼국통일 / 발해 건국(698)' },
                  { e: '고려', p: '918 ~ 1392', ev: '왕건 건국 / 귀주대첩(1019) / 무신정변(1170) / 몽골 침입' },
                  { e: '조선', p: '1392 ~ 1897', ev: '훈민정음(1446) / 임진왜란(1592) / 병자호란(1636)' },
                  { e: '대한제국', p: '1897 ~ 1910', ev: '대한제국 선포 / 을사늑약(1905) / 경술국치(1910)' },
                  { e: '일제강점기', p: '1910 ~ 1945', ev: '3·1 운동(1919) / 윤봉길 의거(1932) / 광복(1945)' },
                  { e: '대한민국', p: '1948 ~ 현재', ev: '정부 수립 / 6·25(1950) / 6월 항쟁(1987) / 월드컵(2002)' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700 }}>{r.e}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--cat-date)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.p}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.ev}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 5. 동아시아 연호 동시 비교 (NEW) ── */}
        <div>
          <h2 className="g-h2">동아시아 연호 동시 비교</h2>
          <p className="g-p">
            같은 해가 나라마다 어떻게 적혔는지 비교한 표입니다. 본 도구의 [서기→연호] 탭은 단기·불기·간지·조선 왕 기년·대한제국 연호와
            일본 메이지 이후 연호, 중국 주요 연호(홍무·영락·강희·건륭·광서·선통·민국)를 한 번에 계산합니다.
            아래 표의 덴쇼·분로쿠·간에이·만력·숭정·숭덕처럼 도구 목록에 없는 연호는 대조용으로 함께 적었습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--muted)', fontWeight: 500 }}>서기</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--success)',     fontWeight: 600 }}>한국</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--cat-health)',     fontWeight: 600 }}>일본</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--cat-sports)',     fontWeight: 600 }}>중국(명·청·중화민국)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { ad: '1592', kr: '조선 선조 25년 (임진왜란)', jp: '덴쇼(天正) 20년 — 음력 12월 8일(양력 1593. 1. 10.) 분로쿠(文禄)로 개원', cn: '명 만력 20년' },
                  { ad: '1636', kr: '조선 인조 14년 (병자호란)', jp: '간에이 13년',      cn: '명 숭정 9년·청 숭덕 1년' },
                  { ad: '1894', kr: '조선 고종 31년 (갑오개혁)', jp: '메이지 27년 (청일전쟁)', cn: '청 광서 20년' },
                  { ad: '1910', kr: '대한제국 융희 4년 (경술국치)', jp: '메이지 43년',       cn: '청 선통 2년' },
                  { ad: '1919', kr: '대한민국 1년 — 임시정부 기년 (3·1 운동)', jp: '다이쇼 8년',       cn: '민국 8년' },
                  { ad: '1945', kr: '광복 (8·15)',                jp: '쇼와 20년 (패전)',   cn: '민국 34년' },
                  { ad: '2026', kr: '서기 2026년 (단기 4359)',     jp: '레이와 8년',         cn: '민국 115년 (대만)' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.ad}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontSize: 13 }}>{r.kr}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 13 }}>{r.jp}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 13 }}>{r.cn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 6. 한국 주요 역사 사건 30선 (NEW) ── */}
        <div>
          <h2 className="g-h2">한국 주요 역사 사건 20선</h2>
          <p className="g-p">
            학교 과제·시험 자주 출제되는 사건. 본 도구의 [역사 연표] 탭 검색에서 사건명 또는 연도 입력으로 즉시 조회.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>연도</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--muted)', fontWeight: 500 }}>사건</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left',  color: 'var(--muted)', fontWeight: 500 }}>당시 연호</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { y: 'BC 2333', ev: '단군왕검 고조선 건국',     era: '단기 1년' },
                    { y: '612',     ev: '살수대첩 (을지문덕)',      era: '고구려 영양왕 23년' },
                    { y: '676',     ev: '신라 삼국통일',             era: '신라 문무왕 16년' },
                    { y: '1019',    ev: '귀주대첩 (강감찬)',         era: '고려 현종 10년' },
                    { y: '1392',    ev: '조선 건국',                 era: '조선 태조 1년' },
                    { y: '1446',    ev: '훈민정음 반포',             era: '조선 세종 28년' },
                    { y: '1592',    ev: '임진왜란',                  era: '조선 선조 25년' },
                    { y: '1636',    ev: '병자호란',                  era: '조선 인조 14년' },
                    { y: '1876',    ev: '강화도 조약',               era: '조선 고종 13년' },
                    { y: '1894',    ev: '갑오개혁·동학농민운동',     era: '조선 고종 31년' },
                    { y: '1897',    ev: '대한제국 선포',             era: '대한제국 광무 1년' },
                    { y: '1905',    ev: '을사늑약',                  era: '대한제국 광무 9년' },
                    { y: '1910',    ev: '경술국치',                  era: '대한제국 융희 4년' },
                    { y: '1919',    ev: '3·1 운동·임시정부 수립',    era: '대한민국 원년 (임시정부 연호)' },
                    // 단기는 1948-09-25 「연호에 관한 법률」부터 공용 연호(아래 본문) — 1945년은 일본 쇼와 20년, 임시정부 기년으로 대한민국 27년(1918 + 27)
                    { y: '1945',    ev: '광복 (8·15)',               era: '쇼와 20년 · 임시정부 대한민국 27년' },
                    { y: '1948',    ev: '대한민국 정부 수립',         era: '대한민국 30년 (관보 1호)·단기 4281년' },
                    { y: '1950',    ev: '6·25 전쟁 발발',            era: '단기 4283년' },
                    { y: '1960',    ev: '4·19 혁명',                 era: '단기 4293년' },
                    { y: '1987',    ev: '6·10 민주항쟁',             era: '서기 1987년' },
                    { y: '2002',    ev: '한일 FIFA 월드컵',           era: '서기 2002년 (임오년)' },
                  ].map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '8px 12px', textAlign: 'right', color: 'var(--cat-date)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.y}</td>
                      <td style={{ padding: '8px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.ev}</td>
                      <td style={{ padding: '8px 12px', color: 'var(--muted)', fontSize: 13 }}>{r.era}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
        </div>

        {/* ── 7. 한국 기년법 사용 가이드 (NEW) ── */}
        <div>
          <h2 className="g-h2">한국에서 어떤 기년법을 쓰나?</h2>
          <p className="g-p">
            오늘날 공식 문서의 기준은 서기지만, 처음부터 그랬던 것은 아닙니다. 정부 수립 직후인 1948년 9월 「연호에 관한 법률」이 <strong>단기를 대한민국의 공용 연호</strong>로 정했고,
            1961년 말 법률을 바꿔 <strong>1962년 1월 1일부터 서력기원(서기)</strong>을 공용 연호로 삼았습니다.
            그래서 1948~1961년의 관보·신문·호적·토지 서류에는 「단기 4283년」처럼 적힌 경우가 많고, 여기서 2333을 빼면 서기 1950년이 됩니다.
            {/* 출처: historyEraData.ts ERAS 주석 — 건양(한국민족문화대백과), 임시정부 기년·관보 제1호(1948-09-01) */}
            그보다 앞서 1896~1897년에는 건양, 1897~1910년에는 대한제국의 광무·융희 연호를 썼고, 임시정부는 1919년을 대한민국 1년으로 세었습니다
            (정부 수립 직후 관보 제1호의 날짜도 「대한민국 30년」).
            옛 서류의 연도를 읽을 때는 먼저 어떤 기년법인지부터 확인하세요 — 상황별 쓰임은 아래와 같습니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            {[
              { t: '서기 (표준)', d: '학교·관공서·일반 모든 공식 문서. 한국 표준.' },
              { t: '불기', d: '사찰·법회·경전·불교 기념일 (석가모니 열반 BC 544 기준)' },
              { t: '단기', d: '1948~1961년 공용 연호. 지금은 대종교·개천절 행사 등에서 사용 (단군 BC 2333 기준)' },
              { t: '서기 + 간지', d: '결혼식·택일·돌잔치·환갑 등 전통 행사 (예: 갑진년)' },
              { t: '간지·연호', d: '제사·전통 행사·서예 작품 (예: 갑진년 봄)' },
              { t: '띠', d: '돌·생일·궁합·인연 (12지지 기반 — (서기 − 4)를 12로 나눈 나머지가 띠 순번)' },
            ].map((m, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--cat-date-ink)', marginBottom: '6px' }}>{m.t}</p>
                <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.6 }}>{m.d}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 자료 기준 및 한계 ── */}
        <div>
          <h2 className="g-h2">자료 기준 및 한계</h2>
          <p className="g-p">
            본 도구의 변환 기준과, 사료·표기 방식에 따라 결과가 달라질 수 있는 지점입니다.
          </p>
          <ul className="g-list">
            <li>
              <strong>조선 왕 기년</strong> — <a href="https://sillok.history.go.kr" target="_blank" rel="noopener noreferrer">조선왕조실록</a>(국사편찬위원회)
              연대목록의 유년칭원법 기준. 즉위한 해를 1년으로 세는 문헌과는 1년 차이가 날 수 있으며, 순종은 통용 표기에 맞춰 융희 연호 기년(원년 1907)을 씁니다.
            </li>
            <li>
              <strong>일본 연호</strong> — 개원 정령·관보 기준
              (레이와: <a href="https://elaws.e-gov.go.jp/document?lawid=431CO0000000143" target="_blank" rel="noopener noreferrer">元号を改める政令 ↗</a>).
              변환은 연 단위라 경계 연도(1912·1926·1989·2019)는 월일에 따라 두 연호가 병존합니다 — 1989년 1월 7일까지 쇼와 64년, 1월 8일부터 헤이세이 원년.
              계산기 결과에도 경계 연도 안내가 표시됩니다.
              메이지 이전에는 한 해 중간에 개원하는 일이 잦아, 예컨대 임진왜란이 난 1592년은 덴쇼 20년이었고 그해 음력 12월에야 분로쿠로 바뀌었습니다(일본 사료는 이 전쟁을 「분로쿠의 역」이라 부릅니다).
            </li>
            <li>
              <strong>민국 기년</strong> — 대만(중화민국)에서 현행 공식 사용
              (<a href="https://www.dgpa.gov.tw/" target="_blank" rel="noopener noreferrer">행정원 인사행정총처 ↗</a> 달력 기준, 2026년 = 민국 115년).
              중국 대륙은 1949년 이후 서기만 사용합니다.
            </li>
            <li>
              <strong>음력 기반 사료</strong> — 조선·중국 연호는 음력 기반이라 연말~연초의 사건은
              사료 날짜에 따라 서기 연도가 ±1년 다르게 표기될 수 있습니다. 논문·과제 등 정밀 인용에는 원사료의 월일을 확인하세요.
            </li>
          </ul>
        </div>

        {/* ── 8. FAQ (accordion) ── */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* ── 면책·기준 고지 ── */}
        <Disclaimer
          variant="default"
          sources={[
            { label: '조선왕조실록 (국사편찬위원회)', href: 'https://sillok.history.go.kr' },
            { label: '한국사데이터베이스', href: 'https://db.history.go.kr' },
          ]}
        >
          조선 왕 기년은 조선왕조실록의 유년칭원법(즉위 이듬해 = 원년)을 따릅니다.
          문헌·교재에 따라 즉위한 해를 1년으로 세는 방식(즉위년칭원)을 쓰면 1년 차이가 날 수 있으며,
          순종은 통용 표기에 맞춰 융희 연호 기년(원년 1907)을 사용합니다.
          음력·양력 경계(연말~연초)의 사건은 실제 날짜에 따라 서기 연도가 ±1년 다를 수 있습니다.
        </Disclaimer>

        {/* ── 관련 도구 — 앞 3개가 결과 아래 '이어서 해 볼 계산' ── */}
        <RelatedTools items={[
          { href: '/tools/date/age', desc: '만 나이 통일법 기준 나이' },
          { href: '/tools/date/dday', desc: '역사적 날짜·기념일까지 D-day' },
          { href: '/tools/life/zodiac', desc: '간지·띠·두 사람 궁합' },
          { href: '/tools/date/lunar', desc: '양력·음력 변환과 그날의 간지' },
          { href: '/tools/date/military', desc: '입대일 기준 전역일·복무율' },
          { href: '/tools/life/drake', desc: '문명이 이어지는 시간(L)으로 외계 문명 수 추정' },
        ]} />

      </div>
    </ToolPage>
  )
}
