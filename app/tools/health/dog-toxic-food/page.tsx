import DogToxicFoodClient from './DogToxicFoodClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import Callout from '@/components/Callout'
import DataFigure from '@/components/DataFigure'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import {
  calcToxic, chocolateTable, weightTable, chocoOf, fmtFixed,
  METHYL, CACAO_BASE, CACAO_EXAMPLE_PCT, HALF_LIFE_H, CHOCO_EMESIS_H, XYLITOL, GRAPE_KG_PER_FRUIT, ONION, GARLIC_FACTOR, MACADAMIA,
  MILK_LETHAL_G_PER_KG, TABLE_KG, FOODS, FOOD_INFO, STEPS, MERCK_URL,
  type ToxInput, type ToxOk,
} from './dogToxicFoodData'

export const metadata = buildMetadata({
  path: '/tools/health/dog-toxic-food',
  title: '강아지 위험 음식 계산기 — 초콜릿·자일리톨·포도·양파 먹었을 때',
  description:
    '강아지 몸무게와 먹은 양을 넣으면 초콜릿(종류·카카오 %)·자일리톨·포도·양파·마늘·마카다미아·카페인의 몸무게당 섭취량과 위험 단계, 바로 동물병원에 가야 하는지 알려 줍니다. Merck 수의 매뉴얼 기준.',
  keywords: [
    '강아지 초콜릿', '강아지 초콜릿 먹었을 때', '강아지 자일리톨', '강아지 포도', '강아지 양파', '강아지 마늘',
    '강아지 먹으면 안 되는 음식', '강아지 중독', '테오브로민', '마카다미아 강아지',
  ],
})

/* 해설의 숫자는 계산기와 같은 함수로 만든다 */
const base: ToxInput = { food: 'chocolate', kg: TABLE_KG, amount: null, choco: 'milk', cacaoPct: null, xyli: 'g', xyliPct: null, grape: 'grape', allium: 'onion' }
const calc = (o: Partial<ToxInput>): ToxOk => {
  const r = calcToxic({ ...base, ...o })
  if (!r.ok) throw new Error(`해설 예시 계산 실패: ${r.error}`)
  return r
}
const CHOCO_ROWS = chocolateTable(TABLE_KG)
const WEIGHT_ROWS = weightTable()
const EX_PIECE_G = 10
const EX_DARK_PCT = 70
const EX_MILK = calc({ amount: EX_PIECE_G })
const EX_DARK = calc({ choco: 'dark', cacaoPct: EX_DARK_PCT, amount: EX_PIECE_G })
const EX_COCOA = calc({ choco: 'cocoa', amount: EX_PIECE_G })
const DARK = chocoOf('dark')
const DARK_PCT_LOW = Math.round((DARK.mgPerGLow ?? DARK.mgPerG) / CACAO_BASE * 100)
const DARK_PCT_HIGH = Math.round(DARK.mgPerG / CACAO_BASE * 100)
const W2 = WEIGHT_ROWS.find(r => r.kg === 2)!
const W5 = WEIGHT_ROWS.find(r => r.kg === 5)!
const W10 = WEIGHT_ROWS.find(r => r.kg === 10)!
const GARLIC10 = calc({ food: 'allium', allium: 'garlic', kg: 10 }).thresholds[0]
const stepShort = (food: 'chocolate' | 'xylitol', key: string) => STEPS[food].find(s => s.key === key)!.short
const FOOD_NAME: Record<string, string> = Object.fromEntries(FOODS.map(f => [f.id, f.id === 'grape' ? '포도·건포도' : f.label]))
const FOOD_BASIS: Record<string, string> = {
  chocolate: `메틸잔틴 ${METHYL.mild} mg/kg부터`,
  xylitol: `약 ${XYLITOL.hypo} mg/kg 초과`,
  grape: `${GRAPE_KG_PER_FRUIT} kg당 1알 초과`,
  allium: `생양파 ${ONION.signs} g/kg`,
  macadamia: `${MACADAMIA.emesis}~${MACADAMIA.emesisHigh} g/kg 초과`,
  caffeine: `${METHYL.mild} mg/kg부터(메틸잔틴 기준)`,
}

const FAQ_LD = [
  {
    q: '강아지가 초콜릿 한 조각을 먹었어요. 괜찮을까요?',
    a: `종류와 몸무게에 따라 크게 다릅니다. 같은 ${EX_PIECE_G} g이라도 ${TABLE_KG} kg 강아지 기준으로 밀크 초콜릿은 몸무게 1 kg당 메틸잔틴 ${EX_MILK.doseText} mg(가벼운 증상 기준 ${METHYL.mild} mg/kg 아래)이지만, 카카오 ${EX_DARK_PCT}% 다크 초콜릿은 ${EX_DARK.doseText} mg/kg, 코코아 가루는 ${EX_COCOA.doseText} mg/kg입니다. <strong>${METHYL.mild} mg/kg 이상이면 바로 동물병원에 전화</strong>하세요. 기준 아래여도 개마다 반응이 달라 괜찮다는 뜻은 아니니 수의사와 상담하고, 보통 6~12시간 안에 시작되는 구토·설사·안절부절·떨림을 지켜보세요.`,
  },
  {
    q: '포도는 몇 알까지 괜찮나요?',
    a: `괜찮다고 할 수 있는 알 수는 없습니다. Merck 수의 매뉴얼은 대체로 몸무게 ${GRAPE_KG_PER_FRUIT} kg당 1알 넘게 먹으면 신장에 위험할 수 있다고 적지만, 독성 성분으로 거론되는 주석산 함량이 열매마다 달라 결과가 들쭉날쭉합니다. ${W2.kg} kg 강아지라면 기준이 ${W2.grape}알이라 1알만 먹어도 넘습니다. 그래서 이 계산기는 알 수와 상관없이 <strong>바로 동물병원</strong>으로 안내합니다. 신부전은 24~72시간 안에 오고, 오줌이 아예 나오지 않게 되면 대부분 살리기 어렵습니다.`,
  },
  {
    q: '자일리톨 껌을 먹었어요. 집에서 토하게 해도 되나요?',
    a: `아니요. 자일리톨은 개에서 인슐린을 빠르게 내보내게 해 저혈당이 30분 안에도 올 수 있어서, Merck 반려인용 안내는 <strong>집에서 구토를 유도하는 것을 권하지 않습니다</strong>. 포장에서 1개당 자일리톨 g을 확인해 계산해 보고 동물병원에 전화하세요. 약 ${XYLITOL.hypo} mg/kg 넘으면 저혈당, ${XYLITOL.liver} mg/kg 넘으면 간 손상까지 올 수 있습니다 — ${W5.kg} kg 강아지는 자일리톨 ${W5.xylitol} g, ${W10.kg} kg 강아지는 ${W10.xylitol} g이 저혈당 기준입니다. 자일리톨 양을 모르면 계산하지 말고 바로 전화하세요.`,
  },
  {
    q: '양파가 조금 들어간 음식을 먹었어요.',
    a: `Merck는 개에서 생양파 ${ONION.signs}~${ONION.signsHigh} g/kg을 먹고 증상이 나타났다고 적습니다(${W10.kg} kg 강아지라면 생양파 ${W10.onion} g). 익힌 양파·가루·말린 양파도 독성이 있고 특히 가루·말린 조각처럼 농축된 형태에서 중독이 흔해, 양을 가늠하기 어려우면 동물병원에 물어보세요. 적혈구가 깨지는 용혈은 보통 3~5일 뒤에 오므로 며칠 동안 기운 없음·잇몸이 하얘짐·붉은 소변·숨 가쁨을 지켜보세요.`,
  },
  {
    q: '고양이도 같은 기준인가요?',
    a: '아닙니다. 이 계산기는 개 기준입니다. Merck에 따르면 고양이는 양파·마늘에 가장 예민한 동물로, 익힌 양파 1티스푼 미만이나 생양파 5 g/kg에서도 중독이 보고됐습니다. 반대로 자일리톨은 고양이에게 저혈당·간 손상을 일으키지 않는다고 보고, 포도·건포도는 고양이 신부전에 대한 일화적 보고만 있습니다. 고양이가 무언가를 먹었다면 동물병원에 바로 물어보세요.',
  },
  {
    q: '먹은 지 꽤 됐는데 아직 멀쩡해요. 기다려도 되나요?',
    a: `증상이 늦게 오는 음식이 많습니다. 초콜릿은 보통 6~12시간 뒤, 포도의 신부전은 24~72시간 안, 자일리톨의 간 손상은 24~48시간 뒤, 양파·마늘의 빈혈은 3~5일 뒤에 나타납니다. Merck는 증상이 없을 때 일찍 위장관을 비우는 것을 권하고(초콜릿은 먹은 지 ${CHOCO_EMESIS_H}시간 안이면 구토 처치를 고려), 구토 처치를 할지는 수의사가 정합니다. 멀쩡해 보여도 기준을 넘었다면 지금 전화하세요.`,
  },
]

export default function DogToxicFoodPage() {
  return (
    <ToolPage width={760} slug="/tools/health/dog-toxic-food">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/health/dog-toxic-food" />강아지 위험 음식 계산기
      </h1>
      <p className="tp-lead">
        먹은 음식과 양, 몸무게를 넣으면 <strong style={{ color: 'var(--text)' }}>몸무게 1 kg당 섭취량과 Merck 수의 매뉴얼 기준 위험 단계</strong>, 지금 동물병원에 가야 하는지 알려 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`Merck Veterinary Manual(2024~2026 검토판) — 초콜릿 메틸잔틴 ${METHYL.mild}·${METHYL.cardio}~${METHYL.cardioHigh}·${METHYL.seizure} mg/kg, 자일리톨 약 ${XYLITOL.hypo}·${XYLITOL.liver} mg/kg, 포도 ${GRAPE_KG_PER_FRUIT} kg당 1알, 생양파 ${ONION.signs}~${ONION.signsHigh} g/kg(마늘은 ${GARLIC_FACTOR.low}~${GARLIC_FACTOR.high}배), 마카다미아 ${MACADAMIA.emesis}~${MACADAMIA.emesisHigh}·${MACADAMIA.signs} g/kg`}
        sources={[
          { label: 'Merck Veterinary Manual — 초콜릿 중독', href: MERCK_URL.chocolate },
          { label: 'Merck Veterinary Manual — 자일리톨 중독(개)', href: MERCK_URL.xylitol },
          { label: 'Merck Veterinary Manual — 포도·건포도 중독(개)', href: MERCK_URL.grape },
          { label: 'Merck Veterinary Manual — 마늘·양파 중독', href: MERCK_URL.allium },
          { label: 'Merck Veterinary Manual — 마카다미아 중독(개)', href: MERCK_URL.macadamia },
          { label: 'Merck Veterinary Manual — 음식 위험(반려인용)', href: MERCK_URL.owner },
          { label: 'Merck Veterinary Manual — 사람용 보충제 중독(과라나)', href: MERCK_URL.supplements },
        ]}
      />

      <DogToxicFoodClient />

      <GuideDivider />

      <h2 className="g-h2">초콜릿 종류별 위험 차이 — 같은 {EX_PIECE_G} g도 몇 배</h2>
      <p className="g-p">
        초콜릿이 개에게 독이 되는 것은 카카오에 든 <strong>메틸잔틴</strong>, 곧 테오브로민과 카페인 때문입니다. 테오브로민이 카페인보다 3~10배 많지만 둘 다 중독에 보태고,
        Merck 수의 매뉴얼은 개가 대체로 {METHYL.mild} mg/kg에서 구토·설사·갈증 같은 가벼운 증상, {METHYL.cardio}~{METHYL.cardioHigh} mg/kg에서 심장 독성, {METHYL.seizure} mg/kg 이상에서 발작을 보인다고 적습니다.
        반수 치사량은 {METHYL.ld50Low}~{METHYL.ld50High} mg/kg으로 보고되지만 그보다 훨씬 적은 양에서도 심한 증상이 생길 수 있고 개마다 차이가 큽니다.
      </p>
      <p className="g-p">
        문제는 종류마다 메틸잔틴이 몇 배씩 다르다는 점입니다. {TABLE_KG} kg 강아지가 {EX_PIECE_G} g을 먹었다면 밀크 초콜릿은 {EX_MILK.doseText} mg/kg로 가벼운 증상 기준 아래지만,
        카카오 {EX_DARK_PCT}% 다크 초콜릿은 {EX_DARK.doseText} mg/kg, 코코아 가루는 {EX_COCOA.doseText} mg/kg로 단계가 달라집니다. 아래 표는 종류별로 {TABLE_KG} kg 강아지가 각 기준에 닿는 양을 계산기와 같은 함수로 계산한 것입니다.
      </p>
      <DataFigure n={1} title={`초콜릿 종류별 메틸잔틴과 ${TABLE_KG} kg 강아지의 기준량`} unit="단위: 먹은 g(내림)" source={<>자료: Merck Veterinary Manual 표 &lsquo;Methylxanthine Content of Various Types of Chocolate&rsquo; — 다크는 큰 값(5.6 mg/g)으로 계산</>}>
        <table>
          <thead>
            <tr>
              <th scope="col">종류</th><th scope="col" className="r">메틸잔틴(mg/g)</th>
              <th scope="col" className="r">가벼운 증상<br />{METHYL.mild} mg/kg</th>
              <th scope="col" className="r">심장 독성<br />{METHYL.cardio} mg/kg</th>
              <th scope="col" className="r">발작<br />{METHYL.seizure} mg/kg</th>
            </tr>
          </thead>
          <tbody>
            {CHOCO_ROWS.map(r => (
              <tr key={r.name}>
                <th scope="row" className="wrap">{r.name}{r.note && <><br /><small>{r.note}</small></>}</th>
                <td className="r em">{r.mgText}</td>
                <td className="r">{r.mild} g</td>
                <td className="r">{r.cardio} g</td>
                <td className="r">{r.seizure} g</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        판 초콜릿 포장의 카카오 %는 그 안에 든 무가당 초콜릿의 비율로 볼 수 있어, Merck는 {CACAO_EXAMPLE_PCT}% 바를 {CACAO_BASE} mg × {CACAO_EXAMPLE_PCT}% ≈ 1 g당 {fmtFixed(CACAO_BASE * CACAO_EXAMPLE_PCT / 100, 1)} mg으로 셉니다.
        같은 셈으로 보면 Merck 표의 다크 초콜릿 값({DARK.mgPerGLow}~{DARK.mgPerG} mg/g)은 카카오 약 {DARK_PCT_LOW}~{DARK_PCT_HIGH}%에 해당해, 카카오 %가 그보다 높은 제품은 그만큼 더 진합니다.
        그래서 계산기는 다크 초콜릿의 카카오 %를 모르면 {DARK.mgPerGLow} mg/g부터 카카오 100%({CACAO_BASE} mg/g)까지 범위로 계산하고 위험 단계는 진한 쪽으로 판단합니다.
        밀크 초콜릿은 약 {MILK_LETHAL_G_PER_KG} g/kg이 치명적일 수 있는 양으로 적혀 있고, 화이트 초콜릿은 메틸잔틴이 무시할 만큼 적습니다.
      </p>
      <p className="g-p">
        증상은 보통 먹고 6~12시간 안에 시작해 심하면 72시간까지 이어집니다. 개 몸에서 테오브로민이 반으로 줄어드는 데는 {HALF_LIFE_H.theobromine}시간(카페인은 {HALF_LIFE_H.caffeine}시간)이 걸립니다.
        초콜릿 제품의 많은 지방은 예민한 개에서 췌장염을 일으킬 수도 있습니다.
      </p>

      <h2 className="g-h2">자일리톨 — 무설탕 제품 속 저혈당</h2>
      <p className="g-p">
        자일리톨은 무설탕 껌·사탕·민트·땅콩버터·빵과 과자에 쓰는 당알코올이고, 치약·츄어블 비타민·영양제, 시럽으로 된 약에도 들어갈 수 있습니다. 대부분의 포유류에서는 인슐린에 별 영향이 없지만
        <strong> 개에서는 양에 비례해 인슐린을 빠르게 내보내게 해</strong> 심한 저혈당을 일으킵니다. Merck 기준으로 약 {XYLITOL.hypo} mg/kg을 넘으면 저혈당, {XYLITOL.liver} mg/kg을 넘으면 일부 개에서 심한 간 기능 부전이나 간부전이 생깁니다.
        몸무게로 바꾸면 {W5.kg} kg 강아지는 자일리톨 {W5.xylitol} g, {W10.kg} kg 강아지는 {W10.xylitol} g이 &lsquo;{stepShort('xylitol', 'hypo')}&rsquo; 기준입니다.
      </p>
      <p className="g-p">
        저혈당 증상(구토·힘 빠짐·비틀거림·축 처짐·발작·혼수)은 빠르면 30분 안에 나타나고, 껌처럼 천천히 흡수되는 제품은 12~18시간 뒤까지 늦어질 수 있습니다. 간 손상 증상은 24~48시간 뒤에 나타나며,
        한 연구에서는 간 손상 증상이 있던 개의 62.5%가 적극적인 치료에도 죽거나 안락사됐습니다. 저혈당이 빨리 올 수 있어 Merck 반려인용 안내는 <strong>집에서 구토를 유도하지 말라</strong>고 하고,
        병원에서는 {XYLITOL.hypo} mg/kg을 넘으면 입원해 혈당을, {XYLITOL.liver}{' '}mg/kg을 넘으면 간 수치까지 잽니다. 포장에 &lsquo;무설탕&rsquo;이 적혀 있으면 원재료명에서 자일리톨을 먼저 확인하세요.
      </p>

      <h2 className="g-h2">포도·건포도 — 괜찮은 알 수가 없는 이유</h2>
      <p className="g-p">
        포도·건포도·커런트(잔테 커런트)와 타마린드는 일부 개에서 신부전을 일으킵니다. 독성 성분으로는 주석산이 거론되는데, 개는 이런 유기산을 내보내는 운반체가 없어 신장 세포에 쌓인다고 봅니다.
        Merck는 대체로 <strong>몸무게 {GRAPE_KG_PER_FRUIT} kg당 1알 넘게</strong> 먹으면 위험할 수 있다고 적지만, 주석산 함량이 열매마다 달라 같은 양에도 결과가 다릅니다.
        {W2.kg} kg 강아지는 기준이 {W2.grape}알이라 1알만 먹어도 넘고, {W10.kg} kg 강아지도 {W10.grape}알입니다.
      </p>
      <p className="g-p">
        대부분 6~12시간 안에 구토나 설사를 하고, 축 처짐·식욕 없음·배 아픔·탈수·물을 많이 마심·떨림이 따릅니다. 오줌이 줄거나 나오지 않는 신부전은 24~72시간 안에 오고,
        오줌이 아예 나오지 않게 되면 대부분 살리기 어렵습니다. 증상이 없을 때 빨리 위장관을 비우는 것이 권장 처치라서, 계산기는 포도·건포도는 알 수와 상관없이 바로 동물병원으로 안내합니다.
      </p>

      <h2 className="g-h2">양파·마늘·파 — 며칠 뒤에 오는 빈혈</h2>
      <p className="g-p">
        마늘·양파·차이브·리크 같은 파속 식물에 든 황 화합물은 적혈구를 산화시켜 하인츠 소체를 만들고 적혈구를 깨뜨립니다. Merck는 개가 <strong>생양파 {ONION.signs}~{ONION.signsHigh} g/kg</strong>을 먹고 증상이 나타났다고 적고,
        마늘은 양파보다 {GARLIC_FACTOR.low}~{GARLIC_FACTOR.high}배 독하다고 합니다. {W10.kg} kg 강아지라면 생양파 {W10.onion} g, 마늘은 {GARLIC10.amountText} g이 증상이 보고된 양에 해당합니다(계산기는 마늘을 × {GARLIC_FACTOR.high}로 보수적으로 판정).
        생것뿐 아니라 익힌 것·말린 것·과립도 중독을 일으키고, 개·고양이 중독은 말린 조각·가루·양파 수프 가루처럼 농축된 형태에서 가장 흔합니다. 이런 형태와 파·부추는 무게로 견줄 기준값이 없어 계산하지 않고 동물병원 상담으로 안내합니다.
      </p>
      <p className="g-p">
        적혈구 손상은 24시간 안에 시작해 72시간쯤 가장 심하고, 용혈은 보통 3~5일 뒤에 옵니다. 그래서 먹은 날에는 멀쩡하다가 며칠 뒤 축 처짐·식욕 없음·숨이 빠름·심장이 빠름·조금만 움직여도 지침·황달·붉은 소변·쓰러짐이 나타날 수 있습니다.
        고양이는 더 예민해서 익힌 양파 1티스푼 미만에서도 중독이 보고됐습니다.
      </p>

      <h2 className="g-h2">몸무게별로 보면 — 작은 개일수록 적은 양에</h2>
      <p className="g-p">
        모든 기준이 몸무게 1 kg당 양이라서 같은 음식도 작은 개에게는 훨씬 적은 양이 기준에 닿습니다. 아래 표는 음식마다 위험 단계가 시작되는 첫 기준을 몸무게별로 계산한 것입니다(포도는 기준과 상관없이 바로 병원).
        실제 몸무게와 먹은 양은 위 계산기에 넣어 보세요.
      </p>
      <DataFigure n={2} title="몸무게별로 기준에 닿는 양" unit="단위: g(포도는 알), 내림" source={<>자료: Merck Veterinary Manual — 밀크 초콜릿 {METHYL.mild} mg/kg, 자일리톨 {XYLITOL.hypo} mg/kg, 포도 {GRAPE_KG_PER_FRUIT} kg당 1알, 생양파 {ONION.signs} g/kg, 마카다미아 {MACADAMIA.emesis} g/kg으로 계산</>}>
        <table>
          <thead>
            <tr>
              <th scope="col">몸무게</th><th scope="col" className="r">밀크 초콜릿</th><th scope="col" className="r">자일리톨</th>
              <th scope="col" className="r">포도</th><th scope="col" className="r">생양파</th><th scope="col" className="r">마카다미아</th>
            </tr>
          </thead>
          <tbody>
            {WEIGHT_ROWS.map(r => (
              <tr key={r.kg}>
                <th scope="row">{r.kg} kg</th>
                <td className="r">{r.milk} g</td><td className="r">{r.xylitol} g</td><td className="r">{r.grape}알</td>
                <td className="r">{r.onion} g</td><td className="r">{r.macadamia} g</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <p className="g-p">
        마카다미아는 개에서만 증상이 보고된 견과로, {MACADAMIA.signs} g/kg에서 힘 빠짐·구토·비틀거림·떨림·열이 나타났고 실험에서 {MACADAMIA.experimental} g/kg을 먹은 개도 12시간 안에 증상이 왔다가 48시간 안에 치료 없이 회복했습니다.
        대개 치명적이지 않지만, 먹은 지 얼마 안 됐고 증상이 없을 때 {MACADAMIA.emesis}~{MACADAMIA.emesisHigh} g/kg을 넘으면 병원에서 구토 처치를 합니다. 커피·에너지 음료·카페인 알약은 카페인 mg을 넣으면 초콜릿과 같은 메틸잔틴 기준으로 판정하고,
        카페인은 개 몸에서 반으로 줄어드는 데 {HALF_LIFE_H.caffeine}시간이 걸립니다.
      </p>

      <h2 className="g-h2">먹었을 때 할 일</h2>
      <ol className="g-list">
        <li><strong>증상이 이미 있으면 계산보다 병원</strong> — 떨림·발작·쓰러짐·숨 가쁨이 보이면 바로 24시 동물병원으로 갑니다.</li>
        <li><strong>남은 포장을 챙깁니다</strong> — 원재료명·카카오 %·자일리톨 함량·총 내용량이 계산과 병원 판단에 모두 쓰입니다.</li>
        <li><strong>먹은 시각·양·몸무게를 확인해 계산해 봅니다</strong> — 기준을 넘었으면 바로 동물병원이나 24시 동물병원에 전화합니다.</li>
        <li><strong>집에서 억지로 토하게 하지 않습니다</strong> — 자일리톨은 Merck 반려인용 안내가 집에서 구토 유도를 권하지 않습니다. 구토 처치를 할지는 먹은 것·시간·증상을 듣고 수의사가 정하고, 초콜릿은 먹은 지 {CHOCO_EMESIS_H}시간 안이면 병원에서 구토 처치를 고려합니다.</li>
        <li><strong>기준 아래여도 지켜봅니다</strong> — 아래 표의 시간 동안 증상이 보이면 바로 병원에 갑니다.</li>
      </ol>
      <DataFigure n={3} title="음식별 증상이 나타나는 시간" source={<>자료: Merck Veterinary Manual 각 항목(카페인은 과라나 보충제 항목)</>}>
        <table>
          <thead>
            <tr><th scope="col">음식</th><th scope="col">첫 증상</th><th scope="col">늦게 오는 위험</th><th scope="col">바로 병원 기준</th></tr>
          </thead>
          <tbody>
            {FOODS.map(f => (
              <tr key={f.id}>
                <th scope="row">{FOOD_NAME[f.id]}</th>
                <td className="wrap">{FOOD_INFO[f.id].first}</td>
                <td className="wrap">{FOOD_INFO[f.id].late}</td>
                <td className="wrap">{FOOD_BASIS[f.id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataFigure>
      <Callout tone="warn" title="계산 결과가 '기준 아래'일 때">
        Merck의 기준값은 증상이 보고된 양이나 처치를 시작하는 양이라 그 아래라고 아무 일도 없다는 뜻은 아닙니다. 개마다 반응이 다르고 포장 표시와 실제 먹은 양이 다를 수 있으니,
        기준 아래여도 수의사와 상담하고 증상이 보이면 바로 병원에 가세요.
      </Callout>

      <Faq items={FAQ_LD} />

      <Disclaimer
        variant="medical"
        sources={[
          { label: 'Merck Veterinary Manual — 음식 위험(반려인용)', href: MERCK_URL.owner },
          { label: 'Merck Veterinary Manual — 초콜릿 중독', href: MERCK_URL.chocolate },
        ]}
      >
        이 계산기는 Merck 수의 매뉴얼의 기준값으로 위험 단계를 어림하는 <strong>참고용</strong>입니다. 진단이나 치료를 대신하지 않고, 개마다 반응이 다르며 제품마다 성분 양이 다릅니다.
        무언가를 먹었다면 결과와 상관없이 동물병원 수의사와 상담하고, 증상이 있으면 바로 24시 동물병원으로 가세요.
      </Disclaimer>

      <RelatedTools items={[
        { href: '/tools/health/pet', desc: '사람 나이·사료량·체중 평가' },
        { href: '/tools/health/pet-vaccine', desc: '종합백신·광견병 접종 날짜' },
        { href: '/tools/unit/converter', desc: '해외 포장의 온스·파운드를 g·kg으로' },
      ]} />
    </ToolPage>
  )
}
