// 홈 화면 「기업인 박물관」 줄의 이병철·이건희 박물관 카드(가운데 자리).
// 그림 3칸은 로비 실제 촬영 그림(public/lee/thumb/*.webp, 480×360 — scripts/lee-shots.mjs thumbs 로 다시 찍는다):
// 웨이퍼 무대와 나선 연표 길, 삼성 회사 지도 벽, 문 옆 미니어처. 다른 두 박물관 카드와 같은 크기·형식.

import { LEE_PROGRESS } from './progress';
import { LEE_HALLS, LEE_LOBBY_COLOR } from './registry';
import { ICON } from '../ui/icons';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const THUMBS = [
  { src: 'spiral', c: LEE_LOBBY_COLOR },
  { src: 'map', c: LEE_HALLS[1]!.color },
  { src: 'mini', c: LEE_HALLS[6]!.color }
];

function figs(): string {
  const base = import.meta.env.BASE_URL;
  return THUMBS.map(
    ({ src, c }) => `<span class="home-musk-fig" style="--mk-fc:${hex(c)}"><img src="${base}lee/thumb/${src}.webp" alt="" loading="lazy" draggable="false" /></span>`
  ).join('');
}

export function leeHomeCard(): string {
  const st = LEE_PROGRESS.museumStats();
  const n = LEE_HALLS.length;
  return `
          <button type="button" class="home-mm home-lee" data-mode="lee">
            <span class="home-musk-figs" aria-hidden="true">${figs()}</span>
            <span class="home-mm-body">
              <strong>이병철·이건희 박물관</strong>
              <small>국수·설탕에서 반도체·휴대전화·배까지… 작은 것을 크게 키워 살펴보는 ${n}개 관</small>
              <span class="home-mm-meta">
                <span>본 전시 <strong>${st.seen}</strong> / ${st.total}</span>
                <span>배지 <strong>${st.badges}</strong> / ${n}</span>
              </span>
            </span>
            <span class="home-mm-go">${ICON.play}<span>입장하기</span></span>
          </button>`;
}
