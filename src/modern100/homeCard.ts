// 첫 화면의 「요즘 기계 150」 묶음(계획서 5-1) — 507 묶음 바로 아래에 같은 크기·모양으로 놓는다.
// 그림은 3D 모델을 찍은 thumb/NNN.webp. 그림이 없거나 모자라면 분류 아이콘 카드로 빈 자리를 채운다.
// 그림 파일은 3D 모델이 있는 번호만 요청한다(없는 파일을 요청해 콘솔에 404 가 쌓이지 않게).

import { listModels } from './registry';
import { catIcon } from './icons';
import { catOfNumber, MD_TOTAL } from './lang';
import { mdSeenCount } from './Gallery';
import { ICON } from '../ui/icons';

const pad3 = (n: number): string => String(n).padStart(3, '0');
export const thumbUrl = (n: number): string => `/modern100/thumb/${pad3(n)}.webp`;

const FILL_ORDER = ['robot', 'car', 'device', 'home', 'factory'];

function figs(): string {
  const models = listModels().slice(0, 3);
  const used = new Set(models.map(catOfNumber));
  const fill = FILL_ORDER.filter((c) => !used.has(c));
  const out: string[] = [];
  for (const n of models) {
    out.push(
      `<span class="home-md-fig"><span class="home-md-fig-ico" data-cat="${catOfNumber(n)}">${catIcon(catOfNumber(n))}</span><img src="${thumbUrl(n)}" alt="" loading="lazy" draggable="false" /></span>`
    );
  }
  for (let i = 0; out.length < 3; i++) {
    const c = fill[i] ?? 'home';
    out.push(`<span class="home-md-fig"><span class="home-md-fig-ico" data-cat="${c}">${catIcon(c)}</span></span>`);
  }
  return out.join('');
}

/** 507 묶음 바로 뒤에 들어가는 section HTML */
export function modernHomeSection(): string {
  const done = listModels().length;
  return `
        <section class="home-group home-md-group">
          <header class="home-group-head">
            <h2>요즘 기계 150</h2>
            <p>휴대폰·로봇 청소기·전기차 속 움직임 150가지</p>
            <span class="home-group-count">3D ${done} / ${MD_TOTAL}</span>
          </header>
          <button type="button" class="home-mm home-md" data-mode="md">
            <span class="home-md-figs" aria-hidden="true">${figs()}</span>
            <span class="home-mm-body">
              <strong>지금 쓰는 물건 속 기계 150가지</strong>
              <small>로봇 청소기는 어떻게 방향을 바꿀까요? 겉을 떼어 속을 보고, 직접 움직여 보며 원리를 알아봐요.</small>
              <span class="home-mm-meta">
                <span>3D 완성 <strong>${done}</strong> / ${MD_TOTAL}</span>
                <span>본 것 <strong>${mdSeenCount()}</strong> / ${MD_TOTAL}</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>살펴보기</span></span>
          </button>
        </section>`;
}

/** 그림을 못 불러오면 그 그림만 지우고 아래의 분류 아이콘이 보이게 한다 */
export function bindModernHomeCard(root: HTMLElement): void {
  root.querySelectorAll<HTMLImageElement>('.home-md-figs img').forEach((img) => {
    img.addEventListener('error', () => img.remove());
  });
}
