"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { selectedPoint } from "@/lib/brain-atlas/state";
import type { BrainAnimationRef } from "../brain-hologram-material";
export function AtlasConnections({
  edges,
  separation,
  animation,
  playing,
  reducedMotion,
}: {
  edges: [string, string][];
  separation: number;
  animation: BrainAnimationRef;
  playing: boolean;
  reducedMotion: boolean;
}) {
  const pulses = useRef<THREE.InstancedMesh>(null);
  const resources = useMemo(() => {
    const curves: THREE.QuadraticBezierCurve3[] = [],
      points: number[] = [];
    for (const [a, b] of edges) {
      const start = selectedPoint(a, separation),
        end = selectedPoint(b, separation);
      if (!start || !end) continue;
      const v1 = new THREE.Vector3(...start),
        v2 = new THREE.Vector3(...end),
        middle = v1.clone().lerp(v2, 0.5);
      middle.y += 0.2;
      const c = new THREE.QuadraticBezierCurve3(v1, middle, v2);
      curves.push(c);
      const samples = c.getPoints(28);
      for (let i = 0; i < samples.length - 1; i++)
        points.push(...samples[i].toArray(), ...samples[i + 1].toArray());
    }
    return {
      curves,
      geometry: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(points, 3),
      ),
      dot: new THREE.SphereGeometry(0.018, 6, 4),
      line: new THREE.LineBasicMaterial({
        color: "#f4b827",
        transparent: true,
        opacity: 0.7,
        depthTest: false,
      }),
      material: new THREE.MeshBasicMaterial({
        color: "#fff0b3",
        depthTest: false,
      }),
      matrix: new THREE.Matrix4(),
    };
  }, [edges, separation]);
  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.dot.dispose();
      resources.line.dispose();
      resources.material.dispose();
    },
    [resources],
  );
  useFrame(() => {
    if (!pulses.current) return;
    for (let i = 0; i < resources.curves.length; i++) {
      const t =
        reducedMotion || !playing
          ? 0.5
          : (animation.current.time.value * 0.2 + i * 0.13) % 1;
      const p = resources.curves[i].getPoint(t);
      resources.matrix.makeTranslation(p.x, p.y, p.z);
      pulses.current.setMatrixAt(i, resources.matrix);
    }
    pulses.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <lineSegments geometry={resources.geometry} material={resources.line} />
      {resources.curves.length > 0 && (
        <instancedMesh
          ref={pulses}
          args={[resources.dot, resources.material, resources.curves.length]}
          frustumCulled={false}
        />
      )}
    </group>
  );
}
