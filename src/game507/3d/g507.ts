// 2D 게임(public/game507/js/*.js — 클래식 스크립트)이 만드는 전역 window.G507 가운데 3D 화면이 쓰는 부분의 형.
// 레벨 데이터와 판정(simulate)은 2D 게임 것을 그대로 쓴다. 규칙을 여기서 다시 만들지 않는다.
export type Kind = 'rot' | 'recip' | 'lin' | 'interm' | 'osc' | 'flow' | 'steam' | 'heat' | 'none';

export interface Signal {
  kind: Kind;
  /** rot: 1 = 앞(위)에서 보아 시계 방향 · lin: 1 = 오른쪽/위 */
  dir: number;
  speed: number;
  force: number;
  axis: 'h' | 'v';
  traits: Record<string, unknown>;
}

export interface Need { kind?: Kind | Kind[]; dir?: number; axis?: 'h' | 'v'; forceMin?: number; speedMin?: number; speedMax?: number }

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
  look?: string;
  sourceTraits?: string | string[];
  tray: string[];
  solution: Record<string, string>;
  hint: string;
  explain: string;
  baseScore: number;
}

export type Assignment = Record<string, string>;
export type Pos = { x: number; phase: number };
interface MotionCtx { in?: Signal; out: Signal; phase?: number; dt: number; mem: Record<string, unknown> }

export interface PartInfo {
  id: string; name: string; desc: string; cat?: string; accepts: Kind[]; icon: string; clutch?: boolean;
  transform(s: Signal, c: { level: Level | null; index: number }): Partial<Signal> & { fail?: string };
  motion?(x: number, c: MotionCtx): number | Pos;
  maxIn?: number | ((s: Signal) => number);
}
export interface SourceInfo { id: string; name: string; icon: string; signal: Signal; motion?(x: number, c: MotionCtx): number | Pos }
export interface LoadInfo { id: string; name: string; icon: string; need: Need; looks?: Record<string, string>; travel?: number }

export interface Progress { [levelId: string]: { score: number; stars: number } }
export interface Db {
  currentUser(): Promise<{ studentId: string; name: string } | null>;
  getProgress(): Promise<Progress>;
  getSettings?(): Promise<{ mode?: string; levels?: number[] | null }>;
  saveResult(r: { levelId: number; score: number; stars: number; attempts: number; hintsUsed: number; timeSec: number }): Promise<unknown>;
}

export interface G507Api {
  levels: Level[];
  parts: Record<string, PartInfo>;
  sources: Record<string, SourceInfo>;
  loads: Record<string, LoadInfo>;
  kit: { clutchGain(t: number): number };
  sig(base: Partial<Signal> | undefined, change?: Partial<Signal>): Signal;
  needOf(level: Level): Need;
  simulate(level: Level, assignment: Assignment): SimResult;
  i18n?: { t(ko: string, vars?: Record<string, unknown>): string };
  score?: { calc(r: { baseScore: number; attempts: number; hintsUsed: number; timeSec: number }): { score: number; stars: number }; titleFor(total: number): { name: string; index: number } };
  db?: Db;
  /** 소리 모듈(sound.js)로 가는 이벤트. 이름은 settings.js 참고 */
  emit?(type: string, data?: Record<string, unknown>): void;
  /** 홈 링크·설정·안내문(options.js) */
  options?: { homeLink(): HTMLElement | null; tools(): HTMLElement; noticeOnce(page: string): void };
}

export const g507 = (): G507Api | undefined => (window as unknown as { G507?: G507Api }).G507;
