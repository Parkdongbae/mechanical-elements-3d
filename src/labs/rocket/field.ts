// 에어로켓 — 운동장(잔디·10 m 눈금선·숫자·나무·학교 건물·바람 깃발)과 발사대(받침·발사관·호스·공기통).
// 단위는 m. 발사 방향 = +x, 옆(날개 비뚤어짐) = +z. 그리기 호출을 줄이려 선·나무는 합치거나 인스턴스로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TrajPoint } from './types';

const D2R = Math.PI / 180;
export const PIVOT_H = 0.2; // 발사관 회전축 높이 m
export const TUBE_L = 0.3; // 발사관 길이 m
const TUBE_R = 0.0105; // 발사관 반지름 m(몸통 안쪽보다 조금 가늘게)

/** 발사대 — 단위 m. tube 묶음의 원점이 회전축, +x 방향으로 발사관이 뻗는다 */
export class Launcher {
  readonly root = new THREE.Group();
  readonly tubeG = new THREE.Group();
  private readonly mats: THREE.Material[] = [];
  private angle = 45;

  constructor() {
    this.root.name = 'rocketLauncher';
    const m = <T extends THREE.Material>(x: T): T => {
      this.mats.push(x);
      return x;
    };
    const metal = m(new THREE.MeshStandardMaterial({ color: 0x5b6573, roughness: 0.45, metalness: 0.6 }));
    const pvc = m(new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.35 }));
    const tankM = m(new THREE.MeshStandardMaterial({ color: 0x2e7bd6, roughness: 0.35, metalness: 0.2 }));
    const hoseM = m(new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.6 }));
    const gaugeM = m(new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 }));

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.2), metal);
    base.position.set(-0.04, 0.0125, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, PIVOT_H, 0.05), metal);
    post.position.set(0, PIVOT_H / 2 + 0.012, 0);
    post.castShadow = true;
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 16), metal);
    hinge.rotation.x = Math.PI / 2;
    hinge.position.set(0, PIVOT_H, 0);
    this.root.add(base, post, hinge);

    // 발사관(회전축에서 +x 로 30 cm) + 아래 이음 뭉치
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE_L, 24), pvc);
    tube.rotation.z = -Math.PI / 2;
    tube.position.x = TUBE_L / 2;
    tube.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R * 1.7, TUBE_R * 1.7, 0.05, 20), pvc);
    cap.rotation.z = -Math.PI / 2;
    cap.position.x = -0.02;
    this.tubeG.add(tube, cap);
    this.tubeG.position.set(0, PIVOT_H, 0);
    this.root.add(this.tubeG);

    // 공기통 + 압력계
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 24), tankM);
    tank.position.set(-0.3, 0.07, -0.2);
    tank.rotation.z = Math.PI / 2;
    tank.castShadow = true;
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20), gaugeM);
    gauge.position.set(-0.3, 0.15, -0.2);
    this.root.add(tank, gauge);

    // 호스(공기통 → 발사관 아래 이음)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.07, -0.2),
      new THREE.Vector3(-0.1, 0.03, -0.12),
      new THREE.Vector3(-0.1, 0.05, -0.02),
      new THREE.Vector3(-0.04, PIVOT_H - 0.01, 0)
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.009, 8, false), hoseM);
    hose.castShadow = true;
    this.root.add(hose);
    this.setAngle(45);
  }

  setAngle(deg: number): void {
    this.angle = deg;
    this.tubeG.rotation.z = deg * D2R;
  }

  /** 발사관 끝(로켓 머리 밑면이 닿는 곳)의 root 지역 좌표 */
  tipLocal(out: THREE.Vector3): THREE.Vector3 {
    const a = this.angle * D2R;
    return out.set(Math.cos(a) * TUBE_L, PIVOT_H + Math.sin(a) * TUBE_L, 0);
  }

  dispose(): void {
    this.root.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
    this.mats.forEach((x) => x.dispose());
    this.root.removeFromParent();
  }
}

function numberTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath();
  g.roundRect(8, 16, 240, 96, 24);
  g.fill();
  g.fillStyle = '#1f2937';
  g.font = 'bold 64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface TrailStyle {
  color: number;
  opacity: number;
}

/** 운동장 */
export class Field {
  readonly root = new THREE.Group();
  readonly launcher = new Launcher();
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private flagCloth: THREE.Mesh;
  private flagBase: Float32Array;
  private wind = 0;
  private trail: THREE.Line;
  private trailMax = 4000;
  private ghosts: THREE.Line[] = [];
  private ghostMat: THREE.LineBasicMaterial;
  private bestMat: THREE.LineBasicMaterial;
  private numbers: THREE.Sprite[] = [];

  constructor() {
    this.root.name = 'rocketField';
    const m = <T extends THREE.Material>(x: T): T => {
      this.mats.push(x);
      return x;
    };
    // 잔디
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 140), m(new THREE.MeshStandardMaterial({ color: 0x6aa84f, roughness: 0.95 })));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(55, 0, -10);
    grass.receiveShadow = true;
    this.root.add(grass);
    // 흙 발사 구역
    const pad = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), m(new THREE.MeshStandardMaterial({ color: 0xc8a87a, roughness: 1 })));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.004, 0);
    pad.receiveShadow = true;
    this.root.add(pad);

    // 10 m 마다 흰 선(합친 한 도형) + 가운데 진행선
    const lines: THREE.BufferGeometry[] = [];
    for (let x = 10; x <= 130; x += 10) {
      const g = new THREE.PlaneGeometry(0.12, 24);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0.008, 0);
      lines.push(g);
    }
    const mid = new THREE.PlaneGeometry(130, 0.06);
    mid.rotateX(-Math.PI / 2);
    mid.translate(65, 0.006, 0);
    lines.push(mid);
    const lineG = mergeGeometries(lines);
    lines.forEach((g) => g.dispose());
    const lineM = new THREE.Mesh(lineG, m(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })));
    lineM.receiveShadow = true;
    this.root.add(lineM);
    // 숫자(스프라이트)
    for (let x = 10; x <= 130; x += 10) {
      const t = numberTexture(`${x} m`);
      this.texs.push(t);
      // 화면에서 늘 같은 크기로 보이게(멀리서 봐도 읽힌다)
      const sm = m(new THREE.SpriteMaterial({ map: t, depthWrite: false, sizeAttenuation: false }));
      const s = new THREE.Sprite(sm);
      s.scale.set(0.05, 0.025, 1);
      s.position.set(x, 0.7, -13);
      s.userData.m = x;
      this.numbers.push(s);
      this.root.add(s);
    }

    // 나무(인스턴스 2 개: 줄기·잎)
    const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 3, 8);
    trunkG.translate(0, 1.5, 0);
    const leafG = new THREE.ConeGeometry(2.4, 6, 10);
    leafG.translate(0, 5.6, 0);
    const pos: [number, number, number][] = [];
    let seed = 11;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let x = -20; x <= 150; x += 9) pos.push([x + rnd() * 4, -46 - rnd() * 6, 0.8 + rnd() * 0.5]);
    for (let z = -40; z <= 30; z += 10) pos.push([150 + rnd() * 6, z, 0.8 + rnd() * 0.4]);
    const trunks = new THREE.InstancedMesh(trunkG, m(new THREE.MeshStandardMaterial({ color: 0x7a5534, roughness: 0.9 })), pos.length);
    const leaves = new THREE.InstancedMesh(leafG, m(new THREE.MeshStandardMaterial({ color: 0x3f7f3a, roughness: 0.9 })), pos.length);
    const mt = new THREE.Matrix4();
    pos.forEach(([x, z, s], i) => {
      mt.makeScale(s, s, s).setPosition(x, 0, z);
      trunks.setMatrixAt(i, mt);
      leaves.setMatrixAt(i, mt);
    });
    this.root.add(trunks, leaves);

    // 학교 건물(멀리)
    const wall = m(new THREE.MeshStandardMaterial({ color: 0xe7dccb, roughness: 0.85 }));
    const roof = m(new THREE.MeshStandardMaterial({ color: 0x8a4b3c, roughness: 0.8 }));
    const winM = m(new THREE.MeshStandardMaterial({ color: 0x6f8fb3, roughness: 0.3 }));
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(60, 14, 12), wall);
    b1.position.set(60, 7, -70);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(61, 1.2, 13), roof);
    r1.position.set(60, 14.6, -70);
    const wins: THREE.BufferGeometry[] = [];
    for (let fl = 0; fl < 3; fl++) for (let i = 0; i < 12; i++) {
      const g = new THREE.PlaneGeometry(2.6, 2);
      g.translate(34 + i * 4.6, 3 + fl * 4, -63.94);
      wins.push(g);
    }
    const winG = mergeGeometries(wins);
    wins.forEach((g) => g.dispose());
    this.root.add(b1, r1, new THREE.Mesh(winG, winM));

    // 바람 깃발
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3, 10), m(new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.4, metalness: 0.6 })));
    pole.position.set(-2.5, 1.5, -2.5);
    pole.castShadow = true;
    this.root.add(pole);
    const cloth = new THREE.PlaneGeometry(1, 0.6, 10, 4);
    this.flagBase = Float32Array.from(cloth.attributes.position!.array as ArrayLike<number>);
    this.flagCloth = new THREE.Mesh(cloth, m(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7, side: THREE.DoubleSide })));
    this.flagCloth.position.set(-2.5, 2.95, -2.5);
    this.flagCloth.castShadow = true;
    this.root.add(this.flagCloth);

    // 발사대
    this.root.add(this.launcher.root);

    // 날아간 길(지금) + 지난 길(옅게)
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trailMax * 3), 3));
    tg.setDrawRange(0, 0);
    this.trail = new THREE.Line(tg, m(new THREE.LineBasicMaterial({ color: 0xff6a00 })));
    this.trail.frustumCulled = false;
    this.root.add(this.trail);
    this.ghostMat = m(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
    this.bestMat = m(new THREE.LineBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.8 }));
  }

  /** 좁은 화면에서는 숫자를 20 m 마다만 보인다(겹치지 않게) */
  setCompact(on: boolean): void {
    for (const s of this.numbers) s.visible = !on || (s.userData.m as number) % 20 === 0;
  }

  setWind(w: number): void {
    this.wind = w;
  }

  /** 깃발 펄럭임 — 바람이 셀수록 수평에 가깝고 빨리 흔들린다(+ 는 발사 방향으로 분다) */
  update(t: number): void {
    const w = this.wind;
    const s = Math.min(Math.abs(w) / 5, 1);
    const dir = w >= 0 ? 1 : -1;
    const beta = (8 + s * 78) * D2R; // 수직(아래)에서 벌어진 각
    const pos = this.flagCloth.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = this.flagBase;
    const n = arr.length / 3;
    for (let i = 0; i < n; i++) {
      const bx = base[i * 3]!; // −0.5..0.5 → 깃대에서 거리 0..1
      const by = base[i * 3 + 1]!; // −0.3..0.3
      const u = bx + 0.5;
      const along = u * 1.0;
      const wave = Math.sin(u * 7 - t * (2 + s * 9)) * (0.03 + s * 0.09) * u;
      // 깃대 쪽 변(u=0)은 세로로 붙어 있고, 천은 바람 쪽으로 beta 만큼 벌어진다
      arr[i * 3] = dir * Math.sin(beta) * along;
      arr[i * 3 + 1] = by - Math.cos(beta) * along - 0.02;
      arr[i * 3 + 2] = wave;
    }
    pos.needsUpdate = true;
    this.flagCloth.geometry.computeVertexNormals();
  }

  /** 지금 길 — 앞 n 점까지 그린다 */
  setTrail(pts: TrajPoint[], n: number, x0: number, z0 = 0): void {
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const k = Math.min(n, pts.length, this.trailMax);
    for (let i = 0; i < k; i++) {
      const p = pts[i]!;
      arr[i * 3] = x0 + p.x;
      arr[i * 3 + 1] = Math.max(p.y, 0.02);
      arr[i * 3 + 2] = z0 + p.z;
    }
    pos.needsUpdate = true;
    this.trail.geometry.setDrawRange(0, k);
  }

  clearTrail(): void {
    this.trail.geometry.setDrawRange(0, 0);
  }

  /** 지난 발사 길(최대 8) — best 는 노란색 */
  setGhosts(list: { pts: TrajPoint[]; x0: number }[], bestIdx: number): void {
    for (const g of this.ghosts) {
      g.geometry.dispose();
      g.removeFromParent();
    }
    this.ghosts = [];
    list.forEach((it, i) => {
      if (it.pts.length < 2) return;
      const arr = new Float32Array(it.pts.length * 3);
      it.pts.forEach((p, j) => {
        arr[j * 3] = it.x0 + p.x;
        arr[j * 3 + 1] = Math.max(p.y, 0.02);
        arr[j * 3 + 2] = p.z;
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const line = new THREE.Line(g, i === bestIdx ? this.bestMat : this.ghostMat);
      line.frustumCulled = false;
      this.root.add(line);
      this.ghosts.push(line);
    });
  }

  dispose(): void {
    for (const g of this.ghosts) g.geometry.dispose();
    this.ghosts = [];
    this.launcher.dispose();
    this.root.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
    this.mats.forEach((x) => x.dispose());
    this.texs.forEach((x) => x.dispose());
    this.root.removeFromParent();
  }
}
