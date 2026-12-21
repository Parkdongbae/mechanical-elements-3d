// 「시범 보기」 차례 돌리기: 단계 함수들을 일정한 간격으로 하나씩 부른다(체험 update 에서 tick).
// 단추가 선택만 바꾸는 전시대(셀 모양·두께·두뇌 칩·출하량)에 시범을 붙이려고 만든 작은 도우미.

export class DemoSeq {
  private i = -1;
  private t = 0;
  constructor(
    private steps: (() => void)[],
    /** 단계 사이 간격(초). 배열이면 i번째 단계 뒤의 간격 */
    private gap: number | number[] = 2.2
  ) {}
  get on(): boolean {
    return this.i >= 0;
  }
  start(): void {
    this.i = 0;
    this.t = 0;
    this.steps[0]?.();
  }
  stop(): void {
    this.i = -1;
  }
  tick(dt: number): void {
    if (this.i < 0) return;
    this.t += dt;
    const g = Array.isArray(this.gap) ? (this.gap[this.i] ?? 2.2) : this.gap;
    if (this.t < g) return;
    this.t = 0;
    this.i++;
    if (this.i >= this.steps.length) {
      this.i = -1;
      return;
    }
    this.steps[this.i]!();
  }
}
