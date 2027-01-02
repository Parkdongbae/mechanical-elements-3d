// 한 레벨의 3D 장면: 동력원 → 칸들 → 부하를 작업대 위에 차례로 이어 놓고, 2D 와 같은 위치 값(drive.ts)으로 움직인다.
// 이웃한 두 모형은 이음매(노드)를 함께 쓴다. 노드 i = i번째 칸으로 들어가는 곳, 노드 n = 부하로 들어가는 곳.
// 모형은 저마다 '들어오는 포트 = 원점, 나가는 포트 = out' 만 정하면 되고, 축·받침·이음쇠는 여기서 그린다.
import * as THREE from 'three';
import { displayChain, isRod, isRot, partAt, restPose, Runner } from './drive';
import { fallback } from './fallback';
import type { Assignment, G507Api, Level, Pos, Signal, SimResult } from './g507';
import { B, C, flange, grp, M, Rope, S, T, U, V } from './kit';
import { modelOf } from './registry';
import type { Ctx, Model, State } from './types';
import { disposeTree, turnArrow } from './util';

interface Placed { m: Model; root: THREE.Group; stands: [number, number, number, 'post' | 'leg', number][]; turned: boolean; box: THREE.Box3; bits: THREE.Box3[]; over: number; tip: [number, number]; key: string; mem: Record<string, number>; kind: 'sources' | 'parts' | 'loads' }
interface Node { at: THREE.Vector3; to: THREE.Vector3; axis: 'h' | 'v'; spins: THREE.Object3D[]; spinsIn: THREE.Object3D[]; bead: THREE.Object3D | null; gap: boolean; top: number; rope?: Rope; knot?: THREE.Object3D; lead?: number; over?: number }
const SLOT_W = 2.1;
const SPIN_V = -Math.PI / 2; // 눕힌 부품: 모형의 앞(z)이 위(y)가 된다

/** 모형 하나만 만든다(부품 카드 그림·개발용) */
export function buildModel(G: G507Api, kind: 'sources' | 'parts' | 'loads', id: string, c: Ctx): { m: Model; aware: boolean; real: boolean } {
  const def = modelOf(kind, id);
  const d = def ?? fallback(kind, G[kind][id]!.icon);
  return { m: d.build(c), aware: d.axisAware === true || kind !== 'parts', real: !!def };
}

export class Rig {
  readonly group = new THREE.Group();
  readonly n: number;
  /** 카메라에 꼭 들어와야 하는 점들(월드) */
  focus: THREE.Vector3[] = [];
  hits: { slot: string; mesh: THREE.Mesh }[] = [];
  /** 모형이 자리 잡은 상자(월드): 0 = 동력원, 1..n = 칸, n+1 = 부하 */
  boxes: THREE.Box3[] = [];
  private stage = new THREE.Group();
  private deco = new THREE.Group();
  private readonly cache = new Map<string, Placed>();
  private cells: (Placed | null)[] = [];
  private nodes: Node[] = [];
  private ghosts: { slot: string; mat: THREE.MeshBasicMaterial; hot: boolean }[] = [];
  private arrows: THREE.Group[] = [];
  private assign: Assignment = {};
  private rest: Pos[] = [];
  private ins: Signal[] = [];
  private outs: (Signal | null)[] = [];
  private runner: Runner | null = null;
  private pulse = 0;
  private hot: { slot: string | null; all: boolean } = { slot: null, all: false };
  private bench = 1.9;
  private raised = new Set<Placed>();
  private feet = new THREE.Box3();
  private sizeKey = '';

  constructor(private readonly G: G507Api, readonly level: Level) {
    this.n = level.chain.length;
    this.group.add(this.stage);
    this.stage.add(this.deco);
    this.layout();
  }

  // ───── 만들기 ─────
  private make(kind: Placed['kind'], id: string, slot: number, inSig: Signal, outSig: Signal | null, ropeIn: boolean): Placed {
    const need = this.G.needOf(this.level);
    const key = [kind, id, slot, inSig.kind, inSig.axis, inSig.dir, outSig?.dir ?? '', ropeIn, JSON.stringify(inSig.traits), inSig.speed].join('|');
    const old = this.cache.get(key);
    if (old) return old;
    const stands: Placed['stands'] = [];
    const c: Ctx = { inSig, outSig, need, look: this.level.look ?? '', ropeIn, thumb: false, stand: (x, y, z, k = 'post', w = 0.16) => { stands.push([x, y, z, k, w]); } };
    const { m, aware } = buildModel(this.G, kind, id, c);
    const turned = !aware && isRot(inSig) && inSig.axis === 'v';
    const root = grp();
    root.add(m.group);
    if (turned) m.group.rotation.x = SPIN_V;
    const p: Placed = { m, root, stands, turned, box: new THREE.Box3(), bits: [], over: 0, tip: [0, 0], key, mem: {}, kind };
    const pos0 = { in: 0, out: 0, phase: 0, outPhase: 0, dt: 0, mem: p.mem, p: 0, lo: 0, hi: 0, mode: 'idle' as const, ok: false, show: '' };
    m.update(0, pos0);
    p.box = boxOf(root);
    // 들어오는 포트 줄(y·z ≈ 0)에서 원점 왼쪽으로 튀어나온 길이: 줄로 끄는 앞 모형과 겹치지 않게 그만큼 띄운다
    let left = 1;
    root.traverse((q) => {
      const o = q as THREE.Mesh;
      if (!o.isMesh || (q as THREE.InstancedMesh).isInstancedMesh || !o.visible) return;
      const b = boxOf(o, root);
      if (!(o.material as THREE.Material).transparent) p.bits.push(b);
      if (b.min.y < 0.1 && b.max.y > -0.1 && b.min.z < 0.1 && b.max.z > -0.1 && b.min.x < Math.min(0.6, left)) { left = b.min.x; p.tip = [(b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]; }
    });
    if (left < 1) p.over = -left; // 입력선 위에서 가장 왼쪽으로 나온 곳(막대 끝). 원점보다 오른쪽에서 시작하면 음수
    this.cache.set(key, p);
    return p;
  }
  private local(p: Placed, v: [number, number, number]): THREE.Vector3 { return p.turned ? V(v[0], v[2], -v[1]) : V(...v); }

  /** 부품이 바뀔 때마다 처음부터 끝까지 다시 늘어놓는다(모형은 다시 쓴다) */
  private layout(): void {
    const { G, level, n } = this;
    const d = displayChain(G, level, this.assign);
    this.ins = d.ins;
    this.outs = d.outs;
    this.rest = restPose(G, level, this.assign, d);
    for (const c of this.cells) if (c) this.stage.remove(c.root);
    disposeTree(this.deco);
    this.deco.clear();
    this.cells = [];
    this.nodes = [];
    this.hits = [];
    this.ghosts = [];
    this.raised.clear();

    const src = this.make('sources', level.source, -1, d.outs[0]!, d.outs[0]!, false);
    this.cells.push(src);
    this.stage.add(src.root);
    const at = V();
    let prev: Placed | null = src;
    let from = V(); // 앞 모형의 나가는 포트(자리)
    let y0 = Math.max(1.5, this.need(src));
    const need = G.needOf(level);
    for (let i = 0; i <= n; i++) {
      const id = i < n ? partAt(level, this.assign, i) : level.load;
      const sOut = d.outs[i] ?? null;
      const needKind = Array.isArray(need.kind) ? need.kind[0] : need.kind;
      const inSig: Signal = i < n ? d.ins[i]! : sOut ?? G.sig({ kind: needKind ?? 'rot', axis: need.axis ?? 'h', dir: need.dir ?? 1 });
      const cur: Placed | null = id ? this.make(i < n ? 'parts' : 'loads', id, i, inSig, d.outs[i + 1] ?? null, isRod(sOut) && prev?.m.ropeOut === true) : null;
      const kinds = Array.isArray(need.kind) ? need.kind : need.kind ? [need.kind] : [];
      const loadBad = i === n && !!sOut && ((kinds.length > 0 && !kinds.includes(sOut.kind)) || (!!need.axis && isRot(sOut) && need.axis !== sOut.axis && !this.bothAxes(level.load)));
      const gap = !!cur && !!prev && ((i < n && d.rej[i] === true) || loadBad);
      const axis = (sOut ?? inSig).axis;
      const node: Node = { at: from.clone(), to: from.clone(), axis, spins: [], spinsIn: [], bead: null, gap, top: 0 };
      at.copy(from);
      const spinning = isRot(sOut);
      const depth = (prev?.m.front ?? (i === 0 ? 0.3 : 0.28)) + (cur?.m.back ?? 0.28);
      if (spinning || (!sOut && isRot(inSig))) { if (axis === 'v') at.y += depth; else at.z += depth; }
      if (gap) at.x += 0.75;
      // 줄로 끄는데 다음 모형이 막대로 받으면: 막대가 왼쪽으로 끌려와도 앞 모형에 닿지 않게 띄우고 그 사이를 줄로 잇는다
      if (cur && !gap && isRod(sOut) && prev?.m.ropeOut === true && !cur.m.ropeIn && !cur.turned) { node.over = cur.over; node.lead = Math.max(0.2, cur.over + this.pull(i) + 0.12); at.x += node.lead; }
      // 세로축으로 위에 쌓이는데 바닥까지 닿는 모형(물통·받침이 있는 것): 아래에 놓인 것들보다 통째로 위에 올린다
      if (cur && !gap && axis === 'v' && spinning && cur.m.floor !== undefined) {
        const top = this.topUnder(cur, at);
        if (top > -1e8) { at.y = Math.max(at.y, top + 0.24 + cur.m.floor); this.raised.add(cur); }
      }
      node.to.copy(at);
      this.nodes.push(node);
      if (cur) {
        cur.root.position.copy(at);
        this.stage.add(cur.root);
        cur.mem = {};
        y0 = Math.max(y0, this.need(cur) - at.y);
        const out = cur.m.out ? this.local(cur, cur.m.out) : V(2, 0, 0);
        from = at.clone().add(out);
      } else {
        this.ghost(level.chain[i]!.slot!, at);
        y0 = Math.max(y0, 0.85 - at.y);
        from = at.clone().add(V(SLOT_W, 0, 0));
      }
      this.cells.push(cur);
      this.join(i, node, prev, cur, sOut, inSig);
      prev = cur;
    }
    this.bench = y0;
    this.ground();
    this.measure();
    this.idle();
  }
  /** 노드 i 의 막대가 한 번 작동하는 동안 왼쪽으로 가장 멀리 끌려오는 거리 */
  private pull(i: number): number {
    const r = new Runner(this.G, this.level, this.assign, this.G.simulate(this.level, this.assign));
    if (i > r.upto) return 0;
    const x0 = r.pos[i]!.x;
    let lo = 0;
    for (let k = 0; k < 400; k++) { r.step(0.05); lo = Math.min(lo, (r.pos[i]?.x ?? x0) - x0); }
    return Math.min(1.3, -lo * U);
  }
  /** 모형 cur 를 at 에 놓을 때 그 발밑(xz)에 걸치는 다른 모형 조각들의 가장 높은 곳 */
  private topUnder(cur: Placed, at: THREE.Vector3): number {
    const f = cur.box.clone().translate(at);
    let top = -1e9;
    for (const c of this.cells) {
      if (!c || c === cur) continue;
      const p = c.root.position;
      for (const b of c.bits) if (b.max.x + p.x > f.min.x + 0.03 && b.min.x + p.x < f.max.x - 0.03 && b.max.z + p.z > f.min.z + 0.03 && b.min.z + p.z < f.max.z - 0.03) top = Math.max(top, b.max.y + p.y);
    }
    return top;
  }
  /** 상자가 (self 가 아닌) 다른 모형의 조각과 겹치는가 */
  private blocked(b: THREE.Box3, self: Placed): boolean {
    const q = new THREE.Box3();
    for (const c of this.cells) {
      if (!c || c === self) continue;
      for (const o of c.bits) { q.copy(o).translate(c.root.position); if (q.max.x > b.min.x && q.min.x < b.max.x && q.max.y > b.min.y && q.min.y < b.max.y && q.max.z > b.min.z && q.min.z < b.max.z) return true; }
    }
    return false;
  }
  /** (x, top, z) 를 받치는 다리. 곧게 내리면 다른 모형을 뚫을 때는 옆으로 팔을 내어 빈 자리에 세운다 */
  private leg(x: number, top: number, z: number, w: number, self: Placed, sx = 1, sz = 1): void {
    const g = this.deco;
    const Y = this.bench;
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Box3 => new THREE.Box3(V(Math.min(x0, x1), y0, Math.min(z0, z1)), V(Math.max(x0, x1), y1, Math.max(z0, z1)));
    for (let k = 0; k < 24; k++) {
      for (const [ux, uz] of k ? [[sx, 0], [0, sz], [-sx, 0], [0, -sz]] : [[0, 0]]) {
        const X = x + ux! * k * 0.15;
        const Z = z + uz! * k * 0.15;
        const h = w / 2 - 0.01;
        if (this.blocked(box(X - h, X + h, -Y + 0.02, top - 0.01, Z - h, Z + h), self)) continue;
        if (k && this.blocked(box(x - h * (ux ? 0 : 1), X + h * (ux ? 0 : 1), top - 0.09, top - 0.01, z - h * (uz ? 0 : 1), Z + h * (uz ? 0 : 1)), self)) continue;
        g.add(B(w, top + Y, w, M.iron(), X, (top - Y) / 2, Z), B(w * 1.8, 0.06, w * 1.8, M.iron(), X, -Y + 0.03, Z));
        this.feet.expandByPoint(V(X - w, 0, Z - w)).expandByPoint(V(X + w, 0, Z + w));
        if (k) g.add(B(Math.abs(X - x) + w, 0.1, Math.abs(Z - z) + w, M.iron(), (X + x) / 2, top - 0.05, (Z + z) / 2));
        return;
      }
    }
    g.add(B(w, top + Y, w, M.iron(), x, (top - Y) / 2, z));
  }
  private bothAxes(load: string): boolean { return ['turntable', 'mill_stone', 'grindstone', 'drill'].includes(load); }
  private need(p: Placed): number { return p.m.floor ?? Math.max(0.6, 0.06 - p.box.min.y); }

  // ───── 이음매 ─────
  private join(i: number, nd: Node, prev: Placed | null, cur: Placed | null, sOut: Signal | null, inSig: Signal): void {
    const g = this.deco;
    const shaftAt = (o: THREE.Vector3, a: number, b: number, axis: 'h' | 'v'): THREE.Group => {
      const q = grp(g, o.x, o.y, o.z);
      const s = grp(q);
      if (axis === 'v') q.rotation.x = SPIN_V;
      s.add(C('z', 0.055, b - a, M.steel(), 0, 0, (a + b) / 2), B(0.03, 0.022, Math.min(0.22, (b - a) * 0.4), M.yellow(), 0, 0.052, b - 0.13));
      return s;
    };
    if (isRot(sOut) && i === 0 && sOut?.traits.bent && !nd.gap && isRot(inSig)) { // 비스듬히 놓인 모터: 축은 모터가 그린다
      nd.spinsIn.push(shaftAt(nd.to, -0.1, cur?.m.nose ?? 0.2, inSig.axis));
      if (cur && cur.m.nose === undefined) { const s = nd.spinsIn.pop()!; s.parent!.removeFromParent(); }
    } else if (isRot(sOut) && prev) {
      const both = !!cur && !nd.gap && isRot(inSig);
      const len = nd.axis === 'v' ? nd.to.y - nd.at.y : nd.to.z - nd.at.z;
      const tail = prev.m === this.cells[0]?.m ? 0 : 0.3;
      const s = shaftAt(nd.at, -tail, both ? len + (cur!.m.nose ?? 0.2) : 0.34, nd.axis);
      nd.spins.push(s);
      if (i > 0 && !prev.m.ownShaft) this.support(nd.at, nd.axis, tail);
      if (nd.gap && isRot(inSig)) nd.spinsIn.push(shaftAt(nd.to, -0.32, cur?.m.nose ?? 0.2, inSig.axis));
    } else if (cur && isRot(inSig)) { // 앞 칸이 비었거나 종류가 다를 때: 이 모형의 축만
      nd.spinsIn.push(shaftAt(nd.to, -0.32, cur.m.nose ?? 0.2, inSig.axis));
      if (!cur.m.ownShaft) this.support(nd.to, inSig.axis, 0.3);
    }
    if (nd.lead && cur) { // 줄 끝을 다음 모형의 막대 끝에 묶는다
      nd.rope = new Rope();
      nd.knot = grp(g, nd.to.x - cur.over, nd.to.y + cur.tip[0], nd.to.z + cur.tip[1]);
      nd.knot.add(T('x', 0.02, 0.055, 0.05, M.brass(), 0.01), S(0.05, M.rope(), -0.03));
      g.add(nd.rope.group);
    }
    if (isRod(sOut) && prev) {
      if (!prev.m.ropeOut && (nd.gap || !cur?.m.ropeIn)) { // 막대끼리는 이음쇠로
        const b = grp(g, nd.at.x, nd.at.y, nd.at.z);
        // 이음쇠는 막대보다 조금만 굵게: 행정만큼 오가며 이웃 모형의 안내 구멍을 지나가도 파고들지 않는다
        if (nd.axis === 'v') b.add(T('y', 0.05, 0.074, 0.16, M.brass()), C('z', 0.024, 0.19, M.steelD())); // 세로로 오르내리는 막대
        else b.add(T('x', 0.05, 0.074, 0.16, M.brass()), C('y', 0.024, 0.19, M.steelD()));
        nd.bead = b;
      }
    } else if (sOut && prev && !isRot(sOut)) g.add(put3(flange('x', 0.13, 0, 0), nd.at));
    if (nd.gap) {
      const q = grp(g, (nd.at.x + nd.to.x) / 2, Math.max(nd.at.y, nd.to.y) + 0.05, Math.max(nd.at.z, nd.to.z) + 0.2);
      for (const a of [1, -1]) { const b = B(0.42, 0.09, 0.06, M.red()); b.rotation.z = (a * Math.PI) / 4; q.add(b); }
    }
  }
  /** 축 받침: 가로축은 뒤쪽 기둥, 세로축은 바닥까지 내려가는 축과 발받침. 높이는 ground() 에서 정한다 */
  private supports: { at: THREE.Vector3; axis: 'h' | 'v'; tail: number }[] = [];
  private support(at: THREE.Vector3, axis: 'h' | 'v', tail: number): void { this.supports.push({ at: at.clone(), axis, tail }); }

  private ground(): void {
    const g = this.deco;
    const Y = this.bench;
    this.feet.makeEmpty();
    for (const s of this.supports) {
      const H = s.at.y + Y;
      if (s.axis === 'h') g.add(put3(post(H), V(s.at.x, s.at.y, s.at.z - s.tail - 0.08)));
      else g.add(C('y', 0.055, H - s.tail, M.steel(), s.at.x, s.at.y - s.tail - (H - s.tail) / 2, s.at.z), C('y', 0.2, 0.1, M.iron(), s.at.x, -Y + 0.05, s.at.z), C('y', 0.11, 0.24, M.steelD(), s.at.x, -Y + 0.12, s.at.z));
    }
    this.supports = [];
    const all = new THREE.Box3();
    for (const c of this.cells) {
      if (!c) continue;
      const p = c.root.position;
      const b = c.box.clone().translate(p);
      all.union(b);
      const lift = Y + p.y - (c.m.floor ?? 1e9);
      const x0 = p.x + c.box.min.x; const x1 = p.x + c.box.max.x; const z0 = p.z + c.box.min.z; const z1 = p.z + c.box.max.z;
      const plinth = new THREE.Box3(V(x0 + 0.02, -Y + 0.02, z0 + 0.02), V(x1 - 0.02, -Y + lift - 0.02, z1 - 0.02));
      const shelf = this.raised.has(c) && lift > 0.3 && this.blocked(plinth, c) && !this.blocked(plinth.clone().setFromCenterAndSize(V((x0 + x1) / 2, -Y + lift - 0.04, (z0 + z1) / 2), V(x1 - x0 - 0.04, 0.06, z1 - z0 - 0.04)), c);
      if (shelf) {
        // 아래에 다른 모형이 놓여 있으면 통나무 받침 대신 선반과 다리로 받친다
        g.add(B(x1 - x0, 0.08, z1 - z0, M.woodL(), (x0 + x1) / 2, -Y + lift - 0.04, (z0 + z1) / 2));
        for (const a of [-1, 1]) for (const b of [-1, 1]) this.leg(a < 0 ? x0 + 0.1 : x1 - 0.1, -Y + lift - 0.08, b < 0 ? z0 + 0.1 : z1 - 0.1, 0.14, c, a, b);
      } else if (c.m.floor !== undefined && lift > 0.02) {
        // 통나무 받침이 뒤쪽 이웃(큰 기어 따위)을 파고들면 그만큼 뒤를 잘라 낸다
        let zb = z0;
        if (this.blocked(plinth, c)) { for (let t = 1; t <= 12 && z0 + t * 0.08 < z0 + (z1 - z0) * 0.45; t++) { plinth.min.z = z0 + t * 0.08 + 0.02; if (!this.blocked(plinth, c)) { zb = z0 + t * 0.08; break; } } }
        g.add(B(x1 - x0, lift, z1 - zb, M.woodD(), (x0 + x1) / 2, -Y + lift / 2, (zb + z1) / 2));
      }
      for (const [lx, ly, lz, kind, w] of c.stands) {
        const { x, y, z } = this.local(c, [lx, ly, lz]);
        const k = c.turned ? 'leg' : kind;
        const H = p.y + y + Y - (shelf ? lift : 0);
        if (H < 0.05) continue;
        if (k === 'post') g.add(put3(post(H), V(p.x + x, p.y + y, p.z + z)));
        else if (shelf) g.add(B(w, H, w, M.iron(), p.x + x, p.y + y - H / 2, p.z + z));
        else this.leg(p.x + x, p.y + y, p.z + z, w, c, x < (c.box.min.x + c.box.max.x) / 2 ? -1 : 1, z < (c.box.min.z + c.box.max.z) / 2 ? -1 : 1);
      }
    }
    for (const h of this.hits) all.union(boxOf(h.mesh, this.stage));
    // 비켜 세운 다리의 발도 작업대 위에 있어야 한다. 오른쪽 끝은 왕복하는 부하(톱 등)가 나가는 만큼 더 둔다.
    const ft = this.feet;
    const x0 = Math.min(all.min.x - 0.3, ft.isEmpty() ? 1e9 : ft.min.x - 0.1);
    const x1 = Math.max(all.max.x + 0.42, ft.isEmpty() ? -1e9 : ft.max.x + 0.1);
    const z0 = Math.min(Math.min(all.min.z, -0.6) - 0.25, ft.isEmpty() ? 1e9 : ft.min.z - 0.1);
    const z1 = Math.max(Math.max(all.max.z, 0.6) + 0.25, ft.isEmpty() ? -1e9 : ft.max.z + 0.1);
    // 작업대
    const w = x1 - x0;
    const dz = z1 - z0;
    g.add(B(w, 0.14, dz, M.woodL(), (x0 + x1) / 2, -Y - 0.07, (z0 + z1) / 2), B(w - 0.3, 0.16, dz - 0.3, M.woodD(), (x0 + x1) / 2, -Y - 0.2, (z0 + z1) / 2));
    for (const x of [x0 + 0.3, x1 - 0.3]) for (const z of [z0 + 0.25, z1 - 0.25]) g.add(B(0.2, 0.75, 0.2, M.woodD(), x, -Y - 0.6, z));
    this.stage.position.set(-(x0 + x1) / 2, Y + 1, -(z0 + z1) / 2);
  }

  private measure(): void {
    this.group.updateMatrixWorld(true);
    this.focus = [];
    this.boxes = [];
    const o = this.stage.position;
    const add = (b: THREE.Box3): void => { for (let k = 0; k < 8; k++) this.focus.push(V(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z)); };
    let g = 0;
    this.cells.forEach((c) => {
      const b = c ? c.box.clone().translate(c.root.position) : boxOf(this.hits[g++]!.mesh, this.stage);
      b.translate(o);
      if (c) b.min.y = Math.max(b.min.y, 1);
      this.boxes.push(b);
      const f = b.clone();
      f.min.y = 1;
      add(f);
    });
    this.nodes.forEach((nd, i) => { nd.top = Math.max(0.45, i > 0 && this.cells[i] ? Math.min(1.7, this.nearTop(this.cells[i]!, nd.at)) : 0, this.cells[i + 1] ? Math.min(1.7, this.nearTop(this.cells[i + 1]!, nd.at)) : 0); });
    const b = new THREE.Box3().setFromPoints(this.focus);
    this.sizeKey = [b.min, b.max].map((p) => p.toArray().map((q) => q.toFixed(1)).join()).join();
  }
  /** 마지막 이음이 가로축 회전인지(부하가 앞으로 쌓인다) */
  get stacked(): boolean { const q = this.G.needOf(this.level); return [q.kind].flat()[0] === 'rot' && q.axis === 'h'; }
  get length(): number { const b = this.boxes; return b[b.length - 1]!.max.x - b[0]!.min.x; }
  /** 장면의 크기가 달라졌는지 화면 쪽에서 비교할 값 */
  get size(): string { return this.sizeKey; }
  /** 노드 자리 위로 모형이 얼마나 솟아 있는지 */
  private nearTop(c: Placed, at: THREE.Vector3): number {
    let top = 0;
    const o = c.root.position;
    c.root.updateMatrixWorld(true);
    c.root.traverse((q) => {
      const m = q as THREE.Mesh;
      if (!m.isMesh || (q as THREE.InstancedMesh).isInstancedMesh) return;
      const b = boxOf(m, c.root).translate(o);
      if (b.min.x < at.x + 0.35 && b.max.x > at.x - 0.35) top = Math.max(top, b.max.y - at.y);
    });
    return top;
  }

  private ghost(slot: string, at: THREE.Vector3): void {
    const q = grp(this.deco, at.x + SLOT_W / 2, at.y, at.z);
    const geo = new THREE.BoxGeometry(SLOT_W - 0.3, 1.5, 0.5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.25, depthWrite: false });
    const box = new THREE.Mesh(geo, mat);
    q.add(box, new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xff7a1a })), question());
    this.hits.push({ slot, mesh: box });
    this.ghosts.push({ slot, mat, hot: this.hot.all || this.hot.slot === slot });
  }

  // ───── 밖에서 쓰는 것 ─────
  partId(i: number): string | null { return partAt(this.level, this.assign, i); }
  setAssignment(a: Assignment): void {
    const next = { ...a };
    const same = this.level.chain.every((c) => !c.slot || (next[c.slot] ?? null) === (this.assign[c.slot] ?? null));
    this.assign = next;
    if (same) return; // 바뀐 것이 없으면 돌고 있는 기계도 그대로 둔다
    this.clearRun();
    this.layout();
    // 채운 칸도 눌러 뺄 수 있게 한다
    this.hits = this.hits.filter((h) => !h.mesh.userData.filled);
    this.level.chain.forEach((c, i) => {
      if (!c.slot || !next[c.slot]) return;
      const cell = this.cells[i + 1]!;
      cell.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) { m.userData.filled = true; this.hits.push({ slot: c.slot!, mesh: m }); } });
    });
  }
  highlight(slot: string | null, all: boolean): void { this.hot = { slot, all }; for (const g of this.ghosts) g.hot = all || g.slot === slot; }
  get running(): boolean { return this.runner !== null; }

  start(sim: SimResult): void {
    this.clearRun();
    for (const c of this.cells) if (c) for (const k of Object.keys(c.mem)) delete c.mem[k];
    this.runner = new Runner(this.G, this.level, this.assign, sim);
    for (let i = 0; i <= this.runner.upto; i++) {
      const s = sim.signals[i]!;
      if (!isRot(s)) continue;
      const a = turnArrow(0.3, s.dir < 0);
      const nd = this.nodes[i]!;
      const hold = grp(this.stage, nd.to.x, nd.to.y, nd.to.z);
      if (nd.gap) hold.position.copy(nd.at);
      if (nd.axis === 'v') { hold.rotation.x = SPIN_V; a.position.z = 0.3; } else a.position.z = nd.gap ? 0.4 : 0.34;
      hold.add(a);
      this.arrows.push(hold);
    }
    this.pose(0);
  }
  private clearRun(): void {
    this.runner = null;
    for (const a of this.arrows) { this.stage.remove(a); disposeTree(a); }
    this.arrows = [];
  }
  stop(): void { this.clearRun(); this.idle(); }

  private idle(): void {
    for (const c of this.cells) if (c) for (const k of Object.keys(c.mem)) delete c.mem[k];
    this.cells.forEach((c, i) => c?.m.update(0, this.idleState(i, c)));
    this.nodes.forEach((nd, i) => this.poseNode(nd, this.rest[i]?.x ?? 0, nd.gap ? 0 : this.rest[i]?.x ?? 0));
  }
  private idleState(i: number, c: Placed): State {
    const z: Pos = { x: 0, phase: 0 };
    const bad = i > 0 && this.nodes[i - 1]!.gap;
    const a = i === 0 ? this.rest[0]! : bad ? z : this.rest[i - 1] ?? z;
    const b = this.rest[i] ?? z;
    const rec = i === this.n + 1 && this.loadSig.kind === 'recip';
    return { in: a.x, out: b.x, phase: a.phase, outPhase: b.phase, dt: 0, mem: c.mem, p: 0, lo: rec ? -28 : 0, hi: rec ? 28 : 0, mode: 'idle', ok: false, show: '' };
  }
  private get loadSig(): Signal { return this.outs[this.n] ?? this.ins[this.n - 1]!; }

  private poseNode(nd: Node, x: number, xin: number): void {
    for (const s of nd.spins) s.rotation.z = -x;
    for (const s of nd.spinsIn) s.rotation.z = -xin;
    if (nd.bead) { if (nd.axis === 'v') nd.bead.position.y = nd.at.y + x * U; else nd.bead.position.x = nd.at.x + x * U; }
    if (nd.rope && nd.knot) {
      const tip = Math.max(nd.at.x + 0.02, nd.knot.position.x = nd.to.x - (nd.over ?? 0) + x * U);
      nd.rope.set([nd.at, V(tip, nd.knot.position.y, nd.knot.position.z)], x * U);
    }
  }

  private pose(dt: number): void {
    const r = this.runner!;
    const t = r.t;
    this.cells.forEach((c, i) => {
      if (!c) return;
      const s = r.state(i, dt, c.mem, i === this.n + 1 && this.loadSig.kind === 'recip', this.rest);
      c.m.update(t, s);
      const bad = !r.sim.ok && r.sim.failAt === i - 1 && !r.sim.mismatch && i > 0; // 막힌 곳은 덜덜 떤다
      const a = bad && ((r.sim.show === 'fast') || ((r.sim.show === 'jam' || r.sim.show === 'weak') && t < 2.6)) ? 0.022 : 0;
      c.root.position.x = this.nodes[i - 1] && i > 0 ? this.nodes[i - 1]!.to.x + a * Math.sin(t * 47) : c.root.position.x;
      c.m.group.position.y = a && r.sim.show === 'fast' ? a * Math.cos(t * 41) : 0;
    });
    this.nodes.forEach((nd, i) => {
      const x = (i <= r.upto ? r.pos[i] : this.rest[i])?.x ?? 0;
      this.poseNode(nd, x, nd.gap ? 0 : x);
    });
  }

  update(dt: number): void {
    this.pulse += dt;
    for (const g of this.ghosts) g.mat.opacity = (g.hot ? 0.42 : 0.22) + 0.1 * Math.sin(this.pulse * 3.5);
    if (!this.runner) return;
    this.runner.step(dt);
    this.pose(dt);
  }

  // ───── 화면 표시를 붙일 자리(월드) ─────
  nodeAnchor(i: number, out: THREE.Vector3): THREE.Vector3 {
    const nd = this.nodes[i]!;
    out.set((nd.at.x + nd.to.x) / 2, nd.at.y + nd.top + 0.16, nd.to.z);
    return this.stage.localToWorld(out);
  }
  slotAnchor(i: number, out: THREE.Vector3): THREE.Vector3 {
    const b = this.boxes[i + 1]!;
    return out.set((b.min.x + b.max.x) / 2, 1.02, b.max.z + 0.15);
  }
  failAnchor(i: number, out: THREE.Vector3): THREE.Vector3 {
    const nd = this.nodes[i]!;
    if (nd.gap) { out.copy(nd.at).add(nd.to).multiplyScalar(0.5); out.y += 0.55; return this.stage.localToWorld(out); }
    const b = this.boxes[i + 1]!;
    return b.getCenter(out).setZ(b.max.z);
  }

  /** 개발용 점검 값 */
  debug(): Record<string, unknown> {
    return { t: this.runner?.t, pos: this.runner?.pos.map((p) => +p.x.toFixed(2)), upto: this.runner?.upto, rest: this.rest.map((p) => +p.x.toFixed(2)), gaps: this.nodes.map((q) => q.gap), bench: this.bench };
  }
  dispose(): void {
    for (const c of this.cache.values()) disposeTree(c.root);
    this.cache.clear();
    disposeTree(this.group);
    this.group.removeFromParent();
  }
}

const put3 = <T extends THREE.Object3D>(o: T, p: THREE.Vector3): T => { o.position.copy(p); return o; };

/** 축(y=0)에서 바닥(y=-H)까지 받치는 기둥 */
function post(H: number): THREE.Group {
  const g = grp();
  g.add(T('z', 0.056, 0.13, 0.16, M.iron()));
  if (H > 0.16) g.add(B(0.15, H - 0.1, 0.13, M.iron(), 0, -0.1 - (H - 0.1) / 2), B(0.46, 0.08, 0.26, M.iron(), 0, -H + 0.04));
  return g;
}

function boxOf(o: THREE.Object3D, rel?: THREE.Object3D): THREE.Box3 {
  const b = new THREE.Box3();
  (rel ?? o).updateMatrixWorld(true);
  const inv = (rel ?? o).matrixWorld.clone().invert();
  const one = new THREE.Box3();
  o.traverse((q) => {
    const m = q as THREE.Mesh;
    if (!m.isMesh || (q as THREE.InstancedMesh).isInstancedMesh || !m.visible || q.userData.noBox) return;
    m.geometry.computeBoundingBox();
    b.union(one.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
  });
  return b;
}

function question(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.font = 'bold 110px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 12;
  x.strokeStyle = '#fff';
  x.fillStyle = '#e8660a';
  x.strokeText('?', 64, 70);
  x.fillText('?', 64, 70);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false });
  sm.userData.ownMap = true;
  const s = new THREE.Sprite(sm);
  s.scale.setScalar(0.9);
  return s;
}
