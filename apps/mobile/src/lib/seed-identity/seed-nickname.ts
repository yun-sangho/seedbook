import { pickRandom } from "@seedbook/domain/seed-identity/seed-avatar";

/** 실명 대신 쓰는 닉네임: "형용사 + 씨앗/식물 명사" (예: "푸른 새싹"). */

const ADJECTIVE_WORDS =
  // copy-ignore: 닉네임을 만드는 낱말(형용사) — 만든 닉네임은 계정에 저장되는 값이라 문구가 아니다
  "푸른 싱그러운 작은 단단한 부지런한 느긋한 반짝이는 포근한 씩씩한 수줍은 용감한 상냥한 든든한 꿋꿋한 향긋한 촉촉한 따뜻한 해맑은 슬기로운 차분한 다정한 튼튼한 말랑한 동글동글한 성실한 꾸준한 알뜰한 여유로운 명랑한 새침한";
export const NICKNAME_ADJECTIVES: readonly string[] = ADJECTIVE_WORDS.split(" ");

const NOUN_WORDS =
  // copy-ignore: 닉네임을 만드는 낱말(씨앗·식물 명사) — 만든 닉네임은 계정에 저장되는 값이라 문구가 아니다
  "새싹 씨앗 떡잎 새순 도토리 솔방울 밤톨 해바라기 민들레 클로버 묘목 강낭콩 완두콩 꽃봉오리 잎사귀 소나무 은행나무 단풍잎 선인장 다육이 튤립 데이지 이끼 고사리 연꽃 매화 벚꽃 대나무 무화과 올리브";
export const NICKNAME_NOUNS: readonly string[] = NOUN_WORDS.split(" ");

export function randomNickname(random: () => number = Math.random): string {
  return `${pickRandom(NICKNAME_ADJECTIVES, random)} ${pickRandom(NICKNAME_NOUNS, random)}`;
}
