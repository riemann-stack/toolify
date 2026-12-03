import FitnessRankClient from './FitnessRankClient'
import {
  ITEMS, MS2024, NFA_CUT, N2024, BAND_LABEL, calcFitness, bandMarks, bandsOf, fitReport2017, quantile, type ItemId, type Sex,
} from './fitnessRankData'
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
  path: '/tools/sports/fitness-rank',
  title: '체력 백분위 계산기 — 악력·윗몸일으키기·유연성·오래달리기 상위 몇 %?',
  description: '악력·윗몸일으키기·앉아윗몸앞으로굽히기·20m 왕복오래달리기 기록을 넣으면 2024 국민체력측정통계로 같은 성별·나이 100명 중 상위 몇 %인지 계산합니다. 연령대별 평균 기록과 국민체력100 인증기준 비교까지.',
  keywords: [
    '악력 평균', '악력 상위 몇 프로', '연령별 악력', '윗몸일으키기 평균',
    '20m 왕복오래달리기 기준', '국민체력100 등급', '체력 백분위', '앉아윗몸앞으로굽히기 평균',
  ],
})

/* ── 빌드 시 계산 — 문장 속 숫자도 계산기와 같은 함수에서 ── */
const f1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const FITS = ITEMS.map((it) => ({ it, norm: fitReport2017(it.id, 'normal'), logn: fitReport2017(it.id, 'lognormal') }))
const peak = (id: ItemId, sex: Sex) => {
  const e = Object.entries(MS2024[id][sex]).reduce((a, b) => (b[1][0] > a[1][0] ? b : a))
  return { band: BAND_LABEL[e[0]], mean: e[1][0] }
}
const GRIP_PM = peak('grip', 'M'), GRIP_PF = peak('grip', 'F')
const G50_3034 = calcFitness('grip', 'M', '30-34', '50')!
const G50_6064 = calcFitness('grip', 'M', '60-64', '50')!
const G30_F2529 = calcFitness('grip', 'F', '25-29', '30')!
const SIT_M2529 = bandMarks('situps', 'M', '25-29'), SIT_F2529 = bandMarks('situps', 'F', '25-29')
const SH_CUT_M1924 = NFA_CUT.shuttle!.M['19-24'], SH_CUT_F1924 = NFA_CUT.shuttle!.F['19-24']
const SH_MED_M1924 = quantile('lognormal', MS2024.shuttle.M['19-24'], 0.5)
const SH_MED_F1924 = quantile('lognormal', MS2024.shuttle.F['19-24'], 0.5)
const SH_50_M1924 = calcFitness('shuttle', 'M', '19-24', String(SH_CUT_M1924[1]))!
const GRIP_BANDS = bandsOf('grip', 'M')
const ADULT_BANDS = bandsOf('situps', 'M')
const NG20M = N2024.grip.M[0], NG20F = N2024.grip.F[0], NSH20M = N2024.shuttle.M[0]

const FAQ_LD = [
  {
    q: '한국인 악력 평균은 얼마인가요?',
    a: `2024 국민체력측정통계에서 악력 평균이 가장 높은 연령대는 남성 ${GRIP_PM.band} <strong>${f1(GRIP_PM.mean)}kg</strong>, 여성 ${GRIP_PF.band} <strong>${f1(GRIP_PF.mean)}kg</strong>입니다. 남성은 30대를 정점으로 줄어 80세 이상은 ${f1(MS2024.grip.M['80+'][0])}kg, 여성은 80세 이상 ${f1(MS2024.grip.F['80+'][0])}kg이에요. 연령대별 전체 표는 본문에 있습니다.`,
  },
  {
    q: '악력 50kg이면 상위 몇 %인가요?',
    a: `남성 30~34세(평균 ${f1(MS2024.grip.M['30-34'][0])}kg) 기준으로 <strong>상위 ${f1(G50_3034.topPct)}%</strong>, 100명 중 ${G50_3034.rank}번째쯤입니다. 같은 50kg이 남성 60~64세에서는 상위 ${f1(G50_6064.topPct)}%로 꽤 높은 편이에요. 여성 25~29세라면 30kg이 상위 ${f1(G30_F2529.topPct)}%쯤입니다.`,
  },
  {
    q: '윗몸일으키기는 1분에 몇 개면 잘하는 건가요?',
    a: `25~29세 기준 상위 30%에 들려면 남성은 1분에 <strong>약 ${Math.round(SIT_M2529[1].value)}회</strong>, 여성은 약 ${Math.round(SIT_F2529[1].value)}회가 필요합니다(2024년 평균·표준편차로 만든 분포 추정). 가운데는 남성 ${Math.round(SIT_M2529[2].value)}회·여성 ${Math.round(SIT_F2529[2].value)}회쯤이에요.`,
  },
  {
    q: '20m 왕복오래달리기 국민체력100 기준은 몇 회인가요?',
    a: `국민체력100 성인 인증기준에서 19~24세 남성은 1등급 ${SH_CUT_M1924[0]}회·2등급 ${SH_CUT_M1924[1]}회·3등급 ${SH_CUT_M1924[2]}회 이상, 여성은 ${SH_CUT_F1924[0]}·${SH_CUT_F1924[1]}·${SH_CUT_F1924[2]}회 이상입니다. 등급 정의상 2등급 기준은 &lsquo;상위 50%&rsquo; 선인데, 2024 측정 통계로 만든 분포의 가운데는 남성 ${f1(SH_MED_M1924)}회·여성 ${f1(SH_MED_F1924)}회라 기준이 더 높게 잡혀 있어요.`,
  },
  {
    q: '왜 65세 이상은 악력만 계산되나요?',
    a: '이 계산기가 쓰는 국민체력측정통계의 2024년 평균·표준편차 표 가운데 65세 이상 값이 있는 것은 악력(노인기 악력 표)뿐입니다. 윗몸일으키기·앉아윗몸앞으로굽히기·20m 왕복오래달리기는 성인 표(19~64세)에만 있어서, 이 항목을 고르면 64세까지만 고를 수 있어요.',
  },
  {
    q: '데이터는 누구를 잰 기록인가요?',
    a: `문화체육관광부·국민체육진흥공단의 「국민체력측정통계」(KOSIS)입니다. KOSIS 통계설명자료에 따르면 2017년까지는 표본을 뽑아 재는 국민체력실태조사였고, 2019년 통계부터는 <strong>국민체력100 체력인증센터에서 측정한 자료</strong>를 이상치를 걸러 씁니다. 2024년 측정 인원(표의 빈도)은 악력 기준 20대 남성 ${NG20M.toLocaleString('ko-KR')}명·20대 여성 ${NG20F.toLocaleString('ko-KR')}명, 20m 왕복오래달리기 20대 남성 ${NSH20M.toLocaleString('ko-KR')}명처럼 항목·나이대마다 다릅니다. 센터를 찾아 측정한 사람들의 기록이라 전 국민 분포와는 다를 수 있어요.`,
  },
]

export default function FitnessRankPage() {
  return (
    <ToolPage width={760} slug="/tools/sports/fitness-rank">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/sports/fitness-rank" />체력 백분위 계산기
      </h1>
      <p className="tp-lead">
        악력·윗몸일으키기·유연성·오래달리기 기록을 넣으면 같은 성별·나이 100명 중 <strong style={{ color: 'var(--text)' }}>상위 몇 %</strong>인지 알려 드려요. 2024 국민체력측정통계 기준.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="문화체육관광부·국민체육진흥공단 「국민체력측정통계」 2024년 악력·윗몸일으키기·앉아윗몸앞으로굽히기·20m 왕복오래달리기(국민체력100 체력인증센터 측정 자료, 성별·5세 연령대별 평균·표준편차, KOSIS 2026-04-01 갱신)로 분포를 만들어 추정. 국민체력100 인증기준(문화체육관광부 고시) 참고"
        sources={[
          { label: 'KOSIS 국민체력측정통계 — 악력 변화: 성인 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020302' },
          { label: 'KOSIS 국민체력측정통계 — 노인기 악력 변화: 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1029894' },
          { label: 'KOSIS 국민체력측정통계 — 윗몸일으키기 변화: 성인 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020300' },
          { label: 'KOSIS 국민체력측정통계 — 앉아윗몸앞으로굽히기 변화: 성인 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020298' },
          { label: 'KOSIS 국민체력측정통계 — 20m왕복오래달리기 변화: 성인 남자', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020294' },
          { label: '국민체력100 — 인증기준', href: 'https://nfa.kspo.or.kr' },
        ]}
      />

      <FitnessRankClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 계산 방식 */}
        <section>
          <h2 className="g-h2">계산 방식 — 항목마다 맞는 분포 고르기</h2>
          <p className="g-p">
            국민체력측정통계의 &lsquo;측정시기별 변화&rsquo; 표에는 항목·성별·5세 연령대마다 평균과 표준편차가 있습니다. 두 숫자로 분포를 만든 뒤 내 기록보다 낮은 사람의 비율을 구하고,
            100에서 빼서 &lsquo;상위 %&rsquo;로 보여 줍니다. 문제는 분포의 모양인데, 같은 통계가 마지막으로 공표한 백분위표(2017년)가 답을 줍니다.
            2017년 평균·표준편차로 정규분포와 로그정규분포를 각각 만들어 2017년 공표 백분위(p5~p95)와 견준 결과는 아래와 같습니다.
          </p>
          <DataFigure n={1} title="모델 검증 — 2017년 공표 백분위와 모델 분위의 평균 차이" unit="단위: 각 항목 단위 · %p"
            source={<>자료: 국민체력측정통계 2017년 평균·표준편차와 백분위 규준 — 비교는 Youtil 계산(성별·연령대·백분위 칸 전부)</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">항목</th>
                  <th scope="col" className="r">정규분포</th>
                  <th scope="col" className="r">로그정규분포</th>
                  <th scope="col">고른 모델</th>
                </tr>
              </thead>
              <tbody>
                {FITS.map(({ it, norm, logn }) => (
                  <tr key={it.id}>
                    <th scope="row">{it.name}</th>
                    <td className="r">{f1(norm.meanAbs)}{it.unit} ({f1(norm.meanAbsPt)}%p)</td>
                    <td className="r">{f1(logn.meanAbs)}{it.unit} ({f1(logn.meanAbsPt)}%p)</td>
                    <td>{it.model === 'normal' ? '정규' : '로그정규'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            악력·윗몸일으키기·앉아윗몸앞으로굽히기는 좌우가 대칭인 정규분포가, 20m 왕복오래달리기는 잘 뛰는 사람 쪽으로 꼬리가 길게 늘어지는 로그정규분포가 더 잘 맞았습니다.
            괄호 안 %p는 공표 백분위의 기록을 모델에 넣었을 때 나오는 백분위가 원래 백분위와 평균 몇 점 어긋나는지입니다.
            2017년은 표본조사였고 2019년부터는 국민체력100 체력인증센터 측정 자료로 바뀌었지만, 같은 항목의 분포 모양(대칭인지, 한쪽 꼬리가 긴지)은 크게 달라지지 않는다고 보고 이 결과로 모델을 골랐습니다. 분포 양 끝으로 갈수록 오차가 커지므로 상·하위 몇 % 안쪽인지 정도로 거칠게 읽어 주세요.
          </p>
        </section>

        {/* 2. 악력 표 */}
        <section>
          <h2 className="g-h2">연령대별 악력 평균 (2024)</h2>
          <p className="g-p">
            악력은 손으로 쥐는 힘을 악력계로 잰 값(kg)으로, 몸 전체 근력을 가늠하는 지표로 널리 쓰입니다. 남성은 {GRIP_PM.band}({f1(GRIP_PM.mean)}kg), 여성은 {GRIP_PF.band}({f1(GRIP_PF.mean)}kg)에서 가장 높고,
            이 계산기에서 유일하게 80세 이상까지 통계가 있는 항목이에요.
          </p>
          <DataFigure n={2} title="성별·연령대별 악력 평균과 상위 10% 기준 (2024)" unit="단위: kg"
            source={<>자료: 국민체력측정통계 2024 악력 변화(성인·노인기) — 상위 10% 기준은 정규분포 추정</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">연령대</th>
                  <th scope="col" className="r">남성 평균(표준편차)</th>
                  <th scope="col" className="r">남성 상위 10%</th>
                  <th scope="col" className="r">여성 평균(표준편차)</th>
                  <th scope="col" className="r">여성 상위 10%</th>
                </tr>
              </thead>
              <tbody>
                {GRIP_BANDS.map((b) => {
                  const m = MS2024.grip.M[b], f = MS2024.grip.F[b]
                  return (
                    <tr key={b}>
                      <th scope="row">{BAND_LABEL[b]}</th>
                      <td className="r">{f1(m[0])} ({f1(m[1])})</td>
                      <td className="r">{f1(bandMarks('grip', 'M', b)[0].value)}</td>
                      <td className="r">{f1(f[0])} ({f1(f[1])})</td>
                      <td className="r">{f1(bandMarks('grip', 'F', b)[0].value)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 3. 다른 항목 표 */}
        <section>
          <h2 className="g-h2">윗몸일으키기·유연성·오래달리기 평균 (2024)</h2>
          <p className="g-p">
            나머지 세 항목은 성인 표(19~64세)에만 있습니다. 윗몸일으키기와 20m 왕복오래달리기는 나이가 들수록 뚜렷하게 줄지만, 앉아윗몸앞으로굽히기(유연성)는
            나이에 따른 차이가 작고 여성이 남성보다 높습니다.
          </p>
          <DataFigure n={3} title="연령대별 평균 기록 — 남성 / 여성 (2024)" unit="단위: 회(1분) · cm · 회"
            source={<>자료: 국민체력측정통계 2024 윗몸일으키기·앉아윗몸앞으로굽히기·20m왕복오래달리기 변화(성인)</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">연령대</th>
                  <th scope="col" className="r">윗몸일으키기</th>
                  <th scope="col" className="r">앉아윗몸앞으로굽히기</th>
                  <th scope="col" className="r">20m 왕복오래달리기</th>
                </tr>
              </thead>
              <tbody>
                {ADULT_BANDS.map((b) => (
                  <tr key={b}>
                    <th scope="row">{BAND_LABEL[b]}</th>
                    <td className="r">{f1(MS2024.situps.M[b][0])} / {f1(MS2024.situps.F[b][0])}</td>
                    <td className="r">{f1(MS2024.reach.M[b][0])} / {f1(MS2024.reach.F[b][0])}</td>
                    <td className="r">{f1(MS2024.shuttle.M[b][0])} / {f1(MS2024.shuttle.F[b][0])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        {/* 4. 국민체력100 */}
        <section>
          <h2 className="g-h2">국민체력100 인증기준과 견주기</h2>
          <p className="g-p">
            국민체력100은 국민체육진흥공단이 운영하는 체력 측정·인증 제도입니다. 누리집의 인증 단계 설명에 따르면 성인 1등급은 건강체력 항목이 모두 상위 30% 이상(운동체력 한 가지도 상위 30% 이상),
            2등급은 상위 50% 이상, 3등급은 상위 70% 이상(신체조성이 건강 권장 범위일 때)일 때 받습니다. 항목별 등급 기준값은 문화체육관광부 고시로 정해져 있어요.
          </p>
          <p className="g-p">
            이 계산기는 통계표와 이름이 같은 두 항목(20m 왕복오래달리기, 앉아윗몸앞으로굽히기)에만 인증기준을 함께 보여 줍니다. 성인 인증의 근력은 상대악력(%)으로,
            근지구력은 교차윗몸일으키기라 통계표의 악력(kg)·윗몸일으키기와 바로 견줄 수 없기 때문이에요.
          </p>
          <Callout tone="note" title="기준선과 통계의 가운데는 다를 수 있다">
            19~24세 남성의 20m 왕복오래달리기 2등급 기준은 {SH_CUT_M1924[1]}회로, 정의상 &lsquo;상위 50%&rsquo; 선입니다. 그런데 2024 측정 통계로 만든 분포에서 {SH_CUT_M1924[1]}회는
            상위 {f1(SH_50_M1924.topPct)}%에 해당해요. 인증기준은 기준을 만들 때의 자료(누리집이 밝힌 근거는 2020년 기준 개선 보고서)로 정한 값이라 최근 측정 통계와 어긋날 수 있습니다.
          </Callout>
        </section>

        {/* 5. 기록 넣는 법 */}
        <section>
          <h2 className="g-h2">기록을 넣기 전에 — 측정 항목 한눈에</h2>
          <ul className="g-list">
            <li><strong>악력(근력)</strong> — 악력계를 쥐어 잰 힘(kg). 측정소마다 좌우·횟수 안내가 있으니 그 방법으로 잰 최고 기록을 넣으세요.</li>
            <li><strong>윗몸일으키기(근지구력)</strong> — 1분 동안 한 횟수. 자세 기준이 다르면 횟수가 크게 달라지니 측정소 기준으로 잰 기록이 가장 정확합니다.</li>
            <li><strong>앉아윗몸앞으로굽히기(유연성)</strong> — 다리를 펴고 앉아 상체를 앞으로 굽혀 손끝이 닿은 거리(cm). 발끝에 못 미치면 음수로 넣습니다.</li>
            <li><strong>20m 왕복오래달리기(심폐지구력)</strong> — 20m 구간을 신호음에 맞춰 왕복한 횟수. 신호음 간격이 점점 짧아지므로 횟수가 곧 지구력입니다.</li>
          </ul>
          <p className="g-p">
            한 항목의 순위가 체력 전체를 말해 주지는 않습니다. 근력·근지구력·유연성·심폐지구력은 서로 다른 능력이라, 네 항목을 모두 넣어 보고 상대적으로 낮은 항목을 운동 계획의 출발점으로 삼는 편이 쓸모 있어요.
            나이가 많거나 처음 재는 사람이라면 혼자 최대 기록에 도전하기보다 측정소의 안내를 받아 재는 편이 안전합니다.
          </p>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="default"
            sources={[
              { label: 'KOSIS 국민체력측정통계(문화체육관광부·국민체육진흥공단)', href: 'https://kosis.kr/statHtml/statHtml.do?orgId=113&tblId=DT_113_STBL_1020302' },
              { label: '국민체력100 인증기준(국민체육진흥공단)', href: 'https://nfa.kspo.or.kr' },
            ]}
          >
            순위는 2024 국민체력측정통계의 성별·연령대별 평균·표준편차로 만든 분포 추정치입니다. 국민체력100 체력인증센터에서 측정한 사람들의 통계라 전 국민 분포와 다를 수 있고, 국민체력100 등급은 여러 항목을 함께 판정하므로 한 항목 결과로 등급이 정해지지 않습니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/sports/strength-level', desc: '스쿼트·벤치·데드리프트 근력 수준' },
          { href: '/tools/sports/vo2max', desc: '심폐지구력을 최대산소섭취량으로' },
          { href: '/tools/life/weight-rank', desc: '같은 또래 100명 중 몸무게는 몇 번째?' },
          { href: '/tools/life/height-rank', desc: '같은 또래 100명 중 키는 몇 번째?' },
          { href: '/tools/sports/one-rm', desc: '들 수 있는 최대 무게(1RM) 추정' },
          { href: '/tools/health/bmr', desc: '하루 기초대사량' },
        ]} />
      </div>
    </ToolPage>
  )
}
