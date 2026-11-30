/**
 * 금액 표기(원·만·억·조)는 문구 카탈로그가 아니라 이 파일의 표기 규칙이다 — `truncateToHighestDenomination` 이
 * 같은 글자로 다시 읽고, 다른 언어는 단위 체계부터 달라 포맷터를 따로 둔다. 그래서 단위 글자에 `copy-ignore`.
 */

/** 1만원 = 10,000원, 1억 = 10,000만, 1조 = 10,000억 */
const MAN_PER_EOK = 10000;
const MAN_PER_JO = 100000000;

/**
 * 숫자(원 단위)를 한글 금액 단위(만원, 억원, 조원)로 변환하는 함수
 * 만원 미만은 절삭하고, 각 단위 안의 숫자에는 천 단위 콤마를 붙인다 (예: 1억2,345만원).
 */
export function numberToKorean(num: string | number): string {
  if ((!num && num !== 0) || (typeof num === "string" && Number.isNaN(Number(num)))) return "";

  const rawWon = typeof num === "string" ? Number(num) : num;
  if (rawWon === 0) return "0원"; // copy-ignore: 금액 표기 규칙

  const sign = rawWon < 0 ? "-" : "";
  const manwon = Math.floor(Math.abs(rawWon) / 10000);
  if (manwon === 0) return "0원"; // copy-ignore: 금액 표기 규칙

  const jo = Math.floor(manwon / MAN_PER_JO);
  const eok = Math.floor((manwon % MAN_PER_JO) / MAN_PER_EOK);
  const man = manwon % MAN_PER_EOK;

  const parts = [
    jo > 0 ? `${formatGroupedInteger(jo)}조` : "", // copy-ignore: 금액 표기 규칙
    eok > 0 ? `${formatGroupedInteger(eok)}억` : "", // copy-ignore: 금액 표기 규칙
    man > 0 ? `${formatGroupedInteger(man)}만` : "", // copy-ignore: 금액 표기 규칙
  ];
  return `${sign}${parts.join("")}원`; // copy-ignore: 금액 표기 규칙
}

/** 정수에 천 단위 콤마를 붙인다 (로케일과 무관하게 항상 "1,234"). */
function formatGroupedInteger(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * 문자열 형식의 숫자에서 쉼표를 제거하고 숫자로 파싱하는 함수
 */
export function parseNumericString(value: string): number {
  return parseFloat(value.replace(/,/g, ""));
}

/**
 * 숫자에 쉼표를 추가하는 함수
 */
export function formatWithCommas(num: number): string {
  return num.toLocaleString();
}

/** 원 단위 금액을 쉼표와 함께 보여준다. 마이너스면 유니코드 마이너스를 붙인다 ("−31,776원"). */
export function formatSignedWon(value: number): string {
  return `${value < 0 ? "−" : ""}${formatWithCommas(Math.abs(Math.round(value)))}원`; // copy-ignore: 금액 표기 규칙
}

/**
 * 수익률을 계산하는 함수 (%)
 * @param currentValue 현재 가치
 * @param initialInvestment 초기 투자금
 * @returns 수익률 (백분율)
 */
export function calculateReturnRate(currentValue: number, initialInvestment: number): number {
  const current = currentValue;
  const initial = initialInvestment;

  if (!initial || initial === 0) return 0;

  return ((current - initial) / initial) * 100;
}

/**
 * 수익률을 포맷팅하는 함수
 * @param rate 수익률 (백분율)
 * @returns 포맷팅된 수익률 (예: +12.34% 또는 -5.67%)
 */
export function formatReturnRate(rate: number): string {
  const sign = rate >= 0 ? "+" : "-";
  return `${sign}${Math.abs(rate).toFixed(2)}%`;
}

/**
 * 원화 표시된 문자열에서 가장 높은 단위만 남기고 한 자리 소수점으로 표시하는 함수
 * @param koreanCurrency 원화 단위 문자열 (예: '1억2345만원', '1조3453억1234만원')
 * @returns 높은 단위만 남긴 문자열 (예: '1.2억원', '1.3조원')
 */
export function truncateToHighestDenomination(koreanCurrency: string): string {
  // 입력이 없거나 유효하지 않은 경우 원래 문자열 반환
  if (!koreanCurrency) return koreanCurrency;

  try {
    // 조 단위가 있는 경우
    // copy-ignore: 금액 표기 규칙
    if (koreanCurrency.includes("조")) {
      const joMatch = koreanCurrency.match(/(\d+)조/);
      if (!joMatch?.[1]) return koreanCurrency;

      const joValue = parseInt(joMatch[1]!, 10);

      // 억 단위 추출 (소수점 계산용)
      let decimalPart = 0;
      const eokMatch = koreanCurrency.match(/(\d+)억/);
      if (eokMatch?.[1]) {
        decimalPart = parseInt(eokMatch[1]!, 10) / 10000;
      }

      const total = joValue + decimalPart;
      if (decimalPart === 0) return `${joValue}조원`; // copy-ignore: 금액 표기 규칙
      return `${total.toFixed(1)}조원`; // copy-ignore: 금액 표기 규칙
    }
    // 억 단위가 있는 경우
    // copy-ignore: 금액 표기 규칙
    else if (koreanCurrency.includes("억")) {
      const eokMatch = koreanCurrency.match(/(\d+)억/);
      if (!eokMatch?.[1]) return koreanCurrency;

      const eokValue = parseInt(eokMatch[1]!, 10);

      // 만 단위 추출 (소수점 계산용)
      let decimalPart = 0;
      const manMatch = koreanCurrency.match(/(\d+)만/);
      if (manMatch?.[1]) {
        decimalPart = parseInt(manMatch[1]!, 10) / 10000;
      }

      if (decimalPart === 0) return `${eokValue}억원`; // copy-ignore: 금액 표기 규칙

      const total = eokValue + decimalPart;
      return `${total.toFixed(1)}억원`; // copy-ignore: 금액 표기 규칙
    }
  } catch (error) {
    console.error("Error in truncateToHighestDenomination:", error);
  }

  // 만 단위만 있거나 다른 형식인 경우 원래 문자열 반환
  return koreanCurrency;
}
