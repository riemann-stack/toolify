/* 분유 수유량 계산기 — 해설 문장의 출처는 lib/infantFeeding 머리 주석의 [A]~[G](2026-12-09에 원문을 읽고 옮김)
   ─ 몸무게 어림·스스로 양 조절·배부름 신호·비만·쪽쪽이·처음엔 원할 때마다 [A] / 배고픔 신호·위안 빨기·과식(젖병)·적게 주기·쉬어 가기·
     젖은 기저귀·성장 도표·이른둥이 일정 [B] / 하루 최대·과식 증상·진료가 필요한 때·평평한 스푼·간격·밤중 수유·20분·이유식 시기·우유 [C] /
     8~12개월 식단 [D] / 묽게 타기·물 먼저·끓인 물·보관·6개월 전 물 [E] / 이유식 초기 영양·첫 숟가락 [F] /
     표기대로 조유·위생·이유식 준비 신호·모유 섭취량·체중 증가 상담·배고픔 신호(모유 수유)·이른둥이 조제유 [G]
   ─ 숫자는 모두 lib·util 값을 보간한다(tests/formula-feeding.test.mts '손 글자'가 막는다). */
import FormulaFeedingClient from './FormulaFeedingClient'
import {
  STAGES, RULE_TEXT, ageTable, calcFeeding, fmtMl, fmtOz, ozMlText, rangeText, scoopPlan, stageById, weightRuleMl, weightTable,
} from './formulaFeedingUtils'
import {
  ML_PER_FL_OZ, KG_PER_LB, AAP_PAREN_ML_PER_OZ, FORMULA_DAILY_MAX_OZ, lbToKg, ozToMl,
  FIRST_DAYS_OZ, FIRST_WEEK_OZ, END_OF_FIRST_MONTH_OZ, NEWBORN_INTERVAL_H, NEWBORN_MIN_FEEDS, FORMULA_INTERVAL_H, CHECKER_INTERVALS,
  OWN_SCHEDULE_MONTHS, WAKE_AFTER_H, NEWBORN_NIGHT_FEEDS_MIN, NIGHT_FEED_DROP_MONTHS, NIGHT_FEED_DROP_LB, DAYTIME_GAP_MAX_H,
  NIGHT_FEEDS_GONE_BY_MONTHS, FEED_MAX_MINUTES, WET_DIAPERS_FIRST_DAYS, WET_DIAPERS_AFTER_DAYS, WET_DIAPERS_AFTER,
  CALL_NO_URINE_H, CALL_LITTLE_DRINK_H, PREP, SOLIDS_START_MONTHS, SOLIDS_NOT_PAST_MONTHS, KDCA_BREASTMILK_ML, MENU_8_TO_12, MAX_MONTHS,
} from '@/lib/infantFeeding'
import { todayStr } from '@/lib/date'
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
  path: '/tools/cooking/formula-feeding',
  title: '분유 수유량 계산기 — 몸무게·개월 수로 보는 하루 분유량과 1회 양',
  description: `아기 몸무게와 월령(생일·개월·주)을 넣으면 미국소아과학회(AAP) 안내로 하루 분유량 범위, 하루 수유 횟수로 나눈 1회 양, 월령별 수유 간격을 계산합니다. 하루 최대량(${FORMULA_DAILY_MAX_OZ}온스)과 분유통 표기로 보는 스푼 수까지.`,
  keywords: [
    '분유 수유량', '신생아 분유량', '분유량 계산기', '개월별 분유량', '분유 하루 최대량',
    '분유 수유 간격', '아기 분유 몇 ml', '몸무게별 분유량',
  ],
})

/* ── 빌드 때 계산 — 문장·표의 숫자도 계산기와 같은 함수에서 ── */
const kg1 = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
const hrs = (h: readonly [number, number]) => `${h[0]}~${h[1]}시간`
const pair = (p: readonly [number, number]) => `${p[0]}~${p[1]}`
const ozRange = (o: readonly [number, number]) => `${rangeText(o[0], o[1], fmtOz)}온스`
const mlRange = (r: readonly [number, number]) => rangeText(r[0], r[1])

const W1 = stageById('w1'), M2 = stageById('m2')
/** 첫 주 — 몸무게와 상관없이 1회 양 상한을 따른다(몸무게 값은 계산에 쓰이지 않는다) */
const EX_W1 = calcFeeding(3, W1, W1.defaultFeeds)
/** 5 kg · 2~3개월 · 기본 횟수 */
const EX_KG = 5
const EX = calcFeeding(EX_KG, M2, M2.defaultFeeds)
const EX_WEIGHT_ML = weightRuleMl(EX_KG)
/** 분유 스푼 예시 — 통 표기 '물 20 mL에 1스푼'은 설명용 예시 값(특정 제품 아님) */
const EX_SCOOP_ML = 20
const EX_SCOOP = scoopPlan(EX.perFeedMl, EX_SCOOP_ML)
const WT = weightTable([3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8], [8, 6])
const AGE_ROWS = ageTable()
const [EARLY, LATE] = CHECKER_INTERVALS
const LB_G = Math.round(lbToKg(1) * 1000)
/** 원문 괄호의 하루 최대 mL(1온스 ≈ 30 mL 어림) */
const AAP_ROUNDED_MAX_ML = FORMULA_DAILY_MAX_OZ * AAP_PAREN_ML_PER_OZ
const MENU_ML = fmtMl(ozToMl(MENU_8_TO_12.dailyOz))
/** 기본 횟수 근거가 같은 구간은 한 줄로 */
const FEED_GROUPS: { labels: string[]; feeds: number; basis: string }[] = []
for (const st of STAGES) {
  const last = FEED_GROUPS[FEED_GROUPS.length - 1]
  if (last && last.basis === st.feedsBasis && last.feeds === st.defaultFeeds) last.labels.push(st.label)
  else FEED_GROUPS.push({ labels: [st.label], feeds: st.defaultFeeds, basis: st.feedsBasis })
}
const scoopText = EX_SCOOP.options.map(o => `${o.scoops}스푼(물 ${o.waterMl.toLocaleString('ko-KR')} mL)`).join(' 또는 ')

const FAQ_LD = [
  {
    q: '신생아는 분유를 한 번에 몇 mL 먹나요?',
    a: `미국소아과학회(AAP)는 분유를 먹는 신생아가 <strong>첫 하루이틀은 1회 ${ozMlText(FIRST_DAYS_OZ)}만</strong> 먹기도 하고, 그 뒤 첫 주에는 1회 ${ozMlText(FIRST_WEEK_OZ)}를 넘지 않게 먹는다고 안내합니다. 첫 달 동안 조금씩 늘어 1개월 무렵에는 1회 ${ozMlText(END_OF_FIRST_MONTH_OZ)}가 됩니다. 간격은 ${hrs(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 ${NEWBORN_MIN_FEEDS}번입니다. 생후 2~6일 아기가 하루 ${EX_W1.feeds}번 먹는다면 하루 ${mlRange(EX_W1.dailyMl)} mL입니다.`,
  },
  {
    q: '몸무게 5 kg인 아기는 분유를 하루 얼마나 먹나요?',
    a: `AAP의 몸무게 어림(1파운드당 하루 ${RULE_TEXT.ozPerLb}온스 = 1 kg당 약 ${RULE_TEXT.mlPerKg} mL)으로는 하루 약 <strong>${fmtMl(EX_WEIGHT_ML)} mL</strong>입니다. 2~3개월 아기가 하루 ${EX.feeds}번 먹는다면 월령 어림(1회 ${ozRange(M2.perFeedOz)} × ${EX.feeds}번)과 함께 본 하루 범위는 ${mlRange(EX.dailyMl)} mL, 1회 ${mlRange(EX.perFeedMl)} mL입니다. 평균에서 나온 어림이라 아기가 보내는 배고픔·배부름 신호를 함께 보세요.`,
  },
  {
    q: '분유 하루 최대량은 얼마인가요?',
    a: `AAP는 24시간에 평균 약 <strong>${RULE_TEXT.maxOz}온스</strong>를 넘지 않게 먹이라고 안내합니다. 정의값(1 fl oz = ${ML_PER_FL_OZ} mL)으로 환산하면 약 ${RULE_TEXT.maxMl} mL입니다. 원문 괄호의 ${AAP_ROUNDED_MAX_ML} mL는 1온스를 ${AAP_PAREN_ML_PER_OZ} mL로 어림한 값이에요. 아기가 그보다 많이 필요해 보이면 이유식 시작을 의사와 상의하라는 것이 AAP 증상 안내입니다.`,
  },
  {
    q: '분유 수유 간격은 몇 시간인가요?',
    a: `분유를 먹는 신생아는 ${hrs(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 ${NEWBORN_MIN_FEEDS}번 먹고, 첫 달이 끝날 무렵에는 ${hrs(FORMULA_INTERVAL_H)}마다 비교적 규칙적으로 먹습니다. ${pair(NIGHT_FEED_DROP_MONTHS)}개월 사이에는 대부분 한밤중 수유가 필요 없어지고, ${NIGHT_FEEDS_GONE_BY_MONTHS}개월 무렵에는 대부분 밤중 수유를 끊습니다(AAP). 다만 AAP는 건강한 만삭아라면 시계보다 아기의 배고픔 신호를 먼저 보라고 합니다.`,
  },
  {
    q: '이유식을 시작하면 분유는 얼마나 줄이나요?',
    a: `AAP는 이유식을 시작해도 처음에는 영양의 대부분을 여전히 분유(모유)에서 얻는다고 설명합니다. 8~12개월 예시 식단은 분유를 하루 약 ${MENU_8_TO_12.dailyOz}온스(약 ${MENU_ML} mL) — 끼니·간식 ${MENU_8_TO_12.mealFeeds}번에 ${ozRange(MENU_8_TO_12.mealOz)}씩, 자기 전 ${ozRange(MENU_8_TO_12.bedtimeOz)}나 물 — 로 잡습니다. 주마다 얼마씩 줄이라는 표는 AAP·질병관리청 자료에 없고, 질병관리청은 정해진 양을 맞추기보다 아이의 식욕·성장·발달에 맞춰 천천히 늘려 가라고 안내합니다.`,
  },
  {
    q: '아기가 충분히 먹고 있는지 어떻게 알 수 있나요?',
    a: `AAP는 젖은 기저귀를 먼저 보라고 합니다. 생후 첫 며칠은 하루 ${pair(WET_DIAPERS_FIRST_DAYS)}개, 생후 ${pair(WET_DIAPERS_AFTER_DAYS)}일 뒤부터는 하루 적어도 ${pair(WET_DIAPERS_AFTER)}개입니다. 정기 검진에서 몸무게를 성장 도표에 찍어 건강한 백분위 범위를 따라가는지도 봅니다. ${CALL_NO_URINE_H}시간 넘게 소변이 없거나 ${CALL_LITTLE_DRINK_H}시간 넘게 거의 먹지 않으면 바로 진료를 받으라는 것이 AAP 증상 안내입니다.`,
  },
  {
    q: '분유를 조금 묽게 또는 진하게 타도 되나요?',
    a: '권하지 않습니다. 질병관리청은 분말 분유를 <strong>제품에 표기된 방법대로</strong> 타라고 안내하고, AAP는 물을 더 넣어 묽게 타면 영양이 줄어 성장·발달이 늦어질 수 있고 전해질 균형이 깨져 경련까지 생길 수 있다고 경고합니다. 의료진에게서 다른 지시를 받은 경우가 아니면 분유통 설명대로 타세요.',
  },
  {
    q: '이른둥이(조산아)도 이 계산기를 써도 되나요?',
    a: 'AAP는 이른둥이나 특정 질환이 있는 아기는 소아청소년과가 정해 주는 수유 일정을 따르는 것이 가장 좋다고 안내하고, 질병관리청도 예정일보다 일찍 태어난 아기·우유 알레르기·선천 질환이 있는 아기는 상황에 맞는 조제유가 필요할 수 있다고 설명합니다. 이 계산기는 건강한 만삭아의 평균 안내를 옮긴 것이라, 이런 경우에는 의료진의 수유 계획을 따르세요.',
  },
]

export default function FormulaFeedingPage() {
  return (
    <ToolPage width={760} slug="/tools/cooking/formula-feeding">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/cooking/formula-feeding" />분유 수유량 계산기
      </h1>
      <p className="tp-lead">
        아기 몸무게와 월령을 넣으면 <strong style={{ color: 'var(--text)' }}>하루 분유량 범위</strong>와 하루 수유 횟수로 나눈 1회 양, 그 시기의 수유 간격을 알려 드려요. 미국소아과학회(AAP) 안내를 mL로 정확히 환산했어요.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="미국소아과학회(AAP) HealthyChildren.org의 분유 수유 안내(몸무게당 하루 양·24시간 최대량·월령별 1회 양과 간격·8~12개월 예시 식단)를 정의값(미국 액량 온스·국제 파운드)으로 mL·kg 환산. 조유·이유식 시작 시기는 질병관리청 국가건강정보포털 「식이영양(영유아)」(2026-07-07 업데이트)과 대조"
        sources={[
          { label: 'AAP HealthyChildren.org — Amount and Schedule of Baby Formula Feedings (2022-05-16)', href: 'https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/Amount-and-Schedule-of-Formula-Feedings.aspx' },
          { label: 'AAP HealthyChildren.org — How Often and How Much Should Your Baby Eat? (2024-04-02)', href: 'https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/How-Often-and-How-Much-Should-Your-Baby-Eat.aspx' },
          { label: 'AAP HealthyChildren.org 증상 안내 — Bottle-Feeding (Formula) Questions', href: 'https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Bottle-Feeding+%28Formula%29+Questions' },
          { label: 'AAP HealthyChildren.org — Sample Menu for a Baby 8 to 12 Months Old (2025-06-18)', href: 'https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Sample-One-Day-Menu-for-an-8-to-12-Month-Old.aspx' },
          { label: 'AAP HealthyChildren.org — How to Safely Prepare Formula with Water (2026-02-25)', href: 'https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/how-to-safely-prepare-formula-with-water.aspx' },
          { label: 'AAP HealthyChildren.org — Starting Solid Foods (2026-06-23)', href: 'https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Starting-Solid-Foods.aspx' },
          { label: '질병관리청 국가건강정보포털 — 식이영양(영유아)', href: 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212' },
        ]}
      />

      <FormulaFeedingClient buildDate={todayStr()} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 몸무게 어림 */}
        <section>
          <h2 className="g-h2">몸무게로 보는 하루 수유량</h2>
          <p className="g-p">
            미국소아과학회(AAP)는 분유를 먹는 아기가 평균적으로 <strong>몸무게 1파운드(약 {LB_G} g)마다 하루 약 {RULE_TEXT.ozPerLb}온스</strong>를 먹는다고 안내합니다.
            미터법으로 바꾸면 <strong>몸무게 1 kg마다 하루 약 {RULE_TEXT.mlPerKg} mL</strong>입니다. 원문은 미국 단위로 적고 괄호에 1온스를 {AAP_PAREN_ML_PER_OZ} mL로 어림한 값을 붙였는데,
            이 계산기는 정의값(1 fl oz = {ML_PER_FL_OZ} mL, 1 lb = {KG_PER_LB} kg)으로 다시 환산해 계산하고 화면에는 1 mL 단위로 반올림해 보여 줍니다.
          </p>
          <p className="g-p">
            같은 글은 아기가 날마다 스스로 먹는 양을 조절하니 그만 먹겠다는 신호를 존중하라고 덧붙이고, 아기가 늘 이보다 많이 또는 적게 먹으려 하면 소아청소년과 의사와 상의하라고 합니다.
            아래 표는 몸무게 어림만 계산한 값이고, 하루 양의 위 끝은 하루 최대량({RULE_TEXT.maxOz}온스, 약 {RULE_TEXT.maxMl} mL)에서 끊었습니다.
          </p>
          <DataFigure n={1} title="몸무게별 하루 분유량 어림과 하루 횟수별 1회 양" unit="단위: mL"
            source={<>자료: AAP HealthyChildren.org 「Amount and Schedule of Baby Formula Feedings」(1파운드당 하루 {RULE_TEXT.ozPerLb}온스, 24시간 최대 {RULE_TEXT.maxOz}온스) — 정의값으로 환산한 Youtil 계산. &lsquo;하루 최대&rsquo;는 몸무게 어림(몸무게 × {RULE_TEXT.mlPerKgExact} mL)이 최대를 넘어 최대에서 끊은 줄</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">몸무게</th>
                  <th scope="col" className="r">하루 어림</th>
                  <th scope="col" className="r">1회(8번)</th>
                  <th scope="col" className="r">1회(6번)</th>
                </tr>
              </thead>
              <tbody>
                {WT.map(r => (
                  <tr key={r.kg}>
                    <th scope="row">{kg1(r.kg)} kg<small>{kg1(r.lb)} lb</small></th>
                    <td className="r">{fmtMl(r.daily)}{r.capped && <small>하루 최대</small>}</td>
                    <td className="r">{fmtMl(r.perFeed[0])}</td>
                    <td className="r">{fmtMl(r.perFeed[1])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            계산기의 하루 범위는 이 <strong>몸무게 어림</strong>과 <strong>월령 어림</strong>(그 월령의 1회 양 × 하루 횟수) 가운데 작은 쪽부터 큰 쪽까지입니다.
            예를 들어 몸무게 {kg1(EX_KG)} kg인 2~3개월 아기가 하루 {EX.feeds}번 먹으면 몸무게 어림은 {fmtMl(EX_WEIGHT_ML)} mL,
            월령 어림은 1회 {ozRange(M2.perFeedOz)} × {EX.feeds}번 = {mlRange(EX.ageMl)} mL입니다.
            {EX.capped ? ' 큰 쪽이 하루 최대를 넘어 그 자리에서 끊으면' : ' 두 어림을 이으면'} 하루 <strong>{mlRange(EX.dailyMl)} mL</strong>, 1회 {mlRange(EX.perFeedMl)} mL가 됩니다.
          </p>
          <p className="g-p">
            몸무게 어림은 몸무게가 {RULE_TEXT.capKg} kg({RULE_TEXT.capLb} lb)일 때 하루 최대량에 닿습니다. 생후 첫 주에는 AAP가 1회 {ozMlText(FIRST_WEEK_OZ)}를 넘지 않게 하라고 해서 이 어림을 쓰지 않고,
            8개월부터는 이유식과 함께 먹는 시기라 AAP 8~12개월 예시 식단의 양을 따릅니다.
          </p>
        </section>

        {/* 2. 월령별 1회 양·간격 */}
        <section>
          <h2 className="g-h2">월령별 1회 양·간격</h2>
          <p className="g-p">
            AAP의 분유 수유 안내 세 곳(수유량·일정 글, &lsquo;얼마나 자주, 얼마나 많이&rsquo; 글, 증상 안내)과 8~12개월 예시 식단에 나온 1회 양과 간격을 모았습니다.
            원문은 온스로 적혀 있고, 그 아래 mL는 정의값으로 환산한 값입니다.
          </p>
          <DataFigure n={2} title="월령별 분유 1회 양과 수유 간격(AAP)" unit="1회 양: 온스(mL 환산)"
            source={<>자료: AAP HealthyChildren.org 「Amount and Schedule of Baby Formula Feedings」(2022) · 「How Often and How Much Should Your Baby Eat?」(2024) · 증상 안내 「Bottle-Feeding (Formula) Questions」 · 「Sample Menu for a Baby 8 to 12 Months Old」(2025)</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">시기</th>
                  <th scope="col">1회 양</th>
                  <th scope="col">간격·횟수</th>
                </tr>
              </thead>
              <tbody>
                {AGE_ROWS.map(r => (
                  <tr key={r.when}>
                    <th scope="row">{r.when}</th>
                    <td className="wrap">{r.oz}<small>{r.ml}</small></td>
                    <td className="wrap">{r.rhythm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">
            간격은 시계보다 아기가 먼저입니다. AAP는 분유를 먹는 신생아도 처음에는 배고파할 때마다 먹이라고 하고, 건강한 만삭아라면 시계보다 아기의 배고픔 신호를 보라고 합니다.
            신생아는 {hrs(NEWBORN_INTERVAL_H)}마다, 24시간에 적어도 {NEWBORN_MIN_FEEDS}번 먹고 밤에도 대부분 적어도 {NEWBORN_NIGHT_FEEDS_MIN}번은 먹어야 합니다.
            처음 몇 주 동안 {hrs(WAKE_AFTER_H)} 넘게 자면서 수유를 거르면 깨워서 먹이라고 안내합니다.
          </p>
          <p className="g-p">
            첫 달이 끝날 무렵에는 {hrs(FORMULA_INTERVAL_H)}마다 비교적 규칙적으로 먹고, {pair(OWN_SCHEDULE_MONTHS)}개월이면 스스로 일정을 잡는 아기가 많습니다.
            {' '}{pair(NIGHT_FEED_DROP_MONTHS)}개월 사이, 또는 몸무게가 {NIGHT_FEED_DROP_LB} lb(약 {kg1(lbToKg(NIGHT_FEED_DROP_LB))} kg)를 넘으면 대부분 한밤중 수유가 필요 없어지고 낮 수유 간격이 {hrs(DAYTIME_GAP_MAX_H)}까지 벌어지기도 하며,
            {' '}{NIGHT_FEEDS_GONE_BY_MONTHS}개월 무렵에는 대부분 밤중 수유를 끊습니다. 증상 안내는 {EARLY.fromMonths}~{EARLY.toMonths}개월 {hrs(EARLY.hours)}, {LATE.fromMonths}~{LATE.toMonths}개월 {hrs(LATE.hours)}마다로 조금 더 촘촘하게 적고,
            한 번 먹는 데 {FEED_MAX_MINUTES}분을 넘기지 않게 하라고 합니다.
          </p>
          <p className="g-p">
            계산기는 이 값들로 월령을 {STAGES.length}개 구간으로 나눕니다. 구간마다 1회 양은 그 시기의 값부터 다음 기준점의 값까지로 잡았습니다.
          </p>
          <DataFigure n={3} title="계산기의 월령 구간 — 1회 양과 기본 횟수" unit="1회 양: 온스(mL 환산)"
            source={<>자료: 표 2의 AAP 값으로 Youtil 정리 — 몸무게 어림은 1파운드당 하루 {RULE_TEXT.ozPerLb}온스</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">구간</th>
                  <th scope="col">1회 양</th>
                  <th scope="col" className="r">기본 횟수</th>
                </tr>
              </thead>
              <tbody>
                {STAGES.map(st => (
                  <tr key={st.id}>
                    <th scope="row">{st.label}<small>{st.useWeightRule ? '몸무게 어림 함께' : '몸무게 어림 안 씀'}</small></th>
                    <td>{ozRange(st.perFeedOz)}<small>{rangeText(ozToMl(st.perFeedOz[0]), ozToMl(st.perFeedOz[1]))} mL</small></td>
                    <td className="r">{st.defaultFeeds}번</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p">하루 횟수의 기본값은 원문의 간격·횟수에서 정했고, 계산기에서 바꾸면 하루 범위가 그 횟수로 다시 나뉩니다.</p>
          <ul className="g-list">
            {FEED_GROUPS.map(g => (
              <li key={g.labels.join()}><strong>{g.labels.join(' · ')} — {g.feeds}번</strong>: {g.basis}</li>
            ))}
          </ul>
        </section>

        {/* 3. 하루 최대량 */}
        <section>
          <h2 className="g-h2">하루 최대량</h2>
          <p className="g-p">
            AAP는 분유를 <strong>24시간에 평균 약 {RULE_TEXT.maxOz}온스 넘게 먹이지 않도록</strong> 안내하고, 증상 안내도 하루 최대량을 {RULE_TEXT.maxOz}온스로 적습니다.
            정의값으로 환산하면 {RULE_TEXT.maxOz} × {ML_PER_FL_OZ} = {RULE_TEXT.maxMlExact} mL, 반올림해 약 <strong>{RULE_TEXT.maxMl} mL</strong>입니다.
            원문 괄호의 {AAP_ROUNDED_MAX_ML} mL는 1온스를 {AAP_PAREN_ML_PER_OZ} mL로 어림한 값이고 증상 안내의 &lsquo;1리터&rsquo;는 그보다 더 크게 어림한 값이라, 이 계산기는 환산값 {RULE_TEXT.maxMl} mL를 하루 범위의 위 끝으로 씁니다.
          </p>
          <p className="g-p">
            상한을 두는 이유도 원문에 있습니다. 증상 안내는 너무 많이 먹으면 구토·설사나 지나친 체중 증가가 생길 수 있다고 하고, AAP는 젖병 수유가 모유 수유보다 빠르고 힘이 덜 들어 과식하기 쉬우며
            아기가 배가 불러도 밀어내거나 손을 들어 알리지 않고 계속 빨 수 있다고 설명합니다. 그래서 <strong>조금 적게 주고, 더 원하면 더 주는 편이 낫다</strong>고 합니다.
            비만의 패턴이 영아기에 시작되기도 하니 과식시키지 않는 것이 중요하고, 빠는 욕구가 큰 아기는 수유 뒤에 쪽쪽이만 원할 수도 있다고 덧붙입니다.
          </p>
          <Callout tone="warn" title="하루 최대보다 많이 먹으려 한다면">
            AAP 증상 안내는 아기가 하루 {RULE_TEXT.maxOz}온스보다 많이 필요해 보이면 의사와 이유식 시작을 상의하라고 합니다. 배가 불러도 늘 더 먹으려 하는 것 같다면 소아청소년과에 문의하세요.
          </Callout>
        </section>

        {/* 4. 배고픔·배부름 신호 */}
        <section>
          <h2 className="g-h2">배고픔·배부름 신호와 잘 먹고 있다는 표시</h2>
          <p className="g-p">
            AAP는 울음이 <strong>배고픔의 늦은 신호</strong>라고 설명합니다. 울기 시작하면 진정해서 먹기 어려울 수 있으니 그 전에 나오는 신호를 보라는 것입니다.
          </p>
          <ul className="g-list">
            <li><strong>배고픔</strong> — 입술을 핥거나 혀를 내밀고, 입과 턱을 움직이거나 고개를 돌려 젖을 찾고, 손을 입으로 자꾸 가져가고, 입을 벌리고, 보채고, 주변의 무엇이든 빨려고 합니다.</li>
            <li><strong>배부름</strong> — 먹는 도중 꼼지락거리거나 쉽게 한눈을 팔면 다 먹은 것이고, 먹다 멈추거나 흥미를 잃으면 그만 먹입니다. 병을 다 비우고도 계속 입맛을 다시면 더 먹고 싶을 수 있습니다.</li>
            <li><strong>울거나 빤다고 늘 배고픈 것은 아닙니다</strong> — 아기는 위안을 얻으려고도 빨고, 안아 주거나 기저귀를 갈아 주면 될 때도 있습니다.</li>
          </ul>
          <p className="g-p">
            질병관리청 국가건강정보포털도 모유 수유에서 배고프다는 신호로 입과 혀의 움직임, 젖 찾기, 손 빨기를 듭니다. AAP는 먹이는 중간에 잠깐 쉬어 가면 아기가 배부름을 알아차릴 틈이 생긴다고 덧붙입니다.
          </p>
          <p className="g-p">
            <strong>잘 먹고 있는지</strong>는 기저귀와 성장 곡선으로 봅니다. AAP는 생후 첫 며칠은 젖은 기저귀가 하루 {pair(WET_DIAPERS_FIRST_DAYS)}개, 생후 {pair(WET_DIAPERS_AFTER_DAYS)}일 뒤부터는 하루 적어도 {pair(WET_DIAPERS_AFTER)}개여야 한다고 안내합니다.
            정기 검진에서 몸무게를 성장 도표에 찍어 건강한 백분위 범위를 따라가면 대체로 알맞게 먹고 있다는 뜻입니다.
          </p>
          <Callout tone="warn" title="이럴 때는 진료를 받으세요(AAP 증상 안내)">
            <ul className="g-list">
              <li>깨워도 깨지 않거나 움직이지 않고 몹시 처질 때 — 응급(119)</li>
              <li>소변이 {CALL_NO_URINE_H}시간 넘게 없거나 진하고, 입이 아주 마르고 눈물이 없을 때(탈수 의심) — 바로 진료</li>
              <li>{CALL_LITTLE_DRINK_H}시간 넘게 먹지 않거나 아주 조금만 먹을 때, 생후 1개월 전 아기가 조금이라도 평소와 달라 보일 때 — 바로 진료</li>
              <li>몸무게가 잘 늘지 않는 것 같을 때 — 24시간 안에 진료 문의</li>
            </ul>
            질병관리청도 체중이 잘 늘지 않거나 평소보다 잘 먹지 못하면 의료진과 상담하라고 안내합니다.
          </Callout>
        </section>

        {/* 5. 이유식 시작 후 */}
        <section>
          <h2 className="g-h2">이유식 시작 후 달라지는 양</h2>
          <p className="g-p">
            AAP 증상 안내는 분유를 먹는 아기의 이유식을 <strong>생후 {SOLIDS_START_MONTHS}개월 무렵</strong> 시작하고 {SOLIDS_NOT_PAST_MONTHS}개월 넘게 미루지 말라고 합니다.
            질병관리청도 보통 생후 약 {SOLIDS_START_MONTHS}개월에 아이의 발달 준비 상태를 보고 시작한다고 안내합니다. 음식을 뱉지 않고 삼키고, 도움을 받아 앉고, 고개를 가눌 수 있을 때가 그 신호입니다.
          </p>
          <p className="g-p">
            처음부터 분유가 크게 줄지는 않습니다. AAP는 이유식을 시작해도 처음에는 <strong>영양의 대부분을 여전히 분유(모유)에서 얻는다</strong>고 설명하고, 첫 이유식은 분유를 조금 먹인 뒤 반 숟가락씩 주고 분유로 마무리하면
            아기가 너무 배고파 짜증 내지 않는다고 권합니다. 8~12개월 예시 식단은 하루 {pair(MENU_8_TO_12.kcalPerDay)} kcal 가운데 {pair(MENU_8_TO_12.kcalFromMilk)} kcal를 분유(모유)로 채워
            <strong> 하루 약 {MENU_8_TO_12.dailyOz}온스(약 {MENU_ML} mL)</strong>를 먹습니다. 아침·첫 간식·점심·저녁에 {ozRange(MENU_8_TO_12.mealOz)}씩, 자기 전에 {ozRange(MENU_8_TO_12.bedtimeOz)}나 물이고,
            자기 전에 분유를 먹였으면 물을 먹이거나 이를 닦아 줍니다.
          </p>
          <p className="g-p">
            질병관리청 자료는 영아의 영양소 섭취기준을 0~5개월은 모유로 먹는 양(평균 {KDCA_BREASTMILK_ML.m0to5} mL)이면 충분하다고 보고, 6~11개월은 모유 섭취(평균 {KDCA_BREASTMILK_ML.m6to11} mL)와 이유 보충식을 함께 고려한다고 설명합니다.
            분유의 목표량이 아니라 모유로 먹는 양의 평균이지만, 두 자료 모두 이유식을 먹는 시기의 젖·분유 양을 그 전보다 적게 잡습니다.
            같은 자료는 이유식의 양과 횟수가 아이마다 다를 수 있어 정해진 양을 꼭 맞추기보다 아이의 식욕·성장 상태·발달 단계에 맞춰 천천히 늘려 가라고 안내합니다.
          </p>
          <p className="g-p">
            물과 우유에도 시기가 있습니다. AAP는 생후 {PREP.noExtraWaterUnderMonths}개월까지는 소아청소년과 의사가 따로 권하지 않는 한 분유·모유 외에 물이나 주스가 필요 없다고 하고,
            우유는 {MAX_MONTHS}개월 전에는 주지 말라고 합니다. 이 계산기가 돌 전까지만 계산하는 이유입니다.
          </p>
        </section>

        {/* 6. 분유 타는 법 */}
        <section>
          <h2 className="g-h2">분유 타는 법·계량 주의</h2>
          <p className="g-p">
            질병관리청은 분말 분유를 <strong>제품에 표기된 방법에 따라</strong> 물에 타서 만들라고 안내합니다. 젖병·젖꼭지는 철저히 씻어 말리고, 손과 준비하는 곳을 깨끗이 하며,
            깨끗한 물을 끓인 뒤 알맞게 식혀 쓰고, 탄 분유는 바로 먹이고 남은 것은 다시 쓰지 않습니다. AAP의 조유 안내는 여기에 아래 내용을 더합니다.
          </p>
          <ul className="g-list">
            <li><strong>물을 더 넣지 않기</strong> — 분유를 물로 묽게 타면 아기가 받는 영양이 줄어 성장·발달이 늦어질 수 있고, 칼슘·나트륨·칼륨 같은 전해질 균형이 깨져 경련까지 생길 수 있습니다. 증상 안내도 스푼은 평평하게 깎아 재고 물을 더 넣지 말라고 합니다. 특별한 건강 문제로 다른 지시를 받은 경우가 아니면 제조사 설명대로 탑니다.</li>
            <li><strong>물 먼저, 가루는 나중</strong> — 젖병에 물을 먼저 담고 가루를 넣습니다.</li>
            <li><strong>끓인 물</strong> — 생후 {PREP.boilUnderMonths}개월 미만, 이른둥이, 면역이 약한 아기는 끓인 물을 쓰고, 끓인 뒤 약 {PREP.coolMinutes}분 식혀 깨끗한 젖병에 담습니다. 먹이기 전에는 손목 안쪽에 몇 방울 떨어뜨려 뜨겁지 않은지 봅니다.</li>
            <li><strong>보관</strong> — 먹이기 시작한 분유는 {PREP.discardAfterFeedH}시간 안에 버리고, 먹이지 않은 분유는 냉장고에서 {PREP.fridgeUnfedH}시간까지 둘 수 있습니다.</li>
          </ul>
          <p className="g-p">
            계산기의 <strong>분유 스푼 수</strong>는 결과의 1회 양을 물 양으로 놓고, 분유통에 적힌 &lsquo;물 ○mL에 1스푼&rsquo;으로 나눈 값입니다. 반 스푼은 만들지 않고 1회 양 범위 안에 드는 온 스푼(없으면 범위 양옆의 가장 가까운 양)과
            그때의 물 양을 보여 줍니다. 예를 들어 1회 {mlRange(EX.perFeedMl)} mL에 통 표기가 &lsquo;물 {EX_SCOOP_ML} mL에 1스푼&rsquo;(설명용 예시 값)이라면 {scoopText}입니다.
            표기는 제품마다 다르니 지금 먹이는 분유통의 값을 넣고, 물과 가루의 비율은 바꾸지 마세요. 1회 양을 물 양으로 놓고 셈하므로 가루를 녹인 완성량은 이보다 조금 많을 수 있습니다.
          </p>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="medical"
            sources={[
              { label: 'AAP HealthyChildren.org — Amount and Schedule of Baby Formula Feedings', href: 'https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/Amount-and-Schedule-of-Formula-Feedings.aspx' },
              { label: 'AAP HealthyChildren.org 증상 안내 — Bottle-Feeding (Formula) Questions', href: 'https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Bottle-Feeding+%28Formula%29+Questions' },
              { label: '질병관리청 국가건강정보포털 — 식이영양(영유아)', href: 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212' },
            ]}
          >
            이 계산기의 양은 AAP가 밝힌 평균·어림 값(몸무게당 하루 양, 월령별 1회 양, 하루 최대량)으로 만든 범위이며, 아기마다 또 날마다 먹는 양은 다릅니다.
            이른둥이, 질환이 있는 아기, 특수 조제유를 먹는 아기는 소아청소년과의 수유 계획을 따르고, 체중이 잘 늘지 않거나 평소보다 잘 먹지 못하면 의료진과 상담하세요.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/cooking/baby-porridge', desc: '이유식 배죽 물양과 월령별 한 끼 양' },
          { href: '/tools/health/child-height', desc: '부모 키로 보는 아이의 예상 키' },
          { href: '/tools/life/unit-price', desc: '분유·기저귀를 1g·1개당 단가로 비교' },
          { href: '/tools/health/pregnancy', desc: '임신 주수와 출산 준비 타임라인' },
        ]} />
      </div>
    </ToolPage>
  )
}
