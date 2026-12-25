import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GraphEdge3D, GraphNode3D, NodeCategory } from '../types';

interface CyberScene3DProps {
  nodes: GraphNode3D[];
  edges: GraphEdge3D[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode3D | null) => void;
  showShield: boolean;
  simulateThreats: boolean;
  isPaused: boolean;
  focusMode: 'all' | 'security' | 'osint' | 'threats';
  resetSignal: number;
  hardeningScore: number;
}

const CATEGORY_COLORS: Record<NodeCategory, number> = {
  core: 0x22d3ee,
  corporate: 0x38bdf8,
  osint: 0x818cf8,
  owasp: 0xf59e0b,
  container: 0x10b981,
  auditor: 0x14b8a6,
  gpg: 0x34d399,
  threat: 0xef4444,
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeLabelSprite(text: string, subtext: string, colorHex: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  const hex = `#${colorHex.toString(16).padStart(6, '0')}`;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Tło kapsułki (kompatybilne ze wszystkimi przeglądarkami / WebView)
  ctx.fillStyle = 'rgba(6, 11, 22, 0.84)';
  ctx.strokeStyle = hex;
  ctx.lineWidth = 2.5;
  drawRoundRect(ctx, 14, 14, canvas.width - 28, canvas.height - 28, 16);
  ctx.fill();
  ctx.stroke();

  // Tekst główny
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 25px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, 41);

  // Podtytuł
  ctx.fillStyle = hex;
  ctx.font = '600 16px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(subtext.slice(0, 28), canvas.width / 2, 67);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.5, 0.62, 1);
  return sprite;
}

export const CyberScene3D: React.FC<CyberScene3DProps> = ({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  showShield,
  simulateThreats,
  isPaused,
  focusMode,
  resetSignal,
  hardeningScore,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Refs for reactive updates without recreating the WebGL context
  const stateRef = useRef({
    selectedNodeId,
    showShield,
    simulateThreats,
    isPaused,
    focusMode,
    hardeningScore,
  });
  stateRef.current = {
    selectedNodeId,
    showShield,
    simulateThreats,
    isPaused,
    focusMode,
    hardeningScore,
  };

  const targetCamRef = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);
  const onSelectRef = useRef(onSelectNode);
  onSelectRef.current = onSelectNode;

  // Trigger camera reset
  useEffect(() => {
    targetCamRef.current = {
      pos: new THREE.Vector3(0, 5.2, 12.8),
      look: new THREE.Vector3(0, 0, 0),
    };
  }, [resetSignal]);

  // Focus camera gently when a node is selected
  useEffect(() => {
    if (!selectedNodeId) return;
    const node = nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    const [x, y, z] = node.position;
    const dir = new THREE.Vector3(x, y, z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0.4, 1);
    dir.normalize();
    targetCamRef.current = {
      pos: new THREE.Vector3(x + dir.x * 4.5, y + 2.1, z + dir.z * 5.2),
      look: new THREE.Vector3(x, y, z),
    };
  }, [selectedNodeId, nodes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x050811, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050811, 0.032);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 5.2, 12.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.addEventListener('start', () => {
      targetCamRef.current = null;
    });

    // Oświetlenie
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const keyLight = new THREE.PointLight(0x22d3ee, 2.2, 35);
    keyLight.position.set(6, 8, 8);
    scene.add(keyLight);

    const redLight = new THREE.PointLight(0xe11d48, 1.5, 30);
    redLight.position.set(-8, 4, -5);
    scene.add(redLight);

    // Siatka taktyczna na dole
    const polarGrid = new THREE.PolarGridHelper(13, 12, 6, 64, 0x0e7490, 0x1e293b);
    polarGrid.position.y = -4.0;
    (polarGrid.material as THREE.Material).transparent = true;
    (polarGrid.material as THREE.Material).opacity = 0.35;
    scene.add(polarGrid);

    // Cząsteczki przestrzeni cyber
    const starCount = 480;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 44;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 28;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.08, transparent: true, opacity: 0.45 })
    );
    scene.add(stars);

    // Centralny rdzeń ZIA-TRADE Impact Core
    const coreGroup = new THREE.Group();
    const coreInner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 1),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0891b2,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    const coreWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.28, 1),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.55 })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.025, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.85 })
    );
    ring1.rotation.x = Math.PI * 0.36;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.018, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.6 })
    );
    ring2.rotation.y = Math.PI * 0.25;
    ring2.rotation.x = -Math.PI * 0.18;
    coreGroup.add(coreInner, coreWire, ring1, ring2);
    scene.add(coreGroup);

    // Kopuła ochronna audytora (Reverse Shell / ARTEX Shield)
    const shieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.15, 28, 20),
      new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        wireframe: true,
        transparent: true,
        opacity: 0.12,
      })
    );
    scene.add(shieldDome);

    const shieldImpactFlash = new THREE.Mesh(
      new THREE.SphereGeometry(5.12, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0xe11d48,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      })
    );
    scene.add(shieldImpactFlash);

    // Mapa węzłów i obiektów klikalnych
    const nodePosMap = new Map<string, THREE.Vector3>();
    const nodeMeshes: Array<{
      node: GraphNode3D;
      mesh: THREE.Mesh;
      halo: THREE.Mesh;
      label: THREE.Sprite;
    }> = [];
    const pickables: THREE.Object3D[] = [];

    nodes.forEach((node) => {
      const pos = new THREE.Vector3(...node.position);
      nodePosMap.set(node.id, pos);
      const color = CATEGORY_COLORS[node.category];

      const isCore = node.id === 'zia-core';
      const isThreat = node.category === 'threat';

      const geo = isThreat
        ? new THREE.OctahedronGeometry(0.46, 0)
        : node.category === 'gpg'
          ? new THREE.DodecahedronGeometry(0.42, 0)
          : new THREE.SphereGeometry(isCore ? 1.15 : 0.36, 20, 20);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isThreat ? 0.95 : 0.55,
        roughness: 0.3,
        metalness: 0.6,
        transparent: isCore,
        opacity: isCore ? 0.05 : 0.95,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = { node };
      scene.add(mesh);
      pickables.push(mesh);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(isCore ? 1.65 : 0.52, isCore ? 1.78 : 0.62, 32),
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
        })
      );
      halo.position.copy(pos);
      scene.add(halo);

      const label = makeLabelSprite(node.label, node.subtitle, color);
      label.position.set(pos.x, pos.y + (isCore ? 2.05 : 0.88), pos.z);
      scene.add(label);

      nodeMeshes.push({ node, mesh, halo, label });
    });

    // Połączenia oraz animowane pakiety danych
    interface PacketItem {
      mesh: THREE.Mesh;
      from: THREE.Vector3;
      to: THREE.Vector3;
      kind: GraphEdge3D['kind'];
      t: number;
      speed: number;
    }

    const edgeLines: Array<{ line: THREE.Line; edge: GraphEdge3D }> = [];
    const packets: PacketItem[] = [];

    edges.forEach((edge, idx) => {
      const a = nodePosMap.get(edge.from);
      const b = nodePosMap.get(edge.to);
      if (!a || !b) return;

      const color =
        edge.kind === 'blocked_threat'
          ? 0xef4444
          : edge.kind === 'audit'
            ? 0x14b8a6
            : edge.kind === 'osint'
              ? 0x818cf8
              : 0x22d3ee;

      const lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const lineMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: edge.kind === 'blocked_threat' ? 0.55 : 0.42,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      edgeLines.push({ line, edge });

      const pkt = new THREE.Mesh(
        new THREE.SphereGeometry(edge.kind === 'blocked_threat' ? 0.11 : 0.08, 10, 10),
        new THREE.MeshBasicMaterial({ color })
      );
      scene.add(pkt);
      packets.push({
        mesh: pkt,
        from: a.clone(),
        to: b.clone(),
        kind: edge.kind,
        t: (idx * 0.17) % 1,
        speed: edge.kind === 'blocked_threat' ? 0.42 : 0.24 + (idx % 3) * 0.04,
      });
    });

    // Raycasting (hover & click)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // ignoruj drag/orbit

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const hitNode = hits[0].object.userData.node as GraphNode3D;
        onSelectRef.current(hitNode);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Responsywne skalowanie
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Pętla animacji
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let impactDecay = 0;

    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const s = stateRef.current;
      if (!s.isPaused) {
        elapsed += dt;
        coreInner.rotation.y += dt * 0.35;
        coreWire.rotation.y -= dt * 0.22;
        coreWire.rotation.x += dt * 0.1;
        ring1.rotation.z += dt * 0.4;
        ring2.rotation.z -= dt * 0.28;
        stars.rotation.y += dt * 0.012;
      }

      // Dynamiczny kolor rdzenia wg wyniku audytu
      const coreColor =
        s.hardeningScore >= 75 ? 0x10b981 : s.hardeningScore >= 50 ? 0x22d3ee : 0xf59e0b;
      (coreWire.material as THREE.MeshBasicMaterial).color.setHex(coreColor);

      // Kopuła ochronna
      shieldDome.visible = s.showShield;
      shieldDome.rotation.y += dt * 0.04;
      impactDecay = Math.max(0, impactDecay - dt * 2.1);
      (shieldImpactFlash.material as THREE.MeshBasicMaterial).opacity =
        s.showShield && s.simulateThreats ? impactDecay * 0.12 : 0;

      // Filtr warstw i podświetlenie wybranego węzła
      nodeMeshes.forEach(({ node, mesh, halo, label }) => {
        const isSelected = node.id === s.selectedNodeId;
        const matchesFocus =
          s.focusMode === 'all' ||
          node.id === 'zia-core' ||
          (s.focusMode === 'security' && ['auditor', 'gpg', 'container'].includes(node.category)) ||
          (s.focusMode === 'osint' && ['osint', 'corporate', 'owasp'].includes(node.category)) ||
          (s.focusMode === 'threats' && ['threat', 'auditor', 'owasp'].includes(node.category));

        halo.lookAt(camera.position);
        const pulse = isSelected ? 1.25 + Math.sin(elapsed * 5) * 0.12 : 1.0;
        halo.scale.setScalar(pulse);
        (halo.material as THREE.MeshBasicMaterial).opacity = isSelected
          ? 0.95
          : matchesFocus
            ? 0.42
            : 0.08;

        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (node.id !== 'zia-core') {
          mat.opacity = matchesFocus || isSelected ? 0.96 : 0.18;
          mat.transparent = true;
        }
        (label.material as THREE.SpriteMaterial).opacity = isSelected
          ? 1.0
          : matchesFocus
            ? 0.92
            : 0.2;

        if (node.category === 'threat' && !s.isPaused) {
          mesh.rotation.y += dt * 1.1;
          mesh.rotation.x += dt * 0.5;
        }
      });

      // Linie połączeń
      edgeLines.forEach(({ line, edge }) => {
        const mat = line.material as THREE.LineBasicMaterial;
        if (edge.kind === 'blocked_threat') {
          mat.opacity = s.simulateThreats ? 0.65 + Math.sin(elapsed * 6) * 0.25 : 0.16;
        } else {
          mat.opacity = s.focusMode === 'all' ? 0.42 : 0.25;
        }
      });

      // Ruch pakietów danych (z blokadą na tarczy dla reverse shell & ARTEX)
      packets.forEach((p) => {
        if (!s.isPaused) {
          if (p.kind === 'blocked_threat' && !s.simulateThreats) {
            p.mesh.visible = false;
            return;
          }
          p.mesh.visible = true;
          p.t += dt * p.speed;
          const maxT = p.kind === 'blocked_threat' && s.showShield ? 0.52 : 1.0;
          if (p.t >= maxT) {
            if (p.kind === 'blocked_threat' && s.showShield) {
              impactDecay = 1.0;
            }
            p.t = 0;
          }
          p.mesh.position.lerpVectors(p.from, p.to, p.t);
        }
      });

      // Płynne przejście kamery
      if (targetCamRef.current) {
        camera.position.lerp(targetCamRef.current.pos, 0.08);
        controls.target.lerp(targetCamRef.current.look, 0.08);
        if (camera.position.distanceTo(targetCamRef.current.pos) < 0.08) {
          targetCamRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [nodes, edges]);

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-cyan-500/20 bg-slate-950/90 p-6 text-center">
        <p className="text-base font-semibold text-cyan-300">Tryb 3D WebGL niedostępny w tej przeglądarce</p>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Włącz akcelerację sprzętową lub wybierz węzeł z listy poniżej, aby kontynuować analizę ZIA-TRADE Core.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {nodes.map((node) => (
            <button
              key={node.id}
              onClick={() => onSelectNode(node)}
              className="rounded-lg border border-cyan-500/30 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400"
            >
              {node.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full" />;
};
