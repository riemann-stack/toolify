import Link from 'next/link'
import LightingClient from './LightingClient'
import {
  PYUNG_TO_M2, LED_LM_PER_W, FLUO_LM_PER_W, HALOGEN_LM_PER_W, CEILING_BASE_M, CEILING_STEP_PER_M,
  INTENSITY, LIGHTING_TYPE, type LightingTypeId, neededLumens, lightCountFor, DEFAULT_LUMEN_PER_LIGHT,
  SPACE_TYPES, spaceById, colorTempGroups, colorTempTone, INCANDESCENT_EQUIV, quickRefRows, wattsForLumens,
  lightingQuickAnswer,
} from './lightingUtils'
import { KEPCO_RATES_SOURCE_URL } from '@/lib/krElectricityRates'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import QuickAnswer from '@/components/QuickAnswer'
import FoldTable from '@/components/FoldTable'
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Callout from '@/components/Callout'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/interior/lighting',
  title: '조명 밝기 계산기 — 방 면적 루멘·조명 개수·W↔lm 환산',
  description: '방 바닥 면적과 공간 용도로 필요한 루멘과 조명 개수를 계산합니다(공간별 lux는 계산기 가정값). W↔lm 환산(백열전구는 미국 에너지부 등가표), LED·형광등·백열등 밝기 비교, 색온도(K) 가이드까지 침실·거실·주방 조명 고르기를 돕습니다.',
  keywords: ['조명밝기계산기', '방조명루멘', '거실조명개수', 'W루멘환산', '조명개수계산', 'LED루멘', '색온도가이드', '루멘계산'],
})

/* 가이드 수치는 계산기와 같은 식·상수(./lightingUtils)로 빌드 때 계산한다 — 계산기 결과와 늘 같게
   필요 루멘 = 면적 × lux × 밝기 × 천장 보정 × 방식 (모두 계산기 가정값, 조명률·보수율 1) */
const n0 = (v: number) => Math.round(v).toLocaleString('ko-KR')
const n50 = (v: number) => (Math.round(v / 50) * 50).toLocaleString('ko-KR')
const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('ko-KR')
const factorText = (v: number) => String(Number(v.toFixed(3)))

const LIVING = spaceById('livingRoom')
const BED = spaceById('bedroom')

/* 계산기 기본값: 15평 거실 · 1개 1,500 lm */
const BASE_AREA = 15 * PYUNG_TO_M2
const PER_LIGHT = DEFAULT_LUMEN_PER_LIGHT
const FACTOR_ROWS: { label: string; h: number; type: LightingTypeId }[] = [
  { label: `천장 ${CEILING_BASE_M}m · 직접 조명 (기본)`, h: CEILING_BASE_M, type: 'direct' },
  { label: '천장 2.7m · 직접 조명', h: 2.7, type: 'direct' },
  { label: '천장 3.0m · 직접 조명', h: 3.0, type: 'direct' },
  { label: `천장 ${CEILING_BASE_M}m · 직접+간접 혼합`, h: CEILING_BASE_M, type: 'mixed' },
  { label: `천장 ${CEILING_BASE_M}m · 간접 조명만`, h: CEILING_BASE_M, type: 'indirect' },
]

/* 해설 예시 — 거실 16.5㎡ */
const EX_AREA = 16.5
const EX_LM = neededLumens(EX_AREA, LIVING.lux, CEILING_BASE_M, 'direct')
const EX_COUNT = lightCountFor(EX_LM, PER_LIGHT)

/* 형광등 방등 → LED 교체 (루멘을 맞추는 방식)
   FPL(콤팩트 장형)은 주요 제조사 데이터시트의 램프 정격 광속(주백색 840: 36W 2,900 lm · 55W 4,800 lm),
   원형은 제품 편차가 커서 계산기 형광등 평균 효율(65 lm/W)로 잡는다 */
const FPL36_LM = 2900
const FPL55_LM = 4800
const FLUO_ROWS = [
  { s: 'FPL 36W 1등', lm: FPL36_LM, u: '작은방·서재' },
  { s: 'FPL 36W 2등', lm: FPL36_LM * 2, u: '중간방' },
  { s: 'FPL 55W 1등', lm: FPL55_LM, u: '중간방' },
  { s: 'FPL 55W 2등', lm: FPL55_LM * 2, u: '거실·큰방' },
  { s: '원형 형광등 32W', lm: 32 * FLUO_LM_PER_W, u: '주방·복도' },
]

const AREA_5P = 5 * PYUNG_TO_M2
const AREA_10P = 10 * PYUNG_TO_M2
const LM_5P = neededLumens(AREA_5P, LIVING.lux, CEILING_BASE_M, 'direct')
const LM_10P = neededLumens(AREA_10P, LIVING.lux, CEILING_BASE_M, 'direct')
const LM_5P_INDIRECT = neededLumens(AREA_5P, LIVING.lux, CEILING_BASE_M, 'indirect')

/* 백열 60W = DOE 등가표 800 lm → 계산기 LED 효율로 W, 같은 시간 켤 때 전력 감소율 */
const INC60_LM = INCANDESCENT_EQUIV.find(p => p.w === 60)!.lm
const LED_FOR_60 = wattsForLumens('led', INC60_LM)
const SAVE_60 = (1 - LED_FOR_60 / 60) * 100
const QUICK = quickRefRows()
const SAVES = QUICK.map(r => (1 - r.led / r.inc) * 100)
const SAVE_MIN = Math.floor(Math.min(...SAVES))
const SAVE_MAX = Math.ceil(Math.max(...SAVES))

const CT_GROUPS = colorTempGroups()

const FAQ_LD = [
              {
                q: '거실에는 몇 와트 LED 조명이 필요한가요?',
                a: `거실 면적과 천장 높이에 따라 다릅니다. 계산기 기본값(거실 ${LIVING.lux} lux, 천장 ${CEILING_BASE_M}m, 직접 조명)으로 계산하면 <strong>5평(${n1(AREA_5P)}㎡) 거실은 약 ${n50(LM_5P)} lm → LED(${LED_LM_PER_W} lm/W) 약 ${Math.round(LM_5P / LED_LM_PER_W)}W</strong>, 10평(${n1(AREA_10P)}㎡) 거실은 약 ${n50(LM_10P)} lm → 약 ${Math.round(LM_10P / LED_LM_PER_W)}W입니다. 여기서 평수는 아파트 평형이 아니라 조명을 달 거실 바닥의 넓이입니다. 거실등 하나로 채우기보다 메인 조명 + 보조 조명으로 나누는 것이 눈부심이 적습니다. 거실 ${LIVING.lux} lux(범위 ${LIVING.luxMin}~${LIVING.luxMax} lux)는 표준 원문 값이 아니라 이 계산기의 가정값이고, 제품의 실제 효율(lm/W)이 다르면 와트도 달라지니 포장의 루멘 값을 기준으로 고르세요.`,
              },
              {
                q: '백열전구 60W는 LED 몇 W와 같은 밝기인가요?',
                a: `미국 에너지부의 백열 등가표에서 백열전구 60W는 약 <strong>${INC60_LM.toLocaleString('ko-KR')} 루멘</strong>입니다. 이 계산기의 LED 평균 효율(${LED_LM_PER_W} lm/W)로 나누면 LED 약 <strong>${n1(LED_FOR_60)}W</strong>이고, 같은 시간 켜면 소비 전력이 약 <strong>${Math.round(SAVE_60)}%</strong> 줄어듭니다. 실제 LED 효율은 제품마다 다르니 W보다 포장의 루멘(lm)이 ${INC60_LM.toLocaleString('ko-KR')} 안팎인 제품을 고르세요.`,
              },
              {
                q: '침실은 왜 거실보다 낮은 lux로 계산하나요?',
                a: `침실은 책 읽기·작업보다 휴식과 잠자리 준비에 쓰는 공간이라 이 계산기는 거실(${LIVING.lux} lux)의 절반인 <strong>${BED.lux} lux</strong>(범위 ${BED.luxMin}~${BED.luxMax} lux)를 가정값으로 둡니다. 침대에서 책을 읽는다면 방 전체를 밝히기보다 독서등을 따로 두는 편이 전기를 덜 씁니다. 색온도는 낮은 K(<strong>${BED.kMin}~${BED.kMax}K</strong>, ${colorTempTone(BED.kMin, BED.kMax)})를 추천값으로 둡니다.`,
              },
              {
                q: '색온도 3000K, 4000K, 6500K 중 어떤 걸 선택해야 하나요?',
                a: `공간 용도에 따라 K 값으로 고릅니다. 이 계산기의 추천값은 다음과 같습니다.<br/>${CT_GROUPS.map(g => `• <strong>${g.kMin}~${g.kMax}K</strong>(${colorTempTone(g.kMin, g.kMax)}): ${g.spaces.join('·')}`).join('<br/>')}<br/>포장에 붙는 「전구색·주백색·주광색」 같은 이름은 회사마다 가리키는 K 값이 달라, 이름보다 K 숫자로 비교하는 편이 정확합니다. 색온도 조절형 LED를 쓰면 시간대별로 바꿀 수 있습니다.`,
              },
              {
                q: '간접 조명은 메인 조명보다 더 밝게 해야 하나요?',
                a: `네. <strong>간접 조명은 빛을 벽이나 천장에 한 번 반사시켜 쓰므로</strong> 같은 밝기에 더 많은 루멘이 듭니다. 얼마나 더 필요한지는 벽·천장 색과 기구에 따라 크게 달라 하나로 정할 수 없어, 이 계산기는 간접만 쓰면 <strong>×${LIGHTING_TYPE.indirect.factor}</strong>, 직접+간접 혼합은 <strong>×${LIGHTING_TYPE.mixed.factor}</strong>를 곱하는 가정값을 씁니다. 예를 들어 5평 거실(약 ${n50(LM_5P)} lm)을 간접 조명만으로 밝히면 약 <strong>${n50(LM_5P_INDIRECT)} lm</strong>으로 계산됩니다. 메인(직접) + 보조(간접)로 섞으면 고른 밝기와 분위기를 함께 얻기 쉽습니다.`,
              },
            ]

export default function LightingPage() {
  return (
    <ToolPage width={760} slug="/tools/interior/lighting">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/interior/lighting" />조명 밝기 계산기
      </h1>
      <p className="tp-lead">
        공간별 <strong style={{ color: 'var(--text)' }}>필요 루멘과 조명 개수</strong> + W↔lm 환산과 색온도 가이드.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="공간별 lux·보정 계수 = 계산기 가정값(표준 원문 값 아님) · LED 평균 100 lm/W · 형광등 평균 65 lm/W · 백열전구 W↔lm = 미국 에너지부 등가표(40W 450 · 60W 800 · 75W 1,100 · 100W 1,600 lm) · FPL 램프 광속 = 제조사 데이터시트 주백색 840 값"
        sources={[
          { label: '미국 에너지부 — 루멘과 밝기 표시(백열 W 환산)', href: 'https://www.energy.gov/energysaver/lumens-and-lighting-facts-label' },
          { label: '한국전력 — 주택용 전기요금표', href: KEPCO_RATES_SOURCE_URL },
        ]}
      />

      <LightingClient />

      <GuideDivider />
      <QuickAnswer {...lightingQuickAnswer()} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 핵심 공식 ── */}
        <div>
          <h2 className="g-h2">
            조명 밝기 핵심 공식
          </h2>
          <div style={{
            background: 'var(--bg2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-m)',
            padding: '18px 20px',
            fontFamily: 'var(--font-mono)',
            fontSize: '13px',
            color: 'var(--text)',
            lineHeight: 2.1,
          }}>
            <div><span style={{ color: 'var(--muted)' }}>필요 총 루멘</span> = 면적(㎡) × 계산 lux × 보정 계수</div>
            <div><span style={{ color: 'var(--muted)' }}>필요 조명 개수</span> = 필요 총 루멘 ÷ 1개당 루멘</div>
            <div style={{ paddingLeft: 20, fontSize: 13, color: 'var(--muted)' }}>※ 1 lux = 1 lumen / ㎡ (단위 면적당 빛의 양)</div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            계산기의 보정 계수는 세 가지를 곱한 값이고, 셋 다 표준이나 문헌 값이 아니라 이 계산기의 어림 가정값입니다. <strong>밝기</strong>(어둡게 {INTENSITY.dim.factor} · 표준 {INTENSITY.standard.factor.toFixed(1)} · 밝게 {INTENSITY.bright.factor}), <strong>천장 높이</strong>({CEILING_BASE_M}m를 넘는 1m마다 +{Math.round(CEILING_STEP_PER_M * 100)}%, {CEILING_BASE_M}m 이하는 1.0), <strong>조명 방식</strong>(직접 {LIGHTING_TYPE.direct.factor.toFixed(1)} · 직접+간접 혼합 {LIGHTING_TYPE.mixed.factor} · 간접만 {LIGHTING_TYPE.indirect.factor})입니다. 조명 개수는 필요 루멘을 조명 1개의 루멘으로 나눈 뒤 올림합니다.
          </p>
          <Callout tone="note" title={`예시 — 거실 ${EX_AREA}㎡, 계산 기준 ${LIVING.lux} lux`}>
            <ul>
              <li>필요 루멘 = {EX_AREA} × {LIVING.lux} = <strong>{n0(EX_LM)} lm</strong></li>
              <li>LED 15W({PER_LIGHT.toLocaleString('ko-KR')} lm) 사용 시 {n0(EX_LM)} ÷ {PER_LIGHT.toLocaleString('ko-KR')} = {n1(EX_LM / PER_LIGHT)} → 올림 <strong>{EX_COUNT}개</strong></li>
            </ul>
          </Callout>
          <p className="g-p">
            같은 거실이라도 조건에 따라 필요 루멘이 크게 달라집니다. 계산기 기본값인 15평({BASE_AREA.toFixed(1)}㎡) 거실, {LIVING.lux} lux, 1개 {PER_LIGHT.toLocaleString('ko-KR')} lm 조명으로 조건만 바꿔 보면 다음과 같습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['조건', '보정 계수', '필요 루멘', `${PER_LIGHT.toLocaleString('ko-KR')} lm 조명`].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FACTOR_ROWS.map((r, i) => {
                  const lm = neededLumens(BASE_AREA, LIVING.lux, r.h, r.type)
                  return (
                    <tr key={r.label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.label}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)' }}>×{factorText(lm / (BASE_AREA * LIVING.lux))}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontWeight: 700 }}>{n0(lm)} lm</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>{lightCountFor(lm, PER_LIGHT)}개</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 2. 공간별 lux — 계산기 가정값 (계산기와 같은 표 SPACE_TYPES에서 생성) ── */}
        <div>
          <h2 className="g-h2">
            공간별 lux — 계산기 가정값
          </h2>
          <p className="g-p">
            아래 값은 이 계산기가 쓰는 <strong style={{ color: 'var(--text)' }}>가정용 어림값</strong>입니다. 국내 조도 표준으로는 KS A 3011(조도 기준)이 있지만,
            이 표는 그 원문에서 옮긴 값이 아닙니다. 알맞은 밝기는 하는 일·나이·취향에 따라 달라지니, 어둡거나 눈부시면 계산기의 &lsquo;밝기 강도&rsquo;(×{INTENSITY.dim.factor}·×{INTENSITY.bright.factor})로 조정하세요.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: 480 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['공간', '계산 lux', '범위', '추천 색온도', '주로 하는 일'].map((h, i) => (
                      <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 1 || i === 2 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SPACE_TYPES.map((r, i) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.name}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.lux}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)' }}>{r.luxMin}~{r.luxMax}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{r.kMin}~{r.kMax}K</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
        </div>

        {/* ── 3. W vs lm vs lux ── */}
        <div>
          <h2 className="g-h2">
            와트(W) vs 루멘(lm) vs lux — 차이 이해
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', marginBottom: 14 }}>
            {[
              { t: '와트 (W)',     d: '전력 소비량 (전기 사용)', c: 'var(--red-600)' },
              { t: '루멘 (lm)',    d: '광원이 내는 빛의 총량 (밝기)', c: 'var(--accent-ink)' },
              { t: 'lux',         d: '바닥·책상 면에 닿는 단위 면적당 빛 (lm/㎡)', c: 'var(--cyan-600)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: 13, color: s.c, fontWeight: 700, marginBottom: 4 }}>{s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <Callout tone="tip" title="LED 시대에는 W ≠ 밝기">
            <p>백열전구만 있던 시절에는 와트가 곧 밝기 표시였지만, 지금은 광원마다 효율이 다릅니다. 백열전구 60W(약 {INC60_LM.toLocaleString('ko-KR')} lm, 미국 에너지부 등가표)와 같은 밝기를 LED는 약 {n1(LED_FOR_60)}W로 냅니다(계산기 가정 {LED_LM_PER_W} lm/W). 제품을 비교할 때는 W가 아니라 포장의 <strong>루멘(lm)</strong>을 보세요.</p>
          </Callout>
        </div>

        {/* ── 4. W ↔ lm 환산표 ── */}
        <div>
          <h2 className="g-h2">
            W ↔ 루멘 환산 빠른 참조표
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['루멘', '백열전구', '할로겐', '형광등', 'LED'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {QUICK.map((r, i) => (
                  <tr key={r.lm} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r.lm.toLocaleString('ko-KR')} lm</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.inc}W</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted-strong)', fontFamily: 'var(--font-sans)' }}>{n0(r.halogen)}W</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted-strong)', fontFamily: 'var(--font-sans)' }}>{n0(r.fluo)}W</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{n1(r.led)}W</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            백열전구 열은 미국 에너지부의 백열 등가표이고, 할로겐·형광등·LED 열은 그 루멘을 계산기 평균 효율({HALOGEN_LM_PER_W}·{FLUO_LM_PER_W}·{LED_LM_PER_W} lm/W)로 나눈 값입니다.
            이 표 기준으로 LED는 같은 밝기를 백열전구 전력의 약 {100 - SAVE_MAX}~{100 - SAVE_MIN}%로 내므로, 같은 시간 켜면 전기료가 약 {SAVE_MIN}~{SAVE_MAX}% 줄어듭니다.
            실제 제품의 효율은 제각각이니 포장의 루멘으로 비교하세요.
          </p>
        </div>

        {/* ── 5. 색온도 가이드 — K 숫자를 앞세운다(제품 이름이 가리키는 K는 회사마다 다름) ── */}
        <div>
          <h2 className="g-h2">
            색온도 가이드 (Kelvin)
          </h2>
          <p className="g-p">
            색온도는 K(켈빈) 숫자가 낮을수록 노란빛, 높을수록 푸른빛이 도는 흰색입니다. 계산기가 공간별로 추천하는 범위를 K로 묶으면 다음과 같습니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '10px' }}>
            {CT_GROUPS.map(g => {
              const c = g.kMax <= 3000 ? 'var(--warning)' : g.kMin >= 5000 ? 'var(--data-4)' : 'var(--border-hover)'
              return (
                <div key={`${g.kMin}-${g.kMax}`} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: `3px solid ${c}`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                  <p style={{ fontFamily: 'var(--font-num)', fontSize: 18, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>{g.kMin}~{g.kMax}K</p>
                  <p style={{ fontSize: 14, color: 'var(--muted-strong)', marginBottom: 4 }}>{colorTempTone(g.kMin, g.kMax)}</p>
                  <p style={{ fontSize: 14, color: 'var(--accent-ink)', fontWeight: 600 }}>{g.spaces.join('·')}</p>
                </div>
              )
            })}
          </div>
          <p className="g-note">
            포장에는 &lsquo;전구색·주백색·주광색&rsquo; 같은 이름이 붙지만, 같은 이름이라도 회사마다 가리키는 K 값이 다릅니다(특히 중간 구간).
            이름보다 K 숫자를 보고 고르세요.
          </p>
        </div>

        {/* ── 6. 한국 LED 표준 와트 가이드 ── */}
        <div>
          <h2 className="g-h2">
            LED 방등 와트대별 밝기 ({LED_LM_PER_W} lm/W 기준)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
            {[
              { s: '소형',     w: '6~9W',     lm: '600~900 lm',     u: '작은방·복도', c: 'var(--cyan-600)' },
              { s: '중형',     w: '12~20W',   lm: '1,200~2,000 lm', u: '침실·서재·중간방', c: 'var(--accent-ink)' },
              { s: '대형',     w: '30~50W',   lm: '3,000~5,000 lm', u: '큰방·5평 안팎 거실',   c: 'var(--orange-600)' },
              { s: '초대형',   w: '50~100W',  lm: '5,000~10,000 lm', u: `넓은 거실 — 10평이면 약 ${Math.round(LM_10P / LED_LM_PER_W)}W, 메인+보조로 분할`,   c: 'var(--red-600)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: 13, color: s.c, fontWeight: 700, marginBottom: 4 }}>{s.s}</p>
                <p style={{ fontSize: 14, color: 'var(--text)', fontWeight: 800, fontFamily: 'var(--font-sans)' }}>{s.w}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{s.lm}</p>
                <p style={{ fontSize: 13, color: 'var(--accent-ink)', marginTop: 4 }}>{s.u}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 7. 조명 종류별 활용 ── */}
        <div>
          <h2 className="g-h2">
            조명 종류별 활용 가이드
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { t: '메인 조명 (천장등·실링팬)', d: '공간 전체 균일 밝기. 필요한 루멘의 대부분을 맡는다. 방 중앙·격자 배치.', c: 'var(--accent-ink)' },
              { t: '보조 조명 (펜던트·다운라이트·테이블 램프)', d: '특정 공간·작업 강조. 식탁 위 펜던트, 책상 위 스탠드. 색온도 차별화 가능.', c: 'var(--cyan-600)' },
              { t: '무드 조명 (간접·LED 스트립·플로어 램프)', d: '분위기 연출. 낮은 K(2700~3000K)를 쓰면 따뜻한 느낌. 가구 뒤·벽면 코브에 설치.', c: 'var(--amethyst)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '14px 18px' }}>
                <p style={{ fontSize: 14, color: s.c, fontWeight: 700, marginBottom: 6 }}>{s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            루멘을 나눌 때는 표준 값이 아닌 어림 출발점으로 <strong>메인 70% + 보조 20% + 무드 10%</strong> 정도에서 시작해, 생활 패턴에 맞게 조정하면 됩니다. 계산기의 &lsquo;직접+간접 혼합&rsquo;(×{LIGHTING_TYPE.mixed.factor})은 이렇게 간접 조명이 일부 섞인 구성을 가정한 값입니다.
          </p>
        </div>

        {/* ── 8. LED 방등 교체 체크리스트 ── */}
        <div>
          <h2 className="g-h2">
            LED 방등 교체 체크리스트
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '12px' }}>
            형광등 방등을 LED로 바꿀 때는 <strong style={{ color: 'var(--text)' }}>기존 안정기 처리 방식</strong>부터 확인해야 합니다. 크게 두 갈래입니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', marginBottom: 14 }}>
            {[
              { t: '안정기 일체형 (컨버터 내장)', d: '기존 형광등 안정기를 그대로 두고 램프만 끼우는 방식. 설치는 간편하지만 비호환 안정기가 있어 제조사 호환 리스트 확인이 필수.', c: 'var(--cyan-600)' },
              { t: '컨버터 외장형 (안정기 제거)', d: '기존 안정기를 떼고 LED 전용 컨버터를 배선. 손이 더 가지만 안정기 손실이 없어 효율·수명에 유리. 전기 작업이 익숙하지 않으면 기사 시공 권장.', c: 'var(--accent-ink)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 14, color: s.c, fontWeight: 700, marginBottom: 6 }}>{s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.7 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '10px' }}>
            <strong style={{ color: 'var(--text)' }}>기존 형광등 방등 → LED 와트 매칭.</strong> 핵심은 W가 아니라 <strong style={{ color: 'var(--text)' }}>루멘</strong>입니다. FPL(콤팩트 장형) 램프는 효율이 높아 주요 제조사 데이터시트 기준 주백색 36W가 약 {FPL36_LM.toLocaleString('ko-KR')} lm, 55W가 약 {FPL55_LM.toLocaleString('ko-KR')} lm입니다(계산기 형광등 평균 {FLUO_LM_PER_W} lm/W보다 높음). 이 램프 광속을 계산기 LED 평균 효율 {LED_LM_PER_W} lm/W로 나누면:
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 460 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['기존 형광등 방등', '램프 정격 광속', '대체 LED', '비고'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 2 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FLUO_ROWS.map((r, i) => {
                  const lm = r.lm
                  return (
                    <tr key={r.s} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.s}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>약 {n0(lm)} lm</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>LED 약 {Math.round(lm / LED_LM_PER_W)}W</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.u}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            램프 정격 광속은 새 램프 단독 값입니다. 방등 커버·반사판을 거치면 실제로 나오는 빛이 줄고 오래 쓴 형광등은 광속이 더 떨어져 있으므로, 위 LED 와트는 &lsquo;새 형광등만큼&rsquo; 밝히는 넉넉한 쪽 출발점입니다. 원형 32W는 제품 편차가 커서 계산기 평균 {FLUO_LM_PER_W} lm/W로 잡았습니다. 기존 방이 충분히 밝았다면 같은 루멘대를, 어두웠다면 한 단계 위를 고르세요.
          </p>
          <Callout tone="tip" title="플리커프리·연색성도 함께 확인">
            <p>플리커(깜빡임)가 있는 저가 LED는 눈 피로와 촬영 시 줄무늬를 유발하므로 <strong>플리커프리</strong> 표기 제품을 고르세요. 연색성은 <strong>CRI(Ra) 80</strong>이면 거실·침실 등 일반 공간에 무난하고, 음식·화장·의류처럼 색 구분이 중요한 주방·드레스룸은 <strong>CRI 90 이상</strong>이 유리합니다.</p>
          </Callout>
        </div>

        {/* ── 9. 천장 높이·반사율 루멘 보정 ── */}
        <div>
          <h2 className="g-h2">
            천장 높이·벽 반사율에 따른 루멘 보정
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '12px' }}>
            앞의 공식은 등에서 나온 빛이 모두 바닥·책상 높이에 닿는다고 보는(조명률 1) 약식입니다. 실제 조명설계의 <strong style={{ color: 'var(--text)' }}>광속법</strong>에서는 실제 작업면에 도달하는 빛의 비율인 <strong style={{ color: 'var(--text)' }}>조명률(U)</strong>을 곱하는데, 이 값은 천장이 높을수록, 벽·천장·바닥이 어두울수록 낮아집니다. 즉 조건이 나쁠수록 <strong style={{ color: 'var(--text)' }}>더 많은 루멘</strong>이 필요합니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['조건', '표준 대비', '실무 대응'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 1 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { s: '천장 2.3~2.4m (표준)', v: '기준', u: '약식 루멘 그대로 — 실제 조도는 이보다 낮음' },
                  { s: '천장 2.7~3.0m',       v: '가산', u: '높을수록 조명률↓ — 루멘 상향' },
                  { s: '어두운 벽지·바닥',      v: '가산', u: '반사 감소 — 루멘 상향' },
                  { s: '밝은 벽·화이트 천장',   v: '기준', u: '반사 이득 — 약식 루멘과 가장 가깝게 나옴(그래도 실제 조도는 다소 낮음)' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.s}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.v}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.u}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Callout tone="note" title="왜 그럴까?">
            <p>조명률(U)은 등기구 모양, 방의 크기와 천장 높이, 벽·천장·바닥의 반사율에 따라 달라지는 값이라 하나로 정할 수 없습니다. 천장이 높아 등기구와 바닥 거리가 멀거나 벽·천장이 어두우면 U가 낮아져 같은 밝기에 더 많은 루멘이 들고, 흰 천장·밝은 벽은 빛을 되반사해 U를 끌어올립니다. 정밀 설계는 실지수와 보수율(오래 쓰면 광속이 줄어드는 몫)까지 넣어 <strong style={{ color: 'var(--text)' }}>필요 광속 = 조도 × 면적 ÷ (조명률 × 보수율)</strong>로 계산하므로, 같은 조건이면 이 계산기(조명률·보수율 1)보다 필요 루멘이 늘 많습니다. 가정에서는 <strong style={{ color: 'var(--text)' }}>&ldquo;천장이 높거나 벽이 어두우면 루멘을 넉넉히&rdquo;</strong>로 기억하면 충분합니다. 계산기의 천장 보정({CEILING_BASE_M}m 초과 1m당 +{Math.round(CEILING_STEP_PER_M * 100)}%)은 이 효과를 단순화한 가정값입니다.</p>
          </Callout>
        </div>

        {/* ── 8. FAQ ── */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* ── 9. 관련 도구 ── */}
        <div>
          <h2 className="g-h2">
            함께 쓰면 좋은 도구
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/interior/room-area',     name: '공간 면적 계산기',           desc: '벽·바닥·천장·평수·부피' },
              { href: '/tools/interior/wallpaper',     name: '도배 계산기',         desc: '벽지 롤 수·시공 비용' },
              { href: '/tools/interior/paint',         name: '페인트 계산기',       desc: '벽·천장 페인트 양' },
              { href: '/tools/interior/curtain-blind', name: '커튼·블라인드 사이즈',       desc: '창문 사이즈로 추천 사이즈' },
              { href: '/tools/unit/area',              name: '평수 변환기',          desc: '아파트 면적 단위 변환' },
            ].map((t, i) => (
              <Link
                key={i}
                href={t.href}
                style={{
                  display: 'block',
                  padding: '14px 16px',
                  background: 'var(--bg2)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-m)',
                  textDecoration: 'none',
                  transition: 'border-color 0.15s',
                }}
              >
                <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{t.name}</p>
                <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>{t.desc}</p>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </ToolPage>
  )
}
