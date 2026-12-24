import { getTranslations } from "next-intl/server";
import { site } from "@/config/site";
import { bookingLink, contactLinks, primaryCta } from "@/lib/links";
import { ArrowIcon, ButtonLink } from "../button-link";
import { Section } from "../section";
import { withTodos } from "../todo";

export async function Contact() {
  const [t, tCta] = await Promise.all([getTranslations("contact"), getTranslations("cta")]);
  const cta = primaryCta();
  const booking = bookingLink();

  return (
    <Section id="contact" eyebrow={t("eyebrow")}>
      <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div>
          <h3 className="font-display text-5xl leading-none text-fg text-balance md:text-7xl">
            {t("title")}
          </h3>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {cta.kind === "contact" ? (
              <p className="text-sm">{withTodos(site.links.email)}</p>
            ) : (
              <ButtonLink href={cta.href} external={cta.external} size="lg">
                {tCta(cta.kind)}
                <ArrowIcon direction={cta.external ? "up-right" : "right"} />
              </ButtonLink>
            )}
            {booking ? (
              <ButtonLink href={booking} external variant="secondary" size="lg">
                {tCta("booking")}
                <ArrowIcon direction="up-right" />
              </ButtonLink>
            ) : null}
          </div>
          <p className="mt-6 text-fg-muted">
            {t.rich("business", {
              link: (chunks) => (
                <a
                  href={site.company.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-fg underline decoration-border-strong underline-offset-4 hover:decoration-accent"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>

        <dl className="divide-y divide-border border-y border-border">
          {contactLinks().map((link) => (
            <div key={link.key} className="flex items-center justify-between gap-4">
              <dt className="text-sm text-fg-subtle">{t(link.key)}</dt>
              <dd className="min-w-0 truncate text-right text-sm">
                {link.href ? (
                  <a
                    href={link.href}
                    className="inline-block py-3 text-fg underline decoration-border-strong underline-offset-4 hover:decoration-accent"
                    {...(link.key === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                  >
                    {link.display}
                  </a>
                ) : (
                  withTodos(link.value)
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
