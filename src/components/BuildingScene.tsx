"use client";
/**
 * Lusion-style hero — chunky 3D cross connectors floating in dark space.
 * Colors: vivid purple · matte black · brushed light-gray · mid-gray
 * Each piece tumbles independently; mouse velocity scatters them (scudder).
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { useRef, useMemo, Suspense, MutableRefObject } from "react";
import * as THREE from "three";

const L = THREE.MathUtils.lerp;

/* ── Palette ─────────────────────────────────────────────────────────── */
const PALETTES = [
  { color: "#7B3FF2", metalness: 0.15, roughness: 0.25, emissive: "#3a10aa", emissiveIntensity: 0.18 }, // vivid purple
  { color: "#5a18d4", metalness: 0.20, roughness: 0.30, emissive: "#2a0888", emissiveIntensity: 0.12 }, // deep purple
  { color: "#0a0812", metalness: 0.05, roughness: 0.55, emissive: "#000000", emissiveIntensity: 0.0  }, // matte black
  { color: "#111020", metalness: 0.08, roughness: 0.50, emissive: "#000000", emissiveIntensity: 0.0  }, // near black
  { color: "#dcdce8", metalness: 0.65, roughness: 0.18, emissive: "#aaaacc", emissiveIntensity: 0.04 }, // light gray
  { color: "#e8e8f0", metalness: 0.70, roughness: 0.14, emissive: "#bbbbdd", emissiveIntensity: 0.04 }, // white gray
];

type VelRef = MutableRefObject<{ x: number; y: number; speed: number }>;

/* ── One cross-connector piece ──────────────────────────────────────── */
const ARM_L = 0.88;   // half-length of each arm
const ARM_R = 0.235;  // cylinder radius
const HUB_R = 0.305;  // center hub sphere radius
const CAP_T = 0.038;  // cap disc thickness

function CrossConnector({
  position, palette, rotSpeed, scale, velRef, seed,
}: {
  position: [number, number, number];
  palette: typeof PALETTES[0];
  rotSpeed: [number, number, number];
  scale: number;
  velRef: VelRef;
  seed: { x: number; y: number; z: number };
}) {
  const group   = useRef<THREE.Group>(null!);
  const scatter = useRef({ x: 0, y: 0, z: 0 });
  const basePos = useMemo(() => new THREE.Vector3(...position), [position]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const vel = velRef.current;

    // Tumble
    group.current.rotation.x += delta * rotSpeed[0];
    group.current.rotation.y += delta * rotSpeed[1];
    group.current.rotation.z += delta * rotSpeed[2];

    // Scudder from mouse velocity
    const tx = vel.x * seed.x * 1.8;
    const ty = vel.y * seed.y * 1.8;
    const tz = vel.speed * Math.abs(seed.z) * 0.9;

    scatter.current.x = L(scatter.current.x, tx, 0.12);
    scatter.current.y = L(scatter.current.y, ty, 0.12);
    scatter.current.z = L(scatter.current.z, tz, 0.09);

    // Gentle float
    const floatY = Math.sin(t * 0.35 + seed.x * 6.28) * 0.14;

    group.current.position.set(
      basePos.x + scatter.current.x,
      basePos.y + scatter.current.y + floatY,
      basePos.z + scatter.current.z,
    );
  });

  const mat = (
    <meshStandardMaterial
      color={palette.color}
      metalness={palette.metalness}
      roughness={palette.roughness}
      emissive={palette.emissive}
      emissiveIntensity={palette.emissiveIntensity}
      envMapIntensity={2.5}
    />
  );

  // Cap end-disc (darker hollow look)
  const capMat = (
    <meshStandardMaterial
      color="#050408"
      metalness={0.1}
      roughness={0.8}
    />
  );

  const arms: Array<{ pos: [number,number,number]; rot: [number,number,number] }> = [
    { pos: [ ARM_L, 0, 0], rot: [0, 0,  Math.PI / 2] },
    { pos: [-ARM_L, 0, 0], rot: [0, 0,  Math.PI / 2] },
    { pos: [0,  ARM_L, 0], rot: [0, 0, 0] },
    { pos: [0, -ARM_L, 0], rot: [0, 0, 0] },
    { pos: [0, 0,  ARM_L], rot: [Math.PI / 2, 0, 0] },
    { pos: [0, 0, -ARM_L], rot: [Math.PI / 2, 0, 0] },
  ];

  return (
    <group ref={group} scale={scale}>
      {/* Center hub */}
      <mesh>
        <sphereGeometry args={[HUB_R, 20, 20]} />
        {mat}
      </mesh>

      {/* Arms */}
      {arms.map(({ pos, rot }, i) => (
        <group key={i}>
          {/* Cylinder arm */}
          <mesh position={pos} rotation={rot}>
            <cylinderGeometry args={[ARM_R, ARM_R, ARM_L * 2, 20, 1, false]} />
            {mat}
          </mesh>
          {/* Hollow end cap — dark disc */}
          <mesh
            position={[pos[0] * 1.0, pos[1] * 1.0, pos[2] * 1.0]}
            rotation={rot}
          >
            <cylinderGeometry args={[ARM_R * 0.72, ARM_R * 0.72, CAP_T, 20]} />
            {capMat}
          </mesh>
          {/* Outer rim ring */}
          <mesh position={pos} rotation={rot}>
            <torusGeometry args={[ARM_R, ARM_R * 0.14, 10, 24]} />
            {mat}
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ── Scene ───────────────────────────────────────────────────────────── */
function Scene() {
  const groupRef  = useRef<THREE.Group>(null!);
  const mouse     = useRef({ x: 0, y: 0 });
  const smooth    = useRef({ x: 0, y: 0 });
  const velRef    = useRef({ x: 0, y: 0, speed: 0 });
  const prevMouse = useRef({ x: 0, y: 0 });
  const attached  = useRef(false);

  useFrame(({ clock }) => {
    smooth.current.x = L(smooth.current.x, mouse.current.x, 0.04);
    smooth.current.y = L(smooth.current.y, mouse.current.y, 0.04);

    // Gentle whole-group sway with mouse
    groupRef.current.rotation.y = smooth.current.x * 0.16;
    groupRef.current.rotation.x = smooth.current.y * -0.10;

    // Decay velocity
    velRef.current.x     *= 0.82;
    velRef.current.y     *= 0.82;
    velRef.current.speed *= 0.82;
  });

  useFrame(() => {
    if (attached.current) return;
    attached.current = true;
    window.addEventListener("mousemove", (e: MouseEvent) => {
      const nx =  (e.clientX / window.innerWidth  - 0.5) * 2;
      const ny = -(e.clientY / window.innerHeight - 0.5) * 2;
      const dx = nx - prevMouse.current.x;
      const dy = ny - prevMouse.current.y;
      velRef.current.x     = dx * 30;
      velRef.current.y     = dy * 30;
      velRef.current.speed = Math.sqrt(dx * dx + dy * dy) * 30;
      prevMouse.current    = { x: nx, y: ny };
      mouse.current        = { x: nx, y: ny };
    }, { passive: true });
  });

  const pieces = useMemo(() => {
    // Deterministic PRNG
    let s = 42;
    const r  = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const rs = () => r() * 2 - 1;

    return Array.from({ length: 18 }, (_, i) => {
      // Distribute in a loose sphere, denser toward center
      const theta = r() * Math.PI * 2;
      const phi   = Math.acos(rs());
      const rad   = 1.8 + r() * 2.8;
      const x = rad * Math.sin(phi) * Math.cos(theta);
      const y = rad * Math.sin(phi) * Math.sin(theta) * 0.75;
      const z = rad * Math.cos(phi) * 0.55;

      const pIdx = Math.floor(r() * PALETTES.length);

      return {
        key: i,
        position: [x, y, z] as [number, number, number],
        palette: PALETTES[pIdx],
        rotSpeed: [rs() * 0.38, rs() * 0.44, rs() * 0.22] as [number, number, number],
        scale: 0.62 + r() * 0.58,
        seed: { x: rs(), y: rs(), z: rs() },
      };
    });
  }, []);

  return (
    <group ref={groupRef}>
      {pieces.map(p => (
        <CrossConnector key={p.key} position={p.position} palette={p.palette} rotSpeed={p.rotSpeed} scale={p.scale} seed={p.seed} velRef={velRef} />
      ))}
    </group>
  );
}

/* ── Camera ──────────────────────────────────────────────────────────── */
function Camera() {
  const { camera } = useThree();
  const mouse  = useRef({ x: 0, y: 0 });
  const smooth = useRef({ x: 0, y: 0 });

  useFrame(({ clock }) => {
    smooth.current.x = L(smooth.current.x, mouse.current.x, 0.06);
    smooth.current.y = L(smooth.current.y, mouse.current.y, 0.06);
    const t = clock.elapsedTime;
    camera.position.x = smooth.current.x * 2.8 + Math.sin(t * 0.10) * 0.8;
    camera.position.y = smooth.current.y * 1.8 + Math.sin(t * 0.07) * 0.4 + 0.3;
    camera.position.z = 10 + Math.cos(t * 0.10) * 0.5;
    camera.lookAt(0, 0, 0);
  });

  const attached = useRef(false);
  useFrame(() => {
    if (attached.current) return;
    attached.current = true;
    window.addEventListener("mousemove", (e: MouseEvent) => {
      mouse.current.x =  (e.clientX / window.innerWidth  - 0.5) * 2;
      mouse.current.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  });

  return null;
}

/* ── Post-processing ─────────────────────────────────────────────────── */
function Effects() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom intensity={1.1} luminanceThreshold={0.55} luminanceSmoothing={0.85} mipmapBlur />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={new THREE.Vector2(0.0010, 0.0010)}
        radialModulation={false}
        modulationOffset={0}
      />
      <Vignette offset={0.22} darkness={0.72} blendFunction={BlendFunction.NORMAL} />
    </EffectComposer>
  );
}

/* ── Export ──────────────────────────────────────────────────────────── */
export default function BuildingScene() {
  return (
    <Canvas
      camera={{ position: [0, 0.3, 10], fov: 65 }}
      shadows
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
      dpr={[1, 2]}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <Camera />

      <color attach="background" args={["#060410"]} />
      <fog attach="fog" args={["#06040f", 18, 32]} />

      {/* Ambient */}
      <ambientLight intensity={0.12} color="#9b6fff" />

      {/* Main key — top-right warm */}
      <directionalLight position={[7, 10, 5]} intensity={4.5} color="#f5eeff" castShadow shadow-mapSize={[2048, 2048]} />

      {/* Purple rim — left */}
      <directionalLight position={[-9, 3, 2]} intensity={2.2} color="#8833ff" />

      {/* Cool back fill */}
      <directionalLight position={[2, -5, -7]} intensity={1.1} color="#4422bb" />

      {/* Close glow — gives that Lusion near-glow on front faces */}
      <pointLight position={[0, 1, 7]} intensity={2.0} color="#c89fff" distance={20} decay={2} />
      <pointLight position={[-4, -3, 4]} intensity={1.0} color="#6633ff" distance={16} decay={2} />

      <Suspense fallback={null}>
        <Environment preset="night" />
        <Scene />
        <Effects />
      </Suspense>
    </Canvas>
  );
}
