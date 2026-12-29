import { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Badge, Button } from '@synadex/ui';

export interface Kg3dNode {
  id: string;
  label: string;
  kind: string;
  x: number;
  y: number;
  z: number;
}

export interface Kg3dEdge {
  source: string;
  target: string;
}

const SAMPLE_3D_NODES: Kg3dNode[] = [
  { id: 'exam', label: 'Active Study Goal', kind: 'exam', x: 0, y: 0, z: 0 },
  { id: 'phy', label: 'Physics', kind: 'subject', x: -110, y: -30, z: 45 },
  { id: 'chem', label: 'Chemistry', kind: 'subject', x: 105, y: -40, z: -30 },
  { id: 'math', label: 'Mathematics', kind: 'subject', x: 0, y: 88, z: -65 },
  { id: 'bio', label: 'Biology / CS', kind: 'subject', x: 10, y: -92, z: 70 },
  { id: 'kin', label: 'Kinematics', kind: 'topic', x: -155, y: 20, z: 85 },
  { id: 'em', label: 'Electromagnetism', kind: 'topic', x: -135, y: -95, z: -15 },
  { id: 'thermo', label: 'Thermodynamics', kind: 'topic', x: 155, y: 15, z: 30 },
  { id: 'calc', label: 'Calculus', kind: 'topic', x: -65, y: 120, z: -90 },
  { id: 'prob', label: 'Probability', kind: 'topic', x: 75, y: 118, z: -30 },
  { id: 'mistake', label: 'Open Mistake', kind: 'mistake', x: -75, y: -15, z: 125 }
];

const SAMPLE_3D_EDGES: Kg3dEdge[] = [
  { source: 'exam', target: 'phy' },
  { source: 'exam', target: 'chem' },
  { source: 'exam', target: 'math' },
  { source: 'exam', target: 'bio' },
  { source: 'phy', target: 'kin' },
  { source: 'phy', target: 'em' },
  { source: 'chem', target: 'thermo' },
  { source: 'math', target: 'calc' },
  { source: 'math', target: 'prob' },
  { source: 'phy', target: 'mistake' },
  { source: 'kin', target: 'mistake' },
  { source: 'thermo', target: 'phy' }
];

/**
 * Lazy, zero-dependency perspective 3D Knowledge Graph (REQ-121).
 * Loaded ONLY when user explicitly activates 3D mode on GPU-capable hardware.
 * Keeps Three.js out of the 200 KB core shell & offline PWA precache.
 */
export default function KnowledgeGraph3DPanel({
  nodes = SAMPLE_3D_NODES,
  edges = SAMPLE_3D_EDGES,
  isSample = true
}: {
  nodes?: Kg3dNode[];
  edges?: Kg3dEdge[];
  isSample?: boolean;
}) {
  const [yaw, setYaw] = useState(0.5);
  const [pitch, setPitch] = useState(-0.25);
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>('exam');
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const projected = useMemo(() => {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const fov = 420 * zoom;
    const dist = 360;

    return nodes.map((n) => {
      const rx = n.x * cosY - n.z * sinY;
      const rz1 = n.x * sinY + n.z * cosY;
      const ry = n.y * cosP - rz1 * sinP;
      const rz = n.y * sinP + rz1 * cosP;
      const scale = fov / Math.max(80, dist + rz);
      return {
        ...n,
        sx: 240 + rx * scale,
        sy: 150 + ry * scale,
        depth: rz,
        r: Math.max(5, (n.kind === 'exam' ? 12 : n.kind === 'subject' ? 9 : 6.5) * (scale / 1.15))
      };
    });
  }, [nodes, yaw, pitch, zoom]);

  const byId = useMemo(() => new Map(projected.map((p) => [p.id, p])), [projected]);
  const sortedNodes = useMemo(() => [...projected].sort((a, b) => b.depth - a.depth), [projected]);
  const selectedNode = nodes.find((n) => n.id === selectedId);

  return (
    <div>
      <svg
        viewBox="0 0 480 300"
        role="img"
        aria-label="Interactive 3D projected knowledge graph"
        onPointerDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setYaw(dragRef.current.yaw + (e.clientX - dragRef.current.x) * 0.009);
          setPitch(Math.max(-1.2, Math.min(1.2, dragRef.current.pitch + (e.clientY - dragRef.current.y) * 0.009)));
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        style={{
          width: '100%',
          maxHeight: 320,
          background: 'var(--sx-bg-canvas)',
          borderRadius: 'var(--sx-radius-md)',
          border: '1px solid var(--sx-border-hairline)',
          cursor: 'grab',
          touchAction: 'none'
        }}
      >
        {edges.map((ed, i) => {
          const a = byId.get(ed.source);
          const b = byId.get(ed.target);
          if (!a || !b) return null;
          return (
            <line
              key={i}
              x1={a.sx}
              y1={a.sy}
              x2={b.sx}
              y2={b.sy}
              stroke="var(--sx-border-strong)"
              strokeWidth="1.2"
              strokeOpacity="0.6"
            />
          );
        })}
        {sortedNodes.map((n) => {
          const isSelected = n.id === selectedId;
          const fill =
            n.kind === 'exam'
              ? 'var(--sx-accent-primary)'
              : n.kind === 'mistake'
                ? 'var(--sx-status-danger)'
                : n.kind === 'subject'
                  ? 'var(--sx-accent-secondary)'
                  : 'var(--sx-text-secondary)';
          return (
            <g key={n.id} onClick={() => setSelectedId(n.id)} style={{ cursor: 'pointer' }}>
              <circle
                cx={n.sx}
                cy={n.sy}
                r={isSelected ? n.r + 3 : n.r}
                fill={fill}
                stroke={isSelected ? 'var(--sx-text-primary)' : 'var(--sx-bg-surface)'}
                strokeWidth={isSelected ? 2 : 1.2}
              />
              <text
                x={n.sx + n.r + 5}
                y={n.sy + 3}
                fontSize="10"
                fill="var(--sx-text-primary)"
                fontFamily="var(--sx-font-sans)"
              >
                {n.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.78rem' }}>
            Zoom ({zoom.toFixed(1)}×){' '}
            <input type="range" min={0.7} max={1.6} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
          <Button size="sm" variant="ghost" aria-label="Rotate left" onClick={() => setYaw((y) => y - 0.3)}>←</Button>
          <Button size="sm" variant="ghost" aria-label="Rotate right" onClick={() => setYaw((y) => y + 0.3)}>→</Button>
          <Button size="sm" variant="ghost" aria-label="Tilt up" onClick={() => setPitch((p) => Math.max(-1.2, p - 0.25))}>↑</Button>
          <Button size="sm" variant="ghost" aria-label="Tilt down" onClick={() => setPitch((p) => Math.min(1.2, p + 0.25))}>↓</Button>
          <Button size="sm" variant="ghost" onClick={() => { setYaw(0.5); setPitch(-0.25); setZoom(1); }}>
            <RotateCcw size={13} strokeWidth={1.75} /> Reset Orbit
          </Button>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {isSample && <Badge tone="neutral">Illustrative structure</Badge>}
          {selectedNode && (
            <Badge tone="accent">
              Selected: {selectedNode.label} ({selectedNode.kind})
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}
