// 전신관 C 구역 꾸밈 — 바닷빛 바닥 구획, 케이블 드럼(쇠줄 감은 뭉치), 밧줄·궤짝·닻, 지구본, 벽의 바닷속 그림, 사진 액자.
// 바닥은 가운데 통로(z −2.4 ~ 2.4)와 경계 띠(x 12 ± 0.7, x 22 ± 0.7)를 비운다. 글은 두지 않는다(그림만).

import * as THREE from 'three';
import { type Ctx, C_COLOR, SEA, addStatic, canvasTex, rod } from '../common';
import { ZONE_X, X_C, X_D } from '../zone';
import { COMM_PHOTOS } from '../../../photos';
import { photosFor, photoFrame } from '../../../../shared/photo';
import { C } from '../data';
import { seaMats } from './util';

/** 바닷속 바닥 모양(물결 + 깊이 겹무늬) 텍스처 */
function floorTex(c: Ctx): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = c.bright ? '#2c627c' : '#0d2634';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = c.bright ? 'rgba(255,255,255,0.11)' : 'rgba(120,200,235,0.1)';
    g.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const y = 28 + i * 56 + Math.sin(x / 41 + i * 1.7) * 11 + Math.sin(x / 17 + i) * 4;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.4, 3);
  return t;
}

/** 바닷속 그림 판: 바다 단면(수면·바닥·케이블·배) — 글자 없음 */
function seabedPanel(c: Ctx): THREE.CanvasTexture {
  return canvasTex(1536, 640, (g) => {
    const b = c.bright;
    const sky = g.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, b ? '#bfe0ee' : '#17384c');
    sky.addColorStop(0.18, b ? '#5fa4c4' : '#0e2c40');
    sky.addColorStop(1, b ? '#1f5272' : '#050f18');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1536, 640);
    // 수면 물결
    g.strokeStyle = b ? 'rgba(255,255,255,0.8)' : 'rgba(170,225,245,0.7)';
    g.lineWidth = 6;
    g.beginPath();
    for (let x = 0; x <= 1536; x += 12) {
      const y = 112 + Math.sin(x / 60) * 9;
      if (x) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    // 바다 밑(양쪽은 얕고 가운데는 깊게)
    const floorY = (x: number): number => 380 + Math.sin((x / 1536) * Math.PI) * 170 + Math.sin(x / 70) * 8;
    g.beginPath();
    g.moveTo(0, 640);
    for (let x = 0; x <= 1536; x += 12) g.lineTo(x, floorY(x));
    g.lineTo(1536, 640);
    g.closePath();
    g.fillStyle = b ? '#8a7a54' : '#3a3220';
    g.fill();
    // 케이블: 바닥을 따라 눕는다
    g.strokeStyle = b ? '#1c1a18' : '#e8c26a';
    g.lineWidth = 7;
    g.beginPath();
    for (let x = 20; x <= 1516; x += 12) {
      const y = floorY(x) - 6;
      if (x > 20) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    // 배(수면 위)
    g.fillStyle = b ? '#27303a' : '#c9d4dc';
    g.beginPath();
    g.moveTo(560, 96);
    g.lineTo(1000, 96);
    g.lineTo(950, 140);
    g.lineTo(620, 140);
    g.closePath();
    g.fill();
    g.fillStyle = b ? '#8a2f26' : '#d85a4a';
    for (const x of [680, 760, 840, 920]) g.fillRect(x, 50, 26, 50);
    g.strokeStyle = g.fillStyle as string;
    g.lineWidth = 4;
    // 배에서 바닥까지 내려가는 케이블
    g.strokeStyle = b ? '#1c1a18' : '#e8c26a';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(620, 130);
    g.bezierCurveTo(540, 240, 420, floorY(300) - 20, 260, floorY(260) - 8);
    g.stroke();
    // 물고기 떼
    g.fillStyle = b ? 'rgba(255,255,255,0.65)' : 'rgba(190,230,245,0.5)';
    for (let i = 0; i < 14; i++) {
      const x = 1100 + (i % 5) * 38 + Math.sin(i) * 9;
      const y = 250 + Math.floor(i / 5) * 34 + Math.cos(i * 2) * 9;
      g.beginPath();
      g.ellipse(x, y, 16, 7, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** 케이블 단면 무늬 판: 겹겹의 둥근 층(구리·구타페르카·삼베·쇠줄) — 글자 없음 */
function ringsPanel(c: Ctx): THREE.CanvasTexture {
  return canvasTex(1024, 640, (g) => {
    g.fillStyle = c.bright ? '#e9e0c8' : '#17120b';
    g.fillRect(0, 0, 1024, 640);
    const cx = 512;
    const cy = 320;
    const ring = (r: number, col: string): void => {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
    };
    ring(290, '#6c6f73');
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 270, cy + Math.sin(a) * 270, 15, 0, Math.PI * 2);
      g.fillStyle = '#a2a6aa';
      g.fill();
    }
    ring(240, '#3a2f22');
    ring(190, '#7a4f2e');
    ring(165, '#5a3a22');
    ring(140, '#6c4527');
    ring(118, '#5a3a22');
    ring(78, '#c87a45');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 22, 0, Math.PI * 2);
      g.fillStyle = '#e0955b';
      g.fill();
    }
    g.beginPath();
    g.arc(cx, cy, 22, 0, Math.PI * 2);
    g.fillStyle = '#e0955b';
    g.fill();
  });
}

/** 지구본 무늬(가로로 펼친 지도): 큰 땅 덩어리와 대서양 케이블 줄 */
function globeTex(c: Ctx): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const X = (lon: number): number => ((lon + 180) / 360) * W;
  const Y = (lat: number): number => ((90 - lat) / 180) * H;
  return canvasTex(W, H, (g) => {
    g.fillStyle = c.bright ? '#3b86ad' : '#0f3a55';
    g.fillRect(0, 0, W, H);
    const land: [number, number][][] = [
      [[-168, 66], [-140, 70], [-95, 72], [-80, 68], [-60, 60], [-55, 50], [-66, 44], [-76, 36], [-81, 25], [-97, 26], [-105, 20], [-117, 32], [-125, 48], [-135, 58], [-165, 60]],
      [[-55, 60], [-45, 60], [-20, 70], [-30, 82], [-60, 80]],
      [[-80, 10], [-60, 10], [-35, -6], [-40, -22], [-55, -35], [-68, -55], [-75, -45], [-72, -20], [-81, -5]],
      [[-10, 36], [-9, 44], [0, 50], [8, 58], [20, 70], [60, 70], [110, 76], [160, 68], [180, 66], [170, 60], [140, 50], [122, 30], [110, 20], [104, 10], [80, 8], [72, 20], [58, 24], [35, 30], [30, 40], [15, 40]],
      [[-17, 21], [-8, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [32, -30], [18, -35], [12, -18], [9, 4], [-8, 4], [-17, 14]],
      [[114, -22], [130, -12], [146, -18], [153, -28], [145, -39], [130, -32], [115, -34]],
      [[-180, -66], [180, -66], [180, -90], [-180, -90]]
    ];
    g.fillStyle = c.bright ? '#d4bf93' : '#7d6c47';
    for (const p of land) {
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))));
      g.closePath();
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 2;
    for (let lon = -150; lon <= 180; lon += 30) {
      g.beginPath();
      g.moveTo(X(lon), 0);
      g.lineTo(X(lon), H);
      g.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      g.beginPath();
      g.moveTo(0, Y(lat));
      g.lineTo(W, Y(lat));
      g.stroke();
    }
    // 대서양 케이블(아일랜드 → 뉴펀들랜드)
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(X(-10), Y(52));
    g.quadraticCurveTo(X(-32), Y(60), X(-53.5), Y(47.5));
    g.stroke();
    g.fillStyle = '#ffffff';
    for (const [lo, la] of [[-10, 52], [-53.5, 47.5]] as [number, number][]) {
      g.beginPath();
      g.arc(X(lo), Y(la), 9, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function buildDress(c: Ctx): { update(dt: number, t: number): void } {
  const k = c.kit;
  const M = c.M;
  const SM = seaMats(c);
  const bright = c.bright;
  const x0 = ZONE_X.C[0];
  const x1 = ZONE_X.C[1];
  const tex = floorTex(c);

  // ── 바닥 구획(통로 양쪽) ──
  const patchMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.15 });
  for (const [za, zb] of [[-13.3, -2.6], [2.6, 13.3]] as [number, number][]) {
    const g = new THREE.PlaneGeometry(x1 - x0, zb - za);
    g.rotateX(-Math.PI / 2);
    addStatic(c, g, patchMat, (x0 + x1) / 2, 0.007, (za + zb) / 2);
    // 가장자리 빛 띠(바닷빛)
    for (const [w, d, ox, oz] of [
      [x1 - x0, 0.05, 0, (zb - za) / 2 - 0.03],
      [x1 - x0, 0.05, 0, -(zb - za) / 2 + 0.03]
    ] as const) {
      addStatic(c, new THREE.BoxGeometry(w, 0.012, d), M.glowC, (x0 + x1) / 2 + ox, 0.012, (za + zb) / 2 + oz);
    }
  }
  void X_C;
  void X_D;

  // ── 케이블 드럼(나무 통에 쇠줄 감은 케이블을 감았다) ──
  const drum = (x: number, z: number, ry: number, r: number, w: number): void => {
    const g = new THREE.Group();
    const fl = new THREE.CylinderGeometry(r, r, 0.07, 28);
    fl.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const f = new THREE.Mesh(fl, M.woodLight);
      f.position.x = (sx * w) / 2;
      g.add(f);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, w, 20), M.wood);
    bar.rotation.z = Math.PI / 2;
    g.add(bar);
    const wind = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, w - 0.1, 28), SM.cableBlack);
    wind.rotation.z = Math.PI / 2;
    g.add(wind);
    // 감긴 자국(줄 무늬 고리)
    const nR = Math.floor(w / 0.08);
    for (let i = 0; i < nR; i++) {
      const t = new THREE.TorusGeometry(r * 0.88, 0.012, 5, 28);
      t.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(t, M.iron);
      m.position.x = -w / 2 + 0.07 + (i * (w - 0.14)) / Math.max(1, nR - 1);
      g.add(m);
    }
    g.position.set(x, r + 0.02, z);
    g.rotation.y = ry;
    g.updateMatrixWorld(true);
    for (const ch of [...g.children]) {
      ch.applyMatrix4(g.matrixWorld);
      c.statics.add(ch);
    }
    k.collider.addCircle(x, z, r + 0.1);
  };
  drum(16.7, -11.7, 0, 0.8, 0.8);
  drum(13.7, -12.0, Math.PI / 2, 0.62, 0.7);
  drum(20.8, -12.1, 0.3, 0.7, 0.7);
  drum(14.0, 12.3, 0.4, 0.6, 0.7);

  // ── 밧줄 감은 것·궤짝·닻 ──
  const coil = (x: number, z: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const t = new THREE.TorusGeometry(0.3 - i * 0.012, 0.045, 6, 22);
      t.rotateX(Math.PI / 2);
      addStatic(c, t, SM.rope, x, 0.05 + i * 0.07, z);
    }
    k.collider.addCircle(x, z, 0.4);
  };
  coil(21.0, -3.6, 4);
  coil(12.9, -3.5, 3);
  coil(21.0, 12.6, 3);
  const crate = (x: number, y: number, z: number, s: number, ry: number): void => {
    const g = new THREE.BoxGeometry(s, s * 0.75, s);
    addStatic(c, g, M.wood, x, y + s * 0.375, z, 0, ry, 0);
    const band = new THREE.BoxGeometry(s + 0.01, s * 0.08, s + 0.01);
    addStatic(c, band, M.iron, x, y + s * 0.2, z, 0, ry, 0);
  };
  crate(20.7, 0, 3.2, 0.5, 0.2);
  crate(21.0, 0, 4.1, 0.55, -0.1);
  crate(20.8, 0.4, 3.6, 0.42, 0.5);
  k.collider.addBox(20.9, 3.7, 0.5, 0.7);
  // 닻(닻이나 그물에 상하는 일은 data 의 이야기와 이어진다)
  {
    const a = new THREE.Group();
    const shaft = rod([0, 0.1, 0], [0, 1.1, 0], 0.035, M.iron, 8);
    const stock = rod([-0.3, 1.0, 0], [0.3, 1.0, 0], 0.03, M.iron, 8);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 14), M.iron);
    ring.position.y = 1.18;
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 14, Math.PI), M.iron);
    arm.rotation.z = Math.PI;
    arm.position.y = 0.2;
    a.add(shaft, stock, ring, arm);
    a.position.set(21.0, 0, 8.4);
    a.rotation.y = -0.5;
    a.updateMatrixWorld(true);
    for (const ch of [...a.children]) {
      ch.applyMatrix4(a.matrixWorld);
      c.statics.add(ch);
    }
    k.collider.addCircle(21.0, 8.4, 0.5);
  }

  // ── 벽의 바닷속 그림 ──
  const panel = (tx: THREE.Texture, x: number, z: number, ry: number, w: number, h: number, y: number): void => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.7, roughness: 0.6 });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    c.statics.add(mesh);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.04), M.woodDark);
    frame.position.set(x, y, z - Math.cos(ry) * 0.025);
    frame.rotation.y = ry;
    c.statics.add(frame);
  };
  const sea = seabedPanel(c);
  const rings = ringsPanel(c);
  panel(sea, 15.7, -13.93, 0, 3.6, 1.5, 3.25);
  panel(rings, 20.3, -13.93, 0, 2.3, 1.43, 3.25);
  panel(sea, 18.5, 13.93, Math.PI, 3.6, 1.5, 3.25);

  // ── 지구본(천천히 돈다) ──
  const gx = 19.4;
  const gz = 11.0;
  addStatic(c, new THREE.CylinderGeometry(0.42, 0.5, 0.1, 24), M.woodDark, gx, 0.05, gz);
  addStatic(c, new THREE.CylinderGeometry(0.06, 0.09, 0.85, 12), M.brassDark, gx, 0.52, gz);
  k.collider.addCircle(gx, gz, 0.6);
  const gt = globeTex(c);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 28), new THREE.MeshStandardMaterial({ map: gt, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: bright ? 0.35 : 0.65, roughness: 0.5, metalness: 0.1 }));
  globe.position.set(gx, 1.5, gz);
  globe.rotation.z = 0.41;
  globe.rotation.y = 2.0;
  k.root.add(globe);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.018, 6, 48), M.brass);
  ringM.position.set(gx, 1.5, gz);
  ringM.rotation.set(0.1, 0.0, 0.41);
  c.statics.add(ringM);
  ringM.updateMatrixWorld(true);

  // ── 사진 액자(사진 표에 있을 때만 보인다) ──
  const hang = (id: string, wallZ: number, ry: number, x: number): void => {
    photosFor(COMM_PHOTOS, id).forEach((p, i) => {
      const fr = photoFrame('comm', p, { width: 1.05, bright, frameColor: 0xb08a3e });
      if (!fr) return;
      fr.position.set(x + i * 1.35, 1.55, wallZ);
      fr.rotation.y = ry;
      k.root.add(fr);
    });
  };
  hang(C.insulation.id, -13.9, 0, 13.7);
  hang(C.atlantic.id, -13.9, 0, 18.2);
  hang(C.signal.id, 13.9, Math.PI, 17.4);
  void SEA;
  void C_COLOR;

  return {
    update(dt) {
      globe.rotation.y += dt * 0.12;
    }
  };
}
