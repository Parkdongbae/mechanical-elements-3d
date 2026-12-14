// 전시장 환경 모드: 'bright'(밝은 전시장, 기본) / 'dark'(어두운 전시장 — 처음 만든 모습 그대로).
// 관을 짓기 전에 정해지고, 키트(room·station·text·fx)와 관 코드가 kit.bright 로 읽는다.
// 모드를 바꾸면 Museum 이 지금 관을 그 자리에서 다시 짓는다(플레이어 자리·카메라는 그대로).

export type MuseumTheme = 'bright' | 'dark';

const KEY = 'musk-theme-v1';

function load(): MuseumTheme {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' ? 'dark' : 'bright';
  } catch {
    return 'bright';
  }
}

let cur: MuseumTheme = load();

export function museumTheme(): MuseumTheme {
  return cur;
}

/** 지금 밝은 전시장인가(키트 모듈용 — 관 코드는 kit.bright 를 쓴다) */
export function isBright(): boolean {
  return cur === 'bright';
}

export function setMuseumTheme(t: MuseumTheme): void {
  cur = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    void 0;
  }
}

/** 박물관에 들어갈 때 저장값을 다시 읽는다(다른 탭에서 바꿨을 수 있으니) */
export function reloadMuseumTheme(): MuseumTheme {
  cur = load();
  return cur;
}

/** 밝은 전시장 공통 색(관 코드가 직접 만든 벽·바닥·천장을 맞출 때 쓴다) */
export const BRIGHT = {
  /** 배경·안개 */
  bg: 0xdfe3e8,
  /** 벽(회백색) */
  wall: 0xe9ecef,
  /** 바닥(밝은 회색 타일) */
  floor: 0xc9cdd3,
  /** 천장 */
  ceiling: 0xf1f2f4,
  /** 받침 몸통 */
  plinth: 0xe6e8eb,
  /** 받침 윗면 */
  plinthTop: 0xcfd3d8,
  /** 밝은 바탕 위 글자(진한 남색 먹색) */
  ink: '#1b2230',
  inkSoft: '#46505f'
};
