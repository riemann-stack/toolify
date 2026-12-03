import Link from 'next/link'
import LightingClient from './LightingClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Callout from '@/components/Callout'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/interior/lighting',
  title: '조명 밝기 계산기 — 방 면적 루멘·조명 개수·W↔lm 환산',
  description: '공간별 권장 루멘(KS A 3011 참고)과 필요 조명 개수를 면적으로 계산. W↔lm 환산표, LED·형광등·백열등 밝기 비교, 색온도(전구색·주백색·주광색) 가이드까지 침실·거실·주방 조명 설계를 돕습니다.',
  keywords: ['조명밝기계산기', '방조명루멘', '거실조명개수', 'W루멘환산', '조명개수계산', 'LED루멘', '색온도가이드', '루멘계산'],
})

/* 가이드 수치는 계산기(LightingClient)와 같은 식·상수로 빌드 시 계산한다
   필요 루멘 = 면적 × lux × 밝기(0.7/1.0/1.3) × 천장 보정(1 + (높이 − 2.4m) × 0.25, 2.4m 이하는 1) × 방식(직접 1.0·혼합 1.2·간접 1.5) */
const PYUNG_TO_M2 = 3.3058
const LED_LM_PER_W = 100      // 계산기 LED 평균 효율
const FLUO_LM_PER_W = 65      // 계산기 형광등 평균 효율 (W↔lm 환산 탭과 같은 값)
const TYPE_F = { direct: 1.0, mixed: 1.2, indirect: 1.5 } as const
const needLm = (areaM2: number, lux: number, h: number, type: keyof typeof TYPE_F) =>
  areaM2 * lux * (1 + Math.max(0, h - 2.4) * 0.25) * TYPE_F[type]
const n0 = (v: number) => Math.round(v).toLocaleString('ko-KR')
const n50 = (v: number) => (Math.round(v / 50) * 50).toLocaleString('ko-KR')

/* 계산기 기본값: 15평 거실 · 300 lux · 1개 1,500 lm */
const BASE_AREA = 15 * PYUNG_TO_M2
const PER_LIGHT = 1500
const FACTOR_ROWS: { label: string; h: number; type: keyof typeof TYPE_F }[] = [
  { label: '천장 2.4m · 직접 조명 (기본)', h: 2.4, type: 'direct' },
  { label: '천장 2.7m · 직접 조명', h: 2.7, type: 'direct' },
  { label: '천장 3.0m · 직접 조명', h: 3.0, type: 'direct' },
  { label: '천장 2.4m · 직접+간접 혼합', h: 2.4, type: 'mixed' },
  { label: '천장 2.4m · 간접 조명만', h: 2.4, type: 'indirect' },
]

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

const LM_5P = needLm(5 * PYUNG_TO_M2, 300, 2.4, 'direct')
const LM_10P = needLm(10 * PYUNG_TO_M2, 300, 2.4, 'direct')

const FAQ_LD = [
              {
                q: '거실에는 몇 와트 LED 조명이 필요한가요?',
                a: `거실 면적과 천장 높이에 따라 다릅니다. 계산기 기본값(거실 300 lux, 천장 2.4m, 직접 조명)으로 계산하면 <strong>5평(16.5㎡) 거실은 약 ${n50(LM_5P)} lm → LED(${LED_LM_PER_W} lm/W) 약 ${Math.round(LM_5P / LED_LM_PER_W)}W</strong>, 10평(33.1㎡) 거실은 약 ${n50(LM_10P)} lm → 약 ${Math.round(LM_10P / LED_LM_PER_W)}W입니다. 거실등 하나로 채우기보다 메인 조명 + 보조 조명으로 나누는 것이 눈부심이 적습니다. 계산기의 거실 범위 200~400 lux는 KS A 3011 조도 기준을 참고한 가정용 대표값이며, 제품의 실제 효율(lm/W)이 다르면 와트도 달라지니 포장의 루멘 값을 기준으로 고르세요.`,
              },
              {
                q: '백열전구 60W는 LED 몇 W와 같은 밝기인가요?',
                a: '백열전구 60W는 약 <strong>720~800 루멘</strong>이며, LED로는 약 <strong>7~8W</strong>에 해당합니다. LED는 같은 밝기를 내는 데 백열전구의 약 1/8 전력만 사용해 매우 효율적입니다. 예를 들어 60W 백열전구를 7~8W LED로 교체하면 연간 전기료를 약 <strong>85~88% 절감</strong>할 수 있고 수명도 25~40배 깁니다.',
              },
              {
                q: '침실은 왜 다른 공간보다 어둡게 권장되나요?',
                a: '침실은 휴식과 수면을 위한 공간이라 <strong>100~200 lux의 낮은 밝기</strong>가 권장됩니다. 너무 밝으면 멜라토닌 분비가 억제되어 수면에 방해됩니다. 특히 자기 전 1~2시간 전부터는 색온도가 낮은 <strong>전구색(2700K)</strong> 조명을 사용하면 자연스러운 수면 유도에 도움이 됩니다.',
              },
              {
                q: '색온도 3000K, 4000K, 6500K 중 어떤 걸 선택해야 하나요?',
                a: '공간 용도에 따라 선택합니다.<br/>• <strong>2700~3000K(전구색)</strong>: 침실·다이닝·휴식 공간 — 따뜻하고 편안<br/>• <strong>3500~4000K(주백색)</strong>: 거실·복도·욕실 — 자연스러운 일상<br/>• <strong>5000~6500K(주광색)</strong>: 서재·주방·작업실 — 집중력·정밀 작업<br/>한 공간에 색온도 조절 가능한 LED를 사용하면 시간대별로 변경할 수 있어 유용합니다.',
              },
              {
                q: '간접 조명은 메인 조명보다 더 밝게 해야 하나요?',
                a: '네. <strong>간접 조명은 빛이 벽이나 천장에 반사되어 사용</strong>되므로 직접 조명에 비해 약 50% 더 많은 루멘이 필요합니다. 예를 들어 거실 4,950 lm이 필요한 경우 간접 조명만으로는 약 <strong>7,400 lm</strong>(1.5배)이 필요합니다. 가장 좋은 방법은 메인(직접) + 보조(간접) 혼합 조명을 구성해 균일한 밝기와 분위기를 동시에 얻는 것입니다.',
              },
            ]

export default function LightingPage() {
  return (
    <ToolPage width={760} slug="/tools/interior/lighting">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/interior/lighting" />조명 밝기 계산기
      </h1>
      <p className="tp-lead">
        공간별 <strong style={{ color: 'var(--text)' }}>권장 루멘과 조명 개수</strong> + W↔lm 환산과 색온도 가이드.
      </p>

      <UpdatedMeta
        date="2026년 7월"
        basis="KS A 3011 조도 기준 참고 · LED 평균 효율 100lm/W · 형광등 평균 65lm/W 기준(FPL 램프 광속은 제조사 데이터시트 주백색 840 값)"
        sources={[
          { label: 'e나라표준인증 — KS A 3011 조도기준', href: 'https://standard.go.kr/KSCI/standardIntro/getStandardSearchView.do?menuId=919&topMenuId=502&upperMenuId=503&ksNo=KSA3011&tmprKsNo=KSA3011&reformNo=09' },
          { label: '미국 에너지부 — 루멘과 밝기 표시(백열 W 환산)', href: 'https://www.energy.gov/energysaver/lumens-and-lighting-facts-label' },
        ]}
      />

      <LightingClient />

      {/* 본문 광고 */}
      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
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
            <div><span style={{ color: 'var(--muted)' }}>필요 총 루멘</span> = 면적(㎡) × 권장 lux × 보정 계수</div>
            <div><span style={{ color: 'var(--muted)' }}>필요 조명 개수</span> = 필요 총 루멘 ÷ 1개당 루멘</div>
            <div style={{ paddingLeft: 20, fontSize: 12, color: 'var(--muted)' }}>※ 1 lux = 1 lumen / ㎡ (단위 면적당 빛의 양)</div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            계산기의 보정 계수는 세 가지를 곱한 값입니다. <strong>밝기</strong>(어둡게 0.7 · 표준 1.0 · 밝게 1.3), <strong>천장 높이</strong>(2.4m를 넘는 1m마다 +25%, 2.4m 이하는 1.0), <strong>조명 방식</strong>(직접 1.0 · 직접+간접 혼합 1.2 · 간접만 1.5)입니다. 조명 개수는 필요 루멘을 조명 1개의 루멘으로 나눈 뒤 올림합니다.
          </p>
          <Callout tone="note" title="예시 — 거실 16.5㎡, 권장 300 lux">
            <ul>
              <li>필요 루멘 = 16.5 × 300 = <strong>4,950 lm</strong></li>
              <li>LED 15W(1,500 lm) 사용 시 4,950 ÷ 1,500 = 3.3 → 올림 <strong>4개</strong></li>
            </ul>
          </Callout>
          <p className="g-p">
            같은 거실이라도 조건에 따라 필요 루멘이 크게 달라집니다. 계산기 기본값인 15평({BASE_AREA.toFixed(1)}㎡) 거실, 300 lux, 1개 {PER_LIGHT.toLocaleString('ko-KR')} lm 조명으로 조건만 바꿔 보면 다음과 같습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['조건', '보정 계수', '필요 루멘', `${PER_LIGHT.toLocaleString('ko-KR')} lm 조명`].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FACTOR_ROWS.map((r, i) => {
                  const lm = needLm(BASE_AREA, 300, r.h, r.type)
                  return (
                    <tr key={r.label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.label}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)' }}>×{(lm / (BASE_AREA * 300)).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontWeight: 700 }}>{n0(lm)} lm</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>{Math.ceil(lm / PER_LIGHT)}개</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 2. 공간별 권장 lux ── */}
        <div>
          <h2 className="g-h2">
            한국 공간별 권장 lux (KS A 3011 참고)
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '12px' }}>
            한국산업표준 <strong style={{ color: 'var(--text)' }}>KS A 3011</strong>(조도 기준)의 권장 범위를 가정용으로 정리한 <strong style={{ color: 'var(--text)' }}>참고 대표값</strong>입니다. 실제 적정 조도는 작업 종류·연령·취향에 따라 달라집니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 460 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['공간', '권장 lux', '주요 용도'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 1 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { s: '거실',          l: '200~400 lux',   u: '가족 활동 중심' },
                  { s: '침실',          l: '100~200 lux',   u: '편안함·수면' },
                  { s: '서재·공부방',   l: '400~600 lux',   u: '집중력' },
                  { s: '아이 공부방',   l: '500~700 lux',   u: '시력 보호' },
                  { s: '주방',          l: '400~600 lux',   u: '음식 색감' },
                  { s: '다이닝',        l: '150~300 lux',   u: '음식 맛' },
                  { s: '욕실',          l: '200~400 lux',   u: '거울 양옆 추가' },
                  { s: '복도·현관',     l: '75~150 lux',    u: '안전' },
                  { s: '홈오피스',      l: '400~750 lux',   u: '눈 피로 적게' },
                  { s: '작업실·DIY',    l: '500~1000 lux',  u: '정밀 작업' },
                  { s: '드레스룸',      l: '300~500 lux',   u: '색감 정확' },
                  { s: '아기방',        l: '50~150 lux',    u: '편안한 수면' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.s}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.l}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.u}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <Callout tone="tip" title="LED 시대에는 W ≠ 밝기">
            <p>백열전구만 있던 시절에는 와트가 곧 밝기 표시였지만, 지금은 광원마다 효율이 달라 같은 W라도 LED(약 {LED_LM_PER_W} lm/W)가 백열전구(약 12 lm/W)보다 8배쯤 밝습니다. 제품을 비교할 때는 반드시 포장의 <strong>루멘(lm)</strong>을 보세요.</p>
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
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { lm: 250,  inc: '25W',  hal: '14W',  fluo: '4W',   led: '2.5W' },
                  { lm: 450,  inc: '40W',  hal: '25W',  fluo: '7W',   led: '4.5W' },
                  { lm: 800,  inc: '60W',  hal: '45W',  fluo: '13W',  led: '8W' },
                  { lm: 1100, inc: '75W',  hal: '60W',  fluo: '17W',  led: '11W' },
                  { lm: 1600, inc: '100W', hal: '90W',  fluo: '25W',  led: '16W' },
                  { lm: 2600, inc: '150W', hal: '145W', fluo: '40W',  led: '26W' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r.lm.toLocaleString()} lm</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--red-600)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.inc}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--orange-600)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.hal}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--yellow-700)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.fluo}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.led}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            LED는 백열전구의 약 1/8 전력으로 같은 밝기를 내므로 같은 사용 시간이면 전기료가 85~88% 줄고, 수명(계산기 기준 25,000~40,000시간)은 백열전구(1,000시간)의 25~40배입니다. 백열등 효율은 와트에 따라 10~16 lm/W로 변동해, 백열전구 열은 시장에서 통용되는 등가값이고 계산기는 평균 12 lm/W를 씁니다.
          </p>
        </div>

        {/* ── 5. 색온도 가이드 ── */}
        <div>
          <h2 className="g-h2">
            색온도 가이드 (Kelvin)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            {[
              { k: '2700~3000K', n: '전구색 (웜화이트)',     color: '#FFB870', vibe: '따뜻한 황색', use: '침실·다이닝·카페·휴식' },
              { k: '3500~4000K', n: '주백색 (내추럴화이트)', color: '#FFE0B0', vibe: '자연스러운 백색', use: '거실·복도·욕실·일상' },
              { k: '5000~6500K', n: '주광색 (쿨화이트)',     color: '#B0D8FF', vibe: '푸른빛 백색', use: '서재·주방·작업실·집중' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: `3px solid ${s.color}`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 800, color: s.color, marginBottom: 4 }}>{s.k}</p>
                <p style={{ fontSize: 13, color: 'var(--text)', fontWeight: 700, marginBottom: 4 }}>{s.n}</p>
                <p style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{s.vibe}</p>
                <p style={{ fontSize: 12, color: 'var(--accent-ink)', fontWeight: 600 }}>{s.use}</p>
              </div>
            ))}
          </div>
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
              { s: '초대형',   w: '50~100W',  lm: '5,000~10,000 lm', u: '넓은 거실 — 10평이면 약 100W, 메인+보조로 분할',   c: 'var(--red-600)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: 13, color: s.c, fontWeight: 700, marginBottom: 4 }}>{s.s}</p>
                <p style={{ fontSize: 14, color: 'var(--text)', fontWeight: 800, fontFamily: 'var(--font-sans)' }}>{s.w}</p>
                <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{s.lm}</p>
                <p style={{ fontSize: 11, color: 'var(--accent-ink)', marginTop: 4 }}>{s.u}</p>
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
              { t: '메인 조명 (천장등·실링팬)', d: '공간 전체 균일 밝기. 권장 루멘의 70~80% 차지. 방 중앙·격자 배치.', c: 'var(--accent-ink)' },
              { t: '보조 조명 (펜던트·다운라이트·테이블 램프)', d: '특정 공간·작업 강조. 식탁 위 펜던트, 책상 위 스탠드. 색온도 차별화 가능.', c: 'var(--cyan-600)' },
              { t: '무드 조명 (간접·LED 스트립·플로어 램프)', d: '분위기 연출. 색온도 2700~3000K 권장. 가구 뒤·벽면 코브에 설치.', c: 'var(--amethyst)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.c}`, borderRadius: 'var(--radius-m)', padding: '14px 18px' }}>
                <p style={{ fontSize: 14, color: s.c, fontWeight: 700, marginBottom: 6 }}>{s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            루멘을 나눌 때는 어림값으로 <strong>메인 70% + 보조 20% + 무드 10%</strong> 정도에서 시작해, 생활 패턴에 맞게 조정하면 됩니다. 계산기의 &lsquo;직접+간접 혼합&rsquo;(×1.2)은 이렇게 간접 조명이 일부 섞인 구성을 가정한 값입니다.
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
                <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.7 }}>{s.d}</p>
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
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 2 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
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
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 1 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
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
            <p>조명설계 표에서 조명률(U)은 대략 <strong>0.28~0.75</strong> 범위입니다. 천장이 높아 등기구와 바닥 거리가 멀거나 벽·천장 반사율이 낮으면 U가 하한 쪽으로 내려가, 같은 밝기를 내려면 필요 루멘이 그만큼 커집니다. 반대로 흰 천장·밝은 벽은 빛을 되반사해 U를 끌어올립니다. 정밀 설계는 <strong style={{ color: 'var(--text)' }}>실지수·감광보상률(약 1.3~2.4)</strong>까지 넣지만, 가정에서는 <strong style={{ color: 'var(--text)' }}>&ldquo;천장이 높거나 벽이 어두우면 루멘을 넉넉히&rdquo;</strong>로 기억하면 충분합니다. 계산기의 천장 보정(2.4m 초과 1m당 +25%)은 이 효과를 단순화한 값입니다.</p>
          </Callout>
        </div>

        {/* FAQ 직후 광고 슬롯 */}
        <AdSlot position="between-tools" minHeight={250} />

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
              { href: '/tools/interior/room-area',     icon: '📐', name: '공간 면적 계산기',           desc: '벽·바닥·천장·평수·부피' },
              { href: '/tools/interior/wallpaper',     icon: '🧱', name: '도배 계산기',         desc: '벽지 롤 수·시공 비용' },
              { href: '/tools/interior/paint',         icon: '🎨', name: '페인트 계산기',       desc: '벽·천장 페인트 양' },
              { href: '/tools/interior/curtain-blind', icon: '🪟', name: '커튼·블라인드 사이즈',       desc: '창문 사이즈로 추천 사이즈' },
              { href: '/tools/unit/area',              icon: '🏠', name: '평수 변환기',          desc: '아파트 면적 단위 변환' },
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
                <p style={{ fontSize: '20px', marginBottom: '6px' }}>{t.icon}</p>
                <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{t.name}</p>
                <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.5 }}>{t.desc}</p>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </ToolPage>
  )
}
