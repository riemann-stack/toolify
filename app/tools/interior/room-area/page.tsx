import Link from 'next/link'
import RoomAreaClient from './RoomAreaClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import Callout from '@/components/Callout'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/interior/room-area',
  title: '공간 면적 계산기 — 벽·바닥·천장·평수·부피 한 번에',
  description: '벽·바닥·천장·평수·부피 한 번에 — 도배·페인트·에어컨 평형 계산의 기본. 평수↔㎡ 환산표, 창문·문 차감 기준, 한국 아파트 천장 높이 표준과 ㄱ자 방·경사 천장 계산법까지.',
  keywords: ['공간면적계산기', '방면적계산', '벽면적계산기', '평수계산기', '바닥면적', '천장면적', '방크기계산', '인테리어면적'],
})

/* 가이드 수치는 계산기(RoomAreaClient)와 같은 식·상수로 빌드 시 계산한다 */
const PYUNG_TO_M2 = 3.3058   // 계산기와 같은 값 — 정확히는 1평 = (6자)² = (60/33 m)² = 400/121 ㎡ = 3.305785…
const PYUNG_ROWS = [5, 7, 10, 15, 20, 24, 30, 40]
const M2_ROWS = [39, 49, 59, 74, 84, 101, 114]   // 분양 공고에 자주 보이는 주거전용면적(㎡)
const f1 = (v: number, d = 2) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d })

/* 계산 예시 — 간편 계산 탭을 m 입력으로 바꿨을 때의 기본값: 5.0 × 4.0m · 천장 2.4m · 표준 창 1.5×1.5m 1개 · 문 0.9×2.1m 1개 */
const EX = { w: 5, l: 4, h: 2.4, winW: 1.5, winH: 1.5, doorW: 0.9, doorH: 2.1 }
const EX_PERI = (EX.w + EX.l) * 2
const EX_FLOOR = EX.w * EX.l
const EX_WALL = EX_PERI * EX.h
const EX_WIN = EX.winW * EX.winH
const EX_DOOR = EX.doorW * EX.doorH
const EX_NET = EX_WALL - EX_WIN - EX_DOOR
const EX_VOL = EX_FLOOR * EX.h

const FAQ_LD = [
              {
                q: '벽 면적을 왜 두 가지로 계산하나요?',
                a: '용도가 다르기 때문입니다. <strong>"전체 벽 면적"</strong>은 둘레 × 천장 높이로 단열·방음 계획 시 사용합니다. <strong>"실제 벽 면적"</strong>은 창문·문을 뺀 값으로 도배·페인트 시공 시 사용합니다. 같은 방이라도 어떤 시공을 하느냐에 따라 다른 면적을 사용합니다.',
              },
              {
                q: '평수와 ㎡ 환산이 정확한가요?',
                a: '<strong>1평은 약 3.3058㎡</strong>입니다 (정확히는 3.305785…㎡, 일본식 척관법 6자×6자 기준이라 무한소수). 간이 계산 시 1평 = 3.3㎡로 사용해도 큰 차이는 없지만, 대형 면적(30평 이상)에서는 3.3058 정도까지 사용하는 것이 권장됩니다. 본 계산기는 3.3058을 적용합니다. 한국 부동산은 "공급면적"과 "전용면적"을 구분하므로 평수만으로는 실제 사용 면적을 정확히 알기 어렵습니다.',
              },
              {
                q: '천장 면적은 바닥 면적과 같나요?',
                a: '직사각형 방이라면 <strong>천장과 바닥 면적이 동일</strong>합니다 (가로 × 세로). 다만 다음 경우 차이가 납니다:<br/>• 천장에 등박스나 우물천장이 있는 경우 (천장 면적 ↑)<br/>• 복도·계단이 천장에 포함되는 경우<br/>• 천장 일부가 경사진 경우 (다락방 등)',
              },
              {
                q: '공간 부피는 언제 사용하나요?',
                a: '주로 <strong>환기 설계와 냉난방 여유 판단</strong>에 씁니다. 에어컨 평형은 KS C 9306 방식대로 바닥 면적(약 123W/㎡)으로 잡되, 천장이 높으면 부피가 커지는 만큼 여유를 둡니다. 환기 설비는 시간당 환기 횟수(공기 부피의 몇 배)로 계산하고, 실내 음향의 잔향 시간 계산에도 부피가 들어갑니다.',
              },
              {
                q: '한국 아파트 평수와 실제 사용 평수가 다른 이유는?',
                a: '한국 아파트의 <strong>"공급면적"은 전용면적 + 공용면적</strong>(엘리베이터·복도 등)을 포함합니다. 예를 들어 24평 아파트는 보통 전용면적 약 18~20평 정도입니다. 본 계산기에서 입력하는 가로·세로는 실제 거주 공간(전용면적)이 기준이 됩니다. 정확한 면적은 등기부등본 또는 건축물대장에서 확인할 수 있습니다.',
              },
              {
                q: '방이 ㄱ자 모양인데 어떻게 계산하나요?',
                a: '두 가지 방법이 있습니다 — ① <strong>[상세 계산 (방·벽별)] 탭</strong>에서 ㄱ자를 직사각형 2개로 나눠 각각 <strong>별도 방으로 입력</strong>하면 자동 합산됩니다. 큰 사각형에서 빠진 부분을 빼는 방식이 아니라, 실제로 채워진 두 사각형을 <strong>더하는</strong> 방식입니다(이 도구는 면적을 더하기만 합니다). 이때 <strong>바닥·부피는 정확</strong>하지만, 두 사각형이 맞닿는 안쪽 변은 양쪽 모두 벽으로 잡혀 <strong>벽 면적이 (맞닿은 길이 × 천장 높이 × 2)만큼 과다</strong> 계산되니 도배·페인트용 벽 면적에서는 이 내부 경계를 빼고 보세요. ② 빠른 계산 시 [간편 계산]에서 ㄱ자를 둘러싸는 큰 사각형 면적을 입력한 뒤, 빠진 부분(예: 1.5m × 1.5m = 2.25㎡)은 결과에서 직접 빼주세요. ㄱ자 모양은 <strong>외부 둘레가 늘어나는 만큼 벽 면적도 증가</strong>하므로 도배·페인트 계산 시 주의가 필요합니다.',
              },
              {
                q: '다락방·경사 천장은 어떻게 계산하나요?',
                a: '경사 천장은 평면 천장보다 면적이 큽니다. 계산 방법 — <strong>가로 × √(세로² + (최고높이 − 최저높이)²)</strong>. 예: 4m × 5m 다락방, 최저 1.2m / 최고 2.6m → 경사 길이 = √(5² + 1.4²) ≈ 5.19m → 경사 천장 = 4 × 5.19 ≈ 20.8㎡ (평면 천장 20㎡보다 4% 큼). 양쪽 측면도 사다리꼴(낮은벽 + 높은벽 합)로 별도 계산하며, 부피는 바닥 면적 × 평균 높이를 사용합니다. 정확한 시공량은 인테리어 업체와 상담하세요.',
              },
              {
                q: '3D 시각화의 박스가 실제 비율과 같나요?',
                a: '네, 본 도구의 3D 박스는 입력한 가로·세로·천장 높이를 <strong>정확한 비율</strong>로 표시합니다. 예 — 5m × 4m × 2.4m → 가로가 세로보다 25% 김, 정사각형 7m × 7m × 2.4m → 가로·세로 동일. <strong>캐비넷 투영(cabinet projection)</strong> 방식으로 깊이 방향만 50% 축소 표시하므로 실제 직육면체보다 약간 납작하게 보일 수 있습니다. 정확한 평면 비율은 함께 표시되는 <strong>평면도(top-down)</strong>에서 확인하세요.',
              },
            ]

export default function RoomAreaPage() {
  return (
    <ToolPage width={760} slug="/tools/interior/room-area">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/interior/room-area" />공간 면적 계산기
      </h1>
      <p className="tp-lead">
        벽·바닥·천장·평수·부피 한 번에 — <strong style={{ color: 'var(--text)' }}>도배·페인트·에어컨 평형</strong> 계산의 기본.
      </p>

      <UpdatedMeta
        date="2026년 9월"
        basis="1평 = 400/121㎡ ≈ 3.3058㎡(계산기 적용값) · 벽 면적 = 둘레 × 천장 높이 − 창·문 · 바닥면적·반자높이 산정은 건축법 시행령 제119조 · 공동주택 주거전용면적은 주택법 시행규칙 제2조(외벽 내부선 기준) · 국민주택규모 전용 85㎡(주택법) · 냉방 부하 약 123W/㎡(KS C 9306)"
        sources={[
          { label: '국가법령정보센터 — 건축법 시행령(면적 등의 산정방법)', href: 'https://www.law.go.kr/법령/건축법시행령' },
          { label: '국가법령정보센터 — 주택법(국민주택규모)', href: 'https://www.law.go.kr/법령/주택법' },
          { label: '국가법령정보센터 — 주택법 시행규칙(주거전용면적 산정)', href: 'https://www.law.go.kr/법령/주택법시행규칙' },
          { label: 'e나라표준인증 — KS C 9306 에어컨디셔너', href: 'https://standard.go.kr/KSCI/standardIntro/getStandardSearchView.do?ksNo=KSC9306' },
        ]}
      />

      <RoomAreaClient />

      {/* 본문 광고 */}
      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 6가지 면적 한눈에 ── */}
        <div>
          <h2 className="g-h2">
            공간 면적 6가지 한눈에 정리
          </h2>
          <p className="g-p">
            같은 방의 면적을 6가지로 계산할 수 있습니다. 각 면적이 어떤 시공·계산에 사용되는지 정리한 표입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 540 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['면적 종류', '계산식', '활용'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { t: '벽 면적 (전체)',   c: '둘레 × 천장 높이',         u: '단열·방음 계획',          color: 'var(--cat-health)' },
                  { t: '벽 면적 (실제)',   c: '전체 - 창문·문',           u: '도배·페인트',              color: 'var(--accent)' },
                  { t: '바닥 면적',        c: '가로 × 세로',               u: '장판·타일·바닥재',        color: 'var(--sky-500)' },
                  { t: '천장 면적',        c: '가로 × 세로 (바닥 동일)',  u: '천장 도배·조명 위치',     color: 'var(--amethyst)' },
                  { t: '공간 부피',        c: '가로 × 세로 × 높이',        u: '환기·냉방 여유',        color: 'var(--cat-sports)' },
                  { t: '총 표면적',        c: '벽 + 바닥 + 천장',          u: '전체 시공 견적',           color: 'var(--orange-600)' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: r.color, fontWeight: 700 }}>{r.t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{r.c}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r.u}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 1-1. 계산 예시 ── */}
        <div>
          <h2 className="g-h2">
            계산 예시 — {EX.w}m × {EX.l}m 방, 창 1개·문 1개
          </h2>
          <p className="g-p">
            간편 계산 탭에서 입력 방식을 m로 바꾸면 기본값이 가로 {EX.w}m · 세로 {EX.l}m · 천장 {EX.h}m, 표준 창({EX.winW}×{EX.winH}m) 1개와 문({EX.doorW}×{EX.doorH}m) 1개입니다. 계산기는 이 값을 이렇게 계산합니다.
          </p>
          <ol className="g-list">
            <li>둘레 = ({EX.w} + {EX.l}) × 2 = <strong>{EX_PERI}m</strong></li>
            <li>바닥·천장 = {EX.w} × {EX.l} = <strong>{EX_FLOOR}㎡</strong> (÷ {PYUNG_TO_M2} ≈ {f1(EX_FLOOR / PYUNG_TO_M2)}평)</li>
            <li>벽 전체 = {EX_PERI} × {EX.h} = <strong>{f1(EX_WALL, 1)}㎡</strong></li>
            <li>차감 = 창 {f1(EX_WIN)}㎡ + 문 {f1(EX_DOOR)}㎡ = {f1(EX_WIN + EX_DOOR)}㎡ → 실제 벽 <strong>{f1(EX_NET)}㎡</strong></li>
            <li>부피 = {EX_FLOOR} × {EX.h} = <strong>{+EX_VOL.toFixed(2)}㎥</strong>, 총 표면적 = 실제 벽 + 바닥 + 천장 = {f1(EX_NET + EX_FLOOR * 2)}㎡</li>
          </ol>
          <p className="g-p">
            도배·페인트 견적에는 실제 벽 {f1(EX_NET)}㎡에 로스율을, 바닥재에는 {EX_FLOOR}㎡에 로스율을 더해 씁니다. 벽 면적이 바닥의 두 배 가까이 되는 것이 일반적이라, &lsquo;6평 방이니 벽지도 6평&rsquo;처럼 바닥 평수로 벽 자재를 어림하면 크게 모자랍니다.
          </p>
        </div>

        {/* ── 2. 셀프 실측 가이드 ── */}
        <div>
          <h2 className="g-h2">
            셀프 실측 가이드 — 줄자·레이저로 정확히 재는 법
          </h2>
          <p className="g-p">
            계산 결과는 입력값만큼만 정확합니다. 도배·바닥재 견적을 내기 전 셀프 실측은 아래 순서를 따르세요.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {[
              { n: '1', t: '기준점 잡기', d: '벽 마감면(벽지·석고보드 표면)을 기준으로, 걸레받이 바로 위 높이에서 잽니다. 몰딩·문틀·창틀 두께는 변 길이에 넣지 않습니다.', color: 'var(--cat-health)' },
              { n: '2', t: '가로·세로 각 2~3지점 측정', d: '양 끝과 중간 등 2~3지점에서 재고, 값이 서로 다르면 짧은 값을 그 변의 길이로 채택합니다. 벽이 완전히 평행하지 않은 방이 많고, 자재 여유분은 로스율로 따로 얹는 것이 관행이기 때문입니다.', color: 'var(--accent)' },
              { n: '3', t: '천장 높이', d: '바닥 마감면에서 천장 마감면까지 잽니다. 우물천장·마이너스몰딩이 있으면 가장 낮은 지점을 기준으로 하고, 우물 부분 치수는 따로 메모해 둡니다.', color: 'var(--success)' },
              { n: '4', t: 'm 단위로 환산해 입력', d: 'cm 단위까지 기록한 뒤 m로 바꿔 입력합니다 (예: 385cm → 3.85m). 반올림은 입력 단계가 아니라 결과 단계에서 해야 오차가 누적되지 않습니다.', color: 'var(--cat-sports)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.color}`, borderRadius: 10, padding: '10px 14px' }}>
                <p style={{ fontSize: 13, color: s.color, fontWeight: 700, marginBottom: 4 }}>{s.n}. {s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{s.d}</p>
              </div>
            ))}
          </div>
          <div className="tableScroll" style={{ marginTop: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['부위', '포함/제외', '판단 기준'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { t: '베란다 확장부',   j: '포함',        d: '확장 후 같은 마감이 이어지면 바닥·벽 모두 포함. 상세 탭에서 별도 방으로 입력해 합산해도 됩니다' },
                  { t: '미확장 베란다',   j: '제외',        d: '실내 마감과 분리된 별도 공간 — 필요하면 따로 계산' },
                  { t: '붙박이장 벽면',   j: '보통 제외',   d: '철거하지 않는 붙박이장 뒤는 도배·바닥 시공을 하지 않는 것이 일반적. 철거 예정이면 포함' },
                  { t: '아트월·타일 벽',  j: '차감',        d: '도배·페인트 대상이 아니면 해당 벽 폭 × 높이만큼 벽 면적에서 차감' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{r.t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.j}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', lineHeight: 1.6 }}>{r.d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Callout tone="tip" title="측정 오차 줄이는 팁">
            <ul>
              <li>줄자는 벽면에 붙여 수평으로 — 비스듬히 재면 실제보다 <strong>길게</strong> 나옵니다</li>
              <li>레이저 거리측정기는 벽에 최대한 수직으로 쏘고, 유리·거울 면은 오측이 잦으니 피하세요</li>
              <li>가구를 다 옮길 수 없으면 벽이 드러난 구간에서 재고, 같은 변을 반대쪽 벽에서 한 번 더 확인하세요</li>
            </ul>
          </Callout>
        </div>

        {/* ── 3. 평수 ↔ ㎡ 환산 ── */}
        <div>
          <h2 className="g-h2">
            평수 ↔ ㎡ 환산
          </h2>
          <p className="g-p">
            1평은 사방 6자(1자 = 10/33m)인 정사각형이라 <strong>(60/33m)² = 400/121㎡ ≈ 3.3058㎡</strong>입니다. 3.3으로 어림하면 30평에서 약 {f1(30 * (400 / 121 - 3.3))}㎡, 100평이면 약 {f1(100 * (400 / 121 - 3.3))}㎡가 덜 나오므로 계산기는 3.3058을 씁니다. 거래·계약 서류는 법정 단위인 ㎡로 적고, 평은 감을 잡는 보조 단위로만 쓰는 것이 원칙입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 320 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['평수', '면적 (㎡)'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PYUNG_ROWS.map((py, i) => (
                  <tr key={py} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700 }}>{py}평</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>{f1(py * PYUNG_TO_M2)}㎡</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            반대로 분양 공고의 ㎡를 평으로 바꾸면 이렇습니다. 공고의 ㎡는 대부분 <strong>주거전용면적</strong>이라, 흔히 부르는 &lsquo;○○평형&rsquo;(공급면적 기준)보다 작게 나옵니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 320 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['전용면적 (㎡)', '평 환산'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {M2_ROWS.map((m2, i) => (
                  <tr key={m2} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700 }}>{m2}㎡</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>{f1(m2 / PYUNG_TO_M2)}평</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 3-1. 서류 면적 vs 실측 ── */}
        <div>
          <h2 className="g-h2">
            서류상 면적과 실측 면적이 다른 이유
          </h2>
          <p className="g-p">
            방마다 줄자로 재서 더한 바닥 면적은 분양 공고·계약서의 전용면적보다 <strong>작게 나오는 것이 정상</strong>입니다. 아파트(공동주택)의 주거전용면적은 주택법 시행규칙 제2조에 따라 <strong>외벽의 내부선</strong>을 기준으로 산정합니다. 외벽 두께는 빠지지만 세대 안 칸막이벽 두께는 전용면적에 들어가고, 실측은 벽지·석고보드 표면에서 재므로 칸막이벽과 마감 두께만큼 작게 나옵니다.
          </p>
          <ul className="g-list">
            <li><strong>전용면적</strong> — 세대가 단독으로 쓰는 부분. 국민주택규모(전용 85㎡ 이하, 주택법)와 청약·세금 기준이 이 값입니다.</li>
            <li><strong>공급면적</strong> — 전용면적 + 계단·복도·엘리베이터 홀 같은 주거공용면적. 흔히 말하는 &lsquo;34평형&rsquo;은 대개 전용 84㎡({f1(84 / PYUNG_TO_M2, 1)}평)에 공용면적을 더한 값입니다.</li>
            <li><strong>발코니</strong> — 전용면적에 들어가지 않는 서비스 면적이라, 발코니를 확장한 집은 실측 바닥이 오히려 전용면적보다 넓게 나오기도 합니다.</li>
          </ul>
          <p className="g-p">
            그래서 인테리어 자재는 서류 면적이 아니라 <strong>실측값</strong>으로 계산해야 합니다. 서류 면적으로 바닥재를 주문하면 벽 두께만큼 남고, 확장 발코니를 빠뜨리면 모자랍니다.
          </p>
        </div>

        {/* ── 4. 한국 아파트 천장 높이 ── */}
        <div>
          <h2 className="g-h2">
            한국 아파트 천장 높이 — 통용 범위와 법정 하한
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {[
              { t: '일반 아파트',         h: '2.3~2.4m', color: 'var(--cat-health)' },
              { t: '신축 아파트',         h: '2.4~2.5m', color: 'var(--accent)' },
              { t: '고급 아파트·단독',    h: '2.5~3.0m', color: 'var(--success)' },
              { t: '상가·사무실',         h: '2.7~3.0m', color: 'var(--cat-sports)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.color}`, borderRadius: 10, padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>{s.t}</span>
                <span style={{ fontSize: 14, color: s.color, fontFamily: 'var(--font-sans)', fontWeight: 800, whiteSpace: 'nowrap' }}>{s.h}</span>
              </div>
            ))}
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            위 값은 통용 범위이고, 법이 정한 것은 하한입니다. 건축물의 피난·방화구조 등의 기준에 관한 규칙은 거실의 반자높이(바닥에서 천장 마감면까지)를 <strong>2.1m 이상</strong>으로 정하며, 우물천장·경사천장처럼 높이가 다른 부분이 있으면 건축법 시행령에 따라 <strong>각 부분 면적으로 가중평균한 높이</strong>를 반자높이로 봅니다. 부피를 계산할 때도 같은 방식(바닥 면적 × 평균 높이)을 쓰면 됩니다.
          </p>
          <Callout tone="note" title="천장 높이 0.1m 차이가 벽 면적에 미치는 영향">
            <p>벽 면적 = 둘레 × 높이이므로, 앞의 예시 방(둘레 {EX_PERI}m)에서 천장이 0.1m 높아지면 벽 면적이 {EX_PERI} × 0.1 = <strong>{f1(EX_PERI * 0.1, 1)}㎡</strong> 늘어납니다. 천장고가 다른 집의 견적을 그대로 가져다 쓰면 안 되는 이유입니다.</p>
          </Callout>
        </div>

        {/* ── 5. 시공별 활용 가이드 ── */}
        <div>
          <h2 className="g-h2">
            시공별 활용 가이드
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            {[
              { t: '도배 시공',     d: '"실제 벽 면적"으로 벽지 롤 수 계산. 문·창문은 도배 X 차감.', color: 'var(--sky-500)' },
              { t: '페인트 시공',   d: '"실제 벽 면적" + 천장 도장 시 천장 추가. 칠할 횟수 × 1L당 도장 면적.', color: 'var(--orange-600)' },
              { t: '바닥재 시공',   d: '"바닥 면적"으로 마루·강마루·장판. 로스율 5~10% 추가.', color: 'var(--success)' },
              { t: '타일 시공',     d: '바닥 또는 벽의 면적 ÷ 타일 1개 면적. 줄눈·로스율 반영.', color: 'var(--cat-health)' },
              { t: '에어컨 평형',  d: '"바닥 면적" 기준 1㎡당 약 123W(KS C 9306) — 평당 약 400W. 이 계산기는 기본 부하만 본 약식이라, 향·층·인원·가전 보정까지 넣은 에어컨 평형 계산기 결과가 한두 단계 클 수 있습니다.', color: 'var(--amethyst)' },
              { t: '조명 밝기',     d: '"바닥 면적"으로 권장 루멘. 거실 300~400 lux × 면적.', color: 'var(--cat-sports)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `3px solid ${s.color}`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 13, color: s.color, fontWeight: 700, marginBottom: 4 }}>{s.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{s.d}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6. 창문·문 차감 가이드 ── */}
        <div>
          <h2 className="g-h2">
            창문·문 일반 크기 예시 (차감 참고)
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 460 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['종류', '일반적인 크기(예시)', '면적'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 2 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { t: '일반 방문',         s: '0.9m × 2.1m',  a: '1.89㎡' },
                  { t: '큰 거실문',         s: '1.0m × 2.1m',  a: '2.10㎡' },
                  { t: '베란다 문 (전면)',  s: '1.5m × 2.1m',  a: '3.15㎡' },
                  { t: '일반 창문',         s: '1.5m × 1.5m',  a: '2.25㎡' },
                  { t: '큰 거실 창문',      s: '2.4m × 1.5m',  a: '3.60㎡' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)', fontWeight: 600 }}>{r.s}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.a}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Callout tone="note" title="계산 시 주의">
            <ul>
              <li>위 크기는 일반적인 예시이며 <strong>건물·제품마다 다르니</strong> 실측을 권장합니다</li>
              <li><strong>도배·페인트</strong>는 창문·문 모두 차감</li>
              <li><strong>단열·방음</strong>은 차감하지 않거나 별도 계산</li>
              <li><strong>천장 도배</strong>는 창문·문과 무관 (천장 면적 그대로)</li>
            </ul>
          </Callout>
        </div>

        {/* ── 7. ㄱ자 방 계산 워크스루 ── */}
        <div>
          <h2 className="g-h2">
            ㄱ자 방 계산 워크스루 — 직사각형 2개로 나누기
          </h2>
          <p className="g-p">
            ㄱ자(L자) 방은 꺾이는 지점에서 잘라 <strong style={{ color: 'var(--text)' }}>직사각형 2개로 나눈 뒤 더하면</strong> 됩니다. 실제 수치 예제로 따라 해보세요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['구분', '실측 치수', '면적'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 2 ? 'right' : 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { t: '구역 A (본체)',     s: '4.2m × 3.0m', a: '12.60㎡' },
                  { t: '구역 B (돌출부)',   s: '1.8m × 1.5m', a: '2.70㎡' },
                  { t: '바닥 면적 합계',    s: '—',           a: '15.30㎡' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i === 2 ? 'var(--bg2)' : 'transparent' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: i === 2 ? 800 : 600 }}>{r.t}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)', fontWeight: 600 }}>{r.s}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.a}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 12 }}>
            평 환산: 15.30㎡ ÷ 3.3058 ≈ <strong>4.63평</strong>. [상세 계산 (방·벽별)] 탭에 구역 A·B를 방 2개로 입력하면 바닥·부피가 자동 합산됩니다.
          </p>
          <Callout tone="warn" title="벽 면적은 내부 경계 보정 필요">
            <p>두 구역이 맞닿는 안쪽 변(위 예제에서 1.8m)은 양쪽 방 모두에서 벽으로 잡힙니다. 천장 2.4m 기준 —</p>
            <ul>
              <li>두 방 벽 면적 합: (14.4m + 6.6m) × 2.4m = 50.40㎡</li>
              <li>실제 ㄱ자 둘레 17.4m 기준: 17.4m × 2.4m = <strong>41.76㎡</strong></li>
              <li>보정값: 맞닿은 변 1.8m × 2.4m × 2 = <strong>8.64㎡</strong>를 빼면 일치합니다. 창문·문 차감은 보정 후 면적에서 하세요.</li>
            </ul>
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
              { href: '/tools/interior/wallpaper', icon: '🧱', name: '도배 계산기',   desc: '벽지 롤 수·면적·셀프 시공 비용' },
              { href: '/tools/interior/paint',     icon: '🎨', name: '페인트 계산기', desc: '벽·천장 페인트 양·구매 조합' },
              { href: '/tools/interior/ac-capacity', icon: '❄️', name: '에어컨 평형 계산기', desc: '면적 기준 냉방능력 (KS C 9306)' },
              { href: '/tools/unit/area',          icon: '🏠', name: '평수 변환기',    desc: '아파트 면적 단위 변환' },
              { href: '/tools/unit/converter',     icon: '📐', name: '단위 변환기',     desc: '길이·면적·무게 등 14개 분야' },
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
