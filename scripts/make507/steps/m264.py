# -*- coding: utf-8 -*-
"""264 이 수가 하나 다른 웜휠 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n264.py 를 그대로 읽어 쓴다(틀 좌표 mm, 틀 윗면 z 0, 왼쪽 아래 구멍 (0,0)).

설계(n264): 눕힌 5×7 틀 위에 5칸 빔 두 개 — 바퀴 빔(왼변·오른변 3번, 핀), 받침 빔(왼변·오른변 5번, 웜 받침과 함께 3칸 핀).
바퀴 축 = 바퀴 빔 3번 구멍(틀 가운데 빈 곳 위), 웜 축 = x 방향, 높이 20, y 32."""
import math

import common as CM
import ldraw as L
from ldraw import printed, mesh_of

import n264 as N

NO = 264
VIEW = dict(az=38, el=44)

F = N.FRAME
AX, AY = N.AXLE_F             # 바퀴 축 (16, 16)
WX, WY = N.WORM_F             # 웜 가운데 (16, 32)
ZW = N.ZW_F                   # 웜 축 높이 20


def _worm():
    """903 웜 — n264.worm_frame(0) 과 같은 자리, 보기용으로 면 수만 줄임"""
    w = CM.thread_solid(CM.worm_prof(), CM.WM_P, CM.WM_LEN, n_sec=72, per_turn=18)
    w = w - CM.prism(CM.cross_45(), -1, CM.WM_LEN + 1)
    return N.hob_place(w, 0.0, CM.WM_LEN).translate(N.OFF)


def _worm_edge(a, b):
    """웜은 두 끝면 테두리만 선으로"""
    return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (WX - CM.WM_LEN / 2, WX + CM.WM_LEN / 2))


def _worm_crest_lines():
    """나사산 마루의 두 테두리(나선) — thread_solid 의 r(φ, z) = prof(z − pitch·φ/2π), hob_place 와 같은 돌림·옮김"""
    L_, P_ = CM.WM_LEN, CM.WM_P
    half = (P_ / 2 - CM.WM_BL) / 2 - CM.WM_M * math.tan(math.radians(20))
    r = CM.WM_RP + CM.WM_M + 0.02
    spin = math.radians(0.0 - 180.0 * L_ / P_)
    out = []
    for off in (-half, half):
        for k in range(-1, int(L_ / P_) + 2):
            pts = []
            for i in range(73):
                f = 2 * math.pi * i / 72
                z = P_ * f / (2 * math.pi) + k * P_ + off
                if 0 <= z <= L_:
                    a = f + spin
                    lx, ly, lz = r * math.cos(a), r * math.sin(a), z - L_ / 2
                    # hob_place 행렬 [[0,0,1],[0,1,0],[-1,0,0]] + (0, A_DIST, ZMID), 그 뒤 OFF
                    pts.append((lz + N.OFF[0], ly + N.A_DIST + N.OFF[1], -lx + N.ZMID + N.OFF[2]))
                elif pts:
                    break
            out += list(zip(pts[:-1], pts[1:]))
    return out


def _flat_edge(zs):
    """층을 쌓은 바퀴는 층 계단마다 선이 생기지 않게 정한 높이의 면 테두리만 선으로"""
    def f(a, b):
        return any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in zs)
    return f


def _wheel_view(z):
    """웜휠 보기용 — n264.wheel_placed 와 같은 층 모양을 두 층씩 묶어(0.4) 면 수를 줄이고 같은 자리(OFF)에"""
    lay = N.ring_layers(z)
    lay2 = [(lay[i][0].difference(N._hole(z)).simplify(0.06), lay[i][1], lay[min(i + 1, len(lay) - 1)][2]) for i in range(0, len(lay), 2)]
    hub = N.Point(0, 0).buffer(N.HUB_R, 64).difference(N._hole(z))
    lay2.append((hub, N.RING_A[1], N.RING_A[1] + N.HUBT) if z == N.ZA else (hub, N.RING_B[0] - N.HUBT, N.RING_B[0]))
    return CM.layers(lay2).simplify(0.01).translate(N.OFF)


R = N.RISE
PRINTS = {
    'wheelB': dict(dat='mm507-264-wheel-21.dat', title='MM507 264 Worm Wheel B 21T (printed)', stl='264-wheel-21.stl',
                   label='웜휠 B(이 21개, 둥근 구멍)', icon='lego/print-264-wheel-21.svg', make=lambda: mesh_of(_wheel_view(N.ZB)),
                   edge=_flat_edge((R + N.RING_B[0] - N.HUBT, R + N.RING_B[0], R + N.RING_B[1]))),
    'wheelA': dict(dat='mm507-264-wheel-20.dat', title='MM507 264 Worm Wheel A 20T (printed)', stl='264-wheel-20.stl',
                   label='웜휠 A(이 20개, 십자 구멍)', icon='lego/print-264-wheel-20.svg', make=lambda: mesh_of(_wheel_view(N.ZA)),
                   edge=_flat_edge((R + N.RING_A[0], R + N.RING_A[1], R + N.RING_A[1] + N.HUBT))),
    'bracket': dict(dat='mm507-264-worm-bracket.dat', title='MM507 264 Worm Bracket (printed)', stl='264-worm-bracket.stl',
                    label='웜 받침', icon='lego/print-264-worm-bracket.svg', make=lambda: mesh_of(N.bracket_frame())),
    'worm': dict(dat='mm507-903-worm.dat', title='MM507 903 Worm (printed, two halves glued)', stl='903-worm-halves.stl',
                 label='903 웜(반쪽 두 조각을 붙인 것)', icon='lego/print-903-worm-halves.svg',
                 make=lambda: mesh_of(_worm()), edge=_worm_edge, lines=_worm_crest_lines),
}


def _on_worm_axle(key, x0, x1):
    return L.along(key, ((x0 + x1) / 2, WY, ZW), '+x')


XS = {k: (a, b) for k, a, b in N.XS if k != 'ear'}
HBL, HBR = N.XS[0], N.XS[4]
assert HBL[0] == 'half_bush' and HBR[0] == 'half_bush' and N.XS[5][0] == 'gear12'

STEPS = [
    dict(text='5×7 틀(검정)을 바닥에 눕혀요. 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. '
              '짧은 변(앞쪽이 아랫변) 구멍은 왼쪽부터 1~5번, 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요.',
         add=[L.frame(F)] + [L.pin_at(F, e, n, '-z') for e, n in (('아랫변', 1), ('아랫변', 5), ('윗변', 1), ('윗변', 5))]),
    dict(text='5칸 빔(자홍)을 틀 위에 가로로 얹어 양끝 구멍을 왼변 3번·오른변 3번(위아래로 뚫린 구멍)에 맞추고, 핀(검정)을 위에서 빔과 틀에 함께 꽂아요. 이것이 바퀴 빔이에요.',
         add=[L.beam('beam5', (0, N.BEAM_W_Y, R / 2), (32, N.BEAM_W_Y, R / 2), hole='z')]
             + [L.pin_at(F, e, 3, '+z') for e in ('왼변', '오른변')]),
    dict(text='다른 5칸 빔(자홍)을 왼변 5번·오른변 5번 위에 얹고, 그 위에 웜 받침을 귀가 위로 오게 포개요. 받침의 두 핀 구멍이 빔 양끝 구멍과 겹쳐요.',
         add=[L.beam('beam5', (0, N.BEAM_B_Y, R / 2), (32, N.BEAM_B_Y, R / 2), hole='z'), printed('bracket')]),
    dict(text='3칸 핀(파랑) 두 개를 위에서 받침 → 빔 → 틀까지 꿰어 꽂아요. 받침과 빔이 함께 틀에 고정돼요.',
         add=[L.span('pin3', (x, y, N.PIN3_Z[0]), (x, y, N.PIN3_Z[1])) for x, y in N.PADS_F]),
    dict(text='5칸 축(연회색)을 바퀴 빔 3번 구멍에 위에서 꽂아 빔 밑으로 반 칸 나오게 해요. 빔 밑은 틀 가운데 빈 곳이에요. '
              '그 아래 끝에 반 부시(노랑)를 끼워 축이 위로 빠지지 않게 해요. (그림은 틀 아래에서 올려다본 모습)',
         add=[L.span('axle5', (AX, AY, N.AX5[0]), (AX, AY, N.AX5[1])),
              L.along('half_bush', (AX, AY, (N.WSTACK[0][1] + N.WSTACK[0][2]) / 2), '+z')],
         view=dict(az=38, el=-32)),
    dict(text='빔 위로 나온 축에 반 부시(노랑)를 하나 더 끼워 빔에 얹어요.',
         add=[L.along('half_bush', (AX, AY, R + N.HB / 2), '+z')]),
    dict(text='웜휠 B(이 21개, 둥근 구멍)를 허브가 아래로 오게 끼워 반 부시 위에 얹어요. B 는 축 위에서 헛돌아요.',
         add=[printed('wheelB')]),
    dict(text='웜휠 A(이 20개, 십자 구멍)를 허브가 위로 오게 끼워 B 위에 포개고, 부시(연회색)로 눌러 줘요. A 는 축과 함께 돌아요.',
         add=[printed('wheelA'), L.along('bush', (AX, AY, (N.WSTACK[-1][1] + N.WSTACK[-1][2]) / 2), '+z')]),
    dict(text='6칸 축(빨강)을 웜 받침의 왼쪽 귀 구멍에 꿰고, 903 웜을 끼우면서 오른쪽 귀 구멍까지 밀어요. 웜이 두 웜휠의 맞닿은 이 사이에 함께 물려요.',
         add=[L.span('axle6', (N.AX6[0], WY, ZW), (N.AX6[1], WY, ZW)), printed('worm')]),
    dict(text='두 귀 바깥에 반 부시(노랑)를 하나씩 끼우고, 오른쪽 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 웜이 두 웜휠을 함께 돌려요.',
         add=[_on_worm_axle('half_bush', HBL[1], HBL[2]), _on_worm_axle('half_bush', HBR[1], HBR[2]),
              _on_worm_axle('gear12', N.XS[5][1], N.XS[5][2])]),
]

AFTER = [N.GUIDE['steps'][-1]]
