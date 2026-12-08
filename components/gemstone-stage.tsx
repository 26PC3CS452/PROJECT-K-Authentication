"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type PulseDetail = { kind?: string };

const coreVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uEnergy;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    float pulse = 1.0 + 0.012 * sin(uTime * 2.2 + position.y * 3.0) + uEnergy * 0.03;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * pulse, 1.0);
  }
`;

const coreFragmentShader = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uEnergy;
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  void main() {
    float n1 = noise(vPos * 2.1 + vec3(0.3, -uTime * 0.18, 0.2));
    float n2 = noise(vPos * 4.8 + vec3(-0.4, uTime * 0.12, 0.5));
    float n3 = noise(vPos * 9.5 + vec3(0.1, 0.2, -uTime * 0.1));
    float vein = pow(clamp(1.0 - abs(n1 * 2.0 - 1.0), 0.0, 1.0), 10.0);
    float fineVein = pow(clamp(1.0 - abs(n2 * 2.0 - 1.0), 0.0, 1.0), 12.0);
    float depthPocket = smoothstep(0.45, 0.90, n2 * 0.6 + n3 * 0.4);
    float fresnel = pow(1.0 - abs(vNormal.z), 2.4);
    vec3 deepRuby = vec3(0.26, 0.008, 0.035);
    vec3 rubyRed = vec3(0.95, 0.025, 0.12);
    vec3 rubyGlint = vec3(1.0, 0.32, 0.38);
    float glowMask = vein * 0.45 + fineVein * 0.24 + depthPocket * 0.1;
    vec3 col = mix(deepRuby, rubyRed, clamp(0.35 + glowMask, 0.0, 1.0));
    float glint = smoothstep(0.4, 0.86, vein + uEnergy * 0.38) * 0.35;
    col = mix(col, rubyGlint, glint);
    float alpha = (0.08 + vein * 0.22 + fineVein * 0.12 + fresnel * 0.14)
      * (0.8 + uEnergy * 0.5);
    gl_FragColor = vec4(col * (1.0 + uEnergy * 0.4), clamp(alpha, 0.0, 0.55));
  }
`;

const haloVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uEnergy;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    float breathe = sin(uTime * 1.6) * 0.025 + uEnergy * 0.22;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * breathe, 1.0);
  }
`;

const haloFragmentShader = `
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uEnergy;
  void main() {
    float radialGlow = pow(abs(vNormal.z), 2.4);
    float shimmer = 0.92 + 0.08 * sin(uTime * 2.2 + vPos.y * 2.0);
    vec3 col = mix(vec3(1.0, 0.38, 0.08), vec3(1.0, 0.76, 0.36), 0.35 + uEnergy * 0.55);
    float intensity = radialGlow * shimmer * (0.38 + uEnergy * 1.5);
    gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.96));
  }
`;

function createCrystalGeometry(scaleX: number, scaleY: number, scaleZ: number) {
  const outline = [
    [0.14, 2.02, 0.02], [0.68, 1.56, -0.03], [1.05, 0.68, 0.04],
    [1.12, -0.36, -0.02], [0.74, -1.40, 0.03], [-0.04, -1.98, 0],
    [-0.72, -1.48, -0.03], [-1.06, -0.56, 0.04], [-1.12, 0.16, -0.02],
    [-0.76, 1.16, 0.03],
  ];
  const frontCenter = [-0.03 * scaleX, 0, 0.54 * scaleZ];
  const backCenter = [0.03 * scaleX, 0, -0.54 * scaleZ];
  const girdle: number[][] = [];
  const front: number[][] = [];
  const back: number[][] = [];

  outline.forEach(([x, y, z]) => {
    const gx = x * scaleX;
    const gy = y * scaleY;
    girdle.push([gx, gy, z * scaleZ]);
    front.push([gx * 0.56 - 0.03 * scaleX, gy * 0.56 - 0.02 * scaleY, 0.54 * scaleZ]);
    back.push([gx * 0.54 + 0.03 * scaleX, gy * 0.54 + 0.02 * scaleY, -0.54 * scaleZ]);
  });

  const positions: number[] = [];
  const triangle = (a: number[], b: number[], c: number[]) => positions.push(...a, ...b, ...c);
  for (let index = 0; index < outline.length; index += 1) {
    const next = (index + 1) % outline.length;
    triangle(frontCenter, front[next], front[index]);
    triangle(front[index], front[next], girdle[next]);
    triangle(front[index], girdle[next], girdle[index]);
    triangle(girdle[index], girdle[next], back[next]);
    triangle(girdle[index], back[next], back[index]);
    triangle(backCenter, back[index], back[next]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export default function GemstoneStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: window.innerWidth >= 768,
        powerPreference: "high-performance",
      });
    } catch (error) {
      console.error("PROJECT K gemstone could not initialize WebGL.", error);
      setWebglAvailable(false);
      return;
    }

    setWebglAvailable(true);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.04, 8.3);
    const resize = () => {
      const width = stage.clientWidth || 600;
      const height = stage.clientHeight || 500;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 520 ? 9.1 : 8.3;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    resize();

    scene.add(new THREE.AmbientLight(0x1a0603, 1.2));
    const coreLight = new THREE.PointLight(0xff6b1a, 2.4, 14, 1.5);
    coreLight.position.set(0.2, -0.2, -0.8);
    scene.add(coreLight);
    const frontLight = new THREE.PointLight(0xff3518, 4.2, 10, 1.3);
    frontLight.position.set(0.1, 0.1, 3.8);
    scene.add(frontLight);
    const rimLight = new THREE.DirectionalLight(0xffd9a0, 3.6);
    rimLight.position.set(4.2, 5.2, 3.6);
    scene.add(rimLight);
    const leftLight = new THREE.DirectionalLight(0xffffff, 2.4);
    leftLight.position.set(-4.8, 3.8, 3.2);
    scene.add(leftLight);
    const backLight = new THREE.DirectionalLight(0xff6a14, 2.6);
    backLight.position.set(0.5, 1.8, -5);
    scene.add(backLight);
    const underLight = new THREE.PointLight(0xff5514, 3, 12);
    underLight.position.set(0.6, -2.6, 1.6);
    scene.add(underLight);

    const root = new THREE.Group();
    root.position.y = 0.08;
    scene.add(root);
    const plinth = new THREE.Group();
    plinth.position.set(0, -2.42, 0);
    root.add(plinth);
    const plinthBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.14, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x0b0d12, metalness: 0.9, roughness: 0.16 }),
    );
    plinth.add(plinthBase);
    const plinthRingMaterial = new THREE.MeshBasicMaterial({
      color: 0xff9b3d,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const plinthRingGeometry = new THREE.RingGeometry(0.68, 0.78, 64);
    plinthRingGeometry.rotateX(-Math.PI / 2);
    const plinthRing = new THREE.Mesh(plinthRingGeometry, plinthRingMaterial);
    plinthRing.position.y = 0.075;
    plinth.add(plinthRing);

    const monolith = new THREE.Group();
    root.add(monolith);
    const crystalGeometry = createCrystalGeometry(0.96, 0.96, 1);
    const shellMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xb90929,
      emissive: 0x33000d,
      emissiveIntensity: 0.45,
      metalness: 0.08,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      flatShading: true,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(crystalGeometry, shellMaterial);
    shell.renderOrder = 2;
    monolith.add(shell);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0xffa6b8,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
    });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeometry, 18), edgeMaterial);
    edges.renderOrder = 3;
    monolith.add(edges);

    const innerGeometry = createCrystalGeometry(0.68, 0.72, 0.58);
    const innerMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x9b0827,
      emissive: 0xc4052c,
      emissiveIntensity: 0.55,
      metalness: 0.08,
      roughness: 0.14,
      clearcoat: 0.7,
      clearcoatRoughness: 0.1,
      flatShading: true,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const innerCrystal = new THREE.Mesh(innerGeometry, innerMaterial);
    innerCrystal.rotation.z = 0.06;
    innerCrystal.renderOrder = 1;
    monolith.add(innerCrystal);

    const coreUniforms = { uTime: { value: 0 }, uEnergy: { value: 0 } };
    const coreMaterial = new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: coreVertexShader,
      fragmentShader: coreFragmentShader,
    });
    const innerCore = new THREE.Mesh(createCrystalGeometry(0.86, 0.88, 0.78), coreMaterial);
    innerCore.renderOrder = 1;
    monolith.add(innerCore);

    const haloUniforms = { uTime: { value: 0 }, uEnergy: { value: 0 } };
    const haloGeometry = new THREE.OctahedronGeometry(2.15, 3);
    haloGeometry.scale(0.82, 1.18, 0.75);
    const haloMaterial = new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: haloVertexShader,
      fragmentShader: haloFragmentShader,
    });
    monolith.add(new THREE.Mesh(haloGeometry, haloMaterial));

    const orbitalRings = [
      { radius: 1.98, tube: 0.01, color: 0xffc36b, opacity: 0.34, rx: 1.18, ry: 0.32, rz: 0.15, speed: 0.2 },
      { radius: 2.22, tube: 0.008, color: 0xff7a1f, opacity: 0.24, rx: -0.95, ry: 0.62, rz: 0.45, speed: -0.15 },
    ].map((config) => {
      const material = new THREE.MeshBasicMaterial({
        color: config.color,
        transparent: true,
        opacity: config.opacity,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(config.radius, config.tube, 12, 96), material);
      ring.rotation.set(config.rx, config.ry, config.rz);
      monolith.add(ring);
      return { mesh: ring, material, baseOpacity: config.opacity, speed: config.speed };
    });

    const particleCount = window.innerWidth < 768 ? 70 : 120;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSeeds = new Float32Array(particleCount * 3);
    for (let index = 0; index < particleCount; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.7 + Math.random() * 2;
      particlePositions[index * 3] = Math.cos(angle) * radius;
      particlePositions[index * 3 + 1] = (Math.random() - 0.5) * 4.6;
      particlePositions[index * 3 + 2] = Math.sin(angle) * radius;
      particleSeeds[index * 3] = 0.25 + Math.random() * 0.65;
      particleSeeds[index * 3 + 1] = Math.random() * Math.PI * 2;
      particleSeeds[index * 3 + 2] = 0.5 + Math.random() * 1.1;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    particleGeometry.setAttribute("aSeed", new THREE.BufferAttribute(particleSeeds, 3));
    const particleUniforms = {
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    };
    const particleMaterial = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        attribute vec3 aSeed;
        varying float vAlpha;
        uniform float uTime;
        uniform float uEnergy;
        uniform float uPixelRatio;
        void main() {
          vec3 pos = position;
          float speed = aSeed.x * (0.32 + uEnergy * 0.75);
          pos.y = mod(pos.y + uTime * speed + 2.3, 4.6) - 2.3;
          float swirl = uTime * 0.5 + aSeed.y;
          pos.x += sin(swirl + pos.y * 1.2) * (0.14 + uEnergy * 0.14);
          pos.z += cos(swirl + pos.y * 1.1) * (0.14 + uEnergy * 0.14);
          float heightNorm = (pos.y + 2.3) / 4.6;
          vAlpha = sin(heightNorm * 3.14159265) * (0.45 + uEnergy * 0.60);
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = (15.0 * aSeed.z * (1.0 + uEnergy * 0.50) * uPixelRatio) / -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        uniform float uEnergy;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.2);
          vec3 col = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.84, 0.50), glow + uEnergy * 0.3);
          gl_FragColor = vec4(col, glow * vAlpha);
        }
      `,
    });
    root.add(new THREE.Points(particleGeometry, particleMaterial));

    let energy = 0;
    let targetEnergy = 0;
    let yaw = -0.22;
    let pitch = 0.08;
    let velocityYaw = 0;
    let velocityPitch = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let hoverX = 0;
    let hoverY = 0;
    let targetHoverX = 0;
    let targetHoverY = 0;
    let hoverActive = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const clock = new THREE.Clock();
    let frameId: number | null = null;
    let pageVisible = !document.hidden;

    const updateEnergy = (event: Event) => {
      const kind = (event as CustomEvent<PulseDetail>).detail?.kind;
      const levels: Record<string, number> = {
        typing: 0.44,
        focus: 0.56,
        toggle: 0.7,
        switch: 0.86,
        submit: 1,
      };
      targetEnergy = Math.max(targetEnergy, levels[kind ?? ""] ?? 0.5);
    };
    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      velocityYaw = 0;
      velocityPitch = 0;
      stage.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (dragging) {
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        lastX = event.clientX;
        lastY = event.clientY;
        velocityYaw = dx * 0.0085;
        velocityPitch = dy * 0.0085;
        yaw += velocityYaw;
        pitch += velocityPitch;
        return;
      }
      const bounds = stage.getBoundingClientRect();
      targetHoverX = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1));
      targetHoverY = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1));
      hoverActive = true;
    };
    const endDrag = () => { dragging = false; };
    const leaveStage = () => {
      targetHoverX = 0;
      targetHoverY = 0;
      hoverActive = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const step = event.shiftKey ? 0.35 : 0.12;
      if (event.key === "ArrowLeft") yaw -= step;
      else if (event.key === "ArrowRight") yaw += step;
      else if (event.key === "ArrowUp") pitch -= step;
      else if (event.key === "ArrowDown") pitch += step;
      else return;
      event.preventDefault();
    };
    const onVisibilityChange = () => {
      pageVisible = !document.hidden;
      if (!pageVisible && frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
      } else if (pageVisible && frameId === null && !reducedMotion.matches) {
        clock.getDelta();
        frameId = requestAnimationFrame(animate);
      }
    };

    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerleave", leaveStage);
    stage.addEventListener("keydown", onKeyDown);
    window.addEventListener("projectk:pulse", updateEnergy);
    document.addEventListener("visibilitychange", onVisibilityChange);
    const onMotionChange = () => {
      if (reducedMotion.matches) {
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = null;
        renderer.render(scene, camera);
      } else if (pageVisible && frameId === null) {
        clock.getDelta();
        frameId = requestAnimationFrame(animate);
      }
    };
    reducedMotion.addEventListener("change", onMotionChange);

    function animate() {
      frameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      energy += (targetEnergy - energy) * Math.min(1, delta * 10);
      targetEnergy = Math.max(0, targetEnergy - delta * 0.62);
      const intensity = energy;

      const springSpeed = hoverActive ? 5 : 2.5;
      hoverX += (targetHoverX - hoverX) * Math.min(1, delta * springSpeed);
      hoverY += (targetHoverY - hoverY) * Math.min(1, delta * springSpeed);
      if (!dragging) {
        yaw += velocityYaw + delta * (0.18 + intensity * 0.28);
        pitch += velocityPitch;
        velocityYaw *= Math.pow(0.92, delta * 60);
        velocityPitch *= Math.pow(0.92, delta * 60);
      }
      monolith.rotation.y = yaw + hoverX * 0.35;
      monolith.rotation.x = pitch + hoverY * 0.25;
      monolith.position.y = Math.sin(elapsed * 0.95) * 0.09;
      orbitalRings.forEach(({ mesh, material, baseOpacity, speed }) => {
        mesh.rotation.z += delta * speed * (1 + intensity * 1.2);
        material.opacity = Math.min(1, baseOpacity + intensity * 0.4);
      });

      coreUniforms.uTime.value = elapsed;
      coreUniforms.uEnergy.value = intensity;
      haloUniforms.uTime.value = elapsed;
      haloUniforms.uEnergy.value = intensity;
      particleUniforms.uTime.value = elapsed;
      particleUniforms.uEnergy.value = intensity;
      coreLight.intensity = 2.4 + intensity * 4.5;
      frontLight.intensity = 4.2 + intensity * 2.2;
      rimLight.intensity = 3.6 + intensity * 2.2;
      underLight.intensity = 3 + intensity * 3;
      shellMaterial.emissiveIntensity = 0.45 + intensity * 0.55;
      edgeMaterial.opacity = 0.12 + intensity * 0.25;
      innerMaterial.emissiveIntensity = 0.55 + intensity * 0.65;
      plinthRingMaterial.opacity = 0.74 + intensity * 0.26;
      renderer.render(scene, camera);
    }

    if (reducedMotion.matches) renderer.render(scene, camera);
    else if (pageVisible) frameId = requestAnimationFrame(animate);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      stage.removeEventListener("pointerleave", leaveStage);
      stage.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("projectk:pulse", updateEnergy);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.removeEventListener("change", onMotionChange);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="gemstone-stage"
      tabIndex={0}
      role="group"
      aria-label="Interactive 3D PROJECT K gemstone. Drag to rotate or use the arrow keys."
    >
      <canvas ref={canvasRef} className="gemstone-canvas" aria-hidden="true" />
      {!webglAvailable && <div className="gemstone-fallback" aria-hidden="true" />}
      <span className="drag-hint" aria-hidden="true">DRAG TO ROTATE</span>
    </div>
  );
}
