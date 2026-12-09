# -*- coding: utf-8 -*-
"""274 포물선 팔 조속기 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n274.py 를 그대로 읽어 쓴다(틀 좌표 x 오른쪽, y 뒤, z 위, 눕힌 7×11 틀 아랫면 z 0, 앞 긴 변(아랫변) y 0).

설계(n274): 9칸 빔을 틀 아랫변 3~11번 위에 겹쳐 3·11번에 핀. 스핀들(12칸 축) = 아랫변 7번(위아래로 뚫린 구멍) x 48,
손잡이 축(5칸) = 10번 위 빔 구멍 x 72(틀 10번은 옆 구멍이라 축 끝이 틀 윗면에 얹힘). 그림은 판이 x–z 면, 오른쪽 추 r 16·왼쪽 추 r 32."""
import ldraw as L
from ldraw import printed, mesh_of

import n274 as N

NO = 274
VIEW = dict(az=30, el=20)
F = N.FRAME
SX, CX = N.SPX, N.CRX
FT = N.FT
R_A, R_B = N.RIDE_R            # 16, −32
HX, HY = N.handle_xy()

PRINTS = {
    'plate': dict(dat='mm507-274-parabola-plate.dat', title='MM507 274 Parabola Slot Plate (printed)', stl='274-parabola-plate.stl',
                  label='포물선 홈 판', icon='lego/print-274-parabola-plate.svg', make=lambda: mesh_of(N.plate_at())),
    'roller': dict(dat='mm507-274-roller.dat', title='MM507 274 Roller (printed)', stl='274-roller.stl',
                   label='롤러 L', icon='lego/print-274-roller.svg', make=lambda: mesh_of(N.roller_at(R_A))),
    'disk': dict(dat='mm507-274-weight-disk.dat', title='MM507 274 Weight Disk (printed)', stl='274-weight-disk.stl',
                 label='추 원판 K', icon='lego/print-274-weight-disk.svg', make=lambda: mesh_of(N.disk_at(R_A, -1))),
    'crank': dict(dat='mm507-274-crank.dat', title='MM507 274 Crank Arm (printed)', stl='274-crank.stl',
                  label='손잡이 팔', icon='lego/print-274-crank.svg', make=lambda: mesh_of(N.crank_at())),
}


def _rider(r):
    """추 한 벌: 3칸 축 + 원판(앞) + 롤러 + 원판(뒤). 첫째 자리(r 16)에서 옮겨 둘째 자리(r −32)에"""
    z = N.zc(abs(r))
    dx, dz = r - R_A, z - N.zc(abs(R_A))
    sh = (dx, 0.0, dz)
    return [L.span('axle3', (SX + r, -1.5 * N.STUD, z), (SX + r, 1.5 * N.STUD, z)),
            printed('disk', shift=sh), printed('roller', shift=sh), printed('disk', shift=(dx, N.PT_ + 1.0 + N.DISK_T, dz))]


STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 좌우로 가게 탁자에 눕혀요. 앞 긴 변(아랫변) 구멍은 왼쪽부터 1~11번이고, 홀수 번이 위아래로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='아랫변 3번·11번에 핀(검정)을 아래에서 꽂아 반이 위로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', n, '+z') for n in N.BEAM_N]),
    dict(text='9칸 빔(검정)을 아랫변 3~11번 위에 겹쳐 양 끝 구멍을 두 핀에 끼워요.',
         add=[L.beam('beam9', (2 * N.STUD, 0, 1.5 * FT), (10 * N.STUD, 0, 1.5 * FT), hole='z')]),
    dict(text='12칸 축(빨강, 스핀들)을 7번 구멍에 위에서 탁자까지 꽂고, 반 부시(노랑) → 12이 기어(검정)를 끼워 빔 위에 얹어요.',
         add=[L.span('axle12', (SX, 0, N.AX12_Z[0]), (SX, 0, N.AX12_Z[1])), L.along('half_bush', (SX, 0, N.Z_BEAM1 + 2), '+z'),
              L.along('gear12', (SX, 0, N.Z_GEAR0 + FT / 2), '+z')], view=dict(zoom=1.3, dy=-0.2)),
    dict(text='5칸 축(연회색)을 10번 위 9칸 빔 구멍에 꽂아요(틀 10번은 옆 구멍이라 축 끝이 틀 윗면에 얹혀요). 반 부시(노랑) → 36이 기어(검정)를 끼워 12이 기어와 맞물려요.',
         add=[L.span('axle5', (CX, 0, N.AX5_Z[0]), (CX, 0, N.AX5_Z[1])), L.along('half_bush', (CX, 0, N.Z_BEAM1 + 2), '+z'),
              L.along('gear36', (CX, 0, N.Z_GEAR0 + FT / 2), '+z')], view=dict(zoom=1.3, dy=-0.2)),
    dict(text='손잡이 팔을 구멍이 앞으로 가게 5칸 축에 끼우고, 끝 구멍에 3칸 핀(파랑)의 짧은 쪽을 꽂아 손잡이로 써요.',
         add=[printed('crank'), L.span('pin3', (HX, HY, N.Z_CRANK0), (HX, HY, N.HANDLE_TOP))], view=dict(zoom=1.3, dy=-0.2)),
    dict(text='포물선 홈 판의 가운데 십자 구멍을 스핀들 위에서 꿰어 내려, 판 아래 끝이 손잡이보다 조금 높은 곳(탁자에서 53 mm)에 멈춰요.',
         add=[printed('plate')]),
    dict(text='추 두 벌을 만들어 판의 홈에 끼워요: 3칸 축(노랑)에 원판 → (홈 속에서) 롤러 → 원판 차례로 끼워, 원판 두 장이 판을 사이에 두고 롤러가 홈 아래 가장자리에 얹혀요. '
              '손잡이를 점점 빨리 돌리면 추가 홈을 타고 바깥 위로 올라가요(오른쪽은 느릴 때, 왼쪽은 빠를 때 자리).',
         add=_rider(R_A) + _rider(R_B), view=dict(zoom=1.2, dy=0.15)),
]

AFTER = [N.GUIDE['steps'][-1]]
