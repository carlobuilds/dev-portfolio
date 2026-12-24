import { notFound } from "next/navigation";
import { site } from "@/config/site";
import { routing } from "@/i18n/routing";
import { resolveLocale } from "@/lib/i18n";
import { ogContentType, ogSize, renderOgImage } from "@/lib/og";
import { FORM_OF_WORK } from "@/lib/particles/forms";
import { getWork, getWorkSlugs } from "@/lib/work";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = site.name;

export async function generateStaticParams() {
  const params = await Promise.all(
    routing.locales.map(async (locale) =>
      (await getWorkSlugs(locale)).map((slug) => ({ locale, slug })),
    ),
  );
  return params.flat();
}

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  const entry = await getWork(locale, slug);
  if (!entry) notFound();

  return renderOgImage({
    form: FORM_OF_WORK[entry.meta.slug] ?? "wave",
    title: entry.meta.title,
    line: entry.meta.pitch,
  });
}
