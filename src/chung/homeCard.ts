// 홈 화면 「기업인 박물관」 줄의 정주영 박물관 카드.
// 그림 3칸은 지금은 CSS 로 그린 임시 그림(지도·유조선·자동차 실루엣) — 촬영 그림이 생기면 musk 카드처럼 <img> 로 바꾼다.

import { CHUNG_PROGRESS } from './progress';
import { CHUNG_HALLS, CHUNG_LOBBY_COLOR } from './registry';
import { ICON } from '../ui/icons';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const FIGS = [
  { kind: 'map', c: CHUNG_LOBBY_COLOR },
  { kind: 'ship', c: CHUNG_HALLS[1]!.color },
  { kind: 'car', c: CHUNG_HALLS[2]!.color }
];

export function chungHomeCard(): string {
  const st = CHUNG_PROGRESS.museumStats();
  const n = CHUNG_HALLS.length;
  const figs = FIGS.map(({ kind, c }) => `<span class="home-musk-fig home-chung-fig is-${kind}" style="--mk-fc:${hex(c)}"><i></i></span>`).join('');
  return `
          <button type="button" class="home-mm home-chung" data-mode="chung">
            <span class="home-musk-figs" aria-hidden="true">${figs}</span>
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
