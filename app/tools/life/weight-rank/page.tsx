import WeightRankClient from './WeightRankClient'
import {
  BANDS, NHIS_2024, MEASURED_2024, M2017, calcWeightRank, bandQuantiles, fitReport2017, lognormParams, weightRankQuickAnswer,
} from './weightRankData'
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
import QuickAnswer from '@/components/QuickAnswer'

export const metadata = buildMetadata({
  path: '/tools/life/weight-rank',
  title: '몸무게 백분위 계산기 — 내 몸무게, 같은 또래 100명 중 몇 번째?',
  description: '성별·나이·몸무게를 넣으면 2024 국민체력측정통계(성별·연령대별 평균·표준편차)로 같은 또래 100명 중 가벼운 쪽에서 몇 번째인지 계산합니다. 연령대별 평균 몸무게와 건강검진 평균 비교까지.',
  keywords: [
    '몸무게 백분위', '한국 평균 몸무게', '남자 평균 몸무게', '여자 평균 몸무게',
    '연령별 평균 체중', '몸무게 순위', '체중 상위 몇 프로', '국민체력측정 체중',
  ],
})

const kg1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** 받침 있으면 a, 없으면 b — '35~39세가' · '80세 이상이' */
const josa = (w: string, a: string, b: string) => {
  const c = w.charCodeAt(w.length - 1)
  return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b)
}

/* ── 빌드 시 계산 — 문장 속 숫자도 계산기와 같은 함수에서 ── */
const FIT_LOG = fitReport2017('lognormal')
const FIT_NORM = fitReport2017('normal')
const ROWS = BANDS.M.map((m, i) => ({ m, f: BANDS.F[i], qm: bandQuantiles(m), qf: bandQuantiles(BANDS.F[i]) }))
const M3034 = BANDS.M.find((b) => b.id === '30-34')!
const AT_MEAN = calcWeightRank('M', '30-34', String(M3034.mean))!
const EX_M = calcWeightRank('M', '25-29', '70')!
const EX_F = calcWeightRank('F', '25-29', '55')!
const SIGMA_M3034 = lognormParams(M3034.mean, M3034.sd).sigma
const M17_1924 = M2017.M['19-24']
const M24_1924 = BANDS.M[0]
const heaviest = (list: typeof BANDS.M) => list.reduce((a, b) => (b.mean > a.mean ? b : a))
const HM = heaviest(BANDS.M), HF = heaviest(BANDS.F)
/** 건강검진 10세 구간과 체력측정 5세 구간 두 개를 한 줄로 */
const DECADES = [
  { label: '20대', ids: ['19-24', '25-29'] }, { label: '30대', ids: ['30-34', '35-39'] }, { label: '40대', ids: ['40-44', '45-49'] },
  { label: '50대', ids: ['50-54', '55-59'] }, { label: '60대', ids: ['60-64', '65-69'] }, { label: '70대', ids: ['70-74', '75-79'] },
  { label: '80세 이상', ids: ['80+'] },
]
const pair = (sex: 'M' | 'F', ids: string[]) => ids.map((id) => kg1(BANDS[sex].find((b) => b.id === id)!.mean)).join(' · ')
const nhis = (sex: 'M' | 'F', label: string) => NHIS_2024[sex].byDecade.find((d) => d.label === label)!.mean
const N20M = MEASURED_2024.M[0].n, N20F = MEASURED_2024.F[0].n
/** 20대 여성: 건강검진 평균 − 체력측정 5세 구간 평균 중 무거운 쪽 (kg) */
const GAP_F20 = nhis('F', '20대') - Math.max(...BANDS.F.slice(0, 2).map((b) => b.mean))
/** 남성 10세 구간별 |체력측정 5세 구간 평균 − 건강검진 평균| 중 가장 큰 값 (kg) */
const MAX_GAP_M = Math.max(...DECADES.flatMap((d) => d.ids.map((id) => Math.abs(BANDS.M.find((b) => b.id === id)!.mean - nhis('M', d.label)))))

const FAQ_LD = [
  {
    q: '한국 남자·여자 평균 몸무게는 얼마인가요?',
    a: `국민건강보험공단 건강검진통계(2024년 일반건강검진 수검자)의 평균 체중은 <strong>남성 ${kg1(NHIS_2024.M.overall)}kg, 여성 ${kg1(NHIS_2024.F.overall)}kg</strong>입니다. 연령대별로는 국민체력측정통계(2024) 기준 남성은 ${josa(HM.label, '이', '가')} ${kg1(HM.mean)}kg으로 가장 무겁고, 여성은 ${josa(HF.label, '이', '가')} ${kg1(HF.mean)}kg으로 가장 무겁습니다. 이 계산기는 표준편차까지 나와 있는 국민체력측정통계를 씁니다.`,
  },
  {
    q: '남자 25~29세 70kg이면 몇 번째인가요?',
    a: `2024년 25~29세 남성 평균은 ${kg1(BANDS.M[1].mean)}kg(표준편차 ${kg1(BANDS.M[1].sd)}kg)입니다. 70kg은 100명을 가벼운 순으로 세우면 <strong>${EX_M.rankFromLight}번째</strong>쯤이고, 같은 나이대 여성 55kg은 ${EX_F.rankFromLight}번째쯤입니다(평균 ${kg1(BANDS.F[1].mean)}kg). 계산기에 직접 넣으면 분포 곡선 위의 자리와 다른 나이대에서의 순위까지 볼 수 있어요.`,
  },
  {
    q: '평균 몸무게인데 왜 50번째가 아니라 그보다 뒤인가요?',
    a: `몸무게는 무거운 쪽 꼬리가 긴 분포라 <strong>평균이 가운데 값(중앙값)보다 조금 무겁습니다</strong>. 30~34세 남성은 평균 ${kg1(M3034.mean)}kg인데 모델의 가운데 값은 ${kg1(AT_MEAN.median)}kg이라, 평균 몸무게인 사람은 100명 중 ${AT_MEAN.rankFromLight}번째에 섭니다. 아주 무거운 소수가 평균을 끌어올리기 때문이에요.`,
  },
  {
    q: '순위가 뒤쪽(무거운 쪽)이면 비만인가요?',
    a: '아니요. 이 계산기는 같은 성별·나이에서 몸무게만 줄 세운 것이라 키와 체성분을 보지 않습니다. 키가 큰 사람은 무거운 쪽에 서도 정상 체중일 수 있고, 가벼운 쪽이어도 키가 작으면 비만도가 높을 수 있어요. 비만도는 키와 함께 보는 <a href="/tools/health/bmi">BMI 계산기</a>로 확인하고, 건강 판단은 의료진과 상의하세요.',
  },
  {
    q: '데이터는 누구를 잰 것인가요?',
    a: `문화체육관광부·국민체육진흥공단의 「국민체력측정통계」(KOSIS) 체중 표입니다. KOSIS 통계설명자료에 따르면 2017년까지는 표본을 뽑아 재는 국민체력실태조사였고, 2019년 통계부터는 <strong>국민체력100 체력인증센터에서 측정한 자료</strong>를 이상치를 걸러 쓰는 방식으로 바뀌었습니다. 그래서 2024년 측정 인원(표의 빈도)은 20대 남성 ${N20M.toLocaleString('ko-KR')}명·20대 여성 ${N20F.toLocaleString('ko-KR')}명으로 나이대마다 크게 다르고, 2017년 표의 20대 빈도는 498명이었어요. 센터를 찾아 측정한 사람들의 기록이라 전 국민 평균과는 다를 수 있어, 본문 표에서 건강검진 평균과 함께 견줘 보세요.`,
  },
  {
    q: '왜 정규분포가 아니라 로그정규분포인가요?',
    a: `같은 해(2017)의 평균·표준편차로 두 모델을 만들어 국민체력측정통계가 공표한 2017년 체중 백분위(p5~p95, ${FIT_LOG.cells}칸)와 견줬더니, 로그정규분포의 차이가 평균 <strong>${kg1(FIT_LOG.meanAbsKg)}kg</strong>(백분위로 ${FIT_LOG.meanAbsPt}%p)으로 정규분포(${kg1(FIT_NORM.meanAbsKg)}kg, ${FIT_NORM.meanAbsPt}%p)보다 작았습니다. 몸무게처럼 0보다 크고 한쪽으로 늘어진 값에는 로그정규분포가 잘 맞는 편이에요.`,
  },
]

export default function WeightRankPage() {
  return (
    <ToolPage width={760} slug="/tools/life/weight-rank">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/life/weight-rank" />몸무게 백분위 계산기
      </h1>
      <p className="tp-lead">
        성별·나이·몸무게를 넣으면 같은 또래 100명을 가벼운 순으로 세웠을 때 <strong style={{ color: 'var(--text)' }}>몇 번째</strong>인지 알려 드려요. 2024 국민체력측정통계 기준.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="문화체육관광부·국민체육진흥공단 「국민체력측정통계」 2024년 체중(국민체력100 체력인증센터 측정 자료, 성별·5세 연령대별 평균·표준편차, KOSIS 2026-04-01 갱신)으로 로그정규분포를 만들어 추정. 교차 확인: 국민건강보험공단 건강검진통계 2024 평균 체중"
        sources={[
          { label: 'KOSIS 국민체력측정통계 — 체중 변화: 성인 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020278' },
          { label: 'KOSIS 국민체력측정통계 — 체중 변화: 성인 여자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020277' },
          { label: 'KOSIS 국민체력측정통계 — 노인기 체중 변화: 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1029882' },
          { label: 'KOSIS 국민체력측정통계 — 노인기 체중 변화: 여자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1029883' },
          { label: 'KOSIS 국민체력측정통계 — 체중 백분위 규준(남자)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1025753' },
          { label: 'KOSIS 건강검진통계 — 시도별 연령별 성별 평균 체중', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=350&tblId=DT_35007_N132' },
        ]}
      />

      <WeightRankClient />

      <GuideDivider />
      <QuickAnswer {...weightRankQuickAnswer()} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 계산 방식 */}
        <section>
          <h2 className="g-h2">계산 방식 — 평균과 표준편차로 그린 로그정규분포</h2>
          <p className="g-p">
            국민체력측정통계의 체중 표에는 성별·5세 연령대마다 <strong>평균과 표준편차</strong>만 있고, 사람마다의 기록이나 최근 해의 백분위표는 없습니다.
            그래서 두 숫자로 분포 모양을 정한 뒤 그 분포에서 내 몸무게보다 가벼운 사람의 비율을 구합니다. 몸무게는 0보다 크고 무거운 쪽으로 꼬리가 길게 늘어지는 값이라,
            좌우가 대칭인 정규분포 대신 <strong>로그정규분포</strong>(몸무게에 로그를 씌우면 정규분포가 되는 모양)를 씁니다.
          </p>
          <ul className="g-list">
            <li><strong>모양 정하기</strong> — σ² = ln(1 + (표준편차 ÷ 평균)²), μ = ln(평균) − σ² ÷ 2. 이렇게 하면 분포의 평균·표준편차가 표의 값과 정확히 같아집니다.</li>
            <li><strong>나보다 가벼운 비율</strong> — Φ((ln 몸무게 − μ) ÷ σ). Φ는 표준정규분포의 누적확률입니다.</li>
            <li><strong>100명 중 자리</strong> — 가벼운 사람이 p%면 p명 다음, 곧 ⌊p⌋ + 1번째로 셉니다. 30~34세 남성의 σ는 {SIGMA_M3034.toFixed(3)}입니다.</li>
          </ul>
          <p className="g-p">
            모델이 맞는지는 같은 통계가 공표한 마지막 백분위표(2017년)로 확인했습니다. 2017년 평균·표준편차로 만든 로그정규분포의 분위를 공표 백분위 {FIT_LOG.cells}칸(p5~p95, 원표의 오기 2칸 제외)과 견주면
            차이가 <strong>평균 {kg1(FIT_LOG.meanAbsKg)}kg</strong>, 가운데(p25~p75)만 보면 {kg1(FIT_LOG.midAbsKg)}kg이었고, 같은 방법의 정규분포는 평균 {kg1(FIT_NORM.meanAbsKg)}kg이었습니다.
            가장 큰 차이는 {kg1(FIT_LOG.maxAbsKg)}kg으로 분포 끝(p5·p95)에서 나왔기 때문에, 계산기는 아주 가볍거나 무거운 쪽의 순위를 &lsquo;끝자리&rsquo;로 읽도록 안내합니다.
          </p>
          <Callout tone="note" title="평균 몸무게는 50번째가 아니다">
            30~34세 남성 평균은 {kg1(M3034.mean)}kg이지만 모델의 가운데 값은 {kg1(AT_MEAN.median)}kg입니다. 평균 몸무게인 사람은 100명 중 {AT_MEAN.rankFromLight}번째에 서요.
            무거운 쪽의 소수가 평균을 끌어올리기 때문에, 몸무게 이야기에서 &lsquo;평균&rsquo;은 &lsquo;보통 사람&rsquo;보다 조금 무거운 쪽을 가리킵니다.
          </Callout>
        </section>

        {/* 2. 연령대별 평균 */}
        <section>
          <h2 className="g-h2">연령대별 평균 몸무게 (2024년)</h2>
          <p className="g-p">
            계산기가 쓰는 값 그대로입니다. 남성은 {HM.label}({kg1(HM.mean)}kg)에서 가장 무겁고 그 뒤로 나이가 들수록 가벼워지며, 여성은 {HF.label}({kg1(HF.mean)}kg)에서 가장 무겁지만
            20대부터 70대까지의 차이가 남성보다 훨씬 작습니다. 한 해에 여러 나이를 함께 잰 자료라, 나이가 들며 달라지는 몫과 세대 차이가 섞여 있다는 점은 감안해야 합니다.
          </p>
          <DataFigure n={1} title="성별·연령대별 몸무게 평균과 가운데 50% 범위 (2024)" unit="단위: kg"
            source={<>자료: 국민체력측정통계 2024(평균·표준편차) — 가운데 50%(25~75%) 범위는 같은 값으로 만든 로그정규분포의 추정</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">연령대</th>
                  <th scope="col" className="r">남성 평균(표준편차)</th>
                  <th scope="col" className="r">남성 가운데 50%</th>
                  <th scope="col" className="r">여성 평균(표준편차)</th>
                  <th scope="col" className="r">여성 가운데 50%</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(({ m, f, qm, qf }) => (
                  <tr key={m.id}>
                    <th scope="row">{m.label}</th>
                    <td className="r">{kg1(m.mean)} ({kg1(m.sd)})</td>
                    <td className="r">{kg1(qm[1])}~{kg1(qm[3])}</td>
                    <td className="r">{kg1(f.mean)} ({kg1(f.sd)})</td>
                    <td className="r">{kg1(qf[1])}~{kg1(qf[3])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            표준편차는 남성 20대 초반이 {kg1(M24_1924.sd)}kg으로 가장 커서 같은 나이에서도 몸무게가 많이 퍼져 있습니다. 같은 표의 2017년 값(평균 {kg1(M17_1924.mean)}kg, 표준편차 {kg1(M17_1924.sd)}kg)과 견주면
            19~24세 남성 평균은 {kg1(M24_1924.mean - M17_1924.mean)}kg 무거워졌습니다. 다만 2017년까지는 표본조사, 2019년부터는 국민체력100 체력인증센터 측정 자료로 조사 방식이 바뀌어 그 차이를 그대로 &lsquo;체중 증가&rsquo;로 읽기는 어렵습니다.
          </p>
        </section>

        {/* 3. 두 통계 비교 */}
        <section>
          <h2 className="g-h2">두 공식 통계 견주기 — 체력측정과 건강검진</h2>
          <p className="g-p">
            몸무게 평균은 국민건강보험공단 건강검진통계에도 있습니다. 일반건강검진을 받은 사람 전체의 평균이라 인원은 훨씬 많지만 10세 구간 평균만 있고 표준편차가 없어 순위 계산에는 쓰지 못합니다.
            대신 같은 해(2024) 두 통계의 평균을 나란히 놓으면 계산기의 기준이 어느 쪽으로 기울어 있는지 볼 수 있어요.
          </p>
          <DataFigure n={2} title="2024년 평균 몸무게 — 국민체력측정(5세 구간 두 칸) vs 건강검진(10세 구간)" unit="단위: kg"
            source={<>자료: 국민체력측정통계 2024 · 국민건강보험공단 건강검진통계 2024(일반건강검진, 전국)</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">나이</th>
                  <th scope="col" className="r">남성 체력측정</th>
                  <th scope="col" className="r">남성 건강검진</th>
                  <th scope="col" className="r">여성 체력측정</th>
                  <th scope="col" className="r">여성 건강검진</th>
                </tr>
              </thead>
              <tbody>
                {DECADES.map((d) => (
                  <tr key={d.label}>
                    <th scope="row">{d.label}</th>
                    <td className="r">{pair('M', d.ids)}</td>
                    <td className="r">{kg1(nhis('M', d.label))}</td>
                    <td className="r">{pair('F', d.ids)}</td>
                    <td className="r">{kg1(nhis('F', d.label))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            남성은 두 통계의 차이가 가장 큰 칸도 {kg1(MAX_GAP_M)}kg이라 대체로 비슷하게 움직입니다. 눈에 띄는 곳은 20대 여성으로, 체력측정 평균({pair('F', ['19-24', '25-29'])}kg)이 건강검진 평균({kg1(nhis('F', '20대'))}kg)보다
            {kg1(GAP_F20)}kg 이상 가볍습니다. 체력측정 통계는 국민체력100 체력인증센터를 찾아 측정한 사람들의 자료라 누가 측정하러 왔는지에 따라 평균이 달라질 수 있어요. 20대 여성이라면 계산기의 순위가 건강검진 기준으로 볼 때보다 조금 뒤(무거운 쪽)로 나올 수 있다는 뜻입니다.
          </p>
        </section>

        {/* 4. 읽는 법 */}
        <section>
          <h2 className="g-h2">몸무게 순위를 읽을 때 기억할 것</h2>
          <ul className="g-list">
            <li><strong>순위는 체형 판정이 아닙니다.</strong> 키·근육량·체지방을 보지 않으니 비만도는 BMI·허리둘레 같은 지표로 따로 봐야 합니다.</li>
            <li><strong>측정 조건을 맞추세요.</strong> 아침 공복과 저녁 식사 뒤 몸무게는 다르고, 옷 무게도 더해집니다. 같은 조건에서 잰 값을 넣어야 순위 변화를 비교할 수 있어요.</li>
            <li><strong>분포의 끝은 거칠게 읽으세요.</strong> 가벼운·무거운 5% 바깥은 모델 오차가 커서 &lsquo;끝자리&rsquo; 정도로만 보는 편이 정직합니다.</li>
            <li><strong>나이대를 바꿔 보세요.</strong> 같은 몸무게라도 평균이 가벼운 나이대에서는 뒤쪽에 섭니다. 결과 아래 &lsquo;다른 나이라면?&rsquo; 칸에서 한눈에 볼 수 있어요.</li>
          </ul>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="medical"
            sources={[
              { label: 'KOSIS 국민체력측정통계(문화체육관광부·국민체육진흥공단)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020278' },
              { label: 'KOSIS 건강검진통계(국민건강보험공단)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=350&tblId=DT_35007_N132' },
            ]}
          >
            순위는 2024 국민체력측정통계의 성별·연령대별 평균·표준편차로 만든 로그정규분포 추정치입니다. 국민체력100 체력인증센터에서 측정한 사람들의 통계라 전 국민 분포와 다를 수 있고, 몸무게만으로 건강 상태를 판단할 수 없습니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/health/bmi', desc: '키와 함께 보는 비만도 — 대한비만학회·WHO 기준' },
          { href: '/tools/life/height-rank', desc: '같은 또래 100명 중 키는 몇 번째?' },
          { href: '/tools/sports/fitness-rank', desc: '악력·윗몸일으키기·유연성·오래달리기 백분위' },
          { href: '/tools/health/bmr', desc: '몸무게로 보는 하루 기초대사량' },
          { href: '/tools/health/weightloss', desc: '목표 체중까지 걸리는 기간' },
          { href: '/tools/finance/wealth-rank', desc: '내 순자산은 상위 몇 %?' },
        ]} />
      </div>
    </ToolPage>
  )
}
