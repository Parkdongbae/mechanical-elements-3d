# 기계공방 507 — 3D 모형 만들기

3D 화면(`game507-3d.html`)은 2D 게임의 자료와 판정(`window.G507`, `simulate()`)을 그대로 쓰고 그림만 3D로 바꾼다. 규칙을 3D 쪽에서 다시 만들지 않는다.

## 파일

| 파일 (`src/game507/`) | 하는 일 |
|---|---|
| `sample3d.ts` | 화면: 부품 상자, 작동, 결과, 점수 저장, 카메라 |
| `3d/rig.ts` | 모형을 포트끼리 이어 놓기, 축·받침·이음쇠·작업대·빈칸 |
| `3d/drive.ts` | 2D와 같은 순서로 각 칸의 위치(`in`/`out`)와 부하 상태 계산 |
| `3d/registry.ts` | `parts/`, `sources/`, `loads/`의 모든 `*.ts`를 자동 등록 |
| `3d/kit.ts`, `shared.ts`, `loadkit.ts` | 도형·재질·줄·관·알갱이·사람 / 벨트·지레 / 부하용 도구 |
| `3d/fallback.ts` | 모형이 없는 id 대신 나오는 이름표 상자 |
| `3d/en.ts` | 3D에만 나오는 글의 영어 |
| **`3d/parts/*.ts`, `sources/*.ts`, `loads/*.ts`** | **모형. 묶음마다 파일 하나** |

모형을 더하거나 고칠 때는 **자기 묶음 파일만** 고친다. 새 파일은 넣기만 하면 등록된다(개발 서버가 못 알아채면 `touch src/game507/3d/registry.ts`). 같은 id가 두 파일에 있으면 하나만 남으므로 겹치지 않게 한다.

## 모형 하나

```ts
import { B, grp, gear, M } from '../kit';
import type { ModelMap } from '../types';
export default {
  my_part: {                         // 2D 게임의 id
    build(c) {                       // c: inSig, outSig, need, look, ropeIn, thumb, stand()
      const g = grp();
      const w = gear(16, 0.05, M.red());
      g.add(w);
      return { group: g, out: [1.2, 0, 0], update(t, s) { w.rotation.z = -s.in; } };
    }
  }
} satisfies ModelMap;
```

`build`는 2D의 `draw`, `update`의 `s`는 2D `update`의 상태와 이름·단위가 같다. 2D 코드를 옆에 놓고 옮기는 것이 가장 빠르다. 모듈을 불러오는 순간(최상위)에는 `document`를 쓰지 않는다. 점검 스크립트가 node에서 불러온다.

## 자리와 단위

- `1px(2D) = U = 0.0125`. x 오른쪽, y 위, z 보는 사람 쪽.
- **원점 = 들어오는 포트**(동력원은 나가는 포트). `out`은 원점에서 나가는 포트까지.
- 회전: `s.in`, `s.out`은 rad, **+가 시계 방향**. 가로축은 `rotation.z = -s.in`, 세운 축(`axis:'v'`)은 `rotation.y = -s.in`.
- 직선·왕복·흐름: `s.in`은 px. 자리는 `s.in * U`. + = 오른쪽/위.
- 직선 부하는 `s.p`(0→1), 왕복 부하는 `s.lo`/`s.hi`를 쓴다. 성공 동작은 `s.mode === 'run' && s.ok`(`live(s)`)일 때만. 실패 모습은 `s.show`(`reverse`, `leak`, `weak`, `slow`, `fast`, `jam`…).
- 시각 `t`는 작동할 때마다 0에서 다시 시작한다. 개수를 세는 값은 `t === 0`에서 되돌린다.
- 축을 지나는 칸은 z(가로축) 또는 y(세운 축)로 어긋나게 쌓인다. 앞뒤 두께가 .28보다 크면 `front`/`back`에 적는다.

| 돌려주는 값 | 뜻 |
|---|---|
| `floor` | 몸체가 바닥까지 닿는 모형의 원점→바닥 깊이. 작업대가 더 낮으면 받침대를 괴어 준다 |
| `ropeIn`/`ropeOut` | 그 포트가 막대가 아니라 줄 |
| `nose` | 들어오는 축이 앞으로 튀어나오는 길이(기본 .2) |
| `ownShaft` | 축 받침을 모형이 직접 그림 |

`c.stand(x, y, z, 'leg' | 'post', 굵기)`는 작업대까지 내려가는 다리를 부탁한다. 높이는 놓일 때 정해지므로 직접 그리지 않는다. 포트를 잇는 축·막대·이음쇠도 `rig.ts`가 그린다.

부품이 세운 축을 받으면 `rig.ts`가 모형을 통째로 눕힌다. 직접 그리려면 정의에 `axisAware: true`를 적고 `c.inSig.axis`를 본다. 동력원과 부하는 늘 직접 그린다.

## 지킬 것

- 이·벨트·줄이 미끄러지지 않게: 돌린 각 × 반지름 = 지나간 길이, 톱니는 맞물리게.
- 2D에서 정한 방향(시계/반시계, 위/아래)과 같게.
- 도는 것에는 표시(노란 점, 다른 색 살) 하나.
- 물체는 막힌 입체로. 속이 빈 원통은 끝을 막거나 `T()`를 쓴다.
- `M.xxx()` 재질은 함께 쓰는 것이므로 색을 바꾸려면 새 재질을 만든다.
- `c.look`의 모든 변형(2D `loads*.js`의 `looks`, 레벨의 `look`)을 그린다.
- 글은 `sign(tr('한국어'), …)`. 새 글이면 영어를 `3d/en.ts`에 더한다.

## 확인

```bash
npx tsc --noEmit
node scripts/game507/3d-coverage.mjs          # 모형이 있는/없는 id, 레벨 (--json: 전체)
npx vite --port 5391                          # http://localhost:5391/game507-3d.html?level=12
```

`npm run build`는 `public/`이 커서 확인용으로 돌리지 않는다.

개발 서버에서는 콘솔 손잡이 `__s3d`로 바로 볼 수 있다.

```js
__s3d.load(12); __s3d.place(G507.levels.find((l) => l.id === 12).solution);
__s3d.run(); __s3d.skip(3);  // 3초 뒤 모습
__s3d.view(2);               // 0 동력원, 1… 각 칸, 마지막 부하, -1 전체
```

정답과 오답을 한 번씩 돌리고, 오른쪽·왼쪽에서도 본다. 여러 레벨에 쓰이는 모형은 방향(`dir`)·축이 다른 레벨도 본다.

## 한 판 모드

`?level=N&play=1`은 2D 게임의 한 판이다. 로그인·잠금·점수 계산·저장이 2D와 같고, 로그인하지 않았으면 `/game507/index.html`, 잠긴 레벨이면 `#/map`으로 간다. 성공 뒤 [다음]은 `#/next/N`, [← 지도]는 `#/map`. `play=1`이 없으면 저장하지 않는 자유 연습이다.
