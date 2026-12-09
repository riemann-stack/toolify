import HealthCheckupClient from './HealthCheckupClient'
import { buildMetadata } from '@/lib/seo'
import UpdatedMeta from '@/components/UpdatedMeta'
import { GuideDivider } from '@/components/ToolSection'
import QuickAnswer from '@/components/QuickAnswer'
import DataFigure from '@/components/DataFigure'
import Callout from '@/components/Callout'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import { todayStr, yearOf } from '@/lib/date'
import {
  CANCER_COPAY_RATE, CANCER_RULES, CANCER_RULES_CONFIRMED_THROUGH, CANCER_SUPPORT_PREMIUM_PERCENTILE, CHEST_XRAY_CHANGE,
  COLONOSCOPY_DEFER_YEARS, COLONOSCOPY_PLAN, FASTING_HOURS, GENERAL_RULES_CONFIRMED_THROUGH, HIGH_RISK_LOOKBACK_YEARS, ID_DOCUMENTS,
  LIVER_HIGH_RISK, LUNG_PACK_YEARS_MIN, LUNG_QUIT_YEARS_MAX, LUNG_TEST_AVOID, NEXT_STAGE_DEADLINE, NHIS_PHONE, NHIS_SITE,
  OFFICE_WORKER_DEFINITION, RESULT_NOTICE_DAYS, cancerRulesFor, generalRulesFor, packYears, type CancerId,
} from '@/lib/krHealthCheckup'
import {
  cancerAgeText, cancerTableRows, cycleText, evaluateCheckup, fmtPack, generalCheckup, generalEligibilityRows, healthCheckupQuickAnswer,
  parityWord, pctOf, scheduleText, yearsText,
} from './healthCheckupUtils'

/* 기준 연도 — 빌드한 날(한국 날짜)의 해. 1월 1일 자동 재빌드(.github/workflows/date-switch.yml)로 짝·홀 해 문구·예시가 새해로 넘어간다.
   그해 일반건강검진 고시가 아직 없으면 확인된 마지막 해의 기준을 그 연도와 함께 보인다(generalRulesFor의 fallback). 숫자는 모두 lib 값 */
const TODAY = todayStr()
const Y = yearOf(TODAY)
const YN = Y + 1
const GL = generalRulesFor(Y)
const G = GL.rules
const CL = cancerRulesFor(Y)
const C = CL.rules
const CN = cancerRulesFor(YN).rules
const P = parityWord(Y)
const PN = parityWord(YN)
const CYCLE = yearsText(G.cycleYears)
const CYCLE_NON_OFFICE = yearsText(G.nonOfficeCycleYears)
const [AID_LO, AID_HI] = G.medicalAidGeneralAges
const AID_T = G.medicalAidTransitionMinAge
const CANCER_NOTICES = [...new Set([C.notice, CN.notice])].join('·')
const cancer = (id: CancerId) => C.rules.find(r => r.id === id)!
const LIVER = cancer('liver')
const COLON = cancer('colorectal')
const LUNG = cancer('lung')
/** 2년 주기 암검진(일반건강검진과 같은 주기 — 출생연도 짝·홀) */
const BIENNIAL = C.rules.filter(r => r.cycleMonths === G.cycleYears * 12)
const NO_COPAY = C.rules.filter(r => r.noCopay).map(r => r.name).join('·')
const WITH_COPAY = C.rules.filter(r => !r.noCopay).map(r => r.name).join('·')
const ageItem = (id: string) => G.ageItems.find(i => i.id === id)!
const HEPC_AGE = ageItem('hepC').segments[0].ages![0]
const LUNG_TEST = ageItem('lung')
/** 2년 주기 차례 예 — 피부양자 일반건강검진 대상 나이(46·36·26세)의 출생연도, QuickAnswer와 같은 방식 */
const birthsDue = (year: number) => [46, 36, 26].map(a => year - a)
  .filter(b => generalCheckup({ birthYear: b, sex: 'M', type: 'dependent', year }).status === 'due')
const DUE_Y = birthsDue(Y)
const DUE_YN = birthsDue(YN)
/** 예시 두 사람 — 계산기와 같은 함수(evaluateCheckup)로 빌드 때 계산 */
const EX_A = evaluateCheckup({ birthYear: Y - 36, sex: 'F', type: 'office', year: Y })
const EX_B_IN = { birthYear: Y - 49, sex: 'M' as const, type: 'regionalHead' as const }
const EX_B = evaluateCheckup({ ...EX_B_IN, year: Y })
const EX_B_NEXT = evaluateCheckup({ ...EX_B_IN, year: YN })
const PY_HIGH = packYears(1.5, 20)
const PY_LOW = packYears(0.5, 40)
const CANCER_NOW = CANCER_RULES[CANCER_RULES_CONFIRMED_THROUGH]
const CANCER_PREV = CANCER_RULES[CANCER_RULES_CONFIRMED_THROUGH - 1]
const ymd = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}
type Eval = ReturnType<typeof evaluateCheckup>
/** '2가지(일반건강검진·자궁경부암 검진)가 차례입니다' / '차례인 검진이 없습니다' — 이어 쓰는 꼴은 '…차례이고' / '…없고' */
const dueEnd = (r: Eval) => (r.dueCount > 0 ? `${r.dueCount}가지(${r.dueNames.join('·')})가 차례입니다` : '차례인 검진이 없습니다')
const dueClause = (r: Eval) => (r.dueCount > 0 ? `${r.dueCount}가지(${r.dueNames.join('·')})가 차례이고` : '차례인 검진이 없고')
/** 그 나이에 정해져 받는 검사(54·60·66세처럼) 이름 */
const exactItems = (r: Eval) => r.general.items.filter(h => h.kind === 'exact').map(h => h.item.name)
const EX_B_EXACT = exactItems(EX_B_NEXT)

export const metadata = buildMetadata({
  path: '/tools/health/health-checkup',
  title: `국가건강검진·암검진 대상 계산기 — 짝수·홀수년생, ${C.rules.length}대 암검진 나이·주기`,
  description:
    `출생연도·성별·건강보험 가입 유형으로 ${Y}년(${P} 해)과 ${YN}년에 받을 일반건강검진과 위·간·대장·유방·자궁경부·폐암 검진 대상 여부, 주기, 검사 방법, 본인부담을 이유와 함께 알려 줍니다.`,
  keywords: [
    '건강검진 대상 조회', '짝수년생 건강검진', '홀수년생 건강검진', '국가건강검진 대상', '국가암검진 대상', '암검진 나이',
    '위내시경 국가검진', '대장암 검진', '폐암 검진 흡연', '자궁경부암 검진', '건강검진 주기', '사무직 비사무직 건강검진',
  ],
})

const FAQ_LD = [
  {
    q: '올해 건강검진 대상인지 어디서 확인하나요?',
    a: `국민건강보험공단 누리집(${NHIS_SITE})의 &lsquo;건강검진 대상 조회&rsquo;에서 공동인증서나 간편인증으로 로그인하면 바로 볼 수 있고, 공단 앱이나 고객센터(${NHIS_PHONE})로도 확인할 수 있습니다. 암검진 대상 여부는 거주지 보건소에서도 확인할 수 있습니다. 공단은 대상자에게 건강검진표를 미리 보내 안내합니다(건강검진 실시기준 제9조①). 이 계산기는 법령에 적힌 나이·주기로 차례를 가늠하는 도구라, 결과가 공단 명단과 다르면 공단 조회가 기준입니다.`,
  },
  {
    q: `${Y}년에는 짝수년생과 홀수년생 중 누가 받나요?`,
    a: `${Y}년은 ${P} 해라 ${P} 해에 태어난 사람(${DUE_Y.join('·')}년생 등)이 ${CYCLE} 받는 일반건강검진 대상입니다. ${YN}년에는 ${PN}년생(${DUE_YN.join('·')}년생 등) 차례입니다. 짝·홀 구분은 법령이 아니라 정부 안내(대한민국 정책브리핑)에 따른 것이고, 사무직이 아닌 직장가입자는 출생연도와 상관없이 ${CYCLE_NON_OFFICE} 받습니다.`,
  },
  {
    q: '직장인은 해마다 건강검진을 받나요?',
    a: `사무직이 아닌 직장가입자는 ${CYCLE_NON_OFFICE}, 사무직은 ${CYCLE} 받습니다(국민건강보험법 시행령 제25조①). 여기서 사무직은 ${OFFICE_WORKER_DEFINITION}입니다(산업안전보건법 시행규칙 제197조①). 사무실이 공장이나 공사현장과 같은 구역에 있으면 사무직으로 보지 않으니, 어느 쪽인지 헷갈리면 공단 조회로 확인하세요.`,
  },
  {
    q: '지난 차례에 못 받았는데 올해 받을 수 있나요?',
    a: `건강검진은 해당 연도에 받는 것이 원칙입니다(건강검진 실시기준 제8조①, 암검진 실시기준 제6조). 위암·대장암의 2단계 이상 검진과 폐암 검사 뒤 결과 상담만 ${NEXT_STAGE_DEADLINE}까지 이어서 받을 수 있습니다. 정해진 횟수를 넘겨 받은 검진은 공단이 그 비용을 수검자에게서 돌려받을 수 있으므로(건강검진 실시기준 제14조④), 지난 차례 몫을 올해 받을 수 있는지는 검진 전에 공단 고객센터(${NHIS_PHONE})에 확인하세요.`,
  },
  {
    q: '암검진 비용은 얼마나 내나요?',
    a: `${NO_COPAY} 검진은 본인부담이 없고, ${WITH_COPAY} 검진은 비용의 ${pctOf(CANCER_COPAY_RATE)}를 냅니다(암검진 실시기준 제11조). 건강보험료가 하위 ${CANCER_SUPPORT_PREMIUM_PERCENTILE}% 수준(직전 해 11월 기준 선정기준액) 이하인 가입자·피부양자와 의료급여수급권자는 본인부담이 없습니다(같은 기준 제10조·제11조). 일반건강검진은 공단이 전액 부담합니다(건강검진 실시기준 제12조①).`,
  },
  {
    q: '담배를 피우면 폐암 검진을 받을 수 있나요?',
    a: `${cancerAgeText(LUNG)} 가운데 흡연력이 ${LUNG_PACK_YEARS_MIN}갑년 이상인 현재 흡연자가 대상이고, 저선량 흉부 CT를 ${cycleText(LUNG.cycleMonths)} 받습니다. 갑년은 하루 평균 피운 갑 수 × 피운 햇수라 하루 1.5갑씩 20년이면 ${fmtPack(PY_HIGH)}갑년입니다. 흡연력은 검진 해 전 ${HIGH_RISK_LOOKBACK_YEARS}년 안에 받은 일반건강검진 문진표로 확인하고, 국가폐암검진을 받은 뒤 담배를 끊었다면 금연 ${LUNG_QUIT_YEARS_MAX}년 이내·${LUNG.maxAge}세까지 계속 대상입니다(암검진 실시기준 별표1).`,
  },
  {
    q: '대장내시경을 받았는데 대장암 검진 안내가 오지 않아요.',
    a: `국가검진이나 건강보험 진료로 대장내시경을 받은 사람은 검사일로부터 ${COLONOSCOPY_DEFER_YEARS}년이 되는 날이 속한 해의 전년도까지 대장암 검진(분변잠혈검사)을 받은 것으로 보아 대상에서 빠집니다. 본인이 원하면 대상자로 다시 등록할 수 있습니다(암검진 실시기준 제4조③·별표1).`,
  },
]

export default function HealthCheckupPage() {
  return (
    <ToolPage width={760} slug="/tools/health/health-checkup" article="v2">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/health/health-checkup" />국가건강검진·암검진 대상 계산기
      </h1>
      <p className="tp-lead">
        출생연도·성별·건강보험 가입 유형을 넣으면 올해와 내년에 받을 수 있는 <strong>일반건강검진과 {C.rules.length}대 암검진</strong>을
        대상인 이유·주기·검사 방법·본인부담과 함께 알려 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`국민건강보험법 제52조·시행령 제25조, 건강검진 실시기준(${G.notice}), 암관리법 시행령 별표1, 암검진 실시기준(${CANCER_NOTICES}), 출생연도 짝·홀은 대한민국 정책브리핑 안내`}
        sources={[
          { label: '국가법령정보센터 — 건강검진 실시기준(보건복지부고시)', href: 'https://www.law.go.kr/행정규칙/건강검진실시기준' },
          { label: '국가법령정보센터 — 암검진 실시기준(보건복지부고시)', href: 'https://www.law.go.kr/행정규칙/암검진실시기준' },
          { label: '국가법령정보센터 — 국민건강보험법 시행령', href: 'https://www.law.go.kr/법령/국민건강보험법시행령' },
          { label: '국가법령정보센터 — 암관리법 시행령', href: 'https://www.law.go.kr/법령/암관리법시행령' },
          { label: '국가암정보센터 — 국가암검진사업', href: 'https://www.cancer.go.kr/lay1/S1T261C262/contents.do' },
          { label: '국민건강보험공단', href: 'https://www.nhis.or.kr' },
          { label: '대한민국 정책브리핑 — 건강검진 대상(출생연도 짝·홀)', href: 'https://www.korea.kr/news/policyNewsView.do?newsId=148961043' },
        ]}
      />

      {/* buildDate: SSG와 하이드레이션이 같은 기준 연도(올해·내년 칩)를 쓰도록 빌드 날짜를 넘긴다 */}
      <HealthCheckupClient buildDate={TODAY} />

      <GuideDivider />
      <QuickAnswer {...healthCheckupQuickAnswer()} />

      <h2 className="g-h2">일반건강검진은 {CYCLE} — 받는 해는 출생연도의 짝·홀로 갈립니다</h2>
      <p className="g-p">
        일반건강검진 대상은 「국민건강보험법」 제52조가 정합니다. 직장가입자와 세대주인 지역가입자는 나이와 상관없이,
        지역가입자 세대원과 피부양자는 <strong>{G.adultMinAge}세 이상</strong>이 대상입니다. 주기는 같은 법 시행령 제25조①에 따라
        <strong> {CYCLE} 1회 이상</strong>이고, 사무직이 아닌 직장가입자만 {CYCLE_NON_OFFICE} 받습니다. 의료급여수급권자는 {AID_LO}~{AID_HI}세가
        같은 주기로 일반건강검진을 받고, {AID_T}세 이상은 의료급여생애전환기검진으로 넘어갑니다(건강검진 실시기준 제2조·제8조③).
      </p>
      <p className="g-p">
        {CYCLE} 받는 사람이 어느 해에 받는지는 법령에 숫자로 적혀 있지 않고 출생연도로 나눕니다. 정부 안내에 따르면 짝수 해에는 짝수 해에
        태어난 사람이, 홀수 해에는 홀수 해에 태어난 사람이 대상입니다. {Y}년은 {P} 해라 {DUE_Y.join('·')}년생이 차례이고, {YN}년에는
        {' '}{DUE_YN.join('·')}년생이 받습니다. 검진 연도에서 출생연도를 뺀 나이로 보면 <strong>나이가 짝수인 해가 차례</strong>인 셈입니다.
      </p>
      <DataFigure
        n={1}
        title={`가입 유형별 일반건강검진 대상과 주기(${GL.basisYear}년 기준)`}
        source={<>자료: 국민건강보험법 제52조, 같은 법 시행령 제25조①, 건강검진 실시기준({G.notice}) 제2조·제8조③ — 계산기와 같은 표에서 생성</>}
      >
        <table>
          <thead>
            <tr><th scope="col">가입 유형·대상 나이</th><th scope="col">주기</th></tr>
          </thead>
          <tbody>
            {generalEligibilityRows(Y).map(r => (
              <tr key={r.type}>
                <th scope="row" className="wrap">{r.type}<small>{r.ages}</small></th>
                <td className="wrap">{r.cycle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        사무직은 「산업안전보건법 시행규칙」 제197조①에 따라 &lsquo;{OFFICE_WORKER_DEFINITION}&rsquo;를 말합니다. 그래서 사무실이
        공장이나 공사현장과 같은 구역에 있으면 사무직으로 보지 않습니다. 나이는 만 나이가 아니라 검진 연도에서 출생연도를 뺀 연 나이입니다.
        질병관리청은 C형간염 항체 검사 대상을 &lsquo;2025년 기준 {HEPC_AGE}세 = {2025 - HEPC_AGE}년생&rsquo;으로 안내했는데,
        같은 셈이면 {Y}년의 {HEPC_AGE}세는 {Y - HEPC_AGE}년생입니다.
      </p>
      <p className="g-p">
        계산기와 같은 함수로 두 사람을 보면, {Y}년에 {Y - 36}년생 여성 사무직({EX_A.age}세)은 {dueEnd(EX_A)}.
        {' '}{Y - 49}년생 남성 지역 세대주는 {Y}년({EX_B.age}세)에 {dueClause(EX_B)}, {YN}년({EX_B_NEXT.age}세)에 {dueEnd(EX_B_NEXT)}.
        {EX_B_EXACT.length > 0 && <> 그해 일반건강검진에는 {EX_B_EXACT.join('·')}처럼 그 나이에 정해 둔 검사도 더해집니다.</>}
      </p>
      <Callout tone="note" title="최종 기준은 공단 명단">
        이 계산은 법령과 정부 안내를 따른 가늠입니다. 실제 대상 여부와 검사 항목은 국민건강보험공단 대상자 명단이 기준이니
        공단 누리집({NHIS_SITE})의 &lsquo;건강검진 대상 조회&rsquo;, 공단 앱이나 고객센터 {NHIS_PHONE}에서 확인하세요.
      </Callout>

      <h2 className="g-h2">{C.rules.length}대 암검진 — 누가, 몇 년마다, 어떤 검사로</h2>
      <p className="g-p">
        국가암검진은 「암관리법 시행령」 별표1이 암 종류별 나이와 주기를, 「암검진 실시기준」({C.notice})이 검사 방법과 비용을 정합니다.
        {BIENNIAL.map(r => r.name).join('·')} 검진은 일반건강검진과 같은 {cycleText(G.cycleYears * 12)}{' '}받아 출생연도 짝·홀로 받는 해가 나뉩니다. 2016년 자궁경부암 검진에 20대 여성이
        새로 들어갈 때 「암관리법 시행령」 부칙(대통령령 제27028호) 제2조가 첫 검진을 &lsquo;2016년도: 짝수연도에 출생한 여성, 2017년도:
        홀수연도에 출생한 여성&rsquo;으로 나눈 것이 그 예입니다. 대장암은 {cycleText(COLON.cycleMonths)}, 간암은 {cycleText(LIVER.cycleMonths)} 받습니다.
      </p>
      <DataFigure
        n={2}
        title={`국가암검진 대상·주기·검사(${CL.fallback ? `${CL.basisYear}년 기준` : `${Y}년`}, ${C.notice})`}
        source={<>자료: 암관리법 시행령 별표1, 암검진 실시기준 제4조·별표1 — 계산기와 같은 표에서 생성</>}
      >
        <table>
          <thead>
            <tr><th scope="col">암·주기</th><th scope="col">대상·검사</th></tr>
          </thead>
          <tbody>
            {cancerTableRows(Y).map(r => (
              <tr key={r.name}>
                <th scope="row">{r.name}<small>{r.cycle}</small></th>
                <td className="wrap">{r.who}<small>{r.method}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <h3 className="g-h3">간암·폐암은 고위험군만</h3>
      <p className="g-p">
        간암 검진은 {cancerAgeText(LIVER)} 가운데 간암 발생 고위험군({LIVER_HIGH_RISK.join('·')} 환자)이 대상입니다. 검진 해 전
        {' '}{HIGH_RISK_LOOKBACK_YEARS}년 사이 고위험군으로 확인됐거나, 지난 일반건강검진의 B형간염 표면항원·C형간염 항체 검사가 양성이었던
        사람이 대상자로 뽑힙니다(암검진 실시기준 별표1).
      </p>
      <p className="g-p">
        폐암 검진은 {cancerAgeText(LUNG)} 가운데 흡연력이 <strong>{LUNG_PACK_YEARS_MIN}갑년 이상인 현재 흡연자</strong>가 대상입니다.
        갑년은 하루 평균 피운 갑 수에 피운 햇수를 곱한 값이라 하루 1.5갑씩 20년이면 {fmtPack(PY_HIGH)}갑년, 반 갑씩 40년이면
        {' '}{fmtPack(PY_LOW)}갑년입니다. 흡연력은 검진 해 전 {HIGH_RISK_LOOKBACK_YEARS}년 안에 받은 일반건강검진 문진표나 건강보험
        금연치료 문진표로 확인하므로, 흡연량을 문진표에 적지 않았다면 공단에 물어보세요. 국가폐암검진을 받은 뒤 담배를 끊었다면 금연
        {' '}{LUNG_QUIT_YEARS_MAX}년 이내·{LUNG.maxAge}세까지 계속 대상입니다.
      </p>

      <h2 className="g-h2">나이에 따라 더해지는 검사</h2>
      <p className="g-p">
        일반건강검진은 모두 같은 기본 검사({G.baseItems.join(', ')})를 받고, 나이·성별에 따라 검사가 더해집니다. 아래는 건강검진
        실시기준({G.notice}) 제8조의 표입니다. 정해진 나이에 받는 검사는 그 나이가 되는 해에 받고, &lsquo;N년마다&rsquo; 검사는 그 나이대에서
        공단 명단에 오른 해에 받습니다.{LUNG_TEST.since && <> {LUNG_TEST.since}년 고시에서 폐기능 검사({scheduleText(LUNG_TEST)})가 새로 들어갔습니다.</>}
      </p>
      <DataFigure
        n={3}
        title={`나이·성별에 따라 더해지는 일반건강검진 항목(${GL.basisYear}년 기준)`}
        fold
        source={<>자료: 건강검진 실시기준({G.notice}) 제8조·별표1 — 계산기와 같은 표에서 생성</>}
      >
        <table>
          <thead>
            <tr><th scope="col">검사</th><th scope="col">받는 나이</th></tr>
          </thead>
          <tbody>
            {G.ageItems.map(it => (
              <tr key={it.id}>
                <th scope="row" className="wrap">{it.name}</th>
                <td className="wrap">{scheduleText(it)}{it.except && <small>{it.except}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        {AID_T}세 이상 의료급여수급권자가 받는 의료급여생애전환기검진은 기본 검사({G.aidTransitionBaseItems.join(', ')})에 아래 검사가 더해집니다.
      </p>
      <DataFigure
        n={4}
        title={`의료급여생애전환기검진(${AID_T}세 이상) 나이별 검사(${GL.basisYear}년 기준)`}
        source={<>자료: 건강검진 실시기준({G.notice}) 제2조·제5조②·제8조</>}
      >
        <table>
          <thead>
            <tr><th scope="col">검사</th><th scope="col">받는 나이</th></tr>
          </thead>
          <tbody>
            {G.aidTransitionItems.map(it => (
              <tr key={it.id}>
                <th scope="row" className="wrap">{it.name}</th>
                <td className="wrap">{scheduleText(it)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>

      <h2 className="g-h2">비용과 준비물</h2>
      <p className="g-p">
        건강보험 가입자와 피부양자의 일반건강검진 비용은 공단이 전액 부담하고, 의료급여수급권자의 검진 비용은 국가와 지방자치단체가
        부담합니다(건강검진 실시기준 제12조①②). 암검진은 암 종류와 보험료 수준에 따라 본인부담이 갈립니다.
      </p>
      <DataFigure
        n={5}
        title="검진별 본인부담"
        source={<>자료: 건강검진 실시기준 제12조, 암검진 실시기준 제10조·제11조</>}
      >
        <table>
          <thead>
            <tr><th scope="col">검진</th><th scope="col">본인부담</th><th scope="col">근거</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row" className="wrap">일반건강검진(건강보험)</th><td>없음</td><td className="wrap">공단 전액</td></tr>
            <tr><th scope="row" className="wrap">일반건강검진·생애전환기검진(의료급여)</th><td>없음</td><td className="wrap">국가·지방자치단체</td></tr>
            <tr><th scope="row" className="wrap">{NO_COPAY} 검진</th><td>없음</td><td className="wrap">공단 전액</td></tr>
            <tr>
              <th scope="row" className="wrap">{WITH_COPAY} 검진</th>
              <td className="em">{pctOf(CANCER_COPAY_RATE)}</td>
              <td className="wrap">공단 {pctOf(1 - CANCER_COPAY_RATE)}</td>
            </tr>
            <tr>
              <th scope="row" className="wrap">같은 검진 — 보험료 하위 {CANCER_SUPPORT_PREMIUM_PERCENTILE}%·의료급여</th>
              <td>없음</td>
              <td className="wrap">국가·지방자치단체·공단</td>
            </tr>
            <tr><th scope="row" className="wrap">기준에 없는 검사 항목·방법</th><td className="wrap">본인 부담</td><td className="wrap">공단 등이 부담하지 않음</td></tr>
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        보험료 하위 {CANCER_SUPPORT_PREMIUM_PERCENTILE}%는 직전 해 11월 기준으로 그해 검진 예정 가입자의 하위 {CANCER_SUPPORT_PREMIUM_PERCENTILE}% 수준에
        해당하는 보험료(선정기준액) 이하를 말합니다(암검진 실시기준 제10조). 검진기관에서 기준에 없는 검사를 더 고르면 그 비용은 공단이 내지
        않습니다(건강검진 실시기준 제12조④).
      </p>
      <ul className="g-list">
        <li><strong>신분증</strong> — {ID_DOCUMENTS.join('·')} 같은 신분증명서를 가져갑니다(건강검진 실시기준 제9조③). 검진기관은 신분증을 확인한 뒤 공단 전산이나 전화로 대상 여부와 검사 항목을 확인합니다(제9조⑤).</li>
        <li><strong>공복</strong> — 식전 혈액검사는 {FASTING_HOURS}시간 이상 공복이 원칙입니다(별표1).</li>
        <li><strong>폐기능 검사를 받는 해</strong> — 검사 전에 피할 것: {LUNG_TEST_AVOID.map(a => `${a.within} 안 ${a.what}`).join(' · ')}(별표1).</li>
        <li><strong>결과</strong> — 검진을 마친 뒤 {RESULT_NOTICE_DAYS}일 안에 우편·이메일·모바일 등으로 받습니다(제10조①).</li>
      </ul>

      <h2 className="g-h2">대상인데 못 받았거나 안내가 오지 않을 때</h2>
      <p className="g-p">
        건강검진은 해당 연도에 받는 것이 원칙입니다(건강검진 실시기준 제8조①, 암검진 실시기준 제6조). 위암·대장암에서 1차 결과에 따라 이어지는
        2단계 이상 검진은 {NEXT_STAGE_DEADLINE}까지, 폐암 저선량 CT 뒤 결과 상담도 {NEXT_STAGE_DEADLINE}까지 받을 수 있습니다. 정해진 횟수보다 더 받은
        검진은 공단이 그 비용을 수검자에게서 돌려받을 수 있으니(건강검진 실시기준 제14조④), 지난 차례를 놓쳤다면 올해 받을 수 있는지 먼저 공단에
        확인하세요.
      </p>
      <p className="g-p">
        검진을 받은 것으로 치는 경우도 있습니다. 암을 진단받아 본인일부부담금 산정특례를 받는 사람은 산정특례가 끝나는 해의 전년도까지 그 암 검진을
        받은 것으로 보고, 국가검진이나 건강보험 진료로 대장내시경을 받은 사람은 검사일로부터 {COLONOSCOPY_DEFER_YEARS}년이 되는 날이 속한 해의
        전년도까지 대장암 검진 대상에서 빠집니다. 대장내시경 때문에 빠진 사람은 본인이 원하면 대상자로 다시 등록할 수 있습니다(암검진 실시기준
        제4조③·별표1). 명단에 없는데 대상이라고 생각되면 공단 고객센터({NHIS_PHONE})나 거주지 보건소에 문의하세요.
      </p>

      <h2 className="g-h2">바뀌었거나 바뀔 예정인 기준</h2>
      <p className="g-p">
        암검진 실시기준은 {CANCER_NOW.notice}({ymd(CANCER_NOW.effective)} 시행)까지 확인했고, 대상 나이·주기·검사 방법·본인부담은
        {' '}{CANCER_PREV.notice}({ymd(CANCER_PREV.effective)} 시행)와 같습니다. 일반건강검진 실시기준은 {GENERAL_RULES_CONFIRMED_THROUGH}년
        고시({G.notice})가 가장 최근 판이라, {GENERAL_RULES_CONFIRMED_THROUGH + 1}년 이후 검진 연도는 새 고시가 나오기 전까지 이 기준으로 계산하고
        결과에 &lsquo;{GENERAL_RULES_CONFIRMED_THROUGH}년 기준&rsquo;이라고 밝힙니다.
      </p>
      <p className="g-p">
        보건복지부는 {ymd(CHEST_XRAY_CHANGE.announced)} 일반건강검진의 흉부 방사선 검사 대상을 {CHEST_XRAY_CHANGE.prevMinAge}세 이상에서
        {' '}{CHEST_XRAY_CHANGE.minAge}세 이상으로 바꾸고 {CHEST_XRAY_CHANGE.prevMinAge}~{CHEST_XRAY_CHANGE.minAge - 1}세는 고위험
        직업군({CHEST_XRAY_CHANGE.highRiskJobs}개 직종)만 받게 하는 안을 고시 개정을 거쳐 {CHEST_XRAY_CHANGE.fromYear}년부터 시행할 예정이라고
        {' '}<a href={CHEST_XRAY_CHANGE.href} target="_blank" rel="noopener noreferrer">밝혔습니다</a>. 고시가 바뀌기 전이라 이 계산기는 기본 검사에서
        빼지 않고, {CHEST_XRAY_CHANGE.fromYear}년 이후 {CHEST_XRAY_CHANGE.minAge}세 미만 결과에 알림만 붙입니다.
      </p>
      <p className="g-p">
        정부는 {ymd(COLONOSCOPY_PLAN.announced)} 제5차 암관리종합계획을 소개하며 대장암 검진의 기본 검사를 분변잠혈검사에서 대장내시경으로 바꾸고
        {' '}{COLONOSCOPY_PLAN.minAge}~{COLONOSCOPY_PLAN.maxAge}세에 {COLONOSCOPY_PLAN.cycleYears}년 주기로 받게 하는 방안을 {COLONOSCOPY_PLAN.targetYear}년
        시행을 목표로 추진한다고 <a href={COLONOSCOPY_PLAN.href} target="_blank" rel="noopener noreferrer">알렸습니다</a>. 시행령과 고시가 바뀌기 전이라
        계산에는 넣지 않았습니다.
      </p>

      <Faq items={FAQ_LD} />

      <Disclaimer
        variant="medical"
        sources={[
          { label: '국가법령정보센터 — 국민건강보험법(제52조 건강검진)', href: 'https://www.law.go.kr/법령/국민건강보험법' },
          { label: '국가법령정보센터 — 산업안전보건법 시행규칙(제197조 사무직)', href: 'https://www.law.go.kr/법령/산업안전보건법시행규칙' },
          { label: '찾기쉬운 생활법령정보 — 암검진 받기', href: 'https://www.easylaw.go.kr/CSP/CnpClsMainBtr.laf?popMenu=ov&csmSeq=733&ccfNo=2&cciNo=2&cnpClsNo=1' },
          { label: '대한민국 정책브리핑 — 국가건강검진 짝수년생 안내(2024)', href: 'https://www.korea.kr/multi/visualNewsView.do?newsId=148929241' },
          { label: '대한민국 정책브리핑 — C형간염 국가건강검진 도입', href: 'https://www.korea.kr/news/policyNewsView.do?newsId=148933042' },
          { label: '보건복지부 보도자료 — 국가건강검진 흉부 방사선 검사 대상 조정(2025.12.31)', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156737700' },
          { label: '대한민국 정책브리핑 — 대장암 내시경 검진 추진(제5차 암관리종합계획)', href: 'https://www.korea.kr/news/policyNewsView.do?newsId=148959950' },
        ]}
      >
        이 계산기는 법령·고시와 정부 안내로 국가건강검진·암검진 차례를 가늠합니다. 실제 대상 여부와 검사 항목은 국민건강보험공단 대상자 명단이
        기준이니 공단 누리집·앱 또는 고객센터({NHIS_PHONE})에서 확인하고, 검진 결과의 해석과 추가 검사는 의료진과 상의하세요.
      </Disclaimer>

      <RelatedTools
        items={[
          { href: '/tools/health/hba1c', desc: '검진 결과지의 당화혈색소를 평균혈당으로' },
          { href: '/tools/health/bmi', desc: '검진 키·몸무게로 비만도와 정상 체중' },
          { href: '/tools/finance/4-insurance', desc: '건강보험료 등 4대보험 부담 계산' },
          { href: '/tools/health/glycemic-load', desc: '혈당 관리를 위한 음식 당부하지수' },
        ]}
      />
    </ToolPage>
  )
}
