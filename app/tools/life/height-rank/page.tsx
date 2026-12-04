import HeightRankClient from './HeightRankClient'
import {
  BANDS, BAND_SAMPLE_TOTAL, PRESS_RELEASE_SAMPLE, OVERALL_MEAN, MMA_2024_MEAN, MMA_MEAN_BY_YEAR, MMA_2025_EXAMINEES,
  KATS_GAIN_SINCE_1979, MODEL_FIT, MEDIAN_ONE_CM_PP, TAIL_CLAMP_PCT, calcHeightRank, tallestBand, oldestBand,
  heightRankQuickAnswer, topLabel, HEIGHT_DEFAULT_BAND,
} from './heightRankData'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import QuickAnswer from '@/components/QuickAnswer'
import { CurveFigure } from '@/components/Figure'
import Faq from '@/components/Faq'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import RelatedTools from '@/components/RelatedTools'

export const metadata = buildMetadata({
  path: '/tools/life/height-rank',
  title: '키 백분위 계산기 — 내 키 상위 몇 %?',
  description: '내 키가 한국에서 상위 몇 %인지 사이즈코리아 8차 실측 통계(성별·연령대별 평균·표준편차)로 계산. 100명 중 몇 번째인지, 분포 곡선 위 내 위치까지.',
  keywords: [
    '키 백분위', '키 상위 몇 프로', '한국 남자 평균키', '한국 여자 평균키',
    '키 순위 계산기', '연령별 평균 신장', '사이즈코리아 키', '키 통계',
  ],
})

/** 연령대별 표 — 계산기와 같은 BANDS(사이즈코리아 8차 원값)에서 생성 */
const AGE_ROWS = BANDS.M.map((m, i) => ({ label: m.label, m, f: BANDS.F[i] }))

/* ── FAQ·가이드 숫자 — 계산기와 같은 데이터·함수로 빌드 때 계산(손으로 치지 않는다) ── */
const cm1 = (v: number) => v.toFixed(1)
/** 20~39세(앞 네 구간) 평균의 최소~최대 */
const youngRange = (g: 'M' | 'F') => {
  const m = BANDS[g].slice(0, 4).map(b => b.mean)
  return `${cm1(Math.min(...m))}~${cm1(Math.max(...m))}`
}
const LAST = { M: oldestBand('M'), F: oldestBand('F') }
const TALL = { M: tallestBand('M'), F: tallestBand('F') }
const YOUNG_M = BANDS.M[0]
/** 그림 1 — 계산기 첫 연령대(20대 후반) 남녀 키 분포(정규 모델)와 남성 180cm의 자리 */
const CV_M = calcHeightRank('M', HEIGHT_DEFAULT_BAND, '180')!
const CV_F = BANDS.F.find(b => b.id === HEIGHT_DEFAULT_BAND)!
const CV_TOP = topLabel(CV_M.topPct, CV_M.clamped)
const R180_20 = calcHeightRank('M', YOUNG_M.id, '180')!
const R180_60 = calcHeightRank('M', LAST.M.id, '180')!
/** 모델 오차(실측 p5~p95 대비) — '최대 약 1.0cm' */
const FIT_MAX = MODEL_FIT.maxErrCm.toFixed(1)
const FIT_MED = MODEL_FIT.maxMedianErrCm.toFixed(1)
const FIT_WORST = `${MODEL_FIT.worst.gender === 'M' ? '남성' : '여성'} ${MODEL_FIT.worst.band} ${MODEL_FIT.worst.point}`
/** 중앙값 근처 1cm가 움직이는 백분위 범위 — '약 7~9%p' */
const PP_RANGE = `${Math.round(MEDIAN_ONE_CM_PP.min)}~${Math.round(MEDIAN_ONE_CM_PP.max)}`
const MMA_YEARS = Object.keys(MMA_MEAN_BY_YEAR).map(Number).sort((a, b) => a - b)
const MMA_VALUES = MMA_YEARS.map(y => MMA_MEAN_BY_YEAR[y])
const MMA_RANGE = `${cm1(Math.min(...MMA_VALUES))}~${cm1(Math.max(...MMA_VALUES))}`
const TALLEST_SAME = TALL.M.id === TALL.F.id
/** 가장 큰 구간과 20~24세의 평균 차 (cm) */
const TALL_GAP = { M: TALL.M.mean - BANDS.M[0].mean, F: TALL.F.mean - BANDS.F[0].mean }

const FAQ_LD = [
  {
    q: '한국 남자·여자 평균 키는 몇인가요?',
    a: `국가기술표준원이 발표한 8차 한국인 인체치수조사(직접측정 2020~2021, 20~69세 ${PRESS_RELEASE_SAMPLE.toLocaleString('ko-KR')}명) 기준 <strong>남성 ${OVERALL_MEAN.M}cm, 여성 ${OVERALL_MEAN.F}cm</strong>입니다. 사이즈코리아 인체데이터의 연령대별 통계로는 남성 20~39세가 ${youngRange('M')}cm로 가장 크고 60대는 ${cm1(LAST.M.mean)}cm, 여성은 20~39세 ${youngRange('F')}cm·60대 ${cm1(LAST.F.mean)}cm로 세대 차이가 뚜렷해요. 참고로 병무청 병역판정검사 평균 신장은 2024년 ${cm1(MMA_2024_MEAN)}cm입니다(수검자의 약 ${Math.round(MMA_2025_EXAMINEES.age19 / MMA_2025_EXAMINEES.total * 100)}%가 19세).`,
  },
  {
    q: '백분위는 어떻게 계산하나요?',
    a: `같은 성별·연령대의 <strong>실측 평균과 표준편차</strong>에 정규분포 모델을 적용합니다(z = (내 키 − 평균) ÷ 표준편차 → 누적확률). 성인 신장은 통계학에서 정규분포로 잘 근사되는 대표 사례이고, 실제로 8차 조사의 실측 백분위(하위 5%~상위 5% 지점)와 비교하면 <strong>오차가 최대 약 ${FIT_MAX}cm</strong>(${FIT_WORST} 지점), 중앙값은 ${FIT_MED}cm 안쪽입니다. 다만 상·하위 ${TAIL_CLAMP_PCT}% 밖의 극단 구간은 오차가 커져 &lsquo;이내&rsquo;로만 표시해요.`,
  },
  {
    q: '남자 180cm면 상위 몇 %인가요?',
    a: `20대 초반(평균 ${YOUNG_M.mean}cm, 표준편차 ${YOUNG_M.sd}cm) 기준 z ≈ ${R180_20.z}로 <strong>약 상위 ${Math.round(R180_20.topPct)}%</strong> — 100명 중 앞에서 ${R180_20.rankIn100}번째 정도입니다. 흔히 &lsquo;180이면 장신&rsquo;이라는 인식과 달리 20대 초반에서는 약 ${Math.round(100 / R180_20.topPct)}명 중 한 명꼴이에요. 반면 60대(평균 ${LAST.M.mean}cm)에서는 상위 ${R180_60.topPct}%로 확실한 장신입니다. 같은 키라도 연령대에 따라 체감이 크게 다른 이유죠.`,
  },
  {
    q: '왜 연령대별로 평균이 다른가요?',
    a: `영양·생활환경 개선으로 세대가 젊을수록 평균 키가 커졌기 때문입니다(코호트 효과). 8차 조사에서 남성은 ${TALL.M.label} ${cm1(TALL.M.mean)}cm vs 60대 ${cm1(LAST.M.mean)}cm로 <strong>${cm1(TALL.M.mean - LAST.M.mean)}cm 차이</strong>가 나요. 1979년 1차 조사 대비로는 남성 +${KATS_GAIN_SINCE_1979.M}cm, 여성 +${KATS_GAIN_SINCE_1979.F}cm 커졌습니다. 나이가 들며 실제로 키가 조금 줄어드는 효과(척추 압축)도 일부 섞여 있어요. 그래서 이 계산기는 반드시 연령대를 선택하도록 설계했습니다.`,
  },
  {
    q: '아침저녁으로 키가 다른데 어떤 키를 넣어야 하나요?',
    a: `기상 직후에는 척추 디스크가 이완돼 있어 저녁보다 <strong>1~2cm가량 크게</strong> 측정됩니다. 공식 신체검사는 보통 주간에 이뤄지므로 낮 시간대 측정값이 통계와 가장 비교하기 좋아요. 중앙값 근처에서는 1cm가 백분위 약 ${PP_RANGE}%p를 움직일 만큼 민감하니, 순위가 애매하게 나왔다면 측정 시각 차이일 수 있습니다.`,
  },
  {
    q: '데이터 출처는 어디인가요?',
    a: `국가기술표준원 <strong>사이즈코리아 8차 한국인 인체치수조사</strong>(2020~2023) 인체데이터의 성별×연령대별 키 평균·표준편차·백분위 통계입니다(20~69세 16개 구간, 구간 표본 합계 ${BAND_SAMPLE_TOTAL.toLocaleString('ko-KR')}명). 2022년 3월 보도자료의 전체 평균(남 ${OVERALL_MEAN.M}·여 ${OVERALL_MEAN.F}cm)은 직접측정 ${PRESS_RELEASE_SAMPLE.toLocaleString('ko-KR')}명 기준이라 표본 수 표기가 서로 다릅니다. 산업 설계용 국가 표준 인체 데이터라 신뢰도가 높아요. 70세 이상은 별도 고령자 조사로 진행되어 이 계산기에는 포함하지 않았습니다. 표본조사이므로 전수 통계(병무청 병역판정검사 등)와는 수치가 약간 다를 수 있습니다.`,
  },
]

export default function HeightRankPage() {
  return (
    <ToolPage width={760} slug="/tools/life/height-rank">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/life/height-rank" />키 백분위 계산기
      </h1>
      <p className="tp-lead">
        내 키, 한국에서 <strong style={{ color: 'var(--text)' }}>상위 몇 %</strong>일까? 사이즈코리아 8차 실측 통계로 100명 중 몇 번째인지 확인.
      </p>

      <UpdatedMeta
        date="2026년 7월"
        basis="사이즈코리아 8차 한국인 인체치수조사(2020~2023) 인체데이터 — 20~69세 성별·연령대별 실측 통계(평균·표준편차·백분위)"
        sources={[
          { label: '사이즈코리아', href: 'https://sizekorea.kr' },
          { label: '국가기술표준원', href: 'https://www.kats.go.kr' },
          { label: 'NCD-RisC — 국가별 키 원자료', href: 'https://www.ncdrisc.org' },
          { label: 'NCD-RisC (Lancet 2020) — 200개국 학령기·19세 키', href: 'https://doi.org/10.1016/S0140-6736(20)31859-6' },
          { label: 'NCD-RisC (eLife 2016) — 100년간 성인 키 추세', href: 'https://doi.org/10.7554/eLife.13410' },
          { label: '병무청', href: 'https://www.mma.go.kr' },
          { label: '병무청 — 병역판정검사 신장 분포(공공데이터포털)', href: 'https://www.data.go.kr/data/15117367/fileData.do' },
        ]}
      />

      <HeightRankClient />

      <GuideDivider />
      <QuickAnswer {...heightRankQuickAnswer()} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 계산 방식 */}
        <section>
          <h2 className="g-h2">백분위 계산 방식</h2>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)',
            padding: '18px 20px', fontFamily: 'var(--font-mono)',
            fontSize: 13, color: 'var(--text)', lineHeight: 2.1,
          }}>
            <div><span style={{ color: 'var(--muted)' }}>z 점수</span> = (내 키 − 연령대 평균) ÷ 표준편차</div>
            <div><span style={{ color: 'var(--muted)' }}>백분위</span> = 표준정규 누적확률(z) × 100</div>
            <div><span style={{ color: 'var(--muted)' }}>상위 %</span> = 100 − 백분위</div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            성인 신장은 성별·연령 집단 안에서 정규분포를 잘 따르는 대표적인 신체 지표입니다. 이 계산기의 정규 모델을
            8차 조사의 실측 백분위(하위 5%~상위 5% 지점)와 견주면 16개 구간에서 <strong style={{ color: 'var(--text)' }}>최대 약 {FIT_MAX}cm</strong>({FIT_WORST} 지점),
            중앙값은 {FIT_MED}cm 안쪽으로 차이 납니다.
          </p>
          <CurveFigure
            n={1}
            title={`${CV_M.band.label} 키 분포 — 남성 180cm는 어디쯤일까`}
            unit="정규분포 모델"
            series={[
              { label: `남성 · 평균 ${cm1(CV_M.band.mean)}cm`, mean: CV_M.band.mean, sd: CV_M.band.sd },
              { label: `여성 · 평균 ${cm1(CV_F.mean)}cm`, mean: CV_F.mean, sd: CV_F.sd },
            ]}
            domain={[140, 200]}
            ticks={[150, 160, 170, 180, 190]}
            tickUnit="cm"
            mark={{ x: 180, lines: ['180cm', CV_TOP], shade: 0 }}
            summary={`${CV_M.band.label} 남성(평균 ${cm1(CV_M.band.mean)}cm, 표준편차 ${cm1(CV_M.band.sd)}cm)과 여성(평균 ${cm1(CV_F.mean)}cm, 표준편차 ${cm1(CV_F.sd)}cm)의 키 분포를 정규분포로 그린 곡선. 남성 180cm 오른쪽 칠한 넓이가 ${CV_TOP}.`}
            source={<>자료: 사이즈코리아 8차 인체치수조사(2020~2023) {CV_M.band.label} 평균·표준편차 — 실측 점이 아니라 이 계산기와 같은 정규분포 모델로 그린 곡선. 칠한 넓이가 남성 180cm 이상({CV_TOP})</>}
          />
        </section>

        {/* 2. 연령대별 평균표 */}
        <section>
          <h2 className="g-h2">연령대별 평균 키 (8차 실측)</h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['연령대', '남성 평균 (표준편차)', '남성 실측 p5~p95', '여성 평균 (표준편차)', '여성 실측 p5~p95', '차이(남−여)'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {AGE_ROWS.map(({ label, m, f }, i) => (
                  <tr key={label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600, textAlign: 'left' }}>{label}</th>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{m.mean.toFixed(1)}cm <span style={{ color: 'var(--muted)' }}>({m.sd.toFixed(1)})</span></td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{m.pct[0].toFixed(1)}~{m.pct[4].toFixed(1)}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{f.mean.toFixed(1)}cm <span style={{ color: 'var(--muted)' }}>({f.sd.toFixed(1)})</span></td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{f.pct[0].toFixed(1)}~{f.pct[4].toFixed(1)}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{(m.mean - f.mean).toFixed(1)}cm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 사이즈코리아 8차 인체치수조사 인체데이터 통계(mm 원값을 cm로 환산) — 계산기가 쓰는 값과 같습니다. p5~p95는 정규모델이 아닌 실측 백분위로, 가운데 90%가 들어오는 범위입니다.{' '}
            {TALLEST_SAME ? `남녀 모두 ${TALL.M.label} 구간이 최고 평균` : `최고 평균은 남성 ${TALL.M.label}, 여성 ${TALL.F.label} 구간`} — 다만 20대 초반과의 차이는 남 {cm1(TALL_GAP.M)}cm·여 {cm1(TALL_GAP.F)}cm로 작아서, 표본조사만으로 &lsquo;30대가 더 크다&rsquo;고 단정하기는 어렵습니다.
          </p>
        </section>

        {/* 3. 국제 비교 */}
        <section>
          <h2 className="g-h2">국제 비교 — 세계에서 한국인의 키는</h2>
          <p className="g-p">
            나라별 키를 견줄 때는 성장이 거의 끝나는 <strong style={{ color: 'var(--text)' }}>19세</strong> 값을 씁니다.
            아래는 200개국 인구 기반 연구를 종합한 NCD-RisC(Lancet 2020)의 2019년 19세 평균 키예요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['국가', '남성 19세', '여성 19세', '200개국 순위(남·여)'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['네덜란드', '183.78cm', '170.36cm', '1위 · 1위'],
                  ['중국', '175.66cm', '163.46cm', '65위 · 54위'],
                  ['한국', '175.52cm', '163.23cm', '68위 · 60위'],
                  ['일본', '172.06cm', '158.50cm', '114위 · 146위'],
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600 }}>{row[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ NCD-RisC, Lancet 2020;396:1511-1524 국가별 공개 원자료(2019년·19세). 순위는 논문이 공표한 순위표가 아니라 공개 CSV를 정렬해 자체 산출한 값입니다.
            한국은 남성 95% 신용구간 174.92~176.14cm·여성 162.58~163.84cm로, 여성은 중국과 0.2cm 차이여서 우열을 가릴 수 없어요.
          </p>
          <p className="g-p" style={{ marginTop: 16 }}>
            같은 19세끼리 견주면 한국은 일본보다 남성 3.5cm, 여성 4.7cm 큽니다(위 표의 차). 더 극적인 기록도 있어요 —
            1896~1996년 출생 코호트를 200개국·1,860만 명 이상의 자료로 분석한 NCD-RisC의 다른 논문(eLife 2016)은
            <strong style={{ color: 'var(--text)' }}> 지난 100년간 성인 키가 세계에서 가장 많이 자란 집단으로 한국 여성(+20.2cm, 95% 신용구간 17.5~22.7)</strong>을 꼽았습니다.
            같은 자료에서 한국 남성도 159.75cm에서 174.92cm로 약 15.2cm 커졌고요.
            다만 NCD-RisC의 175.52cm는 여러 연구를 합쳐 모형으로 추정한 값이라, 직접측정 표본인 사이즈코리아 {YOUNG_M.label} {YOUNG_M.mean}cm와 소수점까지 맞아떨어지지는 않습니다.
            국제 비교에는 NCD-RisC를, 국내 백분위 계산에는 사이즈코리아를 쓰는 이유예요.
          </p>
        </section>

        {/* 4. 세속추세 */}
        <section>
          <h2 className="g-h2">한국인 키는 계속 크고 있을까</h2>
          <p className="g-p">
            &lsquo;아직 크는 중&rsquo;과 &lsquo;이제 안 큰다&rsquo;가 동시에 돌아다닙니다. 1차 출처를 열어보면 어느 쪽도 단정할 수 없어요 —
            어떤 지표를 어떤 기간으로 보느냐에 따라 답이 갈리기 때문입니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--warning)', marginBottom: 8 }}>더 이상 안 큰다는 근거</p>
              <ul style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li>Moon 2011(Korean J Pediatr): 20세 최종 신장이 1965년 남 168.9cm → 1997년 173.4cm → 2005년 174.3cm로 커졌지만, 2005년과 2010년 사이에는 차이가 없었다고 보고.</li>
                <li>Ryoo 2015(Korean J Pediatr): 국민건강영양조사 II(2001)와 V(2010~2012)의 20~22세 차이는 남 0.3±0.8cm(P=0.721)·여 0.5±0.6cm(P=0.386)으로 통계적 유의성 없음.</li>
                <li>병무청 병역판정검사 평균 신장은 {MMA_YEARS.map(y => `${y}년 ${cm1(MMA_MEAN_BY_YEAR[y])}cm`).join('·')}로 최근 {MMA_YEARS.length}년 평탄. 수검자의 약 {Math.round(MMA_2025_EXAMINEES.age19 / MMA_2025_EXAMINEES.total * 100)}%가 19세(2025년 {MMA_2025_EXAMINEES.age19.toLocaleString('ko-KR')}/{MMA_2025_EXAMINEES.total.toLocaleString('ko-KR')}명)라 19세 남성 전수급 지표입니다.</li>
              </ul>
            </div>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--success)', marginBottom: 8 }}>아직 큰다는 근거</p>
              <ul style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li>국가기술표준원 8차 조사 보도자료(2022. 3.)는 &lsquo;2000년대 이후로도 평균 키가 지속적으로 증가&rsquo;라고 공식 서술(1차 대비 남 +{KATS_GAIN_SINCE_1979.M}cm·여 +{KATS_GAIN_SINCE_1979.F}cm).</li>
                <li>NCD-RisC 19세 한국 남성은 2010년 173.98cm → 2019년 175.52cm, 여성은 161.60cm → 163.23cm로 2010년대에도 계속 상승.</li>
                <li>Cole &amp; Mori 2018(Am J Hum Biol)은 1990~2010년 세속추세가 멈춘 쪽은 일본이고, 한국은 1997~2005년에 소폭 증가했다고 명시.</li>
              </ul>
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600, marginTop: 18, marginBottom: 8 }}>출생 코호트 10년당 성인(18세) 키 증가폭</p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 360 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['출생 코호트', '남성', '여성'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['1956년생 → 1966년생', '+2.07cm', '+1.75cm'],
                  ['1966년생 → 1976년생', '+1.80cm', '+1.39cm'],
                  ['1976년생 → 1986년생', '+1.10cm', '+1.00cm'],
                  ['1986년생 → 1996년생', '+0.52cm', '+0.85cm'],
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600 }}>{row[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ NCD-RisC eLife 2016 성인(18세) 국가별 원자료의 한국 값(남 1956년생 169.43 → 1996년생 174.92cm, 여 157.35 → 162.34cm)에서 구간 차를 직접 계산했습니다.
          </p>
          <p className="g-p" style={{ marginTop: 16 }}>
            방향은 여전히 플러스인데 속도는 30년 사이 절반 아래로 떨어졌습니다. 결국
            <strong style={{ color: 'var(--text)' }}> 어떤 지표를 보느냐에 따라 결론이 갈립니다</strong> — 전 인구 평균으로 보면 아직 증가 중이고,
            청년의 최종 신장으로 좁히면 최근 구간은 평탄에 가깝습니다. 두 서술은 모순이 아니라 서로 다른 것을 재고 있는 셈이에요.
          </p>

          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px', marginTop: 14 }}>
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>20대 초반 {YOUNG_M.mean}cm vs 전체 {OVERALL_MEAN.M}cm — 왜 다를까</p>
            <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>
              같은 8차 조사인데 숫자가 다른 건 모집단이 다르기 때문입니다. 남성 {OVERALL_MEAN.M}cm(여성 {OVERALL_MEAN.F}cm)는 20~69세를 모두 담은 값이라
              평균 {cm1(LAST.M.mean)}cm인 60대까지 함께 들어가 있고, {YOUNG_M.mean}cm는 {YOUNG_M.label}만 떼어낸 값이에요. 두 값은 공표 단위가 달라 단순 산술로 서로 환산되지 않으니
              인용할 때 연령 범위를 함께 밝히는 편이 안전합니다. 표본 수 표기도 자료마다 달라, 전체 평균은 보도자료의 직접측정 {PRESS_RELEASE_SAMPLE.toLocaleString('ko-KR')}명,
              이 계산기가 쓰는 연령대별 통계는 사이즈코리아 인체데이터의 구간 표본 합계 {BAND_SAMPLE_TOTAL.toLocaleString('ko-KR')}명 기준입니다.
            </p>
          </div>
        </section>

        {/* 5. 흥미 포인트 */}
        <section>
          <h2 className="g-h2">키 통계, 이런 점이 흥미로워요</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {[
              { t: `40여 년간 +${KATS_GAIN_SINCE_1979.M}cm`, d: `1979년 1차 조사 대비 8차(2020~2021 측정)에서 남성 +${KATS_GAIN_SINCE_1979.M}cm, 여성 +${KATS_GAIN_SINCE_1979.F}cm. 다만 병역판정검사 평균은 ${MMA_YEARS[0]}~${MMA_YEARS[MMA_YEARS.length - 1]}년 ${MMA_RANGE}cm로 평탄합니다.` },
              { t: '1cm의 무게', d: `중앙값 근처에서는 1cm가 백분위 약 ${PP_RANGE}%p를 좌우해요. 아침(이완)과 저녁(압축)의 1~2cm 차이만으로도 순위가 꽤 달라집니다.` },
              { t: '극단은 조심', d: `정규 모델은 상·하위 ${TAIL_CLAMP_PCT}% 밖 극단 구간에서 오차가 커져요. 그래서 이 계산기는 극단값을 "${TAIL_CLAMP_PCT}% 이내"로만 표시합니다.` },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{c.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{c.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        <RelatedTools items={[
          { href: '/tools/health/child-height', desc: '부모 키로 예상 키' },
          { href: '/tools/finance/wealth-rank', desc: '순자산 상위 몇 %' },
          { href: '/tools/health/bmi', desc: '키·몸무게 체질량' },
          { href: '/tools/health/bmr', desc: '하루 소모 칼로리' },
          { href: '/tools/unit/size', desc: '옷·신발 국가별 사이즈' },
          { href: '/tools/life/zodiac', desc: '띠·궁합·60갑자' },
        ]} />

      </div>
    </ToolPage>
  )
}
