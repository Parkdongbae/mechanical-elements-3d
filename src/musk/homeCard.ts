// 홈 화면 「일론 머스크 박물관」 구역 — 「요즘 기계 150」 바로 위. 507 카드(home-mm)와 같은 크기·모양.
// 그림 3칸은 지금은 코드로 그린 아이콘 카드(나중에 관 촬영 그림으로 바꾼다).

import { museumStats } from './progress';
import { HALLS } from './registry';
import { ICON } from '../ui/icons';

const FIG = {
  car: '<svg viewBox="0 0 64 40" fill="none"><path d="M6 29c0-4 2-6 6-7l9-6c3-2 6-3 10-3h7c4 0 7 1 10 4l5 5c4 1 6 3 6 7v2H6z" fill="currentColor" opacity=".9"/><path d="M22 17l5-3h9c3 0 5 1 7 3l3 3H19z" fill="#0b1018" opacity=".75"/><circle cx="17" cy="31" r="5" fill="#0b1018"/><circle cx="17" cy="31" r="2.4" fill="#cfd6df"/><circle cx="47" cy="31" r="5" fill="#0b1018"/><circle cx="47" cy="31" r="2.4" fill="#cfd6df"/><path d="M55 25h3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  rocket: '<svg viewBox="0 0 40 64" fill="none"><path d="M20 3c4 4 6 9 6 15v30H14V18c0-6 2-11 6-15z" fill="#d9dee5"/><path d="M14 30h12v2H14zM14 40h12v2H14z" fill="#8d96a1"/><path d="M20 3c-2.5 2.5-4 5.5-5 9h10c-1-3.5-2.5-6.5-5-9z" fill="#f1f4f8"/><path d="M14 44l-5 7v3l5-3zM26 44l5 7v3l-5-3z" fill="#59626e"/><path d="M16 48h8l-1 5c-1 5-2 8-3 10-1-2-2-5-3-10z" fill="currentColor"/></svg>',
  satellite: '<svg viewBox="0 0 64 40" fill="none"><g transform="rotate(-18 32 20)"><rect x="22" y="16" width="14" height="7" rx="1.5" fill="#cfd6df"/><rect x="36" y="18.6" width="5" height="1.8" fill="#8d96a1"/><rect x="41" y="12" width="20" height="15" rx="1" fill="#16305f" stroke="currentColor" stroke-width="1.2"/><path d="M46 12v15M51 12v15M56 12v15M41 19.5h20" stroke="currentColor" stroke-width=".8" opacity=".8"/></g><path d="M6 34c6-6 12-8 18-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 4"/></svg>'
};

function figs(): string {
  const pick = [
    { svg: FIG.car, c: HALLS[0]!.color },
    { svg: FIG.rocket, c: HALLS[1]!.color },
    { svg: FIG.satellite, c: HALLS[2]!.color }
  ];
  return pick
    .map(({ svg, c }) => `<span class="home-musk-fig" style="--mk-fc:#${c.toString(16).padStart(6, '0')}">${svg}</span>`)
    .join('');
}

/** 「요즘 기계 150」 구역 바로 앞에 들어가는 section HTML */
export function muskHomeSection(): string {
  const st = museumStats();
  return `
        <section class="home-group home-musk-group">
          <header class="home-group-head">
            <h2>일론 머스크 박물관</h2>
            <p>걸어 다니며 체험하는 전기차·로켓·위성 인터넷</p>
            <span class="home-group-count">배지 ${st.badges} / 7</span>
          </header>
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
          </button>
        </section>`;
}
