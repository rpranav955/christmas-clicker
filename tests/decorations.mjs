import { Matrix4, Triangle, Vector3 } from "three";
import test from "node:test";
import assert from "node:assert/strict";
import { initial, catalog } from "../src/game/config.ts";

test("each purchased decoration adds one ornament at every tree level", async () => {
  // The glow texture needs a canvas, but checking geometry needs no WebGL context.
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    }),
  };
  const { tree } = await import("../src/scene/tree.ts");
  delete globalThis.document;
  for (let growth = 0; growth <= catalog.growth.max; growth++) {
    const state = { ...initial, growth };
    function counts() {
      let balls = 0,
        glows = 0;
      tree(state).traverse((obj) => {
        if (obj.isInstancedMesh && obj.geometry.type === "DodecahedronGeometry")
          balls += obj.count;
        if (obj.isSprite) glows++;
      });
      return { balls, glows };
    }
    for (const key of ["red", "candy", "lights", "star"]) {
      for (let i = 0; i < catalog[key].max; i++) {
        state[key]++;
        // Each bauble has a highlight and each candy cane uses 13 segments.
        assert.deepEqual(counts(), {
          balls: 2 * state.red + 13 * state.candy + state.lights,
          glows: state.lights + state.star,
        });
      }
    }
    checkClearance(tree(state), growth);
  }
});

// Test the ellipsoid around each ornament against every needle and snow face.
function checkClearance(model, growth) {
  model.updateMatrixWorld();
  const faces = [];
  const ornaments = [];
  model.traverse((obj) => {
    if (obj.isInstancedMesh && obj.geometry.type === "DodecahedronGeometry") {
      for (let i = 0; i < obj.count; i++) {
        const matrix = new Matrix4();
        obj.getMatrixAt(i, matrix);
        const vertices = obj.geometry.attributes.position;
        const back = new Vector3();
        for (let v = 0; v < vertices.count; v++) {
          if (vertices.getZ(v) < back.z) back.fromBufferAttribute(vertices, v);
        }
        ornaments.push({inv: matrix.invert(), back});
      }
    } else if (obj.isMesh && !obj.isInstancedMesh && obj.parent !== model) {
      const position = obj.geometry.attributes.position;
      const vertex = (i) =>
        new Vector3()
          .fromBufferAttribute(position, i)
          .applyMatrix4(obj.matrixWorld);
      for (let i = 0; i < position.count; i += 3)
        faces.push(new Triangle(vertex(i), vertex(i + 1), vertex(i + 2)));
    }
  });
  const origin = new Vector3(),
    nearest = new Vector3(),
    local = new Triangle();
  let contacts = 0;
  for (const {inv, back} of ornaments) {
    let contact = false;
    for (const face of faces) {
      local.copy(face);
      local.a.applyMatrix4(inv);
      local.b.applyMatrix4(inv);
      local.c.applyMatrix4(inv);
      local.closestPointToPoint(origin, nearest);
      if (nearest.distanceToSquared(back) < 1e-9) contact = true;
      assert.ok(
        nearest.lengthSq() >= 1 - 1e-5,
        "Ornament clips foliage at level " + (growth + 1),
      );
    }
    // Each bulb, bauble and cane has a contact point at the branch, allowing for float precision.
    if (contact) contacts++;
  }
  const total = catalog.red.max + catalog.candy.max + catalog.lights.max;
  assert.ok(
    contacts >= total,
    "Missing branch contacts at level " + (growth + 1),
  );
}
