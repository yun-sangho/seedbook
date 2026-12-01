import { Footer } from "@seed-design/react";

/** SEED 푸터 링크. */
export function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Footer.LinkText size="medium" asChild>
      <a href={href}>{children}</a>
    </Footer.LinkText>
  );
}
