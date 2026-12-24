import type { ReactNode } from "react";
import { Container } from "./container";

export function Eyebrow({
  children,
  as: Tag = "p",
  id,
}: {
  children: ReactNode;
  as?: "p" | "h2";
  id?: string;
}) {
  return (
    <Tag
      id={id}
      className="flex items-center gap-3 font-mono text-eyebrow uppercase text-fg-subtle"
    >
      <span>{children}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </Tag>
  );
}

export function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title?: ReactNode;
  children: ReactNode;
}) {
  const labelId = `${id}-label`;
  return (
    <section id={id} aria-labelledby={labelId} className="py-16 md:py-section">
      <Container>
        <Eyebrow as="h2" id={labelId}>
          {eyebrow}
        </Eyebrow>
        {title ? (
          <p className="mt-6 max-w-3xl font-display text-3xl leading-[1.1] text-fg text-balance md:text-5xl">
            {title}
          </p>
        ) : null}
        <div className="mt-10 md:mt-12">{children}</div>
      </Container>
    </section>
  );
}
