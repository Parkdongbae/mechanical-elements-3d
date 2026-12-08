# 096 하트 캠 — 고르게 돌면 지레 끝이 같은 빠르기로 오르내린다.
import math

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from items._shared import cam_parts, cam_stand_asm

NO = 96
NAME = "하트 캠"

PARTS = [
    dict(file="096-heart-cam.stl", label="하트 캠", count=1,
         make=lambda: CM.layers([(P.heart_cam()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="하트 모양 캠이 고르게 돌면 그 위에 얹은 지레의 끝이 같은 빠르기로 올랐다 내려와요.",
    lego=[("frame11x15", 1), ("beam9", 1, "지레"), ("beam7", 2, "다리"), ("axle3", 1), ("pin_free", 1), ("pin", 4), ("bush", 1)],
    steps=[
        "11×15 틀을 세워요(짧은 변이 아래). 캠이 틀 아랫변보다 22 mm쯤 아래로 튀어나와서, 그냥 세우면 캠이 바닥에 닿아요.",
        "그래서 틀을 띄워요. 7칸 빔 두 개를 틀 뒤쪽 왼변과 오른변의 아래쪽 1번·2번 구멍에 핀 두 개씩으로 세로로 붙여 다리를 만들고, 이 다리 위에 틀을 세워요.",
        "아랫변의 6번 구멍(가운데)에 캠 축을 꽂고 하트 캠을 끼워요.",
        "왼변 5번 구멍에 마찰 없는 핀을 꽂고, 9칸 빔의 1번 구멍을 그 핀에 달아서 빔이 캠 위에 얹히게 해요.",
        "한 손으로 틀을 잡고, 다른 손으로 캠 축을 고르게 돌려서 빔 끝이 오르내리는지 봐요.",
    ],
    ask=["캠을 고르게 돌릴 때 빔 끝이 올라가는 빠르기는 일정할까요?",
         "캠이 한 바퀴 돌 때 빔은 몇 번 오르내릴까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요.",
)


def draw():
    g, body = P.heart_cam()

    def extra(f):
        f.dimension(0, 0, 0, -P.HEART_R0, "10", (12, 0))
        r = P.HEART_R0 + P.HEART_LIFT
        f.line(0, 3, 0, 23, "lead")
        f.line(-r, 1, -r, 23, "lead")
        f.dimension(0, 21.5, -r, 21.5, "26", (0, -6))
        f.label(-2 * STUD, -2.5, -22, -24, "둥근 구멍 Ø5.1(표시)", "end")
        f.label(P.HEART_R0 + 0.3, 0, 20, -10, "가장 낮은 곳", "start")
        f.label(-r - 0.3, 0, -30, 12, "가장 높은 곳", "end")

    a = cam_parts("096-parts.svg", "096 하트 캠 — 1개 뽑기", g,
                  ["반지름이 10 mm 에서 26 mm 까지 반 바퀴 동안 고르게 늘고, 나머지 반 바퀴에 고르게 준다(오름 16 mm).",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], P.HEART_R0, extra)
    b = cam_stand_asm("096-assembly.svg", "096 조립 — 11×15 틀, 캠 축, 9칸 빔 지레", P.heart_cam,
                      ["1) 11×15 틀(하늘색)을 세우고 아랫변 6번 구멍에 3칸 축(노랑), 왼변 5번 구멍에 마찰 없는 핀(연회색)을 꽂는다.",
                       "2) 축에 하트 캠을 끼우고 부시로 막는다. 9칸 빔(검정) 1번 구멍을 핀에 달아 캠 위에 얹는다.",
                       "3) 캠을 고르게 돌리면 빔 끝이 같은 빠르기로 올라갔다 내려온다(점선: 가장 낮을 때·높을 때)."],
                      "캠이 틀 아래로 22 mm 나오므로 7칸 빔(하늘색) 두 개를 틀 뒤 양옆 1·2번 구멍에 핀(검정)으로 달아 다리로 쓴다.",
                      "하트 캠")
    return [a, b]


def check():
    g, b = P.heart_cam()
    ch = P.cross_hole()
    rs = [P.HEART_R0 + P.HEART_LIFT * min(t, 360 - t) / 180 for t in range(0, 360, 5)]
    steps = [rs[i + 1] - rs[i] for i in range(0, 35)]
    return [
        ("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
        ("반 바퀴 동안 반지름이 고르게 늚", max(steps) - min(steps) < 1e-9, f"5°마다 {steps[0]:.3f} mm(오름 {P.HEART_LIFT:.0f} mm)"),
    ]
