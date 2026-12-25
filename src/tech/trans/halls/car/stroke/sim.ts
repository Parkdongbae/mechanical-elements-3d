// 4행정 흉내 계산(체험용 — 꼬리표 「이상적인 순서를 그린 모형이에요」「체험용 숫자예요」).
// 크랭크 각(도)을 앞으로(또는 되밀릴 때 뒤로) 옮기면, 행정마다 정한 밸브 상태에 따라 실린더 안 기체 양·종류·압력이 바뀐다.
//   부피 비 V(θ) = 피스톤 윗면 위 높이 ÷ 아래 끝일 때 높이(models.volume). 밀도 = 기체 양 ÷ V, 압력 = 밀도^1.3 × 온도.
//   밸브가 하나라도 열려 있으면 바깥과 압력이 같아지도록 기체가 드나든다(내려가면 들어오고 올라가면 나간다) — R-01 「압력이 새어 나가요」.
//   밸브가 모두 닫혀 있으면 기체 양은 그대로이고 부피만 바뀐다(눌리면 압력이 오른다).
//   점화: 혼합기가 있으면 불이 붙어 온도가 오르고(타는 기체), 100도 동안 다 타서 다 탄 기체가 된다.
// 실제 기관의 밸브 여닫는 때·점화 때는 쓰지 않는다(H2-01). 캠의 빠르기 숫자도 쓰지 않는다(H2-02).

import { volume, V_MIN, type GasKind, type GasView, type Valve } from './models';

const D2R = Math.PI / 180;

export class Cycle {
  /** 지나온 크랭크 각(도, 처음 0 = 흡입이 시작되는 위 끝) */
  deg = 0;
  /** 실린더 안 기체 양(0~1) */
  m = V_MIN;
  kind: GasKind = 'spent';
  /** 열(0~1, 점화 뒤 오르고 부풀며 식는다) */
  heat = 0;
  /** 불이 붙은 뒤 지난 각(도), 붙지 않았으면 −1 */
  burnDeg = -1;
  /** 행정마다 밸브(0 흡입 · 1 압축 · 2 폭발 · 3 배기 칸) */
  valves: Valve[] = ['in', 'shut', 'shut', 'ex'];
  /** 이번 틀의 흐름(모형 점을 움직일 값) */
  flowIn = 0;
  flowEx = 0;
  inKind: GasKind = 'mix';
  exKind: GasKind = 'spent';
  exFill = 0;
  /** 이번 사이클에 폭발이 있었는지, 모두 몇 번 */
  firedThis = false;
  explosions = 0;
  /** 불이 붙을 때의 압력(얼마나 눌렸나) */
  firePressure = 0;

  reset(): void {
    this.deg = 0;
    this.m = V_MIN;
    this.kind = 'spent';
    this.heat = 0;
    this.burnDeg = -1;
    this.flowIn = this.flowEx = 0;
    this.inKind = 'mix';
    this.exKind = 'spent';
    this.exFill = 0;
    this.firedThis = false;
    this.explosions = 0;
    this.firePressure = 0;
  }

  get cycDeg(): number {
    return ((this.deg % 720) + 720) % 720;
  }
  /** 지금 행정 칸(0~3) */
  get stroke(): number {
    return Math.min(3, Math.floor(this.cycDeg / 180));
  }
  get V(): number {
    return volume(this.deg * D2R);
  }
  get T(): number {
    return 1 + 2.6 * this.heat;
  }
  /** 실린더 안 압력(바깥 = 1) */
  get P(): number {
    return Math.pow(this.m / Math.max(0.02, this.V), 1.3) * this.T;
  }
  /** 피스톤을 미는 힘(바깥과의 압력 차, 0 아래는 0) */
  get push(): number {
    return Math.max(0, this.P - 1);
  }
  /** 피스톤이 내려가는 중인가 */
  get down(): boolean {
    const s = this.stroke;
    return s === 0 || s === 2;
  }

  /** 불꽃: 혼합기가 있으면 불이 붙는다. 붙었으면 true */
  spark(): boolean {
    if (this.kind !== 'mix' || this.m < 0.2) return false;
    this.kind = 'burn';
    this.burnDeg = 0;
    this.firePressure = this.P;
    this.firedThis = true;
    this.explosions++;
    return true;
  }

  /** 크랭크를 d 도 옮긴다(작은 걸음으로 나눠 계산) */
  step(d: number, dt: number): void {
    const n = Math.max(1, Math.ceil(Math.abs(d) / 2));
    let fin = 0;
    let fex = 0;
    for (let i = 0; i < n; i++) {
      const before = this.cycDeg;
      const [a, b] = this.sub(d / n);
      fin += a;
      fex += b;
      // 사이클이 새로 시작되면 이번 사이클 표시를 지운다
      if (d > 0 && this.cycDeg < before) this.firedThis = false;
    }
    // 점이 움직일 빠르기(한 초에 관 길이의 몇 배) — dt 로 나눠 고르게
    const k = dt > 0 ? 1 / dt : 0;
    this.flowIn = this.flowIn * 0.6 + fin * 6 * k * 0.4;
    this.flowEx = this.flowEx * 0.6 + fex * 6 * k * 0.4;
    if (fex > 0.0005) this.exFill = Math.min(1, this.exFill + fex * 8);
    else this.exFill = Math.max(0, this.exFill - dt * 0.35);
  }

  private sub(d: number): [number, number] {
    const v0 = this.V;
    this.deg += d;
    const v1 = this.V;
    const s = this.stroke;
    const valve = this.valves[s] ?? 'shut';
    let fin = 0;
    let fex = 0;
    // 타기
    if (this.burnDeg >= 0) {
      this.burnDeg += Math.abs(d);
      this.heat = Math.min(1, this.heat + Math.abs(d) / 12);
      // 뜨거운 기체는 폭발 행정 내내 피스톤을 민다 — 행정이 거의 끝날 때(점화 뒤 170도)까지 주황(타는 기체)으로 보인다
      if (this.burnDeg > 170 && this.kind === 'burn') this.kind = 'spent';
    }
    // 부풀면 식는다(체험용)
    if (this.heat > 0 && v1 > v0) this.heat *= Math.pow(v0 / v1, 0.5);
    if (valve === 'shut') return [0, 0];
    // 열린 밸브: 바깥 압력과 같아지게
    const target = v1 / Math.pow(this.T, 1 / 1.3);
    const dm = (target - this.m) * 0.6;
    if (Math.abs(dm) < 1e-6) return [0, 0];
    if (dm > 0) {
      // 들어온다
      if (valve === 'in') {
        fin = dm;
        this.inKind = 'mix';
        if (this.kind !== 'burn') this.kind = this.m + dm > 2.2 * V_MIN || this.kind === 'mix' ? 'mix' : this.kind;
        if (this.kind === 'mix') this.heat = 0;
      } else {
        // 배기관 쪽에서 다 탄 기체가 빨려 든다
        fex = -dm;
        this.exKind = 'spent';
        if (this.kind !== 'mix' && this.kind !== 'burn') this.kind = 'spent';
      }
    } else {
      // 나간다
      if (valve === 'ex') {
        fex = -dm;
        this.exKind = this.kind === 'none' ? 'spent' : this.kind;
      } else {
        fin = dm;
        this.inKind = this.kind === 'none' ? 'mix' : this.kind;
      }
    }
    this.m = Math.max(0, this.m + dm);
    if (this.m < 0.02) this.kind = 'none';
    return [fin, fex];
  }

  view(): GasView {
    return { m: this.m, kind: this.kind, burn: this.burnDeg < 0 ? 1 : Math.min(1, this.burnDeg / 100), flowIn: this.flowIn, flowEx: this.flowEx, inKind: this.inKind, exKind: this.exKind, exFill: this.exFill };
  }
}

/** 2행정 모형의 기체(정해 둔 흐름 — 크랭크 한 바퀴에 한 번 폭발) */
export function twoStrokeGas(deg: number): GasView {
  const a = ((deg % 360) + 360) % 360;
  const V = volume(a * D2R);
  const m2 = volume(250 * D2R) * 0.9;
  // 0~110 폭발(타는 기체) · 110~250 벽 구멍이 열려 다 탄 기체가 나가고 새 혼합기가 들어옴 · 250~360 압축
  if (a < 110) return { m: m2, kind: a < 100 ? 'burn' : 'spent', burn: a / 100, flowIn: 0, flowEx: 0, inKind: 'mix', exKind: 'spent', exFill: 0 };
  if (a < 250) {
    const f = (a - 110) / 140;
    return { m: V * 0.9, kind: f < 0.35 ? 'spent' : 'mix', burn: 1, flowIn: 1.2, flowEx: 1.2, inKind: 'mix', exKind: 'spent', exFill: 1 };
  }
  return { m: m2, kind: 'mix', burn: 1, flowIn: 0, flowEx: 0, inKind: 'mix', exKind: 'spent', exFill: 0 };
}
