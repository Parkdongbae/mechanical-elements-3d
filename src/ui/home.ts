// 홈 화면: 학습 모드(도감·퀴즈) + 미션 카드 그리드 + 전체 진행도

import { MACHINES, MACHINE_GROUPS, type MachineDef } from '../data/machines';
import { getCategory, getPart, PARTS } from '../data/elements';
import type { ProgressData } from '../state/progress';
import { listModels } from '../mm507/registry';
import { mmSeenCount } from '../mm507/Gallery';
import { modernHomeSection, bindModernHomeCard } from '../modern100/homeCard';
import { museumsHomeSection } from '../musk/homeCard';
import { ICON } from './icons';

export interface HomeCallbacks {
  onOpenMission: (id: string) => void;
  onOpenMode: (mode: 'enc' | 'quiz' | 'lab/bike' | 'lab/car' | 'lab/power' | 'lab/wind' | 'lab/cycle' | 'lab/engines' | 'lab/steam' | 'lab/pump' | 'lab/link' | 'lab/mill' | 'lab/clock' | 'lab/auto' | 'lab/rocket' | 'mm' | 'md' | 'musk' | 'chung' | 'lee') => void;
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

export class HomeScreen {
  private el: HTMLElement;

  constructor(private cb: HomeCallbacks) {
    const el = document.querySelector<HTMLElement>('#home');
    if (!el) throw new Error('#home not found');
    this.el = el;
  }

  show(stats: HomeStats): void {
    this.render(stats);
    this.el.classList.remove('hidden');
    this.el.scrollTop = 0;
  }

  hide(): void {
    this.el.classList.add('hidden');
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  private render(stats: HomeStats): void {
    const { progress } = stats;
    const doneCount = MACHINES.filter((m) => isDone(progress, m.id)).length;
    const pct = Math.round((doneCount / MACHINES.length) * 100);
    const lastDef = MACHINES.find((m) => m.id === progress.last && progress.machines[m.id]);
    const nextDef = MACHINES.find((m) => !isDone(progress, m.id));
    const resume = lastDef && !isDone(progress, lastDef.id) ? lastDef : nextDef;

    const groups = MACHINE_GROUPS.map((g) => {
      const items = MACHINES.filter((m) => m.group === g.id);
      const cards = items.map((m) => this.missionCard(m, progress)).join('');
      const done = items.filter((m) => isDone(progress, m.id)).length;
      return `
        <section class="home-group">
          <header class="home-group-head">
            <h2>${g.name}</h2>
            <p>${g.desc}</p>
            <span class="home-group-count">${done} / ${items.length}</span>
          </header>
          <div class="home-grid">${cards}</div>
        </section>`;
    }).join('');

    this.el.innerHTML = `
      <div class="home-inner">
        <header class="home-top">
          <div class="home-brand">
            <span class="home-logo" aria-hidden="true">${ICON.gear}</span>
            <div>
              <h1>기계요소 3D 실험실</h1>
              <p>중학교 기술·가정 — 기계의 구성과 동력 전달</p>
            </div>
          </div>
          <div class="home-tools">
            <button type="button" class="tool-btn" data-act="theme" aria-label="화면 테마 전환">${stats.theme === 'dark' ? ICON.sun : ICON.moon}<span>${stats.theme === 'dark' ? '밝게' : '어둡게'}</span></button>
            <button type="button" class="tool-btn" data-act="settings" aria-label="설정">${ICON.gear}<span>설정</span></button>
          </div>
        </header>

        <section class="home-hero">
          <div class="home-hero-text">
            <h2>빠진 부품을 찾아 기계를 완성해 보세요</h2>
            <p>고장 난 기계를 살펴보고 알맞은 기계요소를 골라 조립하면, 동력이 전달되는 모습을 3D로 볼 수 있어요.</p>
            ${resume ? `<button type="button" class="btn-primary" data-mission="${resume.id}">${ICON.play}<span>${lastDef && resume.id === lastDef.id ? '이어서 하기' : '시작하기'} · ${resume.name}</span></button>` : `<p class="home-alldone">${ICON.check} 모든 미션을 완료했어요!</p>`}
          </div>
          <div class="home-progress" aria-label="전체 진행도">
            <div class="home-progress-row">
              <span>미션</span><strong>${doneCount}<small> / ${MACHINES.length}</small></strong>
            </div>
            <div class="bar"><i style="width:${pct}%"></i></div>
            <div class="home-progress-row">
              <span>도감</span><strong>${stats.seenParts}<small> / ${PARTS.length}</small></strong>
            </div>
            <div class="bar"><i style="width:${Math.round((stats.seenParts / PARTS.length) * 100)}%"></i></div>
            <div class="home-progress-row">
              <span>퀴즈 최고 점수</span><strong>${stats.quizPlays > 0 ? `${stats.quizBest}<small> / 10</small>` : '<small>아직 없음</small>'}</strong>
            </div>
          </div>
        </section>

        <section class="home-group">
          <header class="home-group-head">
            <h2>학습 모드</h2>
            <p>미션 전후로 개념을 다져요</p>
          </header>
          <div class="home-modes">
            <button type="button" class="mode-card" data-mode="enc">
              <span class="mode-icon mode-enc">${ICON.book}</span>
              <span class="mode-text"><strong>기계요소 도감</strong><small>22가지 부품을 돌려 보며 역할과 쓰임새 익히기</small></span>
              <span class="mode-meta">${stats.seenParts} / ${PARTS.length}</span>
            </button>
            <button type="button" class="mode-card" data-mode="quiz">
              <span class="mode-icon mode-quiz">${ICON.quiz}</span>
              <span class="mode-text"><strong>단원 퀴즈</strong><small>10문제로 분류·이름·쓰임새 점검하기</small></span>
              <span class="mode-meta">${stats.quizPlays > 0 ? `최고 ${stats.quizBest}점` : '도전!'}</span>
            </button>
          </div>
        </section>

        <section class="home-group">
          <header class="home-group-head">
            <h2>탐구 실험실</h2>
            <p>직접 조작하며 변속과 동력 전달의 원리를 알아봐요</p>
          </header>
          <div class="home-labs">
            <button type="button" class="mode-card lab-card" data-mode="lab/bike">
              <span class="mode-icon mode-lab-bike">${ICON.bike}</span>
              <span class="mode-text"><strong>자전거 기어 변속</strong><small>앞·뒤 기어를 바꿔 보며 언제 어떤 단을 쓰는지 알아보기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/car">
              <span class="mode-icon mode-lab-car">${ICON.shift}</span>
              <span class="mode-text"><strong>자동차 기어 변속</strong><small>수동 5단·자동 변속기를 직접 조작하고 속도 확인하기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/power">
              <span class="mode-icon mode-lab-power">${ICON.flow}</span>
              <span class="mode-text"><strong>자동차의 동력 전달</strong><small>엔진에서 바퀴까지, 후륜구동(FR)으로 전체 과정 따라가기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/wind">
              <span class="mode-icon mode-lab-wind">${ICON.wind}</span>
              <span class="mode-text"><strong>풍동 실험</strong><small>손잡이·미러·하부를 바꿔 공기저항·다운포스·풍절음 비교하기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/cycle">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-power) 16%, transparent);color:var(--cat-power)">${ICON.cycle}</span>
              <span class="mode-text"><strong>엔진의 작동 원리</strong><small>4행정(흡입·압축·폭발·배기)과 2행정 기관을 단계별로 눌러 보기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/engines">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-joining) 16%, transparent);color:var(--cat-joining)">${ICON.engine}</span>
              <span class="mode-text"><strong>엔진의 종류</strong><small>4기통부터 V8, 16기통까지 실린더 배열 비교하기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/steam">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-control) 16%, transparent);color:var(--cat-control)">${ICON.steam}</span>
              <span class="mode-text"><strong>증기 기관</strong><small>뉴커먼·와트의 증기 기관과 증기 기관차의 원리</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/pump">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-shaft) 16%, transparent);color:var(--cat-shaft)">${ICON.drop}</span>
              <span class="mode-text"><strong>우물 손펌프</strong><small>손잡이를 움직여 물을 끌어 올리는 원리 알아보기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/mill">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-shaft) 16%, transparent);color:var(--cat-shaft)">${ICON.mill}</span>
              <span class="mode-text"><strong>물레방아</strong><small>떨어지는 물이 바퀴를 돌리고, 누름대가 방아채를 눌러 공이가 찧는 원리</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/link">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-power) 16%, transparent);color:var(--cat-power)">${ICON.link}</span>
              <span class="mode-text"><strong>링크 장치</strong><small>와이퍼·피스톤·걷는 다리까지, 막대와 핀으로 만드는 여러 가지 움직임</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/clock">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-control) 16%, transparent);color:var(--cat-control)">${ICON.clock}</span>
              <span class="mode-text"><strong>탈진기 시계</strong><small>진자 벽시계와 회중시계를 태엽 감기부터 바늘까지 한 단계씩 살펴보기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/auto">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-power) 16%, transparent);color:var(--cat-power)">${ICON.auto}</span>
              <span class="mode-text"><strong>자율주행 0~5단계</strong><small>단계를 바꿔 가며 운전대·속도·감시·비상 대응을 누가 맡는지 직접 운전해 보기</small></span>
            </button>
            <button type="button" class="mode-card lab-card" data-mode="lab/rocket">
              <span class="mode-icon" style="background:color-mix(in srgb, var(--cat-joining) 16%, transparent);color:var(--cat-joining)">${ICON.rocket}</span>
              <span class="mode-text"><strong>에어로켓 설계·발사</strong><small>몸통·머리·날개를 바꿔 보고, 무게중심과 공력중심을 맞춰 멀리 날리기</small></span>
            </button>
          </div>
        </section>

        <section class="home-group">
          <header class="home-group-head">
            <h2>507 기계 운동</h2>
            <p>1868년 책 속 기계 507가지 열람</p>
            <span class="home-group-count">3D ${listModels().length} / 507</span>
          </header>
          <button type="button" class="home-mm" data-mode="mm">
            <span class="home-mm-figs" aria-hidden="true">
              <img src="/mm507/fig/001.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/010.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/033.png" alt="" loading="lazy" draggable="false" />
            </span>
            <span class="home-mm-body">
              <strong>150년 전 책 속 기계 507가지</strong>
              <small>헨리 T. 브라운의 『507 기계 운동』(1868) 판화를 한글 설명과 함께 열람하고, 3D 완성 번호는 실제로 움직여 봐요.</small>
              <span class="home-mm-meta">
                <span>3D 완성 <strong>${listModels().length}</strong> / 507</span>
                <span>본 것 <strong>${mmSeenCount()}</strong> / 507</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>열람하기</span></span>
          </button>
          <a class="home-mm home-mm-make" href="/mm507/make/index.html">
            <span class="home-mm-figs" aria-hidden="true">
              <img src="/mm507/fig/033.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/096.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/068.png" alt="" loading="lazy" draggable="false" />
            </span>
            <span class="home-mm-body">
              <strong>507 직접 만들기</strong>
              <small>레고 스파이크 프라임과 3D 프린터로 책 속 기계를 손으로 만들어 봐요.</small>
              <span class="home-mm-meta">
                <span>스파이크만 <strong>197</strong> · 출력 필요 <strong>202</strong> · 살 것만 <strong>44</strong></span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>만들러 가기</span></span>
          </a>
          <a class="home-mm home-mm-make" href="/mm507/print/index.html">
            <span class="home-mm-figs" aria-hidden="true">
              <img src="/mm507/fig/212.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/344.png" alt="" loading="lazy" draggable="false" />
              <img src="/mm507/fig/458.png" alt="" loading="lazy" draggable="false" />
            </span>
            <span class="home-mm-body">
              <strong>507 출력만으로 만들기</strong>
              <small>레고가 없어도 괜찮아요. 3D 프린터로 뽑은 부품과 대나무 꼬치만으로 구멍판 위에 책 속 기계를 만들어 봐요.</small>
              <span class="home-mm-meta">
                <span><strong>188</strong>가지 · 실제 출력 확인 <strong>5</strong> · 꼬치·고무줄·끈만 사요</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>만들러 가기</span></span>
          </a>
        </section>
${museumsHomeSection()}
${modernHomeSection()}

        ${groups}

        <footer class="home-foot">2022 개정 교육과정 기술·가정② '기계의 구성과 동력 전달' 단원 학습용</footer>
      </div>`;

    this.el.querySelectorAll<HTMLElement>('[data-mission]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onOpenMission(b.dataset.mission ?? ''));
    });
    this.el.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onOpenMode((b.dataset.mode ?? 'enc') as Parameters<HomeCallbacks['onOpenMode']>[0]));
    });
    this.el.querySelector('[data-act="theme"]')?.addEventListener('click', () => this.cb.onToggleTheme());
    this.el.querySelector('[data-act="settings"]')?.addEventListener('click', () => this.cb.onOpenSettings());
    // 썸네일이 아직 없으면(로드 실패) 아이콘 대체 화면을 보여 준다
    this.el.querySelectorAll<HTMLImageElement>('.card-thumb img').forEach((img) => {
      img.addEventListener('error', () => img.remove());
    });
    this.el.querySelectorAll<HTMLImageElement>('.home-mm-figs img').forEach((img) => {
      img.addEventListener('error', () => img.closest('.home-mm-figs')?.remove());
    });
    bindModernHomeCard(this.el);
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
      <button type="button" class="mission-card${done ? ' is-done' : ''}" data-mission="${def.id}">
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
      </button>`;
  }
}
