import { getTranslations } from "next-intl/server";
import { FORM_OF_WORK } from "@/lib/particles/forms";
import type { WorkMeta } from "@/lib/work";
import { ArrowIcon, ButtonLink } from "../button-link";
import { Container } from "../container";
import { Project } from "./project";
import { Stage } from "./stage";

/**
 * The top of the home page: one swarm of particles, fixed behind the scroll,
 * that turns into each project and then into how its system works. The text and
 * links are plain HTML on top, so the page works without the effect.
 *
 * Carlo's own projects open the page; what he made for clients comes after.
 * Always dark, whatever the theme: the particles are light.
 */
export async function Experience({ work }: { work: WorkMeta[] }) {
  const [tHero, t, tWork] = await Promise.all([
    getTranslations("hero"),
    getTranslations("experience"),
    getTranslations("work"),
  ]);
  const own = work.filter((item) => item.kind === "own");
  const clients = work.filter((item) => item.kind === "client");

  const project = (item: WorkMeta, first: boolean) => (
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
      lead={item.kind === "own"}
      group={
        first && item.kind === "client" ? (
          <p aria-hidden="true" className="mb-4 text-lg text-fg-muted">
            {tWork("clients")}
          </p>
        ) : undefined
      }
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
      visit={
        item.url && item.urlLabel ? (
          <ButtonLink href={item.url} external size="lg">
            {item.urlLabel}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        ) : undefined
      }
      read={
        <ButtonLink href={`/work/${item.slug}`} variant="ghost" size="lg" className="-ml-2 px-2!">
          {tWork("read")}
          <span className="sr-only">: {item.title}</span>
          <ArrowIcon />
        </ButtonLink>
      }
    />
  );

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
          <p className="mt-6 invisible font-pixel text-sm whitespace-nowrap text-fg-muted group-data-[particles=on]/stage:visible md:mt-0 md:self-center">{tHero("touch")}</p>
        </Container>
        {/* Fades the swarm out behind the words. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-bg from-35% to-transparent md:h-1/2" />
        <Container className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end md:gap-12">
          <div>
            <h1 id="hero-title" className="max-w-2xl font-display text-3xl leading-[1.05] text-fg text-balance md:text-5xl">
              {tHero("headline")}
            </h1>
            <p className="mt-3 max-w-xl text-lg text-fg-muted text-pretty">{tHero("subline")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {own.map((item, i) => (
              <ButtonLink key={item.slug} href={`#${item.slug}`} variant={i ? "secondary" : "primary"} size="lg">
                {item.title}
                <ArrowIcon direction="down" />
              </ButtonLink>
            ))}
          </div>
        </Container>
      </section>

      <div id="work">
        <h2 className="sr-only">{tWork("own")}</h2>
        {own.map((item) => project(item, false))}
      </div>
      <div id="clients">
        <h2 className="sr-only">{tWork("clients")}</h2>
        {clients.map((item, i) => project(item, i === 0))}
      </div>
    </Stage>
  );
}
