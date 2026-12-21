// 에어로켓 — 3D 로켓(몸통·테이프·머리·추·날개·무게중심/공력중심 표지)과 만들기 단계용 작업대.
// 로켓 도형은 cm 단위로 만들고 바깥 묶음(root)의 크기로 줄인다. root 원점 = 무게중심, +x = 머리 쪽.
// 값이 바뀌면 도형만 다시 만들고(이전 도형 dispose) 재질은 끝날 때 한 번에 정리한다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { K } from './data';
import { clayFill, finGeom, noseRadius } from './physics';
import type { Design, Statics } from './types';

export type RocketPart = 'nose' | 'body' | 'tape' | 'fins' | 'clay' | 'markers';

const D2R = Math.PI / 180;
const R = K.d / 2; // 몸통 반지름 cm
/** 설계 화면에서 몸통 축이 받침 밑판(작업대 윗면)보다 높은 거리 cm — 아래로 뻗은 날개가 작업대에 닿지 않게 */
export const STAND_H = 10.5;

function disposeTree(o: THREE.Object3D, mats = true): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (mats && m.material) {
      const mm = m.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
      else mm.dispose();
    }
  });
}

export class RocketModel {
  /** 무게중심이 원점 — 비행 때 이 묶음을 옮기고 돌린다 */
  readonly root = new THREE.Group();
  /** 머리 끝 = x 0 인 로켓 좌표를 무게중심 원점으로 옮긴 묶음 */
  private readonly inner = new THREE.Group();
  private readonly parts = new THREE.Group();
  readonly markers = new THREE.Group();

  private readonly mat = {
    film: new THREE.MeshPhysicalMaterial({ color: 0x7fc3f0, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.6 }),
    liner: new THREE.MeshStandardMaterial({ color: 0xf0dfb0, roughness: 0.9, side: THREE.DoubleSide }),
    tape: new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.55 }),
    nose: new THREE.MeshPhysicalMaterial({ color: 0xffb36b, roughness: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.5 }),
    noseFlat: new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.55, side: THREE.DoubleSide }),
    clay: new THREE.MeshStandardMaterial({ color: 0xc0663c, roughness: 0.85 }),
    fin: {
      ohp: new THREE.MeshPhysicalMaterial({ color: 0x8fd0ff, roughness: 0.15, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
      paper: new THREE.MeshStandardMaterial({ color: 0xf2b134, roughness: 0.85, side: THREE.DoubleSide }),
      foam: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.95 })
    } as Record<Design['finMat'], THREE.MeshStandardMaterial>,
    cg: new THREE.MeshBasicMaterial({ color: 0x2f6fe4, depthTest: false, transparent: true }),
    cp: new THREE.MeshBasicMaterial({ color: 0xe0413a, depthTest: false, transparent: true }),
    ring: new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }),
    rule: new THREE.LineBasicMaterial({ color: 0x334155, depthTest: false, transparent: true }),
    stand: new THREE.MeshStandardMaterial({ color: 0x2f6fe4, roughness: 0.5 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
  };
  private readonly emis = new Map<THREE.Material, number>();

  private design: Design | null = null;
  private st: Statics | null = null;
  private finMeshes: THREE.Mesh[] = [];
  private stand: THREE.Group | null = null;
  private cgDot: THREE.Mesh | null = null;
  private cpDot: THREE.Mesh | null = null;
  private visibleParts: Record<RocketPart, boolean> = { nose: true, body: true, tape: true, fins: true, clay: true, markers: true };
  /** 만들기 2단계: 필름이 말려 들어가는 정도(0~1) */
  private wrapK = 2;
  private filmMesh: THREE.Mesh | null = null;
  private linerMesh: THREE.Mesh | null = null;
  /** 감기는 중인 필름·이면지의 끝 가장자리(진한 선) */
  private wrapEdge: THREE.Mesh | null = null;

  constructor() {
    this.root.name = 'airRocket';
    this.root.add(this.inner);
    this.inner.add(this.parts, this.markers);
    this.markers.renderOrder = 10;
  }

  get statics(): Statics | null {
    return this.st;
  }

  /** 설계가 바뀌면 도형을 다시 만든다 */
  build(d: Design, s: Statics): void {
    this.design = d;
    this.st = s;
    disposeTree(this.parts, false);
    this.parts.clear();
    disposeTree(this.markers, false);
    this.markers.clear();
    this.finMeshes = [];
    this.inner.position.x = s.cg; // 머리 끝(x=0)이 +cg 에 오도록 — 무게중심이 원점
    const L = s.noseLen;
    const B = d.bodyLen;
    const xFrontBody = -L; // 몸통 앞(머리 밑면)

    // ── 몸통: 이면지(안) + OHP 필름(밖, 반투명) ──
    const liner = new THREE.CylinderGeometry(R - 0.06, R - 0.06, B, 40, 1, true);
    liner.rotateZ(Math.PI / 2);
    liner.translate(xFrontBody - B / 2, 0, 0);
    const linerM = new THREE.Mesh(liner, this.mat.liner);
    linerM.userData.part = 'body';
    linerM.castShadow = true;
    this.linerMesh = linerM;
    const film = new THREE.CylinderGeometry(R, R, B, 40, 1, true);
    film.rotateZ(Math.PI / 2);
    film.translate(xFrontBody - B / 2, 0, 0);
    const filmM = new THREE.Mesh(film, this.mat.film);
    filmM.userData.part = 'body';
    filmM.renderOrder = 2;
    this.filmMesh = filmM;
    this.parts.add(linerM, filmM);
    // 감기 가장자리 선(몸통 길이만큼, 감기는 동안만 보인다)
    const eg = new THREE.BoxGeometry(B, 0.14, 0.14);
    eg.translate(xFrontBody - B / 2, 0, 0);
    const edgeM = new THREE.Mesh(eg, this.mat.edge);
    edgeM.userData.part = 'wrapEdge';
    edgeM.visible = false;
    this.wrapEdge = edgeM;
    this.parts.add(edgeM);

    // ── 전기테이프 띠(1.9 cm 폭) — 앞·뒤 끝과 사이사이. 필름보다 0.04 cm 밖 ──
    const bands: THREE.BufferGeometry[] = [];
    const tw = 1.9;
    const stations: number[] = [L + tw / 2 + 0.05, L + B - tw / 2 - 0.05];
    const nMid = Math.max(1, Math.round(B / 10) - 1);
    for (let k = 1; k <= nMid; k++) stations.push(L + (B * k) / (nMid + 1));
    for (const st of stations) {
      const g = new THREE.CylinderGeometry(R + 0.05, R + 0.05, tw, 32, 1, true);
      g.rotateZ(Math.PI / 2);
      g.translate(-st, 0, 0);
      bands.push(g);
    }
    const tapeG = mergeGeometries(bands);
    bands.forEach((g) => g.dispose());
    const tapeM = new THREE.Mesh(tapeG, this.mat.tape);
    tapeM.userData.part = 'tape';
    tapeM.castShadow = true;
    this.parts.add(tapeM);

    // ── 머리 ──
    if (d.nose === 'flat') {
      const cap = new THREE.CircleGeometry(R + 0.05, 32);
      cap.rotateY(Math.PI / 2);
      cap.translate(0.03, 0, 0); // 몸통 끝면과 겹치지 않게 조금 앞으로
      const capM = new THREE.Mesh(cap, this.mat.noseFlat);
      capM.userData.part = 'nose';
      this.parts.add(capM);
    } else {
      const pts: THREE.Vector2[] = [];
      const n = 24;
      for (let i = 0; i <= n; i++) {
        const u = (L * i) / n; // 끝에서 거리
        pts.push(new THREE.Vector2(Math.max(noseRadius(d.nose, L, u), i === 0 ? 0.001 : 0.02), L - u));
      }
      // 밑면 바로 뒤 겹침띠(몸통에 끼우는 부분)
      pts.push(new THREE.Vector2(R + 0.02, -0.6));
      const lathe = new THREE.LatheGeometry(pts, 40);
      lathe.rotateZ(-Math.PI / 2); // 회전축 y → +x
      lathe.translate(-L, 0, 0); // 끝이 x = 0
      const noseM = new THREE.Mesh(lathe, this.mat.nose);
      noseM.userData.part = 'nose';
      noseM.renderOrder = 3;
      noseM.castShadow = true;
      this.parts.add(noseM);
    }

    // ── 머리 추(클레이): 머리 끝부터 안쪽을 채운 덩어리(계산과 같은 모양) ──
    if (d.clay > 0) {
      const cf = clayFill(d);
      const Ln = d.nose === 'flat' ? 0 : L;
      const pts: THREE.Vector2[] = [];
      const n = 18;
      for (let i = 0; i <= n; i++) {
        const u = (cf.u * i) / n;
        const r = Math.max(0.001, (noseRadius(d.nose, Ln, Math.max(u, 0.02)) - 0.05) * 0.96);
        pts.push(new THREE.Vector2(i === 0 && Ln > 0 ? 0.001 : r, -u));
      }
      pts.push(new THREE.Vector2(0.001, -cf.u));
      const g = new THREE.LatheGeometry(pts, 24);
      g.rotateZ(-Math.PI / 2); // 축 y → +x (y = −u → x = −u)
      g.translate(d.nose === 'flat' ? -0.08 : 0, 0, 0);
      const cm = new THREE.Mesh(g, this.mat.clay);
      cm.userData.part = 'clay';
      cm.renderOrder = 1;
      this.parts.add(cm);
    }

    // ── 날개 ──
    if (d.finN > 0) {
      const fg = finGeom(d);
      const thick = Math.max(K.finThick[d.finMat], 0.06);
      const xLe = -s.finLe;
      const shape = new THREE.Shape();
      shape.moveTo(xLe, 0);
      shape.lineTo(xLe - fg.cr, 0);
      shape.lineTo(xLe - fg.m - fg.ct, fg.s);
      if (fg.ct > 0.01) shape.lineTo(xLe - fg.m, fg.s);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
      geo.translate(0, R - 0.04, -thick / 2);
      // 비뚤어짐: 날개 자신의 반지름 방향 축으로 돌린다
      const xc = xLe - fg.cx;
      geo.translate(-xc, 0, 0);
      geo.rotateY(d.finCant * D2R);
      geo.translate(xc, 0, 0);
      for (let i = 0; i < d.finN; i++) {
        const m = new THREE.Mesh(i === 0 ? geo : geo, this.mat.fin[d.finMat]);
        m.rotation.x = (i * 2 * Math.PI) / d.finN; // 첫 날개는 위(옆에서 모양이 다 보인다)
        m.userData.part = 'fins';
        m.castShadow = true;
        m.renderOrder = 2;
        this.parts.add(m);
        this.finMeshes.push(m);
      }
    }

    // ── 무게중심·공력중심 표지(몸통 앞면 위, 늘 보이게) + 둘 사이 자 ──
    const zf = R + 0.35;
    const dot = (mat: THREE.Material, x: number, r: number): THREE.Mesh => {
      const g = new THREE.SphereGeometry(r, 20, 14);
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, 0, zf);
      m.renderOrder = 12;
      return m;
    };
    const ring = (x: number): THREE.Mesh => {
      const g = new THREE.TorusGeometry(0.78, 0.16, 10, 28);
      const m = new THREE.Mesh(g, this.mat.ring);
      m.position.set(x, 0, zf);
      m.renderOrder = 11;
      return m;
    };
    const xcg = -s.cg;
    const xcp = -s.cp;
    this.cgDot = dot(this.mat.cg, xcg, 0.62);
    this.cpDot = dot(this.mat.cp, xcp, 0.62);
    this.markers.add(ring(xcg), ring(xcp), this.cgDot, this.cpDot);
    // 자: 몸통 아래 — 두 점을 잇는 선과 끝 눈금
    const yR = -R - 2.2;
    const lp: number[] = [xcg, yR, zf, xcp, yR, zf, xcg, yR - 0.7, zf, xcg, yR + 0.7, zf, xcp, yR - 0.7, zf, xcp, yR + 0.7, zf];
    lp.push(xcg, yR + 0.7, zf, xcg, -R, zf, xcp, yR + 0.7, zf, xcp, -R, zf);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    const lines = new THREE.LineSegments(lg, this.mat.rule);
    lines.renderOrder = 12;
    this.markers.add(lines);
    // 무게중심 받침 삼각형(설계 화면의 받침대를 겸한다)
    this.buildStand(xcg);

    this.applyVisibility();
    this.setWrap(this.wrapK);
  }

  private buildStand(xcg: number): void {
    const g = new THREE.Group();
    const tri = new THREE.ConeGeometry(1.1, 2.2, 3);
    tri.rotateY(Math.PI / 6); // 한 모서리가 앞을 보게
    tri.translate(0, -R - 1.1 - 0.02, 0);
    const triM = new THREE.Mesh(tri, this.mat.stand);
    triM.castShadow = true;
    // 받침 기둥(작업대까지) + 밑판
    const postLen = STAND_H - (R + 2.2);
    const post = new THREE.CylinderGeometry(0.28, 0.28, postLen, 12);
    post.translate(0, -R - 2.2 - postLen / 2, 0);
    const foot = new THREE.CylinderGeometry(2.2, 2.4, 0.5, 24);
    foot.translate(0, -STAND_H + 0.25, 0);
    const postM = new THREE.Mesh(mergeGeometries([post, foot]), this.mat.stand);
    post.dispose();
    foot.dispose();
    postM.castShadow = true;
    g.add(triM, postM);
    g.position.x = xcg;
    this.stand = g;
    this.markers.add(g);
  }

  /** 받침 삼각형(설계 화면에서만) */
  setStandVisible(on: boolean): void {
    if (this.stand) this.stand.visible = on;
  }

  /** 부품별 보이기(만들기 단계) */
  setParts(p: Partial<Record<RocketPart, boolean>>): void {
    Object.assign(this.visibleParts, p);
    this.applyVisibility();
  }

  private applyVisibility(): void {
    const v = this.visibleParts;
    for (const c of this.parts.children) {
      if (c.userData.part === 'wrapEdge') continue; // 감기 선은 setWrap 이 정한다
      const part = c.userData.part as RocketPart;
      c.visible = v[part] ?? true;
    }
    this.markers.visible = v.markers;
  }

  /** 몸통 감기(만들기 2단계): k 0~1 이면지가 감기고, 1~2 그 위에 필름이 감긴다. 2 이상 = 다 감김 */
  setWrap(k: number): void {
    this.wrapK = k;
    const part = (mesh: THREE.Mesh | null, t: number): void => {
      if (!mesh) return;
      const g = mesh.geometry as THREE.BufferGeometry;
      const segs = Math.round(40 * Math.min(1, Math.max(0, t)));
      g.setDrawRange(0, t >= 1 ? Infinity : segs * 6);
    };
    part(this.linerMesh, k);
    part(this.filmMesh, k - 1);
    // 감기는 동안: 필름을 더 진하게, 감기는 끝에 진한 가장자리 선
    const film = this.mat.film;
    const filmWrapping = k > 1 && k < 2;
    film.opacity = filmWrapping ? 0.82 : 0.45;
    film.color.set(filmWrapping ? 0x4fa8e8 : 0x7fc3f0);
    const e = this.wrapEdge;
    if (e) {
      const wrapping = k > 0 && k < 2;
      e.visible = wrapping && this.visibleParts.body;
      if (wrapping) {
        const t = k < 1 ? k : k - 1;
        const th = 2 * Math.PI * Math.round(40 * t) / 40;
        const rr = k < 1 ? R - 0.02 : R + 0.07;
        // 원통 둘레 각 θ 의 점: y = r·sinθ, z = r·cosθ(앞에서 시작해 위로 감긴다)
        e.position.set(0, rr * Math.sin(th), rr * Math.cos(th));
        (e.material as THREE.MeshStandardMaterial).color.set(k < 1 ? 0xb45309 : 0x1d4ed8);
      }
    }
  }

  /** 강조(만들기 단계에서 다루는 부품) */
  setFocus(parts: RocketPart[] | null): void {
    const want = new Set(parts ?? []);
    const matsOf = (p: RocketPart): THREE.Material[] => {
      switch (p) {
        case 'nose':
          return [this.mat.nose, this.mat.noseFlat];
        case 'body':
          return [this.mat.film, this.mat.liner];
        case 'tape':
          return [this.mat.tape];
        case 'fins':
          return Object.values(this.mat.fin);
        case 'clay':
          return [this.mat.clay];
        default:
          return [];
      }
    };
    // 검은 테이프·흰 이면지는 색을 입히면 다른 재료처럼 보여 강조하지 않는다(이름표가 대신 강조)
    const all: RocketPart[] = ['nose', 'fins', 'clay'];
    for (const p of all) {
      for (const m of matsOf(p)) {
        const sm = m as THREE.MeshStandardMaterial;
        if (!sm.emissive) continue;
        sm.emissive.set(want.has(p) ? 0xff9a2e : 0x000000);
        sm.emissiveIntensity = want.has(p) ? 0.35 : 0;
      }
    }
    void this.emis;
  }

  /** 이름표 자리(로켓 좌표 → root 지역 좌표). 없으면 null */
  anchor(key: 'nose' | 'body' | 'fins' | 'cg' | 'cp' | 'rule' | 'clay', out: THREE.Vector3): boolean {
    const s = this.st;
    const d = this.design;
    if (!s || !d) return false;
    const L = s.noseLen;
    switch (key) {
      case 'nose':
        if (!this.visibleParts.nose) return false;
        out.set(-Math.max(L * 0.45, 0.2), R * 0.6, 0);
        break;
      case 'body':
        if (!this.visibleParts.body) return false;
        out.set(-(L + d.bodyLen * 0.42), R, 0);
        break;
      case 'fins': {
        if (!this.visibleParts.fins || d.finN === 0) return false;
        const fg = finGeom(d);
        out.set(-(s.finLe + fg.m + Math.max(fg.ct, 0.5) / 2), R + fg.s * 0.9, 0);
        break;
      }
      case 'clay': {
        const c = s.parts.find((p) => p.key === 'clay');
        if (!c || !this.visibleParts.clay) return false;
        out.set(-c.x, 0, 0);
        break;
      }
      case 'cg':
        if (!this.markers.visible) return false;
        out.set(-s.cg, 0, R + 0.35);
        break;
      case 'cp':
        if (!this.markers.visible) return false;
        out.set(-s.cp, 0, R + 0.35);
        break;
      default:
        if (!this.markers.visible) return false;
        out.set(-(s.cg + s.cp) / 2, -R - 2.2, R + 0.35);
    }
    out.x += s.cg;
    this.root.updateWorldMatrix(true, false);
    out.applyMatrix4(this.root.matrixWorld);
    return true;
  }

  /** 머리 끝에서 cm 떨어진 몸통 축 위 점의 root 지역 좌표(무게중심 원점) */
  stationX(cm: number): number {
    return (this.st?.cg ?? 0) - cm;
  }

  dispose(): void {
    disposeTree(this.parts, false);
    disposeTree(this.markers, false);
    for (const m of Object.values(this.mat)) {
      if (m instanceof THREE.Material) m.dispose();
      else Object.values(m as Record<string, THREE.Material>).forEach((x) => x.dispose());
    }
    this.root.removeFromParent();
  }
}

// ───────────────────────── 만들기 작업대(준비물·감기·뽑아 보기·부채꼴) ─────────────────────────

export class Bench {
  readonly root = new THREE.Group();
  /** 작업대 위 물건(준비물 단계) */
  readonly supplies = new THREE.Group();
  /** 발사관(감기·테이프 단계) */
  readonly tube: THREE.Mesh;
  /** 머리 부채꼴 */
  readonly sector: THREE.Mesh;
  /** 발사관 뒤 끝을 물리는 나무 받침 */
  readonly block: THREE.Mesh;
  /** 무게중심 찾기 받침(손가락 대신 세모 받침) */
  readonly finger: THREE.Mesh;
  private readonly mats: THREE.Material[] = [];

  constructor() {
    this.root.name = 'rocketBench';
    const m = <T extends THREE.Material>(x: T): T => {
      this.mats.push(x);
      return x;
    };
    const wood = m(new THREE.MeshStandardMaterial({ color: 0xc89b6a, roughness: 0.75 }));
    const legM = m(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.6, metalness: 0.3 }));
    // 작업대(단위: m — 로켓은 0.06 배로 줄여 이 위에 놓는다)
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.8), wood);
    top.position.y = 0.76;
    top.receiveShadow = true;
    top.castShadow = true;
    this.root.add(top);
    const legs = new THREE.BoxGeometry(0.07, 0.72, 0.07);
    for (const [x, z] of [[-1.7, -0.8], [1.7, -0.8], [-1.7, 0.8], [1.7, 0.8]] as const) {
      const l = new THREE.Mesh(legs, legM);
      l.position.set(x, 0.36, z);
      this.root.add(l);
    }

    // 준비물
    const pvc = m(new THREE.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.4 }));
    const filmM = m(new THREE.MeshPhysicalMaterial({ color: 0xdff3ff, roughness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    const paperM = m(new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.95, side: THREE.DoubleSide }));
    const tapeM = m(new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.5 }));
    const redM = m(new THREE.MeshStandardMaterial({ color: 0xd9433b, roughness: 0.5 }));
    const steelM = m(new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.3, metalness: 0.9 }));
    const yTop = 0.8;
    const tubeR = (R - 0.1) * 0.06; // 발사관 반지름(26 mm 파이프를 0.06 배로 줄임, 몸통 안쪽 이면지보다 조금 가늘게)
    const sTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 1.8, 28), pvc);
    sTube.rotation.z = Math.PI / 2;
    sTube.position.set(-0.4, yTop + tubeR + 0.001, 0.55);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.9), paperM);
    paper.rotation.x = -Math.PI / 2;
    paper.position.set(-0.9, yTop + 0.003, -0.25);
    const film = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.9), filmM);
    film.rotation.x = -Math.PI / 2;
    film.rotation.z = 0.12;
    film.position.set(0.45, yTop + 0.006, -0.3);
    const tape = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 14, 36), tapeM);
    tape.rotation.x = -Math.PI / 2;
    tape.position.set(1.25, yTop + 0.06, 0.45);
    const sc = new THREE.Group();
    const blade = new THREE.BoxGeometry(0.42, 0.01, 0.04);
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(blade, steelM);
      b.position.set(0.2, 0, 0);
      const arm = new THREE.Group();
      arm.add(b);
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 20), redM);
      h.rotation.x = Math.PI / 2;
      h.position.set(-0.08, 0, 0);
      arm.add(h);
      arm.rotation.y = s * 0.16;
      sc.add(arm);
    }
    sc.position.set(0.55, yTop + 0.02, 0.5);
    sc.rotation.y = 0.5;
    this.supplies.add(sTube, paper, film, tape, sc);
    this.root.add(this.supplies);

    // 감기·테이프 단계용 발사관(로켓 몸통 안쪽에 들어가는 굵기, 0.06 배 줄임 기준)
    this.tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 2.4, 28), pvc);
    this.tube.rotation.z = Math.PI / 2;
    this.tube.castShadow = true;
    this.root.add(this.tube);

    // 발사관 뒤 끝 받침(위 끝이 발사관 축 높이)
    const bg = new THREE.BoxGeometry(0.16, 1, 0.26);
    bg.translate(0, 0.5, 0);
    this.block = new THREE.Mesh(bg, wood);
    this.block.castShadow = true;
    this.root.add(this.block);

    // 머리 부채꼴(펼친 필름)
    this.sector = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32, 0, 1.15), filmM);
    this.sector.rotation.x = -Math.PI / 2;
    this.sector.position.set(0.95, yTop + 0.004, 0.45);
    this.root.add(this.sector);

    // 무게중심 찾기 받침
    const fg = new THREE.ConeGeometry(0.07, 0.5, 3);
    fg.translate(0, 0.25, 0);
    this.finger = new THREE.Mesh(fg, m(new THREE.MeshStandardMaterial({ color: 0xf2c4a0, roughness: 0.7 })));
    this.finger.castShadow = true;
    this.root.add(this.finger);
  }

  dispose(): void {
    disposeTree(this.root, false);
    this.mats.forEach((x) => x.dispose());
    this.root.removeFromParent();
  }
}
