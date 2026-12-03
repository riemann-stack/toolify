import Link from 'next/link'
import BatteryClient from './BatteryClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import Callout from '@/components/Callout'

export const metadata = buildMetadata({
  path: '/tools/unit/battery',
  title: '배터리 용량 변환기 mAh ↔ Wh — 비행기 반입 가능 체크',
  description: 'mAh·Wh·Ah 변환 + 비행기 반입 가능 여부 자동 판정. 한국·ICAO / 미국(FAA) / 국제 기준을 선택하면 수량·기내 규정이 기준에 맞게 바뀝니다.',
  keywords: ['mAh Wh 변환', '보조배터리 비행기', 'mAh 계산기', '배터리용량변환', '100Wh 보조배터리', '비행기 보조배터리 반입', '미국 보조배터리 규정', 'FAA 보조배터리'],
})

/* ── 전압별 100Wh·160Wh 한도 — 계산기와 같은 식 Wh = mAh × V ÷ 1000 을 거꾸로 (빌드 시 생성) ── */
const V_ROWS: { v: number; use: string }[] = [
  { v: 3.6,  use: '리튬이온 단셀 정격 — 제조사 공식 Wh에 흔함' },
  { v: 3.7,  use: '리튬이온 단셀 — 보조배터리 표기 관행' },
  { v: 3.85, use: '최근 스마트폰 배터리(고전압 셀)' },
  { v: 5,    use: 'USB 출력 전압 — 셀 용량에 곱하면 과대평가' },
  { v: 7.4,  use: '2셀 직렬 — 카메라 배터리 등' },
  { v: 11.1, use: '3셀 직렬 — 노트북' },
  { v: 14.8, use: '4셀 직렬 — 노트북·드론' },
]
const mahAt = (wh: number, v: number) => Math.floor((wh * 1000) / v)
const EX_CELL_MAH = 20000
const EX_RATED_MAH = 12000

const FAQ_LD = [
              {
                q: '보조배터리를 위탁 수하물(체크인)에 넣어도 되나요?',
                a: '<strong>절대 안 됩니다.</strong> 화재 위험 때문에 모든 항공사·국가에서 보조배터리는 <strong>오직 기내 휴대</strong>만 허용됩니다. 위탁 수하물에서 적발되면 배터리는 폐기되고, 출발이 지연되거나 과태료가 부과될 수 있습니다.',
              },
              {
                q: '100Wh 한도가 표기되지 않은 보조배터리는 어떻게 하나요?',
                a: '제품에 mAh와 정격 전압(보통 3.7V)이 적혀 있다면 <strong>Wh = (mAh × V) ÷ 1000</strong>으로 직접 환산할 수 있습니다. 표기가 전혀 없거나 불분명한 제품은 <strong>안전상의 이유로 반입이 거부될 수 있으니</strong> 명확히 표기된 제품 사용을 권장합니다.',
              },
              {
                q: '노트북 배터리도 같은 규정이 적용되나요?',
                a: '예. 일반 노트북은 보통 50~100Wh 범위라 휴대 반입에 문제가 없습니다. 다만 <strong>예비 노트북 배터리(분리형)</strong>는 보조배터리와 동일하게 100Wh 이하만 자유롭게 휴대할 수 있고, 100~160Wh는 사전 승인이 필요합니다.',
              },
              {
                q: '보조배터리 2개 이상 가지고 탈 수 있나요?',
                a: '<strong>2026년 4월 20일부터</strong> ICAO 국제기준에 따라 보조배터리(파워뱅크)는 용량과 무관하게 <strong>1인당 최대 2개</strong>(160Wh 이하)까지만 기내 반입할 수 있습니다. <strong>100~160Wh</strong> 제품은 2개 이내라도 <strong>항공사 사전 승인</strong>이 필요합니다. 노트북용 등 <strong>교체용(예비) 배터리</strong>는 별도 기준이 적용되어 아시아나항공 기준 100Wh 이하 최대 5개까지 가능하며, 100~160Wh 구간은 보조배터리와 합산 2개까지입니다. 단자는 절연 테이프나 지퍼백·파우치로 1개씩 보호해야 합니다. (기준: 2026-06, 국토교통부·아시아나항공 공지)',
              },
              {
                q: '기내에서 보조배터리로 휴대폰을 충전해도 되나요?',
                a: '<strong>안 됩니다.</strong> 2026년 4월 20일부터 ICAO 국제기준에 따라 보조배터리 자체를 충전하는 것은 물론, <strong>보조배터리로 스마트폰 등 다른 기기를 충전하는 행위도 전면 금지</strong>됩니다. 대한항공·아시아나항공·진에어·에어부산·에어서울은 이에 앞서 <strong>2026년 1월 26일부터</strong> 기내 사용·충전을 금지했습니다. 비행 중에는 좌석 전원(USB·콘센트)을 이용하세요. (기준: 2026-06, 국토교통부·대한항공 뉴스룸)',
              },
              {
                q: '보조배터리를 기내 선반(오버헤드빈)에 보관해도 되나요?',
                a: '<strong>안 됩니다.</strong> 2025년 3월 1일 시행된 국토교통부 표준안에 따라 보조배터리는 기내 선반 보관이 금지되며, <strong>몸에 소지하거나 좌석 (앞)주머니</strong>에 보관해야 합니다. 단자가 금속에 닿지 않도록 절연테이프로 덮거나 지퍼백·보호 파우치에 1개씩 넣어야 하고, 과열되거나 부풀어 오르는 등 이상 징후가 있으면 즉시 승무원에게 알려야 합니다.',
              },
              {
                q: '충전 케이블·어댑터도 함께 반입할 수 있나요?',
                a: '<strong>네, 자유롭게 반입 가능</strong>합니다. USB 케이블, 충전 어댑터, 멀티탭 등은 보조배터리와 함께 휴대 또는 위탁 모두 가능합니다. 다만 <strong>보조배터리 본체</strong>만은 반드시 기내 휴대해야 합니다.',
              },
              {
                q: '출발 국가·항공사에 따라 규정이 다른가요?',
                a: '용량 판정(100Wh 이하 휴대 / 100~160Wh 승인 / 160Wh 초과 불가)은 ICAO·IATA 공통이라 어디서나 같지만, <strong>수량과 기내 사용 규정은 기준마다 다릅니다.</strong> 위 계산기의 <strong>‘적용 기준(국가·항공사)’에서 한국·ICAO / 미국(FAA·항공사) / 국제 기본</strong>을 선택하면 판정 문구가 그에 맞게 바뀝니다. 예를 들어 <strong>한국·ICAO 신기준(2026-04-20)</strong>은 용량과 무관하게 1인당 2개·기내 충전 전면 금지지만, <strong>미국은 FAA 연방 규정상 100Wh 이하 개수 제한이 없고</strong> 아메리칸·델타(1인 2개)·사우스웨스트(1개)처럼 항공사별 정책으로 제한됩니다. 이 세 항공사는 보조배터리를 개당 100Wh 이하만 받기 때문에, 100~160Wh 보조배터리는 승인을 받더라도 가져갈 수 없습니다. 출발 전 해당 항공사 공식 규정을 확인하세요.',
              },
            ]

export default function BatteryPage() {
  return (
    <ToolPage width={760} slug="/tools/unit/battery">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/unit/battery" />배터리 용량 변환기
      </h1>
      <p className="tp-lead">
        mAh·Wh·Ah 변환 + <strong style={{ color: 'var(--text)' }}>비행기 반입 가능 여부</strong> 자동 판정.
      </p>

      <UpdatedMeta
        date="2026년 9월"
        basis="ICAO·국토교통부 보조배터리 기준(2026-04-20 시행)과 미국 주요 항공사 정책(2026-05-01) 반영"
        sources={[
          { label: '국토교통부', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156753374' },
          { label: 'FAA PackSafe', href: 'https://www.faa.gov/hazmat/packsafe/airline-passengers-and-batteries' },
          { label: 'IATA', href: 'https://www.iata.org/en/youandiata/travelers/batteries/' },
        ]}
      />

      <BatteryClient />

      {/* 본문 광고 — 도구 결과 직후 */}
      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. mAh와 Wh의 차이 ── */}
        <div>
          <h2 className="g-h2">
            mAh와 Wh의 차이 — 왜 Wh로 환산해야 하나?
          </h2>
          <p className="g-p">
            보조배터리에 보통 적혀 있는 <strong style={{ color: 'var(--text)' }}>mAh(밀리암페어시)</strong>는 <strong style={{ color: 'var(--text)' }}>전류 × 시간</strong>을 나타내는 단위로, 같은 전압에서만 비교가 됩니다. 반면 <strong style={{ color: 'var(--accent)' }}>Wh(와트시)</strong>는 <strong style={{ color: 'var(--text)' }}>전압 × 전류 × 시간</strong>으로, 전압이 달라도 동일한 “에너지의 양”을 비교할 수 있는 절대적 단위입니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
              <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '4px', fontWeight: 600 }}>mAh (밀리암페어시)</p>
              <p style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.7 }}>
                전류량 × 시간. <strong>전압이 다르면 직접 비교 불가</strong>. 예) 3.7V 10,000mAh와 5V 10,000mAh는 다른 에너지.
              </p>
            </div>
            <div style={{ background: 'color-mix(in srgb, var(--accent) 5%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 25%, transparent)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
              <p style={{ fontSize: '12px', color: 'var(--accent)', marginBottom: '4px', fontWeight: 700 }}>Wh (와트시)</p>
              <p style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.7 }}>
                전압 × 전류 × 시간 = <strong>실제 에너지량</strong>. 항공 규정·노트북·전기차 모두 Wh 기준.
              </p>
            </div>
          </div>
          <Callout tone="note">
            <strong>국제 항공 규정(ICAO·IATA)</strong>이 mAh가 아니라 100Wh·160Wh를 기준으로 삼는 이유도 전압과 무관한 에너지량으로 화재 위험을 판정하기 위해서입니다.
          </Callout>
        </div>

        {/* ── 2. 핵심 공식 ── */}
        <div>
          <h2 className="g-h2">
            핵심 공식
          </h2>
          <div style={{ background: 'color-mix(in srgb, var(--accent) 5%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)', borderRadius: 'var(--radius-m)', padding: '20px', textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: '20px', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.5px', marginBottom: '6px' }}>
              Wh = (<span style={{ color: 'var(--accent)' }}>mAh</span> × <span style={{ color: 'var(--accent)' }}>V</span>) ÷ 1000
            </p>
            <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.7 }}>
              역산: mAh = (Wh ÷ V) × 1000
            </p>
          </div>
          <div style={{ marginTop: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
            {[
              { ex: '10,000mAh × 3.7V',  res: '37 Wh' },
              { ex: '20,000mAh × 3.7V',  res: '74 Wh' },
              { ex: '27,000mAh × 3.7V',  res: '99.9 Wh' },
              { ex: '5,000mAh × 5V',     res: '25 Wh' },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '10px 12px' }}>
                <p style={{ fontSize: '12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{c.ex}</p>
                <p style={{ fontSize: '15px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800, marginTop: '2px' }}>= {c.res}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 3. 인기 보조배터리 모델별 Wh 참조표 ── */}
        <div>
          <h2 className="g-h2">
            인기 보조배터리 모델별 Wh 참조표
          </h2>
          <p className="g-p">
            대표 브랜드의 보조배터리를 3.7V 기준으로 환산한 표입니다. 실제 제품 표기 Wh가 우선이며, 제조사 공식 Wh는 셀 정격전압(대개 3.6~3.65V)을 쓰기 때문에 3.7V 환산치보다 약간 낮을 수 있습니다(예: Anker 737 공식 86.4Wh). 반입 판정(100Wh·160Wh 경계)에는 영향이 없습니다. 맨 아래 EcoFlow RIVER 2는 <strong style={{ color: 'var(--text)' }}>보조배터리가 아니라 포터블 파워스테이션</strong>(LiFePO4·AC 콘센트 내장)으로, 별개 제품군이며 대부분 160Wh를 초과해 기내 반입이 불가합니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: 540 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['브랜드 / 모델', 'mAh', 'Wh (3.7V)', '반입'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '9px 10px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { n: 'Anker PowerCore 10000',   m: '10,000', w: '37',    s: '✅', c: 'var(--success)' },
                  { n: 'Anker PowerCore 20100',   m: '20,100', w: '74.4',  s: '✅', c: 'var(--success)' },
                  { n: 'Anker PowerCore 26800',   m: '26,800', w: '99.2',  s: '✅', c: 'var(--success)' },
                  { n: '샤오미 Mi 10000mAh',      m: '10,000', w: '37',    s: '✅', c: 'var(--success)' },
                  { n: '샤오미 Mi 20000mAh',      m: '20,000', w: '74',    s: '✅', c: 'var(--success)' },
                  { n: 'RAVPower 26800',          m: '26,800', w: '99.2',  s: '✅', c: 'var(--success)' },
                  { n: 'Anker 737 (PowerCore 24K)',m: '24,000', w: '88.8',  s: '✅', c: 'var(--success)' },
                  { n: 'Zendure SuperTank',       m: '27,000', w: '99.9',  s: '✅ 한계', c: 'var(--success)' },
                  { n: 'EcoFlow RIVER 2 (파워스테이션)', m: '—', w: '256',   s: '❌', c: 'var(--danger)' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 10px', color: 'var(--text)', fontWeight: 500 }}>{r.n}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.m}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r.w}</td>
                    <td style={{ padding: '9px 10px', color: r.c, fontWeight: 700 }}>{r.s}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 4. 항공사별 보조배터리 정책 ── */}
        <div>
          <h2 className="g-h2">
            항공사별 보조배터리 정책
          </h2>
          <p className="g-p">
            대부분 IATA 기준을 따르지만, 100~160Wh 구간의 “사전 승인” 요건은 항공사마다 차이가 있습니다. 특히 <strong style={{ color: 'var(--text)' }}>한국 출발·도착 항공편은 2026년 4월 20일부터 ICAO 신기준(보조배터리 1인당 최대 2개·기내 사용 금지)</strong>이 적용됩니다. 정확한 규정은 출발 전 항공사 공식 홈페이지 확인이 필수입니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            {[
              { air: '🇰🇷 대한항공 (KE)',     limit: '160Wh 이하 1인당 최대 2개 (100~160Wh는 승인 필요)', note: '160Wh 초과 반입 불가. 2026-01-26부터 기내 사용·충전 금지.' },
              { air: '🇰🇷 아시아나 (OZ)',     limit: '보조배터리 최대 2개 / 교체용 배터리 100Wh 이하 5개',  note: '100~160Wh는 승인 필요·교체용과 합산 2개. 기내 사용·충전 금지, 예비 배터리는 모두 기내 휴대만 가능.' },
              { air: '🇺🇸 델타 (DL)',         limit: '보조배터리 1인 2개 · 개당 100Wh 이하', note: '100~160Wh 보조배터리는 반입 불가 (2026-05-01~). Hoverboard·전동 킥보드 배터리는 전면 금지.' },
              { air: '🇺🇸 유나이티드 (UA)',   limit: '100Wh 이하 승인 불필요 / 100~160Wh 승인 시 2개', note: 'FAA 규정에 따라 위탁 수하물 절대 금지. 개수·기내 사용 제한은 노선·시점별 항공사 공지 확인.' },
              { air: '🇯🇵 일본항공 (JL)',     limit: '160Wh 이하 (160Wh 초과 불가)',    note: '일본 국토교통성 방침에 따라 보조배터리는 선반이 아닌 손이 닿는 곳에 보관하도록 안내(항공사 공지 기준, 출발 전 확인). 훼손·부풀어 오른 배터리는 반입 거부.' },
              { air: '🇸🇬 싱가포르항공 (SQ)', limit: '100Wh 이하 승인 불필요 / 100~160Wh 승인 시 2개', note: '기내에서 보조배터리 사용·충전 금지, 자회사 스쿠트도 동일(항공사 공지 기준, 출발 전 확인).' },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: '14px', color: 'var(--text)', fontWeight: 700, marginBottom: '6px' }}>{c.air}</p>
                <p style={{ fontSize: '12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700, marginBottom: '4px' }}>{c.limit}</p>
                <p style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1.6 }}>{c.note}</p>
              </div>
            ))}
          </div>
          <Callout tone="warn">
            본 정보는 일반 가이드이며, 정책은 수시로 변경됩니다. 출국 전 항공사 공식 홈페이지에서 최신 규정을 반드시 재확인하세요.
          </Callout>
          <p className="g-note">
            기준: 2026-06 · 출처:{' '}
            <a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156753374" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>국토교통부 보도자료 (2026-04-08)</a>{' · '}
            <a href="https://m.flyasiana.com/C/KR/KO/customer/notice/detail?id=CM202604100002528761" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>아시아나항공 공지 (2026-04-17)</a>{' · '}
            <a href="https://news.koreanair.com/%ed%95%9c%ec%a7%84%ea%b7%b8%eb%a3%b9-%ec%86%8c%ec%86%8d-5%ea%b0%9c-%ed%95%ad%ea%b3%b5%ec%82%ac-%ec%98%a4%eb%8a%94-26%ec%9d%bc%eb%b6%80%ed%84%b0-%eb%b3%b4%ec%a1%b0%eb%b0%b0%ed%84%b0%eb%a6%ac/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>대한항공 뉴스룸 (2026-01-23)</a>
            {' '}— 국내 항공사(대한항공·아시아나) 정책은 공식 공지 기준이며, 해외 항공사(델타·유나이티드·일본항공·싱가포르항공) 카드는 일반 요약이라 적용 시점·세부 규정이 다를 수 있습니다. 특히 미국은 FAA 규정상 100Wh 이하 보조배터리에 연방 개수 제한이 없고(개인용) 100~160Wh는 승인 시 1인당 2개지만, 아메리칸·델타·사우스웨스트처럼 100Wh 초과 보조배터리를 아예 받지 않는 항공사도 있으니 각 항공사 공식 페이지에서 최종 확인하세요.
          </p>
        </div>

        {/* ── 4-1. 2025~2026년 달라진 한국 기내 보조배터리 규정 ── */}
        <div>
          <h2 className="g-h2">
            2025~2026년 달라진 한국 기내 보조배터리 규정
          </h2>
          <p className="g-p">
            2025년 1월 에어부산 화재 사고를 계기로 국토교통부가 기내 안전관리 표준안을 시행했고, 이 한국 기준이 <strong style={{ color: 'var(--text)' }}>ICAO 국제기준(항공위험물운송기술지침 Doc 9284)</strong>으로 채택되어 <strong style={{ color: 'var(--accent)' }}>2026년 4월 20일부터 전면 시행</strong> 중입니다.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              {
                d: '2025-03-01',
                t: '국토교통부 기내 안전관리 표준안 시행',
                body: '기내 선반 보관 금지 — 몸에 소지하거나 좌석 주머니에 보관. 보조배터리 자체 충전 금지(기내전원·배터리 간 충전). 단자가 금속에 닿지 않게 절연테이프·보호 파우치·지퍼백으로 단락 방지. 100Wh 이하 최대 5개, 100~160Wh는 항공사 승인하에 2개, 160Wh 초과 반입 금지. 과열·부풀어 오름 등 이상 징후 시 승무원에게 즉시 신고.',
              },
              {
                d: '2026-01-26',
                t: '대한항공·아시아나 등 5개사 기내 사용·충전 금지',
                body: '대한항공·아시아나항공·진에어·에어부산·에어서울의 국내선·국제선 전 노선에서 보조배터리로 휴대전화·태블릿·노트북·카메라 등 전자기기를 충전하는 행위 전면 금지. 보조배터리는 승객 손이 닿는 곳에 직접 휴대하거나 좌석 앞 주머니에 보관.',
              },
              {
                d: '2026-04-20',
                t: 'ICAO 국제기준 시행 — 1인당 2개·기내 충전·사용 전면 금지',
                body: '한국 제안으로 개정된 ICAO 국제기준(2026-03-27 이사회 최종 승인)에 따라 보조배터리(파워뱅크)는 1인당 최대 2개(160Wh 이하, 100~160Wh는 항공사 승인 필요)까지만 기내 반입 가능. 보조배터리 자체 충전은 물론, 보조배터리로 다른 기기를 충전하는 기내 사용도 전면 금지.',
              },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: '12px', color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 700, marginBottom: '4px' }}>{c.d}</p>
                <p style={{ fontSize: '14px', color: 'var(--text)', fontWeight: 700, marginBottom: '6px' }}>{c.t}</p>
                <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.7 }}>{c.body}</p>
              </div>
            ))}
          </div>
          <p className="g-note">
            ※ 국토교통부 기준 100Wh ≈ 27,000mAh, 160Wh ≈ 43,000mAh (3.7V 환산). 홍콩·싱가포르·일본 등 일부 국가는 이미 강화된 기준을 시행하는 등 국가별로 규정이 다를 수 있어 출국 전 항공사 확인이 필요합니다. 출처:{' '}
            <a href="https://www.molit.go.kr/USR/NEWS/m_71/dtl.jsp?id=95090678" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>국토교통부 보도자료 (2025-02-13)</a>{' · '}
            <a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156753374" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>국토교통부 보도자료 (2026-04-08)</a>{' · '}
            <a href="https://news.koreanair.com/%ed%95%9c%ec%a7%84%ea%b7%b8%eb%a3%b9-%ec%86%8c%ec%86%8d-5%ea%b0%9c-%ed%95%ad%ea%b3%b5%ec%82%ac-%ec%98%a4%eb%8a%94-26%ec%9d%bc%eb%b6%80%ed%84%b0-%eb%b3%b4%ec%a1%b0%eb%b0%b0%ed%84%b0%eb%a6%ac/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>대한항공 뉴스룸 (2026-01-23)</a>
          </p>
        </div>

        {/* ── 4-2. 전압별 한도 mAh ── */}
        <div>
          <h2 className="g-h2">
            어떤 전압을 곱해야 하나 — 전압별 100Wh·160Wh 한도
          </h2>
          <p className="g-p">
            같은 100Wh라도 몇 mAh에 해당하는지는 전압에 따라 크게 달라집니다. 보조배터리는 셀 전압 3.6~3.7V로 계산하는 게 원칙이고, 노트북·카메라·드론 배터리는 셀을 직렬로 묶어 전압이 높기 때문에 mAh 숫자가 작아도 Wh가 큽니다. 아래 표는 계산기와 같은 식(Wh = mAh × V ÷ 1000)을 거꾸로 풀어 기준선에 해당하는 최대 mAh를 구한 값입니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['전압', '주로 쓰이는 곳', '100Wh 이하', '160Wh 이하'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '9px 10px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {V_ROWS.map((r, i) => (
                  <tr key={r.v} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 10px', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.v}V</td>
                    <td style={{ padding: '9px 10px', color: 'var(--muted)', fontSize: '12px' }}>{r.use}</td>
                    <td style={{ padding: '9px 10px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{mahAt(100, r.v).toLocaleString('en-US')} mAh</td>
                    <td style={{ padding: '9px 10px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{mahAt(160, r.v).toLocaleString('en-US')} mAh</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="g-h3">흔한 실수 — 라벨의 두 가지 mAh</h3>
          <p className="g-p">
            국내 보조배터리 라벨에는 보통 <strong>셀 용량</strong>(예: {EX_CELL_MAH.toLocaleString('en-US')}mAh, 3.7V)과 <strong>정격 용량</strong>(예: {EX_RATED_MAH.toLocaleString('en-US')}mAh, 5V 출력 기준)이 함께 적혀 있습니다. 정격 용량이 작은 건 전압이 3.7V에서 5V로 높아지는 만큼 mAh 숫자가 줄고({EX_CELL_MAH.toLocaleString('en-US')} × 3.7 ÷ 5 = {(EX_CELL_MAH * 3.7 / 5).toLocaleString('en-US')}mAh), 여기에 승압 과정의 변환 손실(대략 10~20%)이 더해지기 때문입니다. 반입 판정에 쓰는 값은 셀 쪽 에너지 {EX_CELL_MAH.toLocaleString('en-US')} × 3.7 ÷ 1000 = <strong>{(EX_CELL_MAH * 3.7 / 1000).toFixed(0)}Wh</strong>입니다. 셀 용량에 5V를 곱하면 {(EX_CELL_MAH * 5 / 1000).toFixed(0)}Wh로 부풀려져 한도에 걸리는 것처럼 보이고, 정격 용량에 3.7V를 곱하면 {(EX_RATED_MAH * 3.7 / 1000).toFixed(1)}Wh로 줄어듭니다 — 둘 다 틀린 조합입니다. 라벨에 Wh가 직접 적혀 있으면 그 숫자가 우선입니다.
          </p>
        </div>

        {/* ── 5. 자주 검색되는 사례 ── */}
        <div>
          <h2 className="g-h2">
            자주 검색되는 사례
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            {[
              { q: '10,000mAh는 몇 Wh?',           a: '37 Wh',           sub: '10,000 × 3.7 ÷ 1000 = 37Wh — 휴대 반입 OK ✅' },
              { q: '20,000mAh 비행기 반입 가능?',   a: '74 Wh — 가능 ✅', sub: '100Wh 미만, 일반 휴대 반입 가능 (위탁은 불가)' },
              { q: '100Wh 한도는 몇 mAh?',          a: '~27,027 mAh',     sub: '3.7V 기준: 100Wh × 1000 ÷ 3.7 = 약 27,027mAh' },
              { q: '5,000mAh × 5V는?',              a: '25 Wh',           sub: '계산은 맞지만 5V는 USB 출력 전압 — 셀 용량(mAh)에 곱하면 에너지를 부풀려 계산하게 됨. 반입 판정은 셀 전압(3.6~3.7V) 기준 Wh로' },
              { q: '50,000mAh 비행기 반입?',        a: '185 Wh — 불가 ❌', sub: '160Wh 초과로 일반 항공기 반입 불가' },
              { q: '27,000mAh가 한계인 이유?',      a: '99.9 Wh',         sub: '3.7V 기준 27,000mAh = 99.9Wh로 100Wh 직전. 더 큰 용량은 사전 승인 필요' },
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
              { href: '/tools/date/jet-lag',   icon: '✈️', name: '시차 적응 계산기',   desc: '여행 전·중·후 시차 적응 일정' },
              { href: '/tools/life/unit-price',icon: '🏷️', name: '단가 비교 계산기',   desc: '보조배터리 mAh당 가격 비교' },
              { href: '/tools/unit/converter', icon: '📐', name: '단위 변환기',         desc: '길이·무게·시간 등 14종 통합 변환' },
              { href: '/tools/life/packing',   icon: '🧳', name: '여행 짐 계산기',     desc: '일수·기온별 짐 개수·체크리스트' },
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
