import Link from 'next/link'
import FuelEconomyClient from './FuelEconomyClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import { FUEL_PRICE_MONTH, FUEL_PRICE_AS_OF, GASOLINE_PRICE, DIESEL_PRICE, EV_SLOW_RATE, EV_FAST_RATE, EV_ULTRA_RATE } from './fuelEconomyUtils'
import ToolPage from '@/components/ToolPage'
import Callout from '@/components/Callout'

// 본문 수치는 fuelEconomyUtils.ts 단가에서 계산 — 단가만 갱신하면 표·FAQ·배율이 함께 바뀜
const won = (n: number) => n.toLocaleString('ko-KR')
const round100 = (n: number) => Math.round(n / 100) * 100
const man = (n: number) => Math.round(n / 10000)
const per100km = (effPerUnit: number, price: number) => 100 / effPerUnit * price
// FAQ: 연 15,000km, 15 vs 14 km/L
const YEARLY_GAP = (15000 / 14 - 15000 / 15) * GASOLINE_PRICE
// 팁: 연 15,000km, 15km/L +15% ~ 12km/L +20%
const SAVE_MIN = 15000 / 15 * (1 - 1 / 1.15) * GASOLINE_PRICE
const SAVE_MAX = 15000 / 12 * (1 - 1 / 1.2) * GASOLINE_PRICE
const EV_VS_GAS = per100km(12, GASOLINE_PRICE) / per100km(5, EV_SLOW_RATE)
// 공인 복합연비 = 1 ÷ (0.55 ÷ 도심 + 0.45 ÷ 고속) — 예: 도심 12·고속 16 km/L
const combined = (city: number, hwy: number) => 1 / (0.55 / city + 0.45 / hwy)
const EX_COMBINED = combined(12, 16)
const EX_ARITH = 0.55 * 12 + 0.45 * 16 // 55:45 가중 산술평균 (조화평균과 비교용)
const EX_SIMPLE = (12 + 16) / 2 // 단순 평균
// 에너지소비효율등급 (FuelEconomyClient.fuelGrade와 같은 경계, 복합연비 km/L)
const GRADES: [string, number, number | null][] = [
  ['1등급', 16.0, null], ['2등급', 13.8, 15.9], ['3등급', 11.6, 13.7], ['4등급', 9.4, 11.5], ['5등급', 0, 9.3],
]
const gradeOf = (kml: number) => kml >= 16 ? '1등급' : kml >= 13.8 ? '2등급' : kml >= 11.6 ? '3등급' : kml >= 9.4 ? '4등급' : '5등급'

export const metadata = buildMetadata({
  path: '/tools/unit/fuel-economy',
  title: '연비 변환기 km/L ↔ mpg ↔ L/100km — 전기차 전비 포함',
  description: 'km/L·L/100km·mpg(US/UK) 상호 변환 + 전기차 전비(km/kWh·MPGe)와 휘발유·경유·LPG·전기 100km 주행 비용 비교. 2026년 오피넷 유가·공공 충전요금 기준.',
  keywords: ['연비변환기', 'km/L mpg', 'L/100km 변환', '미국연비', '전기차전비', 'MPGe', 'mpg km 변환'],
})

const FAQ_LD = [
              {
                q: 'MPGe는 정확히 무엇인가요?',
                a: '<strong>MPGe(Miles Per Gallon equivalent)</strong>는 미국 EPA가 전기차를 가솔린차와 비교하기 위해 만든 단위입니다. <strong>1갤런 가솔린의 에너지 = 33.7 kWh</strong>로 정의하고, 이 에너지로 갈 수 있는 거리(마일)를 표시합니다. 예: 100 MPGe 전기차는 가솔린 1갤런어치 전기로 100마일을 가는 셈.',
              },
              {
                q: '복합연비, 시내연비, 고속연비는 무슨 차이?',
                a: '제조사 카탈로그에 표기되는 <strong>복합연비</strong>는 시내(stop-and-go)와 고속(정속) 주행 연비를 시내 55% : 고속 45% 비율로 합친 값입니다. 연료 소비량 기준으로 가중하는 조화평균이라 두 값의 단순 평균보다 조금 낮게 나옵니다. 실제로는 <strong>시내연비</strong>가 가장 낮고 <strong>고속연비</strong>가 가장 높게 나옵니다. 본인 주행 패턴에 가까운 항목으로 비교하세요. 실제 주행 연비는 공인 복합연비보다 낮게 나오는 경우가 많은데, 공인 연비는 정해진 시험 주행 모드로 측정해 가다 서다를 오래 반복하는 출퇴근 정체와는 조건이 다르기 때문입니다. 참고로 제 GV70은 카탈로그 복합연비보다 보통 5%쯤 낮게 나오는데, 가장 크게 갉아먹는 건 시내 교통체증입니다. 날씨도 의외로 커서, 추운 날엔 더 떨어지고 따뜻한 날엔 카탈로그 값에 꽤 가까워지기도 합니다.',
              },
              {
                q: '겨울에 전기차 전비가 떨어지는 이유?',
                a: '리튬이온 배터리의 화학 반응이 저온에서 둔화되고, <strong>히터가 시간당 3~7kW 수준의 전력을 추가로 소모</strong>합니다(1시간 주행 시 3~7kWh — 소형 EV 배터리의 5~10%). 일반적으로 영하 10도 이하에서는 여름 대비 <strong>전비가 30~40% 감소</strong>할 수 있습니다. 가솔린차도 겨울에 5~15% 떨어지지만 EV가 훨씬 민감합니다.',
              },
              {
                q: '연비 1km/L 차이가 1년에 얼마 차이?',
                a: `연 15,000km, 휘발유 약 ${won(GASOLINE_PRICE)}원/L(${FUEL_PRICE_AS_OF} 오피넷 전국 평균) 기준으로 <strong>15 km/L vs 14 km/L</strong>는 연 약 <strong>${man(YEARLY_GAP)}만원</strong> 차이입니다. (15,000÷14 - 15,000÷15) × ${won(GASOLINE_PRICE)} ≈ ${won(round100(YEARLY_GAP))}원. 5년이면 약 ${man(YEARLY_GAP * 5)}만원, 10년이면 약 ${man(YEARLY_GAP * 10)}만원입니다.`,
              },
              {
                q: '하이브리드차는 어떤 단위로 표기하나요?',
                a: '하이브리드(HEV)는 외부 충전 없이 가솔린만 넣으므로 <strong>일반 km/L 또는 mpg</strong>로 표기합니다. 다만 PHEV(플러그인 하이브리드)는 EV 모드 km/kWh와 가솔린 모드 km/L가 별도로 표시되며, 미국 EPA는 두 모드 결합 MPGe를 함께 공시합니다.',
              },
            ]

export default function FuelEconomyPage() {
  return (
    <ToolPage width={760} slug="/tools/unit/fuel-economy">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/unit/fuel-economy" />연비 변환기
      </h1>
      <p className="tp-lead">
        km/L·L/100km·mpg 변환 + 전기차 전비와 <strong style={{ color: 'var(--text)' }}>연료별 100km 비용</strong> 비교.
      </p>

      <UpdatedMeta
        date={FUEL_PRICE_MONTH}
        basis={`휘발유·경유 단가는 오피넷 ${FUEL_PRICE_AS_OF} 전국 평균, 전기 충전요금은 공공 충전요금 5단계 개편안(2026-08-01 시행) 기준`}
        sources={[
          { label: '오피넷', href: 'https://www.opinet.co.kr' },
          { label: '무공해차 통합누리집', href: 'https://ev.or.kr' },
          { label: '한국에너지공단', href: 'https://www.energy.or.kr' },
          { label: '미국 DOE·EPA fueleconomy.gov', href: 'https://www.fueleconomy.gov' },
        ]}
      />

      <FuelEconomyClient />

      {/* 본문 광고 — 도구 결과 직후 */}
      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 국가별 연비 표기 차이 ── */}
        <div>
          <h2 className="g-h2">
            국가별 연비 표기 차이
          </h2>
          <p className="g-p">
            같은 차량이라도 나라마다 표기 단위가 다릅니다. <strong style={{ color: 'var(--text)' }}>“높을수록 좋은” 단위</strong>(km/L, mpg)와 <strong style={{ color: 'var(--text)' }}>“낮을수록 좋은” 단위</strong>(L/100km)가 섞여 있어 직관적 비교가 어렵습니다.
          </p>
          {/* 컴팩트 행형 카드 — 모바일에서 세로 길이 축소 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {[
              { flag: '🇰🇷', country: '한국',   unit: 'km/L',     dir: '높을수록 ↑', ex: '15 km/L (소형 가솔린)' },
              { flag: '🇯🇵', country: '일본',   unit: 'km/L',     dir: '높을수록 ↑', ex: '20 km/L (하이브리드)' },
              { flag: '🇪🇺', country: '유럽',   unit: 'L/100km',  dir: '낮을수록 ↑', ex: '6.7 L/100km' },
              { flag: '🇺🇸', country: '미국',   unit: 'mpg (US)', dir: '높을수록 ↑', ex: '35 mpg' },
              { flag: '🇬🇧', country: '영국',   unit: 'mpg (UK)', dir: '높을수록 ↑', ex: '42 mpg (US와 다름)' },
              { flag: '🇨🇦', country: '캐나다', unit: 'L/100km',  dir: '낮을수록 ↑', ex: '미국 mpg 병기' },
            ].map((c, i) => (
              <div key={i} style={{
                display: 'grid',
                gridTemplateColumns: '70px 100px 1fr',
                alignItems: 'center',
                gap: '10px',
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '10px 14px',
                fontSize: '13px',
              }}>
                <span style={{ color: 'var(--text)', fontWeight: 700 }}>{c.flag} {c.country}</span>
                <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: '13px' }}>{c.unit}</span>
                <span style={{ color: 'var(--muted)', fontSize: '12px', textAlign: 'right' }}>
                  <span style={{ color: 'var(--text)', marginRight: 6 }}>{c.dir}</span>
                  · {c.ex}
                </span>
              </div>
            ))}
          </div>
          <Callout tone="tip">
            한국·일본·미국·영국은 <strong>거리 ÷ 연료</strong> 방식이라 숫자가 클수록 효율적입니다. 유럽·캐나다는 <strong>연료 ÷ 거리</strong> 방식이라 작을수록 효율적이라 직관 비교가 어렵습니다.
          </Callout>
        </div>

        {/* ── 2. mpg US vs UK ── */}
        <div>
          <h2 className="g-h2">
            mpg US vs mpg UK — 같은 단위, 다른 결과
          </h2>
          <p className="g-p">
            mpg(miles per gallon)는 미국과 영국에서 모두 사용되지만, <strong style={{ color: 'var(--accent)' }}>1갤런의 용량 자체가 다릅니다</strong>. 같은 차량의 mpg 수치가 영국이 더 크게 나오는 이유입니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: '14px', color: 'var(--text)', fontWeight: 700, marginBottom: '4px' }}>🇺🇸 1 US 갤런</p>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: '24px', color: 'var(--accent)', fontWeight: 800, letterSpacing: '-0.5px' }}>3.78541 L</p>
              <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.6, marginTop: '4px' }}>10 km/L = <strong style={{ color: 'var(--text)' }}>23.5 mpg (US)</strong></p>
            </div>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: '14px', color: 'var(--text)', fontWeight: 700, marginBottom: '4px' }}>🇬🇧 1 UK(Imperial) 갤런</p>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: '24px', color: 'var(--accent)', fontWeight: 800, letterSpacing: '-0.5px' }}>4.54609 L</p>
              <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.6, marginTop: '4px' }}>10 km/L = <strong style={{ color: 'var(--text)' }}>28.2 mpg (UK)</strong></p>
            </div>
          </div>
          <Callout tone="warn">
            영국 자동차 잡지나 직구 사이트에서 mpg를 봤다면 <strong>UK 갤런 기준</strong>일 가능성이 높습니다. 미국 EPA 기준과 약 20% 차이가 발생합니다.
          </Callout>
        </div>

        {/* ── 3. L/100km이 낮을수록 좋은 이유 ── */}
        <div>
          <h2 className="g-h2">
            L/100km이 낮을수록 좋은 이유
          </h2>
          <p className="g-p">
            한국·미국식 표기는 <strong style={{ color: 'var(--text)' }}>“연료 1단위로 얼마나 가는가”</strong>(거리 ÷ 연료)인 반면, 유럽식 L/100km는 <strong style={{ color: 'var(--text)' }}>“100km 가는 데 얼마나 쓰는가”</strong>(연료 ÷ 거리)입니다. 즉 <strong style={{ color: 'var(--accent)' }}>소비량 기준</strong>이라 숫자가 작을수록 효율이 좋습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['차량', 'km/L', 'L/100km'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { c: '경차',        k: '20', l: '5.0' },
                  { c: '소형 가솔린', k: '15', l: '6.7' },
                  { c: '중형 세단',   k: '12', l: '8.3' },
                  { c: '대형 SUV',    k: '8',  l: '12.5' },
                  { c: '스포츠카',    k: '6',  l: '16.7' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 500 }}>{r.c}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.k}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r.l}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Callout tone="tip">
            유럽이 L/100km를 쓰는 이유 중 하나는 <strong>“100km 갈 때 얼마나 비용이 드는지”</strong>가 더 직관적이기 때문입니다. 연비가 5 → 4 km/L로 떨어지는 것보다, L/100km 20 → 25로 늘어나는 게 “25% 더 든다”는 게 더 명확합니다.
          </Callout>
        </div>

        {/* ── 4. 인기 차종별 연비 ── */}
        <div>
          <h2 className="g-h2">
            인기 차종별 연비 참고표
          </h2>
          <p className="g-p">
            제조사 공인 복합연비 기준 일반적인 수치입니다. 실제 운행 환경(시내/고속, 계절, 운전 습관)에 따라 ±20% 이상 차이날 수 있습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: 540 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['차량', '연료', '복합연비', '환산'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '9px 10px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { car: '현대 아반떼 (가솔린)',     fuel: '가솔린',  v: '15.3 km/L',  conv: '6.5 L/100km · 36 mpg US' },
                  { car: '현대 그랜저 (가솔린)',     fuel: '가솔린',  v: '11.7 km/L',  conv: '8.5 L/100km · 28 mpg US' },
                  { car: '토요타 프리우스 (HEV)',    fuel: '하이브리드', v: '20.9 km/L',  conv: '4.8 L/100km · 49 mpg US' },
                  { car: '기아 쏘렌토 (디젤)',       fuel: '디젤',    v: '13.2 km/L',  conv: '7.6 L/100km · 31 mpg US' },
                  { car: '포르쉐 911 카레라',        fuel: '가솔린',  v: '8.1 km/L',   conv: '12.3 L/100km · 19 mpg US' },
                  { car: '테슬라 모델 3 (RWD)',      fuel: '전기',    v: '6.1 km/kWh', conv: '164 Wh/km · 128 MPGe' },
                  { car: '현대 아이오닉 5 (롱레인지)', fuel: '전기',  v: '4.9 km/kWh', conv: '204 Wh/km · 103 MPGe' },
                  { car: '기아 EV6 (롱레인지)',      fuel: '전기',    v: '5.1 km/kWh', conv: '196 Wh/km · 107 MPGe' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 10px', color: 'var(--text)', fontWeight: 500 }}>{r.car}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--muted)', fontSize: '11px' }}>{r.fuel}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.v}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--muted)', fontSize: '11px', fontFamily: 'var(--font-sans)' }}>{r.conv}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            기준: 2026-07 확인 · 출처: 각 제조사 공인 복합연비(제원표), 전기차는 무공해차 통합누리집 인증 전비. 연식·트림·구동 방식에 따라 수치가 다를 수 있습니다.
          </p>
        </div>

        {/* ── 4-0. 공인 복합연비 계산식 · 에너지소비효율등급 ── */}
        <div>
          <h2 className="g-h2">
            공인 복합연비 계산식과 에너지소비효율등급
          </h2>
          <p className="g-p">
            국내 공인 복합연비는 도심 모드와 고속도로 모드에서 각각 측정한 연비를 55 : 45로 합친 값인데, 단순 평균이 아니라 연료 소비량(L/km)을 가중하는
            <strong> 조화평균</strong>입니다 — 복합 = 1 ÷ (0.55 ÷ 도심 + 0.45 ÷ 고속). 도심 12 km/L·고속 16 km/L인 차라면 복합 {EX_COMBINED.toFixed(1)} km/L로,
            55 : 45 가중 산술평균({EX_ARITH.toFixed(1)} km/L, 단순 평균은 {EX_SIMPLE.toFixed(1)} km/L)보다 낮습니다. 같은 거리를 달리면 연비가 나쁜 구간에서 연료를 더 많이 쓰기 때문입니다. 2012년 도입된 신연비 제도부터는
            급가속·에어컨·저온 시동 같은 실제 주행 조건을 반영하는 5-cycle 보정식을 거쳐 표시하므로, 그 이전 차량의 표시 연비와 직접 비교하면 안 됩니다.
          </p>
          <p className="g-p">
            연비 변환 탭의 결과 카드에 뜨는 등급은 입력한 km/L를 아래 경계에 대입한 참고치입니다. 위 예시에서 55 : 45 가중 산술평균 {EX_ARITH.toFixed(1)}을 넣으면 {gradeOf(EX_ARITH)},
            실제 복합연비 {EX_COMBINED.toFixed(1)}을 넣으면 {gradeOf(EX_COMBINED)}으로 등급이 갈립니다 — 도심·고속 연비를 따로 알 때는 반드시 조화평균으로 합쳐서 넣으세요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['등급', '복합연비 (km/L)', 'L/100km 환산'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GRADES.map(([g, lo, hi], i) => (
                  <tr key={g} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{g}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>
                      {hi === null ? `${lo.toFixed(1)} 이상` : lo === 0 ? `${hi.toFixed(1)} 이하` : `${lo.toFixed(1)} ~ ${hi.toFixed(1)}`}
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
                      {hi === null ? `${(100 / lo).toFixed(2)} 이하` : lo === 0 ? `${(100 / hi).toFixed(2)} 이상` : `${(100 / hi).toFixed(2)} ~ ${(100 / lo).toFixed(2)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            휘발유·경유·LPG·하이브리드 승용차의 복합연비 기준(한국에너지공단 자동차 에너지소비효율 표시 제도). 전기차 전비(km/kWh)는 이 km/L 등급표로 판정하지 않습니다.
            실제 등급은 공인 복합연비로 매겨져 차량에 부착된 에너지소비효율 라벨에 표시됩니다.
          </p>
        </div>

        {/* ── 4-1. 연료별 100km 비용 비교 ── */}
        <div>
          <h2 className="g-h2">
            연료별 100km 주행 비용 비교
          </h2>
          <p className="g-p">
            {FUEL_PRICE_MONTH} 기준 한국 평균 단가 추정. 실제는 차종·운전 습관·계절·충전 환경에 따라 ±20% 이상 차이.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['연료', '평균 효율', '단가', '100km 비용'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { f: '⛽ 휘발유',         e: '12 km/L',     p: `${won(GASOLINE_PRICE)}원/L`, c: `약 ${won(round100(per100km(12, GASOLINE_PRICE)))}원` },
                  { f: '⛽ 경유(디젤)',     e: '14 km/L',     p: `${won(DIESEL_PRICE)}원/L`, c: `약 ${won(round100(per100km(14, DIESEL_PRICE)))}원` },
                  { f: '🔥 LPG',           e: '9 km/L',      p: '약 1,100원/L', c: '약 12,200원' },
                  { f: '🍃 하이브리드',     e: '20 km/L',     p: `${won(GASOLINE_PRICE)}원/L`, c: `약 ${won(round100(per100km(20, GASOLINE_PRICE)))}원` },
                  { f: '🔌 전기 (완속)',    e: '5 km/kWh',    p: `${EV_SLOW_RATE.toFixed(1)}원/kWh`,  c: `약 ${won(round100(per100km(5, EV_SLOW_RATE)))}원` },
                  { f: '🔌 전기 (급속)',    e: '5 km/kWh',    p: `${EV_FAST_RATE.toFixed(1)}원/kWh`,  c: `약 ${won(round100(per100km(5, EV_FAST_RATE)))}원` },
                  { f: '🔌 전기 (초급속)',  e: '5 km/kWh',    p: `${EV_ULTRA_RATE.toFixed(1)}원/kWh`,  c: `약 ${won(round100(per100km(5, EV_ULTRA_RATE)))}원` },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.f}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.e}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{r.p}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            기준: {FUEL_PRICE_MONTH} · 출처: 오피넷(휘발유·경유 — {FUEL_PRICE_AS_OF} 전국 평균, LPG는 1,100원대 어림값), 기후에너지환경부(전기 — 공공 충전요금 5단계 개편 확정안, 2026-07-01 발표·2026-08-01 시행: 완속 30kW 미만 {EV_SLOW_RATE.toFixed(1)}원 · 급속 100~200kW {EV_FAST_RATE.toFixed(1)}원 · 초급속 200kW 이상 {EV_ULTRA_RATE.toFixed(1)}원/kWh. 2026-07-31까지는 기존 2단계 요금 100kW 미만 324.4원 · 100kW 이상 347.2원 적용)
          </p>
          <Callout tone="tip">
            같은 거리라도 <strong>전기차(완속) vs 휘발유</strong>는 약 <strong>{EV_VS_GAS.toFixed(1)}배</strong> 비용 차이. 단, 차량 가격·배터리 교체비·세제 혜택을 종합한 5년 TCO(총 소유비용)는 차종마다 다릅니다.
          </Callout>
        </div>

        {/* ── 4-2. 연비 향상 실전 팁 ── */}
        <div>
          <h2 className="g-h2">
            연비 향상 실전 팁 — 같은 차로 +15~20%
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {[
              { t: '🛞 타이어 공기압', d: '운전석 도어 라벨의 권장 공기압을 유지하고 월 1회 점검. 공기압 부족 시 연비가 최대 3%까지 손실됩니다(미국 DOE). 과충전은 접지력·제동에 불리하니 금물.', impact: '+3%' },
              { t: '🚀 부드러운 가속', d: '급가속·급제동·과속 같은 공격적 운전은 고속도로에서 15~30%, 가다 서다 하는 시내에서 10~40%까지 연비를 떨어뜨립니다(미국 DOE). 정속 우선.', impact: '+10%' },
              { t: '❄️ 에어컨 사용',   d: '무더운 날 짧은 거리에서는 에어컨이 연비를 25% 넘게 떨어뜨릴 수 있습니다(미국 DOE). 저속에선 창문 환기, 고속에선 창문을 열면 공기저항이 커지니 에어컨이 유리.', impact: '+5%' },
              { t: '📦 짐 무게',       d: '짐 45kg(100파운드)마다 연비 약 1% ↓, 차가 작을수록 영향이 큽니다(미국 DOE). 트렁크 정리.', impact: '+1%' },
              { t: '⛽ 만탱크 vs 반탱크', d: '휘발유 50L는 약 37kg(밀도 약 0.74). 반만 채우면 약 18kg 가벼워지지만 위 기준으로 0.4% 안팎이라, 주유소를 더 자주 들르면 오히려 손해일 수 있습니다.', impact: '+0.4%' },
              { t: '🛠️ 정기 점검',    d: '정비 불량으로 배출가스 검사에 걸릴 정도인 차를 손보면 평균 4%, 권장 점도 엔진오일은 1~2% 개선(미국 DOE). 최신 전자제어 엔진은 에어필터 교체로 연비가 아니라 가속 성능이 좋아집니다.', impact: '+4%' },
            ].map((r, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <p style={{ fontSize: '13px', color: 'var(--text)', fontWeight: 700, margin: 0 }}>{r.t}</p>
                  <span style={{ fontSize: '12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.impact}</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.7, margin: 0 }}>{r.d}</p>
              </div>
            ))}
          </div>
          <p className="g-note">
            ※ 누적 효과로 같은 차량에서 <strong style={{ color: 'var(--text)' }}>+15~20% 연비 개선</strong>이 가능합니다. 평균 연비 12~15km/L 차량 기준, 연 15,000km 운행 시 연 약 {man(SAVE_MIN)}~{man(SAVE_MAX)}만원 절약 (연비가 좋을수록 절약액은 줄어듭니다).
          </p>
        </div>

        {/* ── 5. 자주 검색되는 변환 ── */}
        <div>
          <h2 className="g-h2">
            자주 검색되는 변환
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            {[
              { q: '30 mpg(US)는 km/L?',      a: '약 12.75 km/L', sub: '30 ÷ 2.35215 = 12.75' },
              { q: 'L/100km 7은 km/L?',      a: '약 14.3 km/L',  sub: '100 ÷ 7 = 14.29' },
              { q: '50 MPGe는 km/kWh?',      a: '약 2.39 km/kWh', sub: '(50 × 1.60934) ÷ 33.7 = 2.39' },
              { q: '20 km/L은 L/100km?',      a: '5.0 L/100km',   sub: '100 ÷ 20 = 5.0' },
              { q: '150 Wh/km은 km/kWh?',    a: '약 6.67 km/kWh', sub: '1000 ÷ 150 = 6.67' },
              { q: '40 mpg(US) vs 40 mpg(UK)', a: '17.0 vs 14.2 km/L', sub: 'UK 갤런이 더 커서 같은 mpg면 km/L↓' },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '4px', fontWeight: 600 }}>Q. {c.q}</p>
                <p style={{ fontSize: '17px', color: 'var(--accent)', fontWeight: 800, fontFamily: 'var(--font-sans)', marginBottom: '4px', letterSpacing: '-0.3px' }}>{c.a}</p>
                <p style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1.6 }}>{c.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6. FAQ ── */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* FAQ 직후 광고 슬롯 */}
        <AdSlot position="between-tools" minHeight={250} />

        {/* ── 7. 관련 도구 ── */}
        <div>
          <h2 className="g-h2">
            함께 쓰면 좋은 도구
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/finance/car-cost',     icon: '🚗', name: '자동차 유지비 계산기', desc: '유류비·보험·소모품·감가상각 환산' },
              { href: '/tools/unit/converter',       icon: '📐', name: '단위 변환기',           desc: '길이·무게·부피 등 통합 변환' },
              { href: '/tools/unit/battery',         icon: '🔋', name: '배터리 용량 변환기',     desc: 'mAh·Wh·Ah 변환' },
              { href: '/tools/unit/tire-pressure',   icon: '🛞', name: '타이어 공기압 변환기',   desc: 'psi·kPa·bar 즉시 변환' },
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
