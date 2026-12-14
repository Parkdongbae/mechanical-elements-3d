// 걷기 충돌(평면 x-z): 벽 = 선분, 전시물 = 원 또는 돌린 상자(선분 4개). 캐릭터는 원.

export interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** 미니 지도에 벽으로 그릴지(기본 true) */
  wall?: boolean;
}

export interface Circle {
  x: number;
  z: number;
  r: number;
}

export class Collider {
  segs: Seg[] = [];
  circles: Circle[] = [];

  addSegment(ax: number, az: number, bx: number, bz: number, wall = true): Seg {
    const s = { ax, az, bx, bz, wall };
    this.segs.push(s);
    return s;
  }

  /** 닫힌 다각형(점 순서대로 잇고 마지막→처음도 잇는다) */
  addPolygon(pts: [number, number][], wall = true): void {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      this.addSegment(a[0], a[1], b[0], b[1], wall);
    }
  }

  addCircle(x: number, z: number, r: number): Circle {
    const c = { x, z, r };
    this.circles.push(c);
    return c;
  }

  /** 가운데 (cx, cz), 반 너비 hw(x), 반 깊이 hd(z), y축 회전 rotY 인 상자 */
  addBox(cx: number, cz: number, hw: number, hd: number, rotY = 0): void {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const p = (x: number, z: number): [number, number] => [cx + x * c + z * s, cz - x * s + z * c];
    this.addPolygon([p(-hw, -hd), p(hw, -hd), p(hw, hd), p(-hw, hd)], false);
  }

  remove(item: Seg | Circle): void {
    this.segs = this.segs.filter((s) => s !== item);
    this.circles = this.circles.filter((c) => c !== item);
  }

  clear(): void {
    this.segs = [];
    this.circles = [];
  }

  /** 원(p, r)이 벽·전시물과 겹치지 않게 밀어낸다(p 를 고친다) */
  resolve(p: { x: number; z: number }, r: number): boolean {
    let hit = false;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of this.segs) {
        const dx = s.bx - s.ax;
        const dz = s.bz - s.az;
        const L2 = dx * dx + dz * dz || 1e-9;
        let t = ((p.x - s.ax) * dx + (p.z - s.az) * dz) / L2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.ax + dx * t;
        const cz = s.az + dz * t;
        let nx = p.x - cx;
        let nz = p.z - cz;
        const d = Math.hypot(nx, nz);
        if (d < r) {
          if (d < 1e-6) {
            // 선분 위에 정확히 올라선 경우: 선분의 법선으로
            nx = -dz;
            nz = dx;
          }
          const nl = Math.hypot(nx, nz) || 1;
          p.x = cx + (nx / nl) * r;
          p.z = cz + (nz / nl) * r;
          moved = hit = true;
        }
      }
      for (const c of this.circles) {
        const nx = p.x - c.x;
        const nz = p.z - c.z;
        const d = Math.hypot(nx, nz);
        const min = c.r + r;
        if (d < min) {
          const k = d < 1e-6 ? 1 : 1 / d;
          p.x = c.x + (d < 1e-6 ? min : nx * k * min);
          p.z = c.z + (d < 1e-6 ? 0 : nz * k * min);
          moved = hit = true;
        }
      }
      if (!moved) break;
    }
    return hit;
  }

  /** a→b 선분이 벽(wall 선분)에 처음 닿는 비율(0~1). 안 닿으면 1 — 카메라가 벽 뒤로 가지 않게 */
  clip(ax: number, az: number, bx: number, bz: number): number {
    let best = 1;
    const rx = bx - ax;
    const rz = bz - az;
    for (const s of this.segs) {
      if (s.wall === false) continue;
      const sx = s.bx - s.ax;
      const sz = s.bz - s.az;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const qx = s.ax - ax;
      const qz = s.az - az;
      const t = (qx * sz - qz * sx) / den;
      const u = (qx * rz - qz * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best;
  }

  /** 벽 선분들의 둘레 상자(미니 지도 축척) */
  bounds(): { minX: number; maxX: number; minZ: number; maxZ: number } {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of this.segs) {
      if (s.wall === false) continue;
      minX = Math.min(minX, s.ax, s.bx);
      maxX = Math.max(maxX, s.ax, s.bx);
      minZ = Math.min(minZ, s.az, s.bz);
      maxZ = Math.max(maxZ, s.az, s.bz);
    }
    if (!isFinite(minX)) return { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
    return { minX, maxX, minZ, maxZ };
  }
}
