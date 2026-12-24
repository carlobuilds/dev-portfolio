"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Dot, Frame, ParticleEngine } from "@/lib/particles/engine";
import type { FormId } from "@/lib/particles/forms";

type StageState = {
  /** The project whose system is on screen. */
  open: string | null;
  toggle: (id: string) => void;
  offline: boolean;
  setOffline: (offline: boolean) => void;
  /** Packets waiting for the connection. */
  waiting: number;
};

const StageContext = createContext<StageState | null>(null);

export function useStage() {
  const state = useContext(StageContext);
  if (!state) throw new Error("useStage must be used inside <Stage>");
  return state;
}

/** Where the shape sits: above the text on a phone, beside it on a computer. */
function frameFor(form: FormId, width: number, height: number): Frame {
  const tall = width < 1024;
  if (form === "wave") {
    return tall
      ? { x: width / 2, y: height * 0.43, radius: Math.min(width * 0.42, height * 0.2) }
      : { x: width / 2, y: height * 0.52, radius: width * 0.23 };
  }
  // Inside Instagram a phone has less height, and the text needs the same.
  if (tall && height < 700) return { x: width / 2, y: height * 0.29, radius: Math.min(width * 0.42, height * 0.19) };
  return tall
    ? { x: width / 2, y: height * 0.36, radius: Math.min(width * 0.42, height * 0.25) }
    : { x: width * 0.7, y: height * 0.52, radius: Math.min(width * 0.22, height * 0.37) };
}

export function Stage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [offline, setOfflineState] = useState(false);
  const [waiting, setWaiting] = useState(0);
  // What the drawing loop reads, so React never re-renders per frame.
  const live = useRef({ open: null as string | null, offline: false, refresh: () => {} });

  const show = useCallback((id: string | null, isOffline: boolean) => {
    live.current.open = id;
    live.current.offline = isOffline;
    setOpen(id);
    setOfflineState(isOffline);
  }, []);

  // Reduced motion draws once per change, after React has placed the labels.
  useEffect(() => live.current.refresh(), [open, offline]);

  useEffect(() => {
    const wrapper = root.current;
    const surface = canvas.current;
    const shared = live.current;
    if (!wrapper || !surface) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = new AbortController();
    const { signal } = stop;
    let engine: ParticleEngine | null = null;
    let form: FormId = "wave";
    let visible = false;
    let frame = 0;
    let before = 0;

    const dotsOf = (id: string): Dot[] => {
      const box = surface.getBoundingClientRect();
      return [...wrapper.querySelectorAll<HTMLElement>(`#${CSS.escape(id)} [data-dot]`)].map((dot) => {
        const at = dot.getBoundingClientRect();
        return { x: at.left + at.width / 2 - box.left, y: at.top + at.height / 2 - box.top };
      });
    };

    const draw = (seconds: number) => {
      if (!engine) return;
      engine.resize(surface.clientWidth, surface.clientHeight, frameFor(form, surface.clientWidth, window.innerHeight));
      engine.setForm(form);
      const { open: id, offline: cut } = shared;
      const dots = id ? dotsOf(id) : [];
      engine.setGraph(dots.length > 1 ? dots : null);
      engine.setOffline(cut);
      engine.step(seconds);
      setWaiting(cut ? engine.waiting : 0);
    };

    const loop = (now: number) => {
      const seconds = before ? (now - before) / 1000 : 1 / 60;
      before = now;
      draw(seconds);
      engine?.watch(seconds);
      frame = requestAnimationFrame(loop);
    };

    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      before = 0;
      if (!engine || !visible || document.hidden) return;
      if (still.matches) draw(1);
      else frame = requestAnimationFrame(loop);
    };
    shared.refresh = () => {
      if (still.matches) refresh();
    };

    const nearby = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    nearby.observe(wrapper);

    // The section crossing the middle of the screen decides the shape.
    const middle = new IntersectionObserver(
      (entries) => {
        const now = entries.find((entry) => entry.isIntersecting)?.target as HTMLElement | undefined;
        if (!now) return;
        form = now.dataset.form as FormId;
        if (shared.open && shared.open !== now.id) show(null, false);
        shared.refresh();
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    const sections = [...wrapper.querySelectorAll<HTMLElement>("[data-form]")];
    sections.forEach((section) => middle.observe(section));

    // Labels move when a font arrives; without a loop, someone has to notice.
    const moved = new ResizeObserver(() => shared.refresh());
    wrapper.querySelectorAll("ol").forEach((list) => moved.observe(list));

    const at = (event: { clientX: number; clientY: number }): Dot => {
      const box = surface.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    // Touch events instead of pointer events: they keep coming while the page
    // scrolls, so the particles answer to the same finger that scrolls.
    const touch = (event: TouchEvent) => engine?.moveFinger(at(event.touches[0]), true);
    const listen = { passive: true, signal };
    wrapper.addEventListener("touchstart", touch, listen);
    wrapper.addEventListener("touchmove", touch, listen);
    wrapper.addEventListener("touchend", () => engine?.releaseFinger(), listen);
    wrapper.addEventListener("touchcancel", () => engine?.releaseFinger(), listen);
    wrapper.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "touch") engine?.moveFinger(at(event), event.buttons > 0);
      },
      listen,
    );
    wrapper.addEventListener(
      "click",
      (event) => {
        if (!(event.target as Element).closest("a, button")) engine?.hit(at(event));
      },
      listen,
    );
    document.addEventListener("visibilitychange", refresh, { signal });
    window.addEventListener("resize", () => shared.refresh(), listen);
    window.addEventListener("scroll", () => shared.open && shared.refresh(), listen);
    surface.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        cancelAnimationFrame(frame);
      },
      { signal },
    );
    surface.addEventListener(
      "webglcontextrestored",
      () => {
        engine?.setup();
        refresh();
      },
      { signal },
    );

    // The text paints first; the particles arrive when the page is idle.
    const load = async () => {
      const { ParticleEngine: Engine } = await import("@/lib/particles/engine");
      if (signal.aborted) return;
      try {
        const phone = window.innerWidth < 768;
        const modest = (navigator.hardwareConcurrency || 8) <= 4;
        engine = new Engine(surface, phone ? (modest ? 10000 : 16000) : modest ? 16000 : 28000, still.matches);
      } catch {
        // No WebGL: the page stays as text and links, and the systems as lists.
        return;
      }
      wrapper.dataset.particles = "on";
      refresh();
      // The other shapes, one at a time, so arriving at them never stutters.
      for (const section of sections) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        if (signal.aborted) return;
        engine.prepare(section.dataset.form as FormId);
      }
    };
    const timer = window.setTimeout(load, 60);

    return () => {
      stop.abort();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      nearby.disconnect();
      middle.disconnect();
      moved.disconnect();
      shared.refresh = () => {};
      delete wrapper.dataset.particles;
    };
  }, [show]);

  const state = useMemo<StageState>(
    () => ({
      open,
      toggle: (id) => show(open === id ? null : id, false),
      offline,
      setOffline: (next) => show(open, next),
      waiting,
    }),
    [open, offline, waiting, show],
  );

  return (
    <StageContext value={state}>
      <div ref={root} data-theme="dark" className="group/stage relative bg-bg text-fg">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <canvas ref={canvas} className="sticky top-0 block h-lvh max-h-full w-full" />
        </div>
        <div className="relative touch-pan-y touch-pinch-zoom">{children}</div>
      </div>
    </StageContext>
  );
}
