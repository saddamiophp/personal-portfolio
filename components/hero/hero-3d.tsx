"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { fx } from "@/lib/flags";
import { shouldRender3D } from "@/lib/motion/eligibility";

type MeshProps = { active: boolean; onContextLost: () => void };

/**
 * Decorative 3D element (REQ-014). A static SVG is always the base layer
 * (no-JS, reduced motion, <768 px, low power, no WebGL, flag off). When
 * eligible, the R3F scene is dynamically imported (its own chunk, never in the
 * initial scripts), after idle, and layered over the image. The render loop is
 * stopped while the hero is off-screen or the tab is hidden.
 */
export function Hero3D() {
  const box = useRef<HTMLDivElement>(null);
  const [Mesh, setMesh] = useState<ComponentType<MeshProps> | null>(null);
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    if (!fx.hero3d || !shouldRender3D()) return;
    let cancelled = false;
    const load = () =>
      import("@/components/three/neural-mesh")
        .then((m) => {
          if (!cancelled) setMesh(() => m.default);
        })
        .catch(() => {});
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(load, { timeout: 3000 })
      : window.setTimeout(load, 1500);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    const io = new IntersectionObserver(([e]) =>
      setVisible(e?.isIntersecting ?? false),
    );
    if (box.current) io.observe(box.current);
    // Dropping below the width gate (resize/rotate) unmounts the canvas.
    const mq = window.matchMedia("(min-width: 768px)");
    const onMq = () => {
      if (!mq.matches) setMesh(null);
    };
    mq.addEventListener("change", onMq);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle as number);
      document.removeEventListener("visibilitychange", onVis);
      mq.removeEventListener("change", onMq);
      io.disconnect();
    };
  }, []);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-1/2 items-center justify-center opacity-70 md:flex"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        data-testid="hero-3d-fallback"
        src="/hero-mesh.svg"
        alt=""
        width={400}
        height={400}
        decoding="async"
        className="absolute h-auto w-3/4 max-w-md"
        style={Mesh ? { visibility: "hidden" } : undefined}
      />
      {Mesh ? (
        <div className="absolute inset-0">
          <Mesh
            active={visible && tabVisible}
            onContextLost={() => setMesh(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
