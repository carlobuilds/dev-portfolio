import { getTranslations } from "next-intl/server";
import { primaryCta } from "@/lib/links";
import { ArrowIcon, ButtonLink } from "../button-link";
import { Section } from "../section";
import { withTodos } from "../todo";

type Package = {
  title: string;
  example: string;
  includes: string[];
  range: string;
};

/**
 * Price ranges. Shown on purpose: they qualify leads before the first
 * message. The amounts are Carlo's to set — never fill them in from code.
 */
export async function Pricing() {
  const t = await getTranslations("pricing");
  const items = t.raw("items") as Package[];
  const whatsapp = primaryCta(t("whatsappMessage"));

  return (
    <Section id="pricing" index="03" eyebrow={t("eyebrow")} title={t("title")}>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.title}
            className="flex flex-col gap-4 rounded-xl border border-border bg-bg-elev p-6 md:p-7"
          >
            <div className="space-y-1">
              <h3 className="text-lg font-semibold tracking-tight text-fg">{item.title}</h3>
              <p className="text-sm text-fg-muted">{item.example}</p>
            </div>
            <ul className="space-y-2 text-fg-muted">
              {item.includes.map((line) => (
                <li key={line} className="flex gap-2.5">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="mt-auto border-t border-border pt-4 font-mono text-sm text-fg">
              <span className="text-fg-subtle">{t("rangeLabel")} </span>
              {withTodos(item.range)}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl text-sm text-fg-muted">{t("note")}</p>
        <ButtonLink href={whatsapp.href} external={whatsapp.external}>
          {t("cta")}
          <ArrowIcon direction={whatsapp.external ? "up-right" : "right"} />
        </ButtonLink>
      </div>
    </Section>
  );
}
