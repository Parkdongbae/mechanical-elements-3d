# -*- coding: utf-8 -*-
"""084 엔진 조속기용 이중 랙 틀 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계). 치수·자리는 items/n084.py 를 그대로 읽는다.

번호 파일 좌표(x 가로, y 세로, z 앞 — 틀 뒷면 z 0, 손가락 캠 축 (0, 0)) → 단계 좌표(x, y 안쪽, z 위)는 돌림 하나로 바꾼다:
  (x, y, z) → (x, −z, y)        그래서 그림 앞쪽(−y)이 이중 랙 틀 쪽이다.
설계(n084): 세운 7×11 틀 앞에 11칸 빔 둘(틀 5·7번에 핀), 그 6번 구멍에 7칸 빔(4번 = 손가락 캠 축),
틀 거는 3칸 핀은 11칸 빔 구멍에. 발: 아랫변 2·6번에 3칸 핀을 아래로, 7칸 빔 둘을 앞뒤로. 그림은 가운데 자리."""
import holes as HO
import ldraw as L
from ldraw import printed, mesh_of

import n084 as N

NO = 84
VIEW = dict(az=32, el=24)

MAT = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]     # n084 좌표 → 단계 좌표


def W(x, y, z):
    return (x, -z, y)


FS = HO.Frame('frame7x11', at=W(*N.FRAME.at), i='+x', j='+z')   # 세운 틀: 아랫변 = 아래, 구멍 축 y
LT, S = N.LT, N.STUD
ROW = N.ROW

PRINTS = {
    'rack': dict(dat='mm507-084-double-rack-frame.dat', title='MM507 084 Double Rack Frame (printed)', stl='084-double-rack-frame.stl',
                 label='이중 랙 틀', icon='lego/print-084-double-rack-frame.svg', make=lambda: mesh_of(N.rack_at(0.0, 0.0).transform(MAT))),
    'finger': dict(dat='mm507-084-finger-cam.dat', title='MM507 084 Finger Cam (printed)', stl='084-finger-cam.stl',
                   label='손가락 캠', icon='lego/print-084-finger-cam.svg', make=lambda: mesh_of(N.finger_at(60.0).transform(MAT))),
}


def _on(key, z0, z1):
    """손가락 캠 축(앞뒤) 위 부시·기어: z 구간 z0~z1"""
    return L.along(key, W(0, 0, (z0 + z1) / 2), '+y')


ZC = LT / 2          # 틀 두께 가운데
L_ROW, R_ROW = N.pin_rows(0.0)

STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워요. 아랫변 구멍은 왼쪽부터 1~7번, 왼변·오른변 구멍은 아래부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 해요.',
         add=[L.frame(FS)] + [L.pin_at(FS, '아랫변', n, '-z', key='pin3', depth=S) for n in (2, 6)]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 뒤에서 둘째 구멍을 아래로 나온 두 3칸 핀 끝에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', W(x, N.FOOT_Y, N.FOOT_Z[0]), W(x, N.FOOT_Y, N.FOOT_Z[1]), hole='z') for x in N.FOOT_X]),
    dict(text='왼변 5번·7번, 오른변 5번·7번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(FS, side, n, '-y') for side in ('왼변', '오른변') for n in N.VB_ROWS]),
    dict(text='11칸 빔(자홍) 두 개를 왼변·오른변 앞에 세워 대고, 나온 핀에 5번·7번 구멍을 끼워요. 11칸 빔 구멍도 아래부터 1~11번이에요.',
         add=[L.beam('beam11', W(x, ROW(1), (N.Z_VB[0] + N.Z_VB[1]) / 2), W(x, ROW(11), (N.Z_VB[0] + N.Z_VB[1]) / 2), hole='y')
              for x in N.VB_X]),
    dict(text='두 11칸 빔의 6번 구멍(가운데)에 핀(검정)을 꽂고, 7칸 빔(하늘색)을 가로로 대어 1번·7번 구멍을 끼워요. 7칸 빔 4번 구멍이 손가락 캠 축 자리예요.',
         add=[L.along('pin', W(x, 0.0, N.Z_VB[1]), '+y') for x in N.VB_X]
             + [L.beam('beam7', W(-N.PIN_X, 0.0, (N.Z_HB[0] + N.Z_HB[1]) / 2), W(N.PIN_X, 0.0, (N.Z_HB[0] + N.Z_HB[1]) / 2), hole='y')]),
    dict(text='5칸 축(연회색)에 부시(연회색)를 끼우고, 틀 뒤 빈칸으로 넣어 7칸 빔 4번 구멍에 뒤에서 꽂아요. 축이 앞으로 나와요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', W(0, 0, N.AX5_Z[0]), W(0, 0, N.AX5_Z[1])), _on('bush', *N.BUSH_Z[0])],
         view=dict(az=212, el=24)),
    dict(text=f'3칸 핀(파랑) 두 개를 왼쪽 11칸 빔 {L_ROW}번, 오른쪽 11칸 빔 {R_ROW}번 구멍에 뒤에서 꽂아 앞으로 두 칸 나오게 해요(가운데 자리).',
         add=[L.along('pin3', W(-N.PIN_X, ROW(L_ROW), N.Z_VB[0] + 1.5 * S), '+y'),
              L.along('pin3', W(N.PIN_X, ROW(R_ROW), N.Z_VB[0] + 1.5 * S), '+y')]),
    dict(text='이중 랙 틀의 위 긴 구멍을 왼쪽 3칸 핀에, 아래 긴 구멍을 오른쪽 3칸 핀에 걸어요. 틀은 긴 구멍을 따라 왼쪽·오른쪽으로만 움직여요.',
         add=[printed('rack')]),
    dict(text='손가락 캠을 5칸 축에 끼워 창 가운데에 두고, 앞에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요. '
              '손잡이를 앞에서 볼 때 반시계로 돌려요. 가운데 자리에서는 손가락이 어느 랙에도 닿지 않아 틀이 가만히 있어요.',
         add=[printed('finger'), _on('bush', *N.BUSH_Z[1]), _on('gear12', *N.G12_Z)]),
]

AFTER = [N.GUIDE['steps'][-1]]
