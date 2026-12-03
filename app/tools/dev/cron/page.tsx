import Link from 'next/link'
import CronClient from './CronClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'

export const metadata = buildMetadata({
  path: '/tools/dev/cron',
  title: 'Cron 표현식 생성기·해석기 — 한국어 해석 + 다음 실행 시각',
  description: '크론 표현식을 한국어로 해석하고 다음 실행 시각을 이 기기 시간(한국이면 KST)으로 계산. 빌더·프리셋·@별칭·요일/월 영문 이름·일·요일 OR 규칙 지원.',
  keywords: ['크론 표현식', '크론 생성기', 'cron 해석기', '크론 다음 실행', '크론탭', '스케줄 표현식', '크론 평일'],
})

const FAQ_LD = [
  {
    q: '크론 표현식 읽는 법은?',
    a: '왼쪽부터 <strong>분 · 시 · 일 · 월 · 요일</strong> 5칸으로 읽습니다. 예를 들어 <code>30 14 * * 1</code>은 분=30, 시=14, 일=*(매일), 월=*(매월), 요일=1(월요일) → <strong>매주 월요일 14시 30분</strong>입니다. <code>*</code>는 "모든 값", <code>*/5</code>는 "5단위마다", <code>1-5</code>는 "1부터 5까지", <code>1,15</code>는 "1과 15"를 뜻합니다.',
  },
  {
    q: '매일 특정 시간에 실행하는 크론은?',
    a: '분과 시만 고정하고 나머지를 <code>*</code>로 둡니다. <strong>매일 오전 9시</strong>는 <code>0 9 * * *</code>, <strong>매일 자정</strong>은 <code>0 0 * * *</code>, <strong>매일 오후 6시 30분</strong>은 <code>30 18 * * *</code>입니다. 시는 0~23(24시간제)으로 적습니다. 오후 2시는 14, 밤 11시는 23입니다.',
  },
  {
    q: '평일에만 실행하려면 어떻게 하나요?',
    a: '요일 칸에 <code>1-5</code>(월~금)를 넣습니다. <strong>평일 오전 9시</strong>는 <code>0 9 * * 1-5</code>입니다. 요일은 0=일요일, 1=월요일 … 6=토요일이며, 주말만 실행하려면 <code>0,6</code>을 씁니다. 토요일·일요일 출근일 같은 예외는 cron 한 줄로 표현하기 어려워, 보통 스크립트 안에서 공휴일을 추가로 걸러냅니다.',
  },
  {
    q: '0 0 * * *는 무슨 뜻인가요?',
    a: '분=0, 시=0, 나머지 전부 <code>*</code> → <strong>매일 자정(00:00)에 1회</strong> 실행입니다. 흔히 일일 배치·백업·로그 정리에 씁니다. 비슷하게 <code>0 * * * *</code>는 매시 정각, <code>* * * * *</code>는 매분 실행입니다. <code>@daily</code> 별칭도 같은 의미입니다.',
  },
  {
    q: '요일에서 0과 7의 차이는?',
    a: '둘 다 <strong>일요일</strong>입니다. 리눅스에서 쓰는 Vixie·cronie cron은 요일을 0~7로 받고, 0과 7을 모두 일요일로 취급합니다(0~6이 일~토, 7은 0의 별칭). 따라서 <code>0 0 * * 0</code>과 <code>0 0 * * 7</code>은 동일하게 매주 일요일 자정이며, 이 도구도 입력의 7을 내부적으로 0으로 바꿔 처리합니다. 다만 POSIX 규격은 0~6(0=일)만 정의하고 Kubernetes CronJob 문서도 0~6으로 안내하므로, 여러 환경에서 쓸 표현식이라면 0을 쓰는 편이 안전합니다.',
  },
  {
    q: '일과 요일을 동시에 지정하면 어떻게 되나요?',
    a: '표준 cron은 <strong>OR(둘 중 하나라도 맞으면 실행)</strong>입니다. <code>0 0 13 * 5</code>는 "매월 13일" <em>또는</em> "매주 금요일"에 실행되어, 13일의 금요일뿐 아니라 모든 13일과 모든 금요일에 돌아갑니다. 한쪽만 제한하려면 다른 칸을 <code>*</code>로 두면 됩니다. AND를 원하면 cron 한 줄로는 불가능해 스크립트 쪽에서 날짜를 다시 확인해야 합니다.',
  },
]

const CARD = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 18px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.85 } as const
const CODE = { background: 'var(--bg3)', padding: '2px 6px', borderRadius: 4, fontFamily: 'var(--font-mono)', color: 'var(--text)' } as const
const TH = { padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 } as const

/* KST(UTC+9, 서머타임 없음) 5필드 → UTC 5필드. 9시간을 빼 전날로 넘어가면 요일도 하루 당긴다.
   일(日) 필드가 제한된 상태에서 전날로 넘어가면 '매월 1일 → 전달 말일'처럼 표준 문법으로 표현할 수 없어 null. */
function shiftDow(field: string): string {
  if (field === '*') return field
  return field.split(',').map((part) => {
    const [a, b] = part.split('-').map((x) => (Number(x) + 6) % 7)
    return b === undefined ? String(a) : a <= b ? `${a}-${b}` : `${a}-6,0-${b}`
  }).join(',')
}
function kstToUtc(expr: string): string | null {
  const [mi, h, dom, mon, dow] = expr.split(' ')
  let hh = Number(h) - 9
  if (hh >= 0) return [mi, String(hh), dom, mon, dow].join(' ')
  hh += 24
  if (dom !== '*') return null
  return [mi, String(hh), dom, mon, shiftDow(dow)].join(' ')
}
const KST_ROWS = [
  { want: '매일 오전 9시', kst: '0 9 * * *' },
  { want: '평일 오전 9시', kst: '0 9 * * 1-5' },
  { want: '평일 오전 8시 30분', kst: '30 8 * * 1-5' },
  { want: '매주 월요일 오전 7시', kst: '0 7 * * 1' },
  { want: '매일 자정', kst: '0 0 * * *' },
  { want: '매월 1일 오전 3시', kst: '0 3 1 * *' },
].map((r) => ({ ...r, utc: kstToUtc(r.kst) }))

export default function CronPage() {
  return (
    <ToolPage width={760} slug="/tools/dev/cron">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/dev/cron" />Cron 표현식 생성기·해석기
      </h1>
      <p className="tp-lead">
        크론 표현식을 입력하면 <strong style={{ color: 'var(--text)' }}>한국어 한 줄 해석</strong>과 다음 실행 시각을 보여줍니다.
        반대로 빌더에서 분·시·일·월·요일을 골라 표현식을 만들 수도 있습니다.
      </p>

      <UpdatedMeta
        date="2026년 9월"
        basis="표준 cron 5필드(Vixie·cronie crontab(5)) · Kubernetes CronJob·AWS EventBridge 공식 문서의 필드·요일 규칙"
        sources={[
          { label: 'crontab(5) 매뉴얼', href: 'https://man7.org/linux/man-pages/man5/crontab.5.html' },
          { label: 'POSIX crontab', href: 'https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html' },
          { label: 'Kubernetes CronJob', href: 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/' },
          { label: 'AWS EventBridge 일정 표현식', href: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-scheduled-rule-pattern.html' },
        ]}
      />

      <CronClient />

      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 5필드 구조 ── */}
        <div>
          <h2 className="g-h2">cron 5필드 구조</h2>
          <p className="g-p">
            표준 cron은 공백으로 구분된 5개 필드로 시각을 표현합니다. 왼쪽부터 분·시·일·월·요일 순서입니다.
          </p>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)',
            padding: '16px 18px', fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text)', lineHeight: 2, overflowX: 'auto',
          }}>
            <div style={{ whiteSpace: 'pre' }}><span style={{ color: 'var(--accent)' }}>┌─</span> 분    (0-59)</div>
            <div style={{ whiteSpace: 'pre' }}><span style={{ color: 'var(--accent)' }}>│ ┌─</span> 시   (0-23)</div>
            <div style={{ whiteSpace: 'pre' }}><span style={{ color: 'var(--accent)' }}>│ │ ┌─</span> 일  (1-31)</div>
            <div style={{ whiteSpace: 'pre' }}><span style={{ color: 'var(--accent)' }}>│ │ │ ┌─</span> 월 (1-12)</div>
            <div style={{ whiteSpace: 'pre' }}><span style={{ color: 'var(--accent)' }}>│ │ │ │ ┌─</span> 요일 (0-7, 0·7=일)</div>
            <div style={{ whiteSpace: 'pre', color: 'var(--orange-600)' }}>* * * * *</div>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            예: <code style={CODE}>0 9 * * 1-5</code> = 분 0, 시 9, 일 매일, 월 매월, 요일 월~금 → <strong style={{ color: 'var(--text)' }}>평일 오전 9시</strong>.
            초(second) 필드는 표준 cron에 없습니다(6필드는 Quartz·일부 라이브러리 확장). 요일 7(=일요일)은 Vixie·cronie 등 리눅스 cron의 확장이고, POSIX 규격은 0-6(0=일)만 정의합니다.
          </div>
        </div>

        {/* ── 2. 특수문자 ── */}
        <div>
          <h2 className="g-h2">특수문자 (* / , -) 의미</h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['기호', '의미', '예시'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { o: '*', d: '해당 필드의 모든 값', e: '시 칸의 * = 매시' },
                  { o: '*/n', d: 'n 단위마다 (스텝)', e: '*/15 (분) = 0,15,30,45분' },
                  { o: 'a-b', d: 'a부터 b까지 범위', e: '1-5 (요일) = 월~금' },
                  { o: 'a,b,c', d: '여러 값 나열 (리스트)', e: '0,30 (분) = 정각·30분' },
                  { o: 'a-b/n', d: '범위 안에서 n 단위마다', e: '9-18/3 (시) = 9,12,15,18시' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{r.o}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{r.d}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>{r.e}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            <code style={CODE}>L</code>(말일)·<code style={CODE}>W</code>(가까운 평일)·<code style={CODE}>#</code>(N번째 요일)·<code style={CODE}>?</code>는
            표준 cron에는 없고 Quartz 등 일부 구현에만 있습니다. 이 도구는 표준 5필드(<code style={CODE}>* / , -</code>)만 처리합니다.
          </div>
        </div>

        {/* ── 3. 요일·월 별칭 ── */}
        <div>
          <h2 className="g-h2">요일·월 별칭과 @-축약</h2>
          <p className="g-p">
            자주 쓰는 주기는 <code style={CODE}>@</code> 별칭으로 줄여 쓸 수 있습니다. 이 도구는 입력 시 자동으로 5필드로 풀어 해석합니다.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            {[
              { a: '@hourly', e: '0 * * * *', d: '매시 정각' },
              { a: '@daily', e: '0 0 * * *', d: '매일 자정 (=@midnight)' },
              { a: '@weekly', e: '0 0 * * 0', d: '매주 일요일 0시' },
              { a: '@monthly', e: '0 0 1 * *', d: '매월 1일 0시' },
              { a: '@yearly', e: '0 0 1 1 *', d: '매년 1/1 0시 (=@annually)' },
              { a: '@reboot', e: '—', d: '부팅 시 1회 (시각 계산 불가)' },
            ].map((r, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--accent)', fontWeight: 700 }}>{r.a}</p>
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--muted)', margin: '2px 0 4px' }}>{r.e}</p>
                <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>{r.d}</p>
              </div>
            ))}
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            요일은 숫자만 표준입니다(POSIX 0~6, 리눅스 cron은 7도 일요일로 허용). <code style={CODE}>MON</code>·<code style={CODE}>SUN</code> 같은 영문 약어와
            <code style={CODE}>JAN</code>~<code style={CODE}>DEC</code> 월 약어는 일부 구현만 지원하므로, 호환을 위해 숫자 사용을 권장합니다.
            이 도구는 해석할 때 영문 약어도 숫자로 바꿔 읽습니다.
          </div>
        </div>

        {/* ── 4. OR 규칙 ── */}
        <div>
          <h2 className="g-h2">일과 요일 동시 지정 시 OR 규칙</h2>
          <p className="g-p">
            일(3번째)과 요일(5번째)을 <strong style={{ color: 'var(--text)' }}>둘 다</strong> <code style={CODE}>*</code>로 시작하지 않는 값으로 지정하면,
            표준 cron은 두 조건을 <strong style={{ color: 'var(--text)' }}>OR</strong>로 묶습니다 — 둘 중 하나라도 맞으면 실행합니다.
            반대로 한쪽이 <code style={CODE}>*/2</code>처럼 <code style={CODE}>*</code>로 시작하면 Vixie·cronie는 그 칸을 &lsquo;제한 없음&rsquo;으로 보고 AND로 판정하며, 이 도구도 같은 규칙을 따릅니다(구현마다 다를 수 있음).
          </p>
          <Callout tone="warn" title="0 0 13 * 5 는 '13일의 금요일'이 아닙니다">
            매월 <strong>13일</strong> <em>또는</em> 매주 <strong>금요일</strong> 자정에 실행됩니다. 13일과 모든 금요일이 각각 트리거되므로 한 달에 4~6번 돕니다(13일이 금요일이면 한 번으로 겹침).
            둘 중 하나만 쓰려면 다른 칸을 <code style={CODE}>*</code>로 두세요.
          </Callout>
          <div style={{ ...CARD, marginTop: 12 }}>
            &lsquo;둘 다 만족(AND)&rsquo;하는 조건, 예를 들어 &lsquo;13일이면서 금요일&rsquo;은 cron 한 줄로 표현할 수 없습니다.
            크론은 트리거만 담당하고, 실제 스크립트 첫 줄에서 <code style={CODE}>요일을 다시 확인</code>해 빠져나가는 방식이 일반적입니다.
          </div>
        </div>

        {/* ── 5. Quartz·클라우드 차이 ── */}
        <div>
          <h2 className="g-h2">Quartz·클라우드와 다른 점</h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['환경', '필드 수', '요일 범위', '특이점'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { e: '표준 cron (이 도구)', f: '5', d: '0-7 (0·7=일, 7은 Vixie·cronie 확장 — POSIX는 0-6)', n: '일·요일 OR, 초 없음' },
                  { e: 'Quartz (Java)', f: '6~7', d: '1-7 (1=일)', n: '초 필수, L·W·# 지원, 일·요일에 ? 필요' },
                  { e: 'Spring @Scheduled', f: '6', d: '0-7 (0·7=일)', n: '맨 앞에 초 필드 추가, Spring 5.3+는 L·W·# 지원' },
                  { e: 'AWS EventBridge 규칙', f: '6', d: '1-7 (1=일)', n: '초 없음·끝에 연도 필드, 일·요일 중 하나는 ?, 항상 UTC' },
                  { e: 'Kubernetes CronJob', f: '5', d: '0-6 (7 불가)', n: '시간대는 kube-controller-manager 기준(관리형은 대개 UTC), 1.27+ spec.timeZone 지정 가능' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 600 }}>{r.e}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{r.f}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{r.d}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12 }}>{r.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            가장 큰 차이는 <strong style={{ color: 'var(--text)' }}>초 필드 유무</strong>와 <strong style={{ color: 'var(--text)' }}>요일 번호 기준</strong>입니다.
            Quartz·EventBridge는 요일이 1=일요일이라 표준 cron의 숫자를 그대로 옮기면 하루씩 어긋나고(표준의 <code style={CODE}>1-5</code> 월~금 → <code style={CODE}>2-6</code>),
            Kubernetes는 7을 일요일로 받지 않으므로 <code style={CODE}>0</code>을 쓰세요. 또 클라우드 스케줄러는 보통 <code style={CODE}>UTC</code> 기준이라 KST 시각을 그대로 적으면 9시간 늦게 실행됩니다 — 아래 표 참고.
          </div>
        </div>

        {/* ── 5-1. KST → UTC 환산 ── */}
        <div>
          <h2 className="g-h2">KST 시각을 UTC 스케줄러에 옮기는 법</h2>
          <p className="g-p">
            한국 표준시(KST)는 UTC+9이고 서머타임이 없어 늘 9시간을 빼면 됩니다. 함정은 <strong style={{ color: 'var(--text)' }}>오전 9시 이전</strong>입니다 —
            UTC로는 전날이 되므로 요일도 하루 앞당겨야 합니다. 아래 표는 표준 5필드 기준으로 환산한 값으로, Kubernetes(컨트롤러가 UTC일 때)·GitHub Actions 같은 UTC 스케줄러에 그대로 쓸 수 있습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['원하는 실행 (KST)', 'KST 표현식', 'UTC 표현식', '비고'].map((h) => (
                    <th scope="col" key={h} style={TH}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {KST_ROWS.map((r, i) => (
                  <tr key={r.kst} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600, fontSize: 12 }}>{r.want}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 12, whiteSpace: 'nowrap' }}>{r.kst}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--accent-ink)', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{r.utc ?? '표현 불가'}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12 }}>
                      {r.utc === null
                        ? 'UTC로는 전달 말일 18시 — 표준 cron엔 말일(L)이 없어 28-31일 트리거 + 날짜 조건이 필요. EventBridge는 cron(0 18 L * ? *)로 가능'
                        : Number(r.kst.split(' ')[1]) >= 9 ? '같은 날 — 시만 9 빼기'
                          : r.kst.endsWith('* * *') ? 'UTC로는 전날 — 요일·일 제한이 없어 시만 바꾸면 됨' : 'UTC로는 전날 — 요일 숫자를 하루 당김'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            UTC 표현식 열은 KST 표현식에서 시를 9 빼고, 음수가 되면 24를 더한 뒤 요일 숫자를 하나씩 줄여(0이면 6) 계산한 값입니다.
            Kubernetes 1.27 이상이면 변환 대신 <code style={CODE}>spec.timeZone: Asia/Seoul</code>을 지정하는 편이 실수가 적고,
            EventBridge Scheduler(규칙이 아닌 스케줄러)도 시간대를 직접 고를 수 있습니다. 반대로 서버 crontab은 그 서버의 시스템 시간대를 따르므로
            <code style={CODE}>timedatectl</code>로 시간대부터 확인하세요.
          </div>
        </div>

        {/* ── 6. crontab 실무 등록·디버깅 ── */}
        <div>
          <h2 className="g-h2">crontab 등록과 디버깅 — cron에서만 안 될 때</h2>
          <p className="g-p">
            리눅스에서는 <code style={CODE}>crontab -e</code>로 편집기를 열어 한 줄 추가하고 저장하면 즉시 등록됩니다.
            <code style={CODE}>crontab -l</code>로 목록을 확인하고, <code style={CODE}>crontab -r</code>은 확인 질문 없이
            전체 삭제되므로 주의하세요. &lsquo;터미널에서 직접 실행하면 되는데 cron에서만 안 된다&rsquo;면 대부분 환경변수 차이가 원인입니다 —
            cron은 로그인 셸이 아니라 <code style={CODE}>SHELL=/bin/sh</code>, <code style={CODE}>PATH=/usr/bin:/bin</code>의
            최소 환경으로 명령을 실행합니다(crontab(5) 기준).
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['증상', '원인', '해결'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { s: 'command not found', c: 'PATH가 /usr/bin:/bin뿐이라 /usr/local/bin 등을 못 찾음', f: '명령을 절대경로로 쓰거나 crontab 상단에 PATH= 선언' },
                  { s: '수동 실행은 OK, cron만 실패', c: '비로그인 sh 실행이라 ~/.bashrc의 변수·alias 미적용', f: '필요한 환경변수를 crontab이나 스크립트 안에 직접 선언' },
                  { s: 'date +%d 뒤 명령이 잘림', c: '%는 crontab에서 개행으로 해석, 이후는 표준입력으로 전달', f: '\\%로 이스케이프하거나 스크립트 파일로 분리' },
                  { s: '실행됐는지 흔적이 없음', c: '출력이 파일이 아닌 메일로만 감', f: '명령 뒤에 >> /var/log/작업.log 2>&1 리다이렉트' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 600, fontSize: 12 }}>{r.s}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontSize: 12 }}>{r.c}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>{r.f}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            cron은 명령이 출력(stdout·stderr)을 내면 그 내용을 메일로 보내려 시도합니다. crontab 상단에
            <code style={CODE}>MAILTO=me@example.com</code>을 적으면 수신 주소를 지정하고, <code style={CODE}>{'MAILTO=""'}</code>는
            메일 발송을 끕니다. 실행 여부 자체는 <code style={CODE}>grep CRON /var/log/syslog</code>(데비안·우분투)나
            <code style={CODE}>journalctl -u cron</code>(RHEL 계열은 crond)으로 확인할 수 있습니다.
          </div>
        </div>

        {/* ── 7. 비자명 주기 레시피 ── */}
        <div>
          <h2 className="g-h2">한 줄로 안 되는 주기 — 실무 레시피</h2>
          <p className="g-p">
            &lsquo;매월 마지막 날&rsquo;이나 &lsquo;2주마다&rsquo;는 표준 5필드 문법만으로 표현할 수 없습니다. 이럴 땐 트리거를
            조금 넓게 걸어 두고, 명령 앞에서 날짜 조건을 확인해 아니면 빠져나가는 패턴을 씁니다(GNU date 기준).
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['원하는 주기', '표현식', '조건·비고'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { p: '매월 마지막 날 0시', e: '0 0 28-31 * *', n: '[ "$(date -d tomorrow +\\%d)" = "01" ] && 명령 — 표준 cron엔 L(말일)이 없어 "내일이 1일인지"로 판별' },
                  { p: '2주마다 월요일 9시', e: '0 9 * * 1', n: '[ $(( $(date +\\%V) % 2 )) -eq 1 ] && 명령 — ISO 주차 홀짝 체크. 53주가 있는 해의 연말·연초엔 한 번 어긋날 수 있음' },
                  { p: '업무시간만 10분마다', e: '*/10 9-17 * * 1-5', n: '*/10 9-18로 쓰면 18:50까지 돌아감 — 18시 정각에 끝내려면 0 18 * * 1-5 한 줄 추가' },
                  { p: '격월(홀수 달) 1일', e: '0 0 1 1-11/2 *', n: '1·3·5·7·9·11월 — 범위+스텝 문법으로 한 줄 해결 가능' },
                  { p: '매월 첫째 월요일', e: '0 9 * * 1', n: '[ $(date +\\%d) -le 7 ] && 명령 — 0 9 1-7 * 1은 OR 규칙 탓에 1~7일 전부에도 실행되므로 금물' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--accent)', fontWeight: 600, fontSize: 12 }}>{r.p}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontFamily: 'var(--font-mono)', fontSize: 12, whiteSpace: 'nowrap' }}>{r.e}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: 12 }}>{r.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...CARD, marginTop: 12 }}>
            예시의 <code style={CODE}>\%</code>는 crontab 한 줄에 인라인으로 넣을 때의 이스케이프이며, 별도 스크립트 파일
            안에서는 그냥 <code style={CODE}>%</code>를 씁니다. macOS·BSD의 date는 <code style={CODE}>-d tomorrow</code> 대신
            <code style={CODE}>date -v+1d</code>를 사용합니다. 조건이 두 개 이상 겹치면 crontab 한 줄에 욱여넣지 말고
            스크립트로 빼는 편이 읽기도, 로그 남기기도 쉽습니다.
          </div>
        </div>

        <AdSlot position="between-tools" minHeight={250} />

        {/* ── FAQ ── */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* ── 관련 도구 ── */}
        <div>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/dev/json', icon: '📋', name: 'JSON 포맷터', desc: 'JSON 정렬·압축·트리·검증' },
              { href: '/tools/dev/regex', icon: '🔍', name: '정규식 테스터', desc: '패턴 매칭·그룹·치환 미리보기' },
              { href: '/tools/dev/base64', icon: '🔐', name: 'Base64 인코더/디코더', desc: '텍스트·파일·JWT Base64 변환' },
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
