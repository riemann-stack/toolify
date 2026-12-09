import FamilyTreeClient from './FamilyTreeClient'
import s from './familyTree.module.css'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import FoldTable from '@/components/FoldTable'
import Disclaimer from '@/components/Disclaimer'
import RelatedTools from '@/components/RelatedTools'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import {
  sampleTree, indexTree, generations, kinInfo, listViews, genLabel, displayName, yearsText,
  MAX_PEOPLE, GEN_UP_ME, GEN_DOWN, TITLE_MAX, NAME_MAX,
} from './familyTreeData'

export const metadata = buildMetadata({
  path: '/tools/life/family-tree',
  title: '우리 집 가계도 만들기 — 이름·출생 연도·고인 표시, 호칭은 저절로',
  description: '칸을 눌러 부모·형제·배우자·자녀를 더하면 친가·외가가 한 장의 가계도로 그려집니다. 이름·출생 연도·고인(故) 표시를 넣으면 큰아버지·외삼촌 같은 호칭과 촌수가 나를 기준으로 저절로. 이미지로 저장해 가족 단톡방에 보내세요. 이름은 이 기기에만 저장됩니다.',
  keywords: ['가계도 만들기', '가계도 그리기', '우리 집 가계도', '가족 가계도', '가계도 양식', '족보 만들기', '가족도', '패밀리 트리', '가계도 숙제', '가계도 호칭'],
})

/* ── 빌드 시 계산 — 해설의 예시 표는 계산기와 같은 함수(kinInfo)로 예시 가족에서 만든다 ── */
const SAMPLE = sampleTree()
const SIX = indexTree(SAMPLE)
const SGEN = generations(SAMPLE, SIX)
const SKIN = kinInfo(SAMPLE, SIX)
const SVIEWS = listViews(SAMPLE, SIX)
const SAMPLE_ROWS = Object.values(SAMPLE.people)
  .filter((p) => p.id !== SAMPLE.me)
  .map((p) => ({ p, g: SGEN.get(p.id) ?? 0, k: SKIN.get(p.id)! }))
  .sort((a, b) => b.g - a.g || a.k.steps.length - b.k.steps.length || a.k.path.localeCompare(b.k.path, 'ko'))
const SAMPLE_COUNT = Object.keys(SAMPLE.people).length
const kinOf = (id: string) => SKIN.get(id)!

const FAQ_LD = [
  {
    q: '만든 가계도는 어디에 저장되나요?',
    a: `지금 쓰는 <strong>휴대폰·컴퓨터의 브라우저에만</strong> 저장됩니다. 이름·연도를 서버로 보내지 않고 링크에도 담지 않아요. 그래서 다른 기기에서는 보이지 않고, 브라우저 데이터를 지우거나 사파리처럼 오래 열지 않은 사이트의 저장 내용을 정리하는 브라우저에서는 사라질 수 있습니다. 계산기 아래 <strong>백업·설정 → 백업 파일 받기</strong>로 파일을 받아 두면 다른 기기에서 <strong>백업 불러오기</strong>로 그대로 이어서 만들 수 있어요.`,
  },
  {
    q: '몇 대까지, 몇 명까지 그릴 수 있나요?',
    a: `나를 기준으로 위로는 <strong>${genLabel(GEN_UP_ME)}</strong>(${GEN_UP_ME}대), 배우자 쪽은 처·시조부모까지, 아래로는 <strong>${genLabel(GEN_DOWN)}</strong>(${-GEN_DOWN}대)까지 그리고, 한 가계도에 ${MAX_PEOPLE}명까지 넣을 수 있습니다. 가계도 이름은 ${TITLE_MAX}자, 사람 이름은 ${NAME_MAX}자까지예요.`,
  },
  {
    q: '큰어머니·고모부의 친정 식구는 왜 더할 수 없나요?',
    a: '결혼으로 들어온 분(큰어머니·고모부·형수 등)의 부모와 형제까지 한 장에 넣으면 선이 서로 엇갈리지 않게 그릴 수 없어서, 부모를 더할 수 있는 사람을 <strong>나·배우자와 그 윗대</strong>로 정했습니다. 할머니의 부모처럼 내 윗대의 다른 집안은 「할머니 집안」 같은 <strong>따로 보기</strong>로 그려지고, 칸 왼쪽 위의 동그란 화살표를 누르면 그 보기로 넘어갑니다.',
  },
  {
    q: '재혼하신 분이나 입양한 가족은 어떻게 그리나요?',
    a: '지금은 한 사람에게 배우자 한 명만 이어 그릴 수 있어, 재혼한 분은 현재 배우자만 넣거나 이름 칸에 따로 적어 두는 방법을 권합니다. 입양한 자녀는 <strong>자녀로 더해</strong> 그리면 됩니다 — 민법 제882조의2는 양자가 입양된 때부터 양부모의 친생자와 같은 지위를 가진다고 정하고 있어요(입양 전의 친족관계도 유지).',
  },
  {
    q: '호칭은 무엇을 기준으로 붙나요?',
    a: `<a href="/tools/life/kinship">가족 호칭 계산기</a>와 같은 자료(국립국어원 『표준 언어 예절』·『우리, 뭐라고 부를까요?』)로 <strong>나에게서 그 사람까지 가장 가까운 길</strong>을 찾아 붙입니다. 아버지의 형은 큰아버지, 어머니의 남동생은 외삼촌처럼요. 표준 호칭이 따로 없는 먼 관계는 「${kinOf('p14').label}의 아들」처럼 바로 앞 사람의 호칭에 이어 부르고, 형·오빠나 아내·남편은 맨 위 「나는 남성·여성」에 따라 바뀝니다.`,
  },
  {
    q: '돌아가신 분은 어떻게 표시되나요?',
    a: '편집 시트에서 「돌아가신 분」을 고르면 칸이 흐려지고 오른쪽 위에 검은 띠가 그려지며, 이름 앞에 故(고)가 붙습니다. 별세 연도를 넣으면 「1931–2012」처럼 출생·별세 연도가 함께 보이고, 저장한 이미지에도 같은 모양으로 들어갑니다.',
  },
  {
    q: '아이 학교 숙제(우리 가족 가계도)로 써도 되나요?',
    a: '됩니다. 아이를 「나」로 두고 그리면 호칭이 아이 기준(할아버지·외할머니·삼촌)으로 붙어서 숙제에 그대로 쓰기 좋아요. 다 그린 뒤 「이미지로 저장·공유」를 누르면 종이 한 장 모양의 그림 파일이 만들어지고, 인쇄하거나 학급 게시판에 올릴 수 있습니다.',
  },
]

export default function FamilyTreePage() {
  return (
    <ToolPage width={880} slug="/tools/life/family-tree">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/life/family-tree" />우리 집 가계도 만들기
      </h1>
      <p className="tp-lead">
        칸을 눌러 부모·형제·배우자·자녀를 더하면 친가·외가가 <strong style={{ color: 'var(--text)' }}>한 장의 가계도</strong>로 그려져요. 이름·출생 연도·고인 표시를 넣으면 호칭은 나를 기준으로 저절로 붙습니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="칸의 호칭·촌수는 가족 호칭 계산기와 같은 자료 — 국립국어원 『표준 언어 예절』(2011) 가정에서의 호칭·지칭과 『우리, 뭐라고 부를까요?』(2020), 촌수 계산은 민법 제770조·제771조(현행). 이름·연도는 이 기기의 브라우저에만 저장"
        sources={[
          { label: '국립국어원 표준 언어 예절(2011) — 가정에서의 호칭, 지칭', href: 'https://www.korean.go.kr/front/reportData/reportDataView.do?mn_id=207&report_seq=772' },
          { label: '국립국어원 우리, 뭐라고 부를까요?(2020)', href: 'https://www.korean.go.kr/front/etcData/etcDataView.do?mn_id=208&etc_seq=648' },
          { label: '민법 제770조(혈족의 촌수의 계산)', href: 'https://www.law.go.kr/법령/민법/제770조' },
          { label: '민법 제771조(인척의 촌수의 계산)', href: 'https://www.law.go.kr/법령/민법/제771조' },
          { label: '대법원 전자가족관계등록시스템(가족관계증명서·제적등본)', href: 'https://efamily.scourt.go.kr' },
        ]}
      />

      <FamilyTreeClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 읽는 법 */}
        <section>
          <h2 className="g-h2">가계도 읽는 법 — 선과 칸의 약속</h2>
          <p className="g-p">
            가계도는 <strong>세대를 가로줄로</strong>, 관계를 선으로 그립니다. 위로 갈수록 윗대이고, 왼쪽 세로 글자(조부모·부모·나·자녀)가 그 줄의 세대를 알려 줍니다.
            부부는 두 칸 사이의 이중선으로 잇고, 자녀는 그 이중선 가운데에서 내려온 선이 가로로 갈라져 한 칸씩 내려갑니다. 형제자매는 <strong>왼쪽이 손위</strong>예요 — 다만 「친가·외가」 보기에서는 부모님 부부가 가운데에서 만나도록 아버지를 형제 맨 오른쪽에, 어머니를 맨 왼쪽에 둡니다.
            이 도구는 남성은 네모 칸, 여성은 둥근 칸으로 그려 이름을 넣지 않아도 자리를 알아볼 수 있게 했습니다.
          </p>
          <div className="tableScroll">
            <table className={s.gTable} style={{ minWidth: 460 }}>
              <caption className="srOnly">가계도 기호</caption>
              <thead>
                <tr><th scope="col">그림</th><th scope="col">뜻</th><th scope="col">고치는 곳</th></tr>
              </thead>
              <tbody>
                <tr><td>두 칸 사이 이중선 ═</td><td>부부</td><td>칸을 누르고 「아내」·「남편」 더하기</td></tr>
                <tr><td>이중선 가운데에서 내려와 갈라지는 선</td><td>그 부부의 자녀</td><td>「아들」·「딸」 더하기</td></tr>
                <tr><td>같은 가로줄</td><td>같은 세대(배우자·형제·사촌)</td><td>저절로 정해짐</td></tr>
                <tr><td>형제 칸의 순서</td><td>왼쪽이 손위(「친가·외가」 보기의 아버지·어머니만 가운데 쪽)</td><td>출생 연도를 넣거나 「손위로·손아래로」</td></tr>
                <tr><td>네모 칸 · 둥근 칸</td><td>남성 · 여성</td><td>배우자·자녀가 없으면 「성별」에서 고침</td></tr>
                <tr><td>흐린 칸 + 故 + 검은 띠</td><td>돌아가신 분(출생–별세 연도)</td><td>「돌아가신 분」 고르기</td></tr>
                <tr><td>파란 칸</td><td>나 — 모든 호칭의 기준</td><td>맨 위 「나는 남성·여성」</td></tr>
                <tr><td>칸 왼쪽 위 동그란 화살표</td><td>윗대가 다른 보기에 있음</td><td>누르면 그 보기로</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. 호칭·촌수 */}
        <section>
          <h2 className="g-h2">칸에 붙는 호칭과 촌수 — 나를 기준으로</h2>
          <p className="g-p">
            칸 맨 위의 작은 글자는 <strong>나에게 그 사람이 누구인지</strong>입니다. 나에게서 부모·형제·자녀·배우자로 한 걸음씩 가장 가까운 길을 찾고,
            그 길이 국립국어원 자료에 있는 관계면 표준 호칭(큰아버지·고모부·외삼촌)을, 없으면 바로 앞 사람의 호칭에 이어 붙입니다.
            촌수는 민법 제770조대로 부모와 자식 사이를 1촌으로 세어, 공통 조상까지 올라갔다 내려오는 걸음 수를 더합니다.
            결혼으로 들어온 분은 제771조대로 그 혈족의 촌수를 따라 「인척 3촌」(큰어머니)처럼 씁니다.
          </p>
          <p className="g-p">
            아래 표는 계산기의 「예시 가계도 보기」에 나오는 {SAMPLE_COUNT}명 가족(지어낸 이름)을 계산기와 같은 함수로 읽은 결과예요. 예시 가족은 보기가 {SVIEWS.length}장({SVIEWS.map((v) => v.label).join('·')})으로 나뉩니다.
          </p>
          <FoldTable>
            <div className="tableScroll">
              <table className={s.gTable} style={{ minWidth: 560 }}>
                <caption className="srOnly">예시 가계도의 호칭과 촌수</caption>
                <thead>
                  <tr><th scope="col">세대</th><th scope="col">칸(예시)</th><th scope="col">나에게서 가는 길</th><th scope="col">칸의 호칭</th><th scope="col">촌수</th></tr>
                </thead>
                <tbody>
                  {SAMPLE_ROWS.map(({ p, g, k }) => (
                    <tr key={p.id}>
                      <td>{genLabel(g)}</td>
                      <td>{p.deceased ? '故 ' : ''}{displayName(p)} <span className={s.gMuted}>{yearsText(p)}</span></td>
                      <td>{k.path}</td>
                      <td><strong>{k.label}</strong></td>
                      <td>{k.chon ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FoldTable>
          <Callout tone="tip" title="여성이면 「나는 여성」부터">
            나의 성별에 따라 같은 사람의 호칭이 달라집니다. 손위 남자 형제는 형/오빠, 손위 여자 형제는 누나/언니, 배우자는 아내/남편이에요.
            예시에서 나를 여성으로 바꾸면 {displayName(SAMPLE.people.p16)} 칸은 「아내」에서 「남편」으로 바뀝니다(배우자 칸의 성별도 함께 바뀜).
          </Callout>
        </section>

        {/* 3. 보기 */}
        <section>
          <h2 className="g-h2">친가·외가, 할머니 집안 — 보기가 나뉘는 이유</h2>
          <p className="g-p">
            양쪽 조부모를 모두 넣으면 첫 보기는 <strong>「친가·외가」</strong>가 됩니다. 아버지 쪽 나무와 어머니 쪽 나무를 부모님 부부에서 맞붙여, 왼쪽에 큰아버지·고모, 오른쪽에 이모·외삼촌이 오고
            가운데에 나와 형제가 서는 모양이에요. 그래서 이 보기에서는 아버지가 고모보다 손위여도 고모 오른쪽에 섭니다. 「친가」·「외가」 보기는 한쪽 집안만 넓게, 형제를 모두 손위부터 보여 줍니다.
          </p>
          <p className="g-p">
            할머니의 부모님, 외할머니의 형제처럼 <strong>윗대의 다른 집안</strong>까지 한 장에 넣으면 선이 엇갈려 읽기 어려워집니다. 그래서 그런 집안은 「할머니 집안」처럼 따로 보기로 그리고,
            배우자의 부모님을 넣으면 마지막에 「처가」(내가 여성이면 「시가」) 보기가 생깁니다. 다른 보기에 윗대가 있는 칸에는 왼쪽 위에 동그란 화살표가 붙어 바로 넘어갈 수 있어요.
          </p>
          <ul className="g-list">
            <li><strong>나·배우자와 그 윗대</strong>만 부모를 더할 수 있습니다 — 내 쪽은 고조부모, 배우자 쪽은 조부모까지.</li>
            <li><strong>결혼으로 들어온 분</strong>(큰어머니·고모부·형수)은 배우자 칸으로만 그리고, 그분의 부모·형제는 넣지 않습니다.</li>
            <li>보기를 바꿔도 같은 사람은 하나라서, 어느 보기에서 이름을 고쳐도 모든 보기에 함께 바뀝니다.</li>
          </ul>
        </section>

        {/* 4. 그리는 순서 */}
        <section>
          <h2 className="g-h2">가계도 그리는 순서 — 빈칸부터 채우기</h2>
          <p className="g-p">
            처음 화면에는 나·부모님·친가 조부모·외가 조부모 7칸이 이름 없이 놓여 있습니다. 칸을 누르면 아래에서 편집 시트가 올라오고, 가족을 더하면 시트가 새 사람으로 바뀌어 바로 이름을 넣을 수 있어요.
          </p>
          <ol className="g-list">
            <li><strong>나의 성별</strong>을 고르고, 나·부모님·조부모님 칸에 이름과 출생 연도를 넣습니다.</li>
            <li>나의 형제자매를 「형·누나·남동생·여동생」으로 더합니다. 출생 연도를 모두 넣으면 손위부터 저절로 줄을 섭니다.</li>
            <li>아버지·어머니 칸에서 그분들의 형제자매(큰아버지·고모·이모·외삼촌)를, 그 칸에서 배우자와 자녀(사촌)를 더합니다.</li>
            <li>결혼했다면 내 칸에서 배우자와 자녀를, 배우자 칸에서 장인·장모(시부모)를 더합니다.</li>
            <li>돌아가신 분은 「돌아가신 분」을 고르고 별세 연도를 넣습니다.</li>
            <li>「이미지로 저장·공유」로 지금 보기를 그림 한 장으로 받습니다. 단톡방에 올릴 때는 「그림에서 살아 계신 분의 출생 연도 빼기」를 켤 수 있어요.</li>
          </ol>
          <Callout tone="note" title="잘못 더했다면">
            종이 왼쪽 위 「되돌리기」로 한 단계씩 돌아갈 수 있습니다. 아들을 딸로 잘못 넣었다면 그 칸의 「성별」에서 바꾸면 되고(배우자·자녀가 없을 때), 칸을 지우면 그 사람을 거쳐서만 이어진 가족(예: 큰아버지를 지우면 큰어머니·사촌)도 함께 지워진다고 먼저 알려 줍니다.
          </Callout>
        </section>

        {/* 5. 윗대 정보 */}
        <section>
          <h2 className="g-h2">윗대 이름·연도를 모를 때 — 확인하는 곳</h2>
          <p className="g-p">
            부모님의 출생 연월일은 <strong>가족관계증명서</strong>에 나옵니다. 가족관계증명서에는 본인을 기준으로 부모·배우자·자녀가 적혀 있고, 대법원 전자가족관계등록시스템이나 주민센터에서 발급받을 수 있어요.
            조부모님 윗대는 2008년 가족관계등록제도가 시행되기 전의 <strong>호적(지금은 제적부)</strong>에 남아 있는 경우가 많습니다.
            내가 기록된 제적부는 전자가족관계등록시스템에서 제적등본으로 발급받을 수 있지만, 이미지로만 남은 옛 제적부는 인터넷으로 발급되지 않아 시·구·읍·면 등록 관서에 청구 자격과 함께 문의해야 합니다.
          </p>
          <ul className="g-list">
            <li><strong>집안 어른께 여쭙기</strong> — 명절에 가계도를 띄워 놓고 빈칸을 함께 채우면 가장 빠르고, 잊혀 가는 이름을 남기는 일이 됩니다.</li>
            <li><strong>족보</strong> — 문중 족보에는 대대로 이름·생몰년이 적혀 있지만, 한자 이름과 음력 날짜가 많으니 옮길 때 연도만 확인해 넣으세요.</li>
            <li><strong>묘비·위패</strong> — 출생·별세 연도가 새겨져 있는 경우가 많습니다.</li>
          </ul>
        </section>

        {/* 6. 개인정보 */}
        <section>
          <h2 className="g-h2">이름은 이 기기에만 — 저장과 백업</h2>
          <p className="g-p">
            가계도에는 가족의 실명과 출생 연도가 들어가므로, 이 도구는 입력한 내용을 <strong>서버로 보내지 않고 지금 쓰는 브라우저에만</strong> 저장합니다. 공유 링크도 만들지 않아요 —
            보내고 싶으면 그림(PNG)으로 저장해 직접 보내는 방식입니다. 그 대신 기기를 바꾸거나 브라우저 데이터를 지우면 가계도도 사라지니, 다 만든 뒤에는 <strong>백업 파일</strong>(가계도 내용이 담긴 작은 파일)을 받아
            파일 앱이나 클라우드 드라이브에 두세요. 백업 파일은 이 도구의 「백업 불러오기」로만 다시 열 수 있습니다.
          </p>
        </section>

        <section>
          <Faq items={FAQ_LD} />
        </section>

        <section>
          <Disclaimer
            sources={[
              { label: '국립국어원 표준 언어 예절(2011)', href: 'https://www.korean.go.kr/front/reportData/reportDataView.do?mn_id=207&report_seq=772' },
              { label: '민법 제882조의2(입양의 효력)', href: 'https://www.law.go.kr/법령/민법/제882조의2' },
            ]}
          >
            칸의 호칭은 국립국어원 자료의 표준 호칭이며 지역·집안마다 부르는 말이 다를 수 있습니다. 이 가계도는 가족관계를 증명하지 않으니, 상속·서류처럼 법적 확인이 필요하면 가족관계증명서·제적등본으로 확인하세요.
          </Disclaimer>
        </section>

        <RelatedTools items={[
          { href: '/tools/life/kinship', desc: '관계를 따라가면 호칭어·지칭어·촌수가 바로' },
          { href: '/tools/date/age', desc: '가족 나이 — 만 나이·띠·전통 나이 호칭' },
          { href: '/tools/life/zodiac', desc: '가족 띠 한눈에 보기' },
          { href: '/tools/date/lunar', desc: '제사·생신 음력 날짜를 양력으로' },
          { href: '/tools/life/gift-money', desc: '관계별 축의금·부의금 적정선' },
          { href: '/tools/date/dday', desc: '가족 생신·기일 카운트다운' },
        ]} />
      </div>
    </ToolPage>
  )
}
