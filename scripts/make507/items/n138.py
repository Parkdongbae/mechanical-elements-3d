# 138 세 날 캠 — 096 받침에 캠만 바꾼다. 한 바퀴에 세 번 고르지 않은 빠르기로 오르내린다.
import math

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from items._shared import cam_parts, cam_stand_asm

NO = 138
NAME = "세 날 캠"


def _r(t):
    return 16.0 + 5.0 * math.cos(3 * t) + 1.5 * math.cos(t)


PARTS = [
    dict(file="138-three-lobe-cam.stl", label="세 날 캠", count=1,
         make=lambda: CM.layers([(P.tri_lobe_cam()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="날이 세 개 있는 캠이 돌면 한 바퀴에 세 번, 고르지 않은 빠르기로 오르내려요.",
    lego=[("frame11x15", 1), ("beam9", 1, "지레"), ("beam7", 2, "다리"), ("axle3", 1), ("pin_free", 1), ("pin", 4), ("bush", 1)],
    steps=[
        "096 번과 같은 받침을 만들어요. 세 날 캠도 틀 아래로 19 mm쯤 튀어나오므로, 7칸 빔 다리로 틀을 띄우는 것을 빠뜨리지 마세요.",
        "하트 캠 대신 세 날 캠을 아랫변 6번 구멍의 축에 끼워요.",
        "왼변 5번 구멍의 핀에 단 9칸 빔이 캠 위에 얹히는지 확인해요.",
        "한 손으로 틀을 잡고 캠 축을 돌려서 빔 끝이 오르내리는 것을 봐요.",
    ],
    ask=["캠이 한 바퀴 돌 때 빔 끝은 몇 번 올라갈까요? 세 번 모두 같은 높이까지 올라갈까요?",
         "하트 캠과 비교하면 올라가고 내려오는 빠르기는 어떻게 다를까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요.",
)


def draw():
    g, body = P.tri_lobe_cam()
    rmin = min(_r(t) for t in np.linspace(0, 2 * math.pi, 3600))

    def extra(f):
        f.dimension(0, 0, _r(0), 0, "22.5", (0, -6))
        a = 2 * math.pi / 3
        f.label(_r(a) * math.cos(a), _r(a) * math.sin(a), -24, 26, "날(20.3)", "end")
        f.label(-rmin, 0, -30, -4, f"가장 낮은 곳({rmin:.1f})", "end")

    a = cam_parts("138-parts.svg", "138 세 날 캠 — 1개 뽑기", g,
                  [f"날이 3개(한 날이 조금 더 크다). 반지름 {rmin:.1f}~22.5 mm. 한 바퀴에 세 번 오르내린다.",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], rmin, extra)
    b = cam_stand_asm("138-assembly.svg", "138 조립 — 096 과 같은 받침에 세 날 캠", P.tri_lobe_cam,
                      ["1) 096 받침을 그대로 쓴다: 11×15 틀(하늘색) 아랫변 6번 구멍에 3칸 축(노랑), 왼변 5번 구멍에 마찰 없는 핀(연회색).",
                       "2) 하트 캠 대신 세 날 캠을 끼우고 9칸 빔(검정)을 그 위에 얹는다.",
                       "3) 한 바퀴에 빔이 세 번, 고르지 않은 빠르기로 오르내린다."],
                      "캠이 틀 아래로 19 mm 나오므로 7칸 빔(하늘색) 두 개를 틀 뒤 양옆 1·2번 구멍에 핀(검정)으로 달아 다리로 쓴다.",
                      "세 날 캠")
    return [a, b]


def check():
    g, b = P.tri_lobe_cam()
    ch = P.cross_hole()
    return [("살 두께(십자 구멍)", b.exterior.distance(ch) >= 2.0, f"{b.exterior.distance(ch):.2f} mm")]
