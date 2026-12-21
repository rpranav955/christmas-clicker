import * as T from "three";
import { builder } from "./models.ts";
import type { Save } from "../game/config";

function skirt(radius: number, height: number, color: string, snow: boolean) {
  const points: number[] = [];
  const ring = (i: number, f: number) => {
    const a = (i * Math.PI) / 12,
      r = radius * f * (i % 2 ? 0.84 : 1);
    return [
      r * Math.sin(a),
      height * (1 - f) + (i % 2 ? 0.14 : 0) * f,
      r * Math.cos(a),
    ];
  };
  for (let i = 0; i < 24; i++) {
    const a = ring(i, 1),
      b = ring(i + 1, 1);
    points.push(...a, ...b, 0, height, 0, ...b, ...a, 0, -0.05, 0);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, flatShading: true }),
  );
  mesh.position.y = snow ? 0.22 : 0;
  return mesh;
}
// Each slot is a [tier index from 0 to 3, angle in radians] pair. New purchases
// fill a free branch without moving previously placed ornaments.
const slots = {
  red: [
    [1, -0.46],
    [2, 0.68],
    [0, 0.28],
    [3, -0.68],
    [0, -0.85],
    [1, 1.05],
    [2, -1.12],
    [1, 2.45],
    [0, -2.35],
    [3, 2.8],
  ],
  candy: [
    [2, -0.45],
    [0, 0.05],
    [1, -1.12],
    [0, -0.32],
    [3, 0.7],
    [2, 2.35],
    [1, -2.35],
    [0, 2.25],
  ],
  lights: [
    [2, 0.08],
    [1, 0.27],
    [0, -1.57],
    [3, 0.03],
    [0, 1.32],
    [2, -2.45],
  ],
};

export function tree({ growth, red, candy, lights, star }: Save) {
  const { add, finish, light, origin } = builder(),
    body = new T.Group();
  add("log", "#854333", [0, 0.43, 0], [0.22, 0.86, 0.22]);
  const rows = 4 + Math.floor(growth / 3);
  let tip = 0;
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1),
      y = 0.48 + 1.89 * t,
      r = 1.32 - 0.75 * t,
      h = 1.64 - 0.54 * t;
    const layer = new T.Group();
    layer.position.y = y;
    layer.rotation.y = j * 0.69;
    layer.add(
      skirt(r, h, ["#00604c", "#007456", "#00815a", "#099363"][j % 4], false),
      skirt(r * 0.916, h - 0.155, "#e4faff", true),
    );
    body.add(layer);
    tip = y + h + 0.065;
    // Mount each ornament in the local frame of a real branch tip.
    // The inward tilt follows the line from the tip to its snow cap.
    function mount([tier, angle]: number[], bauble = false) {
      if (Math.round((tier * (rows - 1)) / 3) !== j) return false;
      const step = Math.PI / 6;
      const a =
        layer.rotation.y + Math.round((angle - layer.rotation.y) / step) * step;
      const pitch = -Math.atan(bauble ? 0.4 : (0.084 * r) / 0.22);
      const roll = 0.16 * Math.sin(3 * angle + 1);
      origin(Math.sin(a) * r, Math.cos(a) * r, a, y, pitch, roll);
      return true;
    }
    for (const slot of slots.red.slice(0, red)) {
      if (!mount(slot, true)) continue;
      const size = j === rows - 1 ? 0.9 : 1;
      add(
        "ornament",
        "#ff1636",
        [0, 0, 0.066],
        [0.107 * size, 0.122 * size, 0.066],
      );
      add("log", "#ffbe41", [0, 0.12 * size, 0.066], [0.042, 0.06, 0.042]);
      add(
        "ball",
        "#fff0dc",
        [-0.03, 0.044, 0.119],
        [0.024, 0.024, 0.024],
        undefined,
        newLight,
      );
    }
    for (const slot of slots.candy.slice(0, candy)) {
      if (!mount(slot)) continue;
      for (let n = 0; n < 13; n++) {
        const u = (Math.max(0, n - 6) * Math.PI) / 6;
        const height = (Math.min(n, 6) - 1) * 0.042 + 0.075 * Math.sin(u);
        add(
          "ornament",
          n % 4 < 2 ? "#ff1834" : "#ffffff",
          [0.075 * (1 - Math.cos(u)), height, 0.024],
          [0.035, 0.037, 0.024],
        );
      }
    }
    for (const [i, slot] of slots.lights.slice(0, lights).entries()) {
      if (!mount(slot)) continue;
      add("log", "#d49426", [0, 0.09, 0.048], [0.038, 0.09, 0.038]);
      add(
        "ornament",
        ["#fff174", "#ff7157", "#8dfcff"][i % 3],
        [0, 0, 0.048],
        [0.079, 0.097, 0.048],
        undefined,
        newLight,
      );
      light(0, 0, 0.048, 0.65);
    }
  }
  origin();
  if (star) {
    // Seat both faces symmetrically over a gold socket embedded in the crown.
    add("log", "#d9941b", [0, tip - 0.058, 0], [0.074, 0.145, 0.074]);
    add("log", "#ffd763", [0, tip - 0.1, 0], [0.087, 0.036, 0.087]);
    const vertices: number[] = [];
    function rim(i: number) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.142 : 0.305;
      return [Math.sin(a) * r, Math.cos(a) * r, 0];
    }
    for (let i = 0; i < 10; i++) {
      vertices.push(
        0,
        0,
        0.103,
        ...rim(i + 1),
        ...rim(i),
        0,
        0,
        -0.103,
        ...rim(i),
        ...rim(i + 1),
      );
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(vertices, 3),
    );
    geometry.computeVertexNormals();
    const topper = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color: "#ffcb37",
        emissive: "#ff7300",
        emissiveIntensity: 0.38,
        roughness: 0.36,
        flatShading: true,
      }),
    );
    topper.position.y = tip + 0.105;
    body.add(topper);
    light(0, topper.position.y, 0, 1.08);
  }
  body.add(finish());
  return body;
}
const newLight = new T.MeshBasicMaterial();
