import { Fragment } from 'react'
import CommercialLeaseClient from './CommercialLeaseClient'
import { buildMetadata } from '@/lib/seo'
import UpdatedMeta from '@/components/UpdatedMeta'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import DataFigure from '@/components/DataFigure'
import Callout from '@/components/Callout'
import RelatedTools from '@/components/RelatedTools'
import QuickAnswer from '@/components/QuickAnswer'
import {
  COMMERCIAL_LEASE_LAW, RENT_MULTIPLIER, INCREASE_CAP, INCREASE_INTERVAL_YEARS, CONVERSION_RATE_CAP, RENEWAL,
  PRIORITY_BUILDING_SHARE, OVERCROWDED_AREAS, JEONNAM_GWANGJU_FROM,
  calcCommercialLease, maxRentWithinScope, regionDef, type LeaseRegion,
} from '@/lib/krCommercialLease'
import { VAT_RATE } from '@/lib/krVat'
import {
  APPLY_ROWS, CAP_PCT_TEXT, VAT_PCT_TEXT, FORMULA_TEXT, CONVERSION_RULE_TEXT, CONVERSION_BREAK_EVEN_PCT, SCOPE_FROM_TEXT, SMALL_FROM_TEXT,
  regionRows, capRows, commercialLeaseQuickAnswer, num, wonKo, pctText, dotDate, korDate,
} from './commercialLeaseUtils'

export const metadata = buildMetadata({
  path: '/tools/finance/commercial-lease',
  title: '상가 환산보증금·임대료 인상 상한 계산기 — 상가임대차법 적용 여부, 갱신 증액 상한, 최우선변제',
  description:
    `상가 소재지·보증금·월세를 넣으면 환산보증금(${FORMULA_TEXT})과 상가건물 임대차보호법 적용 여부, 갱신·증액 때 보증금·월세 각각 ${CAP_PCT_TEXT} 상한, 받은 인상 요청 확인, 소액임차인 최우선변제액까지 시행령 제2조·제4조·제6조·제7조 기준으로 계산.`,
  keywords: [
    '상가 환산보증금', '환산보증금 계산기', '상가 임대료 인상', '상가 임대료 인상 상한', '상가 월세 인상률', '상가임대차보호법 적용범위',
    '상가 보증금 인상', '상가 계약갱신', '상가 소액임차인', '상가 최우선변제', '상가 월세 전환율', `상가 임대차 ${CAP_PCT_TEXT} 상한`,
  ],
})

/* ─── 본문 수치 — 전부 lib/krCommercialLease·krVat에서 빌드 때 계산 (손으로 적은 기준 금액·비율 없음) ─── */
const MAN = 10_000
const EOK = 100_000_000
const LAW = COMMERCIAL_LEASE_LAW
const ex = (region: LeaseRegion, deposit: number, rent: number) => calcCommercialLease({ region, deposit, monthlyRent: rent })
const short = (n: number) => wonKo(n).replace(/원$/, '')
/** 표 1 기준 금액 — 시행령 표기처럼 1억 이상은 '6억 9천만'(만 단위가 천만 배수일 때), 아니면 '6,500만'. 360px에서 표가 넘치지 않게 짧게 */
const tableAmount = (n: number) => {
  const eok = Math.floor(n / EOK)
  const restMan = (n % EOK) / MAN
  if (eok > 0 && restMan % 1_000 === 0) return restMan ? `${eok}억 ${restMan / 1_000}천만` : `${eok}억`
  return short(n)
}

/* 환산보증금 예시 — 서울 보증금 5천만·월세 3백만, 그 밖의 지역 경계(기준과 같은 금액 / 1만원 넘김), 기준 초과 */
const EX = ex('seoul', 5_000 * MAN, 300 * MAN)
const EDGE_DEPOSIT = 5_000 * MAN
const EDGE_ROOM = maxRentWithinScope('other', EDGE_DEPOSIT) ?? 0
const EDGE_AT = ex('other', EDGE_DEPOSIT, EDGE_ROOM)
const EDGE_OVER = ex('other', EDGE_DEPOSIT, EDGE_ROOM + 1 * MAN)
const EDGE_VAT = EDGE_AT.converted + Math.round(EDGE_AT.monthlyRent * VAT_RATE) * RENT_MULTIPLIER
const BIG = ex('seoul', 1 * EOK, 900 * MAN)
/* 인상 요청 예시 — 월세를 이 비율만큼 올려 달라는 요청(예시 입력값, 법정 수치 아님) */
const REQ_PCT = 10
const REQ_RENT = EX.monthlyRent + Math.floor((EX.monthlyRent * REQ_PCT) / 100)
const CAP = EX.cap ?? { deposit: 0, rent: 0, depositAfter: 0, rentAfter: 0 }

/* 최우선변제 예시 */
const SM_SEOUL = ex('seoul', 2_000 * MAN, 40 * MAN)
const SM_OVER = ex('overcrowded', 3_000 * MAN, 20 * MAN)

/* 전환율 예시 — 보증금 중 이만큼을 월세로 돌릴 때 연 상한 비율(1할2푼)이 적용되면 늘어날 수 있는 월세 */
const CONV_AMOUNT = 1_000 * MAN
const CONV_MONTHLY = Math.floor((CONV_AMOUNT * CONVERSION_RATE_CAP.annualPct) / 100 / 12)

/* 표 */
const REGION_ROWS = regionRows()
const CAP_TABLE = [
  ...capRows([50 * MAN, 100 * MAN, 200 * MAN, 300 * MAN, 500 * MAN]).map(r => ({ ...r, kind: '월세' })),
  ...capRows([3_000 * MAN, 5_000 * MAN, 1 * EOK]).map(r => ({ ...r, kind: '보증금' })),
]
const ALL_ROWS = APPLY_ROWS.filter(r => r.scope === 'all' || r.scope === 'above')
const WITHIN_ROWS = APPLY_ROWS.filter(r => r.scope === 'within' || r.scope === 'small')
const SEOUL_LIMIT = regionDef('seoul')
const PARTIAL_AREAS = OVERCROWDED_AREAS.filter(a => a.rule)
const SHARE = `${PRIORITY_BUILDING_SHARE.den}분의 ${PRIORITY_BUILDING_SHARE.num}`

/** 표 1 지역 칸 — 괄호 안은 아랫줄 작은 글자, '·' 뒤에서 줄을 바꿀 수 있게(좁은 화면에서 표가 넘치지 않게) */
function RegionName({ label }: { label: string }) {
  const m = label.match(/^(.*?) \((.*)\)$/)
  const main = m ? m[1] : label
  return (
    <>
      {main.split('·').map((part, i) => <Fragment key={i}>{i > 0 && <>·<wbr /></>}{part}</Fragment>)}
      {m && <small>{m[2]}</small>}
    </>
  )
}
const CAP_RULE = `${INCREASE_CAP.den}분의 ${INCREASE_CAP.num}`
const EASY = 'https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=627&csmfldClsfSeq=3'

const FAQ_LD = [
  {
    q: '상가 환산보증금은 어떻게 계산하나요?',
    a: `보증금에 <strong>월세 × ${RENT_MULTIPLIER}</strong>을 더합니다(법 제2조②, 시행령 제2조②·③). 서울에서 보증금 ${wonKo(EX.deposit)}·월세 ${wonKo(EX.monthlyRent)}이면 ${wonKo(EX.converted)}입니다. 이 금액이 지역 기준(${SEOUL_LIMIT.label} ${wonKo(EX.threshold)}) 이하이면 상가건물 임대차보호법이 전부 적용되고, 넘으면 법 제2조③이 정한 조항만 적용됩니다. 월세는 월 단위 금액이고, '부가세 별도'로 정한 부가세는 넣지 않는다는 하급심 판결(2008나27056)이 있습니다.`,
  },
  {
    q: `갱신하면서 월세를 ${REQ_PCT}% 올려 달라고 합니다. 따라야 하나요?`,
    a: `환산보증금이 기준 이하라면 임대인의 증액 청구는 청구 당시 월세의 <strong>${CAP_PCT_TEXT}</strong>까지입니다(법 제11조①, 시행령 제4조). 임차인이 갱신을 요구해 갱신되는 계약도 이 범위에서만 올릴 수 있습니다(법 제10조③ 단서). 월세 ${wonKo(EX.monthlyRent)}이라면 ${wonKo(CAP.rentAfter)}까지이고, ${wonKo(REQ_RENT)}은 상한보다 ${wonKo(REQ_RENT - CAP.rentAfter)} 많습니다. 다만 서로 합의해 올리거나 계약이 끝난 뒤 새로 계약하면 이 상한이 적용되지 않는다는 대법원 판결(2013다80481)이 있으니, 합의서에 서명하기 전에 확인하세요.`,
  },
  {
    q: '환산보증금이 기준을 넘으면 임대료를 얼마든지 올릴 수 있나요?',
    a: `${CAP_PCT_TEXT} 상한(법 제11조)은 적용되지 않습니다. 대신 갱신 때 조세·공과금·주변 상가의 차임과 보증금, 경제사정 변동 등을 고려해 차임과 보증금의 증감을 청구할 수 있다는 법 제10조의2가 적용됩니다. 비율 상한이 없을 뿐 사정을 따져 청구하는 구조이고, 계약갱신요구권(전체 ${RENEWAL.maxTotalYears}년)·대항력·권리금 회수기회 보호는 기준을 넘어도 그대로입니다(법 제2조③).`,
  },
  {
    q: '월세에 부가세도 넣어서 환산보증금을 계산하나요?',
    a: `법령과 찾기 쉬운 생활법령정보에는 따로 정한 내용이 없습니다. 수원지방법원은 계약에서 '부가세 별도'로 정했다면 그 부가세는 법 제2조②의 차임에 포함되지 않는다고 판단했습니다(2009. 4. 29. 선고 2008나27056 판결, 확정). 하급심 판결이므로 기준 근처라면 부가세 ${VAT_PCT_TEXT}를 더한 값도 함께 따져 보세요. 계산기는 부가세를 뺀 월세로 셈하고, 부가세를 더하면 판정이 바뀌는 경우 따로 알려 줍니다.`,
  },
  {
    q: '보증금과 월세를 같이 올리면 상한은 어떻게 따지나요?',
    a: `시행령 제4조는 '청구당시의 차임 또는 보증금의 ${CAP_RULE}의 금액'이라고 정하고, 둘을 합쳐 하나의 비율로 따지는 방법은 법령과 생활법령정보에 나오지 않습니다. 그래서 계산기는 보증금과 월세를 <strong>각각</strong> ${CAP_PCT_TEXT}까지로 계산합니다. 보증금을 줄이면서 월세를 올리는 조정은 보증금의 월세 전환(법 제12조)에 해당할 수 있어 전환율 상한(${CONVERSION_RULE_TEXT})도 따져야 합니다.`,
  },
  {
    q: `올린 지 ${INCREASE_INTERVAL_YEARS}년이 안 됐는데 또 올려 달라고 할 수 있나요?`,
    a: `환산보증금이 기준 이하라면 계약하거나 증액한 뒤 ${INCREASE_INTERVAL_YEARS}년 안에는 증액을 청구할 수 없습니다(법 제11조②). 이 조항은 기준을 넘는 임대차에는 적용되지 않습니다.`,
  },
  {
    q: '전남광주통합특별시는 어느 기준을 쓰나요?',
    a: `상가건물 임대차보호법 시행령의 지역 구분(제2조·제6조·제7조)에는 전남광주통합특별시가 따로 적혀 있지 않고 '광역시'와 '그 밖의 지역'만 있습니다. 전남광주통합특별시 설치를 위한 특별법 제11조⑩은 이렇게 광역시와 도의 규정이 다를 때 해당 법령이 고쳐질 때까지 자치구에는 광역시의 규정을, 시·군에는 도의 규정을 적용하도록 정합니다. 그래서 옛 광주광역시 자치구는 '광역시 구 지역', 옛 전라남도의 시·군은 '그 밖의 지역'으로 계산합니다. 경기도 광주시는 시행령에 이름이 적힌 별도 지역입니다.`,
  },
]

export default function CommercialLeasePage() {
  return (
    <ToolPage width={760} slug="/tools/finance/commercial-lease">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/commercial-lease" />상가 환산보증금·임대료 인상 상한 계산기
      </h1>
      <p className="tp-lead">
        상가 소재지와 보증금·월세를 넣으면 <strong>환산보증금</strong>({FORMULA_TEXT})으로 상가건물 임대차보호법이 전부 적용되는지 판정하고,
        갱신·증액 때 보증금과 월세를 각각 얼마까지 올릴 수 있는지({CAP_PCT_TEXT} 상한), 받은 인상 요청이 그 안인지, 소액임차인 최우선변제 대상인지 보여 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`상가건물 임대차보호법(${LAW.act.no}, ${dotDate(LAW.act.effective)} 시행) 제2조·제10조·제10조의2·제11조·제12조·제14조, 같은 법 시행령(${LAW.decree.no}, ${dotDate(LAW.decree.effective)} 시행) 제2조·제4조·제5조·제6조·제7조, 수도권정비계획법 시행령 별표 1 기준`}
        sources={[
          { label: '상가건물 임대차보호법', href: 'https://www.law.go.kr/법령/상가건물임대차보호법' },
          { label: '상가건물 임대차보호법 시행령', href: 'https://www.law.go.kr/법령/상가건물임대차보호법시행령' },
          { label: '찾기 쉬운 생활법령정보 — 상가건물 임대차보호법의 적용', href: 'https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=627&csmfldClsfSeq=3&itrfldNo=1&itritmNo=2&itrrlNo=1' },
          { label: '찾기 쉬운 생활법령정보 — 차임 또는 보증금의 증감청구', href: 'https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=627&csmfldClsfSeq=3&itrfldNo=3&itritmNo=1&itrrlNo=2' },
        ]}
      />

      <CommercialLeaseClient />

      <GuideDivider />

      <QuickAnswer {...commercialLeaseQuickAnswer()} />

      <h2 className="g-h2">환산보증금이란 — 월세를 보증금으로 바꿔 더한 금액</h2>
      <p className="g-p">
        상가건물 임대차보호법은 모든 상가 임대차에 똑같이 적용되지 않습니다. 법 제2조①은 사업자등록 대상 건물의 임대차에 적용하되 대통령령이 정한 보증금액을
        <strong> 초과</strong>하는 임대차는 빼고, 같은 조 ②는 보증금 외에 월세가 있으면 그 월세에 대통령령이 정한 비율을 곱해 보증금에 더하도록 합니다.
        시행령 제2조②·③은 그 월세를 <strong>월 단위 금액</strong>으로, 곱하는 수를 {RENT_MULTIPLIER}으로 정했습니다. 그래서 환산보증금은 <strong>{FORMULA_TEXT}</strong>입니다.
      </p>
      <p className="g-p">
        서울에서 보증금 {wonKo(EX.deposit)}, 월세 {wonKo(EX.monthlyRent)}이면 환산보증금은 {wonKo(EX.deposit)} + {wonKo(EX.monthlyRent)} × {RENT_MULTIPLIER} = <strong>{wonKo(EX.converted)}</strong>입니다.
        서울 기준 {wonKo(EX.threshold)} 이하이므로 법이 전부 적용됩니다. 법은 기준을 &lsquo;초과&rsquo;하는 임대차를 빼므로 <strong>기준과 같은 금액은 전부 적용</strong>됩니다 —
        그 밖의 지역에서 보증금 {wonKo(EDGE_DEPOSIT)}이면 월세 {wonKo(EDGE_ROOM)}까지(환산 {wonKo(EDGE_AT.converted)}) 기준 안이고,
        월세가 {wonKo(EDGE_OVER.monthlyRent)}이 되면 환산 {wonKo(EDGE_OVER.converted)}으로 기준을 넘습니다. 반대로 서울에서 보증금 {wonKo(BIG.deposit)}·월세 {wonKo(BIG.monthlyRent)}이면
        환산 {wonKo(BIG.converted)}으로 기준보다 {wonKo(-BIG.margin)} 많아 일부 조항만 적용됩니다.
      </p>
      <p className="g-p">
        월세에 붙는 부가가치세를 어떻게 셈할지는 법령과 찾기 쉬운 생활법령정보에 따로 나오지 않습니다. 수원지방법원은 계약에서 &lsquo;부가세 별도&rsquo;로 정했다면 그 부가세는
        임대인이 국가 대신 거두는 세금일 뿐 법 제2조②의 &lsquo;차임&rsquo;에 들지 않는다고 판단했습니다(2009. 4. 29. 선고 2008나27056 판결, 확정). 하급심 판결이므로 기준 근처라면
        계약서 문구를 함께 확인하는 편이 안전합니다. 위 경계 예에서 월세 {wonKo(EDGE_ROOM)}에 부가세 {VAT_PCT_TEXT}를 더해 셈하면 환산보증금이 {wonKo(EDGE_VAT)}이 되어 결론이 바뀝니다.
        계산기는 부가세를 뺀 월세로 셈하고, 부가세를 더하면 판정이 바뀌는 경우 결과 아래에 따로 알려 줍니다.
      </p>

      <h2 className="g-h2">지역별 기준표 — 적용범위와 최우선변제는 지역 묶음이 다릅니다</h2>
      <p className="g-p">
        법이 전부 적용되는 기준 금액은 상가가 있는 지역에 따라 네 단계입니다(시행령 제2조①, {SCOPE_FROM_TEXT} 시행 — 이 날 이후 체결하거나 갱신한 계약부터).
        소액임차인 최우선변제 기준(시행령 제6조·제7조, {SMALL_FROM_TEXT} 시행)도 네 단계지만 묶음이 달라서, 부산은 적용범위에서는 과밀억제권역과 같은 단계이고
        최우선변제에서는 광역시 단계이며 그중 군 지역(기장군)은 그 밖의 지역입니다. 세종·파주·화성은 적용범위에서는 광역시와 같은 단계지만 최우선변제에서는 그 밖의 지역입니다.
        아래 표는 두 기준을 지역마다 한 줄에 맞춘 것입니다.
      </p>
      <DataFigure n={1} title="지역별 환산보증금 기준과 최우선변제액" unit="단위: 원 · 환산보증금은 이 금액 이하"
        source={<>자료: 상가건물 임대차보호법 시행령 제2조①·제6조·제7조①, 수도권정비계획법 시행령 [별표 1] — Youtil 계산 엔진(lib/krCommercialLease)에서 생성</>}>
        <table>
          <thead>
            <tr>
              <th scope="col">지역</th>
              <th scope="col" className="r">법 전부<br />적용</th>
              <th scope="col" className="r">소액<br />임차인</th>
              <th scope="col" className="r">최우선<br />변제액</th>
            </tr>
          </thead>
          <tbody>
            {REGION_ROWS.map(row => (
              <tr key={row.def.id}>
                <th scope="row" className="wrap"><RegionName label={row.def.label} /></th>
                <td className="r em">{tableAmount(row.threshold)}</td>
                <td className="r">{short(row.smallLimit)}</td>
                <td className="r">{short(row.priority)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        &lsquo;수도권 과밀억제권역&rsquo;은 수도권정비계획법 시행령 [별표 1]이 정한 지역으로, 서울을 빼면 {OVERCROWDED_AREAS.map(a => a.name).join(', ')}입니다. 이 가운데 {PARTIAL_AREAS.length}곳은 일부만 해당합니다.
      </p>
      <ul className="g-list">
        {PARTIAL_AREAS.map(a => <li key={a.name}><strong>{a.name}</strong> — {a.rule}</li>)}
      </ul>
      <p className="g-p">
        전남광주통합특별시({korDate(JEONNAM_GWANGJU_FROM)} 출범)에 맞춘 {dotDate(LAW.decree.effective)}{' '}시행령 개정은 분쟁조정위원회 관할(별표 2)만 고쳤고, 적용범위·최우선변제의 지역 구분에는
        통합특별시가 따로 들어가지 않았습니다. 전남광주통합특별시 설치를 위한 특별법 제11조⑩은 이처럼 광역시와 도의 규정이 다를 때
        해당 법령이 개정될 때까지 자치구에는 광역시의 규정을, 시·군에는 도의 규정을 적용하도록 정하므로, 계산기도 옛 광주광역시 자치구는 &lsquo;광역시 구 지역&rsquo;, 시·군은 &lsquo;그 밖의 지역&rsquo;으로 셈합니다.
        경기도 광주시는 시행령에 이름이 적힌 별도 지역입니다.
      </p>

      <h2 className="g-h2">{CAP_PCT_TEXT} 상한 계산 예시 — 보증금과 월세를 각각</h2>
      <p className="g-p">
        환산보증금이 기준 이하인 임대차에서 차임이나 보증금을 올려 달라고 청구할 때는 <strong>청구 당시 금액의 {CAP_PCT_TEXT}</strong>를 넘을 수 없습니다(법 제11조①, 시행령 제4조).
        임차인이 갱신을 요구해 계약이 갱신될 때도 차임과 보증금은 이 범위에서만 올릴 수 있고(법 제10조③ 단서), 계약하거나 증액한 뒤 {INCREASE_INTERVAL_YEARS}년 안에는 다시 증액을 청구할 수 없습니다(법 제11조②).
      </p>
      <p className="g-p">
        시행령 문구는 &lsquo;차임 또는 보증금의 {CAP_RULE}&rsquo;입니다. 둘을 합쳐 하나의 비율로 따지는 방법은 법령과 생활법령정보에 나오지 않아 계산기는 <strong>보증금과 월세를 각각</strong> 계산합니다.
        앞의 서울 예라면 보증금은 최대 {wonKo(CAP.deposit)} 올린 {wonKo(CAP.depositAfter)}, 월세는 최대 {wonKo(CAP.rent)} 올린 {wonKo(CAP.rentAfter)}까지입니다.
        임대인이 월세를 {REQ_PCT}% 올린 {wonKo(REQ_RENT)}을 요구한다면 상한보다 {wonKo(REQ_RENT - CAP.rentAfter)} 많습니다. 상한액은 원 미만을 버립니다.
      </p>
      <DataFigure n={2} title={`금액별 증액 청구 상한 (${CAP_PCT_TEXT})`} unit="단위: 원"
        source={<>자료: 상가건물 임대차보호법 시행령 제4조 — Youtil 계산 엔진(lib/krCommercialLease)으로 계산, 원 미만 버림</>}>
        <table>
          <thead>
            <tr><th scope="col">지금 금액</th><th scope="col" className="r">최대 인상액</th><th scope="col" className="r">올린 뒤 최대</th></tr>
          </thead>
          <tbody>
            {CAP_TABLE.map(row => (
              <tr key={`${row.kind}${row.amount}`}>
                <th scope="row">{wonKo(row.amount)}<small>{row.kind}</small></th>
                <td className="r">{num(row.cap)}</td>
                <td className="r em">{num(row.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        이 상한은 <strong>한쪽이 청구하는 증액</strong>에 적용됩니다. 대법원은 법 제11조가 계약 존속 중 당사자 한쪽이 증감을 청구한 경우에만 적용되고, 계약이 끝난 뒤 재계약을 하거나
        존속 중이라도 서로 합의해 올리는 경우에는 적용되지 않는다고 판단했습니다(2014. 2. 13. 선고 2013다80481 판결). 그래서 &lsquo;새로 계약서를 쓰자&rsquo;는 제안에 서명하기 전에
        그것이 갱신인지 새 계약인지 확인하는 것이 중요합니다. 또 제1급감염병 때문에 차임을 깎아 준 뒤 다시 올리는 경우에는 깎기 전 금액에 이를 때까지 {CAP_PCT_TEXT} 상한을 적용하지 않습니다(법 제11조③).
      </p>
      <Callout tone="note" title="올린 보증금에도 확정일자">
        찾기 쉬운 생활법령정보는 보증금을 올려 주었다면 증액 부분에 대한 계약서를 쓰고 확정일자를 받아 두어야 그 날부터 후순위권리자보다 증액 부분을 먼저 변제받을 수 있고,
        올리기 전에 등기부에서 새 저당권 같은 담보물권이 설정되지 않았는지 확인하라고 안내합니다.
      </Callout>

      <h2 className="g-h2">기준을 넘는 상가도 보호받는 권리</h2>
      <p className="g-p">
        환산보증금이 기준을 넘는다고 법이 아예 적용되지 않는 것은 아닙니다. 법 제2조③은 기준을 넘는 임대차에도 대항력, 계약갱신 요구, 권리금 회수기회 보호 같은 조항을 적용하도록 정합니다.
        다만 {CAP_PCT_TEXT} 증액 상한(제11조)은 이 목록에 없고, 기준을 넘는 임대차를 갱신할 때는 조세·공과금·주변 상가의 차임과 보증금 등을 고려해 증감을 청구할 수 있다는 제10조의2가 적용됩니다.
        비율 상한이 없을 뿐, 청구에는 그런 사정이 있어야 합니다.
      </p>
      <DataFigure n={3} title="기준을 넘어도 적용되는 조항" unit="법 제2조③"
        source={<>자료: 상가건물 임대차보호법 제2조③·각 조문 — 찾기 쉬운 생활법령정보 &lsquo;상가건물 임대차보호법의 적용&rsquo;</>}>
        <table>
          <thead><tr><th scope="col">조항</th><th scope="col">내용</th></tr></thead>
          <tbody>
            {ALL_ROWS.map(row => (
              <tr key={row.jo}><th scope="row" className="wrap">{row.title}<small>{row.jo}</small></th><td className="wrap">{row.desc}</td></tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <DataFigure n={4} title="환산보증금이 기준 이하일 때만 적용되는 조항" unit="법 제2조③에 없는 조항"
        source={<>자료: 상가건물 임대차보호법 제5조·제6조·제9조·제10조④·제11조·제12조·제14조·제19조의2</>}>
        <table>
          <thead><tr><th scope="col">조항</th><th scope="col">내용</th></tr></thead>
          <tbody>
            {WITHIN_ROWS.map(row => (
              <tr key={row.jo}><th scope="row" className="wrap">{row.title}<small>{row.jo}</small></th><td className="wrap">{row.desc}</td></tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        기준을 넘으면 확정일자 우선변제와 최우선변제가 없어 보증금을 지키는 방법이 달라집니다. 찾기 쉬운 생활법령정보는 기준을 넘는 고액 보증금으로 상가를 빌릴 때는
        민법에 따른 전세권이나 임차권 등기로 보증금을 보호하라고 안내합니다. 또 묵시적 갱신(제10조④)도 기준 이하 임대차에만 있는 조항이라, 기준을 넘는 계약을 이어 가려면
        만료 {RENEWAL.requestFromMonths}개월 전부터 {RENEWAL.requestToMonths}개월 전까지 계약갱신을 요구해 두는 것이 확실합니다(제10조①).
      </p>

      <h2 className="g-h2">소액임차인 최우선변제 — 보증금 중 일정액은 먼저</h2>
      <p className="g-p">
        환산보증금이 표 1의 &lsquo;소액임차인&rsquo; 기준 이하이면, 상가가 경매나 공매로 넘어가도 보증금 중 &lsquo;최우선변제액&rsquo;까지는 저당권 같은 다른 담보물권자보다 먼저 받습니다(법 제14조, 시행령 제6조·제7조).
        건물에 대한 경매신청 등기 전에 건물을 넘겨받고 사업자등록을 신청해 두어야 하고(대항요건), 받을 수 있는 금액은 보증금과 최우선변제액 가운데 적은 쪽입니다.
        여러 임차인의 금액을 합친 것이 건물 가액(임대인 소유 대지 포함)의 {SHARE}을 넘으면 그 {SHARE}을 각 금액의 비율대로 나눕니다(시행령 제7조②·③).
      </p>
      <p className="g-p">
        서울에서 보증금 {wonKo(SM_SEOUL.deposit)}·월세 {wonKo(SM_SEOUL.monthlyRent)}이면 환산보증금 {wonKo(SM_SEOUL.converted)}으로 서울 소액임차인 기준 {wonKo(SM_SEOUL.small.limit)} 이하라 보증금 {wonKo(SM_SEOUL.small.amount)}을 모두 먼저 받을 수 있습니다.
        과밀억제권역에서 보증금 {wonKo(SM_OVER.deposit)}·월세 {wonKo(SM_OVER.monthlyRent)}이면 환산 {wonKo(SM_OVER.converted)}으로 기준 {wonKo(SM_OVER.small.limit)} 이하지만 최우선변제액이 {wonKo(SM_OVER.small.priority)}이라 {wonKo(SM_OVER.small.amount)}까지입니다.
        이 기준은 {SMALL_FROM_TEXT}에 시행된 개정 시행령 부칙 제4조에 따라 그 전에 저당권 등 담보물권을 취득한 사람에게는 적용되지 않고 그 전 규정이 적용되므로, 등기부에 그보다 오래된 담보물권이 있으면 그 권리자에 대해서는 금액이 다를 수 있습니다.
      </p>

      <h2 className="g-h2">보증금을 월세로 바꿀 때 — 전환율 상한</h2>
      <p className="g-p">
        보증금의 전부나 일부를 월세로 바꿀 때 늘어나는 월세는 전환되는 금액에 <strong>{CONVERSION_RULE_TEXT}</strong>을 곱한 금액을 12로 나눈 금액을 넘을 수 없습니다(법 제12조, 시행령 제5조).
        한국은행 기준금리가 연 약 {pctText(CONVERSION_BREAK_EVEN_PCT)}보다 낮으면 &lsquo;기준금리 × {CONVERSION_RATE_CAP.baseRateMultiple}&rsquo;이 더 낮은 비율이 됩니다.
        예를 들어 보증금 중 {wonKo(CONV_AMOUNT)}을 월세로 돌릴 때 연 {pctText(CONVERSION_RATE_CAP.annualPct)}가 적용되면 월세는 최대 {wonKo(CONV_MONTHLY)}까지 늘릴 수 있습니다.
        이 계산기는 그날의 기준금리를 확인한 값으로 넣어 두지 못해 전환 월세는 계산하지 않습니다 — 한국은행 누리집에서 기준금리를 확인하세요. 이 상한도 환산보증금이 기준 이하인 임대차에만 적용됩니다.
      </p>
      <h3 className="g-h3">이 계산기가 판단하지 않는 것</h3>
      <ul className="g-list">
        <li>상가건물인지 — 사업자등록 대상 건물이고 임대차 목적물의 주된 부분을 영업용으로 쓰는지(법 제2조①). 일시사용 임대차임이 명백하면 적용되지 않습니다(법 제16조).</li>
        <li>계약 시점 — 지금 기준 금액은 {SCOPE_FROM_TEXT} 이후 체결·갱신한 계약에 적용됩니다.</li>
        <li>직전 증액 뒤 {INCREASE_INTERVAL_YEARS}년이 지났는지, 증액을 청구할 사정(조세·공과금·경제사정 변동)이 있는지.</li>
        <li>건물 가액에 따른 최우선변제액 안분, 다른 임차인·담보물권의 순위.</li>
        <li>전환율 상한에 쓰는 그날의 한국은행 기준금리.</li>
      </ul>

      <Faq items={FAQ_LD} />

      <Disclaimer
        variant="legal"
        sources={[
          { label: '상가건물 임대차보호법 제2조(적용범위)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법/제2조' },
          { label: '상가건물 임대차보호법 제10조의2(계약갱신의 특례)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법/제10조의2' },
          { label: '상가건물 임대차보호법 제11조(차임 등의 증감청구권)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법/제11조' },
          { label: '상가건물 임대차보호법 제12조(월 차임 전환 시 산정률의 제한)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법/제12조' },
          { label: '상가건물 임대차보호법 제14조(보증금 중 일정액의 보호)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법/제14조' },
          { label: '상가건물 임대차보호법 시행령 제2조(적용범위)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법시행령/제2조' },
          { label: '상가건물 임대차보호법 시행령 제4조(차임 등 증액청구의 기준)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법시행령/제4조' },
          { label: '상가건물 임대차보호법 시행령 제6조·제7조(우선변제)', href: 'https://www.law.go.kr/법령/상가건물임대차보호법시행령/제6조' },
          { label: '수도권정비계획법 시행령 [별표 1] 과밀억제권역', href: 'https://www.law.go.kr/법령/수도권정비계획법시행령' },
          { label: '전남광주통합특별시 설치를 위한 특별법 제11조', href: 'https://www.law.go.kr/법령/전남광주통합특별시설치를위한특별법/제11조' },
          { label: '찾기 쉬운 생활법령정보 — 상가건물 임대차', href: EASY },
          { label: '찾기 쉬운 생활법령정보 — 보증금의 월세 전환', href: 'https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=627&csmfldClsfSeq=3&itrfldNo=3&itritmNo=1&itrrlNo=3' },
          { label: '대법원 2014. 2. 13. 선고 2013다80481 판결', href: 'https://www.law.go.kr/판례/(2013다80481)' },
          { label: '수원지방법원 2009. 4. 29. 선고 2008나27056 판결', href: 'https://www.law.go.kr/판례/(2008나27056)' },
        ]}
      >
        이 계산은 {dotDate(LAW.decree.effective)} 시행 상가건물 임대차보호법 시행령과 입력한 조건을 기준으로 한 참고값입니다. 상가건물에 해당하는지, 계약을 언제 체결·갱신했는지,
        증액 사유가 있는지, 등기부의 권리 순위에 따라 결과가 달라질 수 있습니다. 다툼이 있으면 상가건물임대차분쟁조정위원회(법 제20조)나 변호사·법무사와 상담하세요.
      </Disclaimer>

      <RelatedTools
        items={[
          { href: '/tools/finance/brokerage-fee', desc: '상가 임대차 중개보수 상한(토지·상가 등)' },
          { href: '/tools/finance/vat', desc: '월세 부가세 포함·별도 금액 역산' },
          { href: '/tools/finance/real-estate', desc: '보증금·월세로 보는 임대 수익률' },
          { href: '/tools/finance/cost-rate', desc: '가게 원가율과 마진' },
          { href: '/tools/finance/rent-jeonse', desc: '주택 전세·월세 손익 비교' },
        ]}
      />
    </ToolPage>
  )
}
