'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import { useUrlParams } from '@/components/useUrlParams'
import { useEffect, useMemo, useRef, useState } from 'react'
import s from './network-test.module.css'
import {
  calcStats, rateLatency, rateJitter, rateSpeed, responseScore, verdictFor, downloadMbps, parsePop, edgeLabel,
  networkShare, networkShareInput, networkShareScore,
  PING_COUNT, SITE_TARGETS, VERDICT_SHORT, type LatencyStats, type NetworkShareInput, type Tone, type VerdictLevel,
} from './networkTestUtils'

/* ─── 타입 ─── */
type Phase = 'idle' | 'latency' | 'sites' | 'download' | 'done'

interface SiteResult {
  url: string
  label: string
  edgeMs?: number   // youtil 서버(Edge) → 사이트 왕복(서버가 잰 값)
  status?: number
  error?: string
}

interface DownloadResult {
  bytes: number
  durationMs: number
  mbps: number
  method: 'tail' | 'whole'
  partial: boolean  // 30초 안에 다 받지 못해 받은 만큼으로 계산
}
type DownloadOutcome = { ok: true; result: DownloadResult } | { ok: false; reason: string }

const TONE: Record<Tone, string> = { success: s.toneSuccess, warning: s.toneWarning, danger: s.toneDanger }
const VERDICT_TONE: Record<VerdictLevel, Tone> = { good: 'success', fair: 'warning', poor: 'danger' }

/* ─── 측정 함수 ─── */
/** AbortSignal.timeout은 Safari 16부터라 그 전 iOS에서도 되게 AbortController + setTimeout으로 */
function withTimeout(ms: number) {
  const c = new AbortController()
  const id = setTimeout(() => c.abort(), ms)
  return { signal: c.signal, clear: () => clearTimeout(id) }
}

async function measureOnce(): Promise<{ ms: number | null; vercelId: string | null }> {
  const t = withTimeout(5000)
  const t0 = performance.now()
  try {
    const r = await fetch(`/api/time?t=${t0}-${Math.random()}`, { cache: 'no-store', signal: t.signal })
    await r.text()
    // 사내망·공유기 차단 페이지(403·5xx)는 응답이 와도 실패로 센다
    return { ms: r.ok ? performance.now() - t0 : null, vercelId: r.headers.get('x-vercel-id') }
  } catch {
    return { ms: null, vercelId: null }
  } finally {
    t.clear()
  }
}

async function measureSite(url: string): Promise<Omit<SiteResult, 'label'>> {
  const t = withTimeout(8000)
  try {
    const r = await fetch(`/api/proxy-time?url=${encodeURIComponent(url)}`, { cache: 'no-store', signal: t.signal })
    const data = await r.json() as { ok?: boolean; rttMs?: number; httpStatus?: number; error?: string }
    if (data.ok && typeof data.rttMs === 'number') return { url, edgeMs: Math.round(data.rttMs), status: data.httpStatus }
    return { url, error: data.error || '응답을 받지 못했습니다.' }
  } catch {
    return { url, error: '결과를 받지 못했습니다(시간 초과 또는 네트워크 오류).' }
  } finally {
    t.clear()
  }
}

async function measureDownload(bytes: number): Promise<DownloadOutcome> {
  const t = withTimeout(30_000)
  let t0 = 0, size = 0, sizeHalf = 0, tHalf = 0
  const finish = (partial: boolean): DownloadOutcome => {
    const end = performance.now()
    const { mbps, method } = downloadMbps({ size, durMs: end - t0, sizeHalf, tailMs: tHalf ? end - tHalf : 0 })
    return { ok: true, result: { bytes: size, durationMs: end - t0, mbps, method, partial } }
  }
  try {
    const r = await fetch(`/api/speedtest?bytes=${bytes}&t=${performance.now()}`, { cache: 'no-store', signal: t.signal })
    if (!r.ok) return { ok: false, reason: `서버가 HTTP ${r.status}로 응답했습니다.` }
    // 타이머는 응답 헤더를 받은 뒤부터 — 요청 왕복·서버 처리 시간을 빼고 본문 전송만 잰다
    t0 = performance.now()
    if (r.body) {
      const reader = r.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (!tHalf && size >= bytes / 2) { tHalf = performance.now(); sizeHalf = size }
      }
    } else {
      size = (await r.blob()).size
    }
    return size > 0 ? finish(false) : { ok: false, reason: '받은 데이터가 없습니다.' }
  } catch {
    // 30초 제한에 걸렸으면 받은 만큼으로 계산한다 — 버리면 느린 회선일수록 결과가 없다
    return t0 && size > 0 ? finish(true) : { ok: false, reason: '30초 안에 받지 못했거나 연결이 끊겼습니다.' }
  } finally {
    t.clear()
  }
}

/* ════════════════════════════════════════════════════════════
   COMPONENT
   ════════════════════════════════════════════════════════════ */
export default function NetworkTestClient() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [progressLabel, setProgressLabel] = useState('')

  const [latency, setLatency] = useState<LatencyStats | null>(null)
  const [sites, setSites] = useState<SiteResult[]>([])
  const [download, setDownload] = useState<DownloadOutcome | null>(null)
  const [downloadSize, setDownloadSize] = useState<1 | 5>(1)
  const [ranSize, setRanSize] = useState<1 | 5>(1)  // 결과를 잰 크기 — 측정 뒤 칩을 바꿔도 결과 문구는 그대로
  const [pop, setPop] = useState<ReturnType<typeof parsePop>>(null)

  // 공유 링크(?p=12.345&j=1.27&x=1&d=85.3)로 받은 측정 결과 — 마운트 뒤 1회, 범위 안 값만. 내 결과로 쓰지 않고 비교용으로만 보인다
  const [received, setReceived] = useState<NetworkShareInput | null>(null)
  useUrlParams((p) => { setReceived(networkShareInput(p)) })

  const isRunning = phase !== 'idle' && phase !== 'done'

  /* 끝나면 결과로 — 단, 측정 중에 사용자가 직접 스크롤했으면 그 자리를 지킨다 */
  const resultRef = useRef<HTMLDivElement>(null)
  const startYRef = useRef(0)
  const userScrolledRef = useRef(false)
  const scrollPendingRef = useRef(false)
  useEffect(() => {
    if (!isRunning) return
    const mark = () => { userScrolledRef.current = true }
    const onKey = (e: KeyboardEvent) => { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key)) mark() }
    window.addEventListener('wheel', mark, { passive: true })
    window.addEventListener('touchmove', mark, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', mark)
      window.removeEventListener('touchmove', mark)
      window.removeEventListener('keydown', onKey)
    }
  }, [isRunning])
  useEffect(() => {
    if (phase !== 'done' || !scrollPendingRef.current) return
    scrollPendingRef.current = false
    if (userScrolledRef.current || Math.abs(window.scrollY - startYRef.current) > 40) return
    const card = resultRef.current
    if (!card) return
    const el = card.closest<HTMLElement>('[data-result-band]') ?? card  // 결과 띠 머리까지 보이게
    const root = getComputedStyle(document.documentElement)
    const topPad = parseFloat(root.scrollPaddingTop) || 0
    const bottomPad = parseFloat(root.getPropertyValue('--bottom-nav-h')) || 0
    const r = el.getBoundingClientRect()
    if (r.top >= topPad && r.bottom <= window.innerHeight - bottomPad) return  // 이미 다 보임
    el.scrollIntoView({ block: 'start' })
  }, [phase])

  const runFullTest = async () => {
    if (isRunning) return
    startYRef.current = window.scrollY
    userScrolledRef.current = false
    scrollPendingRef.current = true
    setLatency(null)
    setSites([])
    setDownload(null)
    setProgress(0)
    setRanSize(downloadSize)

    // ── 1) 응답 시간 — 첫 요청은 DNS·TLS 연결 수립이 섞여 버리고, 이어서 20번 ──
    setPhase('latency')
    setProgressLabel('응답 시간 재는 중')
    const warm = await measureOnce()
    let vercelId = warm.vercelId
    const samples: number[] = []
    for (let i = 0; i < PING_COUNT; i++) {
      const r = await measureOnce()
      if (r.ms !== null) samples.push(r.ms)
      vercelId = vercelId ?? r.vercelId
      setProgress(((i + 1) / PING_COUNT) * 60)
    }
    setPop(parsePop(vercelId))
    setLatency(calcStats(samples, PING_COUNT))
    if (samples.length === 0) {  // 연결이 없으면 나머지도 실패하므로 바로 끝낸다
      setPhase('done')
      return
    }

    // ── 2) 사이트 연결 상태(참고) — youtil 서버가 대신 요청 ──
    setPhase('sites')
    setProgressLabel('사이트 연결 상태 확인 중')
    const siteResults = await Promise.all(SITE_TARGETS.map(async st => ({ ...(await measureSite(st.url)), label: st.label })))
    setSites(siteResults)
    setProgress(75)

    // ── 3) 다운로드(참고) ──
    setPhase('download')
    setProgressLabel(`다운로드 속도 재는 중(${downloadSize}MB)`)
    setDownload(await measureDownload(downloadSize * 1_000_000))
    setProgress(100)
    setPhase('done')
  }

  /* ─── 판정 ─── */
  const latencyFailed = latency !== null && latency.samples.length === 0
  const ok = latency && !latencyFailed ? latency : null
  const score = ok ? responseScore(ok) : null
  const verdict = ok ? verdictFor(ok) : null
  const latGrade = ok ? rateLatency(ok.min) : null
  const jitGrade = ok ? rateJitter(ok.jitter) : null
  const edge = edgeLabel(pop)
  const dl = download?.ok ? download.result : null
  const dlGrade = dl ? rateSpeed(dl.mbps) : null
  const done = phase === 'done'

  /* 결과 공유 — 측정이 다 끝난 뒤에만(다운로드까지 담는다) */
  const share = useMemo(
    () => (done && ok ? networkShare({ min: ok.min, jitter: ok.jitter, failed: ok.failed, mbps: dl?.mbps ?? null }) : null),
    [done, ok, dl],
  )
  const got = useMemo(() => (received ? networkShareScore(received) : null), [received])

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/date/server-time', label: '실시간 서버 시간' },
          { href: '/tools/dev/http-status', label: 'HTTP 상태 코드' },
          { href: '/tools/dev/curl',        label: 'cURL 변환기' },
        ]}
      >
        브라우저에서 잴 수 있는 지표만 씁니다(ICMP ping 아님). 측정 요청은 youtil 서버로만 보내고, 결과는 저장하지 않습니다.
      </Disclaimer>

      {/* ─── 시작 ─── */}
      <div className={s.startCard}>
        <div className={s.sizeRow} role="group" aria-labelledby="nt-size-label">
          <span id="nt-size-label" className={s.sizeLabel}>다운로드 크기</span>
          <div className={`ui-chips ${s.sizeChips}`}>
            <button type="button" className="ui-chip" aria-pressed={downloadSize === 1}
              onClick={() => setDownloadSize(1)} disabled={isRunning}>1MB 빠르게</button>
            <button type="button" className="ui-chip" aria-pressed={downloadSize === 5}
              onClick={() => setDownloadSize(5)} disabled={isRunning}>5MB 정확하게</button>
          </div>
        </div>
        <button type="button" className="ui-btn ui-btn-primary ui-btn-block" onClick={runFullTest} disabled={isRunning}>
          {isRunning ? '측정 중…' : done ? '다시 측정' : '측정 시작'}
        </button>
        {isRunning ? (
          <div className={s.progress}>
            <div className={s.progressTrack} aria-hidden="true">
              <div className={s.progressBar} style={{ transform: `scaleX(${progress / 100})` }} />
            </div>
            <div className={s.progressText}>{progressLabel} · {Math.round(progress)}%</div>
          </div>
        ) : (
          <p className={s.startHint}>보통 5~10초 · 데이터 약 {downloadSize}MB</p>
        )}
      </div>

      {/* 링크로 받은 측정 결과 — 비교용(내 회선은 [측정 시작]으로) */}
      {received && got && (
        <section className={`${s.card} ${s.received}`} aria-labelledby="nt-got-title">
          <h3 id="nt-got-title" className={s.cardTitle}>받은 측정 결과<small>링크를 보낸 사람의 회선 — 내 회선과는 관계없어요</small></h3>
          <p className={s.receivedMain}>
            <span className={s.receivedNum}>{got.score.total}</span><span className={s.receivedUnit}>점</span>
            <span className={`${s.receivedVerdict} ${TONE[VERDICT_TONE[got.score.level]]}`}>{VERDICT_SHORT[got.score.level]}</span>
          </p>
          <p className={s.receivedMeta}>
            최소 핑 {got.min.toFixed(1)}ms · 지터 {got.jitter.toFixed(1)}ms
            {received.failed > 0 && ` · 실패 ${received.failed}/${PING_COUNT}`}
            {received.mbps !== null && ` · 다운로드 ${received.mbps.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}Mbps`}
          </p>
          <p className={s.receivedHint}>
            {done && score ? `내 회선은 ${score.total}점(${VERDICT_SHORT[score.level]})이에요.` : '[측정 시작]을 누르면 내 회선을 재서 견줘 볼 수 있어요.'}
          </p>
        </section>
      )}

      {/* 스크린리더용 결과 알림 — 주 결과 숫자는 아래 data-result-label */}
      <p className="srOnly" role="status">
        {done && score && verdict ? `측정 완료 — 응답 점수 ${score.total}점. ${verdict.title}` : done && latencyFailed ? '측정 실패 — youtil 서버에 연결하지 못했습니다' : ''}
      </p>

      {latencyFailed && latency && (
        <div ref={resultRef} className={s.card}>
          <h3 className={s.cardTitle}>응답 시간을 재지 못했습니다</h3>
          <p className={s.note}>
            요청 {latency.attempts}번이 모두 실패했습니다. 인터넷 연결이 끊겼거나, 회사·학교 방화벽이나 광고 차단 확장 프로그램이 요청을 막았을 수 있습니다.
            연결을 확인한 뒤 다시 측정해 주세요.
          </p>
        </div>
      )}

      {/* ─── 응답 점수·판정 ─── */}
      {ok && score && verdict && latGrade && jitGrade && (
        <ResultBand title="측정 결과" live={false}>
          <div ref={resultRef} className={`${s.overallCard} ui-receipt`}>
            <div className={s.overallScore}>
              <div className={s.scoreLabel}>응답 점수</div>
              <div className={s.scoreNum} data-result-label="응답 점수">
                <RollingNumber value={String(score.total)} /><span className={s.scoreNumUnit}>점</span>
              </div>
              <div className={s.scoreUnit}>100점 만점</div>
            </div>
            <div className={s.overallRight}>
              <p className={`${s.verdict} ${TONE[VERDICT_TONE[verdict.level]]}`}>{verdict.title}</p>
              <div className={s.badgeRow}>
                <span className={`${s.badge} ${TONE[latGrade.tone]}`}>응답 {latGrade.label}</span>
                <span className={`${s.badge} ${TONE[jitGrade.tone]}`}>안정성 {jitGrade.label}</span>
                {ok.failed > 0 && <span className={`${s.badge} ${s.toneDanger}`}>실패 {ok.failed}/{ok.attempts}</span>}
              </div>
              {verdict.recs.length > 0 && (
                <ul className={s.recList}>
                  {verdict.recs.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              )}
              <p className={s.scoreNote}>최소 핑·지터·요청 실패 중 가장 약한 항목으로 매깁니다(70점 이상 좋음 · 40~69 보통 · 39 이하 점검). 다운로드 속도는 넣지 않습니다.</p>
            </div>
          </div>
        </ResultBand>
      )}

      {/* 결과 공유 — 이미지·링크(최소 핑·지터·실패 수·다운로드를 담는다) */}
      {share && <ShareResult {...share} path="/tools/dev/network-test" fileName="youtil-network-test" />}

      {/* ─── 응답 시간 ─── */}
      {ok && latGrade && jitGrade && (
        <section className={s.card} aria-labelledby="nt-lat-title">
          <h3 id="nt-lat-title" className={s.cardTitle}>응답 시간<small>내 기기 → {edge}</small></h3>
          <div className={s.statGrid}>
            <Stat label="최소 핑" value={ok.min.toFixed(1)} unit="ms" sub={latGrade.label} tone={latGrade.tone} />
            <Stat label="중앙값" value={ok.median.toFixed(1)} unit="ms" sub="절반은 이보다 빠름" />
            <Stat label="평균" value={ok.avg.toFixed(1)} unit="ms" sub={`P95 ${ok.p95.toFixed(0)}ms`} />
            <Stat label="지터" value={ok.jitter.toFixed(1)} unit="ms" sub={jitGrade.label} tone={jitGrade.tone} />
            <Stat label="요청 실패율" value={(ok.loss * 100).toFixed(0)} unit="%" sub={`${ok.attempts - ok.failed}/${ok.attempts}회 성공`}
              tone={ok.failed > 0 ? 'danger' : undefined} />
            <Stat label="최대" value={ok.max.toFixed(0)} unit="ms" sub="가장 느렸던 응답" />
          </div>
          <SampleSparkline samples={ok.samples} />
        </section>
      )}

      {/* ─── 사이트 연결 상태(참고) ─── */}
      {sites.length > 0 && (
        <section className={s.card} aria-labelledby="nt-site-title">
          <h3 id="nt-site-title" className={s.cardTitle}>티켓팅 사이트 연결 상태<small>참고 · {edge} → 사이트</small></h3>
          <p className={s.note}>
            youtil 서버가 각 사이트에 대신 요청해 잰 값이라 <strong>내 회선 상태와는 관계없고</strong> 점수·판정에도 넣지 않습니다. 사이트가 응답하는지 확인하는 용도로 보세요.
          </p>
          <ul className={s.siteList}>
            {[...sites]
              .sort((a, b) => (a.edgeMs ?? Infinity) - (b.edgeMs ?? Infinity))
              .map(site => (
                <li key={site.url} className={s.siteItem}>
                  <span className={s.siteName}>
                    {site.label}
                    <small>{site.url.replace(/^https?:\/\//, '')}</small>
                  </span>
                  {site.edgeMs !== undefined
                    ? <span className={s.siteValue}>{site.edgeMs}<small>ms</small></span>
                    : <span className={`${s.siteValue} ${s.siteNone}`}>응답 없음</span>}
                  <span className={`${s.siteMeta} ${site.edgeMs === undefined ? s.siteFail : ''}`}>
                    {site.edgeMs !== undefined ? `응답함 · HTTP ${site.status ?? '—'}` : site.error}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* ─── 다운로드(참고) ─── */}
      {download && (dl && dlGrade ? (
        <section className={s.card} aria-labelledby="nt-dl-title">
          <h3 id="nt-dl-title" className={s.cardTitle}>다운로드 속도<small>참고 · 연결 1개로 {ranSize}MB</small></h3>
          <div className={s.dlMain}>
            <div className={s.dlNum}>{dl.mbps.toFixed(1)}<small>Mbps</small></div>
            <div className={s.dlRight}>
              <span className={`${s.badge} ${TONE[dlGrade.tone]}`}>{dlGrade.label}</span>
              <div className={s.dlDesc}>{dlGrade.desc}</div>
              <div className={s.dlMeta}>
                {(dl.bytes / 1_000_000).toFixed(1)}MB · {dl.durationMs < 1000 ? `${Math.round(dl.durationMs)}ms` : `${(dl.durationMs / 1000).toFixed(2)}초`}{dl.method === 'tail' ? ' · 뒤 절반으로 계산' : ''}
              </div>
            </div>
          </div>
          {dl.partial && <p className={s.note}>30초 안에 다 받지 못해 받은 만큼으로 계산했습니다.</p>}
          <p className={s.note}>
            브라우저 연결 하나로 잰 참고치라 회선의 최고 속도보다 낮게 나오는 게 보통이고, 티켓팅에는 위의 응답 시간이 더 중요합니다.
            {ranSize === 1
              ? ' 속도가 궁금하면 5MB로 다시 재 보세요.'
              : dl.mbps < 20 ? ' 5MB로도 20Mbps에 못 미치면 여러 연결로 재는 공식 속도 측정으로 다시 확인하고, 계속 낮으면 통신사에 문의하세요.' : ''}
          </p>
        </section>
      ) : !download.ok && (
        <section className={s.card} aria-labelledby="nt-dl-title">
          <h3 id="nt-dl-title" className={s.cardTitle}>다운로드 속도를 재지 못했습니다</h3>
          <p className={s.note}>{download.reason} 응답 점수·판정에는 영향이 없습니다. 다시 측정해 보세요.</p>
        </section>
      ))}
    </div>
  )
}

/* ─── 통계 칸 ─── */
function Stat({ label, value, unit, sub, tone }: { label: string; value: string; unit: string; sub: string; tone?: Tone }) {
  return (
    <div className={s.statBox}>
      <div className={s.statLabel}>{label}</div>
      <div className={`${s.statNum} ${tone ? TONE[tone] : ''}`}>{value}<small>{unit}</small></div>
      <div className={s.statSub}>{sub}</div>
    </div>
  )
}

/* ─── 샘플 흐름 — 측정 순서대로(낮을수록 좋음). 폭에 맞춰 늘어나도 선 굵기는 그대로 ─── */
function SampleSparkline({ samples }: { samples: number[] }) {
  if (samples.length < 2) return null
  const W = 600, H = 80, P = 6
  const max = Math.max(...samples) * 1.1 || 1
  const stepX = (W - P * 2) / (samples.length - 1)
  const pts = samples.map((v, i) => `${(P + i * stepX).toFixed(1)},${(P + (1 - v / max) * (H - P * 2)).toFixed(1)}`)
  return (
    <figure className={s.spark}>
      <figcaption className={s.sparkCaption}>요청 {samples.length}번의 응답 시간 흐름 (낮을수록 좋음)</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={s.sparkSvg} aria-hidden="true">
        <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round"
          vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  )
}
