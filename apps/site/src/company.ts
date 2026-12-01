/**
 * 서비스 운영 사업자 정보 (랜딩 footer). 약관 본문(`packages/domain/src/legal/`)에는 글자로 들어가
 * 있으니, 바뀌면 약관의 새 버전도 만든다.
 */
export const COMPANY = {
  // copy-ignore: 사업자 정보 (고유명사·주소 데이터)
  name: "부기클럽",
  // copy-ignore: 사업자 정보 (고유명사·주소 데이터)
  ceo: "윤상호",
  email: "sangho@boogie.ing",
  registrationNumber: "728-52-01241",
  // copy-ignore: 사업자 정보 (고유명사·주소 데이터)
  address: "서울시 성동구 독서당로 272 103동 1001호",
} as const;
