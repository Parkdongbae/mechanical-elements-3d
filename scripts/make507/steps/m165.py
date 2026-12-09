# -*- coding: utf-8 -*-
"""165 물결 캠과 흔들막대 — 그림으로 보는 조립 단계. 치수·자리는 items/n165.py 를 그대로 읽어 쓴다.
번호 좌표(x 가로, y 높이, z 깊이 앞 = +z) → 단계 좌표(x 오른쪽, y 뒤, z 위)는 N.W.
세운 11×15 틀(긴 변이 아래, 단계 y −8~0). 앞뒤로 뚫린 홀수 번: 받침점 = 윗변 9번, 안내 핀 = 아랫변 3번, 캠 받침 = 윗변 13·15번.
다리 = 왼변·오른변 2·4번(좌우 옆 구멍)에 핀으로 단 11칸 빔(구멍 좌우), 발 = 다리 아래 두 구멍의 3칸 핀에 끼운 L 빔 3×5 넷.
그림 자세: 캠 0°(굴림대가 물결 높은 곳 아래, 세운 막대가 가장 아래)."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n165 as N

NO = 165
VIEW = dict(az=30, el=22)
F = N.FRAME
W = N.W
S = 8.0
HS = N.lever_holes(0.0)
DT = N.disc_top()
Y0, Y1 = N.shelf_y()
YD = -N.LEG_DEPTH           # 다리·발 구멍 줄 깊이(단계 y −4)


def _cam_coarse():
    """보기용 물결 캠(둘레 360 칸 — 뽑는 STL 은 1440 칸)"""
    keep = N.NTH, N.TH
    try:
        N.NTH = 360
        N.TH = np.linspace(0, 2 * np.pi, N.NTH, endpoint=False)
        m = N.cam_solid.__wrapped__()
    finally:
        N.NTH, N.TH = keep
    return N.cam_at(0.0, m)


PRINTS = {
    'bracket': dict(dat='mm507-165-cam-bracket.dat', title='MM507 165 Cam Bracket (printed)', stl='165-cam-bracket.stl',
                    label='캠 받침(선반)', icon='lego/print-165-cam-bracket.svg', make=lambda: mesh_of(N.bracket_at())),
    'roller': dict(dat='mm507-165-roller.dat', title='MM507 165 Roller (printed)', stl='165-roller.stl',
                   label='굴림대(지름 12)', icon='lego/print-165-roller.svg', make=lambda: mesh_of(N.roller_at(0.0))),
    'bar': dict(dat='mm507-165-upright-bar.dat', title='MM507 165 Upright Bar (printed)', stl='165-upright-bar.stl',
                label='세운 막대(긴 홈)', icon='lego/print-165-upright-bar.svg', make=lambda: mesh_of(N.bar_at(0.0))),
    'cam': dict(dat='mm507-165-wave-cam.dat', title='MM507 165 Wave Cam (printed)', stl='165-wave-cam.stl',
                label='물결 캠', icon='lego/print-165-wave-cam.svg', make=lambda: mesh_of(_cam_coarse())),
}


def _feet():
    out = []
    for x in N.LEG_X:
        s = N.SIDE[x]
        out += [L.span('pin3', (x - 12, YD, z), (x + 12, YD, z)) for z in (N.FOOT_ZC, N.FOOT_ZC + S)]
        xo, xi = x + s * S, x - s * S
        out.append(L.place('lbeam_azure', (xo, YD - N.FOOT_LEN, N.FOOT_ZC), z_to='+y', y_to='+x'))
        out.append(L.place('lbeam_azure', (xi, YD + N.FOOT_LEN, N.FOOT_ZC), z_to='-y', y_to='-x'))
    return out


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~15번, 왼변·오른변은 아래부터 1~11번이고, '
              '홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫린 구멍이에요. 왼변·오른변 2번·4번(좌우로 뚫린 옆 구멍)에 핀(검정)을 바깥에서 꽂아 반이 옆으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, sd, n, d) for sd, d in (('왼변', '-x'), ('오른변', '+x')) for n in N.LEG_N]),
    dict(text='11칸 빔(자홍) 두 개를 구멍이 좌우를 보게 세로로 세워, 위에서 1번·3번 구멍을 옆으로 나온 핀에 끼워 다리로 써요.',
         add=[L.beam('beam11', (x, YD, N.LEG_HOLES[0]), (x, YD, N.LEG_HOLES[-1]), hole='x') for x in N.LEG_X]),
    dict(text='다리 맨 아래 두 구멍(10·11번)에 3칸 핀(파랑)을 꿰고, L 빔 3×5(하늘색)를 짧은 팔이 위로 가게 다리 양쪽에 끼워요. '
              '바깥쪽 L 빔은 긴 팔이 앞으로, 안쪽 L 빔은 뒤로 가서 틀이 앞뒤로 넘어지지 않아요.',
         add=_feet(), view=dict(az=40, el=14)),
    dict(text='틀 윗변 13번·15번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (13, 15)], view=dict(zoom=1.4, dx=0.15, dy=0.15)),
    dict(text='캠 받침의 세운 판 물방울 구멍 두 개를 두 핀에 끼워요. 선반이 앞으로 나와 위에 와요.',
         add=[printed('bracket')], view=dict(zoom=1.4, dx=0.15, dy=0.15)),
    dict(text='틀 윗변 9번 구멍에 마찰 없는 핀(연회색)을 뒤에서 꽂고, 9칸 빔(검정, 흔들막대)의 7번 구멍을 끼워요. 빔 구멍은 왼쪽부터 1~9번이에요.',
         add=[L.pin_at(F, '윗변', 9, '-y', key='pin_free'),
              L.beam('beam9', W(*HS[0], (N.L1 + N.L2) / 2), W(*HS[-1], (N.L1 + N.L2) / 2), hole='y')]),
    dict(text='흔들막대 1번·9번 구멍에 마찰 없는 핀(연회색)을 앞으로 반 나오게 꽂고, 9번 핀에 굴림대를 끼워요.',
         add=[L.along('pin_free', W(*HS[k], N.L2), '-y') for k in (0, 8)] + [printed('roller')]),
    dict(text='세운 막대의 위 구멍을 흔들막대 1번 핀에 끼우고, 긴 홈에 3칸 핀(황갈색, 마찰 없음)을 앞에서 꽂아 틀 아랫변 3번 구멍까지 밀어 넣어요.',
         add=[printed('bar'), L.span('pin3_free', W(*N.GUIDE_PIN, N.L3), W(*N.GUIDE_PIN, 0.0))]),
    dict(text='4칸 축(검정) 위 끝에 12이 기어(검정, 손잡이)를 끼우고, 축을 선반 구멍에 위에서 꽂아요.',
         add=[L.span('axle4', W(N.CAM_X, DT - N.DISC_T - N.HUB_L, N.CAM_Z), W(N.CAM_X, DT - N.DISC_T - N.HUB_L + 4 * S, N.CAM_Z)),
              L.along('gear12', W(N.CAM_X, Y1 + S / 2, N.CAM_Z), '+z')], view=dict(zoom=1.4, dx=0.12, dy=0.15)),
    dict(text='선반 밑으로 나온 축에 반 부시(노랑) → 물결 캠 허브 차례로 끼워요. 캠의 물결이 아래로, 굴림대 위에 얹혀요. '
              '손잡이를 돌리면 물결을 따라 굴림대가 오르내리고, 흔들막대가 흔들려 세운 막대가 곧게 오르내려요. 세운 막대 아래 구멍에 50 g 추를 걸어요.',
         add=[L.along('half_bush', W(N.CAM_X, DT + 2.0, N.CAM_Z), '+z'), printed('cam')]),
]

AFTER = [N.GUIDE['steps'][-1]]
