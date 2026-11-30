import { Fragment } from "react";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { userAgent } from "next/server";
import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import { resolveDeviceKind, VIEW_OVERRIDE_COOKIE } from "@mobile/lib/device";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Divider, HStack, Text } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { LandingCta } from "@web/components/landing-cta";
import { LandingMobileOnly } from "@web/components/landing-mobile-only";
import { COMPANY } from "@web/lib/company";
import { FooterLink } from "./_components/footer-link";
import { LandingGarden } from "./_components/landing-garden";
import { SiteBrand } from "./_components/site-brand";
import { SiteHeader } from "./_components/site-header";

export function generateMetadata(): Metadata {
  const title = m.site_home_meta_title();
  const description = m.site_home_meta_description();
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: "ko_KR" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/**
 * 목표 예시 — 자산마다 목표·기준·지금까지 온 정도(%). 저축·대출은 아직 없는 기능이라 그림 설명에 "준비 중" 을
 * 적는다. 문구는 그릴 때 읽는다 (모듈 상수에 두면 처음 한 번만 채워진다).
 */
function exampleGoals() {
  return [
    {
      asset: m.site_home_asset_investment(),
      goal: m.site_home_goal_example_investment_goal(),
      standard: m.site_home_goal_example_investment_standard(),
      progress: 42,
    },
    {
      asset: m.site_home_asset_savings(),
      goal: m.site_home_goal_example_savings_goal(),
      standard: m.site_home_goal_example_savings_standard(),
      progress: 60,
    },
    {
      asset: m.site_home_asset_loan(),
      goal: m.site_home_goal_example_loan_goal(),
      standard: m.site_home_goal_example_loan_standard(),
      progress: 35,
    },
  ];
}

/**
 * 기준 확인 예시 — 자산마다 정한 기준과 지금 상태, 맞추려면 할 일. 저축·대출은 아직 없는 기능이라 그림 설명에
 * "준비 중" 을 적는다. 종목 이름은 쓰지 않는다 (투자 권유로 읽히지 않게).
 */
function exampleChecks() {
  return [
    {
      asset: m.site_home_asset_investment(),
      now: m.site_home_check_example_investment_now(),
      standard: m.site_home_check_example_investment_standard(),
      action: m.site_home_check_example_investment_action(),
      off: true,
    },
    {
      asset: m.site_home_asset_savings(),
      now: m.site_home_check_example_savings_now(),
      standard: m.site_home_check_example_savings_standard(),
      action: m.site_home_check_example_savings_action(),
      off: true,
    },
    {
      asset: m.site_home_asset_loan(),
      now: m.site_home_check_example_loan_now(),
      standard: m.site_home_check_example_loan_standard(),
      action: m.site_home_check_example_loan_action(),
      off: false,
    },
  ];
}

/**
 * 이룬 목표 예시 — 이룬 목표(주), 어느 자산에서 얼마나 걸렸는지, 이루면 하고 싶었던 일(부). 지금 있는 기능인
 * 투자 포트폴리오만 쓴다. 앱의 바구니 카드에서 왔지만 화면 문구에는 "수확"·"바구니" 같은 낯선 말을 쓰지 않는다.
 */
function exampleHarvests() {
  return [
    {
      goal: m.site_home_record_example_tree_goal(),
      source: m.site_home_record_example_tree_source(),
      wish: m.site_home_record_example_tree_wish(),
      done: true,
      kind: "tree",
      pot: "sun",
    },
    {
      goal: m.site_home_record_example_fern_goal(),
      source: m.site_home_record_example_fern_source(),
      wish: m.site_home_record_example_fern_wish(),
      done: false,
      kind: "fern",
      pot: "sky",
    },
  ] as const;
}

/** 다루는 자산과 각각의 목표·기준. 아직 없는 것은 `ready: false` 로 "준비 중" 을 붙인다. */
function assetKinds() {
  return [
    {
      name: m.site_home_asset_investment(),
      ready: true,
      goal: m.site_home_assets_investment_goal(),
      standard: m.site_home_assets_investment_standard(),
      keep: m.site_home_assets_investment_keep(),
    },
    {
      name: m.site_home_asset_savings(),
      ready: false,
      goal: m.site_home_assets_savings_goal(),
      standard: m.site_home_assets_savings_standard(),
      keep: m.site_home_assets_savings_keep(),
    },
    {
      name: m.site_home_asset_installment(),
      ready: false,
      goal: m.site_home_assets_installment_goal(),
      standard: m.site_home_assets_installment_standard(),
      keep: m.site_home_assets_installment_keep(),
    },
    {
      name: m.site_home_asset_loan(),
      ready: false,
      goal: m.site_home_assets_loan_goal(),
      standard: m.site_home_assets_loan_standard(),
      keep: m.site_home_assets_loan_keep(),
    },
  ];
}

function facts() {
  return [
    {
      title: m.site_home_fact_no_management_title(),
      description: m.site_home_fact_no_management_description(),
    },
    {
      title: m.site_home_fact_no_personal_info_title(),
      description: m.site_home_fact_no_personal_info_description(),
    },
    {
      title: m.site_home_fact_device_only_title(),
      description: m.site_home_fact_device_only_description(),
    },
    {
      title: m.site_home_fact_no_other_use_title(),
      description: m.site_home_fact_no_other_use_description(),
    },
  ];
}

function companyInfo() {
  return [
    { label: m.site_home_company_name_label(), value: COMPANY.name },
    { label: m.site_home_company_ceo_label(), value: COMPANY.ceo },
    { label: m.site_home_company_registration_label(), value: COMPANY.registrationNumber },
    { label: m.site_home_company_address_label(), value: COMPANY.address },
    { label: m.site_home_company_email_label(), value: COMPANY.email },
  ];
}

/** 앱 화면은 모바일 UI 뿐이라, 데스크탑에서는 로그인 대신 휴대폰 이용을 안내한다. */
async function isDesktopVisitor(): Promise<{ desktop: boolean; host: string }> {
  const [headerList, cookieStore] = await Promise.all([headers(), cookies()]);
  const agent = userAgent({ headers: headerList });
  const kind = resolveDeviceKind({
    deviceType: agent.device.type,
    userAgent: agent.ua,
    override: cookieStore.get(VIEW_OVERRIDE_COOKIE)?.value,
  });
  return { desktop: kind === "desktop", host: headerList.get("host") ?? "seedbook.boogie.ing" };
}

function StartAction({ desktop, host }: { desktop: boolean; host: string }) {
  return desktop ? <LandingMobileOnly host={host} /> : <LandingCta placement="hero" />;
}

const SECTION = "mx-auto w-full max-w-[1104px] px-x4 md:px-x8";

/** 목표를 이뤄 가는 한 걸음 — 번호, 전에는 번거롭던 일, 얻는 것, 설명. 그림은 `children`. */
function Step({
  step,
  before,
  title,
  description,
  reverse = false,
  children,
}: {
  step: number;
  before: string;
  title: string;
  description: React.ReactNode;
  reverse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="grid items-center gap-x10 md:grid-cols-2 md:gap-x16">
      <div className={reverse ? "md:order-last" : undefined}>
        <span className="bg-bg-neutral-inverted text-fg-neutral-inverted t6-bold flex size-x10 items-center justify-center rounded-full tabular-nums">
          {step}
        </span>
        <p className="t5-medium text-fg-neutral-subtle mt-x4">{before}</p>
        <h3 className="t10-bold md:t12-bold mt-x2 text-balance">{title}</h3>
        <p className="t5-regular md:t6-regular text-fg-neutral-muted mt-x4">{description}</p>
      </div>
      {children}
    </li>
  );
}

/** 목표 예시 카드. 실제 앱 화면이 아니라 자산마다 목표와 기준을 정한 모습을 보여 주는 예시다. */
function GoalExample() {
  return (
    <ul className="mx-auto flex w-full max-w-[420px] flex-col gap-x3">
      {exampleGoals().map((item) => (
        <li
          key={item.asset}
          className="bg-bg-layer-default border-stroke-neutral-subtle rounded-r5 border p-x5 shadow-[0_16px_32px_-24px_rgba(0,0,0,0.35)]"
        >
          <p className="t3-medium text-fg-neutral-subtle">{item.asset}</p>
          <p className="t6-bold mt-x1">{item.goal}</p>
          <p className="t4-regular text-fg-neutral-muted mt-x1">
            {m.site_home_goal_example_standard({ standard: item.standard })}
          </p>
          <div className="mt-x3 flex items-center gap-x3">
            <div className="bg-bg-neutral-weak h-x1_5 flex-1 overflow-hidden rounded-full">
              <div
                className="bg-bg-brand-solid h-full rounded-full"
                style={{ width: `${item.progress}%` }}
              />
            </div>
            <span className="t4-bold shrink-0 tabular-nums">{item.progress}%</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 기준 확인 예시 카드. 실제 앱 화면이 아니라 기준에서 벗어난 것과 할 일을 보여 주는 예시다. */
function StandardCheckExample({ className }: { className?: string }) {
  return (
    <div
      className={`bg-bg-layer-default border-stroke-neutral-subtle rounded-r5 border p-x5 shadow-[0_24px_48px_-28px_rgba(0,0,0,0.4)] ${className ?? ""}`}
    >
      <p className="t4-medium text-fg-neutral-muted">{m.site_home_check_example_title()}</p>
      <ul className="border-stroke-neutral-subtle mt-x3 flex flex-col gap-x3 border-t pt-x3">
        {exampleChecks().map((check) => (
          <li key={check.asset} className="flex items-center justify-between gap-x4">
            <div className="min-w-0">
              <p className="t4-bold">{check.asset}</p>
              <p className="t3-regular text-fg-neutral-muted tabular-nums">
                {check.now} · {check.standard}
              </p>
            </div>
            <span
              className={`t4-bold shrink-0 tabular-nums ${check.off ? "text-fg-critical" : "text-fg-positive"}`}
            >
              {check.action}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 이룬 목표 예시. 이룬 목표가 크게, 그때 하고 싶었던 일이 그 아래 작게 남는 모습. */
function HarvestExample() {
  return (
    <ul className="mx-auto flex w-full max-w-[420px] flex-col gap-x3">
      {exampleHarvests().map((item) => (
        <li
          key={item.goal}
          className="bg-bg-layer-default border-stroke-neutral-subtle rounded-r5 flex gap-x4 border p-x5 shadow-[0_16px_32px_-24px_rgba(0,0,0,0.35)]"
        >
          <span className="shrink-0">
            <PlantAvatar stage="bloom" kind={item.kind} pot={item.pot} ripe size={56} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t3-bold landing-leaf">{m.site_home_record_example_done_label()}</p>
            <p className="t7-bold mt-x0_5 tabular-nums">{item.goal}</p>
            <p className="t3-regular text-fg-neutral-subtle mt-x0_5 tabular-nums">{item.source}</p>
            <div className="bg-bg-neutral-weak rounded-r2 mt-x3 flex items-center justify-between gap-x2 px-x3 py-x2">
              <p className="t4-regular min-w-0 text-fg-neutral-muted">{item.wish}</p>
              <span
                className={`t3-bold shrink-0 ${item.done ? "text-fg-neutral" : "text-fg-neutral-subtle"}`}
              >
                {item.done
                  ? m.site_home_record_example_wish_done()
                  : m.site_home_record_example_wish_not_yet()}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function HomePage() {
  const { desktop, host } = await isDesktopVisitor();
  return (
    <>
      <SiteHeader action={desktop ? undefined : <LandingCta placement="header" />} />

      <main className="break-keep">
        {/* 1. 히어로 — 내가 정한 목표를 내 기준으로 이뤄 가는 것 */}
        <section
          className={`${SECTION} grid items-center gap-x10 py-x12 md:grid-cols-[1fr_minmax(0,500px)] md:py-24`}
        >
          <div>
            <h1 className="t12-bold md:t14-bold text-balance">
              {m.site_home_hero_title_line1()}
              <br />
              <span className="landing-leaf">{m.site_home_hero_title_line2()}</span>
            </h1>
            <p className="t5-regular md:t7-regular text-fg-neutral-muted mt-x5 max-w-xl">
              {m.site_home_hero_description()}
            </p>
            <div className="mt-x10">
              <StartAction desktop={desktop} host={host} />
            </div>
            <p className="t4-regular text-fg-neutral-subtle mt-x4">
              {m.site_home_hero_app_store_note()}
            </p>
          </div>
          <figure>
            <LandingGarden
              scene="garden"
              alt={m.site_home_hero_garden_alt()}
              priority
              className="rounded-r6"
            />
            <figcaption className="t3-regular text-fg-neutral-subtle mt-x3 text-center">
              {m.site_home_hero_garden_caption()}
            </figcaption>
          </figure>
        </section>

        {/* 2. 목표를 이뤄 가는 네 걸음 — 번거롭던 일 → 얻는 것 */}
        <section className="bg-bg-neutral-weak">
          <div className={`${SECTION} py-x12 md:py-20`}>
            <h2 className="sr-only">{m.site_home_steps_title()}</h2>
            <ol className="flex flex-col gap-x16 md:gap-20">
              <Step
                step={1}
                before={m.site_home_step_goal_before()}
                title={m.site_home_step_goal_title()}
                description={m.site_home_step_goal_description()}
              >
                <figure>
                  <GoalExample />
                  <figcaption className="t3-regular text-fg-neutral-subtle mt-x3 text-center">
                    {m.site_home_step_goal_caption()}
                  </figcaption>
                </figure>
              </Step>

              <Step
                step={2}
                reverse
                before={m.site_home_step_check_before()}
                title={m.site_home_step_check_title()}
                description={m.site_home_step_check_description()}
              >
                <figure>
                  <div className="relative">
                    <LandingGarden
                      scene="rebalance"
                      alt={m.site_home_step_check_garden_alt()}
                      className="rounded-r6"
                    />
                    <StandardCheckExample className="relative mx-auto mt-[calc(var(--seed-dimension-x10)*-1)] w-[88%] max-w-[340px] md:absolute md:right-[-16px] md:bottom-[-40px] md:mt-0 md:w-[300px]" />
                  </div>
                  <figcaption className="t3-regular text-fg-neutral-subtle mt-x3 text-center md:mt-x12">
                    {m.site_home_step_check_caption()}
                  </figcaption>
                </figure>
              </Step>

              <Step
                step={3}
                before={m.site_home_step_grow_before()}
                title={m.site_home_step_grow_title()}
                description={m.site_home_step_grow_description()}
              >
                <figure>
                  <LandingGarden
                    scene="growth"
                    alt={m.site_home_step_grow_garden_alt()}
                    className="rounded-r6"
                  />
                  <div className="text-fg-neutral-subtle t3-regular mt-x3 flex justify-between px-x2">
                    <span>{m.site_home_step_grow_start()}</span>
                    <span>{m.site_home_step_grow_end()}</span>
                  </div>
                </figure>
              </Step>

              <Step
                step={4}
                reverse
                before={m.site_home_step_record_before()}
                title={m.site_home_step_record_title()}
                description={m.site_home_step_record_description()}
              >
                <HarvestExample />
              </Step>
            </ol>
          </div>
        </section>

        {/* 3. 다루는 자산 — 자산마다 목표와 기준. 아직 없는 것은 준비 중 */}
        <section className={`${SECTION} py-x12 md:py-16`}>
          <h2 className="t6-bold text-fg-neutral-muted">{m.site_home_assets_title()}</h2>
          <ul className="mt-x4 grid gap-x4 md:grid-cols-2 lg:grid-cols-4">
            {assetKinds().map((kind) => (
              <li
                key={kind.name}
                className={`rounded-r5 p-x6 ${kind.ready ? "landing-mint" : "border-stroke-neutral-muted border border-dashed"}`}
              >
                {kind.ready ? (
                  <Badge tone="brand" variant="solid" size="large">
                    {m.site_home_assets_ready()}
                  </Badge>
                ) : (
                  <Badge tone="neutral" variant="weak" size="large">
                    {m.site_home_assets_not_ready()}
                  </Badge>
                )}
                <h3 className="t7-bold mt-x3">{kind.name}</h3>
                <dl className="t5-regular mt-x5 grid grid-cols-[auto_1fr] gap-x-x4 gap-y-x2">
                  <dt className="text-fg-neutral-subtle">{m.site_home_assets_goal_label()}</dt>
                  <dd>{kind.goal}</dd>
                  <dt className="text-fg-neutral-subtle">{m.site_home_assets_standard_label()}</dt>
                  <dd>{kind.standard}</dd>
                </dl>
                <p className="t4-regular text-fg-neutral-muted mt-x4">{kind.keep}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. 믿고 쓸 수 있는 이유 */}
        <section className="landing-mint">
          <div className={`${SECTION} py-x12 md:py-16`}>
            <h2 className="sr-only">{m.site_home_facts_title()}</h2>
            <dl className="grid gap-x8 md:grid-cols-2 md:gap-x-x12">
              {facts().map((fact) => (
                <div key={fact.title}>
                  <dt className="t6-bold">{fact.title}</dt>
                  <dd className="t5-regular text-fg-neutral-muted mt-x1_5">{fact.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 5. 마지막 CTA */}
        <section className={SECTION}>
          <div className="flex flex-col gap-x6 py-x16 md:flex-row md:items-center md:justify-between">
            <h2 className="t10-bold">
              {m.site_home_closing_title_line1()}
              <br />
              {m.site_home_closing_title_line2()}
            </h2>
            <StartAction desktop={desktop} host={host} />
          </div>
        </section>
      </main>

      <footer>
        <Divider />
        <div className="mx-auto flex w-full max-w-[1104px] flex-col gap-x6 px-x4 py-x10 md:px-x8">
          <HStack gap="x4" align="center" justify="space-between" wrap>
            <SiteBrand />
            <FooterLink href={`mailto:${COMPANY.email}`}>{COMPANY.email}</FooterLink>
          </HStack>
          <dl className="t3-regular text-fg-neutral-subtle grid grid-cols-[auto_1fr] gap-x-x6 gap-y-x1">
            {companyInfo().map((item) => (
              <Fragment key={item.label}>
                <dt className="font-medium text-fg-neutral-muted">{item.label}</dt>
                <dd>{item.value}</dd>
              </Fragment>
            ))}
          </dl>
          <HStack gap="x4">
            <FooterLink href="/terms">{m.site_home_footer_terms()}</FooterLink>
            <FooterLink href="/privacy">{m.site_home_footer_privacy()}</FooterLink>
          </HStack>
          <Text as="p" textStyle="t3Regular" color="fg.neutralSubtle">
            &copy; {new Date().getFullYear()} {COMPANY.name}. All rights reserved.
          </Text>
        </div>
      </footer>
    </>
  );
}
