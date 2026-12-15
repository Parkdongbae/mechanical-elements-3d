// 「걷기 가르치기」 전용 장면: 둥근 연구실 바닥, 둘레 벽의 빛 띠, 과제별 길(평지·15도 오르막·징검다리), 연구용 네 발 로봇, 받침 표시.
// 길 좌표(course): 원점 = 출발선 가운데, +x = 앞(오르막이면 경사면을 따라), +y = 경사면에 수직 위, +z = 오른쪽.
// 물리(sim.ts)의 y(왼쪽)는 길 좌표 z = −y 다.

import * as THREE from 'three';
import { canvasTex } from '../../common';
import { FONT } from '../../../../../musk/kit/text';
import { Quad, LAB_STYLE, quadMats } from '../quad';
import { SupportViz } from '../viz';
import { STONE, type Task } from './sim';
import { TEXT } from '../../data';

export interface TeachWorld {
  group: THREE.Group;
  course: THREE.Group;
  quad: Quad;
  viz: SupportViz;
  sun: THREE.DirectionalLight;
  /** 과제 길 다시 짓기 */
  setTask(task: Task): void;
  dispose(): void;
}

function floorTex(): THREE.CanvasTexture {
  const S = 2048;
  const t = canvasTex(S, S, (g) => {
    const r = S / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, '#3a4554');
    grad.addColorStop(0.7, '#2c3542');
    grad.addColorStop(1, '#1c222b');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(160,200,240,0.16)';
    g.lineWidth = 2;
    const step = S / 40;
    for (let i = 0; i <= 40; i++) {
      g.beginPath();
      g.moveTo(i * step, 0);
      g.lineTo(i * step, S);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * step);
      g.lineTo(S, i * step);
      g.stroke();
    }
  });
  return t;
}

function laneTex(len: number, label: { start: string; goal: string }): THREE.CanvasTexture {
  const pxm = 160;
  const W = Math.min(4096, Math.round((len + 2) * pxm));
  const H = Math.round(1.4 * pxm);
  const k = W / ((len + 2) * pxm);
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#d9e2ec';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(40,60,90,0.08)';
    for (let i = 0; i < 2000; i++) g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    const X = (x: number): number => (x + 1) * pxm * k;
    // 0.5 m 눈금
    g.strokeStyle = 'rgba(40,70,110,0.35)';
    g.fillStyle = 'rgba(40,70,110,0.75)';
    g.font = `700 ${Math.round(30 * k + 6)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    for (let x = 0; x <= len + 0.001; x += 0.5) {
      g.lineWidth = Number.isInteger(x) ? 5 : 2;
      g.beginPath();
      g.moveTo(X(x), 0);
      g.lineTo(X(x), Number.isInteger(x) ? 36 : 20);
      g.stroke();
      g.beginPath();
      g.moveTo(X(x), H);
      g.lineTo(X(x), H - (Number.isInteger(x) ? 36 : 20));
      g.stroke();
      if (Number.isInteger(x) && x > 0 && x < len) g.fillText(`${x} m`, X(x), H - 40);
    }
    // 가운데 점선
    g.strokeStyle = 'rgba(61,127,196,0.45)';
    g.setLineDash([24, 18]);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(X(-1), H / 2);
    g.lineTo(X(len + 1), H / 2);
    g.stroke();
    g.setLineDash([]);
    // 출발·도착 선
    for (const [x, col, t] of [
      [0, '#3d7fc4', label.start],
      [len, '#2bb673', label.goal]
    ] as const) {
      g.fillStyle = col;
      g.fillRect(X(x) - 7, 0, 14, H);
      // 거리 눈금 글과 같은 방향(체험 카메라 쪽에서 바로 읽힘)으로 선 바깥쪽에 쓴다
      g.save();
      g.font = `900 ${Math.round(40 * k + 8)}px ${FONT}`;
      g.textBaseline = 'middle';
      g.textAlign = x === 0 ? 'right' : 'left';
      g.fillText(t, X(x) + (x === 0 ? -24 : 24), H / 2);
      g.restore();
    }
  });
}

export function buildTeachWorld(lite: boolean): TeachWorld {
  const group = new THREE.Group();
  group.name = 'teach-world';
  // 바닥
  const fg = new THREE.CircleGeometry(22, 64);
  fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.7, metalness: 0.1 }));
  floor.receiveShadow = true;
  floor.position.y = -0.001;
  group.add(floor);
  // 둘레 벽과 빛 띠
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 6, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.8, side: THREE.BackSide }));
  wall.position.y = 3;
  group.add(wall);
  for (const y of [1.2, 3.6]) {
    const strip = new THREE.Mesh(new THREE.CylinderGeometry(21.9, 21.9, 0.08, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x8fc4ff, side: THREE.BackSide }));
    strip.position.y = y;
    group.add(strip);
  }
  // 둘레의 시험대 모형(장식): 낮은 상자들
  const propM = new THREE.MeshStandardMaterial({ color: 0x3a4452, roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9 + (i % 3) * 0.4, 0.8), propM);
    b.position.set(Math.cos(a) * 17, b.geometry.parameters.height / 2, Math.sin(a) * 17);
    b.rotation.y = -a;
    b.castShadow = false;
    group.add(b);
  }
  // 빛
  const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x3a404a, 1.4);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-3, 8, 5);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -4;
  sc.right = 4;
  sc.top = 4;
  sc.bottom = -4;
  sc.near = 0.5;
  sc.far = 30;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun, sun.target);
  // 길
  const course = new THREE.Group();
  course.name = 'course';
  group.add(course);
  const laneGroup = new THREE.Group();
  course.add(laneGroup);
  const base = new THREE.Group();
  group.add(base);
  // 로봇
  const quad = new Quad(LAB_STYLE, quadMats(), 'teach-quad', lite);
  course.add(quad.group);
  const viz = new SupportViz({ feet: true, width: 0.02 });
  course.add(viz.group);
  const sideM = new THREE.MeshStandardMaterial({ color: 0x5a6778, roughness: 0.6, metalness: 0.2 });
  const stoneM = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.85 });
  const pitM = new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 1 });
  let laneMat: THREE.MeshStandardMaterial | null = null;

  const clear = (g: THREE.Group): void => {
    for (const o of [...g.children]) {
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      g.remove(o);
    }
  };

  const setTask = (task: Task): void => {
    clear(laneGroup);
    clear(base);
    laneMat?.map?.dispose();
    laneMat?.dispose();
    const L = task.length;
    const tex = laneTex(L, { start: TEXT.teach.course.start, goal: TEXT.teach.course.goal });
    laneMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const TH = 0.12;
    const piece = (x0: number, x1: number): void => {
      // 길 조각(윗면 그림은 전체 길 그림의 해당 부분)
      const g = new THREE.BoxGeometry(x1 - x0, TH, 1.4);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      // 윗면(+y, 면 번호 2)의 uv 를 길 그림 위치에 맞춘다
      for (let k = 8; k < 12; k++) {
        const u = uv.getX(k);
        uv.setX(k, (x0 + 1 + u * (x1 - x0)) / (L + 2));
      }
      const m = new THREE.Mesh(g, [sideM, sideM, laneMat!, sideM, sideM, sideM]);
      m.position.set((x0 + x1) / 2, -TH / 2, 0);
      m.receiveShadow = true;
      laneGroup.add(m);
    };
    if (task.gap && task.stones) {
      piece(-1, task.gap[0]);
      piece(task.gap[1], L + 1);
      // 구덩이
      const pit = new THREE.Mesh(new THREE.BoxGeometry(task.gap[1] - task.gap[0], 0.02, 1.4), pitM);
      pit.position.set((task.gap[0] + task.gap[1]) / 2, -0.9, 0);
      laneGroup.add(pit);
      for (const s of [-0.7, 0.7]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(task.gap[1] - task.gap[0], 0.9, 0.04), sideM);
        w.position.set((task.gap[0] + task.gap[1]) / 2, -0.45, s);
        laneGroup.add(w);
      }
      // 디딤돌(기둥)
      for (const st of task.stones) {
        const z = st.track === 0 ? -0.175 : 0.175;
        const w = st.x1 - st.x0;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, 0.22), stoneM);
        pillar.position.set((st.x0 + st.x1) / 2, -0.45, z);
        pillar.castShadow = pillar.receiveShadow = true;
        laneGroup.add(pillar);
        const top = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.012, 0.2), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 }));
        top.position.set((st.x0 + st.x1) / 2, 0.006, z);
        laneGroup.add(top);
      }
      void STONE;
    } else piece(-1, L + 1);
    // 오르막: 길을 기울이고 아래를 쐐기로 받친다
    course.rotation.set(0, 0, task.slope);
    const cx = (L / 2) * Math.cos(task.slope);
    course.position.set(-cx, task.slope > 0 ? 0.12 + Math.sin(task.slope) : 0.12, 0);
    course.updateMatrixWorld(true);
    if (task.slope > 0) {
      const len = L + 2;
      const rise = len * Math.sin(task.slope);
      const run = len * Math.cos(task.slope);
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(run, 0);
      sh.lineTo(run, rise);
      sh.closePath();
      const wg = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false });
      wg.translate(0, 0, -0.7);
      const wedge = new THREE.Mesh(wg, sideM);
      // 길 시작(x = -1)의 월드 자리 아래에 맞춘다
      const start = new THREE.Vector3(-1, -0.12, 0).applyEuler(course.rotation).add(course.position);
      wedge.position.set(start.x, start.y - 0.001, 0);
      wedge.receiveShadow = true;
      base.add(wedge);
    }
  };

  return {
    group,
    course,
    quad,
    viz,
    sun,
    setTask,
    dispose() {
      quad.dispose();
      laneMat?.map?.dispose();
    }
  };
}
