// 구역 D(그림을 싣다)에서 data.ts 에 없어 따로 둔 짧은 글(보고에 목록으로 적음)
export const DX = {
  timeline: '연표 — 끌어서 해마다 살펴봐요',
  yearOf: (y: string): string => `${y}년`,
  mode: '보내는 쪽 방식',
  modeHint: '두 방식을 눌러 견주어 봐요.',
  mechLine: '돌아가는 원판이 그림을 줄로 나눠요.',
  step: '연표 칸',
  tvKind: '수상기 종류',
  channel: '채널 손잡이',
  channelOf: (n: number): string => `채널 ${n}번`,
  channelOk: '채널 9번에 맞췄어요.',
  channelOff: '채널 9번이 아니에요. 손잡이를 돌려 9번에 맞춰 봐요.',
  monoLine: '흑백 수상기: 밝고 어두운 정도만 보여요.',
  colorLine: '컬러 수상기: 색까지 보여요.',
  streetLine: '거리에 수상기를 놓고 사람들이 모여 보았어요.',
  // ── 그림을 줄로 나누어 보내기(창 낱말) ──
  scanEasy: '줄 수를 바꾸어 가며 그림이 또렷해지는 것을 봐요. 보내기를 눌러 보세요.',
  on: '켜짐',
  sigLine: '밝기 신호(한 줄)',
  offMeter: '어긋남',
  none: '없음',
  speedEnds: ['느리게', '빠르게'] as [string, string],
  recvSide: '받는 쪽',
  quizSix: '여섯 문제'
};
