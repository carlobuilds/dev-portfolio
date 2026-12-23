"use client";

import type { ReactNode } from "react";
import type { FormId } from "@/lib/particles/forms";
import { Container } from "../container";
import { useStage } from "./stage";

type Props = {
  id: string;
  form: FormId;
  title: string;
  pitch: string;
  summary: string;
  touch?: string;
  fact?: string;
  system: string[];
  labels: { open: string; close: string; system: string };
  /** Carlo's own projects: a bigger name. */
  lead?: boolean;
  /** Heading of the group this project opens. */
  group?: ReactNode;
  offline?: { cut: string; restore: string; online: string; offline: string; waiting: string; note: string };
  /** Where the project lives, when anyone can visit it. */
  visit?: ReactNode;
  read: ReactNode;
};

const button =
  "inline-flex min-h-12 items-center justify-center rounded-md border border-fg/70 bg-bg/60 px-4 whitespace-nowrap sm:px-5 text-base font-medium text-fg transition-colors hover:bg-fg hover:text-bg";

export function Project({ id, form, title, pitch, summary, touch, fact, system, labels, lead, group, offline, visit, read }: Props) {
  const stage = useStage();
  const open = stage.open === id;
  const cut = open && stage.offline;

  return (
    <section id={id} data-form={form} aria-labelledby={`${id}-title`} className="relative scroll-mt-0">
      <Container className="flex min-h-svh flex-col pt-20 pb-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12 lg:py-20">
        {/* The system. The particles draw the nodes at each [data-dot]. */}
        <ol
          id={`${id}-system`}
          aria-label={labels.system}
          className={`flex min-h-64 flex-1 flex-col justify-evenly transition-opacity duration-500 lg:min-h-0 lg:order-2 lg:h-[56svh] lg:flex-none lg:flex-row lg:items-stretch lg:justify-between ${
            open ? "opacity-100 delay-300" : "invisible opacity-0"
          }`}
        >
          {system.map((step, i) => (
            <li
              key={step}
              className="flex items-center gap-5 odd:pl-3 even:pl-14 lg:flex-1 lg:flex-col lg:justify-end lg:gap-7 lg:px-2! lg:odd:flex-col-reverse"
            >
              <span
                data-dot
                aria-hidden="true"
                className="size-7 shrink-0 rounded-full border border-fg/60 group-data-[particles=on]/stage:border-transparent"
              />
              <span className="font-pixel text-[1.0625rem] leading-tight text-fg text-balance lg:text-center">
                {step}
                {cut && i === 1 && offline ? (
                  <span className="mt-1.5 block text-fg-muted">
                    {offline.waiting}: {stage.waiting}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>

        <div className="relative lg:order-1">
          {!open ? group : null}
          {!open && touch ? (
            <p aria-hidden="true" className="mb-5 hidden font-pixel text-sm text-fg-muted group-data-[particles=on]/stage:block">
              {touch}
            </p>
          ) : null}
          <h3
            id={`${id}-title`}
            className={`font-display text-fg text-balance ${
              lead ? "pt-2 text-[clamp(3.75rem,20vw,6rem)] leading-[0.9] tracking-[-0.02em] whitespace-nowrap" : "text-[2.5rem] leading-none md:text-6xl"
            }`}
          >
            {title}
          </h3>
          <p className={`mt-4 max-w-xl text-pretty ${open ? "text-base leading-relaxed text-fg-muted" : "text-xl leading-snug text-fg"}`}>
            {open ? summary : pitch}
          </p>
          {!open && fact ? <p className="mt-3 font-pixel text-base text-fg-muted">{fact}</p> : null}

          {open && offline ? (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" className={button} onClick={() => stage.setOffline(!stage.offline)}>
                {cut ? offline.restore : offline.cut}
              </button>
              <p role="status" className="max-w-64 text-sm text-fg-muted">
                {cut ? offline.offline : offline.online} ({offline.note})
              </p>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
            {visit}
            <button
              type="button"
              className={button}
              aria-expanded={open}
              aria-controls={`${id}-system`}
              onClick={() => stage.toggle(id)}
            >
              {open ? labels.close : labels.open}
            </button>
            {open ? null : read}
          </div>
        </div>
      </Container>
    </section>
  );
}
