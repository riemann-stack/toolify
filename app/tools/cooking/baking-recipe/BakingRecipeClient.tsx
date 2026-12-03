/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import Disclaimer from '@/components/Disclaimer'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useState, useMemo, useEffect } from 'react'
import { todayStr } from '@/lib/date'
import { useInitialTab } from '@/components/useInitialTab'
import s from './baking-recipe.module.css'
import {
  BAKING_ITEMS, PRESET_RECIPES, MOLD_PRESETS,
  INGREDIENT_LABEL,
  type IngredientKey, type BakingItem, type MoldPreset,
} from './bakingData'
import {
  diagnose, scaleRatios, totalWeight, buildRecipeMarkdown,
  TEXTURE_ADJUSTS,
} from './bakingUtils'

type TabKey = 'recipe' | 'diagnose' | 'mold' | 'preset' | 'pan'
// ?tab= 딥링크 허용 목록 — 'pan'은 구 /tools/cooking/cake-pan 301 목적지
const TABS: readonly TabKey[] = ['pan', 'recipe', 'diagnose', 'mold', 'preset']

// 케이크 팬 탭(구 cake-pan) — 지연 로드로 기본 '레시피' 탭 번들 유지
const CakePanTab = dynamic(() => import('./CakePanTab'), {
  loading: () => <p style={{ padding: '24px 0', color: 'var(--muted)', fontSize: 15 }}>불러오는 중…</p>,
})

interface SavedRecipe {
  id: string
  name: string
  itemId: string
  ratios: Partial<Record<IngredientKey, number>>
  baseKey: IngredientKey
  baseAmount: number
  createdAt: string
}

const STORAGE_KEY = 'youtil:baking-recipe:saved-v1'

function fmt(n: number, d = 1): string {
  if (!isFinite(n)) return '—'
  const r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d)
  return r.toString()
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

/* 저장 레시피 검증 — 손상·구버전 값은 버리고 형식이 맞는 항목만 복원 */
function parseSaved(raw: unknown): SavedRecipe[] {
  if (!Array.isArray(raw)) return []
  const isKey = (k: unknown): k is IngredientKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(INGREDIENT_LABEL, k)
  const out: SavedRecipe[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (typeof o.id !== 'string' || typeof o.name !== 'string') continue
    if (typeof o.itemId !== 'string' || !BAKING_ITEMS.some((b) => b.id === o.itemId)) continue
    if (!isKey(o.baseKey)) continue
    if (typeof o.baseAmount !== 'number' || !isFinite(o.baseAmount) || o.baseAmount <= 0) continue
    if (!o.ratios || typeof o.ratios !== 'object' || Array.isArray(o.ratios)) continue
    const ratios: Partial<Record<IngredientKey, number>> = {}
    for (const [k, v] of Object.entries(o.ratios as Record<string, unknown>)) {
      if (isKey(k) && typeof v === 'number' && isFinite(v)) ratios[k] = v
    }
    out.push({
      id: o.id, name: o.name, itemId: o.itemId, ratios,
      baseKey: o.baseKey, baseAmount: o.baseAmount,
      createdAt: typeof o.createdAt === 'string' ? o.createdAt : '',
    })
  }
  return out
}

function getDefaultRatios(item: BakingItem): Partial<Record<IngredientKey, number>> {
  const out: Partial<Record<IngredientKey, number>> = {}
  for (const [k, v] of Object.entries(item.typicalRatios)) {
    if (v) out[k as IngredientKey] = v.default
  }
  return out
}

export default function BakingRecipeClient() {
  const [tab, setTab] = useState<TabKey>('recipe')
  // 케이크 팬 탭은 처음 열 때 마운트하고, 이후 다른 탭으로 가도 숨김만 해 입력(팬 호수·치수)을 유지
  const [panMounted, setPanMounted] = useState(false)
  const selectTab = (t: TabKey) => {
    setTab(t)
    if (t === 'pan') setPanMounted(true)
  }
  useInitialTab(TABS, selectTab)
  const [itemId, setItemId] = useState<string>('madeleine')
  const item = BAKING_ITEMS.find((i) => i.id === itemId) ?? BAKING_ITEMS[0]

  const [baseKey, setBaseKey] = useState<IngredientKey>(item.defaultBase)
  const [baseAmount, setBaseAmount] = useState<string>('100')
  const [ratios, setRatios] = useState<Partial<Record<IngredientKey, number>>>(() => getDefaultRatios(item))

  // 품목 바뀌면 레시피·기준 무게 리셋 (기준 재료가 달라져 이전 무게 유지가 어색함)
  const handleItemChange = (newId: string) => {
    setItemId(newId)
    const newItem = BAKING_ITEMS.find((i) => i.id === newId) ?? BAKING_ITEMS[0]
    setBaseKey(newItem.defaultBase)
    setRatios(getDefaultRatios(newItem))
    setBaseAmount('100')
  }

  const baseAmountNum = parseFloat(baseAmount)
  const validBase = isFinite(baseAmountNum) && baseAmountNum > 0

  const weights = useMemo(() => {
    if (!validBase) return {} as Partial<Record<IngredientKey, number>>
    return scaleRatios(ratios, baseKey, baseAmountNum)
  }, [ratios, baseKey, baseAmountNum, validBase])

  const totalG = useMemo(() => totalWeight(weights), [weights])

  // localStorage
  const [saved, setSaved] = useState<SavedRecipe[]>([])
  const [mounted, setMounted] = useState(false)
  const [saveName, setSaveName] = useState('')

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setSaved(parseSaved(JSON.parse(raw)))
    } catch { /* ignore */ }
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch { /* ignore */ }
  }, [saved, mounted])

  const saveCurrent = () => {
    if (!saveName.trim()) return
    const rec: SavedRecipe = {
      id: uid(),
      name: saveName.trim(),
      itemId: item.id,
      ratios: { ...ratios },
      baseKey,
      baseAmount: baseAmountNum || 100,
      createdAt: todayStr(),
    }
    setSaved((p) => [...p, rec])
    setSaveName('')
  }

  const loadSaved = (rec: SavedRecipe) => {
    handleItemChange(rec.itemId)
    setBaseKey(rec.baseKey)
    setBaseAmount(String(rec.baseAmount))
    setRatios({ ...rec.ratios })
    setTab('recipe')
  }

  const ingredientKeys = Object.keys(item.typicalRatios) as IngredientKey[]
  const allKeys = Array.from(new Set([...ingredientKeys, ...(Object.keys(ratios) as IngredientKey[])]))

  return (
    <div className={s.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="safety"
        related={[
          { href: '/tools/cooking/recipe', label: '레시피 비율 계산기' },
          { href: '/tools/cooking/microwave', label: '전자레인지 환산' },
          { href: '/tools/cooking/egg-timer', label: '계란 삶는 시간' }
        ]}
        sources={[
          { label: '카우2004 — 케이크 팬 판매 규격', href: 'https://www.cow2004.com' },
          { label: '웰베이킹 — 케이크 팬 판매 규격', href: 'https://wellbaking.co.kr' },
        ]}
      >
        본 도구는 일반 가이드입니다. 레시피 비율은 출발점이고 정확한 결과는 직접 구워 확인해야 합니다. 가정용 오븐은 설정 온도와 실제 온도가 다른 경우가 많고, 재료(특히 버터·밀가루) 브랜드별로도 차이가 있습니다. 케이크 팬 탭의 배율은 팬 부피 비율 기준 산술값이며, 호수 규격(1호 15cm·호당 +3cm·높은팬 7cm)은 베이킹 자재상 판매 규격을 교차 확인한 값입니다(2026년 7월 점검). 사각팬·파운드(오란다)팬은 표준 규격이 없어 실측 치수를 입력하세요.
      </Disclaimer>

      <div className={s.tabs} role="tablist" aria-label="제과 레시피 계산기 메뉴">
        <button role="tab" aria-selected={tab === 'recipe'} className={`${s.tab} ${tab === 'recipe' ? s.tabActive : ''}`} onClick={() => selectTab('recipe')}>레시피</button>
        <button role="tab" aria-selected={tab === 'diagnose'} className={`${s.tab} ${tab === 'diagnose' ? s.tabActive : ''}`} onClick={() => selectTab('diagnose')}>비율 진단</button>
        <button role="tab" aria-selected={tab === 'mold'} className={`${s.tab} ${tab === 'mold' ? s.tabActive : ''}`} onClick={() => selectTab('mold')}>분량 변환</button>
        <button role="tab" aria-selected={tab === 'preset'} className={`${s.tab} ${tab === 'preset' ? s.tabActive : ''}`} onClick={() => selectTab('preset')}>인기 레시피</button>
        <button type="button" role="tab" aria-selected={tab === 'pan'} className={`${s.tab} ${tab === 'pan' ? s.tabActive : ''}`} onClick={() => selectTab('pan')}>케이크 팬</button>
      </div>

      {tab === 'recipe' && (
        <RecipeTab
          item={item}
          itemId={itemId}
          handleItemChange={handleItemChange}
          baseKey={baseKey}
          setBaseKey={setBaseKey}
          baseAmount={baseAmount}
          setBaseAmount={setBaseAmount}
          ratios={ratios}
          setRatios={setRatios}
          weights={weights}
          totalG={totalG}
          allKeys={allKeys}
          saved={saved}
          setSaved={setSaved}
          saveName={saveName}
          setSaveName={setSaveName}
          saveCurrent={saveCurrent}
          loadSaved={loadSaved}
          mounted={mounted}
        />
      )}

      {tab === 'diagnose' && (
        <DiagnoseTab
          item={item}
          ratios={ratios}
          setRatios={setRatios}
        />
      )}

      {tab === 'mold' && (
        <MoldTab
          item={item}
          ratios={ratios}
          baseKey={baseKey}
          totalG={totalG}
          weights={weights}
          onOpenPan={() => selectTab('pan')}
        />
      )}

      {tab === 'preset' && (
        <PresetTab
          itemId={itemId}
          handleItemChange={handleItemChange}
          setRatios={setRatios}
          setTab={selectTab}
        />
      )}

      {/* 탭 5 — 케이크 팬 (호수·부피비 배율·굽기 보정) — 한 번 연 뒤엔 숨김만 해서 입력 유지 */}
      {panMounted && (
        <div hidden={tab !== 'pan'}>
          <CakePanTab onOpenMold={() => selectTab('mold')} />
        </div>
      )}

      {/* 분기 안내 — 입력 위에서 약 130px를 차지하던 것을 도구 끝으로(문구 그대로) */}
      <div className={s.diffNotice}>
        <strong>어떤 도구가 맞나요?</strong>
        <div className={s.diffRow}>
          <span>빵 (식빵·바게트·치아바타·발효 반죽) → <Link href="/tools/cooking/baker-percent" className={s.diffLink}>베이커 퍼센트 계산기</Link></span>
        </div>
        <div className={s.diffRow}>
          <span>제과 (마들렌·파운드·쿠키·머핀·디저트) → 본 도구</span>
        </div>
      </div>

    </div>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 1 — 레시피 입력
   ════════════════════════════════════════════════════════════ */
interface RecipeTabProps {
  item: BakingItem
  itemId: string
  handleItemChange: (id: string) => void
  baseKey: IngredientKey
  setBaseKey: (k: IngredientKey) => void
  baseAmount: string
  setBaseAmount: (v: string) => void
  ratios: Partial<Record<IngredientKey, number>>
  setRatios: (r: Partial<Record<IngredientKey, number>>) => void
  weights: Partial<Record<IngredientKey, number>>
  totalG: number
  allKeys: IngredientKey[]
  saved: SavedRecipe[]
  setSaved: React.Dispatch<React.SetStateAction<SavedRecipe[]>>
  saveName: string
  setSaveName: (v: string) => void
  saveCurrent: () => void
  loadSaved: (rec: SavedRecipe) => void
  mounted: boolean
}

function RecipeTab(props: RecipeTabProps) {
  const {
    item, itemId, handleItemChange, baseKey, setBaseKey,
    baseAmount, setBaseAmount, ratios, setRatios, weights, totalG,
    allKeys, saved, setSaved, saveName, setSaveName, saveCurrent, loadSaved, mounted,
  } = props

  const [copied, setCopied] = useState(false)

  const updateRatio = (key: IngredientKey, val: string) => {
    const v = parseFloat(val)
    setRatios({ ...ratios, [key]: isFinite(v) ? v : 0 })
  }

  const copyMarkdown = async () => {
    const md = buildRecipeMarkdown(item, ratios, weights, { key: baseKey, amount: parseFloat(baseAmount) || 100 }, INGREDIENT_LABEL)
    try {
      await navigator.clipboard.writeText(md)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* ignore */ }
  }

  return (
    <>
      {/* 입력 카드 한 장 — 품목(한 줄 칩) + 고른 품목 설명 한 줄 → 기준 재료·무게 */}
      <div className={`${s.card} ${s.inCard}`}>
        <span className={s.secLabel} id="baking-lbl-item">품목 선택</span>
        <div className={s.itemGrid} role="group" aria-labelledby="baking-lbl-item">
          {BAKING_ITEMS.map((it) => (
            <button
              key={it.id}
              type="button"
              aria-pressed={itemId === it.id}
              className={`${s.itemBtn} ${itemId === it.id ? s.itemBtnActive : ''}`}
              onClick={() => handleItemChange(it.id)}
            >
              <span className={s.itemName}>{it.name}</span>
            </button>
          ))}
        </div>
        <p className={s.selLine}><b>{item.name}</b> · {item.notes}</p>

        <div className={s.sec}>
          <span className={s.secLabel} id="baking-lbl-base">기준 재료 (이 재료 무게로 전체 환산)</span>
          <div className={s.pillRow} role="group" aria-labelledby="baking-lbl-base">
            {item.baseOptions.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={baseKey === k}
                className={`${s.pill} ${baseKey === k ? s.pillActive : ''}`}
                onClick={() => setBaseKey(k)}
              >{INGREDIENT_LABEL[k]}</button>
            ))}
          </div>
        </div>
        <div className={s.baseAmountRow}>
          <label className={s.fieldLabel} htmlFor="baking-base-amount">{INGREDIENT_LABEL[baseKey]} 무게 (g)</label>
          <input
            id="baking-base-amount"
            type="number"
            inputMode="decimal"
            className={s.input}
            value={baseAmount}
            onChange={(e) => setBaseAmount(e.target.value)}
            min={0}
          />
        </div>
      </div>

      <div className={s.card}>
        <span className={s.cardLabel}>레시피 (비율 % ↔ 무게 g)</span>
        <table className={s.recipeTable}>
          <thead>
            <tr>
              <th scope="col">재료</th>
              <th scope="col">비율 %</th>
              <th scope="col">무게 g</th>
            </tr>
          </thead>
          <tbody>
            {allKeys.map((k) => {
              const isBase = k === baseKey
              const r = ratios[k]
              const w = weights[k]
              return (
                <tr key={k}>
                  <td className={`${s.rowName} ${isBase ? s.rowBase : ''}`}>
                    {INGREDIENT_LABEL[k]}{isBase && <span className={s.baseTag}>기준</span>}
                  </td>
                  <td>
                    <input
                      type="number"
                      inputMode="decimal"
                      className={s.miniInput}
                      aria-label={`${INGREDIENT_LABEL[k]} 비율 (%)`}
                      value={r ?? ''}
                      onChange={(e) => updateRatio(k, e.target.value)}
                      min={0}
                    />
                  </td>
                  <td className={s.weightCell}>{w != null ? fmt(w, 1) : '—'} g</td>
                </tr>
              )
            })}
            <tr className={s.totalRow}>
              <td className={s.rowName}>합계</td>
              <td>—</td>
              <td className={s.weightCell} aria-live="polite" aria-atomic="true">{fmt(totalG, 1)} g</td>
            </tr>
          </tbody>
        </table>
        <button className={`${s.copyBtn} ${copied ? s.copyBtnDone : ''}`} onClick={copyMarkdown}>
          {copied ? '복사됨' : '마크다운 복사 (메모장·노션)'}
        </button>
      </div>

      {item.bakingTemp && (
        <div className={s.card}>
          <span className={s.cardLabel}>굽기 가이드</span>
          <div className={s.bakeGrid}>
            <div className={s.bakeBox}>
              <span className={s.bakeLabel}>온도</span>
              <span className={s.bakeValue}>{item.bakingTemp.celsius}°C</span>
            </div>
            <div className={s.bakeBox}>
              <span className={s.bakeLabel}>시간</span>
              <span className={s.bakeValue}>{item.bakingTemp.minutes}분</span>
            </div>
            {item.bakingTemp.drying && (
              <div className={s.bakeBox}>
                <span className={s.bakeLabel}>건조</span>
                <span className={s.bakeValue} style={{ fontSize: 15 }}>{item.bakingTemp.drying}</span>
              </div>
            )}
          </div>
          <div className={s.bakeWarn}>
            가정용 오븐은 설정 온도와 실제 온도가 다른 경우가 많아요. 첫 시도는 권장 시간 1분 전에 확인. 표면 갈색 + 가운데 살짝 통통하면 완성.
          </div>
        </div>
      )}

      {TEXTURE_ADJUSTS[item.id] && (
        <div className={s.card}>
          <span className={s.cardLabel}>식감 보정 (한 번 클릭으로 비율 조정)</span>
          <div className={s.adjustGrid}>
            {TEXTURE_ADJUSTS[item.id].map((a) => (
              <button
                key={a.id}
                className={s.adjustBtn}
                onClick={() => setRatios(a.apply(ratios))}
              >{a.label}</button>
            ))}
            <button className={s.adjustBtnReset} onClick={() => setRatios(getDefaultRatios(item))}>
              ↺ 기본값으로
            </button>
          </div>
        </div>
      )}

      <div className={s.card}>
        <span className={s.cardLabel}>내 레시피 저장 (브라우저 로컬)</span>
        <div className={s.saveRow}>
          <input
            type="text"
            className={s.input}
            aria-label="저장할 레시피 이름"
            placeholder="예: 엄마 마들렌, 첫째 생일 머핀…"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            maxLength={40}
          />
          <button className={s.saveBtn} disabled={!saveName.trim()} onClick={saveCurrent}>저장</button>
        </div>

        {mounted && saved.length > 0 && (
          <div className={s.savedList}>
            {saved.slice().reverse().map((r) => {
              const it = BAKING_ITEMS.find((b) => b.id === r.itemId)
              return (
                <div key={r.id} className={s.savedItem}>
                  <div className={s.savedInfo}>
                    <span className={s.savedName}>{r.name}</span>
                    <span className={s.savedMeta}>{it?.name ?? r.itemId} · {r.createdAt}</span>
                  </div>
                  <button className={s.loadBtn} onClick={() => loadSaved(r)}>불러오기</button>
                  <button
                    className={s.removeBtn}
                    onClick={() => setSaved((p) => p.filter((x) => x.id !== r.id))}
                    aria-label="삭제"
                  >✕</button>
                </div>
              )
            })}
          </div>
        )}
        {mounted && saved.length === 0 && (
          <p className={s.savedEmpty}>저장된 레시피가 없습니다. 자주 쓰는 레시피를 저장해두면 다음에 한 번에 불러올 수 있어요.</p>
        )}
      </div>
    </>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 2 — 비율 진단
   ════════════════════════════════════════════════════════════ */
interface DiagnoseTabProps {
  item: BakingItem
  ratios: Partial<Record<IngredientKey, number>>
  setRatios: (r: Partial<Record<IngredientKey, number>>) => void
}

function DiagnoseTab({ item, ratios, setRatios }: DiagnoseTabProps) {
  const result = useMemo(() => diagnose(item.id, ratios), [item.id, ratios])

  const sevColor: Record<string, string> = {
    info: 'var(--accent)',
    caution: 'var(--warning)',
    warning: 'var(--danger)',
  }
  const sevIcon: Record<string, string> = {
    info: '참고',
    caution: '주의',
    warning: '경고',
  }

  return (
    <>
      <div className={s.card}>
        <span className={s.cardLabel}>{item.name} 비율 진단</span>
        <p className={s.diagIntro}>
          현재 입력된 비율을 분석해 식감·풍미를 예측하고, 권장 범위를 벗어난 재료에 대한 조정안을 제시합니다.
        </p>
      </div>

      <div className={s.card}>
        <span className={s.cardLabel}>경고 / 참고</span>
        {result.warnings.length === 0 ? (
          <p className={s.diagOk}>✓ 모든 재료가 권장 범위 안입니다.</p>
        ) : (
          <ul className={s.warningList}>
            {result.warnings.map((w, i) => (
              <li key={i} className={s.warningItem} style={{ borderLeftColor: sevColor[w.severity] }}>
                <span className={s.warningIcon}>{sevIcon[w.severity]}</span>
                <div>
                  <strong>{w.ingredient}</strong>
                  <p>{w.message}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.predictions.length > 0 && (
        <div className={s.card}>
          <span className={s.cardLabel}>예측 식감·풍미</span>
          <div className={s.predList}>
            {result.predictions.map((p, i) => (
              <div key={i} className={s.predItem}>
                <div className={s.predHead}>
                  <span className={s.predTrait}>{p.trait}</span>
                  <span className={s.predDesc}>{p.desc}</span>
                </div>
                <div className={s.predBar}>
                  <div className={s.predBarFill} style={{ width: `${Math.min(100, Math.max(0, p.level * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.recommendations.length > 0 && (
        <div className={s.card}>
          <span className={s.cardLabel}>추천</span>
          <ul className={s.recList}>
            {result.recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {TEXTURE_ADJUSTS[item.id] && (
        <div className={s.card}>
          <span className={s.cardLabel}>식감 보정 적용</span>
          <div className={s.adjustGrid}>
            {TEXTURE_ADJUSTS[item.id].map((a) => (
              <button
                key={a.id}
                className={s.adjustBtn}
                onClick={() => setRatios(a.apply(ratios))}
              >{a.label}</button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 3 — 분량 변환 (틀 용량 기준)
   ════════════════════════════════════════════════════════════ */
interface MoldTabProps {
  item: BakingItem
  ratios: Partial<Record<IngredientKey, number>>
  baseKey: IngredientKey
  totalG: number
  weights: Partial<Record<IngredientKey, number>>
  /** 원형 케이크틀·무스링·사각팬 → '케이크 팬' 탭으로 전환 */
  onOpenPan: () => void
}

function MoldTab({ item, ratios, baseKey, totalG, weights, onOpenPan }: MoldTabProps) {
  const moldList = MOLD_PRESETS[item.id] ?? []
  const isPiece = moldList[0]?.perPiece != null

  const [moldIdx, setMoldIdx] = useState(0)
  const [count, setCount] = useState('12')

  const mold: MoldPreset | undefined = moldList[Math.min(moldIdx, moldList.length - 1)]
  const countNum = Math.min(500, Math.max(1, parseInt(count) || 1))

  const targetG = !mold ? 0 : mold.perPiece != null
    ? mold.perPiece * countNum
    : (mold.volume ?? 0)

  const factor = totalG > 0 ? targetG / totalG : 0
  const scaledWeights: Partial<Record<IngredientKey, number>> = {}
  for (const [k, v] of Object.entries(weights)) {
    if (v != null) scaledWeights[k as IngredientKey] = v * factor
  }
  const scaledTotal = totalG * factor

  // 원형 케이크틀은 호수·높이별 부피 환산이 필요해 '케이크 팬' 탭으로 안내
  if (!mold) {
    return (
      <div className={s.card}>
        <span className={s.cardLabel}>틀 종류</span>
        <p className={s.moldHint}>
          {item.name}은 전용 틀 데이터가 없습니다. 원형 케이크틀(미니~5호)·무스링·사각팬은 <button type="button" className={s.linkBtn} onClick={onOpenPan}>케이크 팬 탭</button>에서 부피 기준으로 환산하세요.
        </p>
      </div>
    )
  }

  return (
    <>
      {/* 입력 카드 한 장 — 현재 반죽 한 줄 → 틀 종류(이름·1개당 g 한 줄) → 목표 개수 */}
      <div className={`${s.card} ${s.inCard}`}>
        <p className={s.moldIntro}>
          현재 입력된 레시피 총 반죽: <strong>{fmt(totalG, 1)}g</strong> ({INGREDIENT_LABEL[baseKey]} {ratios[baseKey] ?? 100}% 기준)
        </p>

        <div className={s.sec}>
          <span className={s.secLabel} id="baking-lbl-mold">틀 종류</span>
          <div className={s.moldGrid} role="group" aria-labelledby="baking-lbl-mold">
            {moldList.map((m, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={moldIdx === i}
                className={`${s.moldBtn} ${moldIdx === i ? s.moldBtnActive : ''}`}
                onClick={() => setMoldIdx(i)}
              >
                <span className={s.moldName}>{m.name}</span>
                <span className={s.moldSpec}>
                  {m.perPiece != null ? `1개당 ${m.perPiece}g` : `반죽 약 ${m.volume}g`}
                </span>
              </button>
            ))}
          </div>
          {!isPiece && (item.id === 'poundcake' || item.id === 'castella') && (
            <p className={s.moldHint}>※ 틀 부피 ÷ 비용적({item.id === 'poundcake' ? '파운드 2.4' : '카스테라 약 3.5'}cm³/g)으로 구한 적정 반죽량입니다. 부풀 공간을 남기고 틀 높이의 절반~60% 정도만 채우는 양이에요.</p>
          )}
          <p className={s.moldHint}>※ 원형 케이크틀(미니~5호)·무스링·사각팬의 호수·치수 간 환산은 <button type="button" className={s.linkBtn} onClick={onOpenPan}>케이크 팬 탭</button>을 쓰세요.</p>
        </div>

        {isPiece && (
          <div className={s.sec}>
            <div className={`${s.baseAmountRow} ${s.countRow}`}>
              <label className={s.fieldLabel} htmlFor="baking-mold-count">목표 개수{item.id === 'macaron' ? ' (껍질 기준)' : ''}</label>
              <input
                id="baking-mold-count"
                type="number"
                inputMode="numeric"
                className={s.input}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                min={1}
                max={500}
              />
            </div>
            {item.id === 'macaron' && (
              <p className={s.moldHint}>※ 1개당 g은 <strong>껍질 1장</strong> 기준 — 완성품 1개 = 껍질 2장. 50개(껍질) ≈ 25쌍. 흰자 100g 반죽이면 4cm 껍질 60~70장 정도 나옵니다.</p>
            )}
          </div>
        )}
      </div>

      <div className={s.card}>
        <span className={s.cardLabel}>환산 결과</span>
        <p className={s.moldResult} role="status">
          <strong>{mold.name}</strong>
          {mold.perPiece != null && ` × ${countNum}개`}
          {' = '}
          <strong style={{ color: 'var(--accent)' }}>{fmt(targetG, 1)}g</strong> 반죽 필요
        </p>
        <p className={s.moldDiff}>
          현재 레시피 → {fmt(targetG, 1)}g로 환산 (×{fmt(factor, 2)})
        </p>

        <table className={s.recipeTable} style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th scope="col">재료</th>
              <th scope="col">현재 g</th>
              <th scope="col">환산 g</th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(weights).map((k) => {
              const key = k as IngredientKey
              const w = weights[key]
              const sw = scaledWeights[key]
              if (w == null) return null
              return (
                <tr key={k}>
                  <td className={s.rowName}>{INGREDIENT_LABEL[key]}</td>
                  <td className={s.weightCell}>{fmt(w, 1)} g</td>
                  <td className={`${s.weightCell} ${s.weightAccent}`}>{fmt(sw ?? 0, 1)} g</td>
                </tr>
              )
            })}
            <tr className={s.totalRow}>
              <td className={s.rowName}>합계</td>
              <td className={s.weightCell}>{fmt(totalG, 1)} g</td>
              <td className={`${s.weightCell} ${s.weightAccent}`}>{fmt(scaledTotal, 1)} g</td>
            </tr>
          </tbody>
        </table>

        <div className={s.moldNote}>
          <strong>참고</strong>
          <ul>
            <li>틀이 작을수록 굽는 시간 ↓ · 클수록 ↑</li>
            <li>마카롱·머랭 같이 민감한 품목은 신중히 환산</li>
            <li>본 도구는 부피·무게 기준 단순 환산 — 굽는 시간은 별도 조정 필요</li>
          </ul>
        </div>
      </div>
    </>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 4 — 인기 레시피 프리셋
   ════════════════════════════════════════════════════════════ */
interface PresetTabProps {
  itemId: string
  handleItemChange: (id: string) => void
  setRatios: (r: Partial<Record<IngredientKey, number>>) => void
  setTab: (t: TabKey) => void
}

function PresetTab({ itemId, handleItemChange, setRatios, setTab }: PresetTabProps) {
  const [filter, setFilter] = useState<string>(itemId)

  const filtered = filter === 'all'
    ? PRESET_RECIPES
    : PRESET_RECIPES.filter((r) => r.item === filter)

  const apply = (recipe: typeof PRESET_RECIPES[0]) => {
    handleItemChange(recipe.item)
    setRatios({ ...recipe.ratios })
    setTab('recipe')
  }

  return (
    <>
      <div className={s.card}>
        <span className={s.cardLabel}>품목 필터</span>
        <div className={s.pillRow}>
          <button
            aria-pressed={filter === 'all'}
            className={`${s.pill} ${filter === 'all' ? s.pillActive : ''}`}
            onClick={() => setFilter('all')}
          >전체</button>
          {BAKING_ITEMS.map((it) => (
            <button
              key={it.id}
              aria-pressed={filter === it.id}
              className={`${s.pill} ${filter === it.id ? s.pillActive : ''}`}
              onClick={() => setFilter(it.id)}
            >{it.name}</button>
          ))}
        </div>
      </div>

      <div className={s.card}>
        <span className={s.cardLabel}>검증된 레시피 프리셋 ({filtered.length}개)</span>
        <div className={s.presetGrid}>
          {filtered.map((r, i) => {
            const it = BAKING_ITEMS.find((b) => b.id === r.item)
            const top = Object.entries(r.ratios).slice(0, 4)
              .map(([k, v]) => `${INGREDIENT_LABEL[k as IngredientKey]} ${v}%`)
              .join(' · ')
            return (
              <button key={i} className={s.presetCard} onClick={() => apply(r)}>
                <div className={s.presetHead}>
                  <span className={s.presetName}>{r.name}</span>
                </div>
                <p className={s.presetRatios}>{top}…</p>
                <span className={s.presetApply}>→ 적용</span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
