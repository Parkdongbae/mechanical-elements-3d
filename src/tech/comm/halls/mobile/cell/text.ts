// 셀과 세대 구역에서만 쓰는 보태는 글(data.ts 의 TEXT.cell·handheld·generations 에 없는 짧은 안내·상태 글).
// 새 사실은 없다 — 글 초안(docs/tech-text/comm/mobile.md)과 값 표(V3-071~088)의 문장을 쪼개거나 안내 글로만 쓴다.
export const T = {
  cell: {
    start: '칸을 눌러 번호(색)를 바꿔요.',
    locked: '이 칸의 번호는 정해져 있어요.',
    left: (n: number) => `아직 칠하지 않은 칸이 ${n}칸 있어요.`,
    done: (kinds: number, cells: number, reused: boolean) => `번호 ${kinds}가지로 ${cells}칸을 모두 덮었어요.${reused ? ' 같은 번호는 서로 떨어진 칸에서 다시 쓰였어요.' : ''}`,
    kind: (n: number) => `번호 ${n}`,
    lockHint: '자물쇠가 있는 칸은 번호가 정해져 있어요.',
    reuse: '떨어진 칸에서는 같은 번호를 다시 써도 섞이지 않아요.',
    sectorHint: '번호 칠하기 한 판',
    clear: '모두 지우기',
    easyCells: '칸 7개',
    normalCells: '칸 19개'
  },
  handheld: {
    c73: { big: '1973년 4월 3일', title: '손에 드는 셀 방식 전화로 공개 통화', note: '미국 뉴욕에서 모토로라의 마틴 쿠퍼가 벨 연구소의 조엘 엥겔에게 걸었어요. 이 시험품은 무게가 약 1.1킬로그램이었고, 한 번 충전하면 약 30분 통화할 수 있었어요.' },
    c83: { big: '1983년 9월 21일', title: '미국 정부의 판매 승인', note: '손에 드는 셀 방식 전화가 미국 정부의 판매 승인을 받았어요.' },
    pick: ['1973년 4월 3일', '1983년 9월 21일'],
    turn: '모형 돌려 보기',
    turnEnds: ['앞', '뒤'] as [string, string],
    tags: { antenna: '안테나', keys: '숫자 단추', handset: '손에 드는 몸체' },
    modelNote: '형태만 보여 주는 모형이에요(로고 없음).'
  },
  gen: {
    pickGen: '세대 고르기',
    world: '세계의 일',
    koreaBtn: '우리나라',
    koreaHide: '우리나라 접기',
    carry: '보낼 수 있게 된 것',
    nothing: '아직 고른 세대가 없어요. 세대 단추를 눌러 봐요.',
    start: '세대 단추를 눌러 연도 카드와 전화기 화면을 봐요.',
    tray: '보낼 것 카드(카드를 먼저 누르고 세대 단추를 눌러요)',
    pickCard: (name: string) => `「${name}」을(를) 어느 세대에 놓을까요? 세대 단추를 눌러요.`,
    right: (name: string, g: string) => `「${name}」 — ${g}에서 보낼 수 있게 됐어요.`,
    early: '이 세대에서는 아직 이것을 쓰지 않았어요. 다음 세대 단추를 눌러 봐요.',
    late: '이 세대보다 앞에서 이미 보낼 수 있었어요. 앞 세대 단추를 눌러 봐요.',
    placed: '놓은 카드',
    easyHint: '쉬움: 세대 단추를 눌러 연도 카드를 봐요.',
    normalHint: '보통: 카드를 먼저 누르고 알맞은 세대 단추를 눌러요.',
    phoneTitle: '전화기 화면',
    gens: ['1세대', '2세대', '3세대', '4세대', '5세대'],
    tags: { stairs: '세대 계단', plate: '세대 팻말', tower: '기지국 탑 표지' },
    modelNote: '개념을 보여 주는 단순한 모형이에요.'
  }
};
