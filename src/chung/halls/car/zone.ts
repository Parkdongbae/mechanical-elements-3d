// 자동차관 구역 공통 꼴 — 구역 작업자(line/, now/)와 주인이 같은 모양을 쓴다(docs/musk-halls-plan.md).
export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}
