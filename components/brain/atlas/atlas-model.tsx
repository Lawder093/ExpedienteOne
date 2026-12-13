"use client";
import { useEffect, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import {
  applyBrainHologram,
  type BrainAnimationRef,
} from "../brain-hologram-material";
import { STRUCTURE_BY_ID, structureIds } from "@/lib/brain-atlas/structures";
import { SLICE_NORMALS, type AtlasView } from "@/lib/brain-atlas/state";
import { disposeAtlas } from "@/lib/brain-atlas/resources";
import type { BrainQuality } from "../brain-quality";

/** Una sola carga por montaje: la geometría pertenece a esta instancia, nunca a un caché global. */
export function AtlasModel({
  quality,
  animation,
  reducedMotion,
  selected,
  view,
  network,
  comparison,
  onSelect,
  onReady,
  onFailure,
}: {
  quality: BrainQuality;
  animation: BrainAnimationRef;
  reducedMotion: boolean;
  selected: string;
  view: AtlasView;
  network: string[];
  comparison: boolean;
  onSelect: (id: string) => void;
  onReady: () => void;
  onFailure: () => void;
}) {
  const [scene, setScene] = useState<THREE.Group | null>(null);
  const invalidate = useThree((s) => s.invalidate),
    gl = useThree((s) => s.gl);
  const press = useRef<[number, number] | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    let alive = true,
      timedOut = false,
      loaded: THREE.Group | null = null;
    const timeout = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, 25000);
    const decoder = new DRACOLoader()
      .setDecoderPath("/draco/")
      .setWorkerLimit(1);
    const loader = new GLTFLoader().setDRACOLoader(decoder);
    void (async () => {
      try {
        const response = await fetch(quality.modelPath, {
          signal: abort.signal,
        });
        if (!response.ok) throw Error("atlas-load");
        const result = await loader.parseAsync(
          await response.arrayBuffer(),
          "/models/",
        );
        loaded = result.scene;
        if (!alive) {
          disposeAtlas(loaded);
          loaded = null;
          return;
        }
        const oldMaterials = new Set<THREE.Material>();
        loaded.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          for (const old of Array.isArray(o.material)
            ? o.material
            : [o.material])
            oldMaterials.add(old);
          const id = String(o.userData.structureId);
          if (
            !STRUCTURE_BY_ID[id] ||
            !["left", "right", "midline"].includes(o.userData.hemisphere)
          )
            throw Error("Invalid atlas metadata");
          const color = STRUCTURE_BY_ID[id]?.color || "#83b9c2";
          const material = new THREE.MeshPhysicalMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.12,
            metalness: 0,
            roughness: 0.65,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          material.forceSinglePass = true;
          applyBrainHologram(material, animation.current, reducedMotion);
          o.material = material;
          o.userData.originalPosition = o.position.clone();
          o.renderOrder = STRUCTURE_BY_ID[id]?.category === "cortex" ? 1 : 2;
        });
        oldMaterials.forEach((m) => m.dispose());
        setScene(loaded);
        onReady();
        invalidate();
      } catch {
        if (alive && (timedOut || !abort.signal.aborted)) onFailure();
      } finally {
        clearTimeout(timeout);
        decoder.dispose();
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timeout);
      abort.abort();
      decoder.dispose();
      if (loaded) disposeAtlas(loaded);
    };
    // Selección y cortes no vuelven a descargar el GLB.
  }, [quality.modelPath, animation, invalidate, onReady, onFailure]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!scene) return;
    const selectedIds = structureIds(selected),
      lit = new Set(network.flatMap(structureIds));
    const planes =
      view.slice === "none"
        ? []
        : [
            new THREE.Plane(
              new THREE.Vector3(...SLICE_NORMALS[view.slice]),
              -view.sliceOffset,
            ),
          ];
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const id = String(o.userData.structureId),
        s = STRUCTURE_BY_ID[id],
        material = o.material as THREE.MeshPhysicalMaterial;
      const inSelection = selectedIds.includes(id),
        inNetwork = lit.has(id),
        highlight = network.length ? inNetwork : inSelection;
      const cortex = s?.category === "cortex",
        isDeepSelection = STRUCTURE_BY_ID[selected]?.category !== "cortex";
      o.visible =
        (view.hemisphere === "both" ||
          o.userData.hemisphere === "midline" ||
          o.userData.hemisphere === view.hemisphere) &&
        (!view.isolate || highlight) &&
        (view.layer === "all" ||
          s?.category === view.layer ||
          (view.layer === "deep" && s?.category === "hindbrain"));
      material.opacity = highlight
        ? Math.min(1, view.opacity + 0.2)
        : view.opacity * (isDeepSelection && cortex ? 0.09 : 0.2);
      // No deformamos tejido: el modo de alteraciones solo cambia el resaltado, no genera lesiones ficticias.
      const displayColor =
        highlight && comparison ? "#f4b827" : s?.color || "#84bfc5";
      material.color.set(displayColor).multiplyScalar(highlight ? 0.6 : 0.36);
      material.emissive.set(displayColor).multiplyScalar(0.35);
      material.emissiveIntensity = highlight ? 0.1 : 0.02;
      const uniforms = material.userData.hologramUniforms;
      if (uniforms?.uHologramColor)
        uniforms.uHologramColor.value
          .set(displayColor)
          .lerp(new THREE.Color("#7fcbd1"), 0.35)
          .multiplyScalar(highlight ? 0.8 : 0.35);
      material.clippingPlanes = planes;
      material.needsUpdate = true;
      applyBrainHologram(material, animation.current, reducedMotion);
      const side = o.userData.hemisphere;
      o.position.copy(o.userData.originalPosition);
      o.position.x +=
        side === "left"
          ? view.separation
          : side === "right"
            ? -view.separation
            : 0;
    });
    if (new URLSearchParams(window.location.search).has("brainDebug")) {
      const surfaces: {
        id: string;
        side: string;
        visible: boolean;
        x: number;
        opacity: number;
        planes: { normal: number[]; constant: number }[];
      }[] = [];
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const m = o.material as THREE.MeshPhysicalMaterial;
          surfaces.push({
            id: String(o.userData.structureId),
            side: String(o.userData.hemisphere),
            visible: o.visible,
            x: o.position.x,
            opacity: m.opacity,
            planes: (m.clippingPlanes || []).map((p) => ({
              normal: p.normal.toArray(),
              constant: p.constant,
            })),
          });
        }
      });
      gl.domElement.setAttribute("data-brain-surfaces", JSON.stringify(surfaces));
      gl.domElement.setAttribute("data-brain-selection", selected);
    }
    invalidate();
  }, [
    scene,
    selected,
    view,
    network,
    comparison,
    reducedMotion,
    animation,
    invalidate,
    gl,
  ]);
  return scene ? (
    <primitive
      object={scene}
      dispose={null}
      onPointerDown={(e: { clientX: number; clientY: number }) => {
        press.current = [e.clientX, e.clientY];
      }}
      onPointerUp={(e: {
        clientX: number;
        clientY: number;
        object: THREE.Object3D;
        point: THREE.Vector3;
        stopPropagation: () => void;
      }) => {
        if (
          !press.current ||
          Math.hypot(
            e.clientX - press.current[0],
            e.clientY - press.current[1],
          ) > 5
        )
          return;
        const mesh = e.object as THREE.Mesh,
          material = mesh.material as THREE.MeshPhysicalMaterial;
        if (
          material.opacity < 0.12 ||
          material.clippingPlanes?.some((p) => p.distanceToPoint(e.point) < 0)
        )
          return;
        const id = mesh.userData.structureId;
        if (STRUCTURE_BY_ID[id]) {
          e.stopPropagation();
          onSelect(id);
        }
      }}
    />
  ) : null;
}
