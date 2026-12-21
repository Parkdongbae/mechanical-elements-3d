// build-now-merdeka 「메르데카 118 (지금)」: 80분의 1 탑 모형(깎은 보석처럼 세모 면이 엇갈린 몸통 → 좁아지는 머리 → 긴 첨탑) +
// 곁에 같은 비율·같은 바닥 높이로 그린 윤곽 판(메르데카 118 · 페트로나스 트윈 타워 · 타이베이 101 · 부르즈 할리파를 한 자리에 겹침).
// 윤곽을 고르면 그 건물의 높이 선이 판과 모형을 가로질러 켜진다. 높이는 값 표(B208·B207·B205·B201)의 건축 높이, 비율은 주인 west/towers.ts 의 SCALE.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, type TagItem, roundPlinth, light, COOL } from '../common';
import { MINE, TALL } from '../data';
import { Board, Demo, backBoard, demoButton, focusFit, head, tail, txt } from '../ui';
import { SCALE, TOWER_H, PERSON_H } from '../west/towers';
import { type Disp } from './util';

const T = TALL.merdeka;
const U = TALL.ui.merdeka;

export const MERDEKA_POS: [number, number] = [18.6, -8.2];
const MX = MERDEKA_POS[0];
const MZ = MERDEKA_POS[1];
const PH = 0.3;
// 윤곽 판
const BX = 21.75;
const BZ = -8.6;
const BWD = 3.7;
const BHT = 11.2;
const PPM = 1600 / BHT; // 판 1 m 당 화소

const H = TOWER_H.merdeka;
/** 순서: 메르데카 · 페트로나스 · 타이베이 · 부르즈 */
const HS = [TOWER_H.merdeka, TOWER_H.petronas, TOWER_H.taipei, TOWER_H.burj];
const COLS = ['#8fe3ff', '#c9d2dc', '#7ee08a', '#5aa8ff'];

/** 메르데카 118 몸통: 여덟 모 고리를 층마다 엇갈려 돌려 세모 면을 만든다(평평한 음영) */
function merdekaGeo(): { body: THREE.BufferGeometry; spire: THREE.BufferGeometry } {
  const N = 8;
  // [높이 비율, 반지름(m)]
  const prof: [number, number][] = [
    [0, 0.44],
    [0.08, 0.45],
    [0.18, 0.44],
    [0.28, 0.42],
    [0.38, 0.4],
    [0.47, 0.37],
    [0.55, 0.335],
    [0.62, 0.29],
    [0.68, 0.23],
    [0.72, 0.16],
    [0.755, 0.1],
    [0.78, 0.055]
  ];
  const pos: number[] = [];
  const ring = (k: number): THREE.Vector3[] => {
    const [f, r] = prof[k]!;
    const off = k % 2 ? Math.PI / N : 0;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = off + (i * Math.PI * 2) / N;
      // 앞뒤로 조금 납작한 평면(건물은 한쪽이 길다)
      pts.push(new THREE.Vector3(Math.cos(a) * r, f * H, Math.sin(a) * r * 0.86));
    }
    return pts;
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let k = 0; k < prof.length - 1; k++) {
    const A = ring(k);
    const B = ring(k + 1);
    const odd = k % 2 === 1;
    for (let i = 0; i < N; i++) {
      const i1 = (i + 1) % N;
      if (!odd) {
        // A 가 0, B 가 반 칸 돌아감
        tri(A[i]!, B[i]!, A[i1]!);
        tri(A[i1]!, B[i]!, B[i1]!);
      } else {
        tri(A[i]!, B[i1]!, A[i1]!);
        tri(A[i]!, B[i]!, B[i1]!);
      }
    }
  }
  // 아랫면 막기
  const A0 = ring(0);
  for (let i = 0; i < N; i++) tri(new THREE.Vector3(0, 0, 0), A0[(i + 1) % N]!, A0[i]!);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.computeVertexNormals();
  const top = prof[prof.length - 1]!;
  const sp = new THREE.CylinderGeometry(0.006, top[1] * 0.9, H * (1 - top[0]), 8);
  sp.translate(0, H * top[0] + (H * (1 - top[0])) / 2, 0);
  return { body, spire: sp };
}

/** 윤곽(옆모습) 반너비 표 — [높이 비율, 반너비(m, 모형)] */
const OUTLINES: [number, number][][] = [
  // 메르데카
  [
    [0, 0.44],
    [0.18, 0.44],
    [0.47, 0.37],
    [0.62, 0.29],
    [0.72, 0.16],
    [0.78, 0.055],
    [1, 0.006]
  ],
  // 페트로나스(두 탑을 한 윤곽으로 — 두 탑 바깥 가장자리)
  [
    [0, 0.59],
    [0.58, 0.59],
    [0.58, 0.55],
    [0.7, 0.55],
    [0.7, 0.51],
    [0.8, 0.51],
    [0.87, 0.47],
    [0.93, 0.42],
    [1, 0.36]
  ],
  // 타이베이 101
  [
    [0, 0.25],
    [0.07, 0.25],
    [0.07, 0.19],
    [0.77, 0.23],
    [0.82, 0.15],
    [0.9, 0.065],
    [0.9, 0.025],
    [1, 0.003]
  ],
  // 부르즈 할리파
  [
    [0, 0.46],
    [0.15, 0.42],
    [0.3, 0.37],
    [0.45, 0.3],
    [0.6, 0.22],
    [0.7, 0.13],
    [0.78, 0.06],
    [1, 0.004]
  ]
];

export function buildMerdeka(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  roundPlinth(c, MX, MZ, 0.85, PH, true);
  const g = merdekaGeo();
  const glass = c.P.get('bd:tallFacet', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fb6c8 : 0x7f9ab0, metalness: 0.75, roughness: 0.16, flatShading: true }));
  const body = new THREE.Mesh(g.body, glass);
  body.position.set(MX, PH, MZ);
  const spire = new THREE.Mesh(g.spire, c.M.steel);
  spire.position.set(MX, PH, MZ);
  // 아래 받침 건물(낮은 단)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 1.0), c.M.concrete);
  podium.position.set(MX, PH + 0.06, MZ);
  c.statics.add(body, spire, podium);

  // ── 윤곽 판(같은 비율, 바닥 = 받침 윗면) ──
  let sel = -1; // -1 = 모두
  const board = new Board(Math.round(BWD * PPM), 1600, BWD, BHT, (gg, w, h) => {
    gg.fillStyle = 'rgba(8,14,22,0.82)';
    gg.fillRect(0, 0, w, h);
    const ground = h - 4;
    const yOf = (m: number): number => ground - m * PPM;
    // 눈금(모형 1 m 마다 가는 선 — 숫자 없음)
    gg.strokeStyle = 'rgba(255,255,255,0.08)';
    gg.lineWidth = 2;
    for (let m = 1; m < BHT; m++) {
      gg.beginPath();
      gg.moveTo(0, yOf(m));
      gg.lineTo(w, yOf(m));
      gg.stroke();
    }
    const cx = w * 0.4;
    const drawOutline = (i: number, on: boolean): void => {
      const pr = OUTLINES[i]!;
      const hh = HS[i]!;
      gg.beginPath();
      pr.forEach(([f, r], k) => {
        const px = cx - r * PPM;
        const py = yOf(f * hh);
        if (k === 0) gg.moveTo(px, py);
        else gg.lineTo(px, py);
      });
      for (let k = pr.length - 1; k >= 0; k--) {
        const [f, r] = pr[k]!;
        gg.lineTo(cx + r * PPM, yOf(f * hh));
      }
      gg.closePath();
      if (on) {
        gg.fillStyle = COLS[i]! + '33';
        gg.fill();
      }
      gg.strokeStyle = COLS[i]!;
      gg.globalAlpha = on ? 1 : 0.4;
      gg.lineWidth = on ? 7 : 4;
      gg.stroke();
      gg.globalAlpha = 1;
    };
    // 큰 것부터(작은 것이 위에 보이게)
    [3, 0, 2, 1].forEach((i) => drawOutline(i, sel === -1 || sel === i));
    // 높이 선과 이름
    [3, 0, 2, 1].forEach((i) => {
      if (sel !== -1 && sel !== i) return;
      const y = yOf(HS[i]!);
      gg.strokeStyle = COLS[i]!;
      gg.lineWidth = 4;
      gg.setLineDash([18, 10]);
      gg.beginPath();
      gg.moveTo(0, y);
      gg.lineTo(w, y);
      gg.stroke();
      gg.setLineDash([]);
      txt(gg, `${U.names[i]} ${U.heights[i]}`, w - 16, y - 14, 34, COLS[i]!, 'right', 800);
    });
    // 사람(같은 비율 — 아주 작다)
    const ph = PERSON_H * PPM;
    gg.fillStyle = '#ffd24a';
    gg.fillRect(w * 0.85 - 3, ground - ph, 6, ph);
    txt(gg, `↓ ${U.person}`, w * 0.85, ground - 34, 28, '#ffd24a', 'center', 800);
    txt(gg, U.board, 20, 50, 38, '#ffffff', 'left', 800);
  }, { transparent: true });
  board.mesh.position.set(BX, PH + BHT / 2, BZ);
  kit.root.add(board.mesh);
  // 판 틀(정적)
  const frameMat = c.M.frame;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, BHT + PH, 0.08), frameMat);
    post.position.set(BX + s * (BWD / 2 + 0.04), (BHT + PH) / 2, BZ - 0.02);
    c.statics.add(post);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(BWD + 0.4, PH, 0.6), c.M.plinth);
  foot.position.set(BX, PH / 2, BZ);
  c.statics.add(foot);
  c.kit.collider.addBox(BX, BZ, BWD / 2 + 0.25, 0.35);
  // 뒷면(북쪽): 비치는 판이라 뒤에서는 기둥 둘만 보이고 그 사이를 지나갈 수 없어 「보이지 않는 벽」처럼 느껴진다 — 어두운 뒷판과 전시 이름을 붙인다
  const backPlain = new THREE.Mesh(new THREE.PlaneGeometry(BWD, BHT), new THREE.MeshBasicMaterial({ color: c.bright ? 0xdfe4ea : 0x1b222c, toneMapped: false }));
  backPlain.rotation.y = Math.PI;
  backPlain.position.set(BX, PH + BHT / 2, BZ - 0.035);
  c.statics.add(backPlain);
  const backText = backBoard(BWD, 1.4, TALL.merdeka.title, MINE.common.backHint, c.bright, TALL.common.kickerNow);
  backText.mesh.position.set(BX, PH + 1.5, BZ - 0.045);
  c.statics.add(backText.mesh);

  // 높이 선(모형과 판을 가로지르는 빛 막대)
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x8fe3ff, toneMapped: false, transparent: true, opacity: 0.95 });
  const hl = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), lineMat);
  const x0 = MX - 0.9;
  const x1 = BX - BWD / 2;
  hl.scale.x = x1 - x0;
  hl.position.set((x0 + x1) / 2, PH + H, (MZ + BZ) / 2);
  kit.root.add(hl);

  tags.push(
    { text: U.tagModel, pos: [MX, 0.16, MZ + 1.1], pitch: 0.6, color: COOL },
    { text: U.scale, pos: [MX + 1.6, 0.1, MZ + 1.55], pitch: 0.7, color: 0x8a9aa0 },
    { text: U.asOf, pos: [MX - 1.1, PH + 0.9, MZ + 0.4], color: COOL }
  );
  light(c, [MX + 0.8, 12.6, MZ + 4.2], [MX, H * 0.6, MZ], { intensity: 700, angle: 0.24, lens: 'cool', color: 0xe6f2ff });
  light(c, [BX, 12.6, BZ + 4.6], [BX, 5.5, BZ], { intensity: 300, angle: 0.3, lens: 'cool', color: 0xe6f2ff });

  const setSel = (i: number): void => {
    sel = i;
    board.redraw();
    const hh = i < 0 ? H : HS[i]!;
    hl.position.y = PH + hh;
    lineMat.color.set(i < 0 ? COLS[0]! : COLS[i]!);
  };

  let x: ExperienceCtx | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let choice: { set(i: number): void } | null = null;
  const demo = new Demo();
  /** 윤곽 하나 고르기(i = 0~3, 4 = 모두) */
  const pickOutline = (i: number, silent = false): void => {
    if (!silent) sfx('blip', 0.4);
    const k = i >= U.names.length ? -1 : i;
    setSel(k);
    choice?.set(i);
    if (k >= 0) card?.set(U.heights[k]!, U.names[k]!, U.line);
    else card?.set(U.heights[0]!, U.names[0]!, U.all);
  };
  const exp: Experience = {
    enter(cx) {
      x = cx;
      head(cx, T, TALL.common.kickerNow);
      cx.panel.text([U.pick], 'mk-exp-note');
      const labels = [...U.names, U.all];
      choice = cx.panel.choices(labels, (i) => {
        demo.stop();
        pickOutline(i);
      }, 0);
      card = cx.panel.card();
      pickOutline(0, true);
      // 시범 보기: 메르데카 118 → 페트로나스 → 타이베이 101 → 부르즈 할리파 → 모두 겹쳐 보기
      demoButton(cx, () => demo.start([0, 1, 2, 3, 4].map((i) => [i * 2.2, () => pickOutline(i)] as [number, () => void])));
      tail(cx, T);
      cx.panel.text([U.scale, U.asOf], 'mk-exp-note');
      focusFit(cx, { pos: [MX + 1.6, 6.2, MZ + 13.5], target: [MX + 2.4, 5.4, MZ] }, [MX + 1.6, 5.4, MZ]);
      if (import.meta.env.DEV) (window as unknown as { __merdeka?: unknown }).__merdeka = { sel: setSel, state: () => ({ sel }) };
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      x = null;
      card = null;
      choice = null;
      setSel(-1);
      if (import.meta.env.DEV) delete (window as unknown as { __merdeka?: unknown }).__merdeka;
    }
  };
  setSel(-1);
  void SCALE;
  return {
    object: new THREE.Group(),
    experience: exp,
    update(_dt, t) {
      if (!x) lineMat.opacity = 0.55 + 0.35 * Math.sin(t * 1.2);
      else lineMat.opacity = 0.95;
    },
    dispose() {
      board.dispose();
    }
  };
}
