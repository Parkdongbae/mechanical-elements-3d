// 받침 다각형 계산(평면 2D): 볼록 껍질, 점에서 다각형까지 거리, 다각형 안의 가장 가까운 점.
// 바닥에 닿은 발이 1개면 점, 2개면 선분, 3개 이상이면 볼록 다각형. 발바닥 크기(pad)만큼 넓혀서 본다.

export interface P2 {
  x: number;
  y: number;
}

/** 볼록 껍질(반시계 방향). 점이 2개 이하면 그대로 */
export function hull(pts: P2[]): P2[] {
  if (pts.length <= 2) return pts.slice();
  const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: P2, a: P2, b: P2): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: P2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 1e-12) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 1e-12) upper.pop();
    upper.push(q);
  }
  upper.pop();
  lower.pop();
  const h = lower.concat(upper);
  // 세 점이 한 줄이면 선분으로
  return h.length >= 3 ? h : [p[0]!, p[p.length - 1]!];
}

/** 선분 ab 위에서 c 에 가장 가까운 점 */
export function closestOnSeg(a: P2, b: P2, c: P2): P2 {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / l2));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function inside(h: P2[], c: P2): boolean {
  if (h.length < 3) return false;
  for (let i = 0; i < h.length; i++) {
    const a = h[i]!;
    const b = h[(i + 1) % h.length]!;
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) return false;
  }
  return true;
}

/**
 * 받침(볼록 껍질 h 를 pad 만큼 넓힌 것) 안에서 c 에 가장 가까운 점과, c 가 받침 밖으로 나간 거리(안이면 음수: 가장자리까지 거리).
 */
export function supportQuery(h: P2[], c: P2, pad: number): { p: P2; out: number } {
  if (h.length === 0) return { p: { ...c }, out: 1 };
  let best: P2 = h[0]!;
  let bd = Infinity;
  if (h.length === 1) {
    best = h[0]!;
    bd = Math.hypot(c.x - best.x, c.y - best.y);
  } else {
    const n = h.length === 2 ? 1 : h.length;
    for (let i = 0; i < n; i++) {
      const q = closestOnSeg(h[i]!, h[(i + 1) % h.length]!, c);
      const d = Math.hypot(c.x - q.x, c.y - q.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
  }
  if (inside(h, c)) return { p: { ...c }, out: -(bd + pad) };
  const out = bd - pad;
  if (out <= 0) return { p: { ...c }, out };
  // 넓힌 받침의 가장자리 점
  const k = pad / bd;
  return { p: { x: best.x + (c.x - best.x) * k, y: best.y + (c.y - best.y) * k }, out };
}
