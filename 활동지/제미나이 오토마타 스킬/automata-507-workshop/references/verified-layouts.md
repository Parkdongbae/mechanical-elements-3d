# 검증된 배치

공방에서 손잡이를 여러 바퀴, 양쪽 방향으로 돌려 겹치지 않는 것을 확인한 배치다. `board`와 `mechanisms`의 숫자를 그대로 쓰고, `name`, `title`, `story`, `figures`만 더한다. `driver`가 없으면 손잡이가 움직인다. 507의 두 번호가 같은 부품이면 "같은 부품 2개" 줄을 쓴다.

## gear + gear (기어 + 기어)

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[30,80],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":180,"pin":16},{"type":"gear","id":"b","driver":"a","driverTeeth":20,"teeth":30,"dir":90}]}

그림 자리: `a`(돎) 지름 65 이하, fixed 지름 65 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-33,80]; `b` 축 [-33,143]; `a` fixed 자리 [-33,80]; `b` fixed 자리 [-33,143]

빈자리: x 60~160, y 10~210 / x -160~-70, y 10~190

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 9/4바퀴에 `b` 한 바퀴

## gear + friction (기어 + 마찰 바퀴) = friction + gear

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-100,85],"pin":22},{"type":"gear","id":"a","driverTeeth":20,"teeth":24,"dir":-45,"pin":16},{"type":"friction","id":"b","driver":"a","driverR":22,"r":44,"dir":0}]}

그림 자리: `a`(돎) 지름 45 이하, fixed 지름 45 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-61,46]; `b` 축 [5,46]; `a` fixed 자리 [-61,46]; `b` fixed 자리 [5,46]

빈자리: x -70~160, y 90~230 / x -160~-70, y 120~230

빠르기: 손잡이 6/5바퀴에 `a` 한 바퀴; 손잡이 12/5바퀴에 `b` 한 바퀴

## gear + belt (기어 + 벨트) = belt + gear

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-90,110],"pin":24},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":180,"pin":20},{"type":"belt","id":"b","driver":"a","at":[90,160],"r":30,"cross":true}]}

그림 자리: `a`(돎) 지름 60 이하, fixed 지름 60 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-153,110]; `b` 축 [90,160]; `a` fixed 자리 [-153,110]; `b` fixed 자리 [90,160]

빈자리: x -60~160, y 10~130 / x -130~50, y 140~230

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 5/2바퀴에 `b` 한 바퀴

## gear + step (기어 + 한 칸씩) = step + gear

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[-5,115],"pin":24},{"type":"step","id":"a","n":10,"dir":180,"pin":18},{"type":"gear","id":"b","driver":"a","driverTeeth":20,"teeth":20,"dir":90}]}

그림 자리: `a`(돎) 지름 70 이하, fixed 지름 70 이하, `b`(돎) 지름 80 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-75,115]; `b` 축 [-75,165]; `a` fixed 자리 [-75,115]; `b` fixed 자리 [-75,165]

빈자리: x 30~120, y 10~190 / x -120~20, y 10~80

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 바퀴

## gear + ratchet (기어 + 래칫) = ratchet + gear

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-20,130],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":135,"pin":18},{"type":"ratchet","id":"b","driver":"a","at":[60,140],"teeth":12}]}

그림 자리: `a`(돎) 지름 65 이하, fixed 지름 20 이하, `b`(돎) 지름 90 이하, fixed 지름 75 이하, `b_arm`(흔들림) 지름 90 이하, fixed 지름 75 이하

위치(뒤판 좌표): `a` 축 [-64,174]; `b` 축 [60,140]; `b_arm` 끝 x 35~71, y 186~192; `a` fixed 자리 [-64,174]; `b` fixed 자리 [60,140]; `b_arm` fixed 자리 [60,140]

빈자리: x -160~20, y 10~100 / x 20~160, y 10~100

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b_arm` 한 번 흔들리고 `b` 한 칸, 18바퀴에 `b` 한 바퀴

## gear + swing (기어 + 급속 귀환) = swing + gear

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[-105,165],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":-45,"pin":20},{"type":"swing","id":"b","driver":"a","pivotDir":80,"arm":50,"armAngle":15}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(흔들림) 지름 90 이하, fixed 지름 40 이하

위치(뒤판 좌표): `a` 축 [-61,121]; `b` 끝 x -13~-2, y 163~201; `b` fixed 자리 [-52,170]

빈자리: x -20~160, y 10~160 / x -160~-40, y 10~70

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b` 한 번 왕복

## gear + yoke (기어 + 홈 요크) = yoke + gear

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-85,140],"pin":18},{"type":"gear","id":"a","driverTeeth":20,"teeth":24,"dir":-90},{"type":"yoke","id":"b","dir":0,"length":115}]}

그림 자리: `a`(돎) 지름 60 이하, fixed 지름 45 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-85,85]; `b` 끝 x 18~54, y 140~140; `a` fixed 자리 [-85,85]; `b` fixed 자리 [-5,140]

빈자리: x -50~140, y 10~130 / x 0~140, y 140~210

빠르기: 손잡이 6/5바퀴에 `a` 한 바퀴; 손잡이 1바퀴에 `b` 한 번 왕복

## gear + slider (기어 + 미끄럼 막대) = slider + gear

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[0,100],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":90,"pin":18},{"type":"slider","id":"b","driver":"a","dir":0,"rod":65,"length":100}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [0,163]; `b` 끝 x 141~177, y 163~163; `b` fixed 자리 [121,163]

빈자리: x -140~-40, y 10~210 / x 30~140, y 10~140

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b` 한 번 왕복

## gear + fourbar (기어 + 네 막대 링크) = fourbar + gear

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[-15,70],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":180,"pin":18},{"type":"fourbar","id":"b","driver":"a","pivot":[-70,135],"rocker":45,"rod":80,"point":[70,35]}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-78,70]; `b` 끝 x -146~-133, y 92~146; `b` fixed 자리 [-70,135]

빈자리: x 10~160, y 10~190 / x -60~10, y 100~190

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b` 한 번 왕복

## gear + cam (기어 + 캠) = cam + gear

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[5,145],"pin":24},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":-90,"pin":16},{"type":"cam","id":"b","driver":"a","profile":"dwell","dir":180,"length":90,"lift":14}]}

그림 자리: `a`(돎) 지름 60 이하, fixed 지름 60 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [5,82]; `b` 끝 x -118~-104, y 82~82; `a` fixed 자리 [5,82]; `b` fixed 자리 [-84,82]

빈자리: x 40~120, y 10~170 / x -120~-30, y 100~190

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b` 한 번 왕복

## gear + tongs (기어 + 레이지 통즈) = tongs + gear

{"board":{"w":260,"h":240},"mechanisms":[{"type":"crank","at":[-80,60],"pin":20},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":90,"pin":16},{"type":"slider","id":"b","driver":"a","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 30 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-80,123]; `b` 끝 x 48~80, y 123~123; `c` 끝 x 152~248, y 123~123; `b` fixed 자리 [33,123]; `c` fixed 자리 [98,123]

빈자리: x -50~110, y 10~90 / x -60~100, y 150~230

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴; 손잡이 3/2바퀴에 `b` 한 번 왕복; 손잡이 3/2바퀴에 `c` 한 번 왕복

## friction + friction (마찰 바퀴 + 마찰 바퀴)

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[-90,160],"pin":22},{"type":"friction","id":"a","driverR":22,"r":44,"dir":90,"pin":22},{"type":"friction","id":"b","driver":"a","driverR":22,"r":44,"dir":0}]}

그림 자리: `a`(돎) 지름 70 이하, fixed 지름 70 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-90,226]; `b` 축 [-24,226]; `a` fixed 자리 [-90,226]; `b` fixed 자리 [-24,226]

빈자리: x -60~140, y 10~180 / x -140~-60, y 10~130

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 4바퀴에 `b` 한 바퀴

## friction + belt (마찰 바퀴 + 벨트) = belt + friction

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-20,60],"pin":22},{"type":"friction","id":"a","driverR":22,"r":35,"dir":90,"pin":20},{"type":"belt","id":"b","driver":"a","at":[85,135],"r":35,"cross":false}]}

그림 자리: `a`(돎) 지름 50 이하, fixed 지름 50 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-20,117]; `b` 축 [85,135]; `a` fixed 자리 [-20,117]; `b` fixed 자리 [85,135]

빈자리: x -160~-50, y 10~230 / x 10~160, y 10~100

빠르기: 손잡이 35/22바퀴에 `a` 한 바퀴; 손잡이 1225/396바퀴에 `b` 한 바퀴

## friction + step (마찰 바퀴 + 한 칸씩) = step + friction

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-95,115],"pin":20},{"type":"friction","id":"a","driverR":22,"r":44,"dir":-45,"pin":20},{"type":"step","id":"b","driver":"a","n":10,"dir":0}]}

그림 자리: `a`(돎) 지름 70 이하, fixed 지름 70 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-48,68]; `b` 축 [22,68]; `a` fixed 자리 [-48,68]; `b` fixed 자리 [22,68]

빈자리: x 60~160, y 10~210 / x -70~60, y 110~210

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 2바퀴에 `b` 한 칸, 20바퀴에 한 바퀴

## friction + ratchet (마찰 바퀴 + 래칫) = ratchet + friction

{"board":{"w":340,"h":230},"mechanisms":[{"type":"crank","id":"crank","at":[-120,160]},{"type":"friction","id":"big","driverR":22,"r":44,"dir":-90,"pin":22},{"type":"ratchet","id":"count","driver":"big","at":[10,95],"teeth":10,"r":36}]}

그림 자리: `big`(돎) 지름 60 이하, fixed 지름 30 이하, `count`(돎) 지름 90 이하, fixed 지름 75 이하, `count_arm`(흔들림) 지름 90 이하, fixed 지름 75 이하

위치(뒤판 좌표): `big` 축 [-120,94]; `count` 축 [10,95]; `count_arm` 끝 x -30~10, y 130~148; `big` fixed 자리 [-120,94]; `count` fixed 자리 [10,95]; `count_arm` fixed 자리 [10,95]

빈자리: x 50~160, y 10~220 / x -90~30, y 160~220

빠르기: 손잡이 2바퀴에 `big` 한 바퀴; 손잡이 2바퀴에 `count_arm` 한 번 흔들리고 `count` 한 칸, 20바퀴에 `count` 한 바퀴

## friction + swing (마찰 바퀴 + 급속 귀환) = swing + friction

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-45,140],"pin":20},{"type":"friction","id":"a","driverR":22,"r":44,"dir":0,"pin":20},{"type":"swing","id":"b","driver":"a","pivotDir":90,"arm":70,"armAngle":180}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(흔들림) 지름 20 이하, fixed 지름 45 이하

위치(뒤판 좌표): `a` 축 [21,140]; `b` 끝 x -49~-44, y 169~220; `b` fixed 자리 [21,194]

빈자리: x -160~-70, y 10~190 / x 70~160, y 10~190

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 2바퀴에 `b` 한 번 왕복

## friction + yoke (마찰 바퀴 + 홈 요크) = yoke + friction

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-110,80],"pin":20},{"type":"friction","id":"a","driverR":22,"r":40,"dir":0,"pin":20},{"type":"yoke","id":"b","driver":"a","dir":0,"length":120}]}

그림 자리: `a`(돎) 지름 60 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-48,80]; `b` 끝 x 58~98, y 80~80; `b` fixed 자리 [38,80]

빈자리: x -10~160, y 90~210 / x -160~-10, y 120~210

빠르기: 손잡이 20/11바퀴에 `a` 한 바퀴; 손잡이 20/11바퀴에 `b` 한 번 왕복

## friction + slider (마찰 바퀴 + 미끄럼 막대) = slider + friction

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[10,65],"pin":20},{"type":"friction","id":"a","driverR":22,"r":44,"dir":90,"pin":20},{"type":"slider","id":"b","driver":"a","dir":0,"rod":65,"length":100}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [10,131]; `b` 끝 x 149~189, y 131~131; `b` fixed 자리 [132,131]

빈자리: x -160~-30, y 10~210 / x 50~160, y 10~110

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 2바퀴에 `b` 한 번 왕복

## friction + fourbar (마찰 바퀴 + 네 막대 링크) = fourbar + friction

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[-90,110],"pin":22},{"type":"friction","id":"a","driverR":22,"r":44,"dir":45,"pin":16},{"type":"fourbar","id":"b","driver":"a","pivot":[-80,60],"rocker":50,"rod":90,"point":[70,35]}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 40 이하

위치(뒤판 좌표): `a` 축 [-43,157]; `b` 끝 x -5~5, y 75~108; `b` fixed 자리 [-80,60]

빈자리: x 10~160, y 10~190 / x -160~-90, y 10~80

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 2바퀴에 `b` 한 번 왕복

## friction + cam (마찰 바퀴 + 캠) = cam + friction

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[50,120],"pin":24},{"type":"friction","id":"a","driverR":22,"r":44,"dir":-90,"pin":16},{"type":"cam","id":"b","driver":"a","profile":"round","dir":180,"length":90,"lift":14}]}

그림 자리: `a`(돎) 지름 65 이하, fixed 지름 65 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [50,54]; `b` 끝 x -73~-59, y 54~54; `a` fixed 자리 [50,54]; `b` fixed 자리 [-39,54]

빈자리: x -120~10, y 70~190 / x -120~-40, y 10~50

빠르기: 손잡이 2바퀴에 `a` 한 바퀴; 손잡이 2바퀴에 `b` 한 번 왕복

## friction + tongs (마찰 바퀴 + 레이지 통즈) = tongs + friction

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-110,150],"pin":20},{"type":"friction","id":"a","driverR":22,"r":35,"dir":-90,"pin":16},{"type":"slider","id":"b","driver":"a","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(돎) 지름 50 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 30 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-110,93]; `b` 끝 x 18~50, y 93~93; `c` 끝 x 122~218, y 93~93; `b` fixed 자리 [3,93]; `c` fixed 자리 [68,93]

빈자리: x -80~100, y 120~210 / x -90~30, y 10~70

빠르기: 손잡이 35/22바퀴에 `a` 한 바퀴; 손잡이 35/22바퀴에 `b` 한 번 왕복; 손잡이 35/22바퀴에 `c` 한 번 왕복

## belt + belt (벨트 + 벨트)

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[-60,75],"pin":24},{"type":"belt","id":"a","at":[0,165],"r":35,"cross":false,"pin":20},{"type":"belt","id":"b","driver":"a","at":[10,90],"r":30,"cross":true}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 90 이하, `b`(돎) 지름 75 이하, fixed 지름 75 이하

위치(뒤판 좌표): `a` 축 [0,165]; `b` 축 [10,90]; `a` fixed 자리 [0,165]; `b` fixed 자리 [10,90]

빈자리: x 40~140, y 10~210 / x -140~-40, y 110~230

빠르기: 손잡이 35/18바퀴에 `a` 한 바퀴; 손잡이 175/54바퀴에 `b` 한 바퀴

## belt + step (벨트 + 한 칸씩) = step + belt

{"board":{"w":260,"h":220},"mechanisms":[{"type":"crank","at":[-105,105],"pin":24},{"type":"belt","id":"a","at":[45,150],"r":25,"cross":false,"pin":22},{"type":"step","id":"b","driver":"a","n":5,"dir":180}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 90 이하, `b`(돎) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [45,150]; `b` 축 [-25,150]; `a` fixed 자리 [45,150]; `b` fixed 자리 [-25,150]

빈자리: x -70~110, y 10~100 / x -120~-70, y 10~70

빠르기: 손잡이 25/18바퀴에 `a` 한 바퀴; 손잡이 25/18바퀴에 `b` 한 칸, 125/18바퀴에 한 바퀴

## belt + ratchet (벨트 + 래칫) = ratchet + belt

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[30,150],"pin":22},{"type":"belt","id":"a","at":[-65,140],"r":25,"cross":false,"pin":18},{"type":"ratchet","id":"b","driver":"a","at":[-20,60],"teeth":12}]}

그림 자리: `a`(돎) 지름 90 이하, `b`(돎) 지름 90 이하, fixed 지름 75 이하, `b_arm`(흔들림) 지름 90 이하, lift 6, fixed 지름 75 이하

위치(뒤판 좌표): `a` 축 [-65,140]; `b` 축 [-20,60]; `b_arm` 끝 x -15~18, y 96~112; `b` fixed 자리 [-20,60]; `b_arm` fixed 자리 [-20,60]

빈자리: x 60~140, y 10~170 / x -140~-50, y 10~110

빠르기: 손잡이 25/18바퀴에 `a` 한 바퀴; 손잡이 25/18바퀴에 `b_arm` 한 번 흔들리고 `b` 한 칸, 50/3바퀴에 `b` 한 바퀴

## belt + swing (벨트 + 급속 귀환) = swing + belt

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-55,120],"pin":20},{"type":"belt","id":"a","at":[0,80],"r":35,"cross":false,"pin":20},{"type":"swing","id":"b","driver":"a","pivotDir":60,"arm":70,"armAngle":90}]}

그림 자리: `a`(돎) 지름 75 이하, `b`(흔들림) 지름 90 이하, fixed 지름 35 이하

위치(뒤판 좌표): `a` 축 [0,80]; `b` 끝 x -5~53, y 185~192; `b` fixed 자리 [24,122]

빈자리: x 60~160, y 10~210 / x -160~-80, y 10~170

빠르기: 손잡이 35/18바퀴에 `a` 한 바퀴; 손잡이 35/18바퀴에 `b` 한 번 왕복

## belt + yoke (벨트 + 홈 요크) = yoke + belt

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[-95,115],"pin":22},{"type":"belt","id":"a","at":[95,90],"r":35,"cross":true,"pin":22},{"type":"yoke","id":"b","driver":"a","dir":90,"length":115}]}

그림 자리: `a`(돎) 지름 75 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [95,90]; `b` 끝 x 95~95, y 189~233; `b` fixed 자리 [95,169]

빈자리: x -60~60, y 10~190 / x -120~-60, y 10~80

빠르기: 손잡이 35/18바퀴에 `a` 한 바퀴; 손잡이 35/18바퀴에 `b` 한 번 왕복

## belt + slider (벨트 + 미끄럼 막대) = slider + belt

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[35,55],"pin":22},{"type":"belt","id":"a","at":[0,140],"r":35,"cross":true,"pin":18},{"type":"slider","id":"b","driver":"a","dir":0,"rod":65,"length":90}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [0,140]; `b` 끝 x 131~167, y 140~140; `b` fixed 자리 [120,140]

빈자리: x -160~-30, y 10~190 / x 70~160, y 10~130

빠르기: 손잡이 35/18바퀴에 `a` 한 바퀴; 손잡이 35/18바퀴에 `b` 한 번 왕복

## belt + fourbar (벨트 + 네 막대 링크) = fourbar + belt

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[-55,60],"pin":22},{"type":"belt","id":"a","at":[45,160],"r":25,"cross":true,"pin":16},{"type":"fourbar","id":"b","driver":"a","pivot":[-60,170],"rocker":50,"rod":110,"point":[70,35]}]}

그림 자리: `a`(돎) 지름 90 이하, `b`(굽은 길) 지름 30 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [45,160]; `b` 끝 x -27~9, y 95~111; `b` fixed 자리 [-60,170]

빈자리: x 10~120, y 10~130 / x 70~120, y 130~190

빠르기: 손잡이 25/18바퀴에 `a` 한 바퀴; 손잡이 25/18바퀴에 `b` 한 번 왕복

## belt + cam (벨트 + 캠) = cam + belt

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[25,70],"pin":22},{"type":"belt","id":"a","at":[-70,110],"r":30,"cross":true,"pin":20},{"type":"cam","id":"b","driver":"a","profile":"dwell","dir":90,"length":90,"lift":14}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 90 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-70,110]; `b` 끝 x -70~-70, y 219~233; `a` fixed 자리 [-70,110]; `b` fixed 자리 [-70,199]

빈자리: x -40~140, y 100~230 / x -140~-10, y 10~80

빠르기: 손잡이 5/3바퀴에 `a` 한 바퀴; 손잡이 5/3바퀴에 `b` 한 번 왕복

## belt + tongs (벨트 + 레이지 통즈) = tongs + belt

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-15,60],"pin":24},{"type":"belt","id":"a","at":[-75,115],"r":25,"cross":true,"pin":16},{"type":"slider","id":"b","driver":"a","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 30 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-75,115]; `b` 끝 x 53~85, y 115~115; `c` 끝 x 157~253, y 115~115; `b` fixed 자리 [38,115]; `c` fixed 자리 [103,115]

빈자리: x -160~20, y 140~230 / x 20~160, y 150~230

빠르기: 손잡이 25/18바퀴에 `a` 한 바퀴; 손잡이 25/18바퀴에 `b` 한 번 왕복; 손잡이 25/18바퀴에 `c` 한 번 왕복

## step + step (한 칸씩 + 한 칸씩)

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[15,55],"pin":24},{"type":"step","id":"a","n":10,"dir":45,"pin":16},{"type":"step","id":"b","driver":"a","n":10,"dir":0}]}

그림 자리: `a`(돎) 지름 70 이하, fixed 지름 70 이하, `b`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [64,104]; `b` 축 [134,104]; `a` fixed 자리 [64,104]; `b` fixed 자리 [134,104]

빈자리: x -160~-20, y 10~210 / x -20~120, y 140~210

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 칸, 100바퀴에 한 바퀴

## step + ratchet (한 칸씩 + 래칫) = ratchet + step

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[45,85],"pin":20},{"type":"step","id":"a","n":10,"dir":180,"pin":20},{"type":"ratchet","id":"b","driver":"a","at":[95,165],"teeth":10}]}

그림 자리: `a`(돎) 지름 80 이하, fixed 지름 25 이하, `b`(돎) 지름 90 이하, fixed 지름 65 이하, `b_arm`(흔들림) 지름 90 이하, fixed 지름 65 이하

위치(뒤판 좌표): `a` 축 [-25,85]; `b` 축 [95,165]; `b_arm` 끝 x 47~71, y 175~207; `a` fixed 자리 [-25,85]; `b` fixed 자리 [95,165]; `b_arm` fixed 자리 [95,165]

빈자리: x -140~-60, y 10~170 / x 80~140, y 10~130

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b_arm` 한 번 흔들리고 `b` 한 칸, 100바퀴에 `b` 한 바퀴

## step + swing (한 칸씩 + 급속 귀환) = swing + step

{"board":{"w":260,"h":220},"mechanisms":[{"type":"crank","at":[-100,150],"pin":24},{"type":"step","id":"a","n":10,"dir":-45,"pin":16},{"type":"swing","id":"b","driver":"a","pivotDir":60,"arm":60,"armAngle":90}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(흔들림) 지름 75 이하, fixed 지름 40 이하

위치(뒤판 좌표): `a` 축 [-51,101]; `b` 끝 x -48~-7, y 197~201; `b` fixed 자리 [-27,141]

빈자리: x 0~120, y 10~210 / x -120~-50, y 10~60

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## step + yoke (한 칸씩 + 홈 요크) = yoke + step

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-15,85],"pin":20},{"type":"step","id":"a","n":10,"dir":90,"pin":22},{"type":"yoke","id":"b","driver":"a","dir":180,"length":105}]}

그림 자리: `a`(돎) 지름 75 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 70 이하

위치(뒤판 좌표): `a` 축 [-15,155]; `b` 끝 x -148~-104, y 155~155; `b` fixed 자리 [-84,155]

빈자리: x 20~160, y 10~210 / x -160~-50, y 10~140

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## step + slider (한 칸씩 + 미끄럼 막대) = slider + step

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-55,100],"pin":22},{"type":"step","id":"a","n":10,"dir":45,"pin":18},{"type":"slider","id":"b","driver":"a","dir":0,"rod":65,"length":90}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-6,149]; `b` 끝 x 125~161, y 149~149; `b` fixed 자리 [114,149]

빈자리: x -20~140, y 10~110 / x -140~-40, y 140~210

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## step + fourbar (한 칸씩 + 네 막대 링크) = fourbar + step

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-35,160],"pin":24},{"type":"step","id":"a","n":10,"dir":0,"pin":18},{"type":"fourbar","id":"b","driver":"a","pivot":[40,80],"rocker":55,"rod":90,"point":[60,0]}]}

그림 자리: `a`(돎) 지름 70 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [35,160]; `b` 끝 x 64~81, y 94~131; `b` fixed 자리 [40,80]

빈자리: x -140~30, y 10~120 / x -140~-70, y 120~210

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## step + cam (한 칸씩 + 캠) = cam + step

{"board":{"w":260,"h":220},"mechanisms":[{"type":"crank","at":[-25,145],"pin":22},{"type":"step","id":"a","n":10,"dir":45,"pin":22},{"type":"cam","id":"b","driver":"a","profile":"dwell","dir":0,"length":90,"lift":14}]}

그림 자리: `a`(돎) 지름 75 이하, fixed 지름 75 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [24,194]; `b` 끝 x 133~147, y 194~194; `a` fixed 자리 [24,194]; `b` fixed 자리 [113,194]

빈자리: x -120~80, y 10~110 / x -120~-60, y 110~210

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## step + tongs (한 칸씩 + 레이지 통즈) = tongs + step

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-95,165],"pin":22},{"type":"step","id":"a","n":10,"dir":-45,"pin":16},{"type":"slider","id":"b","driver":"a","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(돎) 지름 65 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 35 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [-46,116]; `b` 끝 x 82~114, y 116~116; `c` 끝 x 186~281, y 116~116; `b` fixed 자리 [67,116]; `c` fixed 자리 [132,116]

빈자리: x -20~160, y 10~100 / x -20~140, y 130~210

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복; 손잡이 10바퀴에 `c` 한 번 왕복

## ratchet + ratchet (래칫 + 래칫)

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-115,180],"pin":20},{"type":"ratchet","id":"a","at":[25,170],"teeth":10,"pin":20},{"type":"ratchet","id":"b","driver":"a","at":[105,165],"teeth":10}]}

그림 자리: `a`(돎) 지름 80 이하, fixed 지름 25 이하, `a_arm`(흔들림) 지름 40 이하, fixed 지름 25 이하, `b`(돎) 지름 90 이하, fixed 지름 65 이하, `b_arm`(흔들림) 지름 90 이하, fixed 지름 65 이하

위치(뒤판 좌표): `a` 축 [25,170]; `a_arm` 끝 x -7~32, y 207~219; `b` 축 [105,165]; `b_arm` 끝 x 64~97, y 191~213; `a` fixed 자리 [25,170]; `a_arm` fixed 자리 [25,170]; `b` fixed 자리 [105,165]; `b_arm` fixed 자리 [105,165]

빈자리: x -160~80, y 10~130 / x 80~160, y 10~120

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 10바퀴에 `a` 한 바퀴; 손잡이 10바퀴에 `b_arm` 한 번 흔들리고 `b` 한 칸, 100바퀴에 `b` 한 바퀴

## ratchet + swing (래칫 + 급속 귀환) = swing + ratchet

{"board":{"w":380,"h":220},"mechanisms":[{"type":"crank","at":[0,75],"pin":22},{"type":"ratchet","id":"a","at":[100,125],"teeth":12,"pin":18},{"type":"swing","id":"b","driver":"a","pivotDir":80,"arm":70,"armAngle":90}]}

그림 자리: `a`(돎) 지름 75 이하, `a_arm`(흔들림) 지름 70 이하, lift 12, `b`(흔들림) 지름 90 이하, fixed 지름 35 이하

위치(뒤판 좌표): `a` 축 [100,125]; `a_arm` 끝 x 37~58, y 134~173; `b` 끝 x 81~135, y 235~240; `b` fixed 자리 [108,170]

빈자리: x -180~-30, y 10~210 / x 30~170, y 10~80

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 12바퀴에 `a` 한 바퀴; 손잡이 12바퀴에 `b` 한 번 왕복

## ratchet + yoke (래칫 + 홈 요크) = yoke + ratchet

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-125,165],"pin":20},{"type":"ratchet","id":"a","at":[10,120],"teeth":10,"pin":22},{"type":"yoke","id":"b","driver":"a","dir":0,"length":105}]}

그림 자리: `a`(돎) 지름 75 이하, `a_arm`(흔들림) 지름 30 이하, lift 12, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 70 이하

위치(뒤판 좌표): `a` 축 [10,120]; `a_arm` 끝 x -11~29, y 164~169; `b` 끝 x 99~143, y 120~120; `b` fixed 자리 [79,120]

빈자리: x -160~-20, y 10~130 / x 40~160, y 10~110

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 10바퀴에 `a` 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## ratchet + slider (래칫 + 미끄럼 막대) = slider + ratchet

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[15,60],"pin":24},{"type":"ratchet","id":"a","at":[55,170],"teeth":8,"pin":16},{"type":"slider","id":"b","driver":"a","dir":180,"rod":65,"length":100}]}

그림 자리: `a`(돎) 지름 75 이하, `a_arm`(흔들림) 그림을 붙이지 않는다, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [55,170]; `a_arm` 끝 x 8~16, y 143~191; `b` 끝 x -120~-88, y 170~170; `b` fixed 자리 [-68,170]

빈자리: x -160~-20, y 10~160 / x 50~160, y 10~130

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 8바퀴에 `a` 한 바퀴; 손잡이 8바퀴에 `b` 한 번 왕복

## ratchet + fourbar (래칫 + 네 막대 링크) = fourbar + ratchet

{"board":{"w":380,"h":220},"mechanisms":[{"type":"crank","at":[15,135],"pin":18},{"type":"ratchet","id":"a","at":[125,155],"teeth":12,"pin":20},{"type":"fourbar","id":"b","driver":"a","pivot":[35,60],"rocker":45,"rod":110,"point":[60,35]}]}

그림 자리: `a`(돎) 지름 90 이하, `a_arm`(흔들림) 지름 40 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [125,155]; `a_arm` 끝 x 81~109, y 182~205; `b` 끝 x 123~138, y 66~106; `b` fixed 자리 [35,60]

빈자리: x -180~-10, y 10~210 / x 100~180, y 10~60

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 12바퀴에 `a` 한 바퀴; 손잡이 12바퀴에 `b` 한 번 왕복

## ratchet + cam (래칫 + 캠) = cam + ratchet

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[-5,65],"pin":22},{"type":"ratchet","id":"a","at":[30,165],"teeth":10,"pin":16},{"type":"cam","id":"b","driver":"a","profile":"heart","dir":0,"length":90,"lift":14}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 90 이하, `a_arm`(흔들림) 지름 85 이하, fixed 지름 90 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [30,165]; `a_arm` 끝 x -23~-14, y 134~177; `b` 끝 x 139~153, y 165~165; `a` fixed 자리 [30,165]; `a_arm` fixed 자리 [30,165]; `b` fixed 자리 [119,165]

빈자리: x -140~-40, y 10~210 / x 30~140, y 10~130

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 10바퀴에 `a` 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복

## ratchet + tongs (래칫 + 레이지 통즈) = tongs + ratchet

{"board":{"w":380,"h":250},"mechanisms":[{"type":"crank","at":[-60,55],"pin":22},{"type":"ratchet","id":"a","at":[60,185],"teeth":10,"pin":16},{"type":"slider","id":"b","driver":"a","dir":180,"rod":60,"length":80},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(돎) 지름 65 이하, `a_arm`(흔들림) 그림을 붙이지 않는다, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 20 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [60,185]; `a_arm` 끝 x 7~25, y 186~226; `b` 끝 x -90~-58, y 185~185; `c` 끝 x -256~-160, y 185~185; `b` fixed 자리 [-53,185]; `c` fixed 자리 [-108,185]

빈자리: x 0~180, y 10~140 / x -180~-90, y 10~170

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 10바퀴에 `a` 한 바퀴; 손잡이 10바퀴에 `b` 한 번 왕복; 손잡이 10바퀴에 `c` 한 번 왕복

## swing + swing (급속 귀환 + 급속 귀환)

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[25,115],"pin":22},{"type":"swing","id":"a","pivotDir":80,"arm":60,"armAngle":0},{"type":"swing","id":"b","pivotDir":0,"arm":60,"armAngle":180}]}

그림 자리: `a`(흔들림) 지름 25 이하, fixed 지름 25 이하, `b`(흔들림) 그림을 붙이지 않는다, fixed 지름 35 이하

위치(뒤판 좌표): `a` 끝 x 88~94, y 138~191; `b` 끝 x 15~21, y 89~141; `a` fixed 자리 [34,164]; `b` fixed 자리 [75,115]

빈자리: x -120~-30, y 10~190 / x -30~90, y 10~70

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## swing + yoke (급속 귀환 + 홈 요크) = yoke + swing

{"board":{"w":260,"h":240},"mechanisms":[{"type":"crank","at":[25,95],"pin":20},{"type":"swing","id":"a","pivotDir":80,"arm":50,"armAngle":180},{"type":"yoke","id":"b","dir":0,"length":105}]}

그림 자리: `a`(흔들림) 지름 85 이하, lift 12, fixed 지름 25 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 80 이하

위치(뒤판 좌표): `a` 끝 x -17~-12, y 121~163; `b` 끝 x 116~156, y 95~95; `a` fixed 자리 [33,142]; `b` fixed 자리 [96,95]

빈자리: x -120~-30, y 10~190 / x 0~120, y 160~230

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## swing + slider (급속 귀환 + 미끄럼 막대) = slider + swing

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[60,130],"pin":18},{"type":"swing","id":"a","pivotDir":120,"arm":60,"armAngle":180},{"type":"slider","id":"b","dir":180,"rod":65,"length":90}]}

그림 자리: `a`(흔들림) 지름 35 이하, fixed 지름 30 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -23~-18, y 146~193; `b` 끝 x -107~-71, y 130~130; `a` fixed 자리 [37,170]; `b` fixed 자리 [-60,130]

빈자리: x -140~30, y 10~110 / x -140~-30, y 140~230

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## swing + fourbar (급속 귀환 + 네 막대 링크) = fourbar + swing

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[-15,160],"pin":22},{"type":"swing","id":"a","pivotDir":180,"arm":50,"armAngle":160},{"type":"fourbar","id":"b","pivot":[90,125],"rocker":45,"rod":110,"point":[60,-35]}]}

그림 자리: `a`(흔들림) 지름 90 이하, fixed 지름 35 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -115~-100, y 155~196; `b` 끝 x 24~69, y 122~141; `a` fixed 자리 [-65,160]; `b` fixed 자리 [90,125]

빈자리: x -120~80, y 10~110 / x 80~120, y 10~90

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## swing + cam (급속 귀환 + 캠) = cam + swing

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[15,135],"pin":18},{"type":"cam","id":"a","profile":"heart","dir":180,"length":90,"lift":14},{"type":"swing","id":"b","pivotDir":80,"arm":60,"armAngle":0}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(흔들림) 지름 90 이하, fixed 지름 35 이하

위치(뒤판 좌표): `a` 끝 x -108~-94, y 135~135; `b` 끝 x 78~83, y 157~204; `a` fixed 자리 [-74,135]; `b` fixed 자리 [23,180]

빈자리: x 50~160, y 10~150 / x -160~-30, y 10~120

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## swing + tongs (급속 귀환 + 레이지 통즈) = tongs + swing

{"board":{"w":300,"h":200},"mechanisms":[{"type":"crank","at":[-70,80],"pin":20},{"type":"swing","id":"a","pivotDir":120,"arm":60,"armAngle":180},{"type":"slider","id":"b","driver":"crank","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(흔들림) 지름 90 이하, fixed 지름 35 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 20 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -154~-149, y 97~147; `b` 끝 x 54~94, y 80~80; `c` 끝 x 166~286, y 80~80; `a` fixed 자리 [-94,122]; `b` fixed 자리 [47,80]; `c` fixed 자리 [112,80]

빈자리: x -60~90, y 110~190 / x -30~60, y 10~60

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복; 손잡이 1바퀴에 `c` 한 번 왕복

## yoke + yoke (홈 요크 + 홈 요크)

{"board":{"w":300,"h":200},"mechanisms":[{"type":"crank","at":[-45,100],"pin":20},{"type":"yoke","id":"a","dir":180,"length":105},{"type":"yoke","id":"b","dir":0,"length":95}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 75 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 60 이하

위치(뒤판 좌표): `a` 끝 x -176~-136, y 100~100; `b` 끝 x 36~76, y 100~100; `a` fixed 자리 [-116,100]; `b` fixed 자리 [16,100]

빈자리: x -10~140, y 10~90 / x -10~140, y 110~190

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## yoke + slider (홈 요크 + 미끄럼 막대) = slider + yoke

{"board":{"w":340,"h":220},"mechanisms":[{"type":"crank","at":[-15,115],"pin":20},{"type":"yoke","id":"a","dir":90,"length":105},{"type":"slider","id":"b","dir":180,"rod":65,"length":90}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 80 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -15~-15, y 206~246; `b` 끝 x -184~-144, y 115~115; `a` fixed 자리 [-15,186]; `b` fixed 자리 [-137,115]

빈자리: x 20~160, y 10~210 / x -160~-50, y 10~100

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## yoke + fourbar (홈 요크 + 네 막대 링크) = fourbar + yoke

{"board":{"w":260,"h":200},"mechanisms":[{"type":"crank","at":[30,55],"pin":20},{"type":"yoke","id":"a","dir":90,"length":115},{"type":"fourbar","id":"b","pivot":[-75,75],"rocker":45,"rod":90,"point":[60,-35]}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 30~30, y 156~196; `b` 끝 x -58~-12, y 68~87; `a` fixed 자리 [30,136]; `b` fixed 자리 [-75,75]

빈자리: x -120~20, y 90~190 / x 40~120, y 90~190

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## yoke + cam (홈 요크 + 캠) = cam + yoke

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-55,145],"pin":18},{"type":"cam","id":"a","profile":"round","dir":180,"length":80,"lift":14},{"type":"yoke","id":"b","dir":0,"length":95}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 70 이하

위치(뒤판 좌표): `a` 끝 x -168~-154, y 145~145; `b` 끝 x 28~64, y 145~145; `a` fixed 자리 [-134,145]; `b` fixed 자리 [8,145]

빈자리: x -30~140, y 10~130 / x -140~-30, y 10~110

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## yoke + tongs (홈 요크 + 레이지 통즈) = tongs + yoke

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[30,70],"pin":20},{"type":"yoke","id":"a","dir":90,"length":105},{"type":"tongs","id":"b","driver":"a","cells":4}]}

그림 자리: `a`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 40 이하, `b`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 30~30, y 161~201; `b` 끝 x 30~30, y 273~393; `a` fixed 자리 [30,141]; `b` fixed 자리 [30,219]

빈자리: x -140~0, y 10~230 / x 60~140, y 10~170

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## slider + slider (미끄럼 막대 + 미끄럼 막대)

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[0,110],"pin":20},{"type":"slider","id":"a","dir":0,"rod":65,"length":100},{"type":"slider","id":"b","dir":180,"rod":65,"length":90}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 139~179, y 110~110; `b` 끝 x -169~-129, y 110~110; `a` fixed 자리 [122,110]; `b` fixed 자리 [-122,110]

빈자리: x -160~-20, y 10~90 / x 20~160, y 10~90

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## slider + fourbar (미끄럼 막대 + 네 막대 링크) = fourbar + slider

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-60,155],"pin":18},{"type":"slider","id":"a","dir":0,"rod":65,"length":100},{"type":"fourbar","id":"b","pivot":[-30,65],"rocker":50,"rod":110,"point":[45,35]}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 81~117, y 155~155; `b` 끝 x -21~12, y 127~165; `a` fixed 자리 [61,155]; `b` fixed 자리 [-30,65]

빈자리: x 30~140, y 10~140 / x -140~-40, y 10~110

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## slider + cam (미끄럼 막대 + 캠) = cam + slider

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[10,90],"pin":20},{"type":"cam","id":"a","profile":"round","dir":90,"length":90,"lift":14},{"type":"slider","id":"b","dir":0,"rod":65,"length":90}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 10~10, y 199~213; `b` 끝 x 139~179, y 90~90; `a` fixed 자리 [10,179]; `b` fixed 자리 [132,90]

빈자리: x -140~-20, y 10~210 / x 30~140, y 110~210

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## slider + tongs (미끄럼 막대 + 레이지 통즈) = tongs + slider

{"board":{"w":300,"h":220},"mechanisms":[{"type":"crank","at":[-80,55],"pin":22},{"type":"slider","id":"a","dir":0,"rod":65,"length":100},{"type":"tongs","id":"b","driver":"a","cells":4}]}

그림 자리: `a`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 30 이하, `b`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 57~101, y 55~55; `b` 끝 x 173~305, y 55~55; `a` fixed 자리 [44,55]; `b` fixed 자리 [119,55]

빈자리: x -140~100, y 90~210 / x 100~140, y 90~170

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## fourbar + fourbar (네 막대 링크 + 네 막대 링크)

{"board":{"w":300,"h":200},"mechanisms":[{"type":"crank","at":[25,140],"pin":20},{"type":"fourbar","id":"a","pivot":[-75,120],"rocker":50,"rod":110,"point":[70,0]},{"type":"fourbar","id":"b","pivot":[65,70],"rocker":50,"rod":90,"point":[70,35]}]}

그림 자리: `a`(굽은 길) 지름 90 이하, fixed 지름 90 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -52~-12, y 88~109; `b` 끝 x 82~121, y 116~153; `a` fixed 자리 [-75,120]; `b` fixed 자리 [65,70]

빈자리: x -140~-20, y 130~190 / x -50~50, y 10~70

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## fourbar + cam (네 막대 링크 + 캠) = cam + fourbar

{"board":{"w":340,"h":200},"mechanisms":[{"type":"crank","at":[35,120],"pin":20},{"type":"cam","id":"a","profile":"heart","dir":0,"length":80,"lift":14},{"type":"fourbar","id":"b","pivot":[-80,90],"rocker":55,"rod":110,"point":[70,-35]}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 134~148, y 120~120; `b` 끝 x -59~-22, y 89~114; `a` fixed 자리 [114,120]; `b` fixed 자리 [-80,90]

빈자리: x -160~-50, y 100~190 / x 20~160, y 10~80

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## fourbar + tongs (네 막대 링크 + 레이지 통즈) = tongs + fourbar

{"board":{"w":340,"h":240},"mechanisms":[{"type":"crank","at":[-30,95],"pin":20},{"type":"fourbar","id":"a","pivot":[-35,160],"rocker":55,"rod":90,"point":[60,35]},{"type":"slider","id":"b","driver":"crank","dir":0,"rod":60,"length":90},{"type":"tongs","id":"c","driver":"b","cells":4}]}

그림 자리: `a`(굽은 길) 지름 90 이하, fixed 지름 70 이하, `b`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 20 이하, `c`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -107~-79, y 92~152; `b` 끝 x 94~134, y 95~95; `c` 끝 x 206~326, y 95~95; `a` fixed 자리 [-35,160]; `b` fixed 자리 [87,95]; `c` fixed 자리 [152,95]

빈자리: x -20~160, y 130~230 / x -160~-60, y 10~90

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복; 손잡이 1바퀴에 `c` 한 번 왕복

## cam + cam (캠 + 캠)

{"board":{"w":300,"h":240},"mechanisms":[{"type":"crank","at":[20,105],"pin":22},{"type":"cam","id":"a","profile":"dwell","dir":90,"length":90,"lift":14},{"type":"cam","id":"b","profile":"round","dir":0,"length":80,"lift":14}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하, `b`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 20~20, y 214~228; `b` 끝 x 119~133, y 105~105; `a` fixed 자리 [20,194]; `b` fixed 자리 [99,105]

빈자리: x -140~-10, y 10~230 / x 40~140, y 130~230

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

## cam + tongs (캠 + 레이지 통즈) = tongs + cam

{"board":{"w":260,"h":220},"mechanisms":[{"type":"crank","at":[-55,65],"pin":24},{"type":"cam","id":"a","profile":"dwell","dir":0,"length":90,"lift":14},{"type":"tongs","id":"b","driver":"a","cells":4}]}

그림 자리: `a`(밀고 당김) 그림을 붙이지 않는다, fixed 지름 35 이하, `b`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 54~68, y 65~65; `b` 끝 x 140~182, y 65~65; `a` fixed 자리 [34,65]; `b` fixed 자리 [86,65]

빈자리: x -120~100, y 100~210 / x -30~50, y 10~50

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

# 부품 1개만 쓸 때

## gear (기어)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-60,90],"pin":22},{"type":"gear","id":"a","driverTeeth":20,"teeth":30,"dir":0}]}

그림 자리: `a`(돎) 지름 60 이하, fixed 지름 60 이하

위치(뒤판 좌표): `a` 축 [3,90]; `a` fixed 자리 [3,90]

빈자리: x 40~130, y 10~190 / x -130~10, y 130~200

빠르기: 손잡이 3/2바퀴에 `a` 한 바퀴

## friction (마찰 바퀴)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-60,90],"pin":22},{"type":"friction","id":"a","driverR":22,"r":44,"dir":0}]}

그림 자리: `a`(돎) 지름 65 이하, fixed 지름 65 이하

위치(뒤판 좌표): `a` 축 [6,90]; `a` fixed 자리 [6,90]

빈자리: x 50~130, y 10~170 / x -130~10, y 130~200

빠르기: 손잡이 2바퀴에 `a` 한 바퀴

## belt (벨트)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-70,80],"pin":22},{"type":"belt","id":"a","at":[60,110],"r":30,"cross":false}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 축 [60,110]; `a` fixed 자리 [60,110]

빈자리: x -130~30, y 110~200 / x -40~100, y 10~80

빠르기: 손잡이 5/3바퀴에 `a` 한 바퀴

## step (한 칸씩)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-45,90],"pin":22},{"type":"step","id":"a","n":10,"dir":0}]}

그림 자리: `a`(돎) 지름 75 이하, fixed 지름 75 이하

위치(뒤판 좌표): `a` 축 [25,90]; `a` fixed 자리 [25,90]

빈자리: x 60~130, y 10~150 / x -130~10, y 130~200

빠르기: 손잡이 1바퀴에 `a` 한 칸, 10바퀴에 한 바퀴

## ratchet (래칫)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-80,85],"pin":22},{"type":"ratchet","id":"a","at":[40,90],"teeth":10}]}

그림 자리: `a`(돎) 지름 90 이하, fixed 지름 75 이하, `a_arm`(흔들림) 지름 90 이하, fixed 지름 75 이하

위치(뒤판 좌표): `a` 축 [40,90]; `a_arm` 끝 x -3~36, y 122~143; `a` fixed 자리 [40,90]; `a_arm` fixed 자리 [40,90]

빈자리: x 70~130, y 10~130 / x -130~-10, y 140~200

빠르기: 손잡이 1바퀴에 `a_arm` 한 번 흔들리고 `a` 한 칸, 10바퀴에 `a` 한 바퀴

## swing (급속 귀환)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-20,70],"pin":24},{"type":"swing","id":"a","pivotDir":90,"arm":65,"armAngle":15}]}

그림 자리: `a`(흔들림) 지름 90 이하, fixed 지름 35 이하

위치(뒤판 좌표): `a` 끝 x 28~45, y 108~166; `a` fixed 자리 [-20,122]

빈자리: x 50~130, y 10~170 / x -130~-60, y 60~200

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복

## yoke (홈 요크)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[0,60],"pin":22},{"type":"yoke","id":"a","dir":90,"length":100}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 65 이하

위치(뒤판 좌표): `a` 끝 x 0~0, y 144~188; `a` fixed 자리 [0,124]

빈자리: x -130~-40, y 10~190 / x 40~130, y 10~190

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복

## slider (미끄럼 막대)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-90,90],"pin":20},{"type":"slider","id":"a","dir":0,"rod":65,"length":95}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 44~84, y 90~90; `a` fixed 자리 [32,90]

빈자리: x -70~110, y 110~200 / x -30~110, y 10~80

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복

## fourbar (네 막대 링크)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[-55,65],"pin":20},{"type":"fourbar","id":"a","pivot":[50,68],"rocker":52,"rod":95,"point":[65,40]}]}

그림 자리: `a`(굽은 길) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -36~1, y 118~145; `a` fixed 자리 [50,68]

빈자리: x 60~130, y 10~150 / x -130~-40, y 100~200

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복

## cam (캠)

{"board":{"w":280,"h":210},"mechanisms":[{"type":"crank","at":[0,70],"pin":22},{"type":"cam","id":"a","profile":"heart","lift":16,"dir":90,"length":80}]}

그림 자리: `a`(밀고 당김) 지름 90 이하, lift 6, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x 0~0, y 169~185; `a` fixed 자리 [0,149]

빈자리: x -130~-40, y 10~190 / x 40~130, y 10~190

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복

## tongs (레이지 통즈)

{"board":{"w":340,"h":210},"mechanisms":[{"type":"crank","at":[-130,90],"pin":16},{"type":"slider","id":"a","dir":0,"rod":60,"length":80},{"type":"tongs","id":"b","driver":"a","cells":4}]}

그림 자리: `a`(밀고 당김) 그림을 붙이지 않는다, `b`(늘어남) 지름 90 이하, fixed 지름 90 이하

위치(뒤판 좌표): `a` 끝 x -12~20, y 90~90; `b` 끝 x 92~188, y 90~90; `b` fixed 자리 [38,90]

빈자리: x -160~0, y 120~200 / x 0~160, y 120~200

빠르기: 손잡이 1바퀴에 `a` 한 번 왕복; 손잡이 1바퀴에 `b` 한 번 왕복

