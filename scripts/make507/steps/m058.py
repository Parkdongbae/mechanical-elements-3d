# -*- coding: utf-8 -*-
"""058 세 단 속도 기어 — 그림으로 보는 조립 단계. 치수·자리는 items/n058.py 를 그대로 읽어 쓴다.
좌표: 틀 좌표 x 오른쪽, y 뒤(앞 = −y, n058 의 축 방향 z), z 위(n058 2D 의 y).
앞 틀 [y −16, −8] · 앞 빔 [−8, 0] · 기어·풀리 [0, GAP] · 뒤 빔 · 뒤 틀. 세 축은 x −8 줄(틀 아랫변·윗변 3번, 세로 11칸 빔):
아래 축 = 빔 4번(z 24), 주축 = 빔 7번(z 48), 드럼 축 = 빔 11번(z 80, 틀 윗변 3번)."""
import ldraw as L
from ldraw import printed, mesh_of

import n058 as N

NO = 58
VIEW = dict(az=-40, el=24)
FF, FB = N.FR_F, N.FR_B
XA, FT, GAP = N.XA, N.FT, N.GAP
YL, YM, YU = N.YL, N.YM, N.YU
MESH = [('gear12', 'gear36'), ('sleeve1', 'gear28'), ('sleeve2', 'gear20')]


def _p(k, label, stl):
    return dict(dat=f'mm507-{stl[:-4]}.dat', title=f'MM507 {stl[:-4]} (printed)', stl=stl, label=label,
                icon=f'lego/print-{stl[:-4]}.svg', make=lambda: mesh_of(N.printed_at(k)))


PRINTS = {
    'drum': _p('drum', '원동 드럼(홈 넷, 십자 구멍)', '058-drum.stl'),
    'loose': _p('loose', '헐거운 풀리 L(둥근 구멍)', '058-pulley-loose.stl'),
    'p1': _p('p1', '풀리 P1(십자 구멍, 주축에 고정)', '058-pulley-p1.stl'),
    'p2': _p('p2', '풀리 P2(육각 구멍, 속 빈 축 1 에 고정)', '058-pulley-p2.stl'),
    'sleeve1': _p('sleeve1', '속 빈 축 1(20이 기어 B + 관 + 육각 끝)', '058-sleeve1.stl'),
    'sleeve2': _p('sleeve2', '속 빈 축 2(28이 기어 C + 풀리 P3)', '058-sleeve2.stl'),
}


def _at(key, z, y01):
    return L.along(key, (XA, sum(y01) / 2, z), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워 앞 틀로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 3번에 핀(검정)을 앞에서 꽂아 반이 뒤(안쪽)로 나오게 해요.',
         add=[L.frame(FF), L.pin_at(FF, '아랫변', 3, '+y')]),
    dict(text='11칸 빔(자홍)을 틀 뒤(안쪽)에 세로로 대고 맨 아래 구멍을 핀에 끼워요. 빔 구멍은 아래부터 1~11번이고, 맨 위 11번이 틀 윗변 3번과 겹쳐요. '
              '빔 4번 = 아래 축, 7번 = 주축, 11번 = 드럼 축 자리예요.',
         add=[L.beam('beam11', (XA, -FT / 2, 0.0), (XA, -FT / 2, 10 * N.STUD), hole='y')]),
    dict(text='11칸 축(노랑, 주축)에 부시(연회색)를 끼우고, 앞 틀 빈칸으로 빔 7번에 꽂아 뒤로 내밀어요.',
         add=[L.span('axle11', (XA, N.AX_MAIN[0], YM), (XA, N.AX_MAIN[1], YM)), _at('bush', YM, N.Y_FBUSH)]),
    dict(text='12칸 축(빨강, 아래 축)에 부시(연회색)를 끼우고, 앞 틀 빈칸으로 빔 4번에 꽂아 뒤로 내밀어요.',
         add=[L.span('axle12', (XA, N.AX_LOW[0], YL), (XA, N.AX_LOW[1], YL)), _at('bush', YL, N.Y_FBUSH)]),
    dict(text='아래 축 앞 끝에 2칸 빔(하늘색)의 십자 구멍을 끼워 빠르기 표시로 써요.',
         add=[L.beam('beam2', (XA, sum(N.Y_FRONT) / 2, YL), (XA, sum(N.Y_FRONT) / 2, YL + N.STUD), hole='y')], view=dict(zoom=1.5, dy=-0.1)),
    dict(text='다른 12칸 축(빨강, 드럼 축)에 20이 기어(황갈색, 손잡이)를 끼우고, 앞 틀 윗변 3번 → 빔 11번에 꽂아 뒤로 내밀어요.',
         add=[L.span('axle12', (XA, N.AX_DRUM[0], YU), (XA, N.AX_DRUM[1], YU)), _at('gear20', YU, N.Y_FRONT)]),
    dict(text='뒤에서 주축에 12이 기어 A(검정), 아래 축에 36이 기어(검정)를 끼워 빔에 닿게 하고 서로 물려요. (그림은 뒤에서 본 모습)',
         add=[_at('gear12', YM, N.Z_A), _at('gear36', YL, N.Z_A)], view=dict(az=140, el=24)),
    dict(text='주축에 속 빈 축 1 을 기어 B(20이)가 앞(기어 A 쪽)을 보게 끼우고, 아래 축에 28이 기어(연회색)를 끼워 기어 B 와 물려요. (그림은 뒤에서 본 모습)',
         add=[printed('sleeve1'), _at('gear28', YL, N.Z_B)], view=dict(az=140, el=24)),
    dict(text='속 빈 축 2(28이 기어 C + 풀리 P3)를 기어가 앞을 보게 속 빈 축 1 의 관에 끼우고, 아래 축에 20이 기어(황갈색)를 끼워 기어 C 와 물려요. '
              '(그림은 뒤에서 본 모습)',
         add=[printed('sleeve2'), _at('gear20', YL, N.Z_C)], view=dict(az=140, el=24)),
    dict(text='속 빈 축 1 의 육각 끝에 풀리 P2(육각 구멍)를 꽉 끼워요. 이제 속 빈 축 1·2 와 P2 가 한 묶음이고, 셋이 저마다 따로 돌아요. (그림은 뒤에서 본 모습)',
         add=[printed('p2')], view=dict(az=140, el=24)),
    dict(text='주축에 풀리 P1(십자 구멍) → 헐거운 풀리 L(둥근 구멍) → 반 부시(노랑) 차례로 끼워요. (그림은 뒤에서 본 모습)',
         add=[printed('p1'), printed('loose'), _at('half_bush', YM, N.Z_HB)], view=dict(az=140, el=24)),
    dict(text='아래 축에 부시(연회색) 넷 → 반 부시(노랑)를 끼워 세 기어가 제 줄에서 밀려나지 않게 해요. (그림은 뒤에서 본 모습)',
         add=[_at(k, YL, y01) for k, y01 in N.LOW_SP], view=dict(az=140, el=24)),
    dict(text='드럼 축에 부시(연회색) 셋을 끼워 빔에 닿게 해요. (그림은 뒤에서 본 모습)',
         add=[_at(k, YU, y01) for k, y01 in N.DRUM_SP[:3]], view=dict(az=140, el=24)),
    dict(text='드럼(홈 넷)을 드럼 축에 끼우고 반 부시(노랑)로 막아요. 드럼의 홈 넷이 아래 풀리 P3·P2·P1·L 과 같은 줄에 와요. (그림은 뒤에서 본 모습)',
         add=[printed('drum'), _at('half_bush', YU, N.DRUM_SP[3][1])], view=dict(az=140, el=24)),
    dict(text='다른 11칸 빔(자홍)을 세 축의 뒤 끝에 끼워 넣고(아래 축 = 4번, 주축 = 7번, 드럼 축 = 11번), 빔 맨 아래 구멍에 핀(검정)을 뒤로 반 나오게 꽂아요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.beam('beam11', (XA, GAP + FT / 2, 0.0), (XA, GAP + FT / 2, 10 * N.STUD), hole='y'),
              L.pin_at(FB, '아랫변', 3, '-y')], view=dict(az=140, el=24)),
    dict(text='다른 7×11 틀(자홍)을 짧은 변이 아래로 가게 세워, 아랫변 3번을 그 핀에, 윗변 3번을 드럼 축 끝에 끼워 뒤 틀로 달아요. (그림은 뒤에서 본 모습)',
         add=[L.frame(FB)], view=dict(az=140, el=24)),
    dict(text='노랑 고무줄을 드럼 홈과 바로 아래 풀리 홈에 걸어요(그림은 P2). 손잡이를 돌리면 벨트가 건 풀리만 돌리고, 그 풀리의 축 끝 기어가 아래 축을 돌려요. '
              '벨트를 L 에 옮기면 L 만 헛돌아 아래 축이 멈춰요.',
         add=[L.band('band_yellow', [((XA, sum(N.Z_P2) / 2, YU), N.R_GROOVE), ((XA, sum(N.Z_P2) / 2, YM), N.R_GROOVE)], normal='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
