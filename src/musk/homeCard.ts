// 홈 화면 「기업인 박물관」 구역 — 「요즘 기계 150」 바로 위. 카드 세 장(넓은 화면 3열, 가운데 너비 2열 + 아래 한 장, 좁은 화면 1열):
// 정주영 박물관, 이병철·이건희 박물관, 일론 머스크 박물관 순. 카드는 507 카드(home-mm)와 같은 모양.
// 머스크 카드 그림 3칸은 실제 관 촬영 그림(public/musk/thumb/*.webp, 480×360 — scripts/musk-thumbs.mjs 로 다시 찍는다).

import { museumStats } from './progress';
import { HALLS, LOBBY_COLOR } from './registry';
import { ICON } from '../ui/icons';
import { chungHomeCard } from '../chung/homeCard';
import { leeHomeCard } from '../lee/homeCard';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const THUMBS = [
  { src: 'lobby', c: LOBBY_COLOR },
  { src: 'landing', c: HALLS[1]!.color },
  { src: 'tesla', c: HALLS[0]!.color }
];

function figs(): string {
  const base = import.meta.env.BASE_URL;
  return THUMBS.map(
    ({ src, c }) => `<span class="home-musk-fig" style="--mk-fc:${hex(c)}"><img src="${base}musk/thumb/${src}.webp" alt="" loading="lazy" draggable="false" /></span>`
  ).join('');
}

function muskHomeCard(): string {
  const st = museumStats();
  return `
          <button type="button" class="home-mm home-musk" data-mode="musk">
            <span class="home-musk-figs" aria-hidden="true">${figs()}</span>
            <span class="home-mm-body">
              <strong>일론 머스크 박물관</strong>
              <small>전기차·로켓·위성 인터넷… 걸어 다니며 체험하는 7개 관</small>
              <span class="home-mm-meta">
                <span>본 전시 <strong>${st.seen}</strong> / ${st.total}</span>
                <span>배지 <strong>${st.badges}</strong> / 7</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>입장하기</span></span>
          </button>`;
}

/** 「요즘 기계 150」 구역 바로 앞에 들어가는 section HTML */
export function museumsHomeSection(): string {
  return `
        <section class="home-group home-musk-group home-museums-group">
          <header class="home-group-head">
            <h2>기업인 박물관</h2>
            <p>걸어 다니며 산업과 기술을 체험하는 3D 박물관</p>
            <span class="home-group-count">3곳</span>
          </header>
          <div class="home-museums">${chungHomeCard()}${leeHomeCard()}${muskHomeCard()}
          </div>
        </section>`;
}
