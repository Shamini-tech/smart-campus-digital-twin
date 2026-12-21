import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Edges, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { EMPTY_LEVEL, PLOTS, deviation, deviationColor, type Level } from "./layout";
import { Icon } from "./Icon";

type Vec3 = [number, number, number];

export type Detail = { hvac: number | null; lighting: number | null; people: number | null };

const fmt = (v: number | null) => (v === null ? "–" : `${v.toFixed(1)} kWh`);
const daylight = (hour: number) => Math.max(0, Math.sin((Math.PI * (hour - 6)) / 12));
const mix = (a: string, b: string, t: number) =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

function Fan({ position, speed }: { position: Vec3; speed: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed;
  });
  return (
    <group ref={ref} position={position}>
      {[0, 1].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <boxGeometry args={[0.4, 0.02, 0.07]} />
          <meshStandardMaterial color="#DDE6F5" />
        </mesh>
      ))}
    </group>
  );
}

function Beacon({ position }: { position: Vec3 }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.setScalar(1 + 0.25 * Math.sin(clock.elapsedTime * 4));
  });
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.18, 16, 16]} />
      <meshBasicMaterial color="#FF4D6D" />
    </mesh>
  );
}

type BlockProps = {
  id: string;
  name: string;
  level: Level;
  hvacShare: number | null;
  detail?: Detail;
  roofOverride?: string;
  chipOverride?: string;
  night: number;
  selected: boolean;
  flagged: boolean;
  labels: boolean;
  onSelect: (id: string) => void;
};

function Block({
  id, name, level, hvacShare, detail, roofOverride, chipOverride, night, selected, flagged, labels, onSelect,
}: BlockProps) {
  const p = PLOTS[id];
  if (!p) return null;
  const fh = p.h / p.floors;
  const roof = roofOverride ?? deviationColor(deviation(level));
  const ratio =
    level.actual !== null && level.peak ? Math.min(1, Math.max(0, level.actual / level.peak)) : 0;
  const glow = ratio * (0.03 + 0.97 * night * night) * 1.6;
  const area = p.w * p.d;
  const units = area > 6 ? 3 : area > 3.5 ? 2 : 1;
  const speed = 1.5 + 14 * (hvacShare ?? 0.3);
  const unitX = (i: number) => (units === 1 ? 0 : (i - (units - 1) / 2) * (p.w / units));
  const showPop = selected && !!detail;
  const chip = chipOverride ?? `${level.actual === null ? "–" : Math.round(level.actual)} kWh`;

  return (
    <group
      position={[p.x, 0, p.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {Array.from({ length: p.floors }, (_, i) => (
        <group key={i} position={[0, i * fh + fh / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[p.w, fh * 0.97, p.d]} />
            <meshStandardMaterial color="#B9C5D9" roughness={0.9} />
          </mesh>
          <mesh>
            <boxGeometry args={[p.w + 0.05, fh * 0.42, p.d + 0.05]} />
            <meshStandardMaterial
              color="#1F3560"
              emissive="#FFC56B"
              emissiveIntensity={glow}
              roughness={0.25}
              metalness={0.2}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, p.h + 0.07, 0]} castShadow>
        <boxGeometry args={[p.w + 0.16, 0.14, p.d + 0.16]} />
        <meshStandardMaterial color={roof} emissive={roof} emissiveIntensity={0.3} />
      </mesh>
      {Array.from({ length: units }, (_, i) => (
        <group key={`u${i}`} position={[unitX(i), p.h + 0.14, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.55, 0.24, 0.55]} />
            <meshStandardMaterial color="#5E7098" />
          </mesh>
          <Fan position={[0, 0.26, 0]} speed={speed} />
        </group>
      ))}
      <mesh position={[0, p.h / 2 + 0.07, 0]} visible={selected} raycast={() => null}>
        <boxGeometry args={[p.w + 0.3, p.h + 0.3, p.d + 0.3]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color="#6CF0DC" />
      </mesh>
      {flagged && <Beacon position={[0, p.h + 1.0, 0]} />}
      {labels && (
        <Html
          position={[0, p.h + (flagged ? 1.5 : 0.7) + (showPop ? 0.55 : 0), 0]}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="chip-wrap">
            <div className={`chip${selected ? " on" : ""}`}>
              {name}
              <b>{chip}</b>
            </div>
            {showPop && detail && (
              <div className="chip-pop">
                <div>
                  <span title="Lighting"><Icon name="bulb" size={14} />{fmt(detail.lighting)}</span>
                  <span title="HVAC"><Icon name="cool" size={14} />{fmt(detail.hvac)}</span>
                  <span title="People"><Icon name="people" size={14} />{detail.people ?? "–"}</span>
                </div>
                <small>Latest device status, simulated</small>
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

const TREES: Vec3[] = [
  [-7.4, 4.6, 1],
  [-5.6, 5.0, 0.8],
  [6.6, 4.7, 1.1],
  [7.7, 1.2, 0.9],
  [7.6, -4.6, 1],
  [-7.7, -4.7, 1.1],
  [-7.8, 0.4, 0.9],
  [0.9, 5.1, 0.8],
  [3.8, 5.2, 1],
];

function Tree({ x, z, s }: { x: number; z: number; s: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2 * s, 0]} castShadow>
        <cylinderGeometry args={[0.06 * s, 0.08 * s, 0.4 * s, 6]} />
        <meshStandardMaterial color="#6B4F3A" />
      </mesh>
      <mesh position={[0, 0.9 * s, 0]} castShadow>
        <coneGeometry args={[0.42 * s, 1.0 * s, 8]} />
        <meshStandardMaterial color="#2C8A66" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Lights({ hour }: { hour: number }) {
  const day = daylight(hour);
  const a = (Math.PI * (hour - 6)) / 12;
  const pos: Vec3 = [-Math.cos(a) * 10, 3 + Math.max(Math.sin(a), 0) * 8, 6];
  const color = day > 0.02 ? mix("#FFF4E0", "#FF9A5C", 1 - Math.min(1, day * 2.2)) : "#7C8FC8";
  return (
    <>
      <ambientLight intensity={0.55 + 0.95 * day} />
      <directionalLight
        position={pos}
        intensity={0.3 + 1.6 * day}
        color={color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
    </>
  );
}

type Props = {
  levels: Record<string, Level>;
  names: Record<string, string>;
  hvacShare: Record<string, number | null>;
  details?: Record<string, Detail>;
  roofColors?: Record<string, string>;
  chipText?: Record<string, string>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  hour: number;
  flagged?: string[];
};

export function Scene({
  levels, names, hvacShare, details = {}, roofColors = {}, chipText = {}, selected, onSelect, hour, flagged = [],
}: Props) {
  const [labels, setLabels] = useState(false);
  const [idle, setIdle] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLabels(true), 300);
    return () => clearTimeout(t);
  }, []);

  const day = daylight(hour);
  const bg = mix("#050A17", "#203A66", day);
  const ground = mix("#101B33", "#2B3F66", day);

  return (
    <Canvas
      shadows
      flat
      camera={{ position: [16.4, 12.2, 17.9], fov: 30, near: 0.1, far: 120 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 28, 60]} />
      <Lights hour={hour} />

      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[18, 0.4, 12]} />
        <meshStandardMaterial color={ground} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 4.6]} receiveShadow>
        <planeGeometry args={[12, 2.2]} />
        <meshStandardMaterial color="#1B4A3C" roughness={1} />
      </mesh>
      <mesh position={[0, 0.015, -0.1]} receiveShadow>
        <boxGeometry args={[16, 0.03, 0.8]} />
        <meshStandardMaterial color="#6E7D9C" roughness={1} />
      </mesh>
      <mesh position={[-2.15, 0.015, 0]} receiveShadow>
        <boxGeometry args={[0.5, 0.03, 10]} />
        <meshStandardMaterial color="#6E7D9C" roughness={1} />
      </mesh>
      {TREES.map(([x, z, s], i) => (
        <Tree key={i} x={x} z={z} s={s} />
      ))}

      {Object.keys(PLOTS).map((id) => (
        <Block
          key={id}
          id={id}
          name={names[id] ?? id}
          level={levels[id] ?? EMPTY_LEVEL}
          hvacShare={hvacShare[id] ?? null}
          detail={details[id]}
          roofOverride={roofColors[id]}
          chipOverride={chipText[id]}
          night={1 - day}
          selected={selected === id}
          flagged={flagged.includes(id)}
          labels={labels}
          onSelect={onSelect}
        />
      ))}

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={7}
        maxDistance={32}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 0.8, 0]}
        autoRotate={idle && selected === null}
        autoRotateSpeed={0.5}
        onStart={() => setIdle(false)}
      />
    </Canvas>
  );
}