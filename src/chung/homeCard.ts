// 홈 화면 「기업인 박물관」 줄의 정주영 박물관 카드.
// 그림 3칸은 로비 실제 촬영 그림(public/chung/thumb/*.webp, 480×360 — scripts/chung-thumbs.mjs 로 다시 찍는다):
// 한반도 산업 지도 조형물, 현대 회사 나무, 문 옆 미니어처(굴착기). 머스크 카드와 같은 크기·형식.

import { CHUNG_PROGRESS } from './progress';
import { CHUNG_HALLS, CHUNG_LOBBY_COLOR } from './registry';
import { ICON } from '../ui/icons';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const THUMBS = [
  { src: 'map', c: CHUNG_LOBBY_COLOR },
  { src: 'tree', c: CHUNG_HALLS[2]!.color },
  { src: 'mini', c: CHUNG_HALLS[0]!.color }
];

function figs(): string {
  const base = import.meta.env.BASE_URL;
  return THUMBS.map(
    ({ src, c }) => `<span class="home-musk-fig" style="--mk-fc:${hex(c)}"><img src="${base}chung/thumb/${src}.webp" alt="" loading="lazy" draggable="false" /></span>`
  ).join('');
}

export function chungHomeCard(): string {
  const st = CHUNG_PROGRESS.museumStats();
  const n = CHUNG_HALLS.length;
  return `
          <button type="button" class="home-mm home-chung" data-mode="chung">
            <span class="home-musk-figs" aria-hidden="true">${figs()}</span>
            <span class="home-mm-body">
              <strong>정주영 박물관</strong>
              <small>고속도로·조선소·자동차·제철… 산업 현장의 기술을 걸으며 살펴보는 ${n}개 관</small>
              <span class="home-mm-meta">
                <span>본 전시 <strong>${st.seen}</strong> / ${st.total}</span>
                <span>배지 <strong>${st.badges}</strong> / ${n}</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>입장하기</span></span>
          </button>`;
}
