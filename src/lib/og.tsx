import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { FormId } from "@/lib/particles/forms";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const assets = path.join(process.cwd(), "src/assets");
const geist = path.join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf");

// Read once per process; OG images are generated at build time.
const fonts = Promise.all([readFile(path.join(assets, "fonts/Gloock-Regular.ttf")), readFile(geist)]);

/**
 * The project's particles with its name under them. Stories and some chats
 * crop the preview to its center square, so everything stays inside it.
 */
export async function renderOgImage({ form, title, line }: { form: FormId; title: string; line: string }) {
  const [[gloock, regular], shape] = await Promise.all([
    fonts,
    readFile(path.join(assets, `og/${form}.jpg`), "base64"),
  ]);

  return new ImageResponse(
    (
      // Dark-theme tokens from globals.css (OG images can't read CSS variables).
      <div style={{ display: "flex", width: "100%", height: "100%", backgroundColor: "#0e0c0b", color: "#f2ece2" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={`data:image/jpeg;base64,${shape}`} width={1200} height={630} style={{ position: "absolute" }} />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 330,
            backgroundImage: "linear-gradient(to top, #0e0c0b 45%, rgba(14,12,11,0))",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 300,
            width: 600,
            bottom: 44,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <div style={{ fontFamily: "Gloock", fontSize: title.length > 12 ? 54 : 116, lineHeight: 1 }}>{title}</div>
          <div style={{ marginTop: 18, fontFamily: "Geist", fontSize: 28, lineHeight: 1.3, color: "#b8aea1" }}>
            {line}
          </div>
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: [
        { name: "Gloock", data: gloock, weight: 400, style: "normal" },
        { name: "Geist", data: regular, weight: 400, style: "normal" },
      ],
    },
  );
}
