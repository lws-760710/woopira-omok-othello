import type { AiLevel } from './random';

/**
 * 난이도별 AI 캐릭터 (흑백스톤 고유 캐릭터)
 * 이름·얼굴·한마디로 '누구와 두는지' 느낌을 준다. 실력은 난이도 그대로.
 */
export interface AiCharacter {
  name: string;
  emoji: string;
  intro: string;
  /** 대국 시작 인사 */
  hello: string[];
  /** AI가 이겼을 때 */
  win: string[];
  /** AI가 졌을 때 */
  lose: string[];
}

export const AI_CHARACTERS: Record<AiLevel, AiCharacter> = {
  1: {
    name: '삐약이',
    emoji: '🐣',
    intro: '이제 막 돌 잡는 법을 배운 병아리',
    hello: ['삐약! 살살 부탁해요', '같이 배워 봐요, 삐약!'],
    win: ['어? 제가 이겼어요? 삐약!', '운이 좋았나 봐요!'],
    lose: ['삐약… 역시 잘하시네요!', '다음엔 더 열심히 할게요!'],
  },
  2: {
    name: '깡총이',
    emoji: '🐰',
    intro: '규칙을 막 익힌 부지런한 토끼',
    hello: ['안녕하세요! 깡총, 한 판 해요', '오늘은 이겨 볼래요!'],
    win: ['깡총! 제가 이겼다!', '헤헤, 한 판 더 하실래요?'],
    lose: ['으앗, 막지 못했어요', '대단해요! 깡총 박수!'],
  },
  3: {
    name: '꾀돌이',
    emoji: '🦊',
    intro: '수를 읽기 시작한 꾀 많은 여우',
    hello: ['후후, 제 꾀를 막아 보세요', '이번 판은 쉽지 않을걸요?'],
    win: ['후후, 제 꾀에 걸리셨네요', '좋은 승부였어요!'],
    lose: ['제 꾀가 읽히다니…', '인정! 한 수 배웠어요'],
  },
  4: {
    name: '범돌 사범',
    emoji: '🐯',
    intro: '동네 기원을 주름잡는 호랑이 사범',
    hello: ['어흥, 실력을 보여 주시오', '정신 바짝 차리시오!'],
    win: ['어흥! 아직 멀었소', '복기해 보면 보일 거요'],
    lose: ['허허, 제법이시오!', '오늘은 내가 졌소. 훌륭하오'],
  },
  5: {
    name: '청룡 도사',
    emoji: '🐲',
    intro: '구름 위에서 판을 내려다보는 용 도사',
    hello: ['흠… 그대의 수를 보겠노라', '한 수 한 수 신중히 두게'],
    win: ['아직 수련이 더 필요하구나', '판 전체를 보아야 하느니라'],
    lose: ['허허, 내가 졌노라. 놀랍구나', '그대는 이미 고수로다!'],
  },
};

export const pickLine = (lines: string[], seed: number) => lines[Math.abs(seed) % lines.length];
