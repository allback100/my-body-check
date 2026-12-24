#!/bin/bash
# 앱의 말랑한 그림을 모두 다시 그린다(약 1분, playwright 필요). 이어서 python3 pack.py 로 src/img 에 넣는다
cd "$(dirname "$0")"; rm -f out/*.png
nice -n 10 node render.cjs 224 sheet,muscle,fat,scale,goal,chart,camera,dumbbell,shoe,pushup,cake,heart,leg,cal,backup,moon,bike 4
nice -n 10 node render.cjs 420 ruler,family,hello,trophy,logo 4
nice -n 10 node render.cjs 430 $(for s in M F; do for a in 1 3 5 7 9 12 15 18; do printf "k$s$a,"; done; done)mom,dad 2
