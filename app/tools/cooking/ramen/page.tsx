import RamenClient from './RamenClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import QuickAnswer from '@/components/QuickAnswer'
import FoldTable from '@/components/FoldTable'
import {
  RAMEN_TYPES, formatTime, calcRamen, MULTI_RAMEN_ADJUSTMENT, TOPPINGS, NOODLE_TEXTURE, BROTH_STRENGTH,
  POT_SIZE_RECOMMENDATIONS, WHO_DAILY_SODIUM, KR_DAILY_VALUE, MEAL_KCAL, BAG_MULTI_PACK, POT_FILL_WARN,
  DRAIN_EXTRA_PER_PACK, type RamenType,
  ramenQuickAnswer,
} from './ramenUtils'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/cooking/ramen',
  title: '라면 물양 계산기 — 18종 제품별 물양·조리시간·칼로리·나트륨',
  description: '신라면·짜파게티·불닭·진짬뽕·열라면 등 한국 라면 18종 제품별 권장 물양·조리 시간·칼로리·나트륨(제조사 표기 기준). 개수·국물 농도·토핑까지 자동 보정.',
  keywords: [
    '라면 물양', '라면 물 ml', '라면 2개 물양', '라면 3개 물양', '라면 4개 물양',
    '신라면 물양', '진라면 물양', '안성탕면 물양', '너구리 물양', '진짬뽕 물양',
    '짜파게티 물양', '불닭볶음면 물양', '비빔면 물양', '컵라면 물양', '열라면 무파마탕면',
    '라면 끓이는 법', '라면 토핑', '라면 칼로리', '라면 나트륨',
    '신라면 칼로리', '짜파게티 칼로리', '불닭볶음면 칼로리', '라면 칼로리 비교', '라면 나트륨 순위',
  ],
})

/* 영양 정렬용(나트륨 내림차순) — 데이터(RAMEN_TYPES)에서 자동 생성 */
const RAMEN_BY_SODIUM = [...RAMEN_TYPES].sort((a, b) => b.sodium - a.sodium)

/* ── 가이드 표·예시·FAQ 숫자 — 도구의 calcRamen()·보정 데이터로 빌드 시 생성(손으로 치지 않는다) ── */
const byId = (id: string) => RAMEN_TYPES.find(r => r.id === id)!
const water = (ramenId: string, count: number, brothStrengthId = 'normal', toppings: string[] = []) =>
  calcRamen({ ramenId, count, brothStrengthId, textureId: 'normal', toppings })!.recommendedWater
const SHIN = byId('shin')
const JIN = byId('jin')
const JJAPA = byId('jjapaghetti')
const BULDAK = byId('buldak')
const BIBIM = byId('bibim')
const shinWater = (count: number) => water('shin', count)
const MULTI_ROWS = MULTI_RAMEN_ADJUSTMENT.map(m => ({ count: m.count, naive: SHIN.baseWater * m.count, rec: shinWater(m.count), mult: m.multiplier }))
const MULT2 = MULTI_RAMEN_ADJUSTMENT.find(m => m.count === 2)!.multiplier
const EX_INPUT = { ramenId: 'shin', count: 2, brothStrengthId: 'mild', textureId: 'firm', toppings: ['egg', 'rice-cake'] }
const EX = calcRamen(EX_INPUT)!
const JJA2 = calcRamen({ ramenId: 'jjapaghetti', count: 2, brothStrengthId: 'normal', textureId: 'normal', toppings: [] })!
const TEXTURE_COLS = ['shin', 'neoguri', 'jjapaghetti', 'bibim'].map(byId)
const fmtMl = (ml: number) => `${ml.toLocaleString('ko-KR')}ml`
const fmtDelta = (ml: number) => (ml > 0 ? `+${ml}ml` : ml < 0 ? `−${Math.abs(ml)}ml` : '0ml')
const spoons = (ml: number) => Math.round(ml / 15)
const topping = (id: string) => TOPPINGS.find(t => t.id === id)!
const broth = (id: string) => BROTH_STRENGTH.find(b => b.id === id)!
const texture = (id: string) => NOODLE_TEXTURE.find(t => t.id === id)!
const names = (list: RamenType[]) => list.map(r => r.short ?? r.name).join('·')

/* FAQ 1 — 2개 물양: 1개 물양별로 묶어 계산 */
const BROTHS = RAMEN_TYPES.filter(r => r.type === 'broth')
/** 2개 물양 예로 드는 1개 550ml 제품 — 물양이 바뀐 제품은 빠진다 */
const BROTH_550 = ['shin', 'ansung', 'neoguri', 'samyang'].map(byId).filter(r => r.type === 'broth' && r.baseWater === 550).slice(0, 3)
const BROTH_500 = BROTHS.filter(r => r.baseWater === 500)
const JIN_BAG_TWO = BAG_MULTI_PACK.jin?.[2]
const JIN_TWO = water('jin', 2)
/* FAQ 5·8 — 국물라면 나트륨 범위 */
const BROTH_SODIUM = { min: Math.min(...BROTHS.map(r => r.sodium)), max: Math.max(...BROTHS.map(r => r.sodium)) }
const pctWho = (mg: number) => Math.round(mg / WHO_DAILY_SODIUM * 100)
/* FAQ 9 — 신라면 2개 + 만두(+떡) */
const DUMPLING = topping('dumpling')
const RICE_CAKE = topping('rice-cake')
const SHIN2_RAW = SHIN.baseWater * MULT2
const SHIN2_DUMPLING = water('shin', 2, 'normal', ['dumpling'])
const SHIN2_DUMPLING_RICE = water('shin', 2, 'normal', ['dumpling', 'rice-cake'])
/* FAQ 10·냄비 표 — 권장 물양이 냄비 용량에서 차지하는 비율 */
const POT_FILLS = POT_SIZE_RECOMMENDATIONS.map(p => shinWater(p.count) / (p.liters * 1000) * 100)
const POT3 = POT_SIZE_RECOMMENDATIONS.find(p => p.count === 3)!
const POT4 = POT_SIZE_RECOMMENDATIONS.find(p => p.count === 4)!
const POT1 = POT_SIZE_RECOMMENDATIONS.find(p => p.count === 1)!
const FILL_LABEL = POT_FILL_WARN === 2 / 3 ? '3분의 2' : `${Math.round(POT_FILL_WARN * 100)}%`
/* 짜장·볶음 — 남길 물 */
const DRAIN_TYPES = RAMEN_TYPES.filter(r => (r.waterDrainMl ?? 0) > 0)
const DRAIN_KEEP = DRAIN_TYPES[0]?.waterDrainMl ?? 0
const DRAIN_CARDS = [
  { r: JJAPA, color: 'var(--cat-cooking-ink)', steps: [`${fmtMl(JJAPA.baseWater)}로 끓이기 (${formatTime(JJAPA.cookTime)})`, `면이 익으면 ${spoons(JJAPA.waterDrainMl ?? 0)}큰술(${fmtMl(JJAPA.waterDrainMl ?? 0)})만 남기고 따라냄`, '분말스프 + 올리브유 + 비비기'] },
  { r: BULDAK, color: 'var(--danger)', steps: [`${fmtMl(BULDAK.baseWater)}로 끓이기 (${formatTime(BULDAK.cookTime)})`, `${spoons(BULDAK.waterDrainMl ?? 0)}큰술 남기고 따라냄`, '액상소스 + 후레이크 + 김 비비기'] },
  { r: BIBIM, color: 'var(--success)', steps: [`${fmtMl(BIBIM.baseWater)}로 면만 익히기 (${formatTime(BIBIM.cookTime)})`, '물 전부 따라내고 찬물에 헹굼', '비빔장 + 비비기'] },
]
/* 익힘 보정 범위 */
const TEX_MIN = Math.min(...NOODLE_TEXTURE.map(t => t.timeDelta))
const TEX_MAX = Math.max(...NOODLE_TEXTURE.map(t => t.timeDelta))
/* 계산 예시 분해 */
const EX_RAW = SHIN.baseWater * MULT2
const EX_BROTH = broth(EX_INPUT.brothStrengthId).delta * EX_INPUT.count
const EX_SUM = EX_RAW + EX_BROTH + EX_INPUT.toppings.reduce((s, id) => s + topping(id).waterDelta, 0)
const EX_TEX = texture(EX_INPUT.textureId)
/* 칼로리 — 신라면 2개만으로 한 끼 기준의 몇 배 */
const SHIN2_KCAL = SHIN.kcal * 2

const FAQ_LD = [
  {
    q: '라면 2개 끓일 때 물양은 얼마가 적당한가요?',
    a: `1개 물양이 ${fmtMl(550)}인 국물라면(${names(BROTH_550)} 등)은 <strong>약 ${fmtMl(water(BROTH_550[0].id, 2))}</strong>, 1개 ${fmtMl(500)}인 ${names(BROTH_500)}은 약 ${fmtMl(JIN_TWO)}입니다${JIN_BAG_TWO === JIN_TWO ? `(진라면 봉지에도 2개 ${fmtMl(JIN_BAG_TWO)}로 적혀 있어요)` : ''}. 「${fmtMl(550)} × 2 = ${fmtMl(550 * 2)}」로 넣으면 싱거워지기 쉬워 본 도구는 단순 2배 대신 ${MULT2}배(도구 추정 배수)를 씁니다. 신라면 2개 기준으로 짜게(진하게) 먹으려면 약 ${fmtMl(water('shin', 2, 'strong'))}, 싱겁게는 약 ${fmtMl(water('shin', 2, 'mild'))}, 국물을 넉넉하게 하려면 약 ${fmtMl(water('shin', 2, 'extra-broth'))}입니다. 본 도구의 「물양 계산」 탭에서 자동 보정됩니다.`,
  },
  {
    q: '짜파게티 물양과 끓이는 법은?',
    a: `짜파게티 1개 기준 ${fmtMl(JJAPA.baseWater)}로 끓인 뒤(${formatTime(JJAPA.cookTime)}) 면이 익으면 물 ${spoons(JJAPA.waterDrainMl ?? 0)}큰술(약 ${fmtMl(JJAPA.waterDrainMl ?? 0)})만 남기고 따라냅니다. 그 후 분말스프 + 올리브유를 넣고 비벼서 완성. 2개일 때는 약 ${fmtMl(JJA2.recommendedWater)}로 끓인 뒤 ${fmtMl(JJA2.keepWaterMl ?? 0)}(${spoons(JJA2.keepWaterMl ?? 0)}큰술)를 남깁니다. 불닭볶음면(1개 ${fmtMl(BULDAK.baseWater)} · ${fmtMl(BULDAK.waterDrainMl ?? 0)} 남김)도 같은 방식이에요.`,
  },
  {
    q: '라면에 계란을 넣으면 물양을 늘려야 하나요?',
    a: `거의 영향 없어요. 계란은 물을 거의 흡수하지 않아 도구도 물양 보정을 ${fmtDelta(topping('egg').waterDelta)}로 둡니다. 풀어 넣으면 국물이 약간 묽어지고, 통째로(반숙) 넣으면 거의 영향이 없어요. 넣는 때는 「${topping('egg').timeAt}」. 본 도구는 토핑 ${TOPPINGS.length}종의 물양 보정을 국물라면에 자동으로 더합니다.`,
  },
  {
    q: '라면 봉지 권장량과 본 도구의 권장량이 다른 이유는?',
    a: `봉지는 1개 기준 표준 권장량입니다. 본 도구는 다음을 추가 반영: ① 다개수 보정 (단순 ×N 대신 도구 추정 배수), ② 국물 농도 (${BROTH_STRENGTH.length}단계, 국물라면만), ③ 토핑 영향 (${TOPPINGS.length}종, 국물라면만), ④ 면 익힘 정도 (${NOODLE_TEXTURE.length}단계). 농도·익힘의 「기본」이 봉지 권장량·봉지 표기 시간이고, 취향과 상황에 맞게 조정할 수 있습니다.`,
  },
  {
    q: '라면 매일 먹으면 건강에 어떤 영향이 있나요?',
    a: `국물라면 1봉의 나트륨은 제품 표기 기준 ${BROTH_SODIUM.min.toLocaleString('ko-KR')}~${BROTH_SODIUM.max.toLocaleString('ko-KR')}mg(신라면 ${SHIN.sodium.toLocaleString('ko-KR')}mg)으로, WHO 성인 권고량(하루 ${WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg 미만)의 ${pctWho(BROTH_SODIUM.min)}~${pctWho(BROTH_SODIUM.max)}%를 한 끼에 채웁니다. 매일 먹으면 ① 나트륨 과다 → 혈압 상승 위험, ② 튀긴 면의 포화지방 누적, ③ 단백질·채소·비타민 부족으로 식단이 한쪽으로 쏠리기 쉽습니다. 먹는다면 ① 횟수를 정해 두고, ② 계란·콩나물·대파처럼 단백질·채소 토핑을 더하고, ③ 국물을 남기고, ④ 그날 다른 끼니를 싱겁게 하는 것이 현실적인 방법입니다. 칼로리 관리는 BMR 계산기를 참고하세요.`,
  },
  {
    q: '비빔면 물양은 얼마인가요?',
    a: `팔도 비빔면 1개 기준 ${fmtMl(BIBIM.baseWater)}로 면만 끓이기(${formatTime(BIBIM.cookTime)}). 익은 면을 체에 받쳐 물 전부 따라내고 찬물(또는 얼음물)에 헹굼. 그 후 비빔장 + 비빔. 찬물 헹굼이 핵심 — 면이 쫄깃해지고 식감이 살아남.`,
  },
  {
    q: '컵라면 물양은 어떻게 정하나요?',
    a: `컵라면은 용기 안쪽에 표시된 「물 붓는 선」까지 끓는 물을 부으면 됩니다. 본 도구의 대표값은 ${RAMEN_TYPES.filter(r => r.type === 'cup').map((r, i) => `${'①②③④⑤'[i]} ${r.name} 약 ${fmtMl(r.baseWater)} / ${formatTime(r.cookTime)}`).join(', ')}이지만 제품마다 선 위치가 다르니 용기 표시가 우선입니다. 여러 컵이면 컵 수만큼 그대로 곱하면 되고(국물라면처럼 줄이지 않음), 토핑을 넣어도 물은 선까지만 붓습니다. 정수기 온수는 끓는 물보다 온도가 낮아 표시 시간에 면이 덜 익을 수 있으니 1분쯤 더 두세요.`,
  },
  {
    q: '라면 국물을 다 먹으면 나트륨이 얼마나 들어가나요?',
    a: `국물을 다 마시면 봉지에 표기된 나트륨(신라면 ${SHIN.sodium.toLocaleString('ko-KR')}mg)을 거의 그대로 먹는 셈입니다. 수프의 나트륨은 대부분 국물에 녹아 있고 면에 스며드는 양은 일부라서, <strong>국물을 남길수록 실제 섭취량이 크게 줄어듭니다</strong>. 면과 국물에 나뉘는 비율은 제품·물양·조리 시간에 따라 달라 정확한 값은 없지만, 국물을 절반만 먹어도 한 끼 나트륨을 수백 mg 줄일 수 있습니다. 수프를 처음부터 2/3만 넣고 「싱겁게」 농도로 끓이는 것도 같은 효과입니다.`,
  },
  {
    q: '라면 2개 + 만두를 끓이면 물양은?',
    a: `예: 신라면 2개(${fmtMl(SHIN2_RAW)}) + 만두 2개(${fmtDelta(DUMPLING.waterDelta)}) = ${fmtMl(SHIN2_RAW + DUMPLING.waterDelta)} → 10ml 단위로 반올림해 약 ${fmtMl(SHIN2_DUMPLING)}. 만두는 면보다 ${Math.abs(DUMPLING.timeOffsetSec) / 60}분 먼저 넣어야(냉동 만두는 속까지 익는 데 시간이 더 걸림) 면과 함께 다 익습니다. 떡 100g까지 추가하면 ${fmtDelta(RICE_CAKE.waterDelta)}로 약 ${fmtMl(SHIN2_DUMPLING_RICE)}. 토핑 물 보정은 국물라면에만 더하고, 본 도구의 「물양 계산」 탭에서 토핑을 고르면 자동 보정됩니다.`,
  },
  {
    q: '라면 3개 끓일 때 냄비 크기는?',
    a: `${POT3.diameter}cm(${POT3.liters.toFixed(1)}L) 깊은 양수냄비 권장. ${POT1.diameter}cm 라면냄비(${POT1.liters.toFixed(1)}L)로는 물 넘침 위험이 큽니다. 4개 이상은 ${POT4.diameter}cm(${POT4.liters.toFixed(1)}L) 또는 냄비 2개 분리 권장. 물이 많을수록 다시 끓어오르는 데 오래 걸려 면이 먼저 퍼지기 쉬우니 큰 냄비 + 강한 화력이 핵심입니다. 본 도구는 물이 권장 냄비 용량의 ${FILL_LABEL}를 넘으면 경고를 보여 줍니다.`,
  },
]

export default function RamenPage() {
  return (
    <ToolPage width={760} slug="/tools/cooking/ramen">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/cooking/ramen" />라면 물양 계산기
      </h1>
      <p className="tp-lead">
        라면 개수·국물 농도·토핑별 권장 물양과 시간. <strong style={{ color: 'var(--text)' }}>신라면·짜파게티·불닭·비빔면</strong> 전부.
      </p>
      <UpdatedMeta
        date="2026년 9월"
        basis={`물양·시간·영양은 제조사 봉지/용기 표기(1개) 기준, 개수·농도·토핑 보정은 도구 자체 추정값 · 나트륨 비교는 WHO 성인 권고(하루 ${WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg 미만) · 영양 %는 식약처 1일 영양성분 기준치`}
        sources={[
          { label: 'WHO Sodium reduction 팩트시트', href: 'https://www.who.int/news-room/fact-sheets/detail/sodium-reduction' },
          { label: '식약처 식품영양성분 데이터베이스', href: 'https://various.foodsafetykorea.go.kr/nutrient/' },
          { label: '국가법령정보센터 — 식품등의 표시기준(1일 영양성분 기준치)', href: 'https://www.law.go.kr/행정규칙/식품등의표시기준' },
        ]}
      />

      <RamenClient />

      <GuideDivider />
      <QuickAnswer {...ramenQuickAnswer()} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 제품별 물양·시간·영양 종합표 */}
        <div>
          <h2 className="g-h2">
            라면 종류별 물양·조리시간·칼로리·나트륨 (제품 표기 기준)
          </h2>
          <p className="g-p">
            한국 인기 라면 <strong style={{ color: 'var(--text)' }}>{RAMEN_TYPES.length}종</strong>의 1개(1봉/1용기) 기준 권장 물양·조리 시간과
            제조사 표기 영양정보입니다. 본 도구는 여기에 <strong style={{ color: 'var(--text)' }}>개수·국물 농도·토핑·면 익힘</strong>까지 자동 보정합니다.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 560 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>라면</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700, whiteSpace: 'nowrap' }}>물양</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>시간</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>칼로리</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--warning)', fontWeight: 500, whiteSpace: 'nowrap' }}>나트륨</th>
                  </tr>
                </thead>
                <tbody>
                  {RAMEN_TYPES.map((r, i) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {r.name} <span style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 13 }}>{r.brand}</span>
                      </td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {r.baseWater}ml{r.waterDrainMl ? '*' : ''}
                      </td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{formatTime(r.cookTime)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{r.kcal}kcal</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: r.sodium >= 1800 ? 'var(--danger)' : 'var(--warning)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{r.sodium.toLocaleString()}mg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <p className="g-note">
            * {names(DRAIN_TYPES)}은 끓인 뒤 물 {spoons(DRAIN_KEEP)}큰술(약 {fmtMl(DRAIN_KEEP)})만 남기고 따라냅니다. 영양정보는 제조사 봉지/용기 표기(1개) 기준이며 리뉴얼 시 달라질 수 있습니다.
          </p>
        </div>

        {/* 2. 다개수 보정 — 단순 ×N 안 되는 이유 */}
        <div>
          <h2 className="g-h2">
            라면 2개에 단순 ×2가 안 되는 이유
          </h2>
          <p className="g-p">
            봉지 표기(1개 {fmtMl(SHIN.baseWater)})를 개수만큼 곱해 「{fmtMl(SHIN.baseWater)} × 2 = {fmtMl(SHIN.baseWater * 2)}」를 넣으면 <strong style={{ color: 'var(--danger)' }}>국물이 싱거워지기 쉽습니다</strong>. 수프는 개수만큼 늘지만 물은 그보다 덜 늘려야 같은 농도가 되는 이유는 이렇습니다.
          </p>
          <ul className="g-list">
            <li>봉지 물양에는 끓는 동안 날아가는 물이 포함돼 있는데, 같은 냄비에서 비슷한 시간 끓이면 증발량은 개수만큼 두 배, 세 배로 늘지 않습니다.</li>
            <li>물이 많을수록 면을 넣은 뒤 다시 끓어오르는 데 오래 걸려 면이 먼저 퍼지기 쉽습니다 — 물을 덜 넣으면 이 시간도 줄어듭니다.</li>
            <li>그래서 계산기는 국물라면에 {MULTI_RAMEN_ADJUSTMENT.filter(m => m.count > 1).map(m => `${m.count}개 ${m.multiplier}배`).join(' · ')}의 배수를 씁니다. 이 배수는 제조사 공식 수치가 아닌 도구 자체의 추정값이므로, 제조사가 여러 개 조리 시 물양을 따로 안내하는 제품이라면 그 안내를 우선하세요. 넓고 얕은 냄비로 오래 끓이면 증발이 늘어나니 결과 범위(±5%)의 위쪽을 고르세요.</li>
          </ul>

          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>개수</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--danger)', fontWeight: 700 }}>단순 ×N (X)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>권장 (✓)</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>배수</th>
                </tr>
              </thead>
              <tbody>
                {MULTI_ROWS.map((row, i) => (
                  <tr key={row.count} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700 }}>{row.count}개</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--danger)', fontFamily: 'var(--font-sans)', textDecoration: row.count > 1 ? 'line-through' : 'none', opacity: 0.7 }}>{fmtMl(row.naive)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{fmtMl(row.rec)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{row.mult.toFixed(2)}배</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 신라면(1개 {fmtMl(SHIN.baseWater)}) 기준, 10ml 단위 반올림. 이 배수는 국물라면에만 씁니다 — 물을 따라내는 짜장·볶음·비빔면은 면 삶을 물이라 거의 개수만큼(2개째부터 {DRAIN_EXTRA_PER_PACK}배씩) 늘리고, 컵라면은 컵 수만큼 그대로 곱합니다.
            {JIN_BAG_TWO === JIN_TWO && <> 진라면은 봉지에 2개 물양({fmtMl(JIN_BAG_TWO)})이 따로 적혀 있는데, {fmtMl(JIN.baseWater)} × {MULT2}배와 같은 값입니다.</>}
          </p>
        </div>

        {/* 3. 짜장·볶음·비빔 */}
        <div>
          <h2 className="g-h2">
            짜파게티·불닭·비빔면 — 물 빼기 가이드
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {DRAIN_CARDS.map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: `1px solid color-mix(in srgb, ${s.color} 35%, transparent)`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 14, color: s.color, fontWeight: 700, marginBottom: 10, fontFamily: 'var(--font-sans)' }}>
                  {s.r.short ?? s.r.name}
                </p>
                <ol style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.85, paddingLeft: 20, margin: 0 }}>
                  {s.steps.map((step, j) => <li key={j}>{step}</li>)}
                </ol>
              </div>
            ))}
          </div>
        </div>

        {/* 4. 토핑 추가 시 보정 */}
        <div>
          <h2 className="g-h2">
            토핑 추가 시 물양 보정
          </h2>
          <p className="g-p">
            <strong>물양 보정 기준</strong> — 끓이는 동안 재료가 흡수·증발시키는 물을 더하거나 빼서 국물 농도를 유지합니다(국물라면만).
            전분류(떡·만두·면사리)는 물을 흡수하므로 <strong style={{ color: 'var(--warning)' }}>보충(+)</strong>, 순두부처럼 자체 수분이 많은 재료는
            <strong style={{ color: 'var(--cat-health)' }}> 차감(−)</strong>, 계란·치즈·대파처럼 물 흡수가 거의 없는 재료는 <strong>0</strong>입니다.
          </p>
          <p className="g-p">
            <strong>투입 타이밍 기준</strong> — 재료가 익는 데 필요한 시간을 면 투입 시점에 맞춰 환산했습니다.
            냉동 만두·떡은 면보다 <strong>먼저</strong>, 계란·치즈·대파는 풀어지지 않도록 <strong>나중에</strong> 넣습니다.
            (칼로리·단백질·나트륨 등 토핑 영양은 USDA·식약처 일반 평균으로 제품·분량에 따라 차이가 있습니다.)
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>토핑</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--warning)', fontWeight: 700 }}>물양 보정</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>칼로리</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>나트륨</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>투입 타이밍</th>
                  </tr>
                </thead>
                <tbody>
                  {TOPPINGS.map((t, i) => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{t.name}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--warning)', fontFamily: 'var(--font-sans)', fontWeight: 700, whiteSpace: 'nowrap' }}>{fmtDelta(t.waterDelta)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>+{t.kcal}kcal</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{t.sodium ? `+${t.sodium.toLocaleString()}mg` : '—'}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{t.timeAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <p className="g-note">
            ※ 본 도구의 「물양 계산」 탭에서 {TOPPINGS.length}종 토핑 자동 반영, 「토핑·시간」 탭에서 전체 영향 확인. 짜장·볶음·비빔면은 끓인 물을 따라내고, 컵라면은 물 붓는 선까지만 붓기 때문에 토핑 물양 보정을 하지 않습니다. 비빔면에 얹는 토핑은 헹군 면 위에 올리도록 안내합니다. 치즈·김치·햄·스팸은 나트륨을 크게 올리니 국물 농도를 「싱겁게」로 두는 편이 좋습니다.
          </p>
        </div>

        {/* 5. 면 익힘 시간 */}
        <div>
          <h2 className="g-h2">
            면 익힘 정도별 시간
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 600 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>익힘 정도</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500 }}>보정</th>
                  {TEXTURE_COLS.map(r => (
                    <th scope="col" key={r.id} style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>{r.name}</th>
                  ))}
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>설명</th>
                </tr>
              </thead>
              <tbody>
                {NOODLE_TEXTURE.map((t, i) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, whiteSpace: 'nowrap' }}>{t.name}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{t.timeDelta === 0 ? '봉지 표기' : `${t.timeDelta > 0 ? '+' : '−'}${Math.abs(t.timeDelta)}초`}</td>
                    {TEXTURE_COLS.map(r => (
                      <td key={r.id} style={{ padding: '10px 12px', textAlign: 'right', color: t.timeDelta === 0 ? 'var(--accent-ink)' : 'var(--text)', fontWeight: t.timeDelta === 0 ? 700 : 400, whiteSpace: 'nowrap' }}>{formatTime(Math.max(60, r.cookTime + t.timeDelta))}</td>
                    ))}
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{t.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            ※ 봉지 표기 시간에 익힘 보정을 더한 값입니다(최소 1분). 면을 건져 그릇에 옮기는 동안에도 뜨거운 국물 속에서 계속 익으므로, 꼬들한 면을 좋아하면 불을 끄자마자 바로 먹는 것이 보정값보다 중요합니다.
          </p>
        </div>

        {/* 6. 칼로리·나트륨 비교 (제품별 순위) */}
        <div>
          <h2 className="g-h2">
            라면 칼로리·나트륨 비교 (나트륨 많은 순)
          </h2>
          <p className="g-p">
            제조사 표기 기준 1봉/1용기 영양정보입니다. WHO는 성인 나트륨 섭취를 <strong>하루 {WHO_DAILY_SODIUM.toLocaleString('ko-KR')}mg 미만</strong>(소금 5g 미만)으로 권고하므로, 표에서 나트륨이 가장 많은 <strong style={{ color: 'var(--danger)' }}>제품({RAMEN_BY_SODIUM[0].short ?? RAMEN_BY_SODIUM[0].name} {RAMEN_BY_SODIUM[0].sodium.toLocaleString('ko-KR')}mg)은 한 봉지로 그 {pctWho(RAMEN_BY_SODIUM[0].sodium)}%</strong>를 채우는 셈입니다(식약처 영양성분 표시의 1일 기준치도 나트륨 {KR_DAILY_VALUE.sodium.toLocaleString('ko-KR')}mg).
            표의 &lsquo;WHO 대비&rsquo;는 표기 나트륨 ÷ {WHO_DAILY_SODIUM.toLocaleString()}mg이며, 국물라면은 국물을 남기는 만큼 실제 섭취량이 줄어듭니다.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 520 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>라면</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--warning)', fontWeight: 700, whiteSpace: 'nowrap' }}>나트륨</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>WHO 대비</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700, whiteSpace: 'nowrap' }}>칼로리</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>단백질</th>
                  </tr>
                </thead>
                <tbody>
                  {RAMEN_BY_SODIUM.map((r, i) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{r.name}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: r.sodium >= 1800 ? 'var(--danger)' : 'var(--warning)', fontFamily: 'var(--font-sans)', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.sodium.toLocaleString()}mg</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--muted)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{pctWho(r.sodium)}%</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{r.kcal}kcal</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--muted)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{r.protein}g</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <p className="g-note">
            짜장·볶음류(짜파게티·불닭)는 표기 나트륨이 국물라면보다 낮지만, 소스를 면에 전부 비벼 먹기 때문에 표기량을 거의 그대로 섭취합니다. 반대로 국물라면은 표기량이 높아도 국물을 남기면 실제 섭취가 줄어듭니다.
            신라면 2개만으로 {SHIN2_KCAL.toLocaleString('ko-KR')}kcal — 1일 기준치 {KR_DAILY_VALUE.kcal.toLocaleString('ko-KR')}kcal를 세 끼로 나눈 한 끼(약 {MEAL_KCAL}kcal)의 약 {(SHIN2_KCAL / MEAL_KCAL).toFixed(1)}배이고, 토핑을 더하면 더 늘어납니다. 정확한 값은 제품 포장이나 식약처 식품영양성분 데이터베이스에서 확인하세요.
          </p>
        </div>

        {/* 7. 냄비 크기 가이드 */}
        <div>
          <h2 className="g-h2">
            라면 개수별 냄비 크기 가이드
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>개수</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>권장 냄비</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>신라면 물양</th>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>설명</th>
                </tr>
              </thead>
              <tbody>
                {POT_SIZE_RECOMMENDATIONS.map(p => [`${p.count}개`, `${p.diameter}cm (${p.liters.toFixed(1)}L)`, p.desc, fmtMl(shinWater(p.count))]).map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700 }}>{row[0]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700, whiteSpace: 'nowrap' }}>{row[1]}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }}>{row[3]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            표의 냄비는 신라면 권장 물양이 냄비 용량의 약 {Math.round(Math.min(...POT_FILLS))}~{Math.round(Math.max(...POT_FILLS))}%가 되는 크기입니다. 라면은 끓어오를 때 거품이 크게 부풀고 면·토핑 부피가 더해지므로, 물이 용량의 {FILL_LABEL}를 넘는 냄비는 넘치기 쉽습니다(계산기도 이때 경고를 보여 줍니다). 4개 이상이면 냄비 두 개로 나눠 끓이는 편이 면 익힘도 고릅니다.
          </p>
        </div>

        {/* 7-1. 계산 방식 — calcRamen()으로 생성 */}
        <div>
          <h2 className="g-h2">물양·시간 계산 방식과 예시</h2>
          <p className="g-p">
            계산기는 제품별 1개 물양(봉지 표기)에서 출발해 네 단계로 보정합니다. ① <strong>개수</strong>: 국물라면은 위 표의 도구 추정 배수(2개 {MULT2}배 등), 물을 따라내는 라면은 1 + {DRAIN_EXTRA_PER_PACK} × (개수 − 1), 컵라면은 컵 수 그대로. ② <strong>국물 농도</strong>: 국물라면에만 1개당 {BROTH_STRENGTH.filter(b => b.delta !== 0).map(b => `${b.name} ${fmtDelta(b.delta)}`).join(' · ')}. ③ <strong>토핑</strong>: 위 표의 물양 보정을 합산(국물라면만). ④ 합계를 10ml 단위로 반올림하고 ±5%를 허용 범위로 보여줍니다.
            조리 시간은 봉지 표기 시간에 면 익힘 보정({TEX_MIN < 0 ? '−' : ''}{Math.abs(TEX_MIN)}초~+{TEX_MAX}초)만 더하고, 냄비 크기는 개수로 정합니다.
          </p>
          <p className="g-p">
            예를 들어 <strong>신라면 2개 · {broth(EX_INPUT.brothStrengthId).name} · {EX_TEX.name} · 떡 100g + 계란</strong>이면 {SHIN.baseWater} × {MULT2} = {fmtMl(EX_RAW)}에 {broth(EX_INPUT.brothStrengthId).name} {fmtDelta(EX_BROTH)}(2개), 떡 {fmtDelta(RICE_CAKE.waterDelta)}, 계란 {fmtDelta(topping('egg').waterDelta)}까지 더해 {fmtMl(EX_SUM)} → <strong>{fmtMl(EX.recommendedWater)}</strong>(범위 {fmtMl(EX.rangeMin)}~{fmtMl(EX.rangeMax)})이 나옵니다.
            시간은 {formatTime(SHIN.cookTime)} − {Math.abs(EX_TEX.timeDelta)}초 = <strong>{formatTime(EX.cookTimeSeconds)}</strong>이고, 떡은 면보다 {Math.abs(RICE_CAKE.timeOffsetSec) / 60}분 먼저, 계란은 불 끄기 {(topping('egg').beforeEndSec ?? 0) / 60}분 전에 넣으라는 타임라인이 함께 표시됩니다.
            영양은 라면 2개 표기값에 토핑을 더해 {EX.totalKcal.toLocaleString()}kcal · 나트륨 {EX.totalSodium.toLocaleString()}mg(WHO 권고의 {Math.round(EX.totalSodium / WHO_DAILY_SODIUM * 100)}%)으로, 국물을 다 마신다고 가정한 최대치입니다.
            짜파게티 2개는 {fmtMl(JJA2.recommendedWater)}로 끓인 뒤 물을 {fmtMl(JJA2.keepWaterMl ?? 0)}({spoons(JJA2.keepWaterMl ?? 0)}큰술)만 남기고 따라내라는 안내가 나옵니다.
          </p>
        </div>

        {/* 8. FAQ — accordion */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        <Disclaimer
          variant="default"
          related={[
            { href: '/tools/cooking/recipe', label: '레시피 비율 계산기' },
            { href: '/tools/cooking/microwave', label: '전자레인지 환산' },
            { href: '/tools/cooking/egg-timer', label: '계란 삶는 시간' },
          ]}
        >
          권장 물양·시간은 봉지 표기를 기준으로 한 일반 가이드예요. 제품이 리뉴얼되면 봉지 표기를 따르세요. 냄비 크기·재질, 화력, 취향에 따라 알맞은 양이 달라질 수 있고, 영양정보는 제조사 표기 기준이라 리뉴얼 때 바뀔 수 있습니다.
        </Disclaimer>

        <RelatedTools items={[
          { href: '/tools/cooking/recipe', desc: '인분 환산 + 단위 변환' },
          { href: '/tools/cooking/serving', desc: '쌀·고기·파스타 분량' },
          { href: '/tools/health/bmr', desc: '1일 권장 칼로리' },
          { href: '/tools/health/bmi', desc: '체질량 지수' },
          { href: '/tools/cooking/thawing', desc: '식품 안전 가이드' },
        ]} />

      </div>
    </ToolPage>
  )
}
