// ★ 「증기 기관 움직이기」 흉내(화면과 떨어진 순수 계산) — 네 단계의 움직임·성공·실패 판정.
// 압력은 「공기의 압력 = 1」로 잰 체험용 눈금(실제 값이 아니다 — 창에 「체험용 숫자예요」 꼬리표).
// 1단계(뉴커먼식, 값 표 T1-066 ~ T1-070): 피스톤을 위로 올리는 것은 펌프 막대의 무게(흔들보), 아래로 내리는 것은 피스톤 위 공기의 압력.
//   위로 미는 힘 = 펌프 막대 무게(W) + (피스톤 아래 압력 − 공기의 압력). 증기 밸브가 열리면 아래 압력 ≈ 1.05(대기압보다 조금 높음, T1-071),
//   밸브를 닫고 찬물을 뿜으면 증기가 물이 되어 아래 압력 → 거의 0(진공) → 공기의 압력이 피스톤을 내린다. 증기는 피스톤을 밀어 내리지 않는다.
// 2단계(와트식, T1-085 ~ T1-088): 위·아래에 번갈아 증기, 반대쪽은 응축기(진공). 공기 펌프가 꺼지면 응축기 진공이 약해진다(T1-086).
// 3단계(T1-089 ~ T1-094): 잇는 장치·바꾸는 장치·플라이휠. 4단계(T1-095·096): 원심 조속기 되먹임.

export type Fail1 = 'jetOpen' | 'noJet' | 'empty' | 'short';
export type Fail2 = 'leak' | 'stuck' | 'both' | 'pump' | 'cool';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

// ═════════════ 1단계 뉴커먼식 ═════════════

export class Newcomen {
  /** 피스톤 자리 0(아래) ~ 1(위) */
  p = 0;
  /** 피스톤 아래 압력(공기의 압력 = 1) */
  below = 1 - Newcomen.W;
  valve = false;
  jet = false;
  /** 한 번 움직임을 마친 수 */
  strokes = 0;
  /** 퍼 올린 물(눈금 0 ~ 1, 한 번 움직임마다 쌓임) */
  water = 0;
  fail: Fail1 | null = null;
  /** 이번 오름에서 증기가 실린더를 채웠나(피스톤이 꼭대기 가까이 갔나) */
  private filled = false;
  /** 이번 내려감이 시작된 높이 */
  private topReached = 0;
  private both = 0;
  private waitTop = 0;
  private idle = 0;
  private descending = false;
  /** 펌프 막대 무게(체험용) */
  static W = 0.25;

  reset(): void {
    this.p = 0;
    // 쉬는 자리: 펌프 막대 무게와 피스톤 아래·위 압력 차가 맞서 멈춰 있다
    this.below = 1 - Newcomen.W;
    this.valve = false;
    this.jet = false;
    this.strokes = 0;
    this.water = 0;
    this.fail = null;
    this.filled = false;
    this.topReached = 0;
    this.both = 0;
    this.waitTop = 0;
    this.idle = 0;
    this.descending = false;
  }

  setValve(on: boolean): void {
    if (this.fail) return;
    this.valve = on;
    this.idle = 0;
  }

  setJet(on: boolean): void {
    if (this.fail) return;
    this.idle = 0;
    // 증기가 아직 실린더를 채우지 않았는데 찬물을 뿜음(T1-066)
    if (on && !this.valve && !this.filled && this.p < 0.3) {
      this.jet = true;
      this.fail = 'empty';
      return;
    }
    this.jet = on;
  }

  /** 증기 양 0 ~ 1(그림용) */
  get steam(): number {
    return clamp((this.below - 0.05) / 1.0);
  }
  /** 공기가 피스톤을 누르는 중 */
  get push(): boolean {
    return this.below < 0.6 && this.p > 0.02;
  }
  /** 지금 단계(쉬움 안내용) */
  get phase(): 'start' | 'top' | 'shut' | 'down' | 'bottom' {
    if (this.descending || (this.push && this.p > 0.02)) return 'down';
    if (this.valve && this.p >= 0.97) return 'top';
    if (this.valve) return 'start';
    if (!this.valve && !this.jet && this.p >= 0.9) return 'shut';
    if (this.jet && this.p <= 0.03 && this.strokes > 0) return 'bottom';
    return 'start';
  }

  step(dt: number): void {
    if (this.fail) return;
    // 압력
    if (this.valve) this.below += (1.05 - this.below) * (1 - Math.exp(-dt * 6));
    else if (this.jet) this.below += (0.04 - this.below) * (1 - Math.exp(-dt * 4.5));
    // 밸브를 닫은 채면 갇힌 증기가 늘어나며 압력이 내려가 피스톤이 멈춘다
    else if (this.below > 1 - Newcomen.W) this.below += (1 - Newcomen.W - this.below) * (1 - Math.exp(-dt * 1.5));
    // 밸브를 연 채 찬물(T1-067): 0.5초 넘게
    if (this.valve && this.jet) {
      this.both += dt;
      if (this.both > 0.5) {
        this.fail = 'jetOpen';
        return;
      }
    } else this.both = 0;
    // 피스톤: 위로 미는 힘 = W + (아래 − 1)
    const net = Newcomen.W + (this.below - 1);
    const prev = this.p;
    this.p = clamp(this.p + net * 1.55 * dt);
    if (this.p >= 0.95 && this.valve) this.filled = true;
    // 내려감 시작·끝
    if (this.p < prev - 1e-4 && !this.descending && prev > 0.05) {
      this.descending = true;
      this.topReached = prev;
    }
    if (this.descending) {
      // 물 퍼 올리기(내려간 만큼)
      this.water = Math.min(1, this.water + (prev - this.p) * 0.34);
      if (this.p <= 0.02) {
        this.descending = false;
        if (this.topReached >= 0.9 && this.filled) {
          this.strokes++;
          this.filled = false;
        } else {
          this.fail = 'short';
          return;
        }
      }
      if (this.p > prev + 1e-4) this.descending = false;
    }
    // 꼭대기에서 밸브만 닫고 찬물을 안 뿜음(T1-067·068): 3초
    if (!this.valve && !this.jet && this.p >= 0.9 && this.below > 0.5) {
      this.waitTop += dt;
      if (this.waitTop > 3) {
        this.fail = 'noJet';
        return;
      }
    } else this.waitTop = 0;
    // 오르다 말고 멈춰 둠(T1-069): 8초
    if (this.p > 0.1 && this.p < 0.9 && !this.valve && !this.jet) {
      this.idle += dt;
      if (this.idle > 8) {
        this.fail = 'short';
        return;
      }
    }
  }
}

// ═════════════ 2단계 와트식(복동) ═════════════

export class WattDouble {
  p = 0.5;
  su = false;
  sl = false;
  cu = false;
  cl = false;
  airPump = true;
  /** 응축기 압력(진공일수록 0) */
  cond = 0.06;
  top = 1;
  bot = 1;
  /** 실린더 온도 0 ~ 1 */
  hot = 1;
  strokes = 0;
  fail: Fail2 | null = null;
  /** 든 연료(체험용 눈금 — 뉴커먼식의 3분의 1쯤 빠르기로 찬다) */
  fuel = 0;
  private leak = 0;
  private bothT = 0;
  private stuckT = 0;
  private lastEnd: 'top' | 'bottom' | null = null;

  reset(): void {
    this.p = 0.5;
    this.su = this.sl = this.cu = this.cl = false;
    this.airPump = true;
    this.cond = 0.06;
    this.top = this.bot = 1;
    this.hot = 1;
    this.strokes = 0;
    this.fail = null;
    this.fuel = 0;
    this.leak = this.bothT = this.stuckT = 0;
    this.lastEnd = null;
  }

  /** 쉬움: 방향 바꾸기 — 아래로 미는 짝(위 증기 + 아래 응축기) ↔ 위로 미는 짝 */
  flip(): void {
    if (this.fail) return;
    const down = this.su && this.cl && !this.sl && !this.cu;
    const up = this.sl && this.cu && !this.su && !this.cl;
    const toDown = down ? false : up ? true : this.p >= 0.5;
    this.su = toDown;
    this.cl = toDown;
    this.sl = !toDown;
    this.cu = !toDown;
    this.stuckT = 0;
  }

  coolCylinder(): void {
    if (this.fail) return;
    this.hot = 0.1;
    this.fail = 'cool';
  }

  set(k: 'su' | 'sl' | 'cu' | 'cl' | 'airPump', on: boolean): void {
    if (this.fail) return;
    this[k] = on;
    this.stuckT = 0;
  }

  step(dt: number): void {
    if (this.fail) return;
    // 응축기: 공기 펌프가 물·공기를 뽑아야 진공이 지켜진다
    const target = this.airPump ? 0.06 : 0.95;
    this.cond += (target - this.cond) * (1 - Math.exp(-dt * (this.airPump ? 2 : 0.35)));
    if (this.cond > 0.5) {
      this.fail = 'pump';
      return;
    }
    const side = (steam: boolean, cond: boolean, cur: number): number => {
      if (steam && cond) return (1.05 + this.cond) / 2;
      if (steam) return cur + (1.05 - cur) * (1 - Math.exp(-dt * 6));
      if (cond) return cur + (this.cond - cur) * (1 - Math.exp(-dt * 6));
      return cur;
    };
    this.top = side(this.su, this.cu, this.top);
    this.bot = side(this.sl, this.cl, this.bot);
    // 같은 쪽에 증기와 응축기를 함께 엶(T1-085)
    if ((this.su && this.cu) || (this.sl && this.cl)) {
      this.leak += dt;
      if (this.leak > 0.4) {
        this.fail = 'leak';
        return;
      }
    } else this.leak = 0;
    // 위·아래 증기를 함께 엶
    if (this.su && this.sl) {
      this.bothT += dt;
      if (this.bothT > 0.6) {
        this.fail = 'both';
        return;
      }
    } else this.bothT = 0;
    // 피스톤: 아래로 미는 힘 = 위 − 아래
    const net = this.top - this.bot;
    this.p = clamp(this.p - net * 0.7 * dt);
    if (this.su || this.sl) this.fuel += dt * 0.012;
    // 끝에 닿음
    const end = this.p <= 0.02 ? 'bottom' : this.p >= 0.98 ? 'top' : null;
    if (end && end !== this.lastEnd) {
      if (this.lastEnd) this.strokes++;
      this.lastEnd = end;
    }
    // 끝에서 계속 그쪽으로 밀기만 함(T1-088): 3초
    const pushing = (end === 'bottom' && net > 0.3) || (end === 'top' && net < -0.3);
    if (pushing) {
      this.stuckT += dt;
      if (this.stuckT > 3) {
        this.fail = 'stuck';
        return;
      }
    } else this.stuckT = 0;
  }

  /** 지금 피스톤이 움직이는 쪽(쉬움 안내) */
  get atEnd(): 'top' | 'bottom' | null {
    return this.p <= 0.02 ? 'bottom' : this.p >= 0.98 ? 'top' : null;
  }
  get trips(): number {
    return Math.floor(this.strokes / 2);
  }
}

// ═════════════ 3단계 도는 힘 ═════════════

export class Rotary {
  phi = 0;
  w = 0;
  link: 'chain' | 'parallel' | null = null;
  conv: 'crank' | 'sun' | null = null;
  fly = false;
  running = false;
  /** 돈 바퀴 수(φ 기준) */
  turns = 0;
  /** 멈춤 자리에서 멈춘 횟수 */
  stalls = 0;
  private stallT = 0;
  hist: number[] = [];

  reset(): void {
    this.phi = 0.5;
    this.w = 0;
    this.running = false;
    this.turns = 0;
    this.stalls = 0;
    this.stallT = 0;
    this.hist = [];
  }

  step(dt: number): void {
    if (!this.running) return;
    // 피스톤이 미는 힘은 막대가 기울 때 크고, 위·아래 끝(멈춤 자리 φ = 0, π)에서 0
    const tau = 3.2 * Math.abs(Math.sin(this.phi));
    const I = this.fly ? 2.6 : 0.12;
    this.w += ((tau - 0.9 * this.w) / I) * dt;
    // 멈춤 자리 가까이(미는 힘이 작음)에서 느려지면 마찰에 걸려 선다
    if (this.w < 0.3 && tau < 0.8) {
      this.w = 0;
      this.stallT += dt;
      if (this.stallT > 0.9) {
        // 멈춘 채 기다리다 다음 번 밀기로 다시 출발
        this.stalls++;
        this.stallT = 0;
        this.phi += 0.3;
      }
    }
    const before = this.phi;
    this.phi += this.w * dt;
    if (Math.floor(this.phi / (Math.PI * 2)) > Math.floor(before / (Math.PI * 2))) this.turns++;
    this.hist.push(this.w);
    if (this.hist.length > 240) this.hist.shift();
  }
}

// ═════════════ 4단계 조속기 ═════════════

export class Governor {
  /** 회전 빠르기(체험 눈금). 맞출 빠르기 = TARGET */
  static TARGET = 1.4;
  w = 1.4;
  /** 쇠공 벌어짐(빠르기를 늦게 따라감) */
  x = 1.4;
  load = 0.6;
  on = false;
  throttle = 0.6;
  hist: number[] = [];
  /** 일을 바꾼 뒤 기록 */
  changedFrom = 0.6;
  changedAt = -1;
  t = 0;
  steadyT = 0;

  reset(): void {
    this.w = this.x = Governor.TARGET;
    this.load = 0.6;
    this.on = false;
    this.throttle = 0.6;
    this.hist = [];
    this.changedFrom = 0.6;
    this.changedAt = -1;
    this.t = 0;
    this.steadyT = 0;
  }

  setLoad(v: number): void {
    if (this.changedAt < 0 || Math.abs(this.load - this.changedFrom) < 0.05) this.changedFrom = this.load;
    this.load = v;
    this.changedAt = this.t;
    this.steadyT = 0;
  }

  step(dt: number): void {
    // 체험 시간(실제보다 느리게 그린다)
    const h = dt * 0.9;
    this.t += dt;
    this.x += ((this.w - this.x) / 0.5) * h;
    this.throttle = this.on ? clamp(0.6 - 2.5 * (this.x - Governor.TARGET), 0.05, 1) : 0.6;
    this.w += (2.4 * this.throttle - this.load - 0.6 * this.w) * h;
    this.w = Math.max(0, this.w);
    if (Math.abs(this.w - Governor.TARGET) <= Governor.TARGET * 0.08) this.steadyT += dt;
    else this.steadyT = 0;
    this.hist.push(this.w);
    if (this.hist.length > 300) this.hist.shift();
  }

  /** 쇠공 벌어짐 0 ~ 1(그림용) */
  get spread(): number {
    return clamp((this.x - 0.6) / 1.6);
  }
  /** 일을 크게(0.3 넘게) 바꾼 적이 있나 */
  get bigChange(): boolean {
    return this.changedAt >= 0 && Math.abs(this.load - this.changedFrom) >= 0.3;
  }
}
