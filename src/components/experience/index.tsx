import { getTranslations } from "next-intl/server";
import { primaryCta } from "@/lib/links";
import { FORM_OF_WORK } from "@/lib/particles/forms";
import type { WorkMeta } from "@/lib/work";
import { ArrowIcon, ButtonLink } from "../button-link";
import { Container } from "../container";
import { Project } from "./project";
import { Stage } from "./stage";

/**
 * The top of the home page: one swarm of particles, fixed behind the scroll,
 * that turns into each project and then into how its system works. The text and
 * links are plain HTML on top, so the page still sells without the effect.
 *
 * Always dark, whatever the theme: the particles are light.
 */
export async function Experience({ work }: { work: WorkMeta[] }) {
  const [tHero, t, tCta, tWork] = await Promise.all([
    getTranslations("hero"),
    getTranslations("experience"),
    getTranslations("cta"),
    getTranslations("work"),
  ]);
  const cta = primaryCta(tCta("whatsappMessage"));

  return (
    <Stage>
      <section
        data-form="wave"
        aria-labelledby="hero-title"
        className="relative flex min-h-[calc(100svh-3.5rem)] flex-col justify-between pt-6 pb-10 md:pt-8 md:pb-14"
      >
        <Container className="md:flex md:items-end md:gap-8">
          <p className="font-display text-[clamp(6.5rem,34vw,19rem)] leading-[0.8] tracking-[-0.03em] text-fg">
            {tHero("name")}
          </p>
          <p className="mt-6 font-pixel text-sm text-fg-muted md:mt-0 md:self-center">{tHero("touch")}</p>
        </Container>
        {/* Fades the swarm out behind the words. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-bg from-35% to-transparent md:h-1/2" />
        <Container className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end md:gap-12">
          <div>
            <h1 id="hero-title" className="max-w-2xl text-xl leading-snug text-fg text-pretty md:text-2xl">
              {tHero("headline")}
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-fg-muted">{tHero("subline")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={cta.href} external={cta.external} size="lg">
              {tCta(cta.kind)}
              <ArrowIcon direction={cta.external ? "up-right" : "right"} />
            </ButtonLink>
            <ButtonLink href="#pricing" variant="secondary" size="lg">
              {tHero("pricesCta")}
            </ButtonLink>
          </div>
        </Container>
      </section>

      <div id="work">
        <h2 className="sr-only">{tWork("eyebrow")}</h2>
        {work.map((item) => {
          const want = primaryCta(t("wantOneMessage", { project: item.title }));
          return (
            <Project
              key={item.slug}
              id={item.slug}
              form={FORM_OF_WORK[item.slug] ?? "wave"}
              title={item.title}
              pitch={item.pitch}
              summary={item.summary}
              touch={item.touch}
              fact={item.fact}
              system={item.flow}
              labels={{
                open: t("open"),
                close: t("close"),
                system: t("system", { project: item.title }),
              }}
              // The gym is the one that keeps working offline: let people try it.
              offline={
                item.slug === "gimnasio"
                  ? {
                      cut: t("offline.cut"),
                      restore: t("offline.restore"),
                      online: t("offline.online"),
                      offline: t("offline.offline"),
                      waiting: t("offline.waiting"),
                      note: t("offline.note"),
                    }
                  : undefined
              }
              want={
                <ButtonLink href={want.href} external={want.external} size="lg">
                  {t("wantOne")}
                  <ArrowIcon direction={want.external ? "up-right" : "right"} />
                </ButtonLink>
              }
              read={
                <ButtonLink href={`/work/${item.slug}`} variant="ghost" size="lg">
                  {tWork("readCase")}
                  <span className="sr-only">: {item.title}</span>
                  <ArrowIcon />
                </ButtonLink>
              }
            />
          );
        })}
      </div>
    </Stage>
  );
}
