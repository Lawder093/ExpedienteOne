"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BrainAnimationRef } from "../brain-hologram-material";
/** Esquemas propios, no microscopía ni reconstrucción de una neurona particular. */
export function AtlasMicroScene({
  scale,
  step,
  color,
  transmitterId,
  animation,
  playing,
  reducedMotion,
}: {
  scale: "neuron" | "synapse";
  step: number;
  color: string;
  transmitterId: string;
  animation: BrainAnimationRef;
  playing: boolean;
  reducedMotion: boolean;
}) {
  const dots = useRef<THREE.InstancedMesh>(null);
  const r = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4,
        base = new THREE.Vector3(
          Math.cos(angle) * 0.18,
          Math.sin(angle) * 0.18,
          0,
        ),
        end = new THREE.Vector3(
          Math.cos(angle) * 0.7,
          Math.sin(angle) * 0.7,
          Math.sin(i) * 0.22,
        );
      points.push(...base.toArray(), ...end.toArray());
      for (const sign of [-1, 1])
        points.push(
          ...end.toArray(),
          end.x + Math.cos(angle + sign * 0.6) * 0.27,
          end.y + Math.sin(angle + sign * 0.6) * 0.27,
          end.z + 0.12 * sign,
        );
    }
    return {
      geometry: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(points, 3),
      ),
      line: new THREE.LineBasicMaterial({ color: "#8cd3cb" }),
      matrix: new THREE.Matrix4(),
    };
  }, []);
  useEffect(
    () => () => {
      r.geometry.dispose();
      r.line.dispose();
    },
    [r],
  );
  useFrame(() => {
    if (!dots.current) return;
    for (let i = 0; i < 18; i++) {
      const progress =
        reducedMotion || !playing
          ? 0.5
          : (animation.current.time.value * 0.25 + i / 18) % 1;
      let x =
        scale === "neuron" ? -0.95 + progress * 1.9 : ((i % 6) - 2.5) * 0.14;
      let y =
        scale === "neuron"
          ? 0
          : step === 0
            ? 0.45 + Math.sin(i) * 0.04
            : step === 1
              ? 0.42 - progress * 0.75
              : step === 2
                ? -0.32
                : -0.2 + progress * 0.7;
      let particleScale = 1;
      if (scale === "synapse" && step === 3) {
        if (
          transmitterId === "acetylcholine" ||
          transmitterId === "endorphins"
        ) {
          x += (i % 2 ? 1 : -1) * progress * 0.5;
          particleScale = Math.max(0.05, 1 - progress);
        } else if (transmitterId === "glutamate") {
          x += progress * 0.8;
          y = -0.2 + progress * 0.35;
        }
      }
      const z = scale === "neuron" ? 0 : Math.sin(i * 3) * 0.14;
      r.matrix.makeScale(particleScale, particleScale, particleScale);
      r.matrix.setPosition(x, y, z);
      dots.current.setMatrixAt(i, r.matrix);
    }
    dots.current.instanceMatrix.needsUpdate = true;
  });
  return scale === "neuron" ? (
    <group>
      <mesh>
        <sphereGeometry args={[0.2, 28, 20]} />
        <meshStandardMaterial
          color="#7ebfbd"
          emissive="#214b54"
          roughness={0.6}
        />
      </mesh>
      <lineSegments geometry={r.geometry} material={r.line} />
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.65, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 1, 10]} />
        <meshStandardMaterial color="#7ebfbd" />
      </mesh>
      <instancedMesh ref={dots} args={[undefined, undefined, 18]}>
        <sphereGeometry args={[0.02, 6, 4]} />
        <meshBasicMaterial color={color} />
      </instancedMesh>
    </group>
  ) : (
    <group>
      <mesh position={[0, 0.67, 0]} scale={[1, 0.6, 0.65]}>
        <sphereGeometry args={[0.68, 32, 20]} />
        <meshStandardMaterial
          color="#5b919f"
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -0.59, 0]} scale={[1, 0.28, 0.65]}>
        <sphereGeometry args={[0.78, 32, 20]} />
        <meshStandardMaterial color="#9c91b8" transparent opacity={0.8} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[(i - 3) * 0.18, -0.33, 0]}>
          <torusGeometry args={[0.055, 0.018, 6, 12]} />
          <meshBasicMaterial color={step === 2 ? color : "#c4c7d5"} />
        </mesh>
      ))}
      <instancedMesh ref={dots} args={[undefined, undefined, 18]}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={color} />
      </instancedMesh>
    </group>
  );
}
