'use client'
/* 강아지 위험 음식 계산기 — 입력 카드 1장(먹은 음식 · 종류 · 몸무게 · 먹은 양 · 접어 둔 카카오 함량) → 결과 띠(맨 위 응급 안내 → 몸무게당 섭취량 →
   위험 단계와 할 일 → 이 몸무게의 기준량 → 증상·시간). 계산은 dogToxicFoodData.calcToxic(순수 함수, 해설 표·검산과 같은 함수).
   몸무게·음식 종류만 이 기기에 저장(youtil:dog-toxic-food:input-v1) — 먹은 양은 그때그때 넣는다. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import styles from './dog-toxic-food.module.css'
import ResultBand from '@/components/ResultBand'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import { commaDisplay, stripComma } from '@/lib/numInput'
import {
  calcToxic, FOODS, CHOCOLATE, CHOCO_PCT_TYPES, ALLIUM_LABEL, GRAPE_LABEL, FOOD_INFO, ACTION_TEXT, EMERGENCY_TEXT, ERROR_TEXT,
  fmtInput, GRAPE_KG_PER_FRUIT, CACAO_BASE,
  type FoodId, type ChocoId, type AlliumId, type GrapeId, type XyliMode, type ToxError,
} from './dogToxicFoodData'

const STORAGE_KEY = 'youtil:dog-toxic-food:input-v1'
const FOOD_IDS = FOODS.map(f => f.id)
const CHOCO_PICK = CHOCOLATE.filter(c => c.pick)
const ALLIUM_IDS: AlliumId[] = ['onion', 'garlic', 'concentrated', 'other']
const GRAPE_IDS: GrapeId[] = ['grape', 'raisin']

/** 소수 칸 글자 → 숫자(빈칸·점만이면 null) */
const num = (s: string): number | null => {
  if (s === '' || s === '.') return null
  const v = parseFloat(s)
  return Number.isFinite(v) ? v : null
}

const AMOUNT_HELP: Record<FoodId, string> = {
  chocolate: '포장의 총 내용량에서 남은 양을 빼거나, 1조각 무게 × 먹은 조각 수로 넣으세요.',
  xylitol: '포장의 영양·원재료 표시에서 1개당 자일리톨 g × 먹은 개수. 자일리톨 양을 모르면 계산하지 말고 바로 동물병원에 전화하세요.',
  grape: '반 알은 0.5. 껍질·씨를 뺀 것도 1알로 셉니다.',
  allium: '먹은 양파·마늘 무게. 익힌 음식이면 들어간 양을 어림해 넣으세요.',
  macadamia: '포장의 총 내용량이나 1회 제공량을 참고해 먹은 무게를 넣으세요.',
  caffeine: '포장이나 매장 안내에 적힌 카페인 mg — 여러 개를 먹었으면 더해서 넣으세요.',
}

export default function DogToxicFoodClient() {
  const [food, setFood] = useState<FoodId>('chocolate')
  const [kg, setKg] = useState('5')
  const [amount, setAmount] = useState('')
  const [choco, setChoco] = useState<ChocoId>('milk')
  const [cacao, setCacao] = useState('')
  const [cacaoOpen, setCacaoOpen] = useState(false)
  const [xyli, setXyli] = useState<XyliMode>('g')
  const [xyliPct, setXyliPct] = useState('')
  const [grape, setGrape] = useState<GrapeId>('grape')
  const [allium, setAllium] = useState<AlliumId>('onion')
  const foodRefs = useRef<(HTMLButtonElement | null)[]>([])
  const loaded = useRef(false)

  /* localStorage 복원 — 값마다 검증 */
  useEffect(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
      if (raw) {
        const j: unknown = JSON.parse(raw)
        if (j && typeof j === 'object') {
          const o = j as Record<string, unknown>
          /* eslint-disable react-hooks/set-state-in-effect -- 마운트 1회 localStorage 복원 */
          if (typeof o.food === 'string' && (FOOD_IDS as string[]).includes(o.food)) setFood(o.food as FoodId)
          if (typeof o.kg === 'string' && /^\d{1,3}(\.\d{0,2})?$/.test(o.kg)) setKg(o.kg)
          if (typeof o.choco === 'string' && CHOCO_PICK.some(c => c.id === o.choco)) setChoco(o.choco as ChocoId)
          if (o.xyli === 'g' || o.xyli === 'pct') setXyli(o.xyli)
          if (o.grape === 'grape' || o.grape === 'raisin') setGrape(o.grape)
          if (typeof o.allium === 'string' && (ALLIUM_IDS as string[]).includes(o.allium)) setAllium(o.allium as AlliumId)
          /* eslint-enable react-hooks/set-state-in-effect */
        }
      }
    } catch { /* 저장소를 못 쓰면 기본값 */ }
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ food, kg, choco, xyli, grape, allium }))
    } catch { /* 저장 실패는 무시 */ }
  }, [food, kg, choco, xyli, grape, allium])

  const pctOn = food === 'chocolate' && CHOCO_PCT_TYPES.includes(choco)
  const computable = !(food === 'allium' && (allium === 'concentrated' || allium === 'other'))
  const res = useMemo(() => calcToxic({
    food, kg: num(kg) ?? NaN, amount: computable ? num(amount) : null,
    choco, cacaoPct: pctOn ? num(cacao) : null,
    xyli, xyliPct: num(xyliPct), grape, allium,
  }), [food, kg, amount, choco, cacao, xyli, xyliPct, grape, allium, computable, pctOn])
  const err: ToxError | null = res.ok ? null : res.error
  const info = FOOD_INFO[food]

  function pickFood(i: number) {
    const id = FOOD_IDS[i]
    if (id !== food) setAmount('') // 단위가 달라지므로 먹은 양은 비운다
    setFood(id)
  }
  function onFoodKey(e: KeyboardEvent<HTMLButtonElement>) {
    const i = FOOD_IDS.indexOf(food)
    let ni = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % FOOD_IDS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + FOOD_IDS.length) % FOOD_IDS.length
    else return
    e.preventDefault()
    pickFood(ni)
    foodRefs.current[ni]?.focus()
  }

  const amountUnit = food === 'grape' ? '알' : food === 'caffeine' ? 'mg' : 'g'
  const amountLabel = food === 'grape' ? `먹은 ${GRAPE_LABEL[grape]} 수`
    : food === 'caffeine' ? '먹은 카페인'
      : food === 'xylitol' ? (xyli === 'pct' ? '먹은 제품 무게' : '먹은 자일리톨')
        : food === 'allium' ? `먹은 ${ALLIUM_LABEL[allium]} 무게`
          : food === 'macadamia' ? '먹은 마카다미아 무게' : '먹은 초콜릿 무게'
  const thUnitLabel = food === 'xylitol' ? (xyli === 'pct' ? '제품' : '자일리톨') : food === 'grape' ? GRAPE_LABEL[grape]
    : food === 'allium' ? ALLIUM_LABEL[allium] : food === 'caffeine' ? '카페인' : food === 'macadamia' ? '마카다미아' : '초콜릿'

  const ok = res.ok ? res : null
  const amountText = ok && ok.amount !== null ? ` ${fmtInput(ok.amount)}${amountUnit === 'g' || amountUnit === 'mg' ? ` ${amountUnit}` : amountUnit}` : ''
  const kgText = ok ? fmtInput(ok.kg) : ''

  return (
    <div className={styles.wrap}>
      <div className={`ui-card ${styles.card}`}>
        {/* 먹은 음식 */}
        <div className={styles.firstField}>
          <div className="ui-label"><span id="dtf-food-label">무엇을 먹었나요?</span><span className="ui-hint">강아지 기준</span></div>
          <div className={`ui-numgrid ${styles.foodGrid}`} role="radiogroup" aria-labelledby="dtf-food-label">
            {FOODS.map((f, i) => (
              <button key={f.id} type="button" role="radio" aria-checked={food === f.id} tabIndex={food === f.id ? 0 : -1}
                ref={el => { foodRefs.current[i] = el }} onClick={() => pickFood(i)} onKeyDown={onFoodKey}>{f.label}</button>
            ))}
          </div>
        </div>

        {/* 음식별 종류 */}
        {food === 'chocolate' && (
          <div className="ui-field">
            <div className="ui-label"><span id="dtf-choco-label">초콜릿 종류</span><span className="ui-hint">진할수록 위험</span></div>
            <div className={`ui-chips ${styles.chips}`} role="group" aria-labelledby="dtf-choco-label">
              {CHOCO_PICK.map(c => (
                <button key={c.id} type="button" className="ui-chip" aria-pressed={choco === c.id} onClick={() => setChoco(c.id)}>{c.short}</button>
              ))}
            </div>
          </div>
        )}
        {food === 'xylitol' && (
          <div className="ui-field">
            <div className="ui-label"><span id="dtf-xyli-label">넣는 방법</span></div>
            <div className={`ui-chips ${styles.chips}`} role="group" aria-labelledby="dtf-xyli-label">
              <button type="button" className="ui-chip" aria-pressed={xyli === 'g'} onClick={() => setXyli('g')}>자일리톨 g</button>
              <button type="button" className="ui-chip" aria-pressed={xyli === 'pct'} onClick={() => setXyli('pct')}>제품 무게 × 함량 %</button>
            </div>
            {xyli === 'pct' && (
              <div className={styles.subField}>
                <label className={styles.subLabel} htmlFor="dtf-xpct">자일리톨 함량</label>
                <div className={`ui-input ui-sm ${styles.pctInput}`}>
                  <input id="dtf-xpct" type="text" inputMode="decimal" autoComplete="off" placeholder="원재료명의 %"
                    value={xyliPct} onChange={e => setXyliPct(stripComma(e.target.value, true).slice(0, 5))}
                    aria-invalid={err === 'xylitol-pct' || undefined} />
                  <span className="ui-unit">%</span>
                </div>
                {err === 'xylitol-pct' && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
              </div>
            )}
          </div>
        )}
        {food === 'grape' && (
          <div className="ui-field">
            <div className="ui-label"><span id="dtf-grape-label">종류</span><span className="ui-hint">같은 기준</span></div>
            <div className={`ui-chips ${styles.chips}`} role="group" aria-labelledby="dtf-grape-label">
              {GRAPE_IDS.map(g => (
                <button key={g} type="button" className="ui-chip" aria-pressed={grape === g} onClick={() => setGrape(g)}>{GRAPE_LABEL[g]}</button>
              ))}
            </div>
          </div>
        )}
        {food === 'allium' && (
          <div className="ui-field">
            <div className="ui-label"><span id="dtf-allium-label">종류</span><span className="ui-hint">생·익힌 것 모두 독성</span></div>
            <div className={`ui-chips ${styles.chips}`} role="group" aria-labelledby="dtf-allium-label">
              {ALLIUM_IDS.map(a => (
                <button key={a} type="button" className="ui-chip" aria-pressed={allium === a} onClick={() => setAllium(a)}>{ALLIUM_LABEL[a]}</button>
              ))}
            </div>
          </div>
        )}

        {/* 몸무게 · 먹은 양 */}
        <div className="ui-row2">
          <div className="ui-field">
            <label className="ui-label" htmlFor="dtf-kg">몸무게</label>
            <div className="ui-input">
              <input id="dtf-kg" type="text" inputMode="decimal" autoComplete="off" value={commaDisplay(kg)}
                onChange={e => setKg(stripComma(e.target.value, true).slice(0, 6))}
                aria-invalid={err === 'weight' || err === 'weight-range' || undefined} />
              <span className="ui-unit">kg</span>
            </div>
            {(err === 'weight' || err === 'weight-range') && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
          </div>
          {computable ? (
            <div className="ui-field">
              <label className="ui-label" htmlFor="dtf-amount">{amountLabel}</label>
              <div className="ui-input">
                <input id="dtf-amount" type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={commaDisplay(amount)}
                  onChange={e => setAmount(stripComma(e.target.value, true).slice(0, 8))}
                  aria-invalid={err === 'amount-range' || undefined} aria-describedby="dtf-amount-help" />
                <span className="ui-unit">{amountUnit}</span>
              </div>
              {err === 'amount-range' && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
            </div>
          ) : (
            <div className="ui-field">
              <p className="ui-label">먹은 양</p>
              <p className={styles.noAmount}>무게로 견줄 기준값이 없어 양은 받지 않아요. 먹은 양을 그대로 동물병원에 알려 주세요.</p>
            </div>
          )}
        </div>
        {computable && <p className="ui-helper" id="dtf-amount-help">{AMOUNT_HELP[food]}</p>}

        {/* 카카오 함량(밀크·다크만) — 포장에 있을 때만 넣는 값이라 접어 두고 요약에 지금 값 */}
        {pctOn && (
          <details className="ui-opts" open={cacaoOpen} onToggle={e => setCacaoOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">카카오 함량</span>
              <span className="ui-optsV">
                {cacao !== '' ? <b>{cacao}%</b> : choco === 'dark' ? '모름 — 범위로 계산' : '모름 — Merck 밀크 초콜릿 값'}
              </span>
              <span className="ui-optsBtn">{cacao !== '' ? '바꾸기' : '넣기'}<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
              <div className={styles.subField}>
                <label className={styles.subLabel} htmlFor="dtf-cacao">포장에 적힌 카카오 %</label>
                <div className={`ui-input ui-sm ${styles.pctInput}`}>
                  <input id="dtf-cacao" type="text" inputMode="decimal" autoComplete="off" placeholder="모르면 비워 두세요"
                    value={cacao} onChange={e => setCacao(stripComma(e.target.value, true).slice(0, 5))}
                    aria-invalid={err === 'cacao-pct' || undefined} aria-describedby="dtf-cacao-help" />
                  <span className="ui-unit">%</span>
                </div>
                <p className="ui-helper" id="dtf-cacao-help">
                  {choco === 'dark'
                    ? '다크 초콜릿은 카카오 %에 따라 몇 배 차이가 나요. 비워 두면 범위로 계산하고 위험 단계는 진한 쪽으로 봅니다.'
                    : `넣으면 Merck 방식(카카오 % × ${CACAO_BASE} mg/g)으로, 비워 두면 Merck 밀크 초콜릿 값으로 계산해요.`}
                </p>
              </div>
            </div>
          </details>
        )}
        {pctOn && err === 'cacao-pct' && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
      </div>

      {ok && (
        <ResultBand>
          <div className={`ui-receipt ${styles.receipt}`}>
            <p className={styles.sos}><UiIcon name="alert" size={16} /><span>{EMERGENCY_TEXT}</span></p>

            <div className={styles.heroBox} role="status" data-result-label={`${ok.title}${amountText} · ${kgText} kg`}>
              <p className={styles.rLabel}>{ok.title}{amountText} · 몸무게 {kgText} kg</p>
              {ok.computable && ok.doseText !== null && (
                <>
                  <p className={styles.rTitle}>{food === 'grape' ? `몸무게 ${GRAPE_KG_PER_FRUIT} kg당 먹은 알 수` : `몸무게 1 kg당 ${ok.doseName}`}</p>
                  <p className={styles.hero}>
                    <span data-result-value=""><RollingNumber value={ok.doseText} /><span className={styles.unit}>{ok.doseUnit}</span></span>
                  </p>
                  {ok.intakeText && <p className={styles.heroSub}>{ok.intakeText} ÷ {kgText} kg</p>}
                </>
              )}
              {ok.computable && ok.doseText === null && ok.first && (
                <>
                  <p className={styles.rTitle}>이 몸무게에서 &lsquo;{ok.first.short}&rsquo; 기준에 닿는 양</p>
                  <p className={styles.hero}>
                    <span data-result-value=""><RollingNumber value={ok.first.amountText} /><span className={styles.unit}>{amountUnit}</span></span>
                  </p>
                  <p className={styles.heroSub}>먹은 양을 넣으면 몸무게당 섭취량과 할 일을 알려 드려요.</p>
                </>
              )}
              {!ok.computable && (
                <>
                  <p className={styles.rTitle}>무게로 견줄 기준값이 없는 형태</p>
                  <p className={styles.heroWord}>동물병원에 전화</p>
                </>
              )}
              {ok.action && (
                <div className={styles.action} data-action={ok.action}>
                  {ok.step && <p className={styles.band}>{ok.step.label}</p>}
                  <p className={styles.actHead}>{ACTION_TEXT[ok.action].head}</p>
                  <p className={styles.actBody}>{ACTION_TEXT[ok.action].body}</p>
                </div>
              )}
            </div>

            {info.homeVomit && (
              <p className={styles.noVomit}><UiIcon name="alert" size={16} /><span>{info.homeVomit}</span></p>
            )}

            {ok.thresholds.length > 0 && (
              <div className={styles.thBox}>
                <p className={styles.thTitle}>몸무게 {kgText} kg에서 기준에 닿는 양</p>
                <table className={styles.th}>
                  <thead>
                    <tr><th scope="col">단계</th><th scope="col">Merck 기준</th><th scope="col" className={styles.r}>{thUnitLabel}</th></tr>
                  </thead>
                  <tbody>
                    {ok.thresholds.map(t => (
                      <tr key={t.key} data-reached={t.reached ? '' : undefined}>
                        <th scope="row">{t.short}{t.reached && <span className="srOnly"> — 넘음</span>}</th>
                        <td>{t.basis}</td>
                        <td className={styles.r}>{t.amountText} {amountUnit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(ok.method || ok.extra.length > 0) && (
              <ul className={styles.method}>
                {ok.method && <li>{ok.method}</li>}
                {ok.extra.map(x => <li key={x}>{x}</li>)}
              </ul>
            )}

            <dl className={styles.facts}>
              <div className={styles.fact}>
                <dt>지켜볼 증상</dt>
                <dd>{info.symptoms}</dd>
              </div>
              <div className={styles.fact}>
                <dt>언제 나타나나</dt>
                <dd>{info.onset}</dd>
              </div>
            </dl>
            <ul className={styles.notes}>
              {info.notes.map(n => <li key={n}>{n}</li>)}
            </ul>
          </div>
        </ResultBand>
      )}
    </div>
  )
}
