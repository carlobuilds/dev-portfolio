import { isPlaceholder, isTodo, site } from "@/config/site";

export type PrimaryCta = {
  href: string;
  external: boolean;
  /** What the button does, which decides its label. */
  kind: "whatsapp" | "email" | "contact";
};

/**
 * How to write to Carlo: WhatsApp when there is a number, otherwise an email,
 * otherwise the contact section. Label it with `cta.<kind>` from messages.
 */
export function primaryCta(): PrimaryCta {
  if (!isTodo(site.links.whatsapp)) {
    return { href: `https://wa.me/${site.links.whatsapp.replace(/\D/g, "")}`, external: true, kind: "whatsapp" };
  }
  if (!isTodo(site.links.email)) {
    return { href: `mailto:${site.links.email}`, external: false, kind: "email" };
  }
  return { href: "/#contact", external: false, kind: "contact" };
}

/**
 * Contact rows to show. A link that isn't configured ("") is left out; one
 * that still reads "[TODO…" stays visible so it's easy to spot in development
 * (production builds refuse to run while any remain).
 */
export function contactLinks() {
  const { email, linkedin, github, instagram } = site.links;
  return [
    {
      key: "email" as const,
      value: email,
      href: isTodo(email) ? null : `mailto:${email}`,
      display: email,
    },
    {
      key: "linkedin" as const,
      value: linkedin,
      href: isTodo(linkedin) ? null : linkedin,
      display: prettyUrl(linkedin),
    },
    {
      key: "github" as const,
      value: github,
      href: isTodo(github) ? null : github,
      display: prettyUrl(github),
    },
    {
      key: "instagram" as const,
      value: instagram,
      href: isTodo(instagram) ? null : instagram,
      display: prettyUrl(instagram),
    },
  ].filter((link) => link.href || isPlaceholder(link.value));
}

/** Second option: the booking link, when there is one. */
export function bookingLink(): string | null {
  return isTodo(site.links.booking) ? null : site.links.booking;
}

export function sameAsLinks(): string[] {
  return [site.links.linkedin, site.links.github, site.links.instagram].filter((link) => !isTodo(link));
}

function prettyUrl(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}
