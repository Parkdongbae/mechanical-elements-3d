# -*- coding: utf-8 -*-
"""490 배의 조타 장치 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n490.py 를 그대로 읽어 쓴다(3D: x = u 오른쪽, y = v 뒤, z 위, 틀 윗면 z 0, 드럼 축 z 12, 도르래·키 손잡이 z 20~28).

설계(n490): 눕힌 11×15 틀(긴 변이 x). 들보(11칸 빔) = 긴 변 3·9번, 안내 도르래 축 = 긴 변 7번, 키 축 = 오른쪽 짧은 변 5·7번에 얹은 3칸 빔(키 받침) 가운데.
직각 이음(42003)은 끝 십자 구멍을 들보 5번의 2칸 축에 끼우고, 가운데 핀 구멍으로 드럼 축(8칸)이 지난다. 그림은 손잡이 0°(키 손잡이 곧게)."""
import math

import ldraw as L
from ldraw import printed, mesh_of

import n490 as N

NO = 490
VIEW = dict(az=30, el=38)

F = N.FRAME
ZA = N.Z3_AX
ZP = N.Z3_P
SV = N.SH_V
A, B, H = N.A, N.B, N.H
ZR = (ZP[0] + ZP[1]) / 2          # 줄 면(도르래 홈 가운데)

PRINTS = {
    'drum': dict(dat='mm507-490-drum.dat', title='MM507 490 Rope Drum (printed)', stl='490-drum.stl',
                 label='줄 감는 드럼(바닥 폭 6.6, 십자 구멍)', icon='lego/print-490-drum.svg', make=lambda: mesh_of(N.drum3d())),
    'pulley': dict(dat='mm507-490-901-pulley-small.dat', title='MM507 490 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                   label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley3d(A))),
}


def _on_x(key, a, b):
    """드럼 축(x 방향) 위 부시·반 부시: x 구간 a~b"""
    return L.along(key, ((a + b) / 2, SV, ZA), '+x')


def _on_z(key, c, z0, z1):
    return L.along(key, (c[0], c[1], (z0 + z1) / 2), '+z')


def _pts(seq):
    out = []
    for p in seq:
        if not out or math.dist(out[-1], p) > 0.05:
            out.append(p)
    return out


def _rope():
    """아래 매듭 → 아래 도르래 → 드럼에 두 바퀴 → 위 도르래 → 위 매듭(손잡이 0°)"""
    ru, rd = N.ropes(0.0)
    dn = [(x, y, ZR) for x, y in reversed(rd['pts'])]
    up = [(x, y, ZR) for x, y in ru['pts']]
    r = N.RD
    hel = []
    for k in range(97):
        t = 4 * math.pi * k / 96            # 드럼 꼭대기에서 시작해 두 바퀴
        hel.append((N.U_DN + (N.U_UP - N.U_DN) * k / 96, SV - r * math.sin(t), ZA + r * math.cos(t)))
    return L.string(_pts(dn[:-1] + hel + up[1:]), color='갈색')


STEPS = [
    dict(text='11×15 틀(하늘색)을 책상에 눕혀 갑판으로 써요(긴 변이 좌우). 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~15번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이에요. '
              '네 변 모두 홀수 번은 위아래로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변·윗변 3번·9번 구멍에 핀(검정)을 꽂아 반이 위로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, s, n, '+z', depth=4.0) for s in ('아랫변', '윗변') for n in (3, 9)]),
    dict(text='11칸 빔(자홍) 두 개를 앞뒤로 가로질러 양 끝 구멍을 핀에 끼워 들보로 써요. 들보 구멍은 앞쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (u, 0.0, 4.0), (u, 80.0, 4.0), hole='z') for u in N.CB_U]),
    dict(text='두 들보의 5번 구멍에 2칸 축(빨강)을 세워 꽂고, 직각 이음 3칸(빨강)의 끝 십자 구멍을 그 위에 끼워요. 이음이 뒤로 뻗어 가운데 핀 구멍이 들보 6번 위에서 좌우로 뚫려 있게 해요.',
         add=[L.span('axle2', (u, N.BLK_V, 0.0), (u, N.BLK_V, 2 * 8.0)) for u in N.CB_U]
             + [L.place('perp_red22', (u, SV, ZA), z_to='+x', y_to='+y') for u in N.CB_U],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='8칸 축(검정)을 왼쪽 직각 이음의 가운데 핀 구멍에 왼쪽에서 꿰면서 부시(연회색) → 반 부시(노랑) → 드럼 → 반 부시 → 부시 차례로 끼우고, 오른쪽 직각 이음의 가운데 핀 구멍까지 밀어요.',
         add=[L.span('axle8', (N.SH3[0], SV, ZA), (N.SH3[1], SV, ZA)), printed('drum')]
             + [_on_x('bush', *N.stack_at(nm)) for nm in ('부시', '부시 2')]
             + [_on_x('half_bush', *N.stack_at('반 부시')), _on_x('half_bush', N.DRUM_U[1], N.DRUM_U[1] + 4.0)],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='8칸 축 왼쪽 끝에 2칸 빔(하늘색, 손잡이 팔)의 십자 구멍을 끼우고, 위로 선 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요.',
         add=[L.beam('beam2', (sum(N.ARM_U) / 2, SV, ZA), (sum(N.ARM_U) / 2, SV, ZA + 8.0), hole='x'),
              L.along('pin3', (N.ARM_U[1] - 12.0, SV, ZA + 8.0), '+x')],
         view=dict(zoom=1.3, dx=-0.1)),
    dict(text='아랫변·윗변 7번 구멍(위아래로 뚫린 구멍)에 5칸 축(연회색)을 아래에서 꽂아 세우고, 부시(연회색) 2개 → 반 부시(노랑)를 끼워요.',
         add=[L.span('axle5', (c[0], c[1], N.AX5_Z[0]), (c[0], c[1], N.AX5_Z[1])) for c in (A, B)]
             + [_on_z(k, c, z0, z1) for c in (A, B) for k, z0, z1 in N.PUL_STACK[:3]]),
    dict(text='두 축에 901 작은 도르래를 끼우고 위에 반 부시(노랑)를 끼워 눌러요.',
         add=[printed('pulley'), printed('pulley', shift=(B[0] - A[0], B[1] - A[1], 0.0))]
             + [_on_z(k, c, z0, z1) for c in (A, B) for k, z0, z1 in N.PUL_STACK[3:]]),
    dict(text='오른변 5번·7번 구멍(위아래로 뚫린 구멍)에 핀(검정)을 꽂고, 3칸 빔(노랑, 키 받침)을 앞뒤로 얹어 1번·3번 구멍을 끼워요. 오른변 6번은 옆 구멍이라 쓰지 않아요.',
         add=[L.pin_at(F, '오른변', n, '+z', depth=4.0) for n in (5, 7)]
             + [L.beam('beam3_yellow', (H[0], N.KEY_PINS[0], 4.0), (H[0], N.KEY_PINS[1], 4.0), hole='z')],
         view=dict(zoom=1.3, dx=0.25)),
    dict(text='키 받침 가운데 구멍에 4칸 축(검정)을 세워 꽂고 부시(연회색) → 반 부시(노랑) → 11칸 빔(자홍, 키 손잡이)의 8번 구멍 → 반 부시 차례로 끼워요. '
              '키 손잡이 1~7번은 왼쪽(드럼 쪽), 9~11번은 키 쪽이에요.',
         add=[L.span('axle4', (H[0], H[1], N.AX4_Z[0]), (H[0], H[1], N.AX4_Z[1]))]
             + [_on_z(k, H, z0, z1) for k, z0, z1 in N.KEY_STACK]
             + [L.beam('beam11', (H[0] - N.TL, H[1], ZR), (H[0] - N.TL + 80.0, H[1], ZR), hole='z')]),
    dict(text='끈 가운데를 드럼에 두 바퀴 감아 한 끝은 뒤로, 다른 끝은 앞으로 보내요. 뒤 끝은 위 도르래를 바깥으로 돌려 키 손잡이 1번 구멍 뒤쪽 옆에, '
              '앞 끝은 아래 도르래를 돌려 1번 구멍 앞쪽 옆에 팽팽하게 매요. 손잡이를 돌리면 한 가닥이 감기고 다른 가닥이 풀려 키 손잡이가 꺾여요.',
         add=[_rope()]),
]

AFTER = [N.GUIDE['steps'][-1]]
