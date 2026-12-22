import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import gsap from "gsap";
import { useGame, collect } from "../game/store";
import { graphicsPresets } from "../game/config";
import { chime } from "../game/audio";
import { Helpers } from "./Helpers";
import { WinterSky } from "./WinterSky";
import { tree } from "./tree";
import { random, village, glow } from "./models";

function burst(x: number, y: number) {
  const amount = collect();
  chime();
  for (let i = 0; i < 6; i++) {
    const e = document.createElement("span");
    e.className = i ? "spark" : "reward";
    e.textContent = i ? "✦" : `+${amount} ❄`;
    document.body.append(e);
    const a = i * 2.4;
    gsap.fromTo(
      e,
      { left: x, top: y, xPercent: -50, yPercent: -50, scale: 0.6 },
      {
        x: i ? Math.sin(a) * 41 : 0,
        y: i ? Math.cos(a) * 65 : -105,
        scale: 1.1,
        opacity: 0,
        duration: i ? 0.56 : 1,
        ease: "power1.out",
        onComplete: () => e.remove(),
      },
    );
  }
}
function Fir() {
  const growth = useGame((s) => s.growth);
  const signature = useGame((s) =>
    [s.growth, s.red, s.lights, s.candy, s.star].join(),
  );
  const model = useMemo(() => tree(useGame.getState()), [signature]);
  const ref = useRef<T.Group>(null!);
  useEffect(
    () => () =>
      model.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        else if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      }),
    [model],
  );
  return (
    <group scale={0.91 + growth * 0.026}>
      <group
        ref={ref}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
        onClick={(e) => {
          if (e.delta > 5) return;
          e.stopPropagation();
          burst(e.clientX, e.clientY);
          gsap.to(ref.current.scale, {
            y: 0.984,
            duration: 0.075,
            ease: "sine.out",
            overwrite: true,
            onComplete() {
              if (ref.current)
                gsap.to(ref.current.scale, {
                  y: 1,
                  duration: 0.145,
                  ease: "sine.inOut",
                  overwrite: true,
                });
            },
          });
        }}
      >
        <primitive object={model} />
      </group>
    </group>
  );
}
function Snow({ count }: { count: number }) {
  const ref = useRef<T.Points>(null!);
  const positions = useMemo(() => {
    const rng = random(17);
    return Float32Array.from({ length: count * 3 }, (_, i) =>
      i % 3 === 1 ? rng() * 12 : rng() * 24 - 12,
    );
  }, [count]);
  useFrame(({ clock }, dt) => {
    const p = ref.current.geometry.attributes.position;
    for (let i = 1; i < positions.length; i += 3) {
      positions[i] -= Math.min(dt, 0.06) * (0.34 + (i % 7) * 0.055);
      if (positions[i] < 0) positions[i] = 12;
    }
    p.needsUpdate = true;
    ref.current.position.x = Math.sin(clock.elapsedTime * 0.36) * 0.48;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="white"
        map={glow}
        size={0.094}
        transparent
        opacity={0.94}
        depthWrite={false}
      />
    </points>
  );
}
function FenceLights() {
  const growth = useGame((s) => s.growth);
  return (
    <>
      {[-1, 1].flatMap((side) =>
        Array.from({ length: growth * 2 }, (_, i) => {
          const t = i / 4;
          return (
            <sprite
              key={side * (i + 1)}
              position={[
                side * (2.35 + t * 0.94),
                0.59 - 0.11 * Math.abs(Math.sin(t * Math.PI)),
                -1.22 + t * 0.48,
              ]}
              scale={0.26}
            >
              <spriteMaterial
                map={glow}
                color={["#ff4153", "#ffdf66", "#37ffaf"][i % 3]}
                transparent
                depthWrite={false}
                blending={T.AdditiveBlending}
              />
            </sprite>
          );
        }),
      )}
    </>
  );
}

function Landscape() {
  const scene = useMemo(village, []);
  const quality = useGame((s) => graphicsPresets[s.graphics]);
  const size = useThree((s) => s.size);
  const hasHelpers = useGame((s) =>
    Boolean(s.snowman || s.penguin || s.reindeer),
  );
  const aspect = size.width / size.height;
  // Fit the companions at the starting camera distance on narrow phones.
  const fit = T.MathUtils.radToDeg(2 * Math.atan(3.08 / (9 * aspect)));
  const fov = Math.max(
    40,
    Math.min(65, 24 / aspect),
    hasHelpers ? Math.min(84, fit) : 0,
  );
  const camera = useThree((s) => s.camera) as T.PerspectiveCamera;
  useEffect(() => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }, [camera, fov]);
  return (
    <>
      <fog attach="fog" args={["#607cbb", 7, 44]} />
      <hemisphereLight args={["#e5eeff", "#9489c9", 1.52]} />
      <directionalLight
        position={[-6, 8, 4]}
        intensity={1.96}
        color="#ffedd9"
      />
      <directionalLight position={[4, 3, -4]} color="#86bbff" intensity={2} />
      {quality.lanternLighting &&
        [-1, 1].map((s) => (
          <pointLight
            key={s}
            position={[s * 3.45, 1.6, 1.48]}
            color="#ff9a36"
            intensity={9}
            distance={4}
          />
        ))}
      <primitive object={scene} />
      <Fir />
      <Helpers />
      <FenceLights />

      <OrbitControls
        target={[0, 1.87, 0]}
        enablePan={false}
        minDistance={7}
        maxDistance={13}
        minPolarAngle={1.17}
        maxPolarAngle={1.52}
        rotateSpeed={0.48}
        enableDamping
      />
    </>
  );
}
export function World() {
  const snow = useGame((s) => s.snow);
  const quality = useGame((s) => graphicsPresets[s.graphics]);
  return (
    <div className="absolute inset-0 sky">
      <span className="loading">Lighting the village…</span>
      <Canvas
        dpr={quality.resolution}
        camera={{ position: [0, 3.08, 10], fov: 40 }}
        gl={{
          antialias: navigator.hardwareConcurrency > 4,
          alpha: true,
          toneMapping: T.NoToneMapping,
        }}
      >
        <WinterSky />
        <Landscape />
        {snow && <Snow key={quality.flakes} count={quality.flakes} />}
      </Canvas>
    </div>
  );
}
