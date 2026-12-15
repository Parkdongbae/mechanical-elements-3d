// 거북선 모형(직접 만든 3D): 판옥선처럼 바닥이 평평한 나무 선체, 지붕을 덮은 거북등(육각 무늬 + 쇠못),
// 용머리, 양옆의 노(저으며 움직임), 돛대 둘과 대나무 살이 있는 돛, 키. 원점 = 수면 가운데, +x 가 뱃머리.
// 실제 거북선의 치수를 옮긴 것이 아니라 모양을 알아보기 쉽게 다시 만든 모형이다.

import * as THREE from 'three';
import { canvasTex } from '../common';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../mergePanels';

/** 단면 곡선(한쪽 현 [z, y], 바닥 가운데 → 뱃전)을 x 를 따라 이은 껍질. 양쪽 현을 만든다 */
function loft(xs: number[], section: (i: number) => [number, number][]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let ringLen = 0;
  xs.forEach((x, i) => {
    const s = section(i);
    const ring: [number, number][] = [];
    for (let j = s.length - 1; j >= 1; j--) ring.push([-s[j]![0], s[j]![1]]);
    for (const p of s) ring.push(p);
    ringLen = ring.length;
    ring.forEach(([z, y], j) => {
      pos.push(x, y, z);
      uv.push(i / (xs.length - 1), j / (ring.length - 1));
    });
  });
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      idx.push(a, a + ringLen, a + 1, a + 1, a + ringLen, a + ringLen + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 바깥 법선 확인: 가운데 단면 +z 쪽 끝점의 법선이 +z 여야 한다
  const mid = Math.floor(xs.length / 2) * ringLen + ringLen - 2;
  if (g.attributes.normal!.getZ(mid) < 0) {
    const ia = g.index!.array as Uint16Array | Uint32Array;
    for (let k = 0; k < ia.length; k += 3) {
      const t = ia[k + 1]!;
      ia[k + 1] = ia[k + 2]!;
      ia[k + 2] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}

/** 끝 막기(첫·마지막 단면을 부채꼴로) */
function capEnds(xs: number[], section: (i: number) => [number, number][]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const i of [0, xs.length - 1]) {
    const s = section(i);
    const ring: [number, number][] = [];
    for (let j = s.length - 1; j >= 1; j--) ring.push([-s[j]![0], s[j]![1]]);
    for (const p of s) ring.push(p);
    const cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    for (let j = 0; j < ring.length - 1; j++) {
      pos.push(xs[i]!, cy, 0, xs[i]!, ring[j]![1], ring[j]![0], xs[i]!, ring[j + 1]![1], ring[j + 1]![0]);
    }
    // 위 변 닫기
    pos.push(xs[i]!, cy, 0, xs[i]!, ring[ring.length - 1]![1], ring[ring.length - 1]![0], xs[i]!, ring[0]![1], ring[0]![0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export interface Turtle {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

const L = 2.3; // 모형 길이(m)

export function buildTurtle(): Turtle {
  const group = new THREE.Group();
  const stat = new THREE.Group();
  group.add(stat);
  // 재질
  const woodTex = canvasTex(512, 128, (g) => {
    g.fillStyle = '#7a5434';
    g.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y += 16) {
      g.fillStyle = y % 32 ? '#8a6040' : '#74502f';
      g.fillRect(0, y, 512, 15);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y + 15, 512, 1);
    }
    g.globalAlpha = 0.12;
    for (let k = 0; k < 120; k++) {
      g.fillStyle = k % 2 ? '#000' : '#a07050';
      g.fillRect(Math.random() * 512, Math.random() * 128, 30 + Math.random() * 80, 1);
    }
    g.globalAlpha = 1;
  });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0x9a7048, roughness: 0.8 });
  const shellTex = canvasTex(1024, 512, (g) => {
    g.fillStyle = '#3d4a3f';
    g.fillRect(0, 0, 1024, 512);
    // 육각 철판 무늬
    const r = 34;
    const hw = r * Math.sqrt(3);
    for (let row = -1; row < 512 / (r * 1.5) + 1; row++) {
      for (let col = -1; col < 1024 / hw + 1; col++) {
        const cx = col * hw + (row % 2 ? hw / 2 : 0);
        const cy = row * r * 1.5;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 6 + (k * Math.PI) / 3;
          const px = cx + (r - 3) * Math.cos(a);
          const py = cy + (r - 3) * Math.sin(a);
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        const v = 70 + ((row * 7 + col * 13) % 5) * 6;
        g.fillStyle = `rgb(${v - 8},${v + 6},${v - 4})`;
        g.fill();
        g.strokeStyle = '#1f2620';
        g.lineWidth = 4;
        g.stroke();
      }
    }
    // 가운데 십자 길(지붕 위 좁은 통로)
    g.fillStyle = '#6b5236';
    g.fillRect(0, 250, 1024, 12);
    g.fillRect(506, 0, 12, 512);
  });
  shellTex.wrapS = shellTex.wrapT = THREE.RepeatWrapping;
  const shell = new THREE.MeshStandardMaterial({ map: shellTex, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.4, metalness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9e2b1f, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.35, metalness: 0.7 });

  // ── 선체: 평평한 바닥, 바깥으로 벌어지는 옆면, 양 끝이 솟는 뱃전
  const NX = 28;
  const xs: number[] = [];
  for (let i = 0; i <= NX; i++) xs.push(-L / 2 + (i / NX) * L);
  const hullSec = (i: number): [number, number][] => {
    const u = i / NX;
    const e = Math.abs(u - 0.5) * 2; // 0 가운데, 1 끝
    const bot = 0.2 * (1 - e * e * 0.85); // 바닥 반폭
    const top = 0.34 * (1 - Math.pow(e, 2.4) * 0.55); // 뱃전 반폭
    const y0 = -0.1 + 0.12 * Math.pow(e, 2.2); // 바닥 높이(양 끝이 들림)
    const y1 = 0.24 + 0.12 * Math.pow(e, 2.5); // 뱃전 높이
    const pts: [number, number][] = [[0, y0]];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      pts.push([bot + (top - bot) * Math.pow(t, 0.8), y0 + (y1 - y0) * t]);
    }
    return pts;
  };
  const hull = new THREE.Mesh(loft(xs, hullSec), wood);
  stat.add(hull);
  stat.add(new THREE.Mesh(capEnds(xs, hullSec), wood));
  // 뱃전 위 굵은 띠(난간 나무)
  const railCurve = (s: number): THREE.CatmullRomCurve3 =>
    new THREE.CatmullRomCurve3(
      xs.map((x, i) => {
        const sec = hullSec(i);
        const top = sec[sec.length - 1]!;
        return new THREE.Vector3(x, top[1] + 0.01, s * (top[0] + 0.005));
      })
    );
  for (const s of [-1, 1]) stat.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve(s), 40, 0.016, 6, false), woodLight));
  // ── 거북등 집: 옆벽(포 구멍) + 둥근 지붕
  const houseL = L * 0.74;
  const NH = 22;
  const hx: number[] = [];
  for (let i = 0; i <= NH; i++) hx.push(-houseL / 2 + 0.04 + (i / NH) * houseL);
  const roofSec = (i: number): [number, number][] => {
    const u = i / NH;
    const e = Math.abs(u - 0.5) * 2;
    const w = 0.33 * Math.sqrt(Math.max(0.02, 1 - Math.pow(e, 3)));
    const wall = 0.12;
    const rise = 0.2 * Math.sqrt(Math.max(0.02, 1 - Math.pow(e, 2.6)));
    const pts: [number, number][] = [[0, 0.25 + wall + rise]];
    // 지붕 꼭대기 → 처마 → 벽 아래
    for (let k = 1; k <= 8; k++) {
      const a = (k / 8) * (Math.PI / 2);
      pts.push([w * Math.sin(a), 0.25 + wall + rise * Math.cos(a)]);
    }
    pts.push([w + 0.02, 0.25 + wall - 0.01]);
    pts.push([w * 0.97, 0.24]);
    return pts.reverse().map(([z, y]) => [z, y] as [number, number]);
  };
  // roofSec 는 아래 → 위 순서(바닥 쪽이 첫 점)여야 loft 가 바깥 법선을 만든다
  const roofSecUp = (i: number): [number, number][] => {
    const s = roofSec(i);
    // 첫 점이 가운데 꼭대기가 되도록 뒤집는다(loft 는 첫 점을 가운데로 본다)
    return s.slice().reverse();
  };
  const roof = new THREE.Mesh(loft(hx, roofSecUp), shell);
  const ruv = roof.geometry.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < ruv.count; k++) ruv.setXY(k, ruv.getX(k) * 2.2, ruv.getY(k) * 1.4);
  stat.add(roof);
  stat.add(new THREE.Mesh(capEnds(hx, roofSecUp), shell));
  // 옆벽 포 구멍(검은 네모) — 양쪽 현
  const portGeo = new THREE.BoxGeometry(0.045, 0.04, 0.02);
  for (const s of [-1, 1])
    for (let k = 0; k < 9; k++) {
      const x = -houseL / 2 + 0.16 + k * ((houseL - 0.3) / 8);
      const u = (x + houseL / 2 - 0.04) / houseL;
      const e = Math.abs(u - 0.5) * 2;
      const w = 0.33 * Math.sqrt(Math.max(0.02, 1 - Math.pow(e, 3)));
      const p = new THREE.Mesh(portGeo, iron);
      p.position.set(x, 0.31, s * (w + 0.008));
      stat.add(p);
    }
  // 지붕 쇠못(작은 원뿔) — 지붕 면을 따라 흩어 놓는다
  const spikeGeo = new THREE.ConeGeometry(0.006, 0.022, 5);
  for (let i = 1; i < NH; i += 2) {
    const u = i / NH;
    const e = Math.abs(u - 0.5) * 2;
    const w = 0.33 * Math.sqrt(Math.max(0.02, 1 - Math.pow(e, 3)));
    const rise = 0.2 * Math.sqrt(Math.max(0.02, 1 - Math.pow(e, 2.6)));
    for (let k = 2; k <= 5; k++) {
      const a = (k / 7) * (Math.PI / 2) + (i % 4 === 1 ? 0.08 : 0);
      for (const s of [-1, 1]) {
        const sp = new THREE.Mesh(spikeGeo, iron);
        const z = s * w * Math.sin(a);
        const y = 0.37 + rise * Math.cos(a);
        sp.position.set(hx[i]!, y, z);
        // 지붕 면에 수직으로
        const nz = s * Math.sin(a) / w;
        const ny = Math.cos(a) / rise;
        const n = new THREE.Vector3(0, ny, nz).normalize();
        sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        sp.position.addScaledVector(n, 0.012);
        stat.add(sp);
      }
    }
  }
  // ── 용머리(뱃머리): 비늘 띠가 있는 굽은 목 → 옆모습 윤곽을 뽑아 둥글린 머리(이마·콧등·콧구멍 혹) →
  //    벌린 아래턱·붉은 입속·흰 이빨 → 눈(흰자·눈동자)과 눈썹 → 뒤로 휜 뿔 둘, 수염 둘, 뒤통수 갈기
  const dragon = new THREE.Group();
  const teethM = new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.4 });
  const neckPts = [new THREE.Vector3(-0.02, -0.02, 0), new THREE.Vector3(0.08, 0.04, 0), new THREE.Vector3(0.17, 0.13, 0), new THREE.Vector3(0.23, 0.22, 0), new THREE.Vector3(0.27, 0.26, 0)];
  const neckCurve = new THREE.CatmullRomCurve3(neckPts);
  // 목: 뿌리 쪽이 굵고 머리 쪽이 가는 관(반지름을 길이에 따라 줄인다)
  const neckGeo = new THREE.TubeGeometry(neckCurve, 24, 0.05, 12, false);
  {
    const pos = neckGeo.attributes.position as THREE.BufferAttribute;
    const seg = 24;
    const rad = 13;
    const pt = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      neckCurve.getPointAt(u, pt);
      const k = 1 - 0.32 * u;
      for (let j = 0; j < rad; j++) {
        const idx = i * rad + j;
        pos.setXYZ(idx, pt.x + (pos.getX(idx) - pt.x) * k, pt.y + (pos.getY(idx) - pt.y) * k, pt.z + (pos.getZ(idx) - pt.z) * k);
      }
    }
    neckGeo.computeVertexNormals();
  }
  dragon.add(new THREE.Mesh(neckGeo, gold));
  // 목 앞쪽 배 비늘(붉은 띠 마디)
  for (let k = 0; k < 6; k++) {
    const u = 0.1 + k * 0.14;
    const p0 = neckCurve.getPointAt(u);
    const tg = neckCurve.getTangentAt(u);
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.038 * (1 - 0.3 * u), 0.008, 6, 14, Math.PI * 0.8), red);
    sc.position.copy(p0);
    sc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tg);
    sc.rotateZ(Math.PI * 0.6);
    dragon.add(sc);
  }
  // 목 등 쪽 지느러미 가시
  for (let k = 0; k < 5; k++) {
    const u = 0.08 + k * 0.17;
    const p0 = neckCurve.getPointAt(u);
    const tg = neckCurve.getTangentAt(u);
    const up = new THREE.Vector3(-tg.y, tg.x, 0).normalize();
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), red);
    sp.position.copy(p0).addScaledVector(up, 0.045 * (1 - 0.3 * u));
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().addScaledVector(tg, -0.6).normalize());
    dragon.add(sp);
  }
  // 머리(위턱까지): 옆모습 윤곽을 z 로 뽑고 모서리를 둥글린다
  const headSh = new THREE.Shape();
  headSh.moveTo(-0.02, -0.03);
  headSh.bezierCurveTo(-0.05, 0.03, -0.02, 0.1, 0.04, 0.11); // 뒤통수 → 이마
  headSh.bezierCurveTo(0.07, 0.115, 0.09, 0.085, 0.12, 0.07); // 눈썹 → 콧등
  headSh.lineTo(0.19, 0.055);
  headSh.bezierCurveTo(0.215, 0.07, 0.235, 0.06, 0.232, 0.035); // 콧구멍 혹
  headSh.bezierCurveTo(0.23, 0.012, 0.215, 0.0, 0.2, 0.0); // 윗입술 끝
  headSh.lineTo(0.05, -0.006); // 입 선
  headSh.bezierCurveTo(0.03, -0.02, 0.01, -0.035, -0.02, -0.03);
  const headGeo = new THREE.ExtrudeGeometry(headSh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.014, bevelSegments: 4, curveSegments: 14 });
  headGeo.translate(0, 0, -0.035);
  const head = new THREE.Mesh(headGeo, gold);
  head.position.set(0.25, 0.25, 0);
  dragon.add(head);
  // 아래턱(벌린 입): 경첩이 입 뒤에
  const jawSh = new THREE.Shape();
  jawSh.moveTo(0, 0);
  jawSh.lineTo(0.15, -0.004);
  jawSh.bezierCurveTo(0.17, -0.006, 0.175, -0.022, 0.16, -0.03);
  jawSh.bezierCurveTo(0.1, -0.04, 0.04, -0.045, 0, -0.035);
  jawSh.closePath();
  const jawGeo = new THREE.ExtrudeGeometry(jawSh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.01, bevelSegments: 3, curveSegments: 10 });
  jawGeo.translate(0, 0, -0.025);
  const jaw = new THREE.Group();
  jaw.position.set(0.29, 0.245, 0);
  jaw.rotation.z = -0.42;
  jaw.add(new THREE.Mesh(jawGeo, gold));
  // 입속(붉은 혀·입천장)
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), red);
  tongue.scale.set(0.075, 0.012, 0.032);
  tongue.position.set(0.075, 0.006, 0);
  jaw.add(tongue);
  // 아래 이빨
  for (const sz of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.024, 5), teethM);
      t.position.set(0.05 + k * 0.032, 0.014, sz * 0.026);
      jaw.add(t);
    }
  dragon.add(jaw);
  const palate = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), red);
  palate.scale.set(0.09, 0.016, 0.036);
  palate.position.set(0.37, 0.243, 0);
  dragon.add(palate);
  // 위 이빨(송곳니 둘은 길게)
  for (const sz of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const big = k === 3;
      const t = new THREE.Mesh(new THREE.ConeGeometry(big ? 0.009 : 0.007, big ? 0.04 : 0.022, 5), teethM);
      t.rotation.z = Math.PI;
      t.position.set(0.31 + k * 0.03, 0.245 - (big ? 0.016 : 0.009), sz * 0.03);
      dragon.add(t);
    }
  // 눈: 흰자 + 눈동자 + 눈썹 혹
  for (const sz of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), teethM);
    ew.position.set(0.3, 0.335, sz * 0.05);
    dragon.add(ew);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), iron);
    pu.position.set(0.31, 0.337, sz * 0.066);
    dragon.add(pu);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.04, 4, 8), red);
    brow.rotation.z = Math.PI / 2 + 0.35;
    brow.position.set(0.3, 0.36, sz * 0.05);
    dragon.add(brow);
    // 콧구멍
    const no = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), iron);
    no.position.set(0.475, 0.3, sz * 0.022);
    dragon.add(no);
    // 뿔: 이마에서 뒤로 휘어 올라가는 관(끝이 뾰족하게)
    const hc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.27, 0.35, sz * 0.03), new THREE.Vector3(0.23, 0.42, sz * 0.05), new THREE.Vector3(0.15, 0.47, sz * 0.07), new THREE.Vector3(0.08, 0.48, sz * 0.085)]);
    const hg = new THREE.TubeGeometry(hc, 12, 0.012, 8, false);
    const hp = hg.attributes.position as THREE.BufferAttribute;
    const cp = new THREE.Vector3();
    for (let i = 0; i <= 12; i++) {
      hc.getPointAt(i / 12, cp);
      const k = 1 - 0.85 * (i / 12);
      for (let j = 0; j < 9; j++) {
        const idx = i * 9 + j;
        hp.setXYZ(idx, cp.x + (hp.getX(idx) - cp.x) * k, cp.y + (hp.getY(idx) - cp.y) * k, cp.z + (hp.getZ(idx) - cp.z) * k);
      }
    }
    hg.computeVertexNormals();
    dragon.add(new THREE.Mesh(hg, iron));
    // 수염: 콧등 옆에서 뒤·아래로 늘어진 가는 관
    const wc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.45, 0.29, sz * 0.03), new THREE.Vector3(0.42, 0.26, sz * 0.08), new THREE.Vector3(0.35, 0.2, sz * 0.12), new THREE.Vector3(0.27, 0.17, sz * 0.13)]);
    dragon.add(new THREE.Mesh(new THREE.TubeGeometry(wc, 12, 0.004, 5, false), gold));
  }
  // 뒤통수 갈기(붉은 불꽃 모양 가시 줄)
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.07 - k * 0.006, 6), red);
    const a = -0.4 - k * 0.28;
    m.position.set(0.245 + Math.cos(a) * 0.02 - k * 0.012, 0.31 - k * 0.022, 0);
    m.rotation.z = 0.9 + k * 0.15;
    dragon.add(m);
  }
  dragon.position.set(houseL / 2 + 0.02, 0.36, 0);
  stat.add(dragon);
  // ── 키(뒤)
  const rud = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.02), wood);
  rud.position.set(-L / 2 - 0.05, 0.05, 0);
  stat.add(rud);
  const tiller = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), woodLight);
  tiller.position.set(-L / 2 + 0.03, 0.28, 0);
  tiller.rotation.z = -0.5;
  stat.add(tiller);
  // ── 돛대 둘과 돛(대나무 살 무늬)
  const sailTex = canvasTex(256, 384, (g) => {
    g.fillStyle = '#e6dcc4';
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = 'rgba(80,60,40,0.6)';
    for (let y = 20; y < 384; y += 44) g.fillRect(0, y, 256, 6);
    g.strokeStyle = 'rgba(120,100,70,0.35)';
    g.lineWidth = 2;
    for (let x = 0; x < 256; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 384);
      g.stroke();
    }
  });
  const sail = new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.9, side: THREE.DoubleSide });
  for (const [mx, mh, sw, sh] of [
    [0.2, 0.78, 0.36, 0.44],
    [-0.4, 0.66, 0.3, 0.36]
  ] as const) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, mh, 8), woodLight);
    mast.position.set(mx, 0.45 + mh / 2, 0);
    stat.add(mast);
    // 바람을 받아 조금 부푼 돛(가운데가 앞으로)
    const sg = new THREE.PlaneGeometry(sh, sw, 8, 4);
    const p = sg.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const yy = p.getY(k) / (sw / 2);
      p.setZ(k, 0.06 * (1 - yy * yy));
    }
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, sail);
    // 돛 면이 배를 가로지르게(바람이 뒤에서): 판 법선 +x
    sm.rotation.set(0, Math.PI / 2, Math.PI / 2);
    sm.position.set(mx + 0.025, 0.45 + mh - sh / 2 - 0.05, 0);
    stat.add(sm);
    for (const yy of [0.45 + mh - 0.05, 0.45 + mh - sh - 0.05]) {
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, sw + 0.08, 6), woodLight);
      yard.rotation.x = Math.PI / 2;
      yard.position.set(mx + 0.02, yy, 0);
      stat.add(yard);
    }
  }
  mergeStatic(stat);
  collapseStatics(stat);

  // ── 노(양쪽 8개씩, 저으며 움직임) — InstancedMesh 한 번 그리기
  const N = 8;
  const oarGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6);
  oarGeo.translate(0, -0.31, 0); // 끝(손잡이 쪽)이 원점
  const blade = new THREE.BoxGeometry(0.012, 0.12, 0.05);
  blade.translate(0, -0.58, 0);
  const oarAll = mergeTwo(oarGeo, blade);
  const oars = new THREE.InstancedMesh(oarAll, woodLight, N * 2);
  oars.castShadow = true;
  group.add(oars);
  const oarBase: { x: number; s: number; ph: number }[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < N; k++) oarBase.push({ x: -L * 0.32 + k * ((L * 0.62) / (N - 1)), s, ph: k * 0.12 });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const pv = new THREE.Vector3();
  const setOars = (t: number): void => {
    oarBase.forEach((o, i) => {
      const a = t * 1.6 - o.ph;
      const sweep = Math.sin(a) * 0.38; // 앞뒤로 젓기
      const lift = Math.cos(a) * 0.1; // 물에서 들었다 놓기
      e.set(-o.s * (0.62 + lift), 0, sweep, 'XYZ');
      // 바깥으로 비스듬히 아래로: 기본 -y 로 뻗는 노를 현 바깥(z 부호)으로 기울인다
      q.setFromEuler(e);
      pv.set(o.x, 0.2, o.s * 0.3);
      m4.compose(pv, q, one);
      oars.setMatrixAt(i, m4);
    });
    oars.instanceMatrix.needsUpdate = true;
  };
  setOars(0);
  return {
    group,
    update(_dt: number, t: number): void {
      setOars(t);
    }
  };
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const A = a.toNonIndexed();
  const B = b.toNonIndexed();
  const g = new THREE.BufferGeometry();
  for (const key of ['position', 'normal'] as const) {
    const x = A.attributes[key]!.array as Float32Array;
    const y = B.attributes[key]!.array as Float32Array;
    const z = new Float32Array(x.length + y.length);
    z.set(x);
    z.set(y, x.length);
    g.setAttribute(key, new THREE.BufferAttribute(z, 3));
  }
  return g;
}
