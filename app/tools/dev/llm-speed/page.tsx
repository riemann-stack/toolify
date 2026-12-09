import LlmSpeedClient from './LlmSpeedClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import DataFigure from '@/components/DataFigure'
import Callout from '@/components/Callout'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import {
  KEPCO_RATES_ASOF, KEPCO_RATES_EFFECTIVE, KEPCO_RESIDENTIAL_LOW_TIERS, KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH,
} from '@/lib/krElectricityRates'
import { MODELS as API_MODELS, KRW_PER_USD, PRICE_CHECKED } from '../token-counter/tokenCounterData'
import {
  HW_PRESETS, BENCH_MODEL, BENCH_BYTES, DEFAULT_ETA, DEFAULT_CTX, DEFAULT_HOURS, DAYS_PER_MONTH, DEFAULT_KRW_PER_KWH,
  findHw, findModel, bpwOf, etaOf, estimate, calcUsage, memCheck, kwhFor,
  fmtTps, fmtDuration, fmtWon, fmtKwh, fmtInt, fmtEtaPct, fmtCtx, type HwPreset,
} from './llmSpeedData'

export const metadata = buildMetadata({
  path: '/tools/dev/llm-speed',
  title: '로컬 LLM 속도·전기요금 계산기 — 내 GPU·Mac에서 초당 몇 토큰?',
  description: 'GPU·Mac의 메모리 대역폭과 모델 크기(양자화)로 로컬 LLM 생성 속도(tok/s)를 추정하고 하루·한 달 전기요금까지 계산. RTX 3060~5090·M2~M5 Ultra·Ryzen AI Max+ 프리셋, llama.cpp 공개 실측으로 보정.',
  keywords: [
    '로컬 LLM 속도', '초당 토큰', 'tok/s 계산', 'llama.cpp 속도', 'ollama 속도',
    'GPU 메모리 대역폭', 'LLM 전기요금', 'RTX 4090 LLM', 'Mac LLM 속도',
  ],
})

/* 가이드의 숫자는 모두 위 계산기와 같은 함수(llmSpeedData)로 빌드 때 계산한다 — 손으로 옮겨 적지 않는다 */
const hwOf = (id: string): HwPreset => {
  const h = findHw(id)
  if (!h) throw new Error(`llm-speed: 하드웨어 없음 ${id}`)
  return h
}
const modelOf = (id: string) => {
  const m = findModel(id)
  if (!m) throw new Error(`llm-speed: 모델 없음 ${id}`)
  return m
}
const Q4 = bpwOf('Q4_K_M')
const L8 = modelOf('llama31-8b')
const Q32 = modelOf('qwen3-32b')
const L70 = modelOf('llama33-70b')
const MOE = modelOf('qwen3-30b-a3b')
const H3060 = hwOf('rtx3060')
const H4090 = hwOf('rtx4090')
const gb = (bytes: number, d = 2) => (bytes / 1e9).toFixed(d)

/* 공식 예시: RTX 3060 + Llama 3.1 8B Q4_K_M, 대화 길이 4K */
const EX = estimate(H3060, L8, Q4, DEFAULT_CTX)
const EX_BARE = H3060.bandwidthGBs * 1e9 / EX.bytes.weights            // 보정 없이 가중치만 — 이론 상한
const EX_USE = calcUsage(EX.tps, 'hours', DEFAULT_HOURS, H3060.powerW, DEFAULT_KRW_PER_KWH)!
const EX_4090_BARE = H4090.bandwidthGBs * 1e9 / EX.bytes.weights
const EX_4090 = estimate(H4090, L8, Q4, DEFAULT_CTX)
const EX_MOE = estimate(H4090, MOE, Q4, DEFAULT_CTX)
const EX_32K = estimate(H3060, L8, Q4, 32768)

/* 표 1·2: 보정 계수 */
const ETA_ROWS = (kinds: HwPreset['kind'][]) => HW_PRESETS.filter((h) => kinds.includes(h.kind)).map((h) => ({ h, eta: etaOf(h) }))
const ETA_PC = ETA_ROWS(['nvidia', 'amd'])
const ETA_MAC = ETA_ROWS(['apple'])
const ETAS = HW_PRESETS.map(etaOf)
const ETA_LO = Math.min(...ETAS)
const ETA_HI = Math.max(...ETAS)
const hwByEta = (eta: number) => HW_PRESETS.find((h) => etaOf(h) === eta)!

/* 표 3: 하드웨어별 예상 속도 (Q4_K_M, 대화 4K) */
const SPEED_MODELS = [L8, Q32, L70]
const SPEED_ROWS = HW_PRESETS.map((h) => ({
  h,
  cells: SPEED_MODELS.map((m) => ({ tps: estimate(h, m, Q4, DEFAULT_CTX).tps, fit: memCheck(h, m, Q4, DEFAULT_CTX).fit })),
}))

/* 표 4: 누진 단계별 한 달 요금 — 하루 2시간 × 30일 */
const MONTH_KWH = (h: HwPreset) => kwhFor(h.powerW ?? 0, DEFAULT_HOURS * 3600) * DAYS_PER_MONTH
const KWH_3060 = MONTH_KWH(H3060)
const KWH_4090 = MONTH_KWH(H4090)

/* 표 5: 100만 토큰 — 로컬 전기요금 vs API 출력 단가 */
const LOCAL_1M = ['rtx3060', 'rtx4090', 'rtx5090', 'ryzenaimax395'].map((id) => {
  const h = hwOf(id)
  const e = estimate(h, L8, Q4, DEFAULT_CTX)
  return { h, tps: e.tps, krw: kwhFor(h.powerW ?? 0, 1e6 / e.tps) * DEFAULT_KRW_PER_KWH, hours: 1e6 / e.tps / 3600 }
})
/* 각 사 저가 모델(토큰 카운터 가격표의 badge '저가') — 회사 순서는 예전 표 그대로 */
const API_1M = ['gpt-6-luna', 'gemini-3.5-flash-lite', 'claude-haiku-5-5'].map((id) => {
  const m = API_MODELS.find((x) => x.id === id)
  if (!m) throw new Error(`llm-speed: API 모델 없음 ${id}`)
  return { m, krw: m.outputPricePerM * KRW_PER_USD }
})
const LOCAL_MAX = Math.max(...LOCAL_1M.map((r) => r.krw))
const API_MIN = Math.min(...API_1M.map((r) => r.krw))

/* 표 6: 프롬프트 처리(pp512) vs 생성(tg128) */
const PP_ROWS = ['rtx4090', 'rtx3060', 'm5max', 'm4max', 'm2ultra', 'ryzenaimax395'].map((id) => {
  const h = hwOf(id)
  return { h, ratio: h.bench.pp512 / h.bench.tg128 }
})
const PROMPT_TOKENS = 4000
const PP_4090 = PROMPT_TOKENS / H4090.bench.pp512
const PP_M4MAX = PROMPT_TOKENS / hwOf('m4max').bench.pp512

/* 같은 칩, 양자화별 효율 — #4167 요약표의 F16·Q8_0·Q4_0 생성 속도(M2 Ultra 76코어). 크기: Q4_0은 llama-bench의 3.56GiB,
   Q8_0·F16은 6.74B × 8.5·16bit(Q8_0 = 32개 묶음마다 int8 32바이트 + 배율 2바이트) */
const M2U = hwOf('m2ultra')
const M2U_TG = { f16: 41.02, q8: 66.64 }
const QEFF = {
  f16: (M2U_TG.f16 * BENCH_MODEL.paramsB * 1e9 * 2) / (M2U.bandwidthGBs * 1e9),
  q8: (M2U_TG.q8 * BENCH_MODEL.paramsB * 1e9 * (8.5 / 8)) / (M2U.bandwidthGBs * 1e9),
  q4: etaOf(M2U),
}
const pct = (x: number) => `${Math.round(x * 100)}%`

const FAQ_LD = [
  {
    q: '로컬 LLM 속도는 왜 GPU 연산 성능보다 메모리 대역폭으로 정해지나요?',
    a: `혼자 쓰는 채팅처럼 한 번에 한 문장을 만들 때(배치 1)는 토큰 하나마다 <strong>모델 가중치 전체를 메모리에서 한 번씩 읽어야</strong> 합니다. 읽은 바이트당 계산은 곱셈·덧셈 몇 번뿐이라 연산 장치는 대부분 데이터를 기다리고, 속도는 &lsquo;초당 몇 GB를 읽느냐&rsquo;로 정해져요. 예를 들어 RTX 4090(${fmtInt(H4090.bandwidthGBs)}GB/s)이 Llama 3.1 8B Q4_K_M(가중치 약 ${gb(EX.bytes.weights, 1)}GB)을 돌리면 이론 상한이 초당 약 ${fmtInt(EX_4090_BARE)}토큰이고, llama.cpp 실측으로 보정한 이 계산기의 추정은 대화 ${fmtCtx(DEFAULT_CTX)}에서 약 ${fmtTps(EX_4090.tps)}토큰입니다.`,
  },
  {
    q: '계산값과 실제 속도가 다르게 나오는 이유는 무엇인가요?',
    a: '보정 계수는 특정 빌드·특정 모델(Llama 2 7B Q4_0)의 실측 한 번에서 뽑은 값입니다. 실제로는 ① llama.cpp·ollama·LM Studio의 버전과 백엔드(CUDA·Metal·Vulkan), ② 양자화 종류마다 다른 복원(디퀀트) 계산량, ③ 대화 길이(KV 캐시), ④ 노트북의 발열 제한, ⑤ VRAM이 모자라 일부 층이 CPU에서 도는 경우에 따라 달라집니다. 내 기기에서 한 번 재 본 속도가 있으면 &lsquo;보정 계수&rsquo;를 고쳐 맞추세요 — 잰 tok/s ÷ 계산된 tok/s × 지금 보정 계수가 새 값입니다.',
  },
  {
    q: '질문을 넣고 첫 글자가 나오기까지는 얼마나 걸리나요?',
    a: `입력(프롬프트)은 토큰 여러 개를 한꺼번에 행렬 곱으로 처리해서 메모리가 아니라 <strong>연산 성능</strong>이 병목입니다. 그래서 생성 속도와 따로 봐야 해요. 같은 벤치마크(Llama 2 7B Q4_0)의 512토큰 처리 속도로 어림하면 ${fmtInt(PROMPT_TOKENS)}토큰 질문을 읽는 데 RTX 4090은 약 ${PP_4090.toFixed(1)}초, M4 Max(40코어)는 약 ${PP_M4MAX.toFixed(1)}초가 걸립니다. 모델이 클수록 비례해서 길어지고, 대화가 길어지면 입력 처리도 느려져요.`,
  },
  {
    q: '전기 단가를 왜 214.6원으로 잡았나요?',
    a: `한전 주택용(저압) 전력량요금은 누진 3단계(${KEPCO_RESIDENTIAL_LOW_TIERS.map((t) => `${t.label} ${t.krwPerKwh}원`).join(' · ')}/kWh, ${KEPCO_RATES_EFFECTIVE} 조정분)입니다. 이미 1단계(월 200kWh, 7~8월 300kWh)를 넘겨 쓰는 집이라면 컴퓨터가 더 쓰는 전기는 2단계 단가로 붙기 때문에 기본값을 2단계로 두었어요. 기본요금·기후환경요금·연료비조정요금·부가가치세·전력산업기반기금은 빠져 있어 실제 청구액은 조금 더 나옵니다. 사무실·상가처럼 다른 요금제라면 고지서의 kWh당 금액을 넣으세요.`,
  },
  {
    q: 'Mac은 왜 소비 전력을 직접 넣어야 하나요?',
    a: 'Apple은 M 시리즈 칩이 쓰는 전력을 사양표에 싣지 않습니다. 기술 사양에 있는 것은 기계 전체의 &lsquo;최대 연속 전력&rsquo;(Mac Studio 480W, Mac mini 155W)뿐이라, 이를 넣으면 전기요금이 크게 부풀려져요. 전력 측정 콘센트를 꽂고 생성하는 동안의 값을 읽거나, 터미널에서 <code>sudo powermetrics</code>로 CPU·GPU 전력을 확인해 넣는 편이 정확합니다.',
  },
  {
    q: 'MoE 모델(Qwen3 30B-A3B)은 왜 크기에 비해 빠르게 나오나요?',
    a: `MoE(전문가 혼합)는 토큰마다 전문가 일부만 골라 씁니다. Qwen3 30B-A3B는 전체 ${MOE.paramsB}B 가운데 토큰당 ${MOE.activeParamsB}B만 읽으므로, 같은 RTX 4090에서 이 계산기는 약 ${fmtTps(EX_MOE.tps)} tok/s로 Llama 3.1 8B(약 ${fmtTps(EX_4090.tps)})보다 빠르게 추정합니다. 다만 ① 메모리에는 ${MOE.paramsB}B 전부가 올라가야 하고, ② 토큰마다 고르는 전문가가 달라 읽기가 흩어지고 고르는 계산이 더해져 실제로는 이 추정보다 느리게 나올 수 있어요.`,
  },
]

export default function LlmSpeedPage() {
  return (
    <ToolPage width={760} slug="/tools/dev/llm-speed">
      {/* '속도·전기요금'은 한 덩어리 — 휴대폰에서 둘째 줄이 '·'로 시작하지 않게 */}
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/dev/llm-speed" />로컬 LLM <span style={{ whiteSpace: 'nowrap' }}>속도·전기요금</span> 계산기
      </h1>
      <p className="tp-lead">
        GPU·Mac의 메모리 대역폭과 모델 크기로 <strong style={{ color: 'var(--text)' }}>초당 생성 토큰 수(tok/s)</strong>를 추정하고, 하루·한 달 전기요금까지 계산합니다. 보정은 llama.cpp 공개 실측으로 했어요.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis={`llama.cpp 공개 벤치마크(Llama 2 7B Q4_0 생성 속도)로 보정한 메모리 대역폭 모델 · 한전 주택용(저압) 전력량요금(${KEPCO_RATES_EFFECTIVE} 조정분, ${KEPCO_RATES_ASOF} 확인)`}
        sources={[
          { label: 'llama.cpp — Apple Silicon 벤치마크 (#4167)', href: 'https://github.com/ggml-org/llama.cpp/discussions/4167' },
          { label: 'llama.cpp — NVIDIA CUDA 벤치마크 (#15013)', href: 'https://github.com/ggml-org/llama.cpp/discussions/15013' },
          { label: 'llama.cpp — Vulkan 벤치마크 (#10879)', href: 'https://github.com/ggml-org/llama.cpp/discussions/10879' },
          { label: 'Apple — Mac 모델 비교(메모리 대역폭)', href: 'https://www.apple.com/mac/compare/' },
          { label: '한국전력 — 주택용 전기요금표', href: 'https://home.kepco.co.kr/kepco/front/html/CY/E/E/CYEEHP00101.html' },
        ]}
      />

      <LlmSpeedClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        <section>
          <h2 className="g-h2">생성 속도는 메모리 대역폭이 정합니다</h2>
          <p className="g-p">
            언어 모델은 토큰을 하나 만들 때마다 가중치 전체를 메모리에서 한 번 읽습니다. 혼자 쓰는 채팅(배치 1)에서는 읽은 바이트에 비해 계산이 아주 적어서,
            GPU의 연산 성능보다 <strong>메모리를 초당 몇 GB 읽을 수 있느냐</strong>가 속도를 정해요. 그래서 계산식은 단순합니다.
          </p>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)',
            padding: '16px 18px', fontSize: 15, color: 'var(--text)', lineHeight: 1.9, overflowX: 'auto',
          }}>
            <div><span style={{ color: 'var(--muted)' }}>토큰당 읽는 양</span> = 활성 파라미터 × bit/가중치 ÷ 8 + KV 캐시(대화 길이)</div>
            <div><span style={{ color: 'var(--muted)' }}>예상 tok/s</span> = 메모리 대역폭 × 보정 계수 ÷ 토큰당 읽는 양</div>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            예를 들어 RTX 3060(12GB, {fmtInt(H3060.bandwidthGBs)}GB/s)에 Llama 3.1 8B Q4_K_M을 올리면 가중치가 {gb(EX.bytes.weights)}GB, 대화 {fmtCtx(DEFAULT_CTX)}의 KV 캐시가 {gb(EX.bytes.kv)}GB라
            토큰마다 {gb(EX.bytes.total)}GB를 읽습니다. 대역폭을 다 쓴다면 가중치만으로 초당 {fmtInt(EX_BARE)}토큰이 상한이지만, 실제로는 대역폭을 다 쓰지 못해서
            llama.cpp 실측으로 맞춘 보정 계수 {fmtEtaPct(EX.eta)}%를 곱하면 <strong>약 {fmtTps(EX.tps)} tok/s</strong> — 1,000토큰에 {fmtDuration(1000 / EX.tps)}입니다.
            대화가 32K까지 길어지면 KV 캐시를 읽는 양이 늘어 약 {fmtTps(EX_32K.tps)} tok/s로 떨어져요.
          </p>
          <Callout tone="note" title="MoE는 활성 파라미터만 셉니다">
            Qwen3 30B-A3B 같은 MoE 모델은 토큰마다 전문가 일부만 읽어서, 토큰당 읽는 양을 전체 {MOE.paramsB}B가 아니라 활성 {MOE.activeParamsB}B로 계산합니다.
            메모리에는 {MOE.paramsB}B 전부가 올라가야 하므로 들어가는지는 VRAM 계산기로 따로 확인하세요.
          </Callout>
        </section>

        <section>
          <h2 className="g-h2">보정 계수 — llama.cpp 공개 실측에서 뽑았어요</h2>
          <p className="g-p">
            대역폭을 실제로 얼마나 쓰는지는 칩과 소프트웨어마다 달라서, 공개 벤치마크로 하드웨어마다 맞췄습니다. 세 토론(NVIDIA CUDA·Apple Silicon·Vulkan)은 모두 같은 모델
            ({BENCH_MODEL.label}, {BENCH_MODEL.gib}GiB = {gb(BENCH_BYTES)}GB)로 128토큰 생성 속도(tg128)를 잽니다. 보정 계수 = 실측 tok/s × {gb(BENCH_BYTES)}GB ÷ 대역폭이에요.
            프리셋 {HW_PRESETS.length}종은 {fmtEtaPct(ETA_LO)}%({hwByEta(ETA_LO).name})에서 {fmtEtaPct(ETA_HI)}%({hwByEta(ETA_HI).name}) 사이이고,
            &lsquo;직접 입력&rsquo;한 하드웨어에는 가운데값 {fmtEtaPct(DEFAULT_ETA)}%를 씁니다.
          </p>
          <DataFigure n={1} title="NVIDIA·AMD — 대역폭과 실측 생성 속도" unit="Llama 2 7B Q4_0" source={<>자료: 대역폭·TDP 위키백과 GeForce 30·40·50 series, List of AMD Ryzen processors · 실측 llama.cpp 토론 #15013(CUDA, 플래시 어텐션 끔)·#10879(Vulkan, &lsquo;AMD Ryzen AI Max+ 300 Series&rsquo; 행) — 2026년 12월 확인. RTX 4060 Ti 실측은 8GB 카드(대역폭 같음). 보정 계수는 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">하드웨어</th>
                  <th scope="col" className="r">대역폭(GB/s)</th>
                  <th scope="col" className="r">TDP(W)</th>
                  <th scope="col" className="r">생성 tok/s</th>
                  <th scope="col" className="r">보정 계수</th>
                </tr>
              </thead>
              <tbody>
                {ETA_PC.map(({ h, eta }) => (
                  <tr key={h.id}>
                    <th scope="row">{h.name}</th>
                    <td className="r">{fmtInt(h.bandwidthGBs)}</td>
                    <td className="r">{h.powerW ?? '—'}</td>
                    <td className="r">{h.bench.tg128}</td>
                    <td className="r">{fmtEtaPct(eta)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <DataFigure n={2} title="Apple Silicon — 대역폭과 실측 생성 속도" unit="Llama 2 7B Q4_0" source={<>자료: 대역폭 Apple Mac 비교·뉴스룸(M5 Ultra는 &lsquo;1.2TB/s&rsquo;) · 실측 llama.cpp 토론 #4167 요약표(같은 칩은 GPU 코어가 가장 많은 행) — 2026년 12월 확인. M2·M3·M4 행은 2023년 11월 빌드(8e672ef)로 잰 값이고 토론 본문은 이후 빌드가 더 빠르다고 적고 있습니다. 보정 계수는 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">칩</th>
                  <th scope="col" className="r">대역폭(GB/s)</th>
                  <th scope="col" className="r">생성 tok/s</th>
                  <th scope="col" className="r">보정 계수</th>
                  <th scope="col">빌드</th>
                </tr>
              </thead>
              <tbody>
                {ETA_MAC.map(({ h, eta }) => (
                  <tr key={h.id}>
                    <th scope="row">{h.name}</th>
                    <td className="r">{fmtInt(h.bandwidthGBs)}</td>
                    <td className="r">{h.bench.tg128}</td>
                    <td className="r">{fmtEtaPct(eta)}%</td>
                    <td>{h.bench.build}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        <section>
          <h2 className="g-h2">하드웨어별 예상 속도 — 8B·32B·70B</h2>
          <p className="g-p">
            같은 계산을 모델 세 개(모두 Q4_K_M, 대화 {fmtCtx(DEFAULT_CTX)})에 돌린 결과입니다. 전용 VRAM이 있는 카드에서 모델이 다 들어가지 않으면 &lsquo;VRAM 초과&rsquo;로 표시했어요
            — 그때는 넘친 층이 CPU에서 돌아 실제 속도가 표의 값보다 훨씬 느립니다. Apple·AMD 통합 메모리는 사는 구성(용량)에 따라 들어가는지가 갈려 따로 표시하지 않았습니다.
          </p>
          <DataFigure n={3} title={`하드웨어별 예상 생성 속도 (Q4_K_M · 대화 ${fmtCtx(DEFAULT_CTX)})`} unit="단위: tok/s" fold source={<>자료: 표 1·2의 보정 계수와 위 계산식 — Youtil 계산(추정). VRAM 판정은 가중치 + KV 캐시 + 오버헤드 2GB(VRAM 계산기와 같은 식)</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">하드웨어</th>
                  {SPEED_MODELS.map((m) => <th key={m.id} scope="col" className="r">{m.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {SPEED_ROWS.map(({ h, cells }) => (
                  <tr key={h.id}>
                    <th scope="row">{h.name}</th>
                    {cells.map((c, i) => (
                      <td key={i} className="r">{fmtTps(c.tps)}{c.fit === 'no' ? <small>VRAM 초과</small> : c.fit === 'tight' ? <small>빠듯</small> : null}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
        </section>

        <section>
          <h2 className="g-h2">전기요금 — 2단계 단가를 기본으로 둔 이유</h2>
          <p className="g-p">
            전기요금은 생성하는 동안의 소비 전력(W) × 시간으로 kWh를 구해 단가를 곱합니다. 한전 주택용(저압) 요금은 한 달 사용량에 따라 kWh당 단가가 오르는 누진제라,
            컴퓨터가 <strong>더 쓰는 전기</strong>는 지금 우리 집이 걸쳐 있는 단계의 단가로 붙어요. 이미 1단계(월 200kWh, 7~8월 300kWh)를 넘겨 쓰는 집이라면 2단계 단가가
            붙으므로 기본값을 2단계 {KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier2}원으로 두었고, 계산기의 &lsquo;전기 단가&rsquo;에서 우리 집 단계로 바꿀 수 있습니다.
          </p>
          <DataFigure n={4} title={`누진 단계별 단가와 한 달 전기요금 — 하루 ${DEFAULT_HOURS}시간 × ${DAYS_PER_MONTH}일`} unit="단위: 원" source={<>자료: 한국전력 주택용(저압) 전력량요금 {KEPCO_RATES_EFFECTIVE} 조정분({KEPCO_RATES_ASOF} 확인). 기본요금·기후환경요금·연료비조정요금·부가세·기금 제외. 전력은 TDP(RTX 3060 {H3060.powerW}W → 월 {fmtKwh(KWH_3060)}kWh, RTX 4090 {H4090.powerW}W → 월 {fmtKwh(KWH_4090)}kWh) — Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">단계</th>
                  <th scope="col">월 사용량(7~8월)</th>
                  <th scope="col" className="r">원/kWh</th>
                  <th scope="col" className="r">RTX 3060</th>
                  <th scope="col" className="r">RTX 4090</th>
                </tr>
              </thead>
              <tbody>
                {KEPCO_RESIDENTIAL_LOW_TIERS.map((t) => (
                  <tr key={t.label}>
                    <th scope="row">{t.label}</th>
                    <td>{t.range}<small>{t.summerRange}</small></td>
                    <td className="r">{t.krwPerKwh}</td>
                    <td className="r">{fmtWon(KWH_3060 * t.krwPerKwh)}</td>
                    <td className="r">{fmtWon(KWH_4090 * t.krwPerKwh)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p" style={{ marginTop: 16 }}>
            계산기 기본값(RTX 3060 · Llama 3.1 8B Q4_K_M · 하루 {DEFAULT_HOURS}시간)이면 하루 약 {fmtInt(EX_USE.tokensPerDay)}토큰을 만들고 전기는 {fmtKwh(EX_USE.kwhPerDay!)}kWh,
            요금은 하루 {fmtWon(EX_USE.krwPerDay!)}원 · 한 달 {fmtWon(EX_USE.krwPerMonth!)}원입니다. TDP는 보드가 쓸 수 있는 전력의 한도라 실제 요금은 이보다 적을 수 있고,
            반대로 CPU·메인보드·모니터 몫은 들어 있지 않아요. 가장 정확한 방법은 전력 측정 콘센트로 생성하는 동안의 W를 재서 넣는 것입니다.
          </p>
        </section>

        <section>
          <h2 className="g-h2">API 요금과 비교하면</h2>
          <p className="g-p">
            전기요금만 놓고 보면 로컬 실행은 100만 토큰에 수백 원 수준입니다. 아래는 Llama 3.1 8B Q4_K_M(대화 {fmtCtx(DEFAULT_CTX)}, TDP, 2단계 단가)으로 100만 토큰을 만들 때의
            전기요금과, 저가형 API 모델의 출력 단가(100만 토큰, 1달러 {fmtInt(KRW_PER_USD)}원)를 나란히 놓은 것이에요.
          </p>
          <DataFigure n={5} title="출력 100만 토큰 — 로컬 전기요금 vs API 출력 단가" unit="단위: 원" source={<>자료: 로컬은 위 계산식(추정, 그래픽카드 값·감가상각 제외), API는 AI 토큰 카운터의 표준 단가({PRICE_CHECKED} 확인, 배치·캐시 할인과 긴 입력 할증 제외) — Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col" className="r">100만 토큰</th>
                  <th scope="col">조건</th>
                </tr>
              </thead>
              <tbody>
                {LOCAL_1M.map((r) => (
                  <tr key={r.h.id}>
                    <th scope="row">{r.h.name}</th>
                    <td className="r">{fmtWon(r.krw)}</td>
                    <td>{fmtTps(r.tps)} tok/s · {r.h.powerW}W · {fmtDuration(r.hours * 3600)}</td>
                  </tr>
                ))}
                {API_1M.map((r) => (
                  <tr key={r.m.id}>
                    <th scope="row">{r.m.name} (API)</th>
                    <td className="r">{fmtInt(r.krw)}</td>
                    <td>출력 ${r.m.outputPricePerM.toFixed(2)}/100만</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <Callout tone="warn" title="전기요금만 비교한 값이에요">
            로컬 쪽은 그래픽카드·Mac 값과 감가상각, 쉬는 동안의 전기를 넣지 않았고, 8B 모델과 상용 API 모델은 답의 품질이 다릅니다.
            {LOCAL_MAX < API_MIN
              ? <> 그래도 표에서 가장 비싼 로컬 경우({fmtWon(LOCAL_MAX)}원)가 가장 싼 API 출력 단가({fmtInt(API_MIN)}원)보다 낮아서, 이미 가진 기기로 많이 생성한다면 전기요금 부담은 작다는 감은 잡을 수 있어요.</>
              : <> 표에서 가장 비싼 로컬 경우({fmtWon(LOCAL_MAX)}원)는 가장 싼 API 출력 단가({fmtInt(API_MIN)}원)보다 높아서, 전기요금만으로도 API가 싼 경우가 있습니다.</>}
          </Callout>
        </section>

        <section>
          <h2 className="g-h2">이 추정이 빗나가는 경우</h2>
          <p className="g-p">
            <strong>입력(프롬프트) 처리는 따로입니다.</strong> 질문을 읽는 단계는 토큰을 한꺼번에 행렬 곱으로 처리해서 연산 성능이 병목이고, 생성보다 수십 배 빠릅니다.
            같은 벤치마크의 512토큰 처리 속도(pp512)와 생성 속도(tg128)를 나란히 보면 차이가 칩마다 크게 달라요. 이 계산기는 생성 속도만 추정합니다.
          </p>
          <DataFigure n={6} title="입력 처리(pp512)와 생성(tg128) 속도" unit="Llama 2 7B Q4_0 · tok/s" source={<>자료: llama.cpp 토론 #15013·#4167·#10879 — 2026년 12월 확인, 배율은 Youtil 계산</>}>
            <table>
              <thead>
                <tr>
                  <th scope="col">하드웨어</th>
                  <th scope="col" className="r">입력 처리</th>
                  <th scope="col" className="r">생성</th>
                  <th scope="col" className="r">배율</th>
                </tr>
              </thead>
              <tbody>
                {PP_ROWS.map(({ h, ratio }) => (
                  <tr key={h.id}>
                    <th scope="row">{h.name}</th>
                    <td className="r">{h.bench.pp512.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td className="r">{h.bench.tg128}</td>
                    <td className="r">{ratio.toFixed(1)}배</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>
          <p className="g-p" style={{ marginTop: 16 }}>
            <strong>양자화마다 효율이 다릅니다.</strong> 보정 계수는 Q4_0 실측으로 맞췄는데, 4비트처럼 낮은 비트는 가중치를 되살리는 계산이 늘어 같은 칩에서도 대역폭을 덜 씁니다.
            같은 토론의 M2 Ultra(76코어) 값으로 계산하면 F16 {pct(QEFF.f16)} · Q8_0 {pct(QEFF.q8)} · Q4_0 {pct(QEFF.q4)}로, 큰 Apple 칩에서 Q8_0·F16을 고르면 실제 속도가 이 추정보다 빠를 수 있어요.
          </p>
          <p className="g-p">
            <strong>그 밖에</strong>{' '}VRAM이 모자라 층 일부가 CPU로 넘어간 경우, 노트북처럼 발열로 클럭이 내려가는 경우, 여러 요청을 한꺼번에 처리하는 서버(배치가 크면 연산이 병목)에서는
            이 식이 맞지 않습니다. 내 기기에서 잰 속도가 있다면 계산기의 &lsquo;보정 계수&rsquo;를 고쳐 다른 모델·양자화의 속도를 어림하는 데 쓰세요.
          </p>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            variant="default"
            sources={[
              { label: 'llama.cpp — Performance on Apple Silicon (#4167)', href: 'https://github.com/ggml-org/llama.cpp/discussions/4167' },
              { label: 'llama.cpp — Performance on Nvidia CUDA (#15013)', href: 'https://github.com/ggml-org/llama.cpp/discussions/15013' },
              { label: 'llama.cpp — Performance with Vulkan (#10879)', href: 'https://github.com/ggml-org/llama.cpp/discussions/10879' },
              { label: 'Wikipedia — GeForce 40 series', href: 'https://en.wikipedia.org/wiki/GeForce_40_series' },
              { label: 'Wikipedia — List of AMD Ryzen processors', href: 'https://en.wikipedia.org/wiki/List_of_AMD_Ryzen_processors' },
              { label: '한국전력 — 주택용 전기요금표', href: 'https://home.kepco.co.kr/kepco/front/html/CY/E/E/CYEEHP00101.html' },
            ]}
          >
            예상 속도는 메모리 대역폭과 공개 벤치마크 한 번에서 뽑은 보정 계수로 계산한 <strong>추정</strong>입니다. 실제 속도는 소프트웨어 버전·백엔드·양자화·대화 길이·발열에 따라 달라지고,
            입력(프롬프트) 처리 시간은 들어 있지 않습니다. 전기요금은 입력한 전력과 전력량요금 단가만으로 계산했으며 기본요금·부가 요금·세금은 빠져 있습니다.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/dev/llm-vram', desc: '이 모델이 내 GPU 메모리에 들어갈까 — 양자화·컨텍스트별 VRAM' },
          { href: '/tools/dev/token-counter', desc: 'API로 쓰면 토큰·비용은? GPT·Claude·Gemini 비교' },
          { href: '/tools/unit/converter', desc: 'W·kWh·GB 같은 단위를 바로 환산' },
        ]} />
      </div>
    </ToolPage>
  )
}
