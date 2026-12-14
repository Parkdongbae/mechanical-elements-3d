// 테슬라 관 구역 모듈의 꼴(계획서 「한 관을 여럿이 만들 때의 약속」과 같음)
export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}
