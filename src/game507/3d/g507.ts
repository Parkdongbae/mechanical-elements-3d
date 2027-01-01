// 2D 게임(public/game507/js/*.js — 클래식 스크립트)이 만드는 전역 window.G507 가운데 3D 샘플이 쓰는 부분의 형.
// 레벨 데이터와 판정(simulate)은 2D 게임 것을 그대로 쓴다. 규칙을 여기서 다시 만들지 않는다.
export type Kind = 'rot' | 'recip' | 'lin' | 'interm' | 'osc' | 'flow' | 'steam' | 'heat' | 'none';

export interface Signal {
  kind: Kind;
  /** rot: 1 = 앞에서 보아 시계 방향 · lin: 1 = 오른쪽/위 */
  dir: number;
  speed: number;
  force: number;
}

export interface SimResult {
  ok: boolean;
  /** signals[0] = 동력원, signals[i+1] = i번째 칸을 지난 신호 */
  signals: Signal[];
  /** 막힌 칸(0~칸 수-1). 칸 수와 같으면 부하에서 막힌 것 */
  failAt: number;
  fail: string;
  show: string;
  mismatch?: boolean;
}

export interface Level {
  id: number;
  title: string;
  story: string;
  goal: string;
  source: string;
  chain: { slot?: string; part?: string }[];
  load: string;
  tray: string[];
  solution: Record<string, string>;
  hint: string;
  explain: string;
}

export type Assignment = Record<string, string>;

export interface G507Api {
  levels: Level[];
  parts: Record<string, { id: string; name: string; desc: string; accepts: Kind[] }>;
  sources: Record<string, { name: string }>;
  loads: Record<string, { name: string }>;
  simulate(level: Level, assignment: Assignment): SimResult;
  /** 소리 모듈(sound.js)로 가는 이벤트. 이름은 settings.js 참고 */
  emit?(type: string, data?: Record<string, unknown>): void;
  /** 홈 링크·설정·안내문(options.js) */
  options?: { homeLink(): HTMLElement | null; tools(): HTMLElement; noticeOnce(page: string): void };
}

export const g507 = (): G507Api | undefined => (window as unknown as { G507?: G507Api }).G507;
