import CommuteTimeClient from './CommuteTimeClient'
import {
  REGIONS, MODES, BAND_LABELS, WORKDAYS_PER_YEAR, commuteRank, bandShares, shareOver60, shareUnder30, yearlyHours,
} from './commuteData'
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
  path: '/tools/life/commute-time',
  title: '출퇴근 시간 백분위 계산기 — 내 출근길, 100명 중 몇 번째로 길까?',
  description: '편도 출근 시간(분)을 넣으면 2025 인구주택총조사 통근 인구 2,449만 명의 소요시간 분포로 100명 중 몇 번째인지 계산합니다. 지역·출근 수단별 비교와 1년 출퇴근 시간까지.',
  keywords: [
    '출퇴근 시간 평균', '통근 시간 평균', '출근 시간 상위', '서울 출근 시간',
    '지역별 통근 시간', '출퇴근 1시간', '통근시간 통계', '인구주택총조사 통근',
  ],
})

/* ── 빌드 시 계산 — 문장 속 숫자도 계산기와 같은 함수에서 ── */
const p1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const man = (n: number) => `${Math.round(n / 10_000).toLocaleString('ko-KR')}만`
const NAT = REGIONS[0]
const SIDO = REGIONS.slice(4)
const findR = (id: string) => REGIONS.find((r) => r.id === id)!
const SEOUL = findR('서울특별시'), GG = findR('경기도'), INC = findR('인천광역시')
const NAT_SHARES = bandShares(NAT)
const NAT_U30 = shareUnder30(NAT), NAT_O60 = shareOver60(NAT)
/** 가운데(누적 50%)가 들어 있는 구간 */
const MEDIAN_BAND = (() => { let c = 0; for (let i = 0; i < NAT_SHARES.length; i++) { c += NAT_SHARES[i]; if (c >= 50) return i } return 6 })()
const R40 = commuteRank(NAT, 40)!, R60 = commuteRank(NAT, 60)!, R60S = commuteRank(SEOUL, 60)!
const SUBWAY = MODES.find((m) => m.id === '전철,지하철')!, CAR = MODES.find((m) => m.id === '승용차,승합차(벤)')!, MULTI = MODES.find((m) => m.id === '복합수단')!
const longestSido = SIDO.reduce((a, b) => (shareOver60(b) > shareOver60(a) ? b : a))
const shortestSido = SIDO.reduce((a, b) => (shareOver60(b) < shareOver60(a) ? b : a))
const HOURS_40 = yearlyHours(40)
const MODE_ROWS = [...MODES].sort((a, b) => b.total - a.total)

const FAQ_LD = [
  {
    q: '한국 직장인 평균 출근 시간은 얼마나 되나요?',
    a: `2025 인구주택총조사의 통근 표는 시간을 7개 구간으로만 내서 &lsquo;평균 몇 분&rsquo;은 나오지 않습니다. 구간으로 보면 전국 통근자 ${man(NAT.total)} 명 가운데 <strong>${p1(NAT_U30)}%가 편도 30분 미만, ${p1(NAT_O60)}%가 1시간 이상</strong>이고, 한가운데 사람은 ${BAND_LABELS[MEDIAN_BAND]} 구간에 있습니다.`,
  },
  {
    q: '출근에 1시간 걸리면 긴 편인가요?',
    a: `전국 통근자 기준으로 편도 60분은 짧은 쪽에서 <strong>${R60.rank}번째</strong>쯤이라 긴 편입니다. 다만 서울에 사는 통근자끼리 견주면 ${R60S.rank}번째로, 서울은 1시간 이상 걸리는 사람이 ${p1(shareOver60(SEOUL))}%나 돼서 체감이 다릅니다.`,
  },
  {
    q: '어느 지역이 출근 시간이 가장 긴가요?',
    a: `편도 1시간 이상 걸리는 통근자 비율이 가장 높은 시도는 <strong>${longestSido.short}(${p1(shareOver60(longestSido))}%)</strong>이고, 경기 ${p1(shareOver60(GG))}%·인천 ${p1(shareOver60(INC))}%가 뒤를 잇습니다. 가장 낮은 곳은 ${shortestSido.short}(${p1(shareOver60(shortestSido))}%)예요. 시도는 사는 곳 기준이라 경기·인천에 살며 서울로 출근하는 사람은 경기·인천에 들어갑니다.`,
  },
  {
    q: '지하철로 출근하면 얼마나 걸리나요?',
    a: `전철·지하철로 출근하는 사람(전국 ${man(SUBWAY.total)} 명)은 ${p1(shareOver60(SUBWAY))}%가 편도 1시간 이상입니다. 승용차·승합차는 ${p1(shareOver60(CAR))}%, 여러 수단을 갈아타는 사람은 ${p1(shareOver60(MULTI))}%예요. 교통수단은 최종 목적지까지 &lsquo;주로&rsquo; 이용한 수단 기준으로 집계됩니다.`,
  },
  {
    q: '왕복 시간을 넣어도 되나요?',
    a: '통계표는 출근 기준이고, 통계청은 소요시간을 집에서 근무지에 도착하는 데 걸리는 평균 시간으로 정의합니다(2020년 조사 보고서). 그래서 <strong>편도 시간</strong>을 넣어야 맞습니다. 출퇴근 왕복이 1시간 30분이라면 45분을 넣으세요. 계산기 아래의 1년 출퇴근 시간은 넣은 편도 시간을 두 배로 해서 계산합니다.',
  },
  {
    q: '학생 통학 시간도 들어 있나요?',
    a: `아니요. 같은 표에 통학도 있지만 이 계산기는 일하러 다니는 <strong>통근</strong> 인구만 씁니다. 일과 학업을 함께 하는 사람은 조사에서 주된 활동 하나로만 집계됐어요(표 각주). 통근 인구에는 12세 이상의 내국인과 외국인이 모두 들어갑니다.`,
  },
]

export default function CommuteTimePage() {
  return (
    <ToolPage width={760} slug="/tools/life/commute-time">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/life/commute-time" />출퇴근 시간 백분위 계산기
      </h1>
      <p className="tp-lead">
        편도 출근 시간을 넣으면 통근자 100명을 출근이 짧은 순으로 세웠을 때 <strong style={{ color: 'var(--text)' }}>몇 번째</strong>인지 알려 드려요. 2025 인구주택총조사 기준.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`국가데이터처(구 통계청) 2025 인구주택총조사 표본(20%) — 통근·통학별/소요시간별/이용 교통수단별 인구(12세 이상) 중 통근 인구 ${NAT.total.toLocaleString('ko-KR')}명의 소요시간 7개 구간(KOSIS 2026-11-24 갱신). 구간 안은 고르게 퍼져 있다고 보고 보간`}
        sources={[
          { label: 'KOSIS 통근·통학별/소요시간별/이용 교통수단별 인구(2025)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1PA2504' },
          { label: '국가데이터처 인구주택총조사', href: 'https://www.census.go.kr' },
        ]}
      />

      <CommuteTimeClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 계산 방식 */}
        <section>
          <h2 className="g-h2">계산 방식 — 7개 시간 구간을 이어 붙여 줄 세우기</h2>
          <p className="g-p">
            2025 인구주택총조사 표본(20%) 결과에는 통근하는 사람 {NAT.total.toLocaleString('ko-KR')}명(가중값으로 전국을 추정한 수)이 출근에 걸리는 시간별로 나와 있습니다.
            시간은 {BAND_LABELS.join(' · ')}의 7개 구간뿐이라, 구간 안에서는 사람들이 고르게 퍼져 있다고 보고 선형으로 이어 붙입니다. 묶음 자료에서 백분위를 구할 때 흔히 쓰는 방법이에요.
          </p>
          <ul className="g-list">
            <li><strong>짧은 사람 비율</strong> — 내 구간보다 짧은 구간 사람 전부 + 내 구간 사람 × (구간 안에서 내가 지나온 몫)</li>
            <li><strong>예시</strong> — 전국에서 편도 40분이면 30~45분 구간의 {Math.round(((40 - 30) / 15) * 100)}% 지점이라 짧은 쪽에서 {R40.rank}번째입니다. 같은 구간 사람이 {p1(R40.inBand)}%라 실제 자리는 {R40.rankFrom}~{R40.rankTo}번째 사이 어딘가예요.</li>
            <li><strong>120분 이상</strong> — 위 끝이 없어서 120~180분에 고르게 있다고 둡니다. 전국 통근자의 {p1(NAT_SHARES[6])}%라 결과에 주는 영향은 작습니다.</li>
          </ul>
          <Callout tone="note" title="1년이면 얼마나 될까">
            편도 40분이면 하루 왕복 80분, 주 5일씩 50주({WORKDAYS_PER_YEAR}일)면 1년에 약 {Math.round(HOURS_40).toLocaleString('ko-KR')}시간을 길 위에서 보냅니다. 하루 24시간으로 치면 {Math.round(HOURS_40 / 24)}일쯤이에요.
          </Callout>
        </section>

        {/* 2. 지역별 */}
        <section>
          <h2 className="g-h2">지역별 출근 시간 (2025)</h2>
          <p className="g-p">
            사는 곳에 따라 출근 시간의 모양이 크게 다릅니다. 편도 1시간 이상 걸리는 사람이 가장 많은 곳은 {longestSido.short}({p1(shareOver60(longestSido))}%)이고,
            가장 적은 곳은 {shortestSido.short}({p1(shareOver60(shortestSido))}%)입니다. 수도권 세 곳은 모두 30%를 넘어요.
          </p>
          <DataFigure n={1} title="시도별 통근자의 편도 출근 시간" unit="단위: 명, %"
            source={<>자료: 2025 인구주택총조사 표본(20%) 「통근·통학별/소요시간별/이용 교통수단별 인구」 통근 — 비율과 40분 순위는 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">사는 곳</th>
                  <th scope="col" className="r">통근자</th>
                  <th scope="col" className="r">30분 미만</th>
                  <th scope="col" className="r">1시간 이상</th>
                  <th scope="col" className="r">40분이면</th>
                </tr>
              </thead>
              <tbody>
                {[NAT, ...SIDO].map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.short}</th>
                    <td className="r">{r.total.toLocaleString('ko-KR')}</td>
                    <td className="r">{p1(shareUnder30(r))}</td>
                    <td className="r">{p1(shareOver60(r))}</td>
                    <td className="r">{commuteRank(r, 40)!.rank}번째</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            &lsquo;40분이면&rsquo; 칸은 그 시도 통근자 100명 중 짧은 쪽에서 몇 번째인지입니다. 같은 40분이 서울에서는 {commuteRank(SEOUL, 40)!.rank}번째로 중간쯤이지만
            {' '}{shortestSido.short}에서는 {commuteRank(shortestSido, 40)!.rank}번째로 꽤 긴 편이에요. 출근길이 길다고 느낀다면 어느 무리와 견주는지부터 정해야 하는 이유입니다.
          </p>
        </section>

        {/* 3. 수단별 */}
        <section>
          <h2 className="g-h2">출근 수단별 시간 (전국)</h2>
          <p className="g-p">
            교통수단별 표는 전국만 있습니다. 승용차·승합차로 출근하는 사람이 {man(CAR.total)} 명으로 가장 많고, 1시간 이상 걸리는 비율은 여러 수단을 갈아타는 사람({p1(shareOver60(MULTI))}%)과
            전철·지하철({p1(shareOver60(SUBWAY))}%)에서 높습니다.
          </p>
          <DataFigure n={2} title="출근 수단별 편도 출근 시간 (전국 통근자)" unit="단위: 명, %"
            source={<>자료: 2025 인구주택총조사 표본(20%) — 최종 통근지까지 주로 이용하는 수단 기준(표 각주). 택시·개인형 이동장치의 60분 이상 칸은 표에서 &lsquo;-&rsquo;</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">출근 수단</th>
                  <th scope="col" className="r">통근자</th>
                  <th scope="col" className="r">30분 미만</th>
                  <th scope="col" className="r">1시간 이상</th>
                </tr>
              </thead>
              <tbody>
                {MODE_ROWS.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.short}</th>
                    <td className="r">{m.total.toLocaleString('ko-KR')}</td>
                    <td className="r">{p1(shareUnder30(m))}</td>
                    <td className="r">{p1(shareOver60(m))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 4. 응답 모양 */}
        <section>
          <h2 className="g-h2">45~60분 구간이 유난히 적은 이유</h2>
          <p className="g-p">
            전국 분포를 보면 30~45분이 {p1(NAT_SHARES[2])}%, 60~90분이 {p1(NAT_SHARES[4])}%인데 그 사이 45~60분은 {p1(NAT_SHARES[3])}%뿐입니다.
            사람들이 걸리는 시간을 &lsquo;30분&rsquo;, &lsquo;1시간&rsquo;처럼 어림해 답하면 50분쯤 걸리는 사람도 60분 이상 구간으로 들어가기 때문으로 보여요(통계표에는 이유가 적혀 있지 않습니다).
          </p>
          <p className="g-p">
            그래서 이 계산기에서 50분과 60분의 순위 차이는 실제보다 크게 보일 수 있습니다. 구간 경계 근처라면 결과 카드의 &lsquo;같은 구간&rsquo; 범위({R60.rankFrom}~{R60.rankTo}번째처럼)를 함께 읽는 편이 정확해요.
          </p>
        </section>

        {/* 5. 읽는 법 */}
        <section>
          <h2 className="g-h2">결과를 읽을 때 기억할 것</h2>
          <ul className="g-list">
            <li><strong>편도 기준입니다.</strong> 왕복이면 절반을 넣으세요.</li>
            <li><strong>사는 곳 기준입니다.</strong> 시도는 일터가 아니라 집이 있는 곳이에요.</li>
            <li><strong>평소의 평균 시간입니다.</strong> 2020년 인구주택총조사 보고서는 소요시간을 &lsquo;평소 살고 있는 집에서 근무지 또는 학교(원)에 도착하는데 소요되는 평균시간&rsquo;으로 정의했어요. 날마다 다른 시간이나 재택 근무일은 따로 나뉘지 않으니 평소 평균을 넣으세요.</li>
            <li><strong>다른 해와 단순 비교는 피하세요.</strong> 2020년 조사 표와 견주면 1시간 이상 긴 구간의 크기가 크게 달라, 집계 방식의 차이일 수 있어 이 계산기는 2025년만 씁니다.</li>
          </ul>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="default"
            sources={[
              { label: 'KOSIS 통근·통학별/소요시간별/이용 교통수단별 인구(국가데이터처)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1PA2504' },
            ]}
          >
            순위는 2025 인구주택총조사 표본(20%) 통근 인구의 소요시간 구간 건수를 구간 안에서 고르게 나눠 본 추정치입니다. 표본조사 가중값이라 합계가 몇 명 다를 수 있고, 1년 출퇴근 시간은 {WORKDAYS_PER_YEAR}일 출근을 가정한 어림입니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/finance/salary', desc: '출퇴근 시간까지 넣은 체감 시급은?' },
          { href: '/tools/finance/car-cost', desc: '자차 출근이면 1년 유지비는 얼마' },
          { href: '/tools/unit/fuel-economy', desc: '출퇴근 주행 연비·연료비 환산' },
          { href: '/tools/life/marriage-age', desc: '첫 결혼 나이, 100명 중 몇 번째?' },
          { href: '/tools/life/height-rank', desc: '같은 또래 100명 중 키는 몇 번째?' },
          { href: '/tools/finance/wealth-rank', desc: '내 순자산은 상위 몇 %?' },
        ]} />
      </div>
    </ToolPage>
  )
}
