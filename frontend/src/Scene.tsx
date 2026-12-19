import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Edges, Html, OrbitControls } from "@react-three/drei";
import type { Building } from "./api";
import { PLOTS, deviation, deviationColor, type Level } from "./layout";

type Select = (id: string | null) => void;

// Scales the view so the whole campus fits the window, at any window size or page zoom.
function Fit() {
  const { camera, size } = useThree();
  useEffect(() => {
    camera.zoom = Math.min(size.width / 25, size.height / 15);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Block({ b, level, active, labels, onSelect }: { b: Building; level: Level | undefined; active: boolean; labels: boolean; onSelect: Select }) {
  const plot = PLOTS[b.building_id];
  if (!plot) return null;
  const roof = deviationColor(deviation(level));
  const text = level && level.actual !== null ? `${Math.round(level.actual)} kWh` : "no data";
  const pick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect(b.building_id);
  };
  const cursor = (on: boolean) => () => {
    document.body.style.cursor = on ? "pointer" : "auto";
  };
  return (
    <group position={[plot.x, 0, plot.z]}>
      <mesh
        position={[0, plot.h / 2, 0]}
        castShadow
        receiveShadow
        onClick={pick}
        onPointerOver={cursor(true)}
        onPointerOut={cursor(false)}
      >
        <boxGeometry args={[plot.w, plot.h, plot.d]} />
        <meshStandardMaterial color="#F3F6F7" roughness={0.9} />
        {active && <Edges color="#2F5BFF" lineWidth={3} />}
      </mesh>
      <mesh
        position={[0, plot.h + 0.04, 0]}
        receiveShadow
        onClick={pick}
        onPointerOver={cursor(true)}
        onPointerOut={cursor(false)}
      >
        <boxGeometry args={[plot.w - 0.2, 0.08, plot.d - 0.2]} />
        <meshStandardMaterial color={roof} roughness={0.6} />
      </mesh>
      {labels && (
        <Html position={[0, plot.h + 0.7, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className={active ? "chip on" : "chip"}>
            <i style={{ background: roof }} />
            {b.name} <em>{text}</em>
          </div>
        </Html>
      )}
    </group>
  );
}

export function Scene({ buildings, levels, selected, onSelect }: { buildings: Building[]; levels: Record<string, Level>; selected: string | null; onSelect: Select }) {
  // Labels wait a moment so each one starts from a measured canvas size.
  const [labels, setLabels] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLabels(true), 300);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <Canvas
      flat
      orthographic
      shadows
      camera={{ position: [11, 11, 11], zoom: 50, near: 0.1, far: 100 }}
      onPointerMissed={() => onSelect(null)}
    >
      <Fit />
      <color attach="background" args={["#E8EDF0"]} />
      <ambientLight intensity={1.6} />
      <directionalLight
        position={[-3, 10, 5]}
        intensity={1.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[18, 0.4, 12]} />
        <meshStandardMaterial color="#F4F7F8" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.2, 0.01, 2.6]} receiveShadow>
        <planeGeometry args={[4.4, 3.2]} />
        <meshStandardMaterial color="#DCE8D9" roughness={1} />
      </mesh>
      {buildings.map((b) => (
        <Block
          key={b.building_id}
          b={b}
          level={levels[b.building_id]}
          active={selected === b.building_id}
          labels={labels}
          onSelect={onSelect}
        />
      ))}
      <OrbitControls
        makeDefault
        enablePan={false}
        minZoom={20}
        maxZoom={140}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.4}
        target={[0, 0, -0.4]}
      />
    </Canvas>
  );
}