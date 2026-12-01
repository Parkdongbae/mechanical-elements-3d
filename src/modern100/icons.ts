// 「요즘 기계 100」 분류 아이콘 — 그림이 없는 카드·첫 화면의 빈 자리를 채운다(24px 선 그림, currentColor)

const svg = (body: string): string =>
  `<svg class="md-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const CAT_ICON: Record<string, string> = {
  // 집·가전: 집 + 가운데 원(청소기·가전)
  home: svg('<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5"/><circle cx="12" cy="14.5" r="2.6"/>'),
  // 생활용품·문구: 연필
  daily: svg('<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z"/><path d="M14.5 6l3.5 3.5M5 15.5 8.5 19"/>'),
  // 휴대폰·전자기기
  device: svg('<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M10.5 18.5h3"/><path d="M10 5.5h4"/>'),
  // 전기차·자동차
  car: svg('<path d="M3.5 15v-3l2-4.2a1.5 1.5 0 0 1 1.4-.8h10.2a1.5 1.5 0 0 1 1.4.8l2 4.2v3a1 1 0 0 1-1 1h-16a1 1 0 0 1-1-1z"/><circle cx="7.5" cy="16" r="2"/><circle cx="16.5" cy="16" r="2"/><path d="M5 11.5h14"/>'),
  // 기차·비행기·배
  transit: svg('<rect x="5.5" y="3.5" width="13" height="13" rx="3"/><path d="M5.5 10.5h13"/><circle cx="9" cy="13.5" r="0.8" fill="currentColor"/><circle cx="15" cy="13.5" r="0.8" fill="currentColor"/><path d="M8 20.5l2-4M16 20.5l-2-4"/>'),
  // 로봇·드론
  robot: svg('<rect x="5" y="8" width="14" height="10" rx="2.5"/><path d="M12 8V4.5"/><circle cx="12" cy="4" r="1"/><circle cx="9.2" cy="13" r="1.5"/><circle cx="14.8" cy="13" r="1.5"/><path d="M2.5 12v3M21.5 12v3"/>'),
  // 공장·건설
  factory: svg('<path d="M3.5 20.5v-9l5.500 3v-3l5.500 3V6.500h4v14z"/><path d="M7 17.500h1M11.500 17.500h1M16 17.500h1"/>'),
  // 건물·안전·의료
  building: svg('<rect x="5.5" y="3.5" width="9" height="17" rx="1"/><path d="M14.500 9.500h4a1 1 0 0 1 1 1v10h-5"/><path d="M8.500 7.500h3M8.500 11h3M8.500 14.500h3"/><path d="M10 20.500v-3"/>'),
  // 놀이·운동·악기: 공
  play: svg('<circle cx="12" cy="12" r="8.500"/><path d="M3.800 10.500c4 .5 7.500 3 8.700 9M20.200 13.500c-4-.5-7.500-3-8.700-9"/>')
};

export const catIcon = (cat: string): string => CAT_ICON[cat] ?? CAT_ICON.home!;
