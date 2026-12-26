import React, { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Search, Info, ArrowRight } from 'lucide-react';

export interface CyberverseEntity {
  id: string;
  event_type: string;
  value: string;
  source_module: string;
  severity: string;
  confidence: string;
  metadata_json?: string;
  created_at?: string;
}

export interface CyberverseEdge {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  relationship: string;
}

interface CyberverseGraphProps {
  entities: CyberverseEntity[];
  edges: CyberverseEdge[];
}

const NODE_COLORS: Record<string, { fill: string; stroke: string; label: string }> = {
  ROOT_TARGET: { fill: '#065F46', stroke: '#10B981', label: 'Root Target' },
  DOMAIN_NAME: { fill: '#0C4A6E', stroke: '#38BDF8', label: 'Domain' },
  SUBDOMAIN: { fill: '#075985', stroke: '#38BDF8', label: 'Subdomain' },
  IP_ADDRESS: { fill: '#312E81', stroke: '#818CF8', label: 'IP Address' },
  ASN_INFO: { fill: '#3730A3', stroke: '#A5B4FC', label: 'ASN / ISP' },
  HTTP_SERVICE: { fill: '#134E4A', stroke: '#2DD4BF', label: 'HTTP Service' },
  TECHNOLOGY: { fill: '#115E59', stroke: '#5EEAD4', label: 'Technology' },
  SSL_CERTIFICATE: { fill: '#1E293B', stroke: '#94A3B8', label: 'TLS Cert' },
  DNS_RECORD: { fill: '#1E293B', stroke: '#64748B', label: 'DNS / RDAP' },
  EMAIL_ADDRESS: { fill: '#78350F', stroke: '#FBBF24', label: 'Email' },
  ORGANIZATION: { fill: '#713F12', stroke: '#FACC15', label: 'Organization' },
  EXPOSED_PORT: { fill: '#7C2D12', stroke: '#FB923C', label: 'Exposed Port' },
  MISCONFIGURATION: { fill: '#7C2D12', stroke: '#F97316', label: 'Misconfig' },
  CVE_VULNERABILITY: { fill: '#7F1D1D', stroke: '#EF4444', label: 'CVE' },
  THREAT_SIGNAL: { fill: '#7F1D1D', stroke: '#F87171', label: 'Threat Signal' },
  BREACH_INDICATOR: { fill: '#881337', stroke: '#FB7185', label: 'Breach' },
};

function getRingForType(eventType: string): number {
  if (eventType === 'ROOT_TARGET') return 0;
  if (['DOMAIN_NAME', 'SUBDOMAIN', 'IP_ADDRESS', 'HTTP_SERVICE', 'SSL_CERTIFICATE'].includes(eventType)) return 1;
  if (['ASN_INFO', 'DNS_RECORD', 'ORGANIZATION', 'EMAIL_ADDRESS', 'TECHNOLOGY'].includes(eventType)) return 2;
  return 3;
}

export const CyberverseGraph: React.FC<CyberverseGraphProps> = ({ entities, edges }) => {
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const eventTypes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entities) {
      counts.set(e.event_type, (counts.get(e.event_type) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [entities]);

  const { positionedNodes, visibleEdges, truncatedCount } = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = entities.filter((e) => {
      if (e.event_type === 'ROOT_TARGET') return true;
      if (selectedType !== 'ALL' && e.event_type !== selectedType) return false;
      if (q && !e.value.toLowerCase().includes(q) && !e.event_type.toLowerCase().includes(q)) return false;
      return true;
    });

    const maxNodes = 64;
    const capped = filtered.slice(0, maxNodes);
    const truncated = Math.max(0, filtered.length - capped.length);

    const cx = 460;
    const cy = 270;

    const ringGroups: Record<number, CyberverseEntity[]> = { 0: [], 1: [], 2: [], 3: [] };
    for (const node of capped) {
      ringGroups[getRingForType(node.event_type)].push(node);
    }

    const posMap = new Map<string, { x: number; y: number; entity: CyberverseEntity }>();

    const r0 = ringGroups[0];
    r0.forEach((entity, idx) => {
      posMap.set(entity.id, { x: cx + idx * 40, y: cy, entity });
    });

    const ringRadii: Record<number, number> = { 1: 120, 2: 198, 3: 245 };
    for (const ring of [1, 2, 3]) {
      const items = ringGroups[ring];
      const radius = ringRadii[ring];
      const n = items.length;
      if (n === 0) continue;
      items.forEach((entity, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2 + ring * 0.27;
        const rx = radius * 1.48;
        const ry = radius * 0.94;
        posMap.set(entity.id, {
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
          entity,
        });
      });
    }

    const filteredEdges = edges.filter((ed) => posMap.has(ed.source_entity_id) && posMap.has(ed.target_entity_id));

    return {
      positionedNodes: Array.from(posMap.values()),
      visibleEdges: filteredEdges,
      truncatedCount: truncated,
    };
  }, [entities, edges, selectedType, searchTerm]);

  const posLookup = useMemo(() => {
    const map = new Map<string, { x: number; y: number; entity: CyberverseEntity }>();
    for (const p of positionedNodes) map.set(p.entity.id, p);
    return map;
  }, [positionedNodes]);

  const selectedEntity = useMemo(() => {
    if (!selectedNodeId) return entities[0] || null;
    return entities.find((e) => e.id === selectedNodeId) || null;
  }, [entities, selectedNodeId]);

  const selectedConnections = useMemo(() => {
    if (!selectedEntity) return [];
    return edges
      .filter((ed) => ed.source_entity_id === selectedEntity.id || ed.target_entity_id === selectedEntity.id)
      .slice(0, 16)
      .map((ed) => {
        const isSource = ed.source_entity_id === selectedEntity.id;
        const peerId = isSource ? ed.target_entity_id : ed.source_entity_id;
        const peer = entities.find((e) => e.id === peerId);
        return { id: ed.id, direction: isSource ? 'outbound' : 'inbound', relationship: ed.relationship, peer };
      });
  }, [selectedEntity, edges, entities]);

  if (entities.length === 0) {
    return (
      <div className="rounded-xl border border-[#1E2530] bg-[#131820] p-8 text-center text-xs text-[#9CA3AF]">
        No collected graph entities yet. Launch or select a completed OSINT investigation to explore entity correlations.
      </div>
    );
  }

  let parsedMeta: Record<string, unknown> = {};
  if (selectedEntity?.metadata_json) {
    try {
      parsedMeta = JSON.parse(selectedEntity.metadata_json) as Record<string, unknown>;
    } catch {
      parsedMeta = {};
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Graph Canvas Panel */}
      <div className="lg:col-span-8 rounded-xl border border-[#1C2430] bg-[#0A0D12] overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C2430] bg-[#121720] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              aria-label="Filter graph node types"
              className="h-10 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-2.5 text-xs text-[#F1F5F3] focus:outline-none focus:border-[#10B981]"
            >
              <option value="ALL">All Types ({entities.length})</option>
              {eventTypes.map(([type, count]) => (
                <option key={type} value={type}>
                  {type} ({count})
                </option>
              ))}
            </select>

            <div className="relative">
              <Search size={13} className="absolute left-3 top-3.5 text-[#6B7280]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter nodes..."
                className="h-10 w-36 sm:w-48 rounded-lg border border-[#1C2430] bg-[#0A0D12] pl-8 pr-2.5 text-xs text-[#F1F5F3] placeholder-[#6B7280] focus:outline-none focus:border-[#10B981]"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#1C2430] bg-[#0A0D12] text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#1C2430] bg-[#0A0D12] text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setSelectedType('ALL');
                setSearchTerm('');
              }}
              aria-label="Reset graph view"
              className="flex h-10 px-3 items-center gap-1.5 rounded-lg border border-[#1C2430] bg-[#0A0D12] text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* SVG Viewport */}
        <div className="relative w-full h-[380px] sm:h-[460px] overflow-auto bg-[#0A0D12]">
          <svg
            viewBox="0 0 920 540"
            style={{
              width: `${Math.round(zoom * 100)}%`,
              minWidth: '100%',
              height: `${Math.round(zoom * 100)}%`,
              minHeight: '360px',
            }}
            className="select-none"
          >
            {/* Subtle structural grid lines */}
            <defs>
              <pattern id="cyb-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#18202C" strokeWidth="0.6" />
              </pattern>
            </defs>
            <rect width="920" height="540" fill="url(#cyb-grid)" />

            {/* Edges */}
            {visibleEdges.map((edge) => {
              const s = posLookup.get(edge.source_entity_id);
              const t = posLookup.get(edge.target_entity_id);
              if (!s || !t) return null;
              const isHighlighted =
                selectedEntity && (edge.source_entity_id === selectedEntity.id || edge.target_entity_id === selectedEntity.id);
              return (
                <line
                  key={edge.id}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={isHighlighted ? '#10B981' : '#283344'}
                  strokeWidth={isHighlighted ? 1.8 : 1}
                  strokeOpacity={isHighlighted ? 0.95 : 0.65}
                />
              );
            })}

            {/* Nodes */}
            {positionedNodes.map(({ x, y, entity }) => {
              const palette = NODE_COLORS[entity.event_type] || { fill: '#1E293B', stroke: '#94A3B8', label: entity.event_type };
              const isSelected = selectedEntity?.id === entity.id;
              const isRoot = entity.event_type === 'ROOT_TARGET';
              const r = isRoot ? 20 : isSelected ? 14 : 10;
              const shortLabel = entity.value.length > 22 ? `${entity.value.slice(0, 20)}..` : entity.value;

              return (
                <g
                  key={entity.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => setSelectedNodeId(entity.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle r={r + 5} fill="none" stroke="#10B981" strokeWidth={1.5} strokeDasharray="3 2" />
                  )}
                  <circle
                    r={r}
                    fill={palette.fill}
                    stroke={palette.stroke}
                    strokeWidth={isRoot || isSelected ? 2.2 : 1.4}
                  />
                  <text
                    y={r + 13}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize={isRoot ? 11 : 9.5}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Footer Legend & Truncation Warning */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1C2430] bg-[#121720] px-3.5 py-2.5 text-[11px] text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-3">
            {[
              { color: '#10B981', name: 'Target' },
              { color: '#38BDF8', name: 'Domains' },
              { color: '#818CF8', name: 'IP / ASN' },
              { color: '#2DD4BF', name: 'HTTP / Tech' },
              { color: '#FBBF24', name: 'Emails / Org' },
              { color: '#F97316', name: 'Ports / Misconfig' },
              { color: '#EF4444', name: 'CVE / Threat' },
            ].map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
              </span>
            ))}
          </div>
          {truncatedCount > 0 && (
            <span className="font-mono tabular-nums text-[#FBBF24]">
              +{truncatedCount} additional entities (filter by type)
            </span>
          )}
        </div>
      </div>

      {/* Node Inspector Side Panel */}
      <div className="lg:col-span-4 rounded-xl border border-[#1C2430] bg-[#121720] p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
          <Info size={14} className="text-[#10B981]" />
          <span>Entity Inspector</span>
        </div>

        {selectedEntity ? (
          <>
            <div className="space-y-1.5 border-b border-[#1C2430] pb-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                <span className="font-semibold text-[#38BDF8]">{selectedEntity.event_type}</span>
                <span className="text-[#475569]">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    selectedEntity.severity === 'high' || selectedEntity.severity === 'critical'
                      ? 'text-[#FCA5A5]'
                      : selectedEntity.severity === 'medium'
                      ? 'text-[#FCD34D]'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      selectedEntity.severity === 'high' || selectedEntity.severity === 'critical'
                        ? 'bg-[#EF4444]'
                        : selectedEntity.severity === 'medium'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#64748B]'
                    }`}
                  />
                  {selectedEntity.severity}
                </span>
                <span className="text-[#475569]">·</span>
                <span className="text-[#6EE7B7]">{selectedEntity.confidence} confidence</span>
              </div>

              <div className="font-mono text-sm font-semibold text-white break-all">{selectedEntity.value}</div>
              <div className="text-[11px] text-[#9CA3AF]">
                Source: <span className="font-mono text-[#E2E8F0]">{selectedEntity.source_module}</span>
              </div>
            </div>

            {Object.keys(parsedMeta).length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">Evidence Metadata</div>
                <pre className="max-h-36 overflow-auto border-l-2 border-[#10B981]/50 bg-[#0A0D12] px-3 py-2 font-mono text-[11px] text-[#CBD5E1] whitespace-pre-wrap break-all">
                  {JSON.stringify(parsedMeta, null, 2)}
                </pre>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Correlated Relationships ({selectedConnections.length})
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[#1C2430] border-t border-[#1C2430]">
                {selectedConnections.length === 0 ? (
                  <div className="py-2 text-xs text-[#6B7280]">No edges linked to this node.</div>
                ) : (
                  selectedConnections.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => c.peer && setSelectedNodeId(c.peer.id)}
                      className="w-full min-h-[44px] text-left py-2.5 px-1 hover:bg-[#0A0D12]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#10B981]">
                        <span>{c.direction} · {c.relationship}</span>
                        <ArrowRight size={11} />
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-[#E2E8F0] truncate">
                        {c.peer ? `${c.peer.event_type}: ${c.peer.value}` : 'Unknown entity'}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-xs text-[#9CA3AF]">Click any node on the correlation graph to inspect evidence.</div>
        )}
      </div>
    </div>
  );
};

export default CyberverseGraph;
