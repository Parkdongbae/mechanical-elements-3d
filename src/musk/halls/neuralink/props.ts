// 전시대 모형: 임상 시험(사람 모양 말 20개), 블라인드사이트(개발 중 눈), 퀴즈, 벽 패널 도해.

import * as THREE from 'three';
import { darkMetal, emissive, gloss, hologram } from '../../kit/mats';
import { FONT, textSprite } from '../../kit/text';
import { glowSprite } from '../../kit/fx';
import { TEXT } from './data';

export interface Prop {
  object: THREE.Group;
  update(dt: number, t: number): void;
}

/** 임상 시험: 사람 모양 말 20개가 둥글게 서 있다(첫 이식자는 금빛) */
export function buildTrial(): Prop {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const N = 20;
  // 사람 모양 말: 다리·엉덩이·허리·가슴·어깨가 이어진 몸(회전체를 옆으로 넓힘) + 머리
  const prof: [number, number][] = [
    [0.0, 0.0], [0.07, 0.0], [0.072, 0.012], [0.058, 0.03], [0.05, 0.2], [0.062, 0.25], [0.072, 0.29],
    [0.06, 0.34], [0.066, 0.39], [0.082, 0.44], [0.085, 0.47], [0.07, 0.495], [0.03, 0.51], [0.024, 0.54], [0.0, 0.545]
  ];
  const bodyGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  bodyGeo.scale(1.35, 1, 0.85);
  const headGeo = new THREE.SphereGeometry(0.06, 20, 14);
  headGeo.scale(0.92, 1.08, 0.98);
  const bodies = new THREE.InstancedMesh(bodyGeo, gloss(0xffffff, 0.25), N);
  const heads = new THREE.InstancedMesh(headGeo, gloss(0xffffff, 0.25), N);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const ring = i < 6 ? 0 : 1;
    const idx = ring === 0 ? i : i - 6;
    const cnt = ring === 0 ? 6 : 14;
    const r = ring === 0 ? 0.42 : 0.98;
    const a = (idx / cnt) * Math.PI * 2 + (ring ? 0.2 : 0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 - a); // 바깥을 본다
    const sc = 0.92 + ((i * 37) % 10) / 60;
    m4.compose(new THREE.Vector3(x, 0, z), q, one.clone().multiplyScalar(sc));
    bodies.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, 0.6 * sc, z), q, one.clone().multiplyScalar(sc));
    heads.setMatrixAt(i, m4);
    c.set(i === 0 ? 0xffd36e : 0xcdb4ff);
    bodies.setColorAt(i, c);
    heads.setColorAt(i, c);
  }
  bodies.castShadow = true;
  heads.castShadow = true;
  spin.add(bodies, heads);
  // 위에 떠 있는 큰 글자
  const big = textSprite(TEXT.medical.over20, 0.34, { size: 96, color: '#ffffff', glow: '#9b5cf0' });
  big.position.set(0, 1.55, 0);
  g.add(big);
  const trial = textSprite(TEXT.medical.trial, 0.2, { size: 72, color: '#ffe3a8', glow: '#f0a020' });
  trial.position.set(0, 1.12, 0);
  g.add(trial);
  const halo = glowSprite(0x9b5cf0, 2.4, 0.2);
  halo.position.y = 1.4;
  g.add(halo);
  return {
    object: g,
    update(dt, t) {
      spin.rotation.y += dt * 0.12;
      void t;
    }
  };
}

/** 블라인드사이트: 개발 중 — 점선 윤곽만 있는 눈 모양 홀로그램 */
export function buildBlind(): Prop {
  const g = new THREE.Group();
  const eye = new THREE.Group();
  eye.position.y = 0.85;
  g.add(eye);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 40, 28), hologram(0x9b8cff, 1.4));
  eye.add(ball);
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.22, 40), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  iris.position.z = 0.455;
  eye.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshBasicMaterial({ color: 0x05060c }));
  pupil.position.z = 0.456;
  eye.add(pupil);
  // 점선 고리(빙글빙글) — 아직 만드는 중이라는 느낌
  const dash = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.01, 6, 90),
    new THREE.MeshBasicMaterial({ color: 0xffc16a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  dash.rotation.x = Math.PI / 2;
  dash.position.y = 0.85;
  g.add(dash);
  const dash2 = dash.clone();
  dash2.scale.setScalar(1.18);
  g.add(dash2);
  const tag = textSprite(TEXT.blind.tag, 0.3, { size: 100, color: '#ffe3a8', glow: '#f08a24', bg: 'rgba(40,20,0,0.5)' });
  tag.position.set(0, 1.62, 0.0);
  g.add(tag);
  const sub = textSprite(TEXT.blind.sub, 0.15, { size: 64, color: '#d8cfff', glow: '#9b5cf0' });
  sub.position.set(0, 1.35, 0.0);
  g.add(sub);
  return {
    object: g,
    update(dt, t) {
      eye.rotation.y = Math.sin(t * 0.5) * 0.5;
      eye.rotation.x = Math.sin(t * 0.37) * 0.15;
      dash.rotation.z += dt * 0.5;
      dash2.rotation.z -= dt * 0.3;
    }
  };
}

/** 퀴즈 전시대: 물음표 + 도는 빛 고리 */
export function buildQuiz(): Prop {
  const g = new THREE.Group();
  const q = textSprite('?', 0.9, { size: 220, color: '#ffffff', glow: '#9b5cf0', weight: 900 });
  q.position.y = 1.1;
  g.add(q);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.02, 10, 64), emissive(0xb87dff, 3));
  ring.position.y = 1.1;
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.014, 10, 64), emissive(0x7fe8ff, 3));
  ring2.position.y = 1.1;
  g.add(ring2);
  const halo = glowSprite(0x9b5cf0, 2.0, 0.35);
  halo.position.y = 1.1;
  g.add(halo);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.1, 32), darkMetal());
  base.position.y = 0.05;
  g.add(base);
  return {
    object: g,
    update(_dt, t) {
      ring.rotation.set(t * 0.8, t * 0.5, 0);
      ring2.rotation.set(-t * 0.6, t * 0.9, 1);
      q.position.y = 1.1 + Math.sin(t * 1.4) * 0.04;
    }
  };
}

// ───────── 벽 패널 도해 ─────────

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

/** 신경 세포 → 이식 장치 → 무선 → 컴퓨터 네 칸 */
export const drawChain: Draw = (g, x, y, w, h) => {
  const n = TEXT.wallIntro.stages.length;
  const cw = w / n;
  const cy = y + h * 0.42;
  const cols = ['#c9a2ff', '#ffffff', '#7fe8ff', '#8dffc2'];
  for (let i = 0; i < n; i++) {
    const cx = x + cw * (i + 0.5);
    g.save();
    g.shadowColor = cols[i]!;
    g.shadowBlur = 18;
    g.strokeStyle = cols[i]!;
    g.fillStyle = cols[i]!;
    g.lineWidth = 6;
    if (i === 0) {
      // 신경 세포: 둥근 몸 + 뻗는 가지
      g.beginPath();
      g.arc(cx, cy, h * 0.12, 0, Math.PI * 2);
      g.fill();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * h * 0.12, cy + Math.sin(a) * h * 0.12);
        g.lineTo(cx + Math.cos(a) * h * 0.26, cy + Math.sin(a) * h * 0.26);
        g.stroke();
      }
    } else if (i === 1) {
      g.beginPath();
      g.arc(cx, cy, h * 0.2, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, h * 0.1, 0, Math.PI * 2);
      g.fill();
    } else if (i === 2) {
      for (let k = 1; k <= 3; k++) {
        g.beginPath();
        g.arc(cx - h * 0.14, cy, h * 0.1 * k, -0.9, 0.9);
        g.stroke();
      }
    } else {
      g.strokeRect(cx - h * 0.24, cy - h * 0.16, h * 0.48, h * 0.32);
      g.fillRect(cx - h * 0.1, cy + h * 0.16, h * 0.2, h * 0.06);
    }
    g.restore();
    g.font = `800 ${Math.round(h * 0.11)}px ${FONT}`;
    g.fillStyle = '#e8e3ff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(TEXT.wallIntro.stages[i]!, cx, y + h * 0.88);
    if (i < n - 1) {
      g.fillStyle = '#b8a6ff';
      g.font = `900 ${Math.round(h * 0.16)}px ${FONT}`;
      g.fillText('›', cx + cw / 2, cy);
    }
  }
};

/** 신경 세포 하나와 스파이크 파형 */
export const drawNeuron: Draw = (g, x, y, w, h) => {
  const cx = x + w * 0.25;
  const cy = y + h * 0.5;
  g.save();
  g.shadowColor = '#c9a2ff';
  g.shadowBlur = 16;
  g.strokeStyle = '#c9a2ff';
  g.lineWidth = 5;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a + 0.3) * h * 0.25, cy + Math.sin(a + 0.3) * h * 0.25, cx + Math.cos(a) * h * 0.38, cy + Math.sin(a) * h * 0.38);
    g.stroke();
  }
  g.fillStyle = '#e4d0ff';
  g.beginPath();
  g.arc(cx, cy, h * 0.13, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // 파형
  const x0 = x + w * 0.5;
  const x1 = x + w * 0.96;
  const base = y + h * 0.58;
  g.strokeStyle = '#7fe8ff';
  g.lineWidth = 4;
  g.shadowColor = '#7fe8ff';
  g.shadowBlur = 12;
  g.beginPath();
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const px = x0 + (x1 - x0) * u;
    const s1 = Math.exp(-(((u - 0.28) / 0.025) ** 2));
    const s2 = Math.exp(-(((u - 0.7) / 0.025) ** 2));
    const py = base - (s1 + s2) * h * 0.34 + (Math.sin(u * 60) * 0.01 * h);
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.shadowBlur = 0;
  g.font = `800 ${Math.round(h * 0.1)}px ${FONT}`;
  g.fillStyle = '#e8e3ff';
  g.textAlign = 'center';
  g.fillText(TEXT.wallNeuron.labels[1]!, (x0 + x1) / 2, y + h * 0.9);
  g.fillText(TEXT.wallNeuron.labels[0]!, cx, y + h * 0.93);
};

/** 연표 */
export const drawTimeline: Draw = (g, x, y, w, h) => {
  const marks = TEXT.wallTimeline.marks;
  const ly = y + h * 0.4;
  g.strokeStyle = '#c9a2ff';
  g.lineWidth = 6;
  g.shadowColor = '#9b5cf0';
  g.shadowBlur = 14;
  g.beginPath();
  g.moveTo(x + w * 0.06, ly);
  g.lineTo(x + w * 0.94, ly);
  g.stroke();
  g.shadowBlur = 0;
  marks.forEach((m, i) => {
    const px = x + w * (0.14 + (i / (marks.length - 1)) * 0.72);
    g.fillStyle = i === 1 ? '#ffd36e' : '#e4d0ff';
    g.beginPath();
    g.arc(px, ly, h * 0.07, 0, Math.PI * 2);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${Math.round(h * 0.13)}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(m.year, px, ly - h * 0.22);
    g.font = `700 ${Math.round(h * 0.095)}px ${FONT}`;
    g.fillStyle = '#d8cfff';
    g.fillText(m.note, px, ly + h * 0.24);
  });
};

