"use client";
import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BrainInteractionController } from "./brain-controls";
import { AtlasModel } from "./atlas/atlas-model";
import { AtlasConnections } from "./atlas/atlas-connections";
import { AtlasMicroScene } from "./atlas/atlas-micro-scene";
import type { BrainQuality } from "./brain-quality";
import type { BrainAnimation } from "./brain-hologram-material";
import type { AtlasScale, AtlasView } from "@/lib/brain-atlas/state";
export type CameraCommand = {
  type:
    | "reset"
    | "left"
    | "right"
    | "up"
    | "down"
    | "in"
    | "out"
    | "lateral"
    | "superior"
    | "posterior";
  nonce: number;
};
export type AtlasCanvasProps = {
  quality: BrainQuality;
  active: boolean;
  reducedMotion: boolean;
  playing: boolean;
  autoRotate: boolean;
  interactionEnabled: boolean;
  selected: string;
  view: AtlasView;
  network: string[];
  edges: [string, string][];
  comparison: boolean;
  scale: AtlasScale;
  synapseStep: number;
  transmitterId: string;
  transmitterColor: string;
  command: CameraCommand;
  onSelect: (id: string) => void;
  onReady: () => void;
  onFailure: () => void;
};
function Scene(props: AtlasCanvasProps) {
  const { camera, gl, invalidate, size, setDpr } = useThree();
  const controller = useRef<BrainInteractionController | null>(null);
  const content = useRef<THREE.Group>(null),
    transition = useRef(1);
  const animation = useRef<BrainAnimation>({
    time: { value: 0 },
    reveal: { value: 1 },
  });
  const ticks = useRef({
    frames: 0,
    windowFrames: 0,
    since: 0,
    fps: 0,
    dpr: props.quality.maxDpr,
  });
  useEffect(() => {
    transition.current = props.reducedMotion ? 1 : 0.94;
    invalidate();
  }, [props.scale, props.reducedMotion, invalidate]);
  const debug =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("brainDebug");
  useEffect(() => {
    const c = new BrainInteractionController(
      gl.domElement,
      camera as THREE.PerspectiveCamera,
      props.reducedMotion,
      invalidate,
      1.05,
    );
    controller.current = c;
    c.fit(1.05, size.width, size.height);
    const key = (e: KeyboardEvent) => {
      const actions: Record<string, () => void> = {
        ArrowLeft: () => c.turn(-0.16),
        ArrowRight: () => c.turn(0.16),
        ArrowUp: () => c.turn(0, -0.12),
        ArrowDown: () => c.turn(0, 0.12),
        "+": () => c.zoom(0.85),
        "=": () => c.zoom(0.85),
        "-": () => c.zoom(1.15),
        Home: () => c.reset(),
      };
      if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
      }
    };
    const lost = (e: Event) => {
      e.preventDefault();
      props.onFailure();
    };
    gl.domElement.addEventListener("keydown", key);
    gl.domElement.addEventListener("webglcontextlost", lost);
    return () => {
      c.dispose();
      controller.current = null;
      gl.domElement.removeEventListener("keydown", key);
      gl.domElement.removeEventListener("webglcontextlost", lost);
    };
  }, [camera, gl, invalidate, props.reducedMotion, props.onFailure]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    controller.current?.setEnabled(props.active && props.interactionEnabled);
  }, [props.active, props.interactionEnabled, props.reducedMotion]);
  useEffect(() => {
    controller.current?.fit(
      1.05 + props.view.separation,
      size.width,
      size.height,
    );
  }, [props.view.separation, size.width, size.height, props.reducedMotion]);
  useEffect(() => {
    controller.current?.setAutoRotate(props.autoRotate);
  }, [props.autoRotate, props.reducedMotion]);
  useEffect(() => {
    const c = controller.current;
    if (!c) return;
    const type = props.command.type;
    if (type === "reset") c.reset();
    else if (type === "in" || type === "out")
      c.zoom(type === "in" ? 0.82 : 1.2);
    else if (type === "left" || type === "right")
      c.turn(type === "left" ? -0.22 : 0.22);
    else if (type === "up" || type === "down")
      c.turn(0, type === "up" ? -0.18 : 0.18);
    else c.preset(type);
    invalidate();
  }, [props.command, invalidate]);
  useEffect(() => {
    gl.domElement.setAttribute("data-brain-active", String(props.active));
    ticks.current.since = performance.now();
    ticks.current.windowFrames = 0;
    invalidate();
    // En demand solo hay un reloj mientras la escena es visible y tiene animación.
    if (
      !props.active ||
      props.reducedMotion ||
      (!props.playing && !props.autoRotate)
    )
      return;
    const timer = setInterval(invalidate, 1000 / props.quality.idleFps);
    return () => clearInterval(timer);
  }, [
    props.active,
    props.playing,
    props.autoRotate,
    props.reducedMotion,
    props.quality.idleFps,
    gl,
    invalidate,
  ]);
  useFrame((_, delta) => {
    if (!props.active) return;
    const dt = Math.min(delta, 0.05);
    if (content.current) {
      transition.current = props.reducedMotion
        ? 1
        : THREE.MathUtils.damp(transition.current, 1, 8, dt);
      content.current.scale.setScalar(transition.current);
      if (Math.abs(transition.current - 1) > 0.001) invalidate();
    }
    if (props.playing && !props.reducedMotion)
      animation.current.time.value += dt;
    controller.current?.update(dt);
    if (controller.current?.needsFrame) invalidate();
    const m = ticks.current;
    m.frames++;
    m.windowFrames++;
    const elapsed = performance.now() - m.since;
    if (elapsed > 1500) {
      m.fps = (m.windowFrames * 1000) / elapsed;
      // Se reduce resolución solo ante carga sostenida. No se confunde reposo demand con bajo FPS.
      if (
        props.playing &&
        !props.reducedMotion &&
        m.windowFrames > 20 &&
        m.fps < props.quality.idleFps * 0.7 &&
        gl.getPixelRatio() > 1
      ) {
        m.dpr = Math.max(1, gl.getPixelRatio() - 0.25);
        setDpr(m.dpr);
      }
      m.since = performance.now();
      m.windowFrames = 0;
    }
    if (debug) {
      Object.assign(gl.domElement.dataset, {
        brainFrames: String(m.frames),
        brainFps: m.fps.toFixed(1),
        brainCamera: camera.position
          .toArray()
          .map((n) => n.toFixed(4))
          .join(","),
        brainGeometries: String(gl.info.memory.geometries),
        brainCalls: String(gl.info.render.calls),
        brainTriangles: String(gl.info.render.triangles),
        brainDpr: String(gl.getPixelRatio()),
      });
    }
  });
  return (
    <group ref={content}>
      {props.scale === "brain" ? (
        <>
          <AtlasModel
            quality={props.quality}
            animation={animation}
            reducedMotion={props.reducedMotion}
            selected={props.selected}
            view={props.view}
            network={props.network}
            comparison={props.comparison}
            onSelect={props.onSelect}
            onReady={props.onReady}
            onFailure={props.onFailure}
          />
          <AtlasConnections
            edges={props.edges}
            separation={props.view.separation}
            animation={animation}
            playing={props.playing}
            reducedMotion={props.reducedMotion}
          />
        </>
      ) : (
        <AtlasMicroScene
          scale={props.scale}
          step={props.synapseStep}
          color={props.transmitterColor}
          transmitterId={props.transmitterId}
          animation={animation}
          playing={props.playing}
          reducedMotion={props.reducedMotion}
        />
      )}
    </group>
  );
}
export function BrainCanvas(props: AtlasCanvasProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, props.quality.maxDpr]}
      camera={{ position: [3.7, 1.3, 4.4], fov: 35, near: 0.05, far: 60 }}
      gl={{
        antialias: props.quality.tier !== "low",
        alpha: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#101114");
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.localClippingEnabled = true;
        gl.domElement.tabIndex = 0;
        gl.domElement.setAttribute("role", "img");
        gl.domElement.setAttribute(
          "aria-label",
          "Atlas cerebral 3D. Flechas: girar; más y menos: ampliar; Inicio: restablecer. Selección accesible en la lista de estructuras.",
        );
        gl.domElement.dataset.brainTier = props.quality.tier;
        gl.domElement.dataset.brainModel = props.quality.modelPath;
        gl.debug.onShaderError = () => props.onFailure();
      }}
    >
      <hemisphereLight args={["#b8e3ef", "#17202c", 1.05]} />
      <directionalLight position={[4, 5, 4]} intensity={1.3} color="#d4e6ed" />
      <directionalLight
        position={[-4, 1, -3]}
        intensity={0.8}
        color="#82c7cb"
      />
      <Scene {...props} />
    </Canvas>
  );
}
