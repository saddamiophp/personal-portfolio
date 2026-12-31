"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const POINTS = 90;
const LINK_DIST = 0.85;

function buildMesh() {
  // Deterministic pseudo-random so the shape is stable between mounts.
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pos: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const u = rnd() * 2 - 1;
    const t = rnd() * Math.PI * 2;
    const r = 1.4 * Math.cbrt(rnd());
    const q = Math.sqrt(1 - u * u);
    pos.push(r * q * Math.cos(t), r * u, r * q * Math.sin(t));
  }
  const lines: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    for (let j = i + 1; j < POINTS; j++) {
      const dx = pos[i * 3]! - pos[j * 3]!;
      const dy = pos[i * 3 + 1]! - pos[j * 3 + 1]!;
      const dz = pos[i * 3 + 2]! - pos[j * 3 + 2]!;
      if (dx * dx + dy * dy + dz * dz < LINK_DIST * LINK_DIST) {
        lines.push(
          pos[i * 3]!,
          pos[i * 3 + 1]!,
          pos[i * 3 + 2]!,
          pos[j * 3]!,
          pos[j * 3 + 1]!,
          pos[j * 3 + 2]!,
        );
      }
    }
  }
  const pts = new THREE.BufferGeometry();
  pts.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const seg = new THREE.BufferGeometry();
  seg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  return { pts, seg };
}

function Mesh() {
  const group = useRef<THREE.Group>(null);
  const { pts, seg } = useMemo(() => buildMesh(), []);
  useEffect(
    () => () => {
      pts.dispose();
      seg.dispose();
    },
    [pts, seg],
  );
  useFrame((_, dt) => {
    if (group.current) {
      group.current.rotation.y += dt * 0.08;
      group.current.rotation.x += dt * 0.02;
    }
  });
  return (
    <group ref={group}>
      <points geometry={pts}>
        <pointsMaterial
          color="#22d3ee" // allow-hex: WebGL material colour, mirrors --color-cyan
          size={0.045}
          sizeAttenuation
          transparent
          opacity={0.9}
        />
      </points>
      <lineSegments geometry={seg}>
        <lineBasicMaterial
          color="#8b5cf6" // allow-hex: WebGL material colour, mirrors --color-violet
          transparent
          opacity={0.28}
        />
      </lineSegments>
    </group>
  );
}

/**
 * Decorative neural mesh. `active=false` sets frameloop "never": the render
 * loop (rAF) fully stops while the hero is off-screen or the tab is hidden.
 */
export default function NeuralMesh({
  active,
  onContextLost,
}: {
  active: boolean;
  onContextLost: () => void;
}) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 4], fov: 50 }}
      gl={{ antialias: false, powerPreference: "low-power", alpha: true }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost();
        });
      }}
      aria-hidden="true"
    >
      <Mesh />
    </Canvas>
  );
}
