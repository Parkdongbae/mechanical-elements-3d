# -*- coding: utf-8 -*-
"""079 왕복 막대로 돌리는 래칫 — 그림으로 보는 조립 단계. 치수·자리는 items/n079.py 를 그대로 읽는다.

좌표: 눕힌 11×15 틀(긴 변이 x 0~112, 짧은 변이 y 0~80), 틀 윗면 z 0 — n079 의 높이(틀 아랫면 0)에서 FT(8) 를 뺀 것.
바퀴 축 = 왼쪽 아래 모서리(아랫변 1번), 안내 받침 = 오른변(오른쪽 짧은 변) 3·5번. 그림 자세 = 막대를 당긴 끝(N.pose(0))."""
import ldraw as L
from ldraw import printed, mesh_of

import n079 as N

NO = 79
VIEW = dict(az=30, el=42)

F = N.FRAME
FT, T, S = N.FT, N.T, N.STUD
G, W, ZU, ZL = N.pose(0)
XB = N.xb_of(G)


def z(v):
    """n079 높이 → 단계 높이"""
    return v - FT


def _flat(a, b):
    return abs(a[2] - b[2]) < 1e-3


PRINTS = {
    'wheel': dict(dat='mm507-079-wheel.dat', title='MM507 079 Face Ratchet Wheel (printed)', stl='079-wheel.stl',
                  label='면 톱니 바퀴 A(윗면 톱니 36)', icon='lego/print-079-wheel.svg', make=lambda: mesh_of(N.wheel_at(W))),
    'armU': dict(dat='mm507-079-arm-upper.dat', title='MM507 079 Upper Arm (printed)', stl='079-arm-upper.stl',
                 label='위 팔 C', icon='lego/print-079-arm-upper.svg', make=lambda: mesh_of(N.arm_upper_at(G))),
    'armL': dict(dat='mm507-079-arm-lower.dat', title='MM507 079 Lower Arm (printed)', stl='079-arm-lower.stl',
                 label='아래 팔 C(멈춤쇠 받침이 아래로)', icon='lego/print-079-arm-lower.svg', make=lambda: mesh_of(N.arm_lower_at(G))),
    'pawl': dict(dat='mm507-079-pawl.dat', title='MM507 079 Drop Pawl (printed)', stl='079-pawl.stl',
                 label='떨어지는 멈춤쇠', icon='lego/print-079-pawl.svg', make=lambda: mesh_of(N.pawl_at(G, ZU))),
    'guide': dict(dat='mm507-079-guide.dat', title='MM507 079 Rod Guide (printed)', stl='079-guide.stl',
                  label='막대 B 안내 받침(긴 홈)', icon='lego/print-079-guide.svg', make=lambda: mesh_of(N.guide_at())),
}


def _link(sign, z0):
    e = N.arm_end(G, sign)
    d = ((XB - e[0]) / N.LINK, -e[1] / N.LINK)
    zc = z(z0) + FT / 2
    return L.beam('beam11', (e[0], e[1], zc), (e[0] + d[0] * 10 * S, e[1] + d[1] * 10 * S, zc), hole='z')


def _pin_end(sign, z_arm):
    x, y = N.arm_end(G, sign)
    return L.along('pin_free', (x, y, z(z_arm + T)), '+z')


STEPS = [
    dict(text='11×15 틀(하늘색)을 눕혀 놓아요. 긴 변 구멍은 왼쪽부터 1~15번, 오른쪽 짧은 변 구멍은 앞에서부터 1~11번이에요. '
              '홀수 번만 위아래로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='안내 받침을 오른쪽 짧은 변 3번·5번 위에 얹고, 핀(검정) 2개를 틀 아래에서 꽂아 붙여요. 받침의 긴 홈이 긴 변을 따라 놓여요.',
         add=[L.pin_at(F, '오른변', n, '+z') for n in (3, 5)] + [printed('guide')]),
    dict(text='5칸 축(연회색)을 긴 변 1번(왼쪽 앞 모서리)에 아래에서 꽂아 세우고, 반 부시(노랑)를 끼워요.',
         add=[L.span('axle5', (0, 0, -FT), (0, 0, 5 * S - FT)), L.along('half_bush', (0, 0, 2.0), '+z')]),
    dict(text='면 톱니 바퀴 A 를 톱니가 위로 오게 축에 끼워요(십자 구멍이라 축과 함께 돌아요).',
         add=[printed('wheel')]),
    dict(text='위 팔 → 아래 팔(멈춤쇠 받침이 아래) 차례로 축에 끼워요. 두 팔은 둥근 구멍이라 축에서 헛돌아요.',
         add=[printed('armU'), printed('armL')]),
    dict(text='축 끝에 반 부시를 끼워 팔을 눌러요.',
         add=[L.along('half_bush', (0, 0, z(N.Z_ARML + T) + 2.0), '+z')], view=dict(zoom=1.4)),
    dict(text='11칸 빔(자홍) 두 개의 1번 구멍을 위 팔·아래 팔 끝 위에 얹고 회색 핀(마찰 없음)으로 달아요. 두 빔의 10번 구멍이 겹쳐요(아래 팔 쪽 빔이 위).',
         add=[_link(1, N.Z_LINK_U), _link(-1, N.Z_LINK_L), _pin_end(1, N.Z_ARMU), _pin_end(-1, N.Z_ARML)]),
    dict(text='6칸 축(빨강)을 겹친 10번 구멍에 꿰어 안내 홈 바닥에 세우고, 5칸 빔(자홍)의 1번 구멍을 그 위에 끼워요. '
              '5칸 빔 3번 구멍에도 둘째 6칸 축을 꽂아 홈에 세워요.',
         add=[L.span('axle6', (xx, 0, z(N.Z_SLOT)), (xx, 0, z(N.Z_SLOT) + 6 * S)) for xx in (XB, XB + 2 * S)]
             + [L.beam('beam5', (XB, 0, z(N.Z_B5) + FT / 2), (XB + 4 * S, 0, z(N.Z_B5) + FT / 2), hole='z')]),
    dict(text='멈춤쇠 두 개를 팔의 네모 구멍에 위에서 떨어뜨려 넣어요(모따기 모서리가 맞아야 들어가요 — 곧은 앞면이 시계 쪽). '
              '5칸 빔을 밀고 당기면 두 팔이 번갈아 바퀴를 밀어, 바퀴가 위에서 보아 시계 방향으로만 돌아요.',
         add=[printed('pawl'), printed('pawl', shift=(0, 0, ZL - ZU), turn_to=('z', -2 * G))], view=dict(zoom=1.4)),
]

AFTER = [N.GUIDE['steps'][-1]]
