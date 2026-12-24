// 셋째 구역 계산 모음(화면·3D 와 상관없는 순수 계산 — scripts/tech-net-selfcheck.mjs 가 이것만 불러 검사한다).
// import 가 없다(노드가 그대로 읽을 수 있게).

// ───────── 광섬유(전반사) ─────────

const RAD = Math.PI / 180;

/** 임계각(도): 코어 굴절률 n1 에서 둘레 굴절률 n2 로 갈 때. n2 ≥ n1 이면 전반사가 없으므로 null */
export function criticalDeg(n1: number, n2: number): number | null {
  if (n2 >= n1) return null;
  return Math.asin(n2 / n1) / RAD;
}

/**
 * 굴절: 코어(n1)에서 둘레(n2)로 나가는 빛이 수직선과 이루는 각(도). 스넬의 법칙 n1·sinθ = n2·sinθt.
 * n1 > n2 이면 나가는 각이 들어가는 각보다 커진다(수직선에서 멀어지는 쪽으로 꺾임). 전반사(나가지 못함)면 null.
 */
export function refractDeg(thetaDeg: number, n1: number, n2: number): number | null {
  const s = (n1 * Math.sin(thetaDeg * RAD)) / n2;
  if (s >= 1) return null;
  return Math.asin(s) / RAD;
}

/** 경계면에서 되돌아오는 빛의 몫(0~1, 편광 없는 빛의 프레넬 반사율). 전반사면 1 */
export function reflectance(thetaDeg: number, n1: number, n2: number): number {
  const tt = refractDeg(thetaDeg, n1, n2);
  if (tt === null) return 1;
  const ci = Math.cos(thetaDeg * RAD);
  const ct = Math.cos(tt * RAD);
  const rs = ((n1 * ci - n2 * ct) / (n1 * ci + n2 * ct)) ** 2;
  const rp = ((n1 * ct - n2 * ci) / (n1 * ct + n2 * ci)) ** 2;
  return (rs + rp) / 2;
}

export interface Leak {
  /** 경계면에 닿은 자리(코어 가운데줄을 y = 0 으로 한 그림 좌표) */
  x: number;
  /** 어느 쪽 경계면인가(+1 위, −1 아래) */
  side: 1 | -1;
  /** 나가는 빛이 수직선과 이루는 각(도) */
  outDeg: number;
  /** 이 자리에서 새는 빛의 몫(들어올 때 세기를 1 로 한 값) */
  power: number;
}

export interface Trace {
  /** 빛줄기가 꺾이는 점들(앞에서부터) */
  pts: [number, number][];
  /** 점마다 그 구간을 지나는 빛의 세기(0~1) */
  powers: number[];
  leaks: Leak[];
  /** 끝(오른쪽 끝)에 닿은 빛의 세기 */
  end: number;
  /** 전반사로 갇혀 가는가 */
  trapped: boolean;
}

/**
 * 코어 속 빛줄기를 따라간다. 코어는 x 0 ~ len, y −h ~ h. 빛은 왼쪽 끝 가운데(0, 0)에서 위로 비스듬히 나아가
 * 경계면 수직선(세로)과 thetaDeg 의 각을 이룬다.
 */
export function trace(thetaDeg: number, n1: number, n2: number, len: number, h: number): Trace {
  const tan = Math.tan(thetaDeg * RAD);
  const pts: [number, number][] = [[0, 0]];
  const powers: number[] = [1];
  const leaks: Leak[] = [];
  let p = 1;
  let x = 0;
  let y = 0;
  let side: 1 | -1 = 1;
  let first = true;
  const R = reflectance(thetaDeg, n1, n2);
  const out = refractDeg(thetaDeg, n1, n2);
  for (let k = 0; k < 200; k++) {
    const dx = (first ? h : 2 * h) * tan;
    first = false;
    if (x + dx >= len) {
      const rest = len - x;
      pts.push([len, y + side * (rest / tan)]);
      powers.push(p);
      x = len;
      break;
    }
    x += dx;
    y = side * h;
    pts.push([x, y]);
    powers.push(p);
    if (out !== null) leaks.push({ x, side, outDeg: out, power: p * (1 - R) });
    p *= R;
    side = side === 1 ? -1 : 1;
    if (p < 0.004) break;
  }
  return { pts, powers, leaks, end: x >= len - 1e-9 ? p : 0, trapped: out === null && n1 > n2 };
}

// ───────── 우리나라 인터넷(막대) ─────────

/** 눈금이 고르지 않은(로그) 막대의 길이 0~1: 값 v 를 min ~ max 사이에서 */
export function logBar(v: number, min: number, max: number): number {
  return Math.min(1, Math.max(0, (Math.log(v) - Math.log(min)) / (Math.log(max) - Math.log(min))));
}

// ───────── 웹 ─────────

/** 문서를 모두 한 번씩 봤는가 */
export function allSeen(seen: Set<string>, ids: string[]): boolean {
  return ids.every((i) => seen.has(i));
}

/** 전자 우편 주소: 사람 이름 + @ + 컴퓨터 이름 */
export function mailAddress(person: string, computer: string): string {
  return `${person}@${computer}`;
}

/** 분류 카드 맞았는가: answer(true = 웹 칸)와 고른 칸(true = 웹)이 같으면 맞음 */
export function sortRight(answer: boolean, pick: boolean): boolean {
  return answer === pick;
}

// ───────── 자기 점검 ─────────

export function selfTest(ok: (cond: boolean, msg: string) => void): void {
  // 광섬유: 쉬움 값 코어 1.5, 둘레 1.0 → 임계각 약 42도
  const cd = criticalDeg(1.5, 1.0)!;
  ok(Math.abs(cd - 41.81) < 0.01 && Math.round(cd) === 42, `임계각 ${cd}`);
  ok(criticalDeg(1.0, 1.5) === null && criticalDeg(1.5, 1.5) === null, '둘레가 크거나 같으면 임계각 없음');
  // 굴절 방향: 유리에서 공기로 나가는 빛은 수직선에서 멀어지는 쪽으로(나가는 각 > 들어가는 각)
  for (const t of [5, 15, 30, 40, 41]) {
    const o = refractDeg(t, 1.5, 1.0)!;
    ok(o > t, `굴절 방향 ${t}도 → ${o}도`);
  }
  ok(refractDeg(42, 1.5, 1.0) === null && refractDeg(60, 1.5, 1.0) === null, '임계각 넘으면 못 나감');
  // 반대로 공기에서 유리로 들어가는 빛은 수직선 쪽으로 꺾인다
  ok(refractDeg(30, 1.0, 1.5)! < 30, '공기에서 유리로는 수직선 쪽으로');
  // 반사율: 각이 커질수록 올라가 임계각에서 1
  let prev = 0;
  for (let t = 0; t <= 41; t++) {
    const r = reflectance(t, 1.5, 1.0);
    ok(r >= prev - 1e-9 && r <= 1, `반사율 증가 ${t}`);
    prev = r;
  }
  ok(reflectance(42, 1.5, 1.0) === 1, '임계각 이상은 전부 반사');
  // 추적
  const tr1 = trace(60, 1.5, 1.0, 10, 1);
  ok(tr1.trapped && tr1.leaks.length === 0 && Math.abs(tr1.end - 1) < 1e-9, '갇힘: 새는 빛 없고 끝까지 세기 1');
  const tr2 = trace(30, 1.5, 1.0, 10, 1);
  ok(!tr2.trapped && tr2.leaks.length > 0 && tr2.end < 0.5, '새는 빛이 있고 끝이 흐림');
  ok(tr2.leaks.every((l) => l.outDeg > 30), '새는 빛이 수직선에서 멀어지는 쪽으로');
  const tr3 = trace(60, 1.0, 1.5, 10, 1);
  ok(!tr3.trapped && tr3.leaks.length > 0, '둘레 굴절률이 크면 갇히지 않음');
  const tr4 = trace(41, 1.5, 1.0, 10, 1);
  ok(!tr4.trapped, '41도는 임계각 아래라 새어요');
  const tr5 = trace(42, 1.5, 1.0, 10, 1);
  ok(tr5.trapped, '42도는 갇혀요');
  // 막대
  ok(logBar(300, 100, 64000) < logBar(1200, 100, 64000) && logBar(1200, 100, 64000) < logBar(64000, 100, 64000), '막대 순서');
  // 웹
  ok(allSeen(new Set(['a', 'b']), ['a', 'b']) && !allSeen(new Set(['a']), ['a', 'b']), '문서 다 봄');
  ok(mailAddress('가', '나') === '가@나', '우편 주소 꼴');
  ok(sortRight(true, true) && !sortRight(true, false), '분류');
}
