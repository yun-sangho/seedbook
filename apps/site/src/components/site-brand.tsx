import { HStack, Text } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { SITE_BASE } from "../pages";

/** Seedbook 로고 (새싹을 새긴 금화 + 이름). 그림은 favicon·앱 아이콘과 같은 마크(brand/mark.svg)다. */
export function SiteBrand() {
  return (
    <HStack gap="x2" align="center">
      <img src={`${SITE_BASE}logo.svg`} alt="" width={24} height={24} className="size-x6" />
      <Text textStyle="t5Bold">{m.site_brand_name()}</Text>
    </HStack>
  );
}
