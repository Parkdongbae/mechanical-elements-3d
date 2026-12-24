// 첫 화면(#/): 네 갈래 큰 문 — 수업 · 507 기계 운동 · 기업인 박물관 · 요즘 기계 150
// 수업 화면(#/class 조립 미션, #/class/labs 탐구 실험실): 진행도, 도감·퀴즈, 미션 카드, 실험실 카드
// 이동은 모두 해시 링크(<a href="#/…">)라서 따로 누름 처리를 달지 않는다. data-mode·data-mission 은 촬영·점검 스크립트가 찾는 이름표.

import { MACHINES, MACHINE_GROUPS, type MachineDef } from '../data/machines';
import { getCategory, getPart, PARTS } from '../data/elements';
import type { ProgressData } from '../state/progress';
import { listModels } from '../mm507/registry';
import { mmSeenCount } from '../mm507/Gallery';
import { mdSeenCount } from '../modern100/Gallery';
import { MD_TOTAL } from '../modern100/lang';
import { museumStats } from '../musk/progress';
import { HALLS } from '../musk/registry';
import { CHUNG_PROGRESS } from '../chung/progress';
import { CHUNG_HALLS } from '../chung/registry';
import { LEE_PROGRESS } from '../lee/progress';
import { LEE_HALLS } from '../lee/registry';
import { ICON } from './icons';

export const SITE_NAME = '움직이는 기계 세상';

/** 첫 화면, 수업(조립 미션), 수업(탐구 실험실) */
export type HomePage = 'home' | 'class' | 'class/labs';

export interface HomeCallbacks {
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export interface HomeStats {
  progress: ProgressData;
  seenParts: number;
  quizBest: number;
  quizPlays: number;
  theme: 'light' | 'dark';
}

/** 탐구 실험실 목록 — 실험실을 더하면 여기에 한 줄, main.ts 의 modes 에 한 줄 */
const LABS: { id: string; icon: string; color: string; name: string; desc: string }[] = [
  { id: 'lab/bike', icon: ICON.bike, color: '--cat-power', name: '자전거 기어 변속', desc: '앞·뒤 기어를 바꿔 보며 언제 어떤 단을 쓰는지 알아보기' },
  { id: 'lab/car', icon: ICON.shift, color: '--cat-joining', name: '자동차 기어 변속', desc: '수동 5단·자동 변속기를 직접 조작하고 속도 확인하기' },
  { id: 'lab/power', icon: ICON.flow, color: '--ok', name: '자동차의 동력 전달', desc: '엔진에서 바퀴까지, 후륜구동(FR)으로 전체 과정 따라가기' },
  { id: 'lab/wind', icon: ICON.wind, color: '--cat-shaft', name: '풍동 실험', desc: '손잡이·미러·하부를 바꿔 공기저항·다운포스·풍절음 비교하기' },
  { id: 'lab/cycle', icon: ICON.cycle, color: '--cat-power', name: '엔진의 작동 원리', desc: '4행정(흡입·압축·폭발·배기)과 2행정 기관을 단계별로 눌러 보기' },
  { id: 'lab/engines', icon: ICON.engine, color: '--cat-joining', name: '엔진의 종류', desc: '4기통부터 V8, 16기통까지 실린더 배열 비교하기' },
  { id: 'lab/steam', icon: ICON.steam, color: '--cat-control', name: '증기 기관', desc: '뉴커먼·와트의 증기 기관과 증기 기관차의 원리' },
  { id: 'lab/pump', icon: ICON.drop, color: '--cat-shaft', name: '우물 손펌프', desc: '손잡이를 움직여 물을 끌어 올리는 원리 알아보기' },
  { id: 'lab/mill', icon: ICON.mill, color: '--cat-shaft', name: '물레방아', desc: '떨어지는 물이 바퀴를 돌리고, 누름대가 방아채를 눌러 공이가 찧는 원리' },
  { id: 'lab/link', icon: ICON.link, color: '--cat-power', name: '링크 장치', desc: '와이퍼·피스톤·걷는 다리까지, 막대와 핀으로 만드는 여러 가지 움직임' },
  { id: 'lab/clock', icon: ICON.clock, color: '--cat-control', name: '탈진기 시계', desc: '진자 벽시계와 회중시계를 태엽 감기부터 바늘까지 한 단계씩 살펴보기' },
  { id: 'lab/auto', icon: ICON.auto, color: '--cat-power', name: '자율주행 0~5단계', desc: '단계를 바꿔 가며 운전대·속도·감시·비상 대응을 누가 맡는지 직접 운전해 보기' },
  { id: 'lab/rocket', icon: ICON.rocket, color: '--cat-joining', name: '에어로켓 설계·발사', desc: '몸통·머리·날개를 바꿔 보고, 무게중심과 공력중심을 맞춰 멀리 날리기' }
];

/** 첫 화면에 그림으로 거는 요즘 기계(public/modern100/thumb/NNN.webp) */
const MODERN_PICKS: { n: number; name: string }[] = [
  { n: 1, name: '로봇 청소기' },
  { n: 49, name: '제트 엔진' },
  { n: 60, name: '로봇 팔' },
  { n: 12, name: '지퍼' },
  { n: 72, name: '지게차' },
  { n: 81, name: '에스컬레이터' },
  { n: 130, name: '네 발 로봇' },
  { n: 69, name: '굴착기' }
];

const pad3 = (n: number): string => String(n).padStart(3, '0');

function isDone(progress: ProgressData, id: string): boolean {
  return progress.machines[id]?.completedOnce === true;
}

function stepProgress(progress: ProgressData, def: MachineDef): { done: number; total: number } {
  const entry = progress.machines[def.id];
  if (def.steps.length === 0) {
    // 드래그 조립형(기어의 종류): 부품 개수 기준
    const total = 7;
    return { done: entry?.completedOnce ? total : Math.min(entry?.huntFound ?? 0, total), total };
  }
  const total = def.steps.length;
  return { done: entry?.completedOnce ? total : Math.min(entry?.installed ?? 0, total), total };
}

/** 미션에 쓰이는 대분류를 중복 없이 — 카드에 색 점으로 표시(정답 이름은 노출하지 않는다) */
function categoriesOf(def: MachineDef): string[] {
  const ids = def.steps.length > 0 ? def.steps.map((s) => getPart(s.partId).category) : ['power'];
  return [...new Set(ids)];
}

/** 이어서 할 미션: 하다 만 미션이 있으면 그것, 없으면 아직 안 끝낸 첫 미션 */
function resumeOf(progress: ProgressData): { def: MachineDef; going: boolean } | null {
  const last = MACHINES.find((m) => m.id === progress.last && progress.machines[m.id]);
  if (last && !isDone(progress, last.id)) return { def: last, going: true };
  const next = MACHINES.find((m) => !isDone(progress, m.id));
  return next ? { def: next, going: false } : null;
}

export class HomeScreen {
  private el: HTMLElement;
  private page: HomePage = 'home';
  /** 화면별 스크롤 자리 — 다녀온 뒤 보던 곳에서 이어 보게 */
  private scroll = new Map<HomePage, number>();

  constructor(private cb: HomeCallbacks) {
    const el = document.querySelector<HTMLElement>('#home');
    if (!el) throw new Error('#home not found');
    this.el = el;
  }

  show(stats: HomeStats, page: HomePage): void {
    if (this.visible) this.scroll.set(this.page, this.el.scrollTop);
    // 미션 ↔ 실험실 탭을 바꿀 때는 보던 높이를 두되, 탭 줄보다 아래였으면 새 목록의 처음부터 보여 준다
    const tabSwitch = this.visible && this.page !== page && this.page !== 'home' && page !== 'home';
    let top = tabSwitch ? this.el.scrollTop : this.scroll.get(page) ?? 0;
    this.page = page;
    this.el.innerHTML = page === 'home' ? this.homeHtml(stats) : this.classHtml(stats, page);
    this.el.querySelector('[data-act="theme"]')?.addEventListener('click', () => this.cb.onToggleTheme());
    this.el.querySelector('[data-act="settings"]')?.addEventListener('click', () => this.cb.onOpenSettings());
    // 그림을 못 불러오면 그림만 지운다(뒤의 바탕·아이콘이 보인다)
    this.el.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.remove()));
    this.el.classList.remove('hidden');
    if (tabSwitch) {
      this.el.scrollTop = 0; // 붙어 있는(sticky) 탭 줄의 제자리를 재려면 맨 위여야 한다
      top = Math.min(top, this.el.querySelector<HTMLElement>('.class-bar')?.offsetTop ?? 0);
    }
    this.el.scrollTop = top;
  }

  hide(): void {
    if (this.visible) this.scroll.set(this.page, this.el.scrollTop);
    this.el.classList.add('hidden');
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  private tools(stats: HomeStats): string {
    const dark = stats.theme === 'dark';
    return `
          <div class="home-tools">
            <button type="button" class="tool-btn" data-act="theme" aria-label="화면 테마 전환">${dark ? ICON.sun : ICON.moon}<span>${dark ? '밝게' : '어둡게'}</span></button>
            <button type="button" class="tool-btn" data-act="settings" aria-label="설정">${ICON.gear}<span>설정</span></button>
          </div>`;
  }

  // ── 첫 화면 ──

  private homeHtml(stats: HomeStats): string {
    return `
      <div class="home-inner">
        <header class="home-top">
          <div class="home-brand">
            <h1>${SITE_NAME}</h1>
            <p>돌려 보고, 조립하고, 직접 만들며 기계의 원리를 알아봐요</p>
          </div>${this.tools(stats)}
        </header>
        <div class="gates">
${this.classGate(stats)}
${this.mmGate()}
${this.museumGate()}
${this.modernGate()}
        </div>
        <footer class="home-foot">「수업」은 2022 개정 교육과정 기술·가정② '기계의 구성과 동력 전달' 단원 학습용이에요</footer>
      </div>`;
  }

  private classGate(stats: HomeStats): string {
    const { progress } = stats;
    const done = MACHINES.filter((m) => isDone(progress, m.id)).length;
    const resume = resumeOf(progress);
    const pic = resume?.def ?? MACHINES[0]!;
    return `
          <section class="gate gate-class" aria-labelledby="gate-class-t">
            <div class="gate-class-main">
              <h2 id="gate-class-t"><a href="#/class">수업</a></h2>
              <p>중학교 기술·가정 「기계의 구성과 동력 전달」. 빠진 부품을 찾아 끼우면 기계가 움직여요.</p>
              ${
                resume
                  ? `<a class="btn-primary" href="#/m/${resume.def.id}">${ICON.play}<span>${resume.going ? '이어서 하기' : '시작하기'} · ${resume.def.name}</span></a>`
                  : `<p class="home-alldone">${ICON.check} 모든 미션을 완료했어요!</p>`
              }
            </div>
            <a class="gate-class-pic" href="#/m/${pic.id}" tabindex="-1" aria-hidden="true"><img src="/thumbs/${pic.id}.jpg" alt="" draggable="false" /></a>
            <nav class="gate-tiles" aria-label="수업 바로 가기">
              <a href="#/class"><strong>조립 미션</strong><span>${done} / ${MACHINES.length} 완료</span></a>
              <a href="#/class/labs"><strong>탐구 실험실</strong><span>실험 ${LABS.length}가지</span></a>
              <a href="#/enc" data-mode="enc"><strong>기계요소 도감</strong><span>${stats.seenParts} / ${PARTS.length} 살펴봄</span></a>
              <a href="#/quiz" data-mode="quiz"><strong>단원 퀴즈</strong><span>${stats.quizPlays > 0 ? `최고 ${stats.quizBest}점` : '10문제'}</span></a>
            </nav>
          </section>`;
  }

  private mmGate(): string {
    return `
          <section class="gate gate-mm" aria-labelledby="gate-mm-t">
            <div class="gate-mm-figs" aria-hidden="true">
              <img src="/mm507/fig/033.png" alt="" draggable="false" />
              <img src="/mm507/fig/096.png" alt="" draggable="false" />
              <img src="/mm507/fig/212.png" alt="" draggable="false" />
            </div>
            <h2 id="gate-mm-t"><a href="#/mm">507 기계 운동</a></h2>
            <p>헨리 T. 브라운이 1868년 책에 그린 기계 507가지를 3D로 움직여 봐요.</p>
            <nav class="gate-rows" aria-label="507 기계 운동 바로 가기">
              <a href="#/mm" data-mode="mm">
                <span class="gate-row-t"><strong>3D로 열람하기</strong>
                <span>3D <strong>${listModels().length}</strong>가지 · 본 것 <strong>${mmSeenCount()}</strong></span></span>${ICON.next}
              </a>
              <a href="/mm507/make/index.html">
                <span class="gate-row-t"><strong>레고로 직접 만들기</strong>
                <span>스파이크만 <strong>197</strong> · 출력 필요 <strong>202</strong> · 살 것만 <strong>44</strong></span></span>${ICON.next}
              </a>
              <a href="/mm507/print/index.html">
                <span class="gate-row-t"><strong>3D 프린터 출력만으로 만들기</strong>
                <span><strong>195</strong>가지 · 실제 출력 확인 <strong>5</strong> · 꼬치·고무줄·끈만 사요</span></span>${ICON.next}
              </a>
            </nav>
          </section>`;
  }

  private museumGate(): string {
    const chung = CHUNG_PROGRESS.museumStats();
    const lee = LEE_PROGRESS.museumStats();
    const musk = museumStats();
    const door = (mode: string, img: string, name: string, desc: string, halls: number, st: { seen: number; total: number }): string => `
              <a class="home-${mode}" href="#/${mode}" data-mode="${mode}">
                <img src="/${img}.webp" alt="" draggable="false" />
                <span class="gate-row-t"><strong>${name}</strong>
                <span>${desc}</span>
                <span class="home-mm-meta">${halls}개 관 · 본 전시 ${st.seen} / ${st.total}</span></span>${ICON.next}
              </a>`;
    return `
          <section class="gate gate-museum" aria-labelledby="gate-museum-t">
            <h2 id="gate-museum-t">기업인 박물관</h2>
            <p>전시관을 걸어 다니며 산업을 일으킨 기술을 체험해요.</p>
            <nav class="gate-doors" aria-label="박물관 고르기">${door('chung', 'chung/thumb/map', '정주영 박물관', '고속도로·조선소·자동차·제철', CHUNG_HALLS.length, chung)}${door('lee', 'lee/thumb/spiral', '이병철·이건희 박물관', '국수·설탕에서 반도체·휴대전화까지', LEE_HALLS.length, lee)}${door('musk', 'musk/thumb/lobby', '일론 머스크 박물관', '전기차·로켓·위성 인터넷', HALLS.length, musk)}
            </nav>
          </section>`;
  }

  private modernGate(): string {
    const picks = MODERN_PICKS.map(
      ({ n, name }) => `
              <a href="#/md/${n}"><img src="/modern100/thumb/${pad3(n)}.webp" alt="" draggable="false" /><span>${name}</span></a>`
    ).join('');
    return `
          <section class="gate gate-modern" aria-labelledby="gate-modern-t">
            <div class="gate-modern-head">
              <h2 id="gate-modern-t"><a href="#/md">요즘 기계 150</a></h2>
              <p>휴대폰·로봇 청소기·전기차까지, 지금 쓰는 물건의 겉을 떼고 속을 움직여 봐요. 지금까지 ${mdSeenCount()} / ${MD_TOTAL} 봤어요.</p>
            </div>
            <a class="gate-all home-md" href="#/md" data-mode="md"><span>${MD_TOTAL}가지 모두 보기</span>${ICON.next}</a>
            <nav class="gate-picks" aria-label="요즘 기계 골라 보기">${picks}
            </nav>
          </section>`;
  }

  // ── 수업 화면 ──

  private classHtml(stats: HomeStats, page: HomePage): string {
    const { progress } = stats;
    const doneCount = MACHINES.filter((m) => isDone(progress, m.id)).length;
    const resume = resumeOf(progress);
    const tab = (id: HomePage, name: string, n: number): string =>
      `<a href="#/${id}"${page === id ? ' aria-current="page"' : ''}>${name} <span>${n}</span></a>`;
    return `
      <div class="home-inner">
        <header class="home-top">
          <div class="class-brand">
            <a class="icon-btn" href="#/" aria-label="처음으로">${ICON.home}</a>
            <div>
              <h1>수업</h1>
              <p>중학교 기술·가정 · 기계의 구성과 동력 전달</p>
            </div>
          </div>${this.tools(stats)}
        </header>

        <section class="home-hero">
          <div class="home-hero-text">
            <h2>빠진 부품을 찾아 기계를 완성해 보세요</h2>
            <p>알맞은 기계요소를 골라 조립하면, 동력이 전달되는 모습을 3D로 볼 수 있어요.</p>
            ${resume ? `<a class="btn-primary" href="#/m/${resume.def.id}">${ICON.play}<span>${resume.going ? '이어서 하기' : '시작하기'} · ${resume.def.name}</span></a>` : `<p class="home-alldone">${ICON.check} 모든 미션을 완료했어요!</p>`}
          </div>
          <div class="home-modes">
            <a class="mode-card" href="#/enc" data-mode="enc">
              <span class="mode-icon mode-enc">${ICON.book}</span>
              <span class="mode-text"><strong>기계요소 도감</strong><small>${PARTS.length}가지 부품의 역할과 쓰임새</small></span>
              <span class="mode-meta">${stats.seenParts} / ${PARTS.length}</span>
            </a>
            <a class="mode-card" href="#/quiz" data-mode="quiz">
              <span class="mode-icon mode-quiz">${ICON.quiz}</span>
              <span class="mode-text"><strong>단원 퀴즈</strong><small>10문제로 배운 것 점검하기</small></span>
              <span class="mode-meta">${stats.quizPlays > 0 ? `최고 ${stats.quizBest}점` : '도전!'}</span>
            </a>
          </div>
        </section>

        <div class="class-bar">
          <nav class="class-tabs" aria-label="수업 고르기">${tab('class', '조립 미션', MACHINES.length)}${tab('class/labs', '탐구 실험실', LABS.length)}</nav>
          ${page === 'class' ? `<div class="class-progress"><span>${doneCount} / ${MACHINES.length} 완료</span><div class="bar"><i style="width:${Math.round((doneCount / MACHINES.length) * 100)}%"></i></div></div>` : ''}
        </div>
${page === 'class' ? this.missionsHtml(progress) : this.labsHtml()}
      </div>`;
  }

  private missionsHtml(progress: ProgressData): string {
    return MACHINE_GROUPS.map((g) => {
      const items = MACHINES.filter((m) => m.group === g.id);
      const done = items.filter((m) => isDone(progress, m.id)).length;
      return `
        <section class="home-group">
          <header class="home-group-head">
            <h2>${g.name}</h2>
            <p>${g.desc}</p>
            <span class="home-group-count">${done} / ${items.length}</span>
          </header>
          <div class="home-grid">${items.map((m) => this.missionCard(m, progress)).join('')}</div>
        </section>`;
    }).join('');
  }

  private labsHtml(): string {
    return `
        <div class="home-labs">${LABS.map(
          (l) => `
          <a class="mode-card lab-card" href="#/${l.id}" data-mode="${l.id}">
            <span class="mode-icon" style="background:color-mix(in srgb, var(${l.color}) 16%, transparent);color:var(${l.color})">${l.icon}</span>
            <span class="mode-text"><strong>${l.name}</strong><small>${l.desc}</small></span>
          </a>`
        ).join('')}
        </div>`;
  }

  private missionCard(def: MachineDef, progress: ProgressData): string {
    const done = isDone(progress, def.id);
    const sp = stepProgress(progress, def);
    const started = !done && sp.done > 0;
    const dots = categoriesOf(def)
      .map((c) => {
        const cat = getCategory(c as Parameters<typeof getCategory>[0]);
        return `<span class="cat-dot" style="--c:var(--cat-${cat.id})">${cat.name}</span>`;
      })
      .join('');
    const badge = done
      ? `<span class="card-badge done">${ICON.check}완료</span>`
      : started
        ? `<span class="card-badge going">${sp.done} / ${sp.total} 단계</span>`
        : '';
    return `
      <a class="mission-card${done ? ' is-done' : ''}" href="#/m/${def.id}" data-mission="${def.id}">
        <span class="card-thumb">
          <span class="card-fallback" aria-hidden="true">${def.icon}</span>
          <img src="/thumbs/${def.id}.jpg" alt="" loading="lazy" draggable="false" />
          ${badge}
        </span>
        <span class="card-body">
          <strong>${def.name}</strong>
          <small>${def.summary}</small>
          <span class="card-cats">${dots}<span class="card-steps">${sp.total}단계</span></span>
        </span>
      </a>`;
  }
}
