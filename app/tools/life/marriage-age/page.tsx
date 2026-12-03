import MarriageAgeClient from './MarriageAgeClient'
import { COUPLES, LATEST, REGIONS, MEAN_HISTORY, ageRank, ageAtShare, peakAge, shareByAge } from './marriageAgeData'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/life/marriage-age',
  title: '결혼 나이 백분위 계산기 — 첫 결혼, 100명 중 몇 번째로 빨랐을까?',
  description: '첫 결혼한 나이(만)를 넣으면 2025년 초혼 부부 198,603쌍의 나이 분포로 100명 중 몇 번째인지 계산합니다. 평균 초혼 나이 33.85·31.62세, 1990년부터의 변화, 시도별 평균까지.',
  keywords: [
    '평균 결혼 나이', '평균 초혼 연령', '결혼 나이 계산기', '결혼 적령기',
    '남자 평균 결혼 나이', '여자 평균 결혼 나이', '초혼 나이 분포', '지역별 결혼 나이',
  ],
})

/* ── 빌드 시 계산 — 문장 속 숫자도 계산기와 같은 함수에서 ── */
const p1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const y2 = (n: number) => n.toFixed(2)
const josa = (w: string, a: string, b: string) => {
  const c = w.charCodeAt(w.length - 1)
  return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b)
}
const TOTAL = COUPLES[LATEST].total
const PREV = COUPLES['2024'].total
const NAT = REGIONS[0]
const R30M = ageRank('M', 30)!, R30F = ageRank('F', 30)!
const PEAK_M = peakAge('M'), PEAK_F = peakAge('F')
const MED_M = ageAtShare('M', 50), MED_F = ageAtShare('F', 50)
const BY35_M = shareByAge('M', 35), BY35_F = shareByAge('F', 35)
const BY29_M = shareByAge('M', 29), BY29_F = shareByAge('F', 29)
const H = MEAN_HISTORY
const HIST_YEARS = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]
const GAP_1990 = H[1990][0] - H[1990][1], GAP_2025 = H[2025][0] - H[2025][1]
const SIDO = REGIONS.slice(1)
const oldestM = SIDO.reduce((a, b) => (b.m25 > a.m25 ? b : a)), youngestM = SIDO.reduce((a, b) => (b.m25 < a.m25 ? b : a))
const oldestF = SIDO.reduce((a, b) => (b.f25 > a.f25 ? b : a)), youngestF = SIDO.reduce((a, b) => (b.f25 < a.f25 ? b : a))

/** 표 1 — 나이별 비율·누적 (만 24세 이하 · 25~39세 1세씩 · 40세 이상) */
const T1_AGES = Array.from({ length: 15 }, (_, i) => 25 + i)
const shareAt = (sex: 'M' | 'F', age: number) => ageRank(sex, age)!.same
const T1 = [
  { label: '24세 이하', m: shareByAge('M', 24), f: shareByAge('F', 24), cm: shareByAge('M', 24), cf: shareByAge('F', 24) },
  ...T1_AGES.map((a) => ({ label: `${a}세`, m: shareAt('M', a), f: shareAt('F', a), cm: shareByAge('M', a), cf: shareByAge('F', a) })),
  { label: '40세 이상', m: 100 - shareByAge('M', 39), f: 100 - shareByAge('F', 39), cm: 100, cf: 100 },
]

const FAQ_LD = [
  {
    q: '2025년 평균 결혼 나이는 몇 살인가요?',
    a: `통계청(국가데이터처) 인구동향조사의 ${LATEST}년 평균 초혼 나이는 <strong>남성 ${y2(NAT.m25)}세, 여성 ${y2(NAT.f25)}세</strong>입니다. 첫 결혼만 센 값이고, 재혼은 들어가지 않아요. 초혼 부부(남녀 모두 첫 결혼) ${TOTAL.toLocaleString('ko-KR')}쌍 가운데 가장 많이 결혼한 나이는 남성 만 ${PEAK_M.age}세(${p1(PEAK_M.share)}%), 여성 만 ${PEAK_F.age}세(${p1(PEAK_F.share)}%)였습니다.`,
  },
  {
    q: '서른 살에 결혼하면 빠른 편인가요?',
    a: `만 30세 남성은 ${LATEST}년에 처음 결혼한 남성 100명 중 <strong>${R30M.rank}번째</strong>쯤(더 일찍 결혼한 사람 ${p1(R30M.younger)}%)으로 빠른 편이고, 만 30세 여성은 ${R30F.rank}번째쯤(더 일찍 결혼 ${p1(R30F.younger)}%)으로 거의 한가운데입니다. 남성의 가운데 나이는 만 ${MED_M}세, 여성은 만 ${MED_F}세예요.`,
  },
  {
    q: '남녀 결혼 나이 차이는 얼마나 되나요?',
    a: `${LATEST}년 평균 초혼 나이 차이는 <strong>${y2(GAP_2025)}세</strong>(남성이 많음)입니다. 1990년에는 ${y2(GAP_1990)}세였으니 35년 사이 차이가 줄었어요. 같은 기간 남성은 ${y2(H[1990][0])}세에서 ${y2(H[2025][0])}세로, 여성은 ${y2(H[1990][1])}세에서 ${y2(H[2025][1])}세로 늦어졌습니다.`,
  },
  {
    q: '지역마다 결혼 나이가 다른가요?',
    a: `조금 다릅니다. ${LATEST}년 남성 평균 초혼 나이는 ${josa(oldestM.short, '이', '가')} ${y2(oldestM.m25)}세로 가장 많고 ${josa(youngestM.short, '이', '가')} ${y2(youngestM.m25)}세로 가장 적어요. 여성은 ${oldestF.short} ${y2(oldestF.f25)}세, ${youngestF.short} ${y2(youngestF.f25)}세입니다. 계산기 아래 &lsquo;지역별로 보면&rsquo;에서 내 지역의 평균과 나이 구간별 비율을 골라 볼 수 있어요.`,
  },
  {
    q: '재혼한 사람도 들어가나요?',
    a: `아니요. 순위는 <strong>남편과 아내가 모두 첫 결혼인 부부</strong>(초혼 부부, ${LATEST}년 ${TOTAL.toLocaleString('ko-KR')}쌍)만으로 계산합니다. 상대가 재혼인 첫 결혼까지 합친 초혼 남편은 ${NAT.mBands.reduce((a, b) => a + b, 0).toLocaleString('ko-KR')}명으로 조금 더 많고, 평균 초혼 나이와 지역별 비율은 이 넓은 쪽 기준이에요.`,
  },
  {
    q: '결혼 나이는 계속 늦어지고 있나요?',
    a: `길게 보면 그렇습니다. 남성 평균 초혼 나이는 2000년 ${y2(H[2000][0])}세 → 2010년 ${y2(H[2010][0])}세 → ${LATEST}년 ${y2(H[2025][0])}세로 올랐어요. 다만 최근에는 남성이 2023년 ${y2(H[2023][0])}세에서 ${LATEST}년 ${y2(H[2025][0])}세로 조금 내려왔고, 여성은 ${y2(H[2023][1])}세에서 ${y2(H[2025][1])}세로 계속 올랐습니다. 한 해 결혼 건수는 2024년 초혼 부부 ${PREV.toLocaleString('ko-KR')}쌍에서 ${LATEST}년 ${TOTAL.toLocaleString('ko-KR')}쌍으로 늘었어요.`,
  },
]

export default function MarriageAgePage() {
  return (
    <ToolPage width={760} slug="/tools/life/marriage-age">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/life/marriage-age" />결혼 나이 백분위 계산기
      </h1>
      <p className="tp-lead">
        첫 결혼한 나이(만)를 넣으면 {LATEST}년에 처음 결혼한 사람 100명 중 <strong style={{ color: 'var(--text)' }}>몇 번째로 이른 나이</strong>인지 알려 드려요. 통계청 혼인통계 기준.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`국가데이터처(구 통계청) 인구동향조사 혼인통계 ${LATEST}년 — 초혼 부부(남녀 모두 첫 결혼) ${TOTAL.toLocaleString('ko-KR')}쌍의 남편·아내 나이별 건수, 시도별 초혼 연령 구간과 평균 초혼 나이(KOSIS 2026-03-19 갱신)`}
        sources={[
          { label: 'KOSIS 초혼부부의 연령별 혼인', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B83A36' },
          { label: 'KOSIS 시도/초혼연령별 혼인', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B83A06' },
          { label: 'KOSIS 시도별 평균초혼연령', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B83A05' },
        ]}
      />

      <MarriageAgeClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 계산 방식 */}
        <section>
          <h2 className="g-h2">계산 방식 — {LATEST}년 초혼 부부를 나이순으로 세우기</h2>
          <p className="g-p">
            통계청 인구동향조사의 「초혼부부의 연령별 혼인」 표에는 {LATEST}년에 결혼한 초혼 부부 {TOTAL.toLocaleString('ko-KR')}쌍이 남편 나이·아내 나이별로 나와 있습니다.
            남편은 20~44세, 아내는 15~39세가 한 살 단위이고 그 바깥은 5세씩 묶여 있어요. 계산기는 이 건수를 그대로 더해 순위를 구합니다.
          </p>
          <ul className="g-list">
            <li><strong>나보다 일찍</strong> — 내 나이보다 어린 나이에 결혼한 건수의 비율</li>
            <li><strong>같은 나이</strong> — 나와 같은 만 나이에 결혼한 비율. 남성 만 30세는 {p1(R30M.same)}%나 돼서 {R30M.rankFrom}~{R30M.rankTo}번째 자리를 함께 씁니다.</li>
            <li><strong>몇 번째</strong> — 같은 나이 무리의 가운데 자리. 그래서 남성 만 30세는 {R30M.rank}번째로 나옵니다.</li>
            <li><strong>5세 묶음</strong> — 남편 45세 이상·아내 40세 이상처럼 묶인 나이는 그 안을 한 살씩 고르게 나눠 계산합니다.</li>
          </ul>
          <Callout tone="note" title="그 해에 결혼한 사람 중의 순위예요">
            이 순위는 &lsquo;{LATEST}년에 처음 결혼한 사람&rsquo; 안에서의 위치입니다. 같은 나이 사람 가운데 결혼한 비율(기혼율)과는 다른 질문이라,
            예를 들어 남성 만 35세가 {ageRank('M', 35)!.rank}번째로 나왔다고 해서 35세 남성의 {ageRank('M', 35)!.rank}%가 이미 결혼했다는 뜻은 아닙니다.
          </Callout>
        </section>

        {/* 2. 분포 표 */}
        <section>
          <h2 className="g-h2">첫 결혼 나이 분포 ({LATEST}년)</h2>
          <p className="g-p">
            남성은 만 {PEAK_M.age}세, 여성은 만 {PEAK_F.age}세에 가장 많이 결혼했습니다. 만 29세까지 결혼한 비율은 남성 {p1(BY29_M)}%·여성 {p1(BY29_F)}%이고,
            만 35세까지로 넓히면 남성 {p1(BY35_M)}%·여성 {p1(BY35_F)}%가 들어옵니다.
          </p>
          <DataFigure n={1} title={`${LATEST}년 초혼 부부의 나이별 비율과 누적 비율`} unit="단위: %"
            source={<>자료: 통계청 인구동향조사 「초혼부부의 연령별 혼인」 {LATEST}년({TOTAL.toLocaleString('ko-KR')}쌍) — 비율·누적은 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">나이</th>
                  <th scope="col" className="r">남편</th>
                  <th scope="col" className="r">남편 누적</th>
                  <th scope="col" className="r">아내</th>
                  <th scope="col" className="r">아내 누적</th>
                </tr>
              </thead>
              <tbody>
                {T1.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    <td className="r">{p1(r.m)}</td>
                    <td className="r">{p1(r.cm)}</td>
                    <td className="r">{p1(r.f)}</td>
                    <td className="r">{p1(r.cf)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 3. 변화 */}
        <section>
          <h2 className="g-h2">평균 초혼 나이는 35년 동안 어떻게 바뀌었나</h2>
          <p className="g-p">
            1990년 남성 {y2(H[1990][0])}세·여성 {y2(H[1990][1])}세였던 평균 초혼 나이는 {LATEST}년 {y2(H[2025][0])}세·{y2(H[2025][1])}세가 됐습니다.
            남성은 {p1(H[2025][0] - H[1990][0])}세, 여성은 {p1(H[2025][1] - H[1990][1])}세 늦어져 남녀 차이는 {y2(GAP_1990)}세에서 {y2(GAP_2025)}세로 줄었어요.
          </p>
          <DataFigure n={2} title="평균 초혼 나이 변화 (전국)" unit="단위: 세"
            source={<>자료: 통계청 인구동향조사 「시도별 평균초혼연령」 1990~{LATEST}년</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">연도</th>
                  <th scope="col" className="r">남편</th>
                  <th scope="col" className="r">아내</th>
                  <th scope="col" className="r">차이</th>
                </tr>
              </thead>
              <tbody>
                {HIST_YEARS.map((y) => (
                  <tr key={y}>
                    <th scope="row">{y}년</th>
                    <td className="r">{y2(H[y][0])}</td>
                    <td className="r">{y2(H[y][1])}</td>
                    <td className="r">{y2(H[y][0] - H[y][1])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            최근 몇 해는 흐름이 조금 다릅니다. 남성은 2023년 {y2(H[2023][0])}세를 정점으로 2024년 {y2(H[2024][0])}세, {LATEST}년 {y2(H[2025][0])}세로 소폭 내려왔고,
            여성은 같은 기간 {y2(H[2023][1])}세 → {y2(H[2024][1])}세 → {y2(H[2025][1])}세로 계속 올랐습니다. 몇 해의 움직임만으로 흐름이 바뀌었다고 말하기는 이르니 다음 해 통계를 함께 보는 편이 안전해요.
          </p>
        </section>

        {/* 4. 시도별 */}
        <section>
          <h2 className="g-h2">시도별 평균 초혼 나이 ({LATEST}년)</h2>
          <p className="g-p">
            남성은 {oldestM.short}({y2(oldestM.m25)}세)가 가장 많고 {youngestM.short}({y2(youngestM.m25)}세)가 가장 적으며, 여성은 {oldestF.short}({y2(oldestF.f25)}세)와 {youngestF.short}({y2(youngestF.f25)}세)가 양 끝입니다.
            시도 사이 차이는 남성 {p1(oldestM.m25 - youngestM.m25)}세, 여성 {p1(oldestF.f25 - youngestF.f25)}세로 크지 않아요.
          </p>
          <DataFigure n={3} title={`시도별 평균 초혼 나이 (${LATEST}년, 전년 대비)`} unit="단위: 세"
            source={<>자료: 통계청 인구동향조사 「시도별 평균초혼연령」 2024·{LATEST}년 — 전년 대비는 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">시도</th>
                  <th scope="col" className="r">남편</th>
                  <th scope="col" className="r">전년 대비</th>
                  <th scope="col" className="r">아내</th>
                  <th scope="col" className="r">전년 대비</th>
                </tr>
              </thead>
              <tbody>
                {REGIONS.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.short}</th>
                    <td className="r">{y2(r.m25)}</td>
                    <td className="r">{(r.m25 - r.m24 >= 0 ? '+' : '−') + Math.abs(r.m25 - r.m24).toFixed(2)}</td>
                    <td className="r">{y2(r.f25)}</td>
                    <td className="r">{(r.f25 - r.f24 >= 0 ? '+' : '−') + Math.abs(r.f25 - r.f24).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 5. 읽는 법 */}
        <section>
          <h2 className="g-h2">숫자를 읽을 때 기억할 것</h2>
          <ul className="g-list">
            <li><strong>만 나이로 넣으세요.</strong> 생일이 지났는지에 따라 한 살이 달라지고, 남성 만 {MED_M}세 근처에서는 한 살 차이가 순위를 10칸 가까이 옮깁니다.</li>
            <li><strong>첫 결혼만 셉니다.</strong> 재혼은 들어가지 않고, 순위의 기준은 두 사람 모두 첫 결혼인 부부입니다.</li>
            <li><strong>그 해의 결혼한 사람 기준입니다.</strong> 결혼을 늦추거나 하지 않는 사람이 늘면 같은 나이라도 순위가 앞쪽으로 당겨질 수 있어요.</li>
            <li><strong>예정이라면 예정일 기준으로.</strong> 결혼 예정이라면 그날의 만 나이를 넣어 보면 됩니다. 비교 대상은 {LATEST}년 통계라는 점만 기억하세요.</li>
          </ul>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="default"
            sources={[
              { label: 'KOSIS 초혼부부의 연령별 혼인(통계청)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B83A36' },
              { label: 'KOSIS 시도별 평균초혼연령(통계청)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B83A05' },
            ]}
          >
            순위는 {LATEST}년 초혼 부부의 나이별 건수로 계산한 그 해 결혼한 사람 안에서의 위치입니다. 결혼에 &lsquo;적당한 나이&rsquo;를 정하는 기준이 아니며, 5세로 묶인 나이는 고르게 나눠 본 추정입니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/life/gift-money', desc: '결혼식 축의금, 관계별로 얼마가 적당할까' },
          { href: '/tools/date/age', desc: '생일 기준 만 나이 바로 확인' },
          { href: '/tools/life/height-rank', desc: '같은 또래 100명 중 키는 몇 번째?' },
          { href: '/tools/finance/wealth-rank', desc: '내 순자산은 상위 몇 %?' },
          { href: '/tools/life/commute-time', desc: '출근 시간, 100명 중 몇 번째로 짧을까' },
          { href: '/tools/finance/housing-score', desc: '신혼부부 청약 전 가점 확인' },
        ]} />
      </div>
    </ToolPage>
  )
}
