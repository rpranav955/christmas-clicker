import { useMemo, useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { builder, glow } from "./models";
import { helperKeys, type Helper } from "../game/config";
import { tapPhase, useGame } from "../game/store";

const spots: Record<Helper, [number, number, number]> = {
  snowman: [-2.18, 0, 0.17],
  penguin: [-1.36, 0, 1.19],
  reindeer: [2.08, 0, 0.46],
};
const navy = "#16203b",
  ice = "#fbffff",
  red = "#ed153e",
  gold = "#ffb72b",
  brown = "#753524";
function character(kind: Helper) {
  const { add, finish } = builder();
  function ball(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
  ) {
    add("ball", c, [x, y, z], [w, h, d]);
  }
  function eyes(y: number, z: number) {
    for (const side of [-1, 1]) {
      const x = side * 0.119;
      ball(navy, x, y, z, 0.046, 0.057, 0.037);
      ball(ice, x - 0.009, y + 0.017, z + 0.03, 0.014);
      ball("#ff9390", side * 0.18, y - 0.084, z - 0.039, 0.047, 0.026, 0.024);
    }
  }
  if (kind === "snowman") {
    ball(ice, 0, 0.4, 0, 0.49, 0.49, 0.46);
    ball(ice, 0, 1, 0, 0.38, 0.37, 0.38);
    eyes(1.05, 0.331);
    add(
      "cone",
      "#ff7619",
      [0, 0.983, 0.457],
      [0.067, 0.28, 0.067],
      [1.51, 0, 0],
    );
    for (const i of [-2, -1, 0, 1, 2])
      ball(
        navy,
        i * 0.048,
        0.887 + 0.007 * i * i,
        0.338 - 0.005 * i * i,
        0.015,
      );
    for (const y of [0.3, 0.49, 0.65])
      ball(navy, 0, y, y === 0.65 ? 0.39 : 0.44, 0.044);
    add("log", navy, [0, 1.307, 0], [0.43, 0.067, 0.43]);
    add("log", navy, [0, 1.48, 0], [0.29, 0.34, 0.29]);
    add("log", red, [0, 1.395, 0], [0.3, 0.095, 0.3]);
    ball(gold, 0.17, 1.405, 0.25, 0.062);
    for (const side of [-1, 1]) {
      add(
        "log",
        brown,
        [side * 0.5, 0.657, 0],
        [0.029, 0.52, 0.029],
        [0, 0, -side * 0.94],
      );
      ball(red, side * 0.704, 0.83, 0, 0.107, 0.14, 0.11);
      ball(red, side * 0.61, 0.83, 0.06, 0.057);
    }
    ball(red, 0, 0.777, 0, 0.41, 0.099, 0.39);
    add("box", red, [-0.215, 0.62, 0.36], [0.129, 0.37, 0.075], [0, 0, -0.25]);
    add("box", gold, [-0.25, 0.5, 0.36], [0.136, 0.049, 0.083], [0, 0, -0.25]);
  } else if (kind === "penguin") {
    ball(navy, 0, 0.46, 0, 0.39, 0.46, 0.34);
    ball(ice, 0, 0.435, 0.117, 0.326, 0.377, 0.271);
    ball(navy, 0, 0.84, 0, 0.384, 0.36, 0.342);
    for (const side of [-1, 1]) {
      ball(ice, side * 0.119, 0.813, 0.21, 0.19, 0.219, 0.153);
      ball(gold, side * 0.17, 0.08, 0.105, 0.159, 0.084, 0.216);
      add(
        "ball",
        navy,
        [side * 0.377, 0.537, 0],
        [0.104, 0.27, 0.119],
        [0, 0, side * 0.53],
      );
    }
    eyes(0.85, 0.35);
    ball("#ff8b15", 0, 0.765, 0.371, 0.089, 0.056, 0.103);
    add("cone", red, [0.075, 1.244, 0], [0.369, 0.49, 0.34], [0, 0, -0.34]);
    ball(ice, 0.166, 1.47, 0, 0.105);
    ball(ice, 0, 1.081, 0, 0.417, 0.101, 0.374);
    ball("#0fae9a", 0, 0.611, 0, 0.375, 0.073, 0.351);
  } else {
    const fur = "#ca6e34";
    for (const side of [-1, 1]) {
      for (const z of [-0.34, 0.126]) {
        const x = side * 0.18;
        add("log", fur, [x, 0.286, z], [0.077, 0.51, 0.077]);
        add("log", brown, [x, 0.075, z], [0.09, 0.145, 0.09]);
      }
      add(
        "ball",
        fur,
        [side * 0.372, 1.265, 0.157],
        [0.113, 0.217, 0.088],
        [0, 0, -side * 1.02],
      );
      add(
        "ball",
        "#ffb97d",
        [side * 0.388, 1.27, 0.201],
        [0.068, 0.156, 0.065],
        [0, 0, -side * 1.02],
      );
      add(
        "log",
        brown,
        [side * 0.234, 1.55, 0.118],
        [0.046, 0.54, 0.046],
        [0, 0, -side * 0.29],
      );
      add(
        "log",
        brown,
        [side * 0.349, 1.577, 0.118],
        [0.039, 0.289, 0.039],
        [0, 0, -side * 0.96],
      );
      ball(brown, side * 0.312, 1.803, 0.118, 0.048);
      ball(brown, side * 0.465, 1.66, 0.118, 0.04);
    }
    ball(fur, 0, 0.603, -0.156, 0.375, 0.338, 0.552);
    ball(ice, 0, 0.754, -0.656, 0.123);
    ball(fur, 0, 0.85, 0.174, 0.264, 0.359, 0.269);
    ball(red, 0, 0.836, 0.187, 0.328, 0.107, 0.298);
    ball(gold, 0, 0.778, 0.479, 0.082);
    ball(fur, 0, 1.181, 0.209, 0.395, 0.375, 0.345);
    eyes(1.216, 0.525);
    ball("#ffdaa3", 0, 1.058, 0.522, 0.243, 0.15, 0.149);
    ball("#fa0d29", 0, 1.127, 0.67, 0.107);
    ball(ice, -0.03, 1.17, 0.754, 0.022);
  }
  return finish();
}

function Companion({ kind }: { kind: Helper }) {
  const body = useMemo(() => character(kind), [kind]);
  useEffect(
    () => () =>
      body.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      }),
    [body],
  );
  const light = useRef<T.Sprite>(null!);
  const side = Math.sign(spots[kind][0]);
  const size = kind === "penguin" ? 0.69 : 0.94;
  useFrame(() => {
    const phase = tapPhase(kind);
    const swing = Math.sin(Math.PI * phase);
    body.rotation.z = side * 0.106 * (1 - swing);
    body.position.y = kind === "penguin" ? swing * 0.116 : 0;
    body.scale.set(size, size * (0.945 + 0.055 * swing), size);
    const travel = phase * phase;
    light.current.position.set(
      -side * (0.41 + travel * 0.66),
      0.84 + travel * 0.56,
      0.02 - travel * spots[kind][2] * 0.48,
    );
    light.current.scale.setScalar(0.18 + 0.21 * travel);
    light.current.material.opacity = swing;
  });
  return (
    <group position={spots[kind]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.019, 0]}>
        <planeGeometry args={[1.48, 1.04]} />
        <meshBasicMaterial
          map={glow}
          transparent
          opacity={0.69}
          depthWrite={false}
          color="#334677"
        />
      </mesh>
      <group rotation={[0, -side * 0.46, 0]}>
        <primitive object={body} />
      </group>
      <sprite ref={light}>
        <spriteMaterial
          map={glow}
          transparent
          depthWrite={false}
          color="#ffdc66"
          blending={T.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}
function Slot({ kind }: { kind: Helper }) {
  const owned = useGame((s) => s[kind]);
  return owned ? <Companion kind={kind} /> : null;
}
export function Helpers() {
  return (
    <>
      {helperKeys.map((kind) => (
        <Slot key={kind} kind={kind} />
      ))}
    </>
  );
}
