// 보링 컴퍼니 관(PRD 4-6): 터널처럼 길게 뻗은 방 — 굴착기 단면 모형, 터널 파기, 지하 루프 탑승, 터널 지름과 비용, 하이퍼루프 구상, 퀴즈.
//
// 방 34 × 20 m(가운데 [0, 0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 6.6]).
//  가운데 뒤: 굴착기 단면 모형(긴 받침)  ·  동쪽: 터널 파기(바깥 장면)·지하 루프 탑승(바깥 장면)
//  서쪽: 터널 지름과 비용 · 하이퍼루프 구상  ·  입구 쪽: 퀴즈. 벽에는 도해 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { getHall } from '../../registry';
import { darkMetal, emissive } from '../../kit/mats';
import { lightPool } from '../../kit/fx';
import { TEXT } from './data';
import { buildCutaway, type CutawayDisplay } from './cutaway';
import { ORANGE } from './consts';
import { DigExperience, buildDigMini } from './dig';
import { RideExperience, buildRideMini } from './ride';
import { DiameterExperience, buildDiameterModel, type DiameterModel } from './diameter';
import { HyperExperience, buildHyperModel, type HyperModel } from './hyper';
import { buildCutterHead } from './tbm';
import { mergeStatic } from '../../kit/merge';
import { person } from './props';
import { textSprite } from '../../kit/text';
import { drawHyper, drawProof, drawRule, drawSteps, drawVegas, drawWhy } from './panels';

const W = 34;
const D = 20;
const H = 5.6;

/** 천장을 받치는 터널 갈빗대(타원 아치)와 빛 줄 — 방이 터널 안처럼 보이게 */
function vaultRibs(kit: HallKit): void {
  const ribs: THREE.BufferGeometry[] = [];
  const glows: THREE.BufferGeometry[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (W / n) * (i + 0.5);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 36; k++) {
      const a = Math.PI * (k / 36);
      pts.push(new THREE.Vector3(x, 4.4 + Math.sin(a) * 1.05, -Math.cos(a) * (D / 2 - 0.12)));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    ribs.push(new THREE.TubeGeometry(c, 48, 0.09, 8, false));
    const pts2 = pts.map((p) => new THREE.Vector3(p.x, p.y - 0.12, p.z * 0.985));
    glows.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 48, 0.022, 6, false));
  }
  // 밝은 전시장: 검은 갈비 대신 콘크리트 같은 밝은 회색(터널 세그먼트 느낌은 남긴다)
  kit.root.add(new THREE.Mesh(mergeGeometries(ribs)!, kit.bright ? new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.7, metalness: 0.1 }) : darkMetal({ color: 0x2c3138, rough: 0.5 })));
  kit.root.add(new THREE.Mesh(mergeGeometries(glows)!, emissive(ORANGE, 3.2)));
}

export default function createHall(): Hall {
  const entry = getHall('boring')!;
  let cut: CutawayDisplay | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let clipWas = false;
  let digMini: ReturnType<typeof buildDigMini> | null = null;
  let rideMini: ReturnType<typeof buildRideMini> | null = null;
  let dia: DiameterModel | null = null;
  let hyper: HyperModel | null = null;
  let quizObj: { object: THREE.Group; tick(t: number): void } | null = null;
  let hero: { tick(dt: number): void } | null = null;
  return {
    id: 'boring',
    name: TEXT.title,
    color: entry.color,
    build(kit: HallKit): void {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: ORANGE,
        color2: entry.color2,
        doors: [{ to: 'lobby', label: TEXT.door.label, kicker: TEXT.door.kicker, wall: 's', offset: 0, color: 0xbfd6ff }]
      });
      vaultRibs(kit);
      renderer = kit.renderer;
      clipWas = renderer.localClippingEnabled;
      renderer.localClippingEnabled = true; // 단면 모형을 자르는 평면(나갈 때 원래대로)

      // 1. 굴착기 단면 모형(가운데 뒤, 긴 받침)
      cut = buildCutaway(kit, [-1.5, -3.6]);

      // 2. 터널 파기(동쪽 뒤)
      digMini = buildDigMini();
      kit.station({ id: 'dig', title: TEXT.names.dig, pos: [8.6, -5.0], object: digMini.object, size: 1.0, height: 0.55, experience: new DigExperience(kit), verb: TEXT.verbs.dig });

      // 3. 지하 루프 탑승(동쪽)
      rideMini = buildRideMini();
      kit.station({ id: 'ride', title: TEXT.names.ride, pos: [12.8, 1.6], object: rideMini.object, size: 1.1, height: 0.5, experience: new RideExperience(kit), verb: TEXT.verbs.ride });

      // 4. 터널 지름과 비용(서쪽 뒤)
      dia = buildDiameterModel();
      const diaObj = new THREE.Group();
      diaObj.add(dia.object);
      kit.station({ id: 'diameter', title: TEXT.names.diameter, pos: [-11.2, -4.6], object: diaObj, size: 1.35, height: 0.5, experience: new DiameterExperience(kit, dia, diaObj), verb: TEXT.verbs.diameter });

      // 5. 하이퍼루프 구상(서쪽)
      hyper = buildHyperModel();
      const hyObj = new THREE.Group();
      hyObj.add(hyper.object);
      kit.station({ id: 'hyper', title: TEXT.names.hyper, pos: [-12.6, 2.0], object: hyObj, size: 1.4, height: 0.5, experience: new HyperExperience(kit, hyper, hyObj), verb: TEXT.verbs.hyper });

      // 6. 퀴즈(들어서는 쪽 오른편)
      quizObj = quizObject();
      kit.station({ id: 'quiz', title: TEXT.names.quiz, pos: [6.2, 6.0], object: quizObj.object, size: 0.75, height: 0.35, quiz: TEXT.quiz.items, verb: TEXT.quiz.verb, spot: false });
      const qp = lightPool(1.9, ORANGE, 0.2);
      qp.position.set(6.2, 0.015, 6.0);
      kit.root.add(qp);

      // 벽 패널
      const P = TEXT.panels;
      const nz = -D / 2 + 0.06;
      kit.panel({ title: P.proof.title, kicker: P.proof.kicker, body: P.proof.body, color: ORANGE, pos: [-9.2, nz], y: 2.7, width: 3.6, ratio: 0.62, draw: drawProof });
      kit.panel({ title: P.steps.title, kicker: P.steps.kicker, body: P.steps.body, color: ORANGE, pos: [-1.5, nz], y: 3.0, width: 4.6, ratio: 0.5, draw: drawSteps, drawAt: 'bottom' });
      kit.panel({ title: P.rule.title, kicker: P.rule.kicker, body: P.rule.body, color: ORANGE, pos: [5.4, nz], y: 2.7, width: 3.6, ratio: 0.62, draw: drawRule });
      kit.panel({ title: P.vegas.title, kicker: P.vegas.kicker, body: P.vegas.body, color: ORANGE, pos: [12.6, nz], y: 2.7, width: 3.8, ratio: 0.8, draw: drawVegas, drawAt: 'bottom' });
      kit.panel({ title: P.hyper.title, kicker: P.hyper.kicker, body: P.hyper.body, color: 0x7fb2ff, pos: [-W / 2 + 0.06, 2.0], rotY: Math.PI / 2, y: 2.7, width: 3.4, ratio: 0.62, draw: drawHyper });
      kit.panel({ title: P.why.title, kicker: P.why.kicker, body: P.why.body, color: ORANGE, pos: [W / 2 - 0.06, 1.6], rotY: -Math.PI / 2, y: 2.7, width: 3.4, ratio: 0.62, draw: drawWhy });

      // 큰 커터 헤드: 들어서면 오른쪽 앞에 보이는 가운데 바닥(비어 어둡던 곳)에. 서쪽 전시대 앞을 막지 않는다
      hero = heroHead(kit, [3.6, 1.2]);
      kit.spawn(0, 6.6, Math.PI);
    },
    update(dt: number, t: number): void {
      cut?.update(dt, t);
      digMini?.tick(dt, t);
      rideMini?.tick(dt, t);
      dia?.tick(dt, t);
      hyper?.tick(dt, t);
      quizObj?.tick(t);
      hero?.tick(dt);
    },
    dispose(): void {
      cut?.dispose();
      if (renderer) renderer.localClippingEnabled = clipWas;
      renderer = null;
      cut = null;
      digMini = null;
      rideMini = null;
      dia = null;
      hyper = null;
      quizObj = null;
      hero = null;
    }
  };
}

/** 퀴즈 전시대 위 물건: 굴착기 날(커터)을 단순화한 돌아가는 원판과 물음표 느낌의 빛 고리 */
function quizObject(): { object: THREE.Group; tick(t: number): void } {
  const g = new THREE.Group();
  const disc = new THREE.Group();
  disc.scale.setScalar(1.35);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 32), new THREE.MeshStandardMaterial({ color: 0x59626d, metalness: 0.9, roughness: 0.35 }));
  face.rotation.x = Math.PI / 2;
  disc.add(face);
  const spokeM = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 0.6, roughness: 0.3 });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.08), spokeM);
    spoke.position.set(Math.cos(a + Math.PI / 2) * 0.17, Math.sin(a + Math.PI / 2) * 0.17, 0.05);
    spoke.rotation.z = a;
    disc.add(spoke);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 8, 40), emissive(ORANGE, 4));
  disc.add(ring);
  disc.position.y = 0.75;
  g.add(disc);
  return {
    object: g,
    tick(t: number): void {
      disc.rotation.z = -t * 0.8;
      disc.position.y = 0.75 + Math.sin(t * 1.6) * 0.04;
    }
  };
}

/** 크기를 가늠하게 하는 큰 커터 헤드(지름 약 3.6 m 터널을 파는 크기)와 사람 인형 — 방 가운데 */
function heroHead(kit: HallKit, pos: [number, number]): { tick(dt: number): void } {
  const [hx, hz] = pos;
  const yaw = Math.atan2(0 - hx, 6.6 - hz); // 들어서는 자리 [0, 6.6] 를 바라본다
  const g = new THREE.Group();
  g.position.set(hx, 0, hz);
  g.rotation.y = yaw;
  const mk = (c: number, r: number, m: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: 1.5 });
  const head = buildCutterHead({
    steel: (c = 0x8791a0, r = 0.38, m = 0.9) => mk(c, r, m),
    graphite: mk(0x5a626e, 0.42, 0.75),
    orange: mk(ORANGE, 0.42, 0.35),
    bright: mk(0xdfe3e8, 0.34, 0.55)
  }, kit.quality === 'low' ? 32 : 56, kit.quality === 'low');
  const spin = new THREE.Group();
  spin.add(head);
  const holder = new THREE.Group();
  holder.add(spin);
  holder.scale.setScalar(0.95);
  holder.rotation.y = -Math.PI / 2; // 축 x → +z
  holder.position.set(0, 2.3, 0);
  g.add(holder);
  // 받침대: 낮은 둥근 판 + 뒤 기둥 두 개
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.28, 48), darkMetal({ color: 0x1d2128, rough: 0.3 }));
  base.position.y = 0.14;
  g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.03, 6, 72), emissive(ORANGE, 4));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.29;
  g.add(ring);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.0, 0.5), darkMetal({ color: 0x2c3138 }));
    post.position.set(sx * 1.3, 1.25, -0.55);
    g.add(post);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 20), darkMetal({ color: 0x59626d }));
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, 2.3, -0.75);
  g.add(axle);
  // 사람 인형(키 1.66 m)
  const p = person(1.66, 0xe9edf2);
  p.position.set(2.7, 0, 1.0);
  p.rotation.y = -0.9;
  g.add(p);
  const tag = textSprite(TEXT.signs.cutter, 0.2, { size: 60, bg: 'rgba(8,10,14,0.82)', color: '#ffd08a', glow: '#f08a24', pad: 22, radius: 24, weight: 800 });
  tag.position.set(0, 4.35, 0.2);
  g.add(tag);
  mergeStatic(g, [holder]);
  kit.root.add(g);
  kit.collider.addBox(hx, hz, 2.3, 2.3, 0);
  kit.spot({ target: [hx, 2.2, hz], from: [hx + 1.4, 5.2, hz + 2.6], intensity: 230, angle: 0.5, coneOpacity: 0.06 });
  const pool = lightPool(3.2, ORANGE, 0.16);
  pool.position.set(hx, 0.012, hz);
  kit.root.add(pool);
  return {
    tick(dt: number): void {
      spin.rotation.x -= dt * 0.35;
    }
  };
}
