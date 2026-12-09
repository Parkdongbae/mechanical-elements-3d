# -*- coding: utf-8 -*-
"""138 세 날 캠 — 그림으로 보는 조립 단계. 치수·자리는 items/n138.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 y 0~8(구멍 (0,0) = 왼쪽 아래), 캠·지레 층 y −8~0.
캠 축 = 오른변 5번(48, 32), 지레 핀 = 왼변 7번(0, 48), 발 핀 = 아랫변 2번·6번(위아래로 뚫린 옆 구멍)."""
import ldraw as L
from ldraw import printed, mesh_of

import n138 as N

NO = 138
VIEW = dict(az=-32, el=22)
F = N.FRAME
D = N.show_d()
A = N.lever_angle(D)
CX, CZ = N.CX, N.CZ

PRINTS = {
    'cam': dict(dat='mm507-138-three-lobe-cam.dat', title='MM507 138 Three-Lobe Cam (printed)', stl='138-three-lobe-cam.stl',
                label='세 날 캠', icon='lego/print-138-three-lobe-cam.svg', make=lambda: mesh_of(N.cam_at(D))),
}


def _y(key, y01):
    return L.along(key, (CX, sum(y01) / 2, CZ), '+y')


STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변·오른변은 아래부터 1~11번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 아래로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='4칸 축(검정)에 부시(연회색)를 끼워 오른변 5번 구멍(앞뒤로 뚫린 구멍)에 뒤에서 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (CX, N.AX4[0], CZ), (CX, N.AX4[1], CZ)), _y('bush', N.Y_BUSH_B)],
         view=dict(az=150, el=22)),
    dict(text='앞으로 나온 축에 세 날 캠을 끼워 틀 앞면에 붙이고, 부시(연회색)를 끼워 손잡이로 써요.',
         add=[printed('cam'), _y('bush', N.Y_BUSH_F)]),
    dict(text='왼변 7번 구멍에 마찰 없는 핀(연회색)을 앞에서 꽂고, 9칸 빔(검정)의 1번 구멍을 그 핀에 끼워 빔이 캠 위에 얹히게 해요. '
              '앞 부시를 잡고 캠을 돌리면 빔 끝이 한 바퀴에 세 번, 고르지 않은 빠르기로 오르내려요.',
         add=[L.along('pin_free', (N.PX, 0.0, N.PZ), '+y'), L.beam('beam9', (N.PX, -N.FT / 2, N.PZ), N.lever_end(A), hole='y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
