# 소리 출처와 라이선스

흑백스톤의 **배경음악과 대부분의 효과음은 외부 음원 파일 없이 코드로 합성합니다.** 예외는 아래 "착수음"과 "결과 징글"입니다.
모두 이 저장소의 코드(`src/ui/sound.ts`, `src/ui/music.ts`)가 브라우저의 Web Audio로 실시간 합성합니다.

- 곡: 직접 만든 경쾌한 캐주얼 곡 두 개. 로비·오목은 "나무 정원"(C장조 124 BPM, 마림바·철금), 리버시는 "초록 섬"(F장조 132 BPM, 스틸드럼·퉁기는 현, 칼립소 리듬). 각 곡은 A → A' → B → 브리지 구간으로 화음 진행·악기·드럼이 바뀌고, 한 바퀴마다 멜로디를 새로 만듭니다. 기존 곡을 옮기거나 편곡하지 않았습니다.
- 녹음: 없음. 소리는 사용자의 기기에서 그때그때 만들어집니다.
- 따라서 외부 저작권·라이선스 표기가 필요 없습니다. 저작권은 이 프로젝트에 있습니다.

나중에 외부 음원을 추가한다면, 곡과 녹음 모두 CC0 또는 퍼블릭 도메인인 것만 쓰고 이 파일에 출처를 적습니다.

## 착수음 (외부 녹음, 2026-12-20 추가)

오목 착수음(`public/sounds/stone.mp3`)은 실제 바둑돌을 녹음한 소리입니다.

- 원본 녹음: Freesound, 모두 CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
  - billhails2, "GoStoneSounds.ogg" — https://freesound.org/people/billhails2/sounds/588317/
  - Hongsungbock, "baduk2" — https://freesound.org/people/Hongsungbock/sounds/840425/
- 자르고 음량을 맞춘 파일: masame 프로젝트의 `public/assets/board3d/place.mp3` (https://github.com/Slymaster/masame), MIT License, Copyright (c) 2026 Sylvain Rey
- 흑백스톤에서는 그 파일의 앞 6초(착수 12번)만 잘라 모노 96kbps로 저장했습니다.

MIT License 고지: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

녹음을 불러오기 전이나 불러오지 못하면 코드로 합성한 착수음(`stoneClack`)을 씁니다.

## 결과 징글 (외부 음원, 2026-12-20 추가)

승리 결과 창 소리(`public/sounds/win.mp3`)는 Kenney의 "Music Jingles"를 썼습니다.

- 출처: Music Jingles by Kenney Vleugels (https://kenney.nl/assets/music-jingles)
- 라이선스: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/), 상업적 사용 가능, 표기 의무 없음(표기 권장)
- 승리: `jingles_SAX10` + `jingles_STEEL10` + `jingles_PIZZI10`을 겹쳐 합주로 만듦
- 가공: ffmpeg로 섞고 짧은 울림(aecho)을 더한 뒤 음량 맞춤(loudnorm -16 LUFS), MP3 160k

패배 결과 창 소리(`public/sounds/lose.mp3`)는 직접 쓴 짧은 악절(현악+호른, F단조 화음 → C장조 화음, "아깝다, 다음엔 이기자")을
실제 악기 녹음 음원 모음 FluidR3 GM 사운드폰트로 연주시켜 만들었습니다(fluidsynth로 렌더, 2.5초).

- 사운드폰트: FluidR3_GM.sf2, Copyright (c) 2000-2002, 2008 Frank Wen, MIT 라이선스 (Ubuntu `fluid-soundfont-gm` 패키지)

```
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

두 파일 모두 못 불러오면 코드 합성음으로 대신합니다. 징글이 나오는 동안 배경음악은 잠깐 작아집니다.
