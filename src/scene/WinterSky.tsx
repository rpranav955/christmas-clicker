import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";

// A finite dome gives a little parallax on dolly while keeping the sky
// well behind the mountain ring. All celestial positions use world space.
const radius = 100;
const skyVertex = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const skyFragment = `
  uniform vec3 moon;
  varying vec3 vDirection;
  void main() {
    vec3 dir = normalize(vDirection);
    float height = dir.y + .015 * sin(4. * dir.x + 3. * dir.z);
    vec3 horizon = vec3(.197,.325,.647);
    vec3 blue = vec3(.016,.059,.221);
    vec3 night = vec3(.002,.007,.035);
    vec3 color = mix(horizon,blue,smoothstep(-.035,.115,height));
    color = mix(color,night,smoothstep(.08,.238,height));
    float d = distance(dir,moon);
    color += vec3(.055,.081,.13)*exp(-d*8.);
    color += vec3(.34,.255,.12)*exp(-max(0.,d-.034)*44.);
    float edge = max(fwidth(d),.0002);
    color = mix(color,vec3(1.,.924,.62),1.-smoothstep(.034-edge,.034+edge,d));
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`;
const starVertex = `
  attribute vec3 sparkle;
  uniform float time;
  uniform float pixelRatio;
  varying float brightness;
  varying float glint;
  void main() {
    vec4 view = modelViewMatrix * vec4(position,1.);
    gl_Position = projectionMatrix * view;
    brightness = .63 + .37*sin(time*sparkle.y+sparkle.z);
    glint = step(5.,sparkle.x);
    gl_PointSize = sparkle.x * pixelRatio * (.78+.32*brightness) * 105./max(1.,-view.z);
  }
`;
const starFragment = `
  varying float brightness;
  varying float glint;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float r2 = dot(p,p);
    float core = exp(-r2 * mix(4., 19., glint));
    float halo = .32 * exp(-r2 * 4.);
    float alpha = (core + glint * halo) * (1. - smoothstep(.65, 1., r2));
    gl_FragColor = vec4(mix(vec3(.8,.91,1.),vec3(1.,.82,.47),glint),brightness*alpha);
    #include <colorspace_fragment>
  }
`;

export function WinterSky() {
  const material = useRef<T.ShaderMaterial>(null!);
  const dpr = useThree((s) => s.viewport.dpr);
  const sky = useMemo(() => {
    // Pick a starting direction once, including on narrow portrait displays.
    const moon = new T.Vector3(
      innerWidth / innerHeight < 0.8 ? -0.145 : -0.29,
      0.158,
      -1,
    ).normalize();
    const vertices: number[] = [],
      sparkles: number[] = [];
    for (let i = 0; i < 1650; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = 0.012 + Math.random() * 0.55;
      const r = Math.sqrt(1 - y * y);
      const dir = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      if (dir.distanceTo(moon) < 0.04) continue;
      vertices.push(...dir.multiplyScalar(radius - 1).toArray());
      sparkles.push(
        i % 8 === 0 ? 7 + Math.random() * 6 : 2 + Math.random() * 2.5,
        0.65 + Math.random() * 1.6,
        Math.random() * Math.PI * 2,
      );
    }
    return {
      dome: { moon: { value: moon } },
      stars: { time: { value: 0 }, pixelRatio: { value: 1 } },
      positions: new Float32Array(vertices),
      sparkle: new Float32Array(sparkles),
      still: matchMedia("(prefers-reduced-motion: reduce)").matches,
    };
  }, []);
  useFrame((_, dt) => {
    material.current.uniforms.pixelRatio.value = dpr;
    if (!sky.still) material.current.uniforms.time.value += dt;
  });
  return (
    <>
      <mesh renderOrder={10}>
        <sphereGeometry args={[radius, 64, 40]} />
        <shaderMaterial
          side={T.BackSide}
          uniforms={sky.dome}
          vertexShader={skyVertex}
          fragmentShader={skyFragment}
        />
      </mesh>
      <points renderOrder={-1}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[sky.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-sparkle"
            args={[sky.sparkle, 3]}
          />
        </bufferGeometry>
        <shaderMaterial
          ref={material}
          uniforms={sky.stars}
          vertexShader={starVertex}
          fragmentShader={starFragment}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
    </>
  );
}
