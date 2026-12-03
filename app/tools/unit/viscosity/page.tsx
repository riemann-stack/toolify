import Link from 'next/link'
import ViscosityClient from './ViscosityClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import { FLUID_REFS, SAE_GRADES, convertAll, matchSae, matchIsoVg } from './viscosityData'
import ToolPage from '@/components/ToolPage'
import UpdatedMeta from '@/components/UpdatedMeta'

export const metadata = buildMetadata({
  path: '/tools/unit/viscosity',
  title: '점도(Viscosity) 변환기 — cP·cSt·SUS·SAE J300·ISO VG',
  description:
    'cP(mPa·s)·cSt·SUS·Pa·s 점도 단위 동시 환산 + SAE J300 고온(100°C) 등급 ↔ cSt 매칭(0W·5W 저온 등급은 별도 시험) + ISO VG 산업 윤활유. 자동차 DIY·산업 정비용.',
  keywords: [
    '점도 변환', '점도 환산', 'cP cSt 변환',
    '센티포아즈', '센티스토크', 'mPa s',
    'SAE J300', '0W-20', '5W-30', '엔진오일 등급',
    'ISO VG', '유압유 점도', '기어유 점도',
    'SUS Saybolt', '동점도', '절대점도',
    '윤활유 선택', '자동차 오일', '미션오일',
    '점도 계산기', '오일 점도',
  ],
})

// SAE J300 HTHS(150°C·10⁶ s⁻¹ 고온 고전단 점도) 최소값, mPa·s — 100°C 동점도 범위는 viscosityData.SAE_GRADES 단일 소스
const HTHS_MIN: Record<string, string> = {
  'xW-8': '1.7', 'xW-12': '2.0', 'xW-16': '2.3', 'xW-20': '2.6', 'xW-30': '2.9',
  'xW-40': '3.5 (0W·5W·10W-40) / 3.7 (15W·20W·25W-40)', 'xW-50': '3.7', 'xW-60': '3.7',
}
// SAE J300 저온(W) 등급 요건: [등급, CCS 최대 mPa·s @온도, MRV 최대 mPa·s @온도, 100°C 동점도 최소 cSt]
const W_GRADES: [string, string, string, string][] = [
  ['0W', '6,200 @ −35°C', '60,000 @ −40°C', '3.8'],
  ['5W', '6,600 @ −30°C', '60,000 @ −35°C', '3.8'],
  ['10W', '7,000 @ −25°C', '60,000 @ −30°C', '4.1'],
  ['15W', '7,000 @ −20°C', '60,000 @ −25°C', '5.6'],
  ['20W', '9,500 @ −15°C', '60,000 @ −20°C', '5.6'],
  ['25W', '13,000 @ −10°C', '60,000 @ −15°C', '9.3'],
]
// 계산 예시 — 도구와 같은 convertAll·matchSae·matchIsoVg로 빌드 시 계산
const EX_OIL = convertAll('cst', 10, 0.87)
// 0.87은 실온 밀도 — 100°C에서는 열팽창으로 약 0.82까지 낮아짐 (예시 보정용)
const EX_OIL_HOT = convertAll('cst', 10, 0.82)
const EX_OIL_SAE = matchSae(10).map(g => g.grade).join('·')
const EX_VG = convertAll('cst', 46, 0.87)
const EX_VG_MATCH = matchIsoVg(46)
const EX_OVERLAP = matchSae(8).map(g => g.grade).join('·')
// cP 값을 cSt 칸에 그대로 넣으면 입력값 = 실제 cSt × ρ → 실제보다 (1 − ρ)만큼 작게 잡힘
const CP_AS_CST_ERR = Math.round((1 - 0.87) * 100)

const FAQ_LD = [
              {
                q: '0W-20과 5W-30 중 뭘 넣어야 하나요?',
                a: '<strong>차량 매뉴얼·주유구 캡 표기 우선</strong>. 최신 한국·일본 승용차(현대·기아·도요타·혼다)는 연비 우선으로 0W-20·5W-20을 권장. 유럽차(BMW·메르세데스)는 전통적으로 5W-30·5W-40이 흔하지만, 최신 모델은 0W-20 전용 승인 규격(BMW LL-17 FE+, MB 229.71)을 지정하기도 해 승인 규격 확인이 필수. 고출력 터보·고연식·고온 환경은 한 등급 위(예: 5W-30 → 5W-40)를 고려할 수 있지만, 매뉴얼을 크게 벗어나는 등급은 보증·연비 모두 손해입니다.',
              },
              {
                q: 'cP와 cSt 중 어느 게 더 정확한 점도 지표인가요?',
                a: '용도가 다릅니다. <strong>cP(절대점도)</strong>는 두 평면 사이 마찰력을 직접 측정해 물리적 의미가 명확 — 학술·연구·정밀 측정에 적합. <strong>cSt(동점도)</strong>는 중력 낙하 시간으로 측정해 측정이 간편 — 윤활유 카탈로그·SAE/ISO 표준이 cSt를 채택한 이유. 본질적으로 같은 점성도를 다른 방식으로 표현한 것이며 밀도로 정확히 변환됩니다.',
              },
              {
                q: 'SUS는 왜 다른 단위들과 정확히 변환이 어렵나요?',
                a: 'SUS(Saybolt Universal Seconds)는 <strong>표준 컵에서 60mL의 액체가 흘러나오는 시간</strong>을 직접 측정하는 단위입니다. 컵 구조의 비선형성 때문에 cSt와 단순 비례하지 않으며, 특히 32~100 SUS 영역은 보정이 큽니다. 본 도구는 <strong>ASTM D2161 공식 계산식</strong>(다항 보정 포함)을 전 구간에 사용해요. 점도가 높아질수록 <code style="color: var(--text)">SUS ≈ 4.632 × cSt</code> 선형 근사로 수렴하지만 ±1% 이내로 맞는 건 약 180 SUS(≈38 cSt)부터이고, D2161이 공식 선형 구간으로 규정하는 것은 75 cSt(≈348 SUS) 이상입니다. SUS 자체는 32.0초(=1.81 cSt)부터 정의되고, 현행 D2161은 SUS를 레거시 단위로 보아 mm²/s(cSt) 사용을 권장합니다.',
              },
              {
                q: '엔진오일 점도지수(VI)가 뭔가요?',
                a: '<strong>Viscosity Index(VI)</strong> — 온도 변화에 따른 점도 변화량을 나타내는 무차원 지수. 100이 기준이고 높을수록 온도에 둔감. 광유는 VI 80~110, 합성유는 130~180+. <strong>다등급 오일은 W 등급과 고온 등급의 간격이 넓을수록 높은 VI가 필요</strong>합니다 — 간격이 좁은 15W-40 광유는 VI 130~145로도 성립하고, 0W-20처럼 간격이 넓은 합성유는 통상 VI 160 이상이에요(SAE J300 자체는 VI를 요건으로 두지 않습니다). 카탈로그에 VI가 표기되어 있다면 클수록 광범위 온도에서 안정적이라는 뜻.',
              },
              {
                q: '엔진오일 등급을 올리면 연비가 떨어지나요?',
                a: '<strong>네, 일반적으로</strong>. 0W-20 → 5W-30 → 10W-40으로 점도가 올라갈수록 엔진 내부 저항이 증가해 연비 1~3% 감소가 보고됩니다. 최신 엔진은 0W-20 이하 저점도 오일에 최적화되어 더 점도 높은 오일을 넣으면 연비·동력 모두 손해. 다만 노후 엔진은 약간 점도 높은 오일로 누유·소음 감소 효과를 보기도 합니다(임시방편).',
              },
              {
                q: 'SAE 등급과 ISO VG 등급은 직접 변환되나요?',
                a: '<strong>정확한 1:1 변환은 불가</strong>합니다. SAE는 W 등급별 저온(−10~−40°C)과 100°C·150°C(HTHS), ISO VG는 40°C 단일 온도로 측정해 기준 자체가 달라요. 대략적으로 ISO VG 68 ≈ SAE 20W-20, VG 100 ≈ SAE 30, VG 150 ≈ SAE 40, VG 220 ≈ SAE 50 (단등급 비교) 정도이지만, 다등급(0W-30 등)은 단순 매핑이 어렵습니다. 본 도구의 점도 입력을 활용하면 동일 cSt에서 두 등급을 동시에 확인 가능합니다.',
              },
              {
                q: '꿀·케첩 같은 비뉴턴 유체는 왜 단일 점도 값이 안 나오나요?',
                a: '뉴턴 유체(물·오일 등)는 전단속도와 무관하게 점도가 일정하지만, <strong>비뉴턴 유체</strong>는 흐름 속도·압력에 따라 점도가 변합니다. 케첩은 흔드는 동안만 묽어지고(전단희석), 옥수수 전분물은 빠르게 누르면 단단해져요(전단증점). 이런 유체의 점도는 <strong>특정 전단속도에서의 값</strong>으로만 의미가 있어 단일 cP 표기가 부정확합니다.',
              },
              {
                q: '브레이크액 DOT 등급은 점도와 다른가요?',
                a: '맞습니다. <strong>DOT 3/4/5/5.1은 비등점·습기 흡수 기준</strong>이지 점도 등급이 아닙니다. 다만 미국 FMVSS No. 116은 등급별 저온 점도 상한도 함께 명시합니다 — -40°C에서 DOT 3는 1,500, DOT 4는 1,800, DOT 5·5.1은 900 mm²/s 이하(100°C에서는 공통 1.5 mm²/s 이상). 등급별 상한이 최대 2배 차이 나지만 모두 같은 자릿수의 저온 한도라서, 브레이크액은 <strong>비등점·흡습성 우선</strong>으로 등급을 선택하면 점도는 규격이 함께 보증합니다.',
              },
            ]

export default function ViscosityPage() {
  return (
    <ToolPage width={880} slug="/tools/unit/viscosity">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/unit/viscosity" />점도(Viscosity) 변환기
      </h1>
      <p className="tp-lead">
        <strong style={{ color: 'var(--text)' }}>cP·cSt·SUS·Pa·s</strong> 동시 환산 + SAE J300 엔진오일·ISO VG 산업 윤활유 매칭. 자동차 DIY·정비용.
      </p>

      <UpdatedMeta
        date="2026년 9월"
        basis="cP↔cSt는 ν = μ/ρ, SUS는 ASTM D2161 계산식(100°F), 엔진오일 등급은 SAE J300, 산업 윤활유 등급은 ISO 3448(40°C 중심값 ±10%) 기준"
        sources={[
          { label: 'SAE J300 엔진오일 점도 분류', href: 'https://www.sae.org/standards/content/j300_202405/' },
          { label: 'ASTM D2161 Saybolt 점도 환산', href: 'https://www.astm.org/d2161-19.html' },
          { label: 'NIST SP 811 SI 단위 환산 지침', href: 'https://www.nist.gov/pml/special-publication-811' },
        ]}
      />

      <ViscosityClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>

        {/* 1. 절대 vs 동 */}
        <section>
          <h2 className="g-h2">절대점도 vs 동점도 — 무엇이 다른가</h2>
          <p className="g-p">
            점도에는 두 종류가 있고, <strong style={{ color: 'var(--text)' }}>밀도(ρ)로 서로 변환</strong>됩니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {[
              { t: '절대점도 μ (Dynamic)',  d: 'cP = mPa·s', desc: '두 평행판 사이 유체를 끌 때 필요한 힘. 정량적·물리적 의미가 직관적', c: 'var(--success)' },
              { t: '동점도 ν (Kinematic)',  d: 'cSt = mm²/s', desc: '중력에 의해 자유낙하하는 유체 거동. 오일 카탈로그·SAE/ISO 표준', c: 'var(--cat-health)' },
              { t: '관계식',               d: 'ν = μ / ρ', desc: '밀도 1.0(물)이면 두 값이 같아지지만, 오일(ρ≈0.87)은 다름', c: 'var(--warning)' },
              { t: 'SI 단위',              d: 'Pa·s = 1000 cP', desc: '학술·연구용 SI. 산업 현장은 거의 안 씀', c: 'var(--cat-art)' },
            ].map((g, i) => (
              <div key={i} style={{ background: 'var(--bg2)', borderLeft: `3px solid ${g.c}`, borderRadius: 10, padding: '12px 14px' }}>
                <p style={{ fontSize: 13, color: g.c, fontWeight: 700, margin: '0 0 4px', fontFamily: 'var(--font-sans)' }}>{g.t}</p>
                <p style={{ fontSize: 16, color: 'var(--text)', fontWeight: 800, margin: '0 0 6px', fontFamily: 'var(--font-sans)' }}>{g.d}</p>
                <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>{g.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 1b. 자주 찾는 변환 */}
        <section>
          <h2 className="g-h2">자주 찾는 변환 3가지</h2>
          <p className="g-p">
            실무에서 반복해서 찾게 되는 관계는 대부분 이 세 가지입니다 — 전부 본 도구가 내부 계산에 쓰는 공식 그대로예요.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {[
              { t: '1 cSt = 1 mm²/s', d: '1 cP = 1 mPa·s', desc: '표기만 다른 완전히 같은 값. 오일 카탈로그의 mm²/s는 그대로 cSt로, 데이터시트의 mPa·s는 그대로 cP로 읽으면 됩니다.', c: 'var(--success)' },
              { t: 'cP ↔ cSt — 밀도가 다리', d: 'cSt = cP ÷ ρ', desc: '물(ρ 1.00)은 두 값이 같고, 엔진오일(ρ≈0.87)은 10 cSt = 8.7 cP. 밀도를 모르면 위 계산기의 밀도 프리셋을 쓰세요.', c: 'var(--cat-health)' },
              { t: 'SI · 레거시 단위', d: '1 Pa·s = 1,000 cP', desc: 'SUS는 32.0초(= 1.81 cSt)부터만 정의됩니다(ASTM D2161 측정 하한) — 그 미만은 환산 자체가 불가.', c: 'var(--warning)' },
            ].map((g, i) => (
              <div key={i} style={{ background: 'var(--bg2)', borderLeft: `3px solid ${g.c}`, borderRadius: 10, padding: '12px 14px' }}>
                <p style={{ fontSize: 13, color: g.c, fontWeight: 700, margin: '0 0 4px', fontFamily: 'var(--font-sans)' }}>{g.t}</p>
                <p style={{ fontSize: 16, color: 'var(--text)', fontWeight: 800, margin: '0 0 6px', fontFamily: 'var(--font-sans)' }}>{g.d}</p>
                <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>{g.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. SAE J300 */}
        <section>
          <h2 className="g-h2">SAE J300 — 엔진오일 등급의 의미</h2>
          <p className="g-p">
            <strong style={{ color: 'var(--text)' }}>0W-20</strong>처럼 두 숫자로 표기되는 SAE J300 다등급(multigrade) 오일은:
          </p>
          <ul style={{ paddingLeft: 18, fontSize: 13, color: 'var(--muted)', lineHeight: 1.95 }}>
            <li><strong style={{ color: 'var(--text)' }}>앞 숫자 + W (Winter)</strong> — 저온 시동성. 숫자가 낮을수록 영하에서 잘 흐름. <code style={{ color: 'var(--text)' }}>0W &lt; 5W &lt; 10W</code>.</li>
            <li><strong style={{ color: 'var(--text)' }}>뒷 숫자</strong> — 100°C 고온 동점도(cSt) 범위와 150°C 고온 고전단 점도(HTHS) 하한. 클수록 고온에서 더 점성 유지. 범위는 아래 표 참고.</li>
            <li><strong style={{ color: 'var(--text)' }}>다등급의 이점</strong> — 저온 시동성과 고온 안정성을 동시에 확보(점도지수 향상제 첨가).</li>
            <li><strong style={{ color: 'var(--text)' }}>차량별 권장</strong> — 반드시 차량 매뉴얼·주유구 캡을 확인. 잘못된 등급은 연비·엔진 보호 모두 저하.</li>
          </ul>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['고온 등급', '100°C 동점도 (cSt)', 'HTHS 최소 (mPa·s @150°C)', '도구 표시 용도'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SAE_GRADES.map((g, i) => (
                  <tr key={g.grade} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--accent-ink)', fontWeight: 700 }}>{g.grade}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)' }}>{g.minCst} 이상 ~ {g.maxCst} 미만</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)' }}>{HTHS_MIN[g.grade]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{g.hint}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            앞의 W 숫자는 영하 온도가 아니라 <strong>저온 시험을 통과한 등급 이름</strong>입니다. 0W는 &lsquo;0°C용&rsquo;이 아니라 −35°C에서 시동 모터가 크랭크축을 돌릴 수 있는지(CCS),
            −40°C에서 오일 펌프가 오일을 빨아올릴 수 있는지(MRV)를 통과했다는 뜻입니다. 저점도 고온 등급(8·12·16·20)은 100°C 동점도 범위가 서로 겹치기 때문에,
            J300은 150°C 고전단 점도(HTHS) 하한으로 등급을 가릅니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['저온 등급', 'CCS 최대 (mPa·s)', 'MRV 최대 (mPa·s)', '100°C 동점도 최소 (cSt)'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {W_GRADES.map((r, i) => (
                  <tr key={r[0]} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--accent-ink)', fontWeight: 700 }}>{r[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)' }}>{r[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)' }}>{r[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            SAE J300 기준. CCS는 저온 크랭킹 점도(ASTM D5293), MRV는 미니 로터리 점도(ASTM D4684)로 측정하며 항복응력이 없어야 합니다. 본 도구는 100°C 고온 등급만 판정하며 저온 등급은 판정하지 않습니다.
          </p>
        </section>

        {/* 2b. 온도 민감성 */}
        <section>
          <h2 className="g-h2">온도가 오르면 점도는 뚝 떨어진다</h2>
          <p className="g-p">
            점도는 온도에 극도로 민감한 물성입니다. 본 도구의 프리셋·참고값(문헌 통용치)을 나란히 놓기만 해도 낙차가 그대로 보입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['유체 (본 도구 기준값)', '낮은 온도', '높은 온도', '변화 폭'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['물', '1.0 cP @20°C', '0.65 cP @40°C', '20°C 상승에 약 35% 감소'],
                  ['엔진오일 (프리셋)', '90 cSt @40°C', '10 cSt @100°C', '60°C 상승에 1/9로 감소'],
                  ['SAE 30 모터오일 (참고값)', '~250 cP @20°C (ρ 0.87 환산 시 약 287 cSt)', '~9.5 cSt @100°C', '동점도 기준 약 1/30'],
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600 }}>{row[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            겨울 아침 시동 직후 오일이 뻑뻑한 이유가 바로 이것입니다. 정상 운전 온도(100°C)에서 10 cSt인 엔진오일이 40°C만 돼도 9배인 90 cSt — 기온이 영하로 내려가는 겨울 새벽엔 이 경향이 그대로 이어져 훨씬 되직한 상태로 시동을 걸게 됩니다. SAE J300이 100°C 동점도(뒷 숫자)와 별개로 저온 W 등급을 CCS·MRV 저온 시험으로 따로 판정하는 것도, 본 도구가 측정 온도(@40°C·@100°C) 토글을 두는 것도 같은 이유예요 — <strong style={{ color: 'var(--text)' }}>측정 온도가 다르면 같은 숫자라도 전혀 다른 유체</strong>입니다.
          </p>
        </section>

        {/* 3. ISO VG */}
        <section>
          <h2 className="g-h2">ISO VG — 산업용 윤활유 등급 (ISO 3448)</h2>
          <p className="g-p">
            산업용 윤활유(유압유·기어유·터빈유)는 <strong style={{ color: 'var(--text)' }}>ISO Viscosity Grade</strong>로 분류됩니다. VG 번호 = <strong>40°C 동점도의 중심값(cSt)</strong>이며 ±10% 허용. 예를 들어 VG 46은 41.4~50.6 cSt @40°C.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 500 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['VG', '범위 (cSt @40°C)', '대표 용도'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['VG 32',  '28.8~35.2',  '유압유 표준 (실내)'],
                  ['VG 46',  '41.4~50.6',  '유압유 표준 (옥외)'],
                  ['VG 68',  '61.2~74.8',  '중부하 유압·기어'],
                  ['VG 100', '90.0~110.0', '경기어·고온 베어링'],
                  ['VG 220', '198~242',    '기어유 (중형)'],
                  ['VG 460', '414~506',    '고하중 기어·웜기어'],
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--accent)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{row[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{row[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3a. 계산 예시 · 자주 하는 실수 */}
        <section>
          <h2 className="g-h2">계산 예시 — 도구가 실제로 내놓는 값</h2>
          <p className="g-p">
            도구는 어떤 단위로 입력하든 먼저 동점도(cSt)로 바꾼 뒤 나머지를 계산합니다. cP·Pa·s 입력은 밀도로 나누고(cSt = cP ÷ ρ),
            SUS 입력은 ASTM D2161 계산식을 거꾸로 풀어 cSt를 구합니다. 그다음 측정 온도 토글이 @100°C면 SAE 고온 등급을, @40°C면 ISO VG 등급을 찾습니다.
          </p>
          <ul className="g-list">
            <li>
              <strong>기본값 10 cSt · 밀도 0.87 · @100°C</strong> — 절대점도 {EX_OIL.cp.toFixed(2)} cP({EX_OIL.pas.toFixed(4)} Pa·s)
              (0.87은 실온 밀도 기준 — 100°C에서는 밀도가 약 0.82로 낮아 실제 절대점도는 약 {EX_OIL_HOT.cp.toFixed(1)} cP),
              SUS 약 {Math.round(EX_OIL.sus)}초, SAE 고온 등급 {EX_OIL_SAE}. 10은 30 등급 범위(9.3 이상 12.5 미만) 안에 있습니다.
            </li>
            <li>
              <strong>유압유 46 cSt · 밀도 0.87 · @40°C</strong> — {EX_VG.cp.toFixed(1)} cP, SUS 약 {Math.round(EX_VG.sus)}초,
              ISO {EX_VG_MATCH ? `VG ${EX_VG_MATCH.vg}(${EX_VG_MATCH.minCst}~${EX_VG_MATCH.maxCst} cSt)` : '해당 없음'}.
            </li>
            <li>
              <strong>8.0 cSt · @100°C</strong> — {EX_OVERLAP} 두 등급이 함께 표시됩니다. 16 등급(6.1~8.2)과 20 등급(6.9~9.3)의 범위가 겹치는 구간이라,
              실제 등급은 제품 사양서의 HTHS 값으로 확인해야 합니다.
            </li>
          </ul>
          <p className="g-p">
            가장 흔한 실수는 <strong>데이터시트의 cP 값을 cSt 칸에 그대로 넣는 것</strong>입니다. 밀도 0.87인 엔진오일이라면 동점도가 실제보다 약 {CP_AS_CST_ERR}% 작게 잡혀
            등급 경계 근처에서 한 등급이 틀어질 수 있습니다. 다음으로 흔한 실수는 측정 온도를 섞는 것입니다 — 40°C 값으로 SAE 등급을 찾거나 100°C 값으로 ISO VG를 찾으면
            전혀 다른 등급이 나옵니다. 밀도 역시 온도에 따라 변하므로 cP↔cSt 환산값은 시료 온도에서의 밀도를 넣었을 때 가장 정확합니다. 정비 현장에서 오일 선택이 애매하면
            계산값보다 차량 매뉴얼의 점도 등급과 제조사 승인 규격(API·ACEA·제조사 규격)을 우선하고, 산업 설비는 장비 제조사 윤활 지침을 따르세요.
          </p>
        </section>

        {/* 3b. 일상 유체 점도 표 */}
        <section>
          <h2 className="g-h2">일상 유체 점도 한눈에</h2>
          <p className="g-p">
            공기 0.018 cP에서 도로 아스팔트용 역청 ~10⁸ cP까지 — 같은 &lsquo;점도&rsquo;라는 물성이 수십억 배 스케일로 벌어집니다. 아래는 <strong style={{ color: 'var(--text)' }}>본 도구의 참고값(문헌 통용치)</strong>을 그대로 옮긴 표입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['유체', '절대점도', '측정 온도', '비고'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FLUID_REFS.map((f, i) => (
                  <tr key={f.name} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 600 }}>{f.emoji} {f.name}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--accent)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{f.cp}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{f.temp ?? '—'}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{f.note ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            케첩·땅콩버터처럼 &lsquo;비뉴턴 유체&rsquo;로 표시된 값은 특정 전단속도에서의 통용치입니다 — 흔들거나 누르는 정도에 따라 점도 자체가 변해서 단일 값으로 못 박을 수 없어요(아래 FAQ 참고). 위 계산기에 값을 넣을 때는 측정 온도가 표와 같은 조건인지부터 확인하세요.
          </p>
        </section>

        {/* 4. FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 5. 함께 쓰면 좋은 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
            {[
              { href: '/tools/unit/hardness',      icon: '🛠️', name: '경도(Hardness) 변환기', desc: 'HRC·HV·HB 등 강재 경도 환산' },
              { href: '/tools/unit/converter',     icon: '📐', name: '단위 변환기',          desc: '길이·면적·무게·부피 통합' },
              { href: '/tools/finance/car-cost',   icon: '🚗', name: '자동차 유지비',         desc: '유류·오일·소모품 연간 비용' },
              { href: '/tools/finance/car-tax',    icon: '🧾', name: '자동차 세금',           desc: '취득세·자동차세·유류세' },
              { href: '/tools/unit/fuel-economy',  icon: '⛽', name: '연비 변환기',           desc: 'km/L·MPG·L/100km' },
              { href: '/tools/unit/tire-pressure', icon: '🛞', name: '타이어 공기압',         desc: 'psi·kPa·bar 변환' },
            ].map((tool, i) => (
              <Link key={i} href={tool.href} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px', textDecoration: 'none', display: 'grid', gridTemplateColumns: '32px 1fr', gap: '10px', alignItems: 'center', color: 'inherit' }}>
                <span style={{ fontSize: '22px' }}>{tool.icon}</span>
                <div>
                  <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)', marginBottom: '2px' }}>{tool.name}</p>
                  <p style={{ fontSize: '12px', color: 'var(--muted)' }}>{tool.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
