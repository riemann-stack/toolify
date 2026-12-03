import Link from 'next/link'
import HyroxClient from './HyroxClient'
import {
  WALLBALL_REPS, WALLBALL_NOTE, LEVELS, LEVEL_PRESETS, RUN_COUNT,
  predict, requiredPace, fmtTime, fmtPace,
} from './hyroxData'
import AdSlot from '@/components/AdSlot'
import UpdatedMeta from '@/components/UpdatedMeta'
import Callout from '@/components/Callout'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/sports/hyrox',
  title: '하이록스(HYROX) 계산기 — 완주 시간 예측·목표 페이스·부문별 중량',
  description:
    '하이록스 완주 시간 예측 + 목표 시간 역산 + 부문별(Open/Pro·남녀) 중량·규격을 한 번에. 8km 런 + 8개 스테이션 + 록스존 페이싱 전략 계산기.',
  keywords: [
    '하이록스 계산기', 'HYROX 계산기', '하이록스 완주시간', '하이록스 페이스',
    '하이록스 중량', '하이록스 Open Pro', '하이록스 스테이션', '하이록스 기록 예측',
    'SkiErg', '월볼', '썰매밀기', '하이록스 입문',
  ],
})

const card: React.CSSProperties = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '16px 20px' }

/* ── 레벨별 예상 완주 — 도구와 같은 predict()로 빌드 시 계산 ── */
const LEVEL_ROWS = [...LEVELS].reverse().map((lv) => {
  const p = LEVEL_PRESETS[lv.id]
  const r = predict({ runPaceSec: p.runPaceSec, stationSec: p.stations, roxzoneSec: p.roxzoneSec })
  return { label: lv.label, pace: p.runPaceSec, ...r }
})
// 목표 역산 예시 — 중급 기본값(스테이션·록스존)을 그대로 두고 목표만 바꿨을 때
const MID = LEVEL_PRESETS.intermediate
const MID_RES = predict({ runPaceSec: MID.runPaceSec, stationSec: MID.stations, roxzoneSec: MID.roxzoneSec })
const REQ_90 = requiredPace(90 * 60, MID_RES.stationTotalSec, MID.roxzoneSec)
const REQ_80 = requiredPace(80 * 60, MID_RES.stationTotalSec, MID.roxzoneSec)
// 스테이션을 합계 5분 줄였을 때 같은 80분 목표에 필요한 페이스
const REQ_80_FAST = requiredPace(80 * 60, MID_RES.stationTotalSec - 300, MID.roxzoneSec)

const TH: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12, whiteSpace: 'nowrap' }
const TDN: React.CSSProperties = { padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap' }

const FAQ_LD = [
              {
                q: '하이록스 완주 시간은 보통 얼마나 걸리나요?',
                a: '개인전(Open) 기준 대략 <strong>엘리트 55~65분, 상급 70~80분, 중급 85~95분, 입문 100~120분</strong>입니다. 완주 자체가 목표라면 시간 제한은 사실상 없으며, 처음에는 90분~2시간을 잡고 페이싱하는 경우가 많습니다.',
              },
              {
                q: '레벨 기본값의 스테이션 시간이 내 기록과 다르면 어떻게 하나요?',
                a: '스테이션 시간은 <strong>개인 편차가 매우 커서</strong> 레벨 기본값은 일반 참고 추정치입니다. 레벨 버튼은 런 페이스·스테이션 8개·록스존을 한꺼번에 채우므로, 가장 가까운 레벨을 먼저 고른 뒤 기록을 아는 스테이션(스키에르그·로잉 등)만 고쳐 넣으면 됩니다. 이후 레벨 버튼을 다시 누르면 고친 값이 모두 그 레벨의 기본값으로 덮어써지니 주의하세요.',
              },
              {
                q: 'Open과 Pro의 차이는 무엇인가요?',
                a: `운동 종류·순서는 같지만 <strong>중량이 다릅니다</strong>. 예) 썰매 밀기 Open 남 152kg → Pro 남 202kg, 월 볼 Open 남 6kg → Pro 남 9kg. 런 8km와 스테이션 거리는 같고, 월 볼도 기본 ${WALLBALL_REPS}회입니다(여자 Open 횟수는 시즌에 따라 조정된 적이 있어 출전 시즌 룰북 확인 필요). 입문이라면 Open으로 시작하는 것이 일반적입니다.`,
              },
              {
                q: '록스존(RoxZone)이 뭔가요?',
                a: '런과 스테이션 사이를 <strong>이동·전환하는 구간</strong>으로, 그 시간도 전부 기록에 포함됩니다. 전환이 8번 있어 합치면 수 분에 달하므로, 동선과 장비 세팅을 미리 익혀 두면 의외로 큰 시간을 아낄 수 있습니다.',
              },
              {
                q: '런과 스테이션 중 어디에 더 집중해야 하나요?',
                a: '완주 시간에서 <strong>달리기가 차지하는 비중이 가장 큽니다</strong>(엘리트일수록 더 큼). 본 계산기의 「시간 비중」 막대로 본인 비중을 확인하고, 런 비중이 크면 컴파운드 러닝을, 스테이션 비중이 크면 근지구력·테크닉을 보강하세요.',
              },
              {
                q: '더블스(Doubles)는 어떻게 진행되나요?',
                a: '2인 1팀(남자·여자·혼성) 형식으로, 공식 규정상 <strong>1km 달리기는 두 명이 전 구간을 함께</strong> 뛰어야 합니다(한 명이 앞서가면 1분 페널티, 「함께 달리기」 페널티가 3회를 넘으면 랭킹 제외). 스테이션은 두 명이 함께 입장·퇴장하되, 작업량은 「You go, I go」 방식으로 한 명이 수행하는 동안 다른 한 명이 쉬며 자유롭게 분담합니다. 서로 약한 종목을 상대가 더 맡는 분담 전략이 핵심입니다. (HYROX 공식 더블스 룰북 시즌 25/26 기준)',
              },
              {
                q: '더블스와 릴레이(Relay)의 차이는 무엇인가요?',
                a: '<strong>더블스는 2인이 런 8km 전부를 함께 뛰고</strong> 스테이션 작업만 나누는 반면, <strong>릴레이는 4인이 코스를 나눠</strong> 한 명당 1km 런 2회 + 해당 스테이션 2개씩 수행합니다. 두 부문 모두 남자·여자·혼성 팀으로 참가할 수 있어, 풀코스가 부담스러운 입문자는 릴레이 → 더블스 → 개인전 순서로 단계를 밟는 경우가 많습니다. (HYROX 공식 릴레이 룰북 시즌 25/26 기준)',
              },
              {
                q: '첫 출전 준비물과 당일 체크리스트가 궁금해요.',
                a: '공식 규정상 <strong>등록은 hyrox.com에서만</strong> 가능하며 대회 당일 만 16세 이상이어야 합니다. 당일 체크리스트: ① 발목 타이밍 칩 착용(미착용 시 기록 무효) ② 본인 스타트 웨이브 시간 엄수(임의 변경 시 실격) ③ 급수대 물은 음용 전용(몸에 부으면 페널티) ④ 장비·레인은 크루가 배정(임의 선택 불가). 개인 준비물은 접지력 좋은 러닝화, 가벼운 운동복, 에너지젤·전해질 보급 정도면 충분합니다.',
              },
              {
                q: '하이록스 준비에는 훈련 기간이 얼마나 필요한가요?',
                a: '정해진 공식 기준은 없으며 본인의 체력 베이스에 따라 크게 다릅니다. 일반적인 지구력 종목 훈련 원칙처럼 <strong>주 3~5회 훈련을 수 개월에 걸쳐 점진적으로</strong> 쌓는 것이 무난하며, 핵심 구성은 ① 런 베이스(주 2~3회) ② 스테이션 근지구력(썰매·월볼·로잉) ③ 「런+스테이션」을 이어 붙이는 컴파운드 시뮬레이션입니다. 부상 이력이 있거나 운동 경험이 적다면 전문가와 상담 후 시작하는 것이 안전합니다.',
              },
            ]

export default function HyroxPage() {
  return (
    <ToolPage width={760} slug="/tools/sports/hyrox">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/sports/hyrox" />하이록스(HYROX) 계산기
      </h1>
      <p className="tp-lead">
        8km 런 + 8개 스테이션 + 록스존을 합쳐 <strong style={{ color: 'var(--text)' }}>완주 시간을 예측</strong>하고,
        목표 시간에 필요한 런 페이스를 역산하며, <strong style={{ color: 'var(--text)' }}>부문별 중량·규격</strong>까지 한 곳에서 확인하세요.
      </p>

      <UpdatedMeta
        date="2026년 6월"
        basis="HYROX 공식 룰북 시즌 25/26(경기 순서·부문별 중량·규격) · 월 볼 횟수는 26/27 시즌 안내 반영 · 국내 대회 현황은 2026년 6월까지의 공개 자료 기준"
        sources={[
          { label: 'HYROX 공식 사이트 — 룰북·대회 등록', href: 'https://hyrox.com' },
        ]}
      />

      <HyroxClient />

      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>

        {/* 1. 하이록스란 */}
        <section>
          <h2 className="g-h2">하이록스(HYROX)란?</h2>
          <p className="g-p">
            하이록스는 <strong>1km 달리기와 기능성 운동(스테이션)을 8번 번갈아 수행</strong>하는 실내 피트니스 레이스입니다.
            전 세계 동일한 규격·중량으로 진행돼 기록을 직접 비교할 수 있는 것이 특징이며, 마라톤처럼 「완주」 자체가 목표가 되는 대중 종목으로 빠르게 성장하고 있습니다.
          </p>
          <p className="g-p">
            총 거리는 <strong>달리기 8km + 8개 스테이션</strong>, 그리고 운동 사이를 이동·전환하는 <strong>록스존(RoxZone)</strong>까지 모두 기록에 포함됩니다.
          </p>
        </section>

        {/* 2. 진행 순서 */}
        <section>
          <h2 className="g-h2">경기 진행 순서 (런 → 스테이션 8회 반복)</h2>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 420 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>순서</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>스테이션</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>규격</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['① 런 ', '스키에르그 (SkiErg)', '1,000m'],
                    ['② 런 ', '썰매 밀기 (Sled Push)', '50m'],
                    ['③ 런 ', '썰매 끌기 (Sled Pull)', '50m'],
                    ['④ 런 ', '버피 브로드 점프', '80m'],
                    ['⑤ 런 ', '로잉 (Rowing)', '1,000m'],
                    ['⑥ 런 ', '파머스 캐리', '200m'],
                    ['⑦ 런 ', '샌드백 런지', '100m'],
                    ['⑧ 런 ', '월 볼 (Wall Balls)', `${WALLBALL_REPS}회`],
                  ].map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{r[0]}<span style={{ color: 'var(--yellow-700)', fontWeight: 700 }}>1km</span></td>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r[1]}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-note">
            매 스테이션 직전에 1km 달리기가 들어가므로 런은 총 8회(8km)입니다. {WALLBALL_NOTE}
          </p>
        </section>

        {/* 3. 계산 방식 */}
        <section>
          <h2 className="g-h2">예상 완주 시간은 이렇게 계산합니다</h2>
          <p className="g-p">
            이 계산기는 기록을 세 덩어리로 나눠 더합니다. <strong>예상 완주 = 1km 런 페이스 × {RUN_COUNT} + 스테이션 8개 시간의 합 + 록스존 합계</strong>입니다.
            구간별 분할표에서는 록스존 합계를 8등분해 각 스테이션 뒤에 나눠 붙이므로, 중간 체크포인트 시각이 실제 경기 흐름과 비슷하게 누적됩니다.
          </p>
          <p className="g-p">
            목표 역산은 반대 방향입니다. <strong>필요한 런 페이스 = (목표 시간 − 스테이션 합 − 록스존) ÷ {RUN_COUNT}</strong>로, 스테이션과 전환에 쓰고 남은 시간을 8km에 나눠 줍니다.
            남는 시간이 없으면(스테이션·록스존만으로 목표를 넘으면) 페이스를 계산하지 않습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['레벨 기본값', '런 페이스/km', '런 8km', '스테이션 합', '록스존', '예상 완주', '런 비중'].map((h) => (
                    <th scope="col" key={h} style={{ ...TH, textAlign: h === '레벨 기본값' ? 'left' : 'right' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVEL_ROWS.map((r, i) => (
                  <tr key={r.label} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ ...TH, color: 'var(--text)', fontWeight: 600, fontSize: 13 }}>{r.label}</th>
                    <td style={TDN}>{fmtPace(r.pace)}</td>
                    <td style={TDN}>{fmtTime(r.runTotalSec)}</td>
                    <td style={TDN}>{fmtTime(r.stationTotalSec)}</td>
                    <td style={TDN}>{fmtTime(r.roxzoneSec)}</td>
                    <td style={{ ...TDN, fontWeight: 700, color: 'var(--accent-ink)' }}>{fmtTime(r.totalSec)}</td>
                    <td style={TDN}>{r.runShare.toFixed(0)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">
            계산기의 레벨 버튼이 채우는 기본값을 계산기와 같은 식으로 계산한 결과입니다.
          </p>
          <p className="g-p">
            예를 들어 중급 기본값은 스테이션 합 {fmtTime(MID_RES.stationTotalSec)}, 록스존 {fmtTime(MID.roxzoneSec)}입니다. 이 상태로 목표를 1시간 30분으로 잡으면 필요한 런 페이스는 <strong>{fmtPace(REQ_90)}/km</strong>,
            1시간 20분으로 당기면 <strong>{fmtPace(REQ_80)}/km</strong>가 됩니다. 같은 80분 목표라도 스테이션을 합계 5분 줄이면 필요한 페이스는 {fmtPace(REQ_80_FAST)}/km로 풀립니다.
            목표를 올릴 때 런만 빨리 뛰려 하기보다 스테이션·전환에서 줄일 시간을 먼저 찾는 편이 현실적인 이유입니다.
          </p>
          <Callout tone="warn" title="자주 하는 입력 실수">
            평소 1km 최고 기록을 런 페이스에 넣으면 완주 시간이 크게 짧게 나옵니다. 하이록스의 런은 썰매·런지 직후의 무거운 다리로 뛰므로 평소 10km 페이스보다 느리게 잡는 것이 보통입니다.
            스테이션 시간도 몸이 쌩쌩할 때 단독으로 잰 기록이면 실제보다 짧으니, 가능하면 런과 붙여서 연습한 기록을 넣으세요.
          </Callout>
        </section>

        {/* 4. 부문 */}
        <section>
          <h2 className="g-h2">참가 부문 (Division)</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {[
              { t: 'Open', d: '입문·일반. 표준 중량. 가장 많이 참가하는 부문.', c: 'var(--sky-500)' },
              { t: 'Pro', d: '고중량 부문. 썰매·런지·월볼 중량이 더 무겁습니다.', c: 'var(--red-600)' },
              { t: 'Doubles (2인)', d: '둘이 한 팀으로 스테이션 작업을 분담. 런은 함께.', c: 'var(--emerald-600)' },
              { t: 'Relay (4인)', d: '4명이 코스를 나눠 이어 달리는 릴레이 방식.', c: 'var(--purple-600)' },
            ].map((x, i) => (
              <div key={i} style={{ ...card, borderLeft: `4px solid ${x.c}` }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{x.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. 기록 단축 팁 */}
        <section>
          <h2 className="g-h2">기록 단축 핵심 포인트</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {[
              { t: '런이 곧 기록이다', d: '위 레벨별 계산에서 달리기 비중은 절반 안팎. 스테이션 후 무거운 다리로도 페이스를 유지하는 「컴파운드 러닝」 훈련이 핵심.' },
              { t: '월 볼 = 마지막 함정', d: '체력이 바닥난 상태에서 하는 마지막 스테이션. 폼이 무너지면 노렙(no-rep). 평소 50회 연속 + 호흡 리듬을 연습.' },
              { t: '썰매는 자세·각도', d: '낮은 자세로 다리로 밀고, 멈추지 않고 짧은 보폭으로. 그립·신발 마찰이 시간을 가른다.' },
              { t: '록스존을 줄여라', d: '전환 8회 합이 의외로 크다. 동선·장비 세팅을 미리 그려두면 수십 초 절약.' },
            ].map((x, i) => (
              <div key={i} style={{ ...card }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{x.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 한국 하이록스 현황 */}
        <section>
          <h2 className="g-h2">한국 하이록스 현황 (2026년 6월 기준)</h2>
          <p className="g-p">
            하이록스는 <strong>2024년 2월 인천 송도컨벤시아에서 국내 최초로 개최</strong>된 이후 매년 규모가 빠르게 커지고 있습니다.
            2025년 11월에는 서울 코엑스에서 첫 서울 대회가 열렸고(참가자의 약 22%가 외국인), 2026년 5월 인천 대회는 국내 최초로 3일간 진행될 만큼 성장했습니다.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 420 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>대회</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>일정 · 장소</th>
                    <th scope="col" style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>규모</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['하이록스 인천 2024', '2024년 2월 · 송도컨벤시아', '1,068명 (국내 첫 개최)'],
                    ['하이록스 인천 2025', '2025년 5월 · 인천', '4,054명'],
                    ['하이록스 서울 2025', '2025년 11월 8~9일 · 코엑스', '6,000명+ (첫 서울 대회)'],
                    ['하이록스 인천 2026', '2026년 5월 15~17일 · 송도컨벤시아', '약 15,000명 등록 (국내 최초 3일)'],
                  ].map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap' }}>{r[0]}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{r[1]}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-note">
            참가비는 부문·시기마다 다르며, 2025년 11월 서울 대회 기준 <strong style={{ color: 'var(--text)' }}>1인 약 20만 원</strong> 수준으로 보도되었습니다(한국경제, 2025년 11월). 인기 부문은 조기 매진되는 경우가 많습니다.
          </p>
          <p className="g-note">
            차기 서울 대회는 2026년 하반기 개최가 예고되어 있으나, 확정 일정·장소·티켓 오픈은 공식 사이트{' '}
            <a href="https://hyrox.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-ink)', textDecoration: 'underline', textUnderlineOffset: '2px' }}>hyrox.com</a>
            에서 확인하세요. 공식 규정상 대회 등록은 hyrox.com을 통해서만 가능합니다. (출처: 인천광역시·인천관광공사 보도자료, 한국경제·우리일보 보도, HYROX 공식 룰북 시즌 25/26)
          </p>
        </section>

        <AdSlot position="between-tools" minHeight={250} />

        {/* 5. FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 6. 관련 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {[
              { href: '/tools/sports/pace', icon: '🏃', name: '러닝 페이스 계산기', desc: '페이스 ↔ 완주 시간 환산' },
              { href: '/tools/sports/vo2max', icon: '🫁', name: 'VO₂ Max 계산기', desc: '심폐 체력 추정' },
              { href: '/tools/sports/interval-training', icon: '🏃‍♂️', name: '인터벌 훈련 계산기', desc: '런 스피드 강화' },
              { href: '/tools/sports/one-rm', icon: '🏋️', name: '1RM 계산기', desc: '근력 훈련 최대 중량' },
            ].map(t => (
              <Link key={t.href} href={t.href} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>{t.icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 3 }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
