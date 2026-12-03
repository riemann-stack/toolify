import Link from 'next/link'
import NetworkTestClient from './NetworkTestClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import ToolIconBadge from '@/components/ToolIconBadge'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolPage from '@/components/ToolPage'
import {
  calcStats, componentScores, gradeTableRows, responseScore, verdictFor,
  FAIL_BASE, FAIL_POINTS_PER_PCT, JITTER_POINTS_PER_MS, LAT_POINTS_PER_MS, MIN_TAIL_MS, PING_COUNT, POOR_LOSS,
  READY, SCORE_BANDS, SITE_TARGETS, SLOW_MS, UNSTABLE_MS, VERDICT_SHORT, type VerdictLevel,
} from './networkTestUtils'

export const metadata = buildMetadata({
  path: '/tools/dev/network-test',
  title: '인터넷 회선 진단 — 핑·지터·실패율로 티켓팅 회선 점검 (브라우저 측정)',
  description:
    '브라우저에서 핑·지터·요청 실패율을 재 티켓팅·수강신청에 쓸 회선인지 판정합니다. 다운로드 속도와 예매처 연결 상태는 참고로 함께 보여 줍니다.',
  keywords: [
    '인터넷 속도 측정', '핑 측정', '지터 측정', '회선 진단', '티켓팅 회선',
    '수강신청 회선', 'speedtest', '네트워크 진단', 'Wi-Fi 진단',
    '광랜 속도', '5G 속도', 'LTE 속도', '핑테스트',
    '인터파크 응답속도', '예스24 응답속도', '멜론티켓 회선',
  ],
})

const card: React.CSSProperties = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-card)',
  padding: '20px 22px',
}
const cell: React.CSSProperties = {
  padding: '10px 14px',
  borderBottom: '1px solid var(--border)',
  fontSize: '13px',
  color: 'var(--text)',
  verticalAlign: 'top',
}
const headCell: React.CSSProperties = {
  padding: '10px 14px',
  textAlign: 'left',
  fontWeight: 700,
  fontSize: '12px',
  color: 'var(--muted)',
  borderBottom: '1px solid var(--border)',
  background: 'var(--bg3)',
  whiteSpace: 'nowrap',
}

const FAQ_LD = [
  {
    q: '측정값이 speedtest.net 같은 속도 측정 사이트와 다릅니다. 왜인가요?',
    a: '재는 방식이 다릅니다. 일반 속도 측정 사이트는 <strong>가까운 측정 서버</strong>와 <strong>여러 연결을 동시에</strong> 열어 10초 안팎 동안 최대한 많이 받아 회선의 최고 속도를 잽니다. 본 도구는 youtil 서버(Edge)에서 <strong>연결 1개로 1MB 또는 5MB</strong>를 한 번 받습니다. 연결 초반에 TCP가 속도를 끌어올리는 구간을 빼려고 뒤 절반으로 계산하지만, 연결이 하나뿐이고 파일이 작아 다운로드 속도는 대체로 더 낮게 나옵니다. 대신 티켓팅에서 중요한 &lsquo;웹 요청 하나가 오가는 시간&rsquo;(핑·지터)은 실제 웹사이트 이용과 같은 HTTP 방식으로 잽니다.',
  },
  {
    q: '터미널 ping 명령과 결과가 다른데요?',
    a: `ping은 ICMP 패킷으로 네트워크 왕복만 재지만, 브라우저는 보안상 ICMP를 보낼 수 없어 본 도구는 <strong>HTTP 요청-응답 시간</strong>을 잽니다. 여기에는 서버가 요청을 받아 응답을 만드는 처리 시간이 더해지므로 보통 ping보다 조금 높게 나옵니다. 첫 요청은 DNS 조회·TLS 연결 수립이 섞여 버리고, 이후 ${PING_COUNT}회는 이미 열린 연결로 보냅니다. 회선 자체의 성능은 튀는 값의 영향을 받지 않는 <strong>최소 핑</strong>으로 판정합니다.`,
  },
  {
    q: '사이트 연결 상태의 시간이 곧 그 사이트에서의 티켓팅 속도인가요?',
    a: '아닙니다. 표시되는 시간은 <strong>youtil 서버(Edge)가 각 사이트에 새로 연결해 HEAD 요청을 보내고 응답을 받기까지</strong> 걸린 시간이라 내 기기·회선과는 관계가 없고, 같은 Edge를 거치는 사람은 누구나 비슷한 값을 봅니다. 새 연결의 DNS·TLS 시간이 들어 있어 이미 접속해 둔 사이트를 쓸 때보다 크게 나옵니다. 그래서 점수·판정에는 넣지 않고, 사이트가 지금 응답하는지 확인하는 참고로만 보여 줍니다. 브라우저에서도 no-cors 방식으로 다른 사이트에 요청을 보내 응답이 도착하는 시간은 잴 수 있지만, 응답 상태를 읽을 수 없고 측정할 때마다 내 IP 주소가 그 사이트들에 전해지므로 이 도구는 그렇게 재지 않습니다. HEAD 요청을 막는 사이트는 403·405 같은 상태 코드가 보일 수 있는데, 응답은 왔으므로 연결 자체는 된 것입니다.',
  },
  {
    q: '지터가 큰데 핑은 낮습니다. 티켓팅에 써도 되나요?',
    a: '권하지 않습니다. 본 도구의 지터는 <strong>연속한 두 측정값 차이의 평균</strong>이라, 최소 핑 20ms에 지터 40ms면 요청 하나하나가 수십 ms씩 들쭉날쭉하다는 뜻입니다. 오픈 순간의 요청이 운 나쁘게 느린 쪽에 걸릴 수 있습니다. 지터는 대부분 Wi-Fi 구간에서 생기므로 ① 유선 LAN 연결, ② 2.4GHz 대신 5GHz 접속, ③ 공유기와 가까운 자리로 이동, ④ 같은 공유기에서 영상 스트리밍·대용량 다운로드 중지 순서로 점검한 뒤 다시 측정하세요.',
  },
  {
    q: '5G인데 핑이 100ms 넘게 나옵니다.',
    a: '5G는 기지국과의 거리, 실내·지하 여부, 같은 기지국 사용자 수에 따라 지연이 크게 달라집니다. 실내에서는 5G 신호가 약해 LTE로 오가며 전환되는 과정에서 지연이 튀기도 합니다. 같은 자리에서 시간대를 바꿔 두세 번 측정해 보고, 계속 높으면 휴대폰 설정에서 LTE 우선으로 바꿔 비교하거나 유선·Wi-Fi 5GHz 환경을 쓰세요. 참고로 정부 평가의 5G 평균 다운로드 속도(973.55Mbps)는 전국 평가 지점에서 정해진 측정 절차로 잰 평균이라 개인 기기의 순간 측정값과 직접 비교하기 어렵습니다.',
  },
  {
    q: '다운로드 속도가 가입한 요금제 속도(예: 500Mbps)보다 훨씬 낮아요.',
    a: '대부분 측정 방식 때문입니다. ① 1MB는 작아서 뒤 절반만 재도 연결이 최고 속도에 오르기 전에 끝나는 경우가 많으므로 5MB가 더 정확합니다. ② 연결 1개만 쓰므로 여러 연결을 동시에 쓰는 속도 측정 사이트보다 낮습니다. ③ Wi-Fi 구간(공유기 규격·거리·벽)이 병목인 경우가 많습니다 — 같은 기기를 유선으로 연결해 다시 재 보면 원인을 가를 수 있습니다. 5MB로도 계속 낮으면 여러 연결로 재는 공식 속도 측정으로 다시 확인한 뒤 통신사에 문의하세요. 티켓팅에는 다운로드 속도보다 핑·지터가 훨씬 중요하니, 수십 Mbps 이상이면 속도는 크게 신경 쓰지 않아도 됩니다.',
  },
]

/* 해설의 표·예시는 화면과 같은 함수(networkTestUtils)로 빌드 때 계산한다 — 경계값·공식을 손으로 옮겨 적지 않는다 */
const GRADE_ROWS = gradeTableRows()
const stats = (min: number, jitter: number, failed = 0) =>
  ({ min, jitter, failed, attempts: PING_COUNT, loss: failed / PING_COUNT })
const VERDICT_ROWS: { level: VerdictLevel; when: string }[] = [
  { level: 'good', when: `최소 핑 ${READY.minMs}ms 미만 · 지터 ${READY.jitterMs}ms 미만 · 요청 실패 0번 — 셋 다` },
  { level: 'fair', when: '좋음도 점검도 아닐 때' },
  { level: 'poor', when: `최소 핑 ${SLOW_MS}ms 이상 · 지터 ${UNSTABLE_MS}ms 이상 · 요청 실패율 ${POOR_LOSS * 100}% 초과 — 하나라도` },
]
const VERDICT_TITLE: Record<VerdictLevel, string> = {
  good: verdictFor(stats(10, 1)).title,
  fair: verdictFor(stats(60, 1)).title,
  poor: verdictFor(stats(150, 1)).title,
}
const pts = (v: number) => `${Math.round(v)}점`
const band = (l: VerdictLevel) => `${SCORE_BANDS[l][0]}~${SCORE_BANDS[l][1]}점`
const COMPONENT_ROWS = [
  ['최소 핑', `100 − ${LAT_POINTS_PER_MS} × 최소 핑(ms)`,
    `${READY.minMs}ms → ${pts(componentScores(READY.minMs, 0, 0, 0).lat)} · ${SLOW_MS}ms → ${pts(componentScores(SLOW_MS, 0, 0, 0).lat)}`],
  ['지터', `100 − ${JITTER_POINTS_PER_MS} × 지터(ms)`,
    `${READY.jitterMs}ms → ${pts(componentScores(0, READY.jitterMs, 0, 0).jit)} · ${UNSTABLE_MS}ms → ${pts(componentScores(0, UNSTABLE_MS, 0, 0).jit)}`],
  ['요청 실패', `실패 0번이면 100, 있으면 ${FAIL_BASE} − ${FAIL_POINTS_PER_PCT} × 실패율(%)`,
    [1, 2, 3].map(f => `${f}번 → ${pts(componentScores(0, 0, f, f / PING_COUNT).fail)}`).join(' · ') + ` (${PING_COUNT}번 중)`],
]
const SCORE_EXAMPLES = [
  { label: '유선 광랜', min: 12, jitter: 3, failed: 0 },
  { label: '혼잡한 2.4GHz Wi-Fi', min: 38, jitter: 22, failed: 0 },
  { label: '요청 2번 실패', min: 15, jitter: 4, failed: 2 },
  { label: '약한 모바일 신호', min: 65, jitter: 35, failed: 1 },
].map((e) => ({ ...e, ...responseScore(stats(e.min, e.jitter, e.failed)) }))
const WIFI = SCORE_EXAMPLES[1]
const JITTER_EXAMPLE = calcStats([20, 24, 21, 35], 4).jitter.toFixed(1)
const SITE_NAMES = SITE_TARGETS.map((t) => t.short).join('·')

export default function NetworkTestPage() {
  return (
    <ToolPage width={880} slug="/tools/dev/network-test">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/dev/network-test" />인터넷 회선 진단
      </h1>
      <p className="tp-lead">
        핑·지터·요청 실패율로 <strong style={{ color: 'var(--text)' }}>티켓팅·수강신청에 쓸 회선인지</strong> 판정합니다. 다운로드 속도와 예매처 연결 상태는 참고로 보여 줍니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="LTE·5G 평균: 과기정통부·NIA 2025 통신서비스 품질평가 (2025.12.30 발표)"
        sources={[
          { label: '과기정통부 보도자료(정책브리핑)', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156737428' },
          { label: 'KDI 경제정보센터 게시본', href: 'https://eiec.kdi.re.kr/policy/materialView.do?num=275568' },
          { label: 'RFC 3550 (지터 정의)', href: 'https://www.rfc-editor.org/rfc/rfc3550' },
        ]}
      />

      <NetworkTestClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>

        {/* 1. 왜 회선 진단이 중요한가 */}
        <section>
          <h2 className="g-h2">왜 티켓팅·수강신청에 회선이 중요한가?</h2>
          <p className="g-p">
            티켓팅·수강신청은 오픈 시각에 몰린 요청 가운데 <strong>누구의 요청이 먼저 서버에 도착하느냐</strong>의 경쟁입니다.
            시계를 정확히 맞춰도 요청이 서버까지 가는 데 100ms가 더 걸린다면, 그만큼 늦게 줄을 서는 셈입니다.
            좌석 선택·결제처럼 여러 번 요청이 오가는 과정에서는 이 차이가 단계마다 쌓입니다.
          </p>
          <p className="g-p">
            그래서 중요한 지표는 다운로드 속도보다 <strong>핑(요청-응답 시간)</strong>과 <strong>지터(핑의 흔들림)</strong>입니다.
            평균 핑이 낮아도 지터가 크면 결정적인 순간의 요청 하나가 느린 쪽에 걸릴 수 있습니다.
          </p>
        </section>

        {/* 2. 측정 방식 */}
        <section>
          <h2 className="g-h2">이 도구가 실제로 재는 것</h2>
          <p className="g-p">
            측정은 3단계로 보통 5~10초 걸립니다(회선이 느리면 더 걸립니다). 브라우저에서 할 수 있는 방법만 쓰므로, 숫자가 무엇을 뜻하는지 알고 보면 해석이 정확해집니다.
            <strong>점수와 판정에는 1단계 값만</strong> 쓰고, 2·3단계는 참고로 보여 줍니다.
          </p>
          <ol className="g-list">
            <li><strong>응답 시간(핑·지터·요청 실패율)</strong> — youtil 서버(Edge)에 작은 HTTP 요청을 보내 응답까지의 시간을 잽니다. 첫 요청은 DNS·TLS 연결 수립이 섞이므로 버리고, 이어서 {PING_COUNT}번을 차례로 보냅니다. 5초 안에 정상 응답(HTTP 200번대)이 오지 않으면 실패로 셉니다 — 회사·학교 방화벽이나 공유기의 차단 페이지가 대신 응답한 경우도 실패입니다.</li>
            <li><strong>사이트 연결 상태(참고)</strong> — {SITE_NAMES} {SITE_TARGETS.length}곳에 youtil 서버(Edge)가 대신 HEAD 요청(막히면 1바이트 GET)을 보내 응답이 오는지와 왕복 시간을 잽니다(8초 제한). 내 기기가 아니라 서버에서 사이트까지 잰 값이라 내 회선 상태와는 관계가 없습니다.</li>
            <li><strong>다운로드(참고)</strong> — 압축되지 않는 무작위 바이트 1MB(1,000,000바이트) 또는 5MB를 연결 1개로 받습니다. 연결 초반에는 TCP가 전송 속도를 천천히 올리므로 <strong>절반을 받은 뒤부터 끝까지(뒤 절반)</strong>의 시간으로 속도(Mbps = 바이트 × 8 ÷ 초 ÷ 10<sup>6</sup>)를 계산합니다. 뒤 절반이 {MIN_TAIL_MS}ms보다 짧게 끝나면 시간 재기 오차가 커서 전체로 계산하고, 30초 안에 다 받지 못하면 받은 만큼으로 계산합니다.</li>
          </ol>
          <p className="g-p">
            성공한 샘플(최대 {PING_COUNT}개)에서 최소·중앙값(개수가 짝수면 가운데 두 값의 평균)·평균·P95({PING_COUNT}개면 빠른 순으로 {Math.ceil(PING_COUNT * 0.95)}번째 값)·최대를 구하고, <strong>지터는 측정 순서대로 이웃한 두 값의 차이(절댓값)를 평균</strong>한 값입니다.
            예를 들어 샘플이 20, 24, 21, 35ms라면 차이는 4, 3, 14ms이고 지터는 (4+3+14)÷3 = {JITTER_EXAMPLE}ms입니다.
            인터넷 음성·영상 전송 규격인 RFC 3550은 같은 차이를 1/16씩 누적해 부드럽게 만든 추정식을 쓰는데, 본 도구는 {PING_COUNT}개로 끝나는 짧은 측정이라 단순 평균을 씁니다.
            튀는 값 하나가 표준편차처럼 전체를 크게 부풀리지 않는 방식입니다.
          </p>
        </section>

        {/* 3. 판정 기준 */}
        <section>
          <h2 className="g-h2">판정 기준 — 등급표와 판정</h2>
          <p className="g-p">
            결과의 색·등급은 아래 경계값으로 매깁니다. 핑 등급은 평균이 아니라 <strong>최소 핑</strong>(회선이 낼 수 있는 가장 빠른 왕복)을 기준으로 합니다.
            다운로드 등급은 참고로만 보여 주고 판정에는 쓰지 않습니다.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '520px' }}>
                <thead>
                  <tr>
                    {['등급', '최소 핑', '지터', '다운로드'].map((h) => <th scope="col" key={h} style={headCell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {GRADE_ROWS.map((r) => (
                    <tr key={r[0]}>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>{r[0]}</th>
                      <td style={cell}>{r[1]}</td>
                      <td style={cell}>{r[2]}</td>
                      <td style={cell}>{r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            판정은 등급표와 같은 경계로 세 가지 중 하나를 냅니다. 최소 핑이 &lsquo;보통&rsquo;({READY.minMs}~{SLOW_MS}ms)이면 지터가 안정적이어도 &lsquo;좋음&rsquo;이 나오지 않습니다.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                <thead>
                  <tr>
                    {['판정', '조건', '응답 점수', '결과 문구'].map((h) => <th scope="col" key={h} style={headCell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {VERDICT_ROWS.map((r) => (
                    <tr key={r.level}>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 700, whiteSpace: 'nowrap' }}>{VERDICT_SHORT[r.level]}</th>
                      <td style={cell}>{r.when}</td>
                      <td style={{ ...cell, whiteSpace: 'nowrap' }}>{band(r.level)}</td>
                      <td style={cell}>{VERDICT_TITLE[r.level]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-note">
            지터는 4단계, 핑·다운로드는 5단계입니다. 최소 핑 {READY.minMs}ms 이상, 지터 {READY.jitterMs}ms 이상, 요청 실패가 한 번이라도 있으면 결과에 고칠 방법이 함께 나옵니다.
          </p>
        </section>

        {/* 4. 응답 점수 */}
        <section>
          <h2 className="g-h2">응답 점수는 이렇게 매겨요</h2>
          <p className="g-p">
            응답 점수(100점 만점)는 최소 핑·지터·요청 실패 세 항목의 점수 가운데 <strong>가장 낮은 값</strong>입니다.
            티켓팅에서는 평균이 좋아도 한 번 느리거나 실패한 요청이 문제가 되므로, 가장 약한 항목이 점수를 정하게 했습니다.
            항목 점수는 판정 경계가 70점·40점에 오도록 잡았고, 점수는 판정 구간({VERDICT_SHORT.good} {band('good')} · {VERDICT_SHORT.fair} {band('fair')} · {VERDICT_SHORT.poor} {band('poor')})을 벗어나지 않습니다.
            다운로드 속도는 점수에 넣지 않습니다.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '560px' }}>
                <thead>
                  <tr>
                    {['항목', '항목 점수(0~100)', '예'].map((h) => <th scope="col" key={h} style={headCell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {COMPONENT_ROWS.map((r) => (
                    <tr key={r[0]}>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>{r[0]}</th>
                      <td style={cell}>{r[1]}</td>
                      <td style={cell}>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            아래는 가상의 측정값을 같은 계산에 넣은 예시입니다.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '680px' }}>
                <thead>
                  <tr>
                    {['예시 상황', '최소 핑', '지터', '요청 실패', '핑 점수', '지터 점수', '실패 점수', '응답 점수', '판정'].map((h) => <th scope="col" key={h} style={headCell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {SCORE_EXAMPLES.map((e) => (
                    <tr key={e.label}>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{e.label}</th>
                      <td style={cell}>{e.min}ms</td>
                      <td style={cell}>{e.jitter}ms</td>
                      <td style={cell}>{e.failed}/{PING_COUNT}</td>
                      <td style={cell}>{Math.round(e.lat)}</td>
                      <td style={cell}>{Math.round(e.jit)}</td>
                      <td style={cell}>{Math.round(e.fail)}</td>
                      <td style={{ ...cell, fontWeight: 700, color: 'var(--accent-ink)' }}>{e.total}</td>
                      <td style={cell}>{VERDICT_SHORT[e.level]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            &lsquo;{WIFI.label}&rsquo; 예시처럼 최소 핑이 {WIFI.min}ms로 괜찮아도 지터가 {WIFI.jitter}ms면 지터 점수 {Math.round(WIFI.jit)}점이 그대로 응답 점수가 됩니다 — Wi-Fi가 불안정하면 점수가 크게 떨어지는 이유입니다.
            반대로 다운로드가 아무리 빨라도 점수는 오르지 않습니다. 티켓팅에서 속도보다 지연·안정성을 보도록 만든 점수입니다.
          </p>
        </section>

        {/* 5. 정부 평가 기준값 */}
        <section>
          <h2 className="g-h2">참고 기준값 — 2025년 통신서비스 품질평가</h2>
          <p className="g-p">
            과학기술정보통신부·한국지능정보사회진흥원(NIA)이 2025년 12월 30일 발표한 품질평가의 평균 다운로드 속도입니다.
            전국 평가 지점에서 정해진 측정 절차로 잰 값이라, 브라우저 연결 하나로 잰 본 도구의 다운로드 값과 나란히 견줄 수 없습니다.
            본 도구의 다운로드 값은 같은 기기에서 유선·Wi-Fi·모바일을 바꿔 가며 비교하는 데 쓰세요.
          </p>
          <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
            <div className="tableScroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                <thead>
                  <tr>
                    {['구분', '평균 다운로드', '비고'].map((h) => <th scope="col" key={h} style={headCell}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[
                    /* 2025.12.30 발표 — 측정 방식이 5G·LTE 동시 측정으로 바뀌어 정부가 전년과 단순 비교가 어렵다고 밝힘(뉴시스·아이뉴스24 2025-12-30 보도).
                       'LTE 독립 측정 172.60Mbps' 줄은 출처를 확인하지 못해 뺐다(2026-12). */
                    ['5G (3사 평균)', '973.55Mbps', '측정 방식이 바뀌어(5G·LTE 동시 측정) 전년(1,025.52Mbps)과 단순 비교할 수 없음. KT 1,030.25 · SKT 1,024.50 · LGU+ 865.88Mbps'],
                    ['LTE (3사 평균)', '96.18Mbps', '5G·LTE 동시 측정 방식(실제 이용 환경 반영). 전년(178.05Mbps)과 단순 비교할 수 없음'],
                  ].map((r) => (
                    <tr key={r[0]}>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{r[0]}</th>
                      <td style={{ ...cell, fontWeight: 700 }}>{r[1]}</td>
                      <td style={{ ...cell, color: 'var(--muted)', fontSize: 12 }}>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 6. 회선 환경별 권장 */}
        <section>
          <h2 className="g-h2">회선 환경별 권장 사항</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {[
              { env: '광랜 유선 LAN', color: 'var(--success)', tips: '지연·흔들림이 가장 적은 환경. 노트북이라도 가능하면 LAN 케이블로 연결' },
              { env: '광랜 + Wi-Fi 5GHz', color: 'var(--success)', tips: '공유기와 같은 방·가까운 거리라면 충분. 벽·층을 사이에 두면 신호가 급격히 약해짐' },
              { env: '5G (휴대폰)', color: 'var(--accent-ink)', tips: 'LTE보다 지연이 낮은 편이지만 기지국 거리·혼잡도에 따라 변동. 오픈 전 같은 자리에서 측정' },
              { env: 'LTE (휴대폰)', color: 'var(--warning)', tips: '5G·광랜보다 지연과 흔들림이 큰 편. 가능하면 유선·Wi-Fi 5GHz로 전환' },
              { env: 'Wi-Fi 2.4GHz', color: 'var(--warning)', tips: '벽 투과는 좋지만 전자레인지·블루투스·이웃 공유기와 간섭이 잦음. 5GHz로 전환 또는 유선' },
              { env: '공용·카페 Wi-Fi', color: 'var(--danger)', tips: '여러 사람이 대역폭을 나눠 써 지연·손실이 크고, 인증 페이지 세션이 끊길 수 있어 비권장' },
            ].map((b) => (
              <div key={b.env} style={{ background: 'var(--bg2)', border: `1px solid color-mix(in srgb, ${b.color} 30%, transparent)`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: '13px', color: b.color, fontWeight: 700, marginBottom: '6px' }}>{b.env}</p>
                <p style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.7, margin: 0 }}>{b.tips}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. 회선 개선 체크리스트 */}
        <section>
          <h2 className="g-h2">회선 개선 5분 체크리스트</h2>
          <ol className="g-list">
            <li><strong>유선 LAN 연결</strong> — Wi-Fi 구간이 사라지면 지터와 실패율이 가장 크게 줄어듭니다.</li>
            <li><strong>Wi-Fi 5GHz 접속</strong> — 공유기가 2.4GHz·5GHz를 같은 이름으로 내보내면 관리 화면에서 이름을 나눠 5GHz에 직접 붙으세요.</li>
            <li><strong>공유기 가까이</strong> — 5GHz는 벽·문·층을 지날 때 신호가 크게 약해지므로 같은 공간에서 쓰는 것이 좋습니다.</li>
            <li><strong>같은 공유기의 다른 사용 줄이기</strong> — 영상 스트리밍·게임 업데이트·클라우드 동기화가 대역폭을 나눠 가집니다.</li>
            <li><strong>VPN·프록시 끄기</strong> — 해외 서버를 거치면 국내 사이트까지 왕복 거리가 늘어 지연이 수십~수백 ms 더해집니다.</li>
            <li><strong>브라우저 정리</strong> — 불필요한 탭과 확장 프로그램을 끄고, 시크릿 창에서 한 번 더 측정해 비교합니다.</li>
            <li><strong>바꾼 뒤 다시 측정</strong> — 한 가지씩 바꾸고 재측정해야 무엇이 효과가 있었는지 알 수 있습니다.</li>
          </ol>
        </section>

        {/* 8. 한계 */}
        <section>
          <h2 className="g-h2">본 도구의 한계</h2>
          <Callout tone="warn" title="측정값은 참고용입니다">
            <ul>
              <li>브라우저에서는 ICMP ping·traceroute를 쓸 수 없어 HTTP 요청 시간으로 대신 잽니다.</li>
              <li>사이트 연결 상태는 youtil 서버(Edge)에서 각 사이트까지 잰 값이라 내 회선과는 관계가 없습니다. 사이트가 응답하는지 확인하는 참고용입니다.</li>
              <li>한 번의 측정은 그 순간의 상태입니다. 실제로 쓸 시간대에 같은 자리에서 다시 재 보세요.</li>
              <li>다운로드는 연결 1개로 재는 참고치(뒤 절반 기준)라 점수·판정에 넣지 않습니다. 모바일 데이터에서는 1MB 옵션을 권장합니다.</li>
              <li>측정 API는 시각·무작위 바이트·대상 사이트 응답 시간만 돌려주며, 측정 결과는 서버에 저장하지 않고 새로고침하면 사라집니다.</li>
            </ul>
          </Callout>
        </section>

        {/* 9. FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 10. 함께 쓰면 좋은 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <Link href="/tools/date/server-time" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>⏱️</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>실시간 서버 시간</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>티켓팅·수강신청 정시</div>
            </Link>
            <Link href="/tools/dev/http-status" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>🌐</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>HTTP 상태 코드 검색기</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>429·503 의미 확인</div>
            </Link>
            <Link href="/tools/dev/curl" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>🌀</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>cURL 변환기</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>API 요청 디버깅</div>
            </Link>
            <Link href="/tools/dev/url-encode" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>🔗</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>URL 인코더/디코더</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>UTM·추적 파라미터</div>
            </Link>
            <Link href="/tools/life/pomodoro" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>🍅</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>뽀모도로 타이머</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>집중 모드</div>
            </Link>
            <Link href="/tools/health/caffeine" style={{ ...card, display: 'block', textDecoration: 'none' }}>
              <div style={{ fontSize: '22px', marginBottom: '6px' }}>☕</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>카페인 잔존량 트래커</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>티켓팅 직전 컨디션</div>
            </Link>
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
