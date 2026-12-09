import Link from 'next/link'
import WealthRankClient from './WealthRankClient'
import UpdatedMeta from '@/components/UpdatedMeta'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import QuickAnswer from '@/components/QuickAnswer'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import DataFigure from '@/components/DataFigure'
import RelatedTools from '@/components/RelatedTools'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import {
  USD_KRW, USD_KRW_ASOF, NATIONAL, NATIONAL_MEAN, REGIONS, SIDO_COUNT, AGE_GROUPS, GLOBAL,
  SURVEY, SURVEY_NAME, SURVEY_LINKS, QUINTILES, QUINTILE_TOTAL, NH_TOP_CUTS, UBS, UBS_LABEL,
  computeRank, topLabel, valueFromPercentile,
  wealthQuickAnswer,
} from './wealthData'

/** 세계 상위 10%·1% 진입선(USD) — UBS 구간 분포를 계산기와 같은 로그 보간으로 구한 추정값 */
const W_TOP10_USD = Math.round(valueFromPercentile(GLOBAL, 90, true) / 1000) * 1000
const W_TOP1_USD = valueFromPercentile(GLOBAL, 99, true)
const usdK = (usd: number) => usd >= 1_000_000 ? `$${(usd / 1_000_000).toFixed(2).replace(/0$/, '')}M` : `$${usd.toLocaleString('en-US')}`

/** USD → '약 N억' (FAQ 예시를 고정 환율에서 파생) */
const usdToEok = (usd: number) => `약 ${(Math.round((usd * USD_KRW) / 1e7) / 10).toLocaleString('ko-KR')}억`

export const metadata = buildMetadata({
  path: '/tools/finance/wealth-rank',
  title: '자산 순위 계산기 — 내 순자산 상위 몇 %? (전국·시도·연령대·세계)',
  description:
    `순자산을 입력하면 전국·시도·연령대·세계 기준 상위 몇 %인지 바로 확인. ${SURVEY_NAME} 분포·NH투자증권 100세시대연구소 상위 1% 분석 + UBS 세계 부 보고서 기반. 상위 10%·1% 진입선과 또래 비교까지.`,
  keywords: ['자산순위계산기', '순자산상위', '상위몇퍼센트', '자산백분위', '순자산순위', '상위10퍼센트', '상위1퍼센트', '가구순자산', '연령대별자산', '세계자산순위'],
})

/** 만원 → '3억 5,000만'(음수는 −) */
const eokLabel = (man: number): string => {
  if (man < 0) return `−${eokLabel(-man)}`
  const eok = Math.floor(man / 10_000)
  const rest = Math.round(man - eok * 10_000)
  if (eok === 0) return `${rest.toLocaleString('ko-KR')}만`
  return rest ? `${eok}억 ${rest.toLocaleString('ko-KR')}만` : `${eok}억`
}
/** 만원 → '34.8억'·'11억'(소수 1자리, .0은 뗀다) */
const eokShort = (man: number) => `${Number((man / 10_000).toFixed(1))}억`
/** 만원 → '약 11.0억'(표 — 소수 1자리 고정) */
const eokTable = (man: number) => `약 ${(man / 10_000).toFixed(1)}억`
/** 전년 대비 변화율 '+5.0%'·'−0.6%' */
const chgPct = (prev: number, now: number) => {
  const v = (now / prev - 1) * 100
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`
}
/** 받침에 따라 '이'/'가' */
const iGa = (word: string) => {
  const c = word.charCodeAt(word.length - 1)
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '이' : '가'
}

/** 전국 기준선 — 계산기와 같은 분포(NATIONAL)에서 빌드 때 계산(손으로 친 숫자 없음) */
const cut = (p: number) => valueFromPercentile(NATIONAL, p)
const NH_BASIS = (survey: number) => `NH 분석(${survey}년 조사)`
const NATION_ROWS = [
  { k: '상위 0.1%', v: eokTable(cut(99.9)), basis: NH_BASIS(NH_TOP_CUTS.survey) },
  { k: '상위 0.5%', v: eokTable(cut(99.5)), basis: NH_BASIS(NH_TOP_CUTS.survey) },
  { k: '상위 1%', v: eokTable(cut(99)), basis: NH_BASIS(NH_TOP_CUTS.survey) },
  { k: '상위 5%', v: eokTable(cut(95)), basis: NH_BASIS(NH_TOP_CUTS.top5Survey) },
  { k: '상위 10%', v: eokTable(cut(90)), basis: '조사 분포' },
  { k: '상위 20%', v: eokTable(cut(80)), basis: '분포 보간 추정' },
  { k: '중앙값 (상위 50%)', v: eokLabel(SURVEY.median), basis: '조사 실측' },
  { k: '평균', v: eokLabel(NATIONAL_MEAN), basis: '조사 실측' },
]
/** 10억으로 상위 10%에 드는지 — 조사의 '10억 이상 가구 비율'로 문장을 가른다 */
const TEN_EOK_IN_TOP10 = SURVEY.share10eok <= 10

// 순자산 5분위별 자산 구성 — wealthData QUINTILES(조사 원표 번호는 SURVEY.quintileTables)
const Q_LABEL: Record<number, string> = { 1: '1분위 (하위 20%)', 2: '2분위 (20~40%)', 3: '3분위 (40~60%)', 4: '4분위 (60~80%)', 5: '5분위 (상위 20%)' }
const QUINTILE_ROWS = [
  ...QUINTILES.map((r) => ({ k: Q_LABEL[r.q], net: `약 ${eokLabel(r.net)}`, asset: eokLabel(r.asset), ratio: `${r.realShare.toFixed(1)}%`, total: false })),
  { k: '전체 평균', net: eokLabel(QUINTILE_TOTAL.net), asset: eokLabel(QUINTILE_TOTAL.asset), ratio: `${QUINTILE_TOTAL.realShare.toFixed(1)}%`, total: true },
]
const Q1 = QUINTILES[0]
const Q5 = QUINTILES[QUINTILES.length - 1]

/** 시·도 평균 순자산 표 — 계산기와 같은 REGIONS(조사 평균을 확인한 시·도) + 전국 평균을 큰 순서로 */
const REGION_ROWS = [
  ...REGIONS.map((g) => ({ k: g.label, v: g.mean, nation: false })),
  { k: '전국 평균', v: NATIONAL_MEAN, nation: true },
].sort((a, b) => b.v - a.v)

/** 가구주 연령대별 평균 순자산·상위 1% 진입선 — 계산기와 같은 AGE_GROUPS에서 생성 */
const AGE_ROWS = AGE_GROUPS.map((g) => ({
  k: g.label,
  v: g.real ? eokLabel(g.mean) : `약 ${(g.mean / 10_000).toFixed(1)}억`,
  top1: g.top1 ? eokTable(g.top1) : '—',
  real: g.real,
}))
const AGE_TOP1_TEXT = AGE_GROUPS.filter((g) => g.top1).map((g) => `${g.label} ${eokShort(g.top1 ?? 0)}`).join('·')
const AGE_MEAN_MAX = AGE_GROUPS.reduce((a, b) => (b.mean > a.mean ? b : a))
const AGE_TOP1_MAX = AGE_GROUPS.reduce((a, b) => ((b.top1 ?? 0) > (a.top1 ?? 0) ? b : a))
/** 계산기에서 고를 수 있는 시·도 목록·빠진 시·도 수 — 문구 보간용 */
const REGION_LABELS = REGIONS.map((g) => g.label).join('·')
const REGION_MISSING = SIDO_COUNT - REGIONS.length

const WORLD_ROWS = [
  { k: '$1,000,000 이상', v: '상위 1.6%', desc: '백만장자 약 6,000만 명' },
  { k: '$100,000 ~ $1,000,000', v: '16.4%', desc: '세계 부의 약 39%' },
  { k: '$10,000 ~ $100,000', v: '41.3%', desc: '약 15.7억 명' },
  { k: '$10,000 미만', v: '40.7%', desc: '가장 넓은 층' },
]

/** 계산 방식 예시 — 계산기와 같은 computeRank로 빌드 시점 계산 (단위: 만원) */
const EX_VALUES = [10_000, 30_000, 50_000, 100_000, 200_000]
const SEOUL = REGIONS.find((g) => g.id === 'seoul')!
const U39 = AGE_GROUPS.find((g) => g.id === 'u39')!
const RANK_ROWS = EX_VALUES.map((v) => ({
  v,
  nation: computeRank('nation', v),
  seoul: computeRank('region', v, SEOUL.id),
  u39: computeRank('age', v, U39.id),
  world: computeRank('world', v),
}))
const EX5 = RANK_ROWS[2]

const FAQ_LD = [
  { q: '순자산이 정확히 뭔가요? 무엇을 더하고 빼나요?', a: '<strong>순자산 = 총자산 − 부채</strong>입니다. 총자산에는 <strong>거주·투자용 부동산, 전월세 보증금(내가 맡긴 것), 예적금, 주식·펀드·코인, 자동차, 전세금</strong> 등 가진 모든 자산을 넣고, 부채에는 <strong>주택담보대출, 신용대출, 전세보증금(세입자에게 받은 것), 카드 미결제액</strong> 등 갚아야 할 돈을 넣습니다. 이 계산기의 “총자산 − 부채로 계산” 버튼을 누르면 둘을 입력해 자동으로 순자산을 구해줍니다.' },
  { q: '상위 10%·상위 1%에 들려면 순자산이 얼마여야 하나요?', a: `가구 순자산이 <strong>약 ${eokShort(cut(90))}이면 상위 10%</strong>, <strong>약 ${eokShort(cut(99))}이면 상위 1%</strong>입니다. 분포는 ${SURVEY_NAME}(${SURVEY.asOf} 기준)이고, 상위 1%·0.5%·0.1% 컷은 국가데이터처가 공표하지 않아 ${NH_TOP_CUTS.org}가 같은 조사의 마이크로데이터로 분석한 값(상위 0.5% 약 ${eokShort(cut(99.5))}, 0.1% 약 ${eokShort(cut(99.9))})을 씁니다. 참고로 <strong>10억 이상은 상위 ${SURVEY.share10eok}%</strong>, <strong>약 ${eokShort(cut(95))}이면 상위 5%</strong>(같은 연구소의 ${NH_TOP_CUTS.top5Survey}년 조사 분석)입니다. 순자산 3억 미만 가구가 전체의 ${SURVEY.shareUnder3eok}%로, 중앙값은 <strong>${eokLabel(SURVEY.median)}원</strong>입니다.` },
  { q: '데이터 출처와 기준 시점은 어떻게 되나요?', a: `한국 기준은 국가데이터처(옛 통계청)·한국은행·금융감독원이 함께 발표한 <strong>「${SURVEY_NAME}」(기준일 ${SURVEY.asOf}, ${SURVEY.published} 공표)</strong>를 쓰고, 조사가 공표하지 않는 상위 1%·0.5%·0.1% 컷은 <strong>${NH_TOP_CUTS.org}의 분석(${NH_TOP_CUTS.reported} 보도)</strong>을 씁니다. 세계 기준은 <strong>UBS Global Wealth Report ${UBS_LABEL}</strong>(${UBS.asOf} 기준, 성인 1인당)입니다. 가계금융복지조사는 해마다 12월에 새로 나오므로, 결과를 볼 때 기준 연도를 함께 확인하세요.` },
  { q: '시도·연령대 순위는 얼마나 정확한가요?', a: `시·도와 연령대 비교는 <strong>전국 순자산 분포를 해당 그룹의 평균 순자산으로 보정한 추정치</strong>입니다. <strong>연령대 ${AGE_GROUPS.length}구간(${AGE_GROUPS.map((g) => g.label).join('·')})과 조사 평균을 확인한 시·도(${REGION_LABELS})</strong>는 ${SURVEY.year}년 조사의 평균 순자산을 쓰고, 연령대의 상위 1% 진입선은 ${NH_TOP_CUTS.org}의 연령대별 분석값(${AGE_TOP1_TEXT})으로 맞췄습니다. 나머지 ${REGION_MISSING}개 시·도는 조사 원표의 값을 확인하지 못해 추정치를 만들어 넣지 않고 선택지에서 뺐으니, 해당 지역은 전국 기준 결과를 참고하세요. 분포 모양은 전국과 같다고 가정하므로 그룹 안에서의 대략적 위치를 보는 용도로 보세요.` },
  { q: '세계 순위는 어떻게 계산되나요?', a: `UBS 보고서 ${UBS_LABEL}의 <strong>성인 1인당 순자산 분포</strong>에 입력값을 1달러 = ${USD_KRW.toLocaleString('ko-KR')}원(${USD_KRW_ASOF} 근사 고정 환율)으로 환산해 대입합니다. UBS가 공개한 자산 구간별 성인 비율을 로그 척도로 이어 추정하면 세계 상위 10% 진입선은 약 <strong>${usdK(W_TOP10_USD)}(${usdToEok(W_TOP10_USD)})</strong>, 상위 1%는 약 <strong>${usdK(W_TOP1_USD)}(${usdToEok(W_TOP1_USD)})</strong> 수준입니다(보고서에 직접 실린 값이 아닌 추정). 다만 우리 조사는 <strong>가구 단위</strong>, UBS는 <strong>1인 단위</strong>라 그대로 비교하면 순위가 다소 높게 나오므로 <strong>참고용</strong>으로 봐 주세요.` },
  { q: '왜 가구 기준인가요? 개인 기준은 없나요?', a: '한국의 자산 통계인 가계금융복지조사가 <strong>가구(세대) 단위</strong>로 조사되기 때문에, 국내 순위는 가구 기준이 가장 정확합니다. 혼자 사는 1인 가구라면 입력한 순자산이 곧 개인 자산이 됩니다. 부부·가족이라면 <strong>가구 전체 합산 순자산</strong>을 넣어야 통계와 같은 기준으로 비교됩니다.' },
  { q: '통계의 부채에는 무엇이 포함되나요? 순자산이 마이너스인 가구도 있나요?', a: `가계금융복지조사의 부채는 <strong>금융부채(담보대출·신용대출·카드 관련 대출 등)와 임대보증금(내가 세입자에게 받아 둔 보증금)</strong>을 합한 값입니다. ${SURVEY.year}년 조사의 가구 평균 부채 ${eokLabel(SURVEY.debt)}원은 금융부채 ${eokLabel(SURVEY.debtFinancial)}원 + 임대보증금 ${eokLabel(SURVEY.debtLease)}원으로 구성됩니다. 부채가 자산보다 많으면 순자산은 마이너스이고, 순자산 하위 10%(10분위 중 1분위) 가구는 <strong>평균 순자산이 ${eokLabel(SURVEY.bottom10Mean)}원</strong>으로 이 구간은 평균부터 마이너스입니다. 이 계산기에도 음수 순자산을 넣을 수 있습니다 — 휴대폰 숫자 자판에는 ‘-’가 없을 수 있으니 ‘총자산 − 부채로 계산’에서 부채를 더 크게 넣으세요.` },
  { q: '전세·월세 보증금은 자산인가요, 부채인가요?', a: `방향에 따라 다릅니다. <strong>내가 집주인에게 맡긴 전·월세보증금은 내 금융자산</strong>입니다(${SURVEY.year}년 가구 평균 ${eokLabel(SURVEY.depositAsset)}원, 금융자산의 약 ${SURVEY.depositShareOfFin}%). 반대로 <strong>내가 세입자에게서 받아 둔 임대보증금은 갚아야 할 부채</strong>입니다(평균 ${eokLabel(SURVEY.debtLease)}원, 부채의 ${SURVEY.debtLeaseShare}%). 통계도 같은 기준을 쓰며, 순자산 1분위(하위 20%) 가구는 자산의 ${SURVEY.q1DepositShare}%가 전·월세보증금일 정도로 비중이 큽니다. 계산기의 ‘총자산 − 부채로 계산’도 같은 기준이라, 세입자라면 맡긴 보증금을 총자산에 넣으세요.` },
  { q: '상위 10%·중앙값 같은 기준선은 해마다 얼마나 변하나요?', a: `매년 12월 새 조사가 공표될 때마다 조금씩 움직입니다. ${SURVEY.year}년 조사에서는 전년 대비 <strong>평균 순자산 ${eokLabel(SURVEY.meanPrev)} → ${eokLabel(SURVEY.mean)}원(${chgPct(SURVEY.meanPrev, SURVEY.mean)})</strong>, <strong>순자산 10억 이상 가구 비중 ${SURVEY.share10eokPrev}% → ${SURVEY.share10eok}%</strong>, 상위 10%(10분위) 순자산 점유율 <strong>${SURVEY.top10SharePrev}% → ${SURVEY.top10Share}%</strong>였고, <strong>중앙값은 ${eokLabel(SURVEY.medianPrev)} → ${eokLabel(SURVEY.median)}원(${chgPct(SURVEY.medianPrev, SURVEY.median)})</strong>으로 ${SURVEY.median < SURVEY.medianPrev ? '오히려 줄었습니다' : '늘었습니다'}. 상위 1% 진입선도 ${NH_TOP_CUTS.org} 분석 기준 한 해 사이 ${eokShort(NH_TOP_CUTS.top1Prev)}에서 ${eokShort(NH_TOP_CUTS.top1)}으로 ${NH_TOP_CUTS.top1 >= NH_TOP_CUTS.top1Prev ? '올랐습니다' : '내려갔습니다'}. 같은 순자산이라도 해마다 순위가 달라질 수 있으니 기준 연도를 함께 확인하세요.` },
]

export default function WealthRankPage() {
  return (
    <ToolPage width={760} slug="/tools/finance/wealth-rank">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/wealth-rank" />자산 순위 계산기
      </h1>
      <p className="tp-lead">
        내 <strong style={{ color: 'var(--text)' }}>순자산</strong>이 상위 몇 %인지 — <strong style={{ color: 'var(--text)' }}>전국·시도·연령대·세계</strong> 기준으로 한 번에. {SURVEY_NAME} 분포와 상위 구간 분석, UBS 세계 부 보고서를 바탕으로 계산합니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`가계금융복지조사(${SURVEY.asOf}) 분포 · 상위 1%·0.5%·0.1% 컷은 NH투자증권 100세시대연구소 분석 · 세계는 UBS 세계 부 보고서(${UBS_LABEL})`}
        sources={[
          { label: '국가데이터처 가계금융복지조사 결과(보도자료)', href: SURVEY_LINKS.release },
          { label: 'NH투자증권 100세시대연구소 상위 1% 분석(보도)', href: SURVEY_LINKS.nhTop },
          { label: 'NH투자증권 100세시대연구소 연령대별 상위 1%(보도)', href: SURVEY_LINKS.nhAge },
          { label: 'UBS Global Wealth Report 2025 보도자료', href: SURVEY_LINKS.ubs },
          { label: '국가통계포털 KOSIS(가계금융복지조사 통계표)', href: 'https://kosis.kr' },
          { label: '한국은행 보도자료', href: 'https://www.bok.or.kr' },
        ]}
      />

      <WealthRankClient />

      <GuideDivider />
      <QuickAnswer {...wealthQuickAnswer()} />

      <h2 className="g-h2">{`한국 가구 순자산 분포 (${SURVEY.year}년 조사)`}</h2>
      <p className="g-p">
        아래 기준선은 계산기가 쓰는 분포에서 그대로 뽑은 값입니다. 중앙값과 평균은 {SURVEY_NAME}({SURVEY.asOf} 기준, {SURVEY.published} 공표)의 실측값이고, 상위 1%·0.5%·0.1% 컷은 국가데이터처가 공표하지 않아 {NH_TOP_CUTS.org}가 같은 조사의 마이크로데이터로 분석한 값({NH_TOP_CUTS.reported} 보도)입니다.
      </p>
      <DataFigure n={1} title="전국 가구 순자산 기준선" unit="가구 기준" source={<>자료: {SURVEY_NAME} · {NH_TOP_CUTS.org} 분석 보도 — 계산기 분포에서 생성</>}>
        <table>
          <thead>
            <tr><th scope="col">구간</th><th scope="col" className="r">순자산 기준선</th><th scope="col">근거</th></tr>
          </thead>
          <tbody>
            {NATION_ROWS.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.k}</th>
                <td className="r em">{r.v}</td>
                <td>{r.basis}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        상위 5%는 같은 연구소의 {NH_TOP_CUTS.top5Survey}년 조사 분석값이라 한 해 앞선 기준이고, 상위 20%는 분포 보간 추정입니다. 조사 자체로는 순자산 <strong>10억 이상 가구가 {SURVEY.share10eok}%</strong>, <strong>3억 미만 가구가 {SURVEY.shareUnder3eok}%</strong>로 집계됐습니다
        {TEN_EOK_IN_TOP10 ? ' — 10억이면 상위 10% 안에 듭니다.' : ' — 10억이 있어도 상위 10% 안에는 들지 못하는 셈입니다.'}
      </p>

      <h2 className="g-h2">연령대·지역별 평균 순자산</h2>
      <DataFigure n={2} title="가구주 연령대별 평균 순자산과 상위 1% 진입선" unit={`${SURVEY.asOf} 기준`} source={<>자료: {SURVEY_NAME} 가구주 연령계층별 평균(보도 인용) · 상위 1% 진입선은 {NH_TOP_CUTS.org} 분석({NH_TOP_CUTS.survey}년 조사)</>}>
        <table>
          <thead>
            <tr><th scope="col">가구주 연령대</th><th scope="col" className="r">평균 순자산</th><th scope="col" className="r">상위 1% 진입선</th></tr>
          </thead>
          <tbody>
            {AGE_ROWS.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.k}{!r.real && <small>추정</small>}</th>
                <td className="r">{r.v}</td>
                <td className="r em">{r.top1}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <DataFigure n={3} title="시·도별 평균 순자산" unit={`${SURVEY.asOf} 기준`} source={<>자료: {SURVEY_NAME} 시·도별 평균 순자산 가운데 보도로 확인한 {REGIONS.length}곳</>}>
        <table>
          <thead>
            <tr><th scope="col">시·도</th><th scope="col" className="r">평균 순자산</th></tr>
          </thead>
          <tbody>
            {REGION_ROWS.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.nation ? <strong>{r.k}</strong> : r.k}</th>
                <td className={r.nation ? 'r em' : 'r'}>{eokLabel(r.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        연령대는 {SURVEY_NAME}의 가구주 연령계층별 평균 순자산, 지역은 같은 조사의 시·도별 평균 순자산 가운데 값을 확인한 {REGION_LABELS} {REGIONS.length}곳입니다.
        계산기의 시도 기준도 이 {REGIONS.length}곳만 고를 수 있고, 나머지 {REGION_MISSING}개 시·도는 전국 기준으로 비교하세요.
        {AGE_MEAN_MAX.id !== AGE_TOP1_MAX.id && (
          <> 평균은 {AGE_MEAN_MAX.label}{iGa(AGE_MEAN_MAX.label)} 가장 많지만 상위 1% 진입선은 {AGE_TOP1_MAX.label}{iGa(AGE_TOP1_MAX.label)} 가장 높습니다 — 평균과 꼭대기의 순서가 달라서, 연령대 기준의 상위 1% 진입선은 평균 비율로 늘린 값 대신 공표된 분석값을 씁니다.</>
        )}
      </p>

      <h2 className="g-h2">순자산 5분위별 자산 구성 — 위로 갈수록 부동산</h2>
      <DataFigure n={4} title="순자산 5분위별 평균 순자산·자산·실물자산 비중" unit="단위: 원" source={<>자료: 국가데이터처·한국은행·금융감독원 「{SURVEY_NAME}」 {SURVEY.quintileTables} ({SURVEY.asOf} 기준, {SURVEY.published} 발표). 평균 순자산은 분위별 평균 자산에서 평균 부채를 뺀 값(반올림 차이 있음)</>}>
        <table>
          <thead>
            <tr><th scope="col">순자산 분위</th><th scope="col" className="r">평균 순자산</th><th scope="col" className="r">평균 자산</th><th scope="col" className="r">실물자산 비중</th></tr>
          </thead>
          <tbody>
            {QUINTILE_ROWS.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.total ? <strong>{r.k}</strong> : r.k}</th>
                <td className="r">{r.net}</td>
                <td className="r">{r.asset}</td>
                <td className="r em">{r.ratio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        분위가 올라갈수록 자산에서 실물자산(대부분 부동산)이 차지하는 비중이 커집니다 — 1분위 {Q1.realShare}% → 5분위 {Q5.realShare}%, 5분위의 평균 부동산만 {eokLabel(SURVEY.q5RealEstate)}원입니다. 반대로 1분위는 자산의 {SURVEY.q1DepositShare}%가 전·월세보증금이고, 실물자산 비중의 나머지가 전·월세보증금을 포함한 금융자산 비중입니다.
        같은 조사에서 상위 10%(10분위)의 순자산 점유율은 {SURVEY.top10Share}%(전년 {SURVEY.top10SharePrev}%), 순자산 지니계수는 {SURVEY.gini}(전년 대비 {SURVEY.giniChg >= 0 ? '+' : '−'}{Math.abs(SURVEY.giniChg)})로 집계됐습니다. 계산기 결과의 &lsquo;10분위 중 몇 분위&rsquo;는 이 표의 5분위와 달리 가구를 열 묶음으로 나눈 위치입니다.
      </p>

      <h2 className="g-h2">{`세계 순자산 분포 (UBS ${UBS_LABEL})`}</h2>
      <DataFigure n={5} title="성인 1인 순자산 구간별 비중" unit={`${UBS.asOf} 기준`} source={<>자료: UBS Global Wealth Report {UBS_LABEL}({UBS.asOf} 기준, 성인 1인당)</>}>
        <table>
          <thead>
            <tr><th scope="col">성인 1인 순자산</th><th scope="col" className="r">비중</th></tr>
          </thead>
          <tbody>
            {WORLD_ROWS.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.k}<small>{r.desc}</small></th>
                <td className="r em">{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        UBS Global Wealth Report {UBS_LABEL}({UBS.asOf} 기준)의 구간 분포를 로그 보간하면 세계 상위 10% 진입선은 약 {usdK(W_TOP10_USD)}({usdToEok(W_TOP10_USD)}), 상위 1%는 약 {usdK(W_TOP1_USD)}({usdToEok(W_TOP1_USD)}) 수준입니다(추정 · 1달러 = {USD_KRW.toLocaleString('ko-KR')}원 환산).
      </p>

      <h2 className="g-h2">순위는 이렇게 계산합니다 — 분포 보간과 그룹 보정</h2>
      <p className="g-p">
        가계금융복지조사는 가구 하나하나의 순자산을 공개하지 않고 평균·중앙값·분위별 평균·구간별 가구 비율 같은 집계로 공표합니다. 이 계산기는 조사 실측값(중앙값 {eokLabel(SURVEY.median)}원, 3억 미만 {SURVEY.shareUnder3eok}%, 10억 이상 {SURVEY.share10eok}%)과 {NH_TOP_CUTS.org}의 상위 구간 분석(상위 5·1·0.5·0.1% 컷)을 백분위 축에 찍고, 그 사이 일부 점(하위 3~40%, 60%, 80% 등)은 평균 순자산·지니계수에 대략 맞춘 추정점으로 채운 뒤, 점과 점 사이를 <strong>직선으로 이어(선형 보간)</strong>{' '}입력한 순자산이 몇 번째 백분위에 해당하는지 구합니다. 기준점 사이 구간은 추정이므로 결과는 대략적 위치로 읽어야 하고, 상위 0.1% 컷보다 위는 근거 있는 기준선이 없어 &lsquo;상위 0.1% 이내&rsquo;로만 보여 줍니다. 표시하는 &lsquo;상위 N%&rsquo;는 올림한 값이라, 진입선에 조금 못 미치면 &lsquo;상위 10%&rsquo;가 아니라 &lsquo;상위 11%&rsquo;로 나옵니다.
      </p>
      <p className="g-p">
        시·도와 연령대는 해당 그룹의 분포 자료가 충분히 공개되지 않아, 전국 분포 모양이 같다고 가정하고 <strong>그룹 평균 ÷ 전국 평균</strong> 비율만큼 늘리거나 줄여 비교합니다. 예를 들어 서울은 평균 순자산이 {eokLabel(SEOUL.mean)}원으로 전국 평균의 {(SEOUL.mean / NATIONAL_MEAN).toFixed(2)}배이므로, 서울 가구의 {eokLabel(EX5.v)}원은 전국 기준 {eokLabel(Math.round(EX5.v / (SEOUL.mean / NATIONAL_MEAN)))}원과 같은 위치로 봅니다. 연령대는 여기에 더해 상위 1% 진입선을 공표된 연령대별 분석값으로 맞춥니다. 세계 순위는 UBS의 성인 1인 분포 구간을 로그 척도로 보간합니다.
      </p>
      <DataFigure n={6} title="같은 순자산의 기준별 순위" unit="상위 %" source={<>계산기와 같은 함수로 구한 값 — 서울·39세 이하는 {SURVEY.year}년 조사 평균({eokLabel(SEOUL.mean)}·{eokLabel(U39.mean)})으로 보정, 세계는 1달러 = {USD_KRW.toLocaleString('ko-KR')}원 환산</>}>
        <table>
          <thead>
            <tr>
              <th scope="col">순자산</th>
              <th scope="col" className="r">전국 가구</th>
              <th scope="col" className="r">서울 가구</th>
              <th scope="col" className="r">39세 이하 가구</th>
              <th scope="col" className="r">세계 성인 1인</th>
            </tr>
          </thead>
          <tbody>
            {RANK_ROWS.map((r) => (
              <tr key={r.v}>
                <th scope="row">{eokLabel(r.v)}원</th>
                <td className="r em">상위 {topLabel(r.nation)}</td>
                <td className="r">상위 {topLabel(r.seoul)}</td>
                <td className="r">상위 {topLabel(r.u39)}</td>
                <td className="r">상위 {topLabel(r.world)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        같은 {eokLabel(EX5.v)}원이라도 전국 기준으로는 상위 {topLabel(EX5.nation)}(10분위 중 {EX5.nation.decile}분위)지만, 자산 수준이 높은 서울 가구 사이에서는 상위 {topLabel(EX5.seoul)}로 내려가고, 자산이 아직 적은 39세 이하 가구 사이에서는 상위 {topLabel(EX5.u39)}로 올라갑니다. 세계 순위는 가구와 개인 단위 차이 때문에 실제보다 높게 나오는 경향이 있습니다. 비교 기준을 바꾸면 순위가 크게 달라지므로, 나와 생활 조건이 비슷한 집단(지역·연령)을 기준으로 보는 것이 의미 있고, 입력할 때는 부부 합산 가구 순자산을 넣어야 통계와 같은 기준이 됩니다.
      </p>

      <h2 className="g-h2">순자산을 늘리는 일반 원칙</h2>
      <h3 className="g-h3">① 저축률부터 점검하기</h3>
      <p className="g-p">
        순자산은 결국 <strong>번 돈에서 쓰고 남은 돈</strong>이 쌓인 결과라, 자산 형성의 출발점으로는 수익률보다 저축률을 먼저 점검하는 것이 일반적인 원칙으로 알려져 있습니다.{' '}
        <Link href="/tools/finance/savings">저축액 계산기</Link>로 내 저축률을 한국 평균과 비교해 보세요.
      </p>
      <h3 className="g-h3">② 고금리 부채 먼저 줄이기</h3>
      <p className="g-p">
        대출 금리가 예·적금 금리보다 높다면, 고금리 부채를 갚는 것은 <strong>그 금리만큼 확실하게 순자산 감소를 막는 효과</strong>가 있다는 것이 일반적인 재무 원칙입니다. {SURVEY.year}년 조사 기준 가구 평균 부채는 {eokLabel(SURVEY.debt)}원입니다.{' '}
        <Link href="/tools/finance/loan">대출이자 계산기</Link>로 상환 방식별 이자 부담을 비교해 보세요.
      </p>
      <h3 className="g-h3">③ 한 자산에 몰지 않기</h3>
      <p className="g-p">
        위 표처럼 한국 가구 자산은 평균 {QUINTILE_TOTAL.realShare}%가 실물자산(대부분 부동산)에 집중되어 있습니다. 특정 자산 가격 변동에 순자산 전체가 흔들리지 않도록 <strong>자산을 분산해 두는 것</strong>이 일반 원칙으로 알려져 있습니다. 다만 적정 구성은 개인 상황마다 달라, 특정 상품 권유가 아니며 중요한 결정은 전문가와 상의하세요.
      </p>

      <Faq items={FAQ_LD} />

      <Disclaimer variant="finance" open>
        본 계산기는 공개 통계를 바탕으로 한 <strong>추정 순위</strong>로, 투자 권유나 재무 자문이 아닙니다. 실제 분포는 조사 방법·시점·표본에 따라 달라지며, 특히 시·도·연령대·세계 비교는 보정·환산이 들어간 참고치입니다. 중요한 의사결정은 원자료와 전문가 상담을 통해 확인하세요.
      </Disclaimer>

      <RelatedTools items={[
        { href: '/tools/finance/savings', desc: '저축률·한국 평균 비교' },
        { href: '/tools/finance/compound', desc: '자산 불리기 시뮬' },
        { href: '/tools/finance/salary', desc: '월 실수령 계산' },
        { href: '/tools/finance/real-estate', desc: '자기자본 수익률' },
      ]} />
    </ToolPage>
  )
}
