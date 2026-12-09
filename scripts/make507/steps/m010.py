# -*- coding: utf-8 -*-
"""010 곡면 원뿔 풀리 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n010.py 를 그대로 읽는다.

번호 파일 좌표(앞 틀을 앞에서 본 가로 x·세로 y, 축 방향 z: 앞 틀 → 뒤 틀)는 왼손 좌표라, 단계 좌표(x 오른쪽, y 뒤, z 위)로는
  (x, y, z) → (x, z, y)
로 옮겨 읽는다(자리만). 출력 부품은 돌림으로 놓는다: 원뿔은 돌림 대칭, 길잡이는 뽑을 때 윗면이 앞 틀 쪽(팔이 왼쪽 위).
설계(n010, 009 와 같은 짜임): 세운 7×11 틀 둘(사이 64) — 왼변 11번 = 위 원뿔, 5번 = 아래 원뿔(축 사이 48), 오른변 7번 = 길잡이 축,
뒤 틀 바깥 L 빔 2×4 가 길잡이 축을 오른변 9번 핀에 잠금. 아랫변 2번·6번에 핀을 아래로 꽂아 11칸 빔 둘(발)로 두 틀을 잇는다.
그림의 벨트는 가운데 자리(z 32)."""
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n010 as N

NO = 10
VIEW = dict(az=34, el=26)


def W(x, y, z):
    return (x, z, y)


FA = HO.Frame('frame7x11', at=W(-24.0, 0.0, -N.LT / 2), i='+x', j='+z')                 # 앞 틀(왼변 = 왼쪽, 아랫변 = 아래)
FB = HO.Frame('frame7x11', at=W(-24.0, 0.0, N.GAP + N.LT / 2), i='+x', j='+z')          # 뒤 틀
ZB = N.BAND_SHOW
TOP, BOT, GA = N.TOP, N.BOT, N.GUIDE_AX
FOOT_MID = (N.DESK + N.RIM_Y) / 2


def _top_cone():
    return N.cone_solid('top').rotate((-90, 0, 0)).translate((TOP[0], N.Z0, TOP[1]))     # 나팔꼴, 넓은 끝이 앞


def _bot_cone():
    return N.cone_solid('bot').rotate((90, 0, 0)).translate((BOT[0], N.GAP - N.Z0, BOT[1]))   # 종꼴, 넓은 끝이 뒤


def _fork():
    """길잡이: 뽑는 자세(제 x, 제 y, 높이 z) → (x, −z, y) 로 돌려 윗면이 앞 틀 쪽, 창(벨트 자리)이 z 32"""
    m = N.fork_solid().transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    return m.translate((GA[0], N.fork_span(ZB)[1], GA[1]))


def _flat_y(ys):
    """원뿔은 축에 수직인 면(y 일정)의 테두리만 선으로 — 비탈의 잔 면마다 선이 생기지 않게"""
    return lambda a, b: any(abs(a[1] - y) < 0.05 and abs(b[1] - y) < 0.05 for y in ys)


_TOP_Y = [N.Z0 + u for u in (0.0, N.FL_H - 0.5, N.HC)]
_BOT_Y = [N.GAP - N.Z0 - u for u in (0.0, N.FL_H - 0.5, N.HC)]
PRINTS = {
    'cone_top': dict(dat='mm507-010-cone-top.dat', title='MM507 010 Concave Cone Pulley (printed)', stl='010-cone-top.stl',
                     label='위 원뿔 풀리(나팔꼴·오목)', icon='lego/print-010-cone-top.svg', make=lambda: mesh_of(_top_cone()),
                     edge=_flat_y(_TOP_Y)),
    'cone_bot': dict(dat='mm507-010-cone-bottom.dat', title='MM507 010 Convex Cone Pulley (printed)', stl='010-cone-bottom.stl',
                     label='아래 원뿔 풀리(종꼴·볼록)', icon='lego/print-010-cone-bottom.svg', make=lambda: mesh_of(_bot_cone()),
                     edge=_flat_y(_BOT_Y)),
    'fork': dict(dat='mm507-010-belt-fork.dat', title='MM507 010 Belt Fork (printed)', stl='010-belt-fork.stl',
                 label='벨트 길잡이(009 와 비슷, 창 자리만 다름)', icon='lego/print-010-belt-fork.svg', make=lambda: mesh_of(_fork())),
}
HOOK = [('band_yellow', 'fork')]       # 고무줄이 길잡이 창을 지남


def _on(key, xy, z0, z1):
    """앞뒤 축(번호 파일 z) 위 부시·반 부시·기어: z 구간 z0~z1"""
    return L.along(key, W(*xy, (z0 + z1) / 2), '+y')


def _ax(key, xy, z0, z1):
    return L.span(key, W(*xy, z0), W(*xy, z1))


def _band():
    return L.band('band_yellow', [(W(*TOP, ZB), N.r_top(ZB)), (W(*BOT, ZB), N.r_bot(ZB))], normal='y')


STEPS = [
    dict(text='7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 왼변·오른변 구멍은 아래부터 1~11번, 아랫변 구멍은 왼쪽부터 1~7번이에요. '
              '홀수 번만 앞뒤로 뚫린 구멍이고, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(FA), L.frame(FB)]),
    dict(text='두 틀의 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 11칸 빔(자홍) 두 개를 앞뒤로 눕혀 끼워 두 틀을 이어요. '
              '빔의 둘째 구멍이 앞 틀, 끝 구멍이 뒤 틀 밑에 와요(발). (그림은 아래에서 올려다본 모습)',
         add=[L.pin_at(F, '아랫변', n, '-z') for F in (FA, FB) for n in (2, 6)] +
             [L.beam('beam11', W(x, FOOT_MID, N.FOOT_Z[0]), W(x, FOOT_MID, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X],
         view=dict(az=34, el=-24)),
    dict(text='12칸 축(빨강)을 앞 틀 왼변 11번 → 반 부시(노랑) → 나팔꼴 원뿔(넓은 끝이 앞) → 반 부시 → 뒤 틀 왼변 11번으로 꿰어요. 앞으로 두 칸이 남아요.',
         add=[_ax('axle12', TOP, *N.AX12_Z), _on('half_bush', TOP, 0.0, N.HB), _on('half_bush', TOP, N.GAP - N.HB, N.GAP), printed('cone_top')]),
    dict(text='다른 12칸 축(빨강)을 왼변 5번에 같은 차례로 꿰되, 종꼴 원뿔을 넓은 끝이 뒤로 가게 끼워요.',
         add=[_ax('axle12', BOT, *N.AX12_Z), _on('half_bush', BOT, 0.0, N.HB), _on('half_bush', BOT, N.GAP - N.HB, N.GAP), printed('cone_bot')]),
    dict(text='노랑 고무줄을 벨트 길잡이의 창에 먼저 꿰고 두 원뿔에 걸어요. 고무줄 오른쪽 가닥이 창을 지나요. 길잡이는 팔이 왼쪽 위로, 허브가 오른변 7번 앞에 오게 들어요.',
         add=[printed('fork'), _band()]),
    dict(text='11칸 축(노랑)을 앞 틀 오른변 7번 → 길잡이 허브(십자 구멍) → 뒤 틀 오른변 7번으로 꿰어요.',
         add=[_ax('axle11', GA, *N.AX11_Z)]),
    dict(text='뒤 틀 바깥에서 L 빔 2×4(노랑)의 긴 팔 끝 십자 구멍을 11칸 축 끝에 끼우고, 긴 팔을 위로 세워 셋째 구멍에 핀(검정)을 꽂아 오른변 9번까지 눌러요. '
              '길잡이 축이 돌지 않아요. (그림은 뒤에서 본 모습)',
         add=[L.place('lbeam_yellow', W(*GA, N.GAP + N.LT * 1.5), z_to='+z', y_to='-y'), _ax('pin', N.LOCK_PIN, N.GAP, N.GAP + 2 * N.LT)],
         view=dict(az=214, el=26)),
    dict(text='위 축 앞 끝에 부시(연회색)와 20이 기어(손잡이), 아래 축 앞 끝에 부시와 2칸 빔(하늘색, 빠르기 표시)을 끼워요. '
              '손잡이를 돌리며 길잡이를 앞뒤로 밀면 아래 축 빠르기가 끊김 없이 바뀌고, 고무줄은 어느 자리에서나 같은 만큼 팽팽해요.',
         add=[_on('bush', TOP, *N.FRONT_BUSH), _on('gear20', TOP, *N.FRONT_TIP), _on('bush', BOT, *N.FRONT_BUSH),
              L.beam('beam2', W(*BOT, sum(N.FRONT_TIP) / 2), W(BOT[0], BOT[1] + 8, sum(N.FRONT_TIP) / 2), hole='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
