// 「준비 중」 빈 관 — 주제색 방 + 안내 전시대 1개 + 벽 패널 + 로비로 돌아가는 문.
// 관 작업자가 자기 관을 만들면 halls/<id>/index.ts 가 이 함수를 더는 부르지 않는다.
// 박물관마다 관 목록(registry)이 달라서 관 항목(HallEntry)을 직접 받는다.

import * as THREE from 'three';
import type { Hall } from '../types';
import type { HallKit } from './hallkit';
import type { HallEntry } from '../registry';
import { miniFor, type Mini } from './minis';

export interface PlaceholderText {
  /** 관 이름(예: 「테슬라 관」) */
  title: string;
  /** 안내 전시대 설명(두세 문단) */
  intro: string[];
  /** 벽 패널 본문 */
  panel: string;
  /** 준비 중 글 */
  soon: string;
  /** 로비 문 위 글(기본 「로비」) */
  lobby?: string;
  /** 로비 문 위 작은 윗글(기본 'LOBBY' — 한글만 쓰는 박물관은 바꾼다) */
  lobbyKicker?: string;
}

export function placeholderHall(entry: HallEntry, text: PlaceholderText): Hall {
  let mini: Mini | null = null;
  return {
    id: entry.id,
    name: text.title,
    color: entry.color,
    build(kit: HallKit): void {
      const W = 16;
      const D = 22;
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: 6.5,
        color: entry.color,
        color2: entry.color2,
        doors: [{ to: 'lobby', label: text.lobby ?? '로비', kicker: text.lobbyKicker ?? 'LOBBY', wall: 's', offset: 0, color: 0xbfd6ff }]
      });
      mini = entry.mini ? entry.mini(entry.color) : miniFor(entry.icon ?? 'car', entry.color);
      mini.object.scale.multiplyScalar(entry.icon === 'rocket' ? 1.5 : 1.8);
      const g = new THREE.Group();
      g.add(mini.object);
      kit.station({
        id: 'soon',
        title: text.title,
        pos: [0, -2],
        object: g,
        size: 1.3,
        height: 0.7,
        desc: [...text.intro, text.soon],
        extra: true
      });
      kit.panel({ title: text.title, kicker: text.soon, body: text.panel, color: entry.color, pos: [0, -D / 2 + 0.06], y: 2.6, width: 4.2, ratio: 0.5 });
      kit.spawn(0, D / 2 - 4.6, Math.PI);
    },
    update(dt: number, t: number): void {
      mini?.tick?.(t, dt);
    },
    dispose(): void {
      mini = null;
    }
  };
}
