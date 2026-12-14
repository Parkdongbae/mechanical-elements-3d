// 테슬라 관(PRD 4-1) — 네모 방 하나 52×30×7 m, 로비 문은 남쪽 벽 가운데.
// 구역: 서쪽 B 기술 연구실(tech/), 가운데 A 차종 전시장(showroom/), 동쪽 C 자율주행 연구실(auto/),
// 북쪽 벽 앞 D 운전 체험(drive/). 이 파일은 방·문·구역 배치·관 마지막 퀴즈 전시대를 맡는다.

import * as THREE from 'three';
import type { Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { getHall } from '../../registry';
import { darkMetal, emissive } from '../../kit/mats';
import { glowSprite } from '../../kit/fx';
import type { Zone } from './zone';
import { buildShowroom } from './showroom';
import { buildTech } from './tech';
import { buildAutoLab } from './auto';
import { buildDrive } from './drive';
import { QUIZ, TEXT } from './data';
import { pedestalSet, sharedBegin, sharedEnd, spotsMerged } from './lights';

export const ROOM = { width: 52, depth: 30, height: 7 } as const;

/** 퀴즈 전시대 위 물음표 조형(빛나는 고리 + 떠 있는 물음표 대신 겹친 고리) */
function quizObject(color: number): { object: THREE.Group; tick(t: number): void } {
  const g = new THREE.Group();
  // 기둥 꼭대기에 빛 구슬이 꽂혀 있고 고리가 그 둘레를 돈다(떠 있는 물체 없음)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 1.2, 16), darkMetal({ color: 0x1a1e25 }));
  col.position.y = 0.6;
  g.add(col);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.34 - i * 0.08, 0.018, 8, 64), emissive(i === 1 ? 0xffffff : color, 4));
    r.position.y = 1.25;
    g.add(r);
    rings.push(r);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), emissive(color, 5));
  core.position.y = 1.25;
  g.add(core);
  const glow = glowSprite(color, 1.3, 0.5);
  glow.position.y = 1.25;
  g.add(glow);
  return {
    object: g,
    tick(t) {
      rings.forEach((r, i) => {
        r.rotation.x = t * (0.6 + i * 0.35);
        r.rotation.y = t * (0.4 - i * 0.2);
      });
      core.rotation.y = t;
    }
  };
}

export default function createHall(): Hall {
  const entry = getHall('tesla')!;
  let zones: Zone[] = [];
  let quiz: ReturnType<typeof quizObject> | null = null;
  return {
    id: 'tesla',
    name: TEXT.name,
    color: entry.color,
    build(kit: HallKit): void {
      const room = kit.room({
        shape: 'rect',
        width: ROOM.width,
        depth: ROOM.depth,
        height: ROOM.height,
        color: entry.color,
        color2: entry.color2,
        pillarEvery: 6.5,
        reflect: 0.5,
        doors: [{ to: 'lobby', label: TEXT.lobbyDoor.label, kicker: TEXT.lobbyDoor.kicker, wall: 's', offset: 0, color: 0xbfd6ff }]
      });
      // 천장 띠 조명(키트가 x = −13·0·13 에 단 흰 줄 3개)이 광택 바닥에 비쳐 통로 한가운데 「바닥에 그은 흰 줄」처럼 보인다
      // → 이 관에서는 띠를 은은하게(빛 세기 2.4 → 0.9). 천장의 선 모양은 그대로 둔다
      room.group.traverse((o) => {
        const m = o as THREE.Mesh;
        const g = m.geometry as THREE.BoxGeometry | undefined;
        if (m.isMesh && g?.type === 'BoxGeometry' && g.parameters.width === 0.12 && g.parameters.depth === ROOM.depth - 2) {
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
        }
      });
      // 그림자 조명은 관 전체에서 1개만(그림자 그리기가 그리기 호출을 크게 늘린다 — 관 전체 300 이하)
      kit.shadowBudget = 1;
      // 구역마다 만든 등기구·받침을 관 전체에서 한 묶음으로 합친다(그리기 호출 절약)
      sharedBegin(kit);
      zones = [buildShowroom(kit), buildTech(kit), buildAutoLab(kit), buildDrive(kit)];

      // 관 마지막 전시대: 퀴즈(로비 문 옆 — 다 보고 나가는 길에)
      quiz = quizObject(entry.color);
      quiz.object.position.y = 0.35;
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [4.4, 12.4], object: quiz.object, pedestal: 'none', collide: 0, size: 0.75, quiz: QUIZ, verb: TEXT.quiz.verb, spot: false });
      // 퀴즈·운전 체험 승강장 받침과 조명은 한 묶음으로(그리기 호출 절약)
      const peds = pedestalSet(kit);
      peds.add('round', 4.4, 12.4, 0.75, 0.35);
      peds.add('round', 0, -12.5, 2.4, 0.2);
      peds.finish();
      spotsMerged(kit, [
        { target: [4.4, 0.9, 12.4], from: [4.0, ROOM.height - 0.3, 11.0], angle: 0.3, intensity: 160, cone: true, coneOpacity: 0.06 },
        { target: [0, 0.4, -12.5], from: [0.6, ROOM.height - 0.3, -11.6], angle: 0.6, intensity: 140, shadow: true, cone: true, coneOpacity: 0.06 }
      ]);
      sharedEnd();

      kit.spawn(0, 12.5, Math.PI);
    },
    update(dt: number, t: number): void {
      for (const z of zones) z.update(dt, t);
      quiz?.tick(t);
    },
    dispose(): void {
      for (const z of zones) z.dispose();
      zones = [];
      quiz = null;
    }
  };
}
