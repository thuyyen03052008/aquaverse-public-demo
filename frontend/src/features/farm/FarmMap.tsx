import React, { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Move,
  Check,
  X,
  LayoutGrid,
} from 'lucide-react';
import type { FarmMapResponse, FarmMapUnit, GeometryInput } from '../../types/api';
import { useLanguage } from '../../context/LanguageContext';

interface FarmMapProps {
  farmMap: FarmMapResponse;
  selectedUnitId: number | null;
  matchingUnitIds: Set<number>;
  hasActiveSearch: boolean;
  editMode: boolean;
  draftGeometries: Record<number, GeometryInput>;
  feedingBurstUnitId: number | null;
  onSelectUnit: (unitId: number) => void;
  onUpdateDraftGeometry: (unitId: number, geometry: GeometryInput) => void;
  onSaveLayout: () => void;
  onCancelLayout: () => void;
  onArrangeGrid: () => void;
  speciesNameById: Record<string, string>;
}

/** Illustrated 2.5D tropical palm crown with layered sunlit fronds & cast ground shadow */
function TropicalPalm({
  x,
  y,
  scale = 1,
  rotation = 0,
}: {
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
}) {
  const fronds = [0, 48, 96, 145, 198, 250, 302];
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${rotation})`}
      pointerEvents="none"
    >
      {/* Cast daylight shadow on grass */}
      <g transform="translate(10, 12)" opacity="0.24">
        {fronds.map((deg, idx) => (
          <path
            key={`s-${idx}`}
            d="M 0 0 C 8 -8 22 -9 34 -2 C 23 5 10 5 0 0 Z"
            fill="#163527"
            transform={`rotate(${deg})`}
          />
        ))}
      </g>
      {/* Subtle trunk base peeking beneath crown */}
      <path
        d="M -3 2 L 2 14 L 7 12 L 3 0 Z"
        fill="#6D543D"
        opacity="0.85"
      />
      {/* Lower shaded palm fronds */}
      {fronds.map((deg, idx) => (
        <g key={`f1-${idx}`} transform={`rotate(${deg})`}>
          <path
            d="M 0 0 C 9 -9 24 -10 36 -2 C 25 6 11 6 0 0 Z"
            fill={idx % 2 === 0 ? '#2E6F49' : '#3B8254'}
            stroke="#1D4B32"
            strokeWidth="0.7"
          />
          <path
            d="M 2 0 Q 18 -3 33 -2"
            stroke="#6FB574"
            strokeWidth="1"
            fill="none"
            opacity="0.75"
          />
        </g>
      ))}
      {/* Upper sunlit frond accents */}
      {[22, 118, 224, 326].map((deg, idx) => (
        <g key={`f2-${idx}`} transform={`rotate(${deg})`}>
          <path
            d="M 0 0 C 7 -6 18 -7 26 -1 C 18 4 8 4 0 0 Z"
            fill="#56A05F"
          />
          <path
            d="M 2 0 Q 13 -2 23 -1"
            stroke="#9FD78B"
            strokeWidth="0.9"
            fill="none"
            opacity="0.8"
          />
        </g>
      ))}
      {/* Crown center & small coconuts */}
      <circle cx="3" cy="2" r="2.6" fill="#6F562D" />
      <circle cx="-2" cy="3" r="2.3" fill="#8B6B35" />
      <circle cx="0" cy="0" r="3.4" fill="#77B96F" />
    </g>
  );
}

/** Tropical banana / broad-leaf bush cluster with ground shadow */
function TropicalBushCluster({
  x,
  y,
  scale = 1,
}: {
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} pointerEvents="none">
      <ellipse cx="6" cy="8" rx="18" ry="11" fill="#173828" opacity="0.24" />
      <circle cx="-8" cy="2" r="10" fill="#2F6F4A" />
      <circle cx="7" cy="4" r="9.5" fill="#3B8255" />
      <circle cx="0" cy="-5" r="11" fill="#4B965E" />
      <circle cx="-4" cy="-7" r="6" fill="#72BA73" opacity="0.85" />
      <circle cx="8" cy="-2" r="5" fill="#64AE6B" opacity="0.85" />
      {/* Tiny warm tropical blossoms */}
      <circle cx="-5" cy="-6" r="1.5" fill="#F6D07C" />
      <circle cx="6" cy="-3" r="1.3" fill="#F29E6E" />
    </g>
  );
}

/** Small red-wheel PVC isolation valve */
function PipeValve({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`} pointerEvents="none">
      <circle cx="1.2" cy="1.8" r="4.8" fill="#0B2A33" opacity="0.32" />
      <circle cx="0" cy="0" r="4.6" fill="#D95338" stroke="#6E2214" strokeWidth="1" />
      <circle cx="0" cy="0" r="2.2" fill="#F58B73" />
      <path d="M -3.5 0 L 3.5 0 M 0 -3.5 L 0 3.5" stroke="#6E2214" strokeWidth="0.9" />
    </g>
  );
}

export function FarmMap({
  farmMap,
  selectedUnitId,
  matchingUnitIds,
  hasActiveSearch,
  editMode,
  draftGeometries,
  feedingBurstUnitId,
  onSelectUnit,
  onUpdateDraftGeometry,
  onSaveLayout,
  onCancelLayout,
  onArrangeGrid,
  speciesNameById,
}: FarmMapProps) {
  const { t } = useLanguage();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [draggingUnit, setDraggingUnit] = useState<{
    unitId: number;
    startSvgX: number;
    startSvgY: number;
    origGeom: GeometryInput;
  } | null>(null);

  const getUnitGeom = (u: FarmMapUnit): GeometryInput =>
    draftGeometries[u.id] ?? u.geometry;

  // Dynamic world bounds so 4x5 or larger generated grids always fit cleanly
  const worldBounds = useMemo(() => {
    let maxX = 960;
    let maxY = 500;
    for (const u of farmMap.units) {
      const g = draftGeometries[u.id] ?? u.geometry;
      maxX = Math.max(maxX, g.x + g.width + 95);
      maxY = Math.max(maxY, g.y + g.height + 95);
    }
    return { width: maxX, height: maxY };
  }, [farmMap.units, draftGeometries]);

  // Compute structural zone bounds dynamically from current units so generated grids also sit on concrete decks
  const tankUnits = useMemo(
    () =>
      farmMap.units.filter(
        (u) => u.unit_type === 'tank' || u.culture_system_id === 'mudfree_tank'
      ),
    [farmMap.units]
  );

  const pondUnits = useMemo(
    () =>
      farmMap.units.filter(
        (u) => u.unit_type === 'pond' || u.unit_type === 'lined_pond'
      ),
    [farmMap.units]
  );

  const cageUnits = useMemo(
    () =>
      farmMap.units.filter(
        (u) =>
          u.unit_type === 'cage' ||
          (draftGeometries[u.id] ?? u.geometry).shape === 'circle'
      ),
    [farmMap.units, draftGeometries]
  );

  const tankDeckBounds = useMemo(() => {
    if (tankUnits.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const u of tankUnits) {
      const g = draftGeometries[u.id] ?? u.geometry;
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x + g.width);
      maxY = Math.max(maxY, g.y + g.height);
    }
    return {
      x: Math.max(24, minX - 24),
      y: Math.max(24, minY - 30),
      width: maxX - minX + 48,
      height: maxY - minY + 52,
      pipeY: Math.max(30, minY - 16),
    };
  }, [tankUnits, draftGeometries]);

  const canalY = useMemo(() => {
    if (tankDeckBounds && pondUnits.length > 0) {
      const topOfPonds = Math.min(
        ...pondUnits.map((u) => (draftGeometries[u.id] ?? u.geometry).y)
      );
      const bottomOfDeck = tankDeckBounds.y + tankDeckBounds.height;
      if (topOfPonds - bottomOfDeck >= 20) {
        return Math.round((bottomOfDeck + topOfPonds) / 2 - 12);
      }
    }
    return 198;
  }, [tankDeckBounds, pondUnits, draftGeometries]);

  const clientToSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const vbWidth = worldBounds.width / zoom;
    const vbHeight = worldBounds.height / zoom;
    const vbX = pan.x;
    const vbY = pan.y;
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    return {
      x: vbX + relX * vbWidth,
      y: vbY + relY * vbHeight,
    };
  };

  const focusUnit = (unit: FarmMapUnit) => {
    onSelectUnit(unit.id);
    if (zoom > 1.05) {
      const g = getUnitGeom(unit);
      const vbWidth = worldBounds.width / zoom;
      const vbHeight = worldBounds.height / zoom;
      setPan({
        x: Math.max(0, g.x + g.width / 2 - vbWidth / 2),
        y: Math.max(0, g.y + g.height / 2 - vbHeight / 2),
      });
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingUnit) return;
    if ((e.target as HTMLElement).closest('[data-farm-unit]')) return;
    setPanning({
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingUnit) {
      const pt = clientToSvgPoint(e.clientX, e.clientY);
      const dx = pt.x - draggingUnit.startSvgX;
      const dy = pt.y - draggingUnit.startSvgY;
      onUpdateDraftGeometry(draggingUnit.unitId, {
        ...draggingUnit.origGeom,
        x: Math.max(20, Math.round(draggingUnit.origGeom.x + dx)),
        y: Math.max(20, Math.round(draggingUnit.origGeom.y + dy)),
      });
      return;
    }

    if (panning && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const scaleX = worldBounds.width / zoom / rect.width;
      const scaleY = worldBounds.height / zoom / rect.height;
      setPan({
        x: Math.max(
          -120,
          Math.min(
            worldBounds.width - 200,
            panning.origX - (e.clientX - panning.startX) * scaleX
          )
        ),
        y: Math.max(
          -120,
          Math.min(
            worldBounds.height - 160,
            panning.origY - (e.clientY - panning.startY) * scaleY
          )
        ),
      });
    }
  };

  const handleSvgPointerUp = () => {
    setDraggingUnit(null);
    setPanning(null);
  };

  const selectedUnit = farmMap.units.find((u) => u.id === selectedUnitId) ?? null;
  const selectedGeom = selectedUnit ? getUnitGeom(selectedUnit) : null;

  const viewBox = `${pan.x} ${pan.y} ${worldBounds.width / zoom} ${worldBounds.height / zoom}`;

  return (
    <div className="relative flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border border-[#17343B]/15 bg-[#5F8E5C] sm:min-h-[400px] lg:min-h-[560px]">
      {/* Map top overlay controls (compact, non-obstructive) */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#17343B]/10 bg-[#F8FCFA]/95 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[#4A6A72]">
          <span className="font-semibold text-[#072F3A]">
            {farmMap.units.length} {t('farm.unitsCountLabel')}
          </span>
          {farmMap.location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {farmMap.location.latitude.toFixed(4)}, {farmMap.location.longitude.toFixed(4)}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {editMode && (
            <>
              <button
                type="button"
                onClick={onArrangeGrid}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#17343B]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#072F3A] hover:bg-[#EEF9F5]"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                {t('farm.arrangeGrid')}
              </button>
              <button
                type="button"
                onClick={onSaveLayout}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F9F98] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A7D77]"
              >
                <Check className="h-3.5 w-3.5" />
                {t('farm.saveLayout')}
              </button>
              <button
                type="button"
                onClick={onCancelLayout}
                className="inline-flex items-center gap-1 rounded-lg border border-[#17343B]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A6A72] hover:text-[#072F3A]"
              >
                <X className="h-3.5 w-3.5" />
                {t('farm.cancelLayout')}
              </button>
            </>
          )}

          <div className="inline-flex items-center rounded-lg border border-[#17343B]/15 bg-white p-0.5">
            <button
              type="button"
              aria-label={t('farm.zoomOut')}
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#17343B] hover:bg-[#EEF9F5]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[11px] tabular-nums text-[#4A6A72]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label={t('farm.zoomIn')}
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#17343B] hover:bg-[#EEF9F5]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={t('farm.resetView')}
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#17343B] hover:bg-[#EEF9F5]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 2.5D Illustrated SVG Aquaculture Farm World */}
      <div className="relative flex-1 touch-none select-none overflow-hidden bg-[#63925D]">
        <svg
          ref={svgRef}
          data-testid="farm-map-svg"
          data-scene-style="illustrated-2.5d"
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={handleSvgPointerUp}
          className={`h-full w-full ${
            draggingUnit
              ? 'cursor-grabbing'
              : panning
                ? 'cursor-grabbing'
                : 'cursor-grab'
          }`}
        >
          <defs>
            {/* Sunlit tropical lawn terrain gradient */}
            <linearGradient id="meadowTerrainGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#82AE72" />
              <stop offset="48%" stopColor="#65945E" />
              <stop offset="100%" stopColor="#4B794D" />
            </linearGradient>

            {/* Subtle organic grass texture pattern */}
            <pattern
              id="grassTexture"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 8 14 Q 10 9 12 14 M 28 32 Q 30 26 32 32 M 40 12 Q 42 8 44 12"
                stroke="#A4C98B"
                strokeOpacity="0.28"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
              <circle cx="18" cy="24" r="1.2" fill="#3D6840" opacity="0.22" />
              <circle cx="38" cy="40" r="1.4" fill="#3D6840" opacity="0.18" />
            </pattern>

            {/* Cast concrete deck gradient & expansion-joint paving pattern */}
            <linearGradient id="concreteDeckGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E1E6E2" />
              <stop offset="60%" stopColor="#CFD6D2" />
              <stop offset="100%" stopColor="#BDC7C2" />
            </linearGradient>

            <pattern
              id="concreteSlabPattern"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 64 0 L 0 0 0 64"
                fill="none"
                stroke="#8D9B98"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
              <circle cx="14" cy="18" r="0.9" fill="#7D8C89" opacity="0.24" />
              <circle cx="48" cy="44" r="0.8" fill="#FFFFFF" opacity="0.35" />
            </pattern>

            {/* Stone walkway paving pattern */}
            <pattern
              id="walkwayPaverPattern"
              width="28"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <rect
                x="1"
                y="1"
                width="26"
                height="22"
                rx="2"
                fill="none"
                stroke="#9EA9A2"
                strokeOpacity="0.35"
                strokeWidth="0.9"
              />
            </pattern>

            {/* Layered sunlit water caustic pattern */}
            <pattern
              id="waterCausticPattern"
              width="52"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 4 12 Q 16 6 28 12 T 50 12"
                fill="none"
                stroke="#B4F5E8"
                strokeOpacity="0.22"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <path
                d="M 0 28 Q 14 23 26 28 T 52 28"
                fill="none"
                stroke="#D9FBF2"
                strokeOpacity="0.16"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </pattern>

            {/* Submerged cage net texture */}
            <pattern
              id="cageNetPattern"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 0 0 L 12 12 M 12 0 L 0 12"
                stroke="#06222B"
                strokeOpacity="0.18"
                strokeWidth="0.8"
              />
            </pattern>

            {/* Tank water (stocked) */}
            <linearGradient id="tankWater25D" x1="0" y1="0" x2="0.85" y2="1">
              <stop offset="0%" stopColor="#148A8E" />
              <stop offset="45%" stopColor="#1AA39E" />
              <stop offset="100%" stopColor="#0C606C" />
            </linearGradient>

            {/* Empty concrete tank interior floor */}
            <linearGradient id="emptyTankFloor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#B6C6C2" />
              <stop offset="55%" stopColor="#CAD8D4" />
              <stop offset="100%" stopColor="#DFE8E5" />
            </linearGradient>

            {/* Earthen pond water (tilapia - natural emerald/jade) */}
            <linearGradient id="earthenPondWater" x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0%" stopColor="#1A7D75" />
              <stop offset="55%" stopColor="#269285" />
              <stop offset="100%" stopColor="#135A5B" />
            </linearGradient>

            {/* HDPE lined pond water (shrimp - deep marine teal) */}
            <linearGradient id="linedPondWater" x1="0" y1="0" x2="0.7" y2="1">
              <stop offset="0%" stopColor="#117185" />
              <stop offset="50%" stopColor="#1C95A2" />
              <stop offset="100%" stopColor="#0D556A" />
            </linearGradient>

            {/* Canal flowing water */}
            <linearGradient id="canalWaterGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#137180" />
              <stop offset="55%" stopColor="#24A1A7" />
              <stop offset="100%" stopColor="#35B7B8" />
            </linearGradient>

            {/* Reservoir basin surrounding floating cage C01 */}
            <radialGradient id="cageBasinWater" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#2EA5A4" />
              <stop offset="65%" stopColor="#187780" />
              <stop offset="100%" stopColor="#0E4F5B" />
            </radialGradient>

            {/* PVC water pipe cylindrical shading */}
            <linearGradient id="pvcPipeVert" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A6E4F5" />
              <stop offset="35%" stopColor="#469AB6" />
              <stop offset="100%" stopColor="#1E586D" />
            </linearGradient>
            <linearGradient id="pvcPipeHoriz" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#A6E4F5" />
              <stop offset="40%" stopColor="#469AB6" />
              <stop offset="100%" stopColor="#1E586D" />
            </linearGradient>

            {/* Earthen berm gradient */}
            <linearGradient id="earthenBermGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8B188" />
              <stop offset="55%" stopColor="#B0956B" />
              <stop offset="100%" stopColor="#856D49" />
            </linearGradient>

            {/* Pump house roof gradients */}
            <linearGradient id="roofLightSlope" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4A8A94" />
              <stop offset="100%" stopColor="#2E6873" />
            </linearGradient>
            <linearGradient id="roofDarkSlope" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#25545E" />
              <stop offset="100%" stopColor="#163943" />
            </linearGradient>

            {/* Soft grounded drop shadow filter */}
            <filter id="farmSoftShadow" x="-15%" y="-15%" width="140%" height="145%">
              <feDropShadow
                dx="5"
                dy="8"
                stdDeviation="4"
                floodColor="#0A241E"
                floodOpacity="0.28"
              />
            </filter>
          </defs>

          {/* 1. Lush Tropical Farm Meadow Terrain (oversized so meet aspect ratio fills seamlessly edge-to-edge) */}
          <rect
            x="-600"
            y="-600"
            width={worldBounds.width + 1200}
            height={worldBounds.height + 1200}
            fill="url(#meadowTerrainGrad)"
          />
          <rect
            x="-600"
            y="-600"
            width={worldBounds.width + 1200}
            height={worldBounds.height + 1200}
            fill="url(#grassTexture)"
          />

          {/* Warm sunlit meadow clearing & earthy service yard around ponds */}
          <path
            d={`M 36 226 L ${worldBounds.width - 34} 226 Q ${worldBounds.width - 18} 226 ${worldBounds.width - 18} 246 L ${worldBounds.width - 18} ${worldBounds.height - 34} Q ${worldBounds.width - 18} ${worldBounds.height - 18} ${worldBounds.width - 40} ${worldBounds.height - 18} L 42 ${worldBounds.height - 18} Q 20 ${worldBounds.height - 18} 20 ${worldBounds.height - 40} L 20 246 Q 20 226 36 226 Z`}
            fill="#8FAF74"
            opacity="0.48"
          />

          {/* Optional uploaded reference photo / aerial drone overlay */}
          {farmMap.has_image && farmMap.image_url && (
            <g
              opacity={farmMap.background.opacity}
              transform={`translate(${worldBounds.width / 2}, ${worldBounds.height / 2}) rotate(${farmMap.background.rotation}) scale(${farmMap.background.scale}) translate(${-worldBounds.width / 2}, ${-worldBounds.height / 2})`}
            >
              <image
                href={farmMap.image_url}
                x="40"
                y="40"
                width={worldBounds.width - 80}
                height={worldBounds.height - 80}
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          )}

          {/* 2. Architectural Concrete Structures, Walkways, Canal, Pump Station & Water Pipes */}
          <g pointerEvents="none">
            {/* Concrete Walkways connecting Pond Zone & Cage Pier */}
            <g>
              {/* Main lower east-west concrete footpath between canal & ponds */}
              <rect
                x="44"
                y={canalY + 28}
                width={worldBounds.width - 88}
                height="24"
                rx="6"
                fill="#203E2E"
                opacity="0.22"
                transform="translate(3, 5)"
              />
              <rect
                x="44"
                y={canalY + 28}
                width={worldBounds.width - 88}
                height="22"
                rx="5"
                fill="#D4DBD5"
                stroke="#92A19C"
                strokeWidth="1.2"
              />
              <rect
                x="44"
                y={canalY + 28}
                width={worldBounds.width - 88}
                height="22"
                rx="5"
                fill="url(#walkwayPaverPattern)"
              />
              {/* South walkway curb highlight & extruded edge */}
              <rect
                x="45"
                y={canalY + 47}
                width={worldBounds.width - 90}
                height="4"
                rx="2"
                fill="#9AA7A2"
              />

              {/* Vertical paved service aisle between P01 and P02 */}
              <rect
                x="321"
                y={canalY + 46}
                width="26"
                height="168"
                rx="4"
                fill="#CFD7D1"
                stroke="#91A09B"
                strokeWidth="1"
              />
              <rect
                x="321"
                y={canalY + 46}
                width="26"
                height="168"
                rx="4"
                fill="url(#walkwayPaverPattern)"
              />

              {/* Perimeter footpath along south edge of ponds */}
              <rect
                x="76"
                y="390"
                width="520"
                height="18"
                rx="5"
                fill="#CFD7D1"
                stroke="#909F9A"
                strokeWidth="1"
              />
              <rect
                x="76"
                y="390"
                width="520"
                height="18"
                rx="5"
                fill="url(#walkwayPaverPattern)"
              />
            </g>

            {/* Freshwater Basin & Timber Service Pier for Floating Cage units */}
            {cageUnits.map((cage) => {
              const cg = getUnitGeom(cage);
              const cx = cg.x + cg.width / 2;
              const cy = cg.y + cg.height / 2;
              const basinW = cg.width + 82;
              const basinH = cg.height + 64;
              const bx = cx - basinW / 2;
              const by = cy - basinH / 2 + 4;
              return (
                <g key={`basin-${cage.id}`}>
                  {/* Outer earthen shoreline rim */}
                  <rect
                    x={bx - 8}
                    y={by - 8}
                    width={basinW + 16}
                    height={basinH + 16}
                    rx="30"
                    fill="#95805B"
                    opacity="0.82"
                  />
                  {/* Recessed river/reservoir basin water */}
                  <rect
                    x={bx}
                    y={by}
                    width={basinW}
                    height={basinH}
                    rx="24"
                    fill="url(#cageBasinWater)"
                    stroke="#0A3A44"
                    strokeWidth="2"
                  />
                  {/* Inner water shadow from north/west shoreline */}
                  <path
                    d={`M ${bx + 24} ${by + 2} L ${bx + basinW - 24} ${by + 2} Q ${bx + basinW - 2} ${by + 2} ${bx + basinW - 2} ${by + 24} L ${bx + basinW - 2} ${by + 30} Q ${bx + basinW - 8} ${by + 12} ${bx + basinW - 26} ${by + 12} L ${bx + 26} ${by + 12} Q ${bx + 10} ${by + 12} ${bx + 10} ${by + 30} L ${bx + 10} ${by + basinH - 22} L ${bx + 2} ${by + basinH - 22} L ${bx + 2} ${by + 24} Q ${bx + 2} ${by + 2} ${bx + 24} ${by + 2} Z`}
                    fill="#072D36"
                    opacity="0.34"
                  />
                  <rect
                    x={bx + 6}
                    y={by + 6}
                    width={basinW - 12}
                    height={basinH - 12}
                    rx="20"
                    fill="url(#waterCausticPattern)"
                  />
                  {/* Timber mooring catwalk pier connecting walkway to cage */}
                  <g>
                    <rect
                      x={cx - 14}
                      y={by - 14}
                      width="28"
                      height="36"
                      rx="2"
                      fill="#16352E"
                      opacity="0.32"
                      transform="translate(4, 5)"
                    />
                    <rect
                      x={cx - 14}
                      y={by - 14}
                      width="28"
                      height="34"
                      rx="2"
                      fill="#B08455"
                      stroke="#6E4E2D"
                      strokeWidth="1.2"
                    />
                    {[0, 6, 12, 18, 24].map((dy) => (
                      <line
                        key={dy}
                        x1={cx - 13}
                        y1={by - 9 + dy}
                        x2={cx + 13}
                        y2={by - 9 + dy}
                        stroke="#7B5934"
                        strokeWidth="1"
                      />
                    ))}
                    {/* Pier timber pilings */}
                    <circle cx={cx - 13} cy={by + 16} r="3.2" fill="#5D4023" />
                    <circle cx={cx + 13} cy={by + 16} r="3.2" fill="#5D4023" />
                  </g>
                </g>
              );
            })}

            {/* 2.5D Raised Concrete Platform under Tank Row (A01-A05) */}
            {tankDeckBounds && (
              <g>
                {/* Grounded deck drop shadow */}
                <rect
                  x={tankDeckBounds.x + 6}
                  y={tankDeckBounds.y + 12}
                  width={tankDeckBounds.width}
                  height={tankDeckBounds.height}
                  rx="14"
                  fill="#183828"
                  opacity="0.32"
                />
                {/* Extruded south concrete slab face (visible concrete thickness) */}
                <rect
                  x={tankDeckBounds.x}
                  y={tankDeckBounds.y + 8}
                  width={tankDeckBounds.width}
                  height={tankDeckBounds.height}
                  rx="14"
                  fill="#94A39F"
                  stroke="#687875"
                  strokeWidth="1.4"
                />
                {/* Top concrete deck surface */}
                <rect
                  x={tankDeckBounds.x}
                  y={tankDeckBounds.y}
                  width={tankDeckBounds.width}
                  height={tankDeckBounds.height - 2}
                  rx="13"
                  fill="url(#concreteDeckGrad)"
                  stroke="#F4F8F6"
                  strokeWidth="1.2"
                />
                <rect
                  x={tankDeckBounds.x}
                  y={tankDeckBounds.y}
                  width={tankDeckBounds.width}
                  height={tankDeckBounds.height - 2}
                  rx="13"
                  fill="url(#concreteSlabPattern)"
                />
                {/* Floor drainage grates along front edge of concrete deck */}
                {[0.2, 0.5, 0.8].map((frac, idx) => {
                  const gx = tankDeckBounds.x + tankDeckBounds.width * frac - 14;
                  const gy = tankDeckBounds.y + tankDeckBounds.height - 15;
                  return (
                    <g key={`grate-${idx}`}>
                      <rect
                        x={gx}
                        y={gy}
                        width="28"
                        height="7"
                        rx="1.5"
                        fill="#4C5B5A"
                      />
                      {[4, 9, 14, 19, 24].map((dx) => (
                        <line
                          key={dx}
                          x1={gx + dx}
                          y1={gy + 1}
                          x2={gx + dx}
                          y2={gy + 6}
                          stroke="#8FA09D"
                          strokeWidth="1"
                        />
                      ))}
                    </g>
                  );
                })}
              </g>
            )}

            {/* 2.5D Concrete Water Supply & Drainage Canal */}
            <g>
              {/* Canal south embankment shadow */}
              <rect
                x="44"
                y={canalY + 6}
                width={worldBounds.width - 88}
                height="26"
                rx="8"
                fill="#183A2B"
                opacity="0.24"
              />
              {/* Outer concrete canal curb */}
              <rect
                x="42"
                y={canalY - 3}
                width={worldBounds.width - 84}
                height="30"
                rx="8"
                fill="#C4CEC9"
                stroke="#7D8F8A"
                strokeWidth="1.4"
              />
              {/* Recessed interior concrete north wall of canal (2.5D depth) */}
              <rect
                x="48"
                y={canalY + 1}
                width={worldBounds.width - 96}
                height="22"
                rx="5"
                fill="#6C817E"
              />
              {/* Shimmering canal water */}
              <rect
                x="48"
                y={canalY + 6}
                width={worldBounds.width - 96}
                height="17"
                rx="4"
                fill="url(#canalWaterGrad)"
              />
              {/* Animated directional water current ripples */}
              <path
                d={`M 74 ${canalY + 13} L ${worldBounds.width - 70} ${canalY + 13}`}
                stroke="#B6F8EA"
                strokeWidth="1.5"
                strokeDasharray="16 14"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d={`M 96 ${canalY + 18} L ${worldBounds.width - 86} ${canalY + 18}`}
                stroke="#E2FDF6"
                strokeWidth="1"
                strokeDasharray="9 18"
                strokeLinecap="round"
                opacity="0.48"
              />

              {/* Two Concrete Footbridges spanning the canal */}
              {[324, 612].map((bx, idx) => (
                <g key={`bridge-${idx}`}>
                  <rect
                    x={bx + 2}
                    y={canalY - 1}
                    width="34"
                    height="32"
                    rx="3"
                    fill="#08282E"
                    opacity="0.32"
                  />
                  <rect
                    x={bx}
                    y={canalY - 5}
                    width="32"
                    height="34"
                    rx="3"
                    fill="#DDE4DF"
                    stroke="#7F908C"
                    strokeWidth="1.3"
                  />
                  {/* Bridge curb railings */}
                  <rect x={bx + 1} y={canalY - 4} width="3.5" height="32" fill="#A6B4B0" />
                  <rect x={bx + 27.5} y={canalY - 4} width="3.5" height="32" fill="#A6B4B0" />
                  <line
                    x1={bx + 5}
                    y1={canalY + 6}
                    x2={bx + 27}
                    y2={canalY + 6}
                    stroke="#A3B0AC"
                    strokeWidth="1"
                  />
                  <line
                    x1={bx + 5}
                    y1={canalY + 18}
                    x2={bx + 27}
                    y2={canalY + 18}
                    stroke="#A3B0AC"
                    strokeWidth="1"
                  />
                </g>
              ))}
            </g>

            {/* Visible PVC Water Pipe Manifold & Feeder Taps */}
            {tankDeckBounds && (
              <g>
                {/* Vertical riser pipe from pump house up to tank deck header */}
                <rect
                  x="57"
                  y={tankDeckBounds.pipeY}
                  width="7"
                  height={canalY - tankDeckBounds.pipeY + 6}
                  rx="3"
                  fill="#0E3440"
                  opacity="0.25"
                  transform="translate(3, 3)"
                />
                <rect
                  x="57"
                  y={tankDeckBounds.pipeY}
                  width="7"
                  height={canalY - tankDeckBounds.pipeY + 6}
                  rx="3"
                  fill="url(#pvcPipeHoriz)"
                  stroke="#1C5366"
                  strokeWidth="0.9"
                />

                {/* Main horizontal PVC supply header along north edge of tank deck */}
                <rect
                  x="57"
                  y={tankDeckBounds.pipeY}
                  width={tankDeckBounds.width - 14}
                  height="7"
                  rx="3.5"
                  fill="#0E3440"
                  opacity="0.24"
                  transform="translate(2, 3)"
                />
                <rect
                  x="57"
                  y={tankDeckBounds.pipeY}
                  width={tankDeckBounds.width - 14}
                  height="7"
                  rx="3.5"
                  fill="url(#pvcPipeVert)"
                  stroke="#1C5366"
                  strokeWidth="0.9"
                />

                {/* Individual PVC feeder spigots & shut-off valves into each tank */}
                {tankUnits.map((u) => {
                  const g = getUnitGeom(u);
                  const tapX = g.x + g.width * 0.5;
                  return (
                    <g key={`pipe-${u.id}`}>
                      {/* T-joint collar */}
                      <rect
                        x={tapX - 5}
                        y={tankDeckBounds.pipeY - 1}
                        width="10"
                        height="9"
                        rx="2"
                        fill="#2A6B80"
                        stroke="#153E4D"
                        strokeWidth="0.8"
                      />
                      {/* Short drop pipe into tank north rim */}
                      <rect
                        x={tapX - 2.6}
                        y={tankDeckBounds.pipeY + 6}
                        width="5.2"
                        height={Math.max(10, g.y - tankDeckBounds.pipeY + 4)}
                        rx="2"
                        fill="url(#pvcPipeHoriz)"
                        stroke="#1C5366"
                        strokeWidth="0.8"
                      />
                      <PipeValve x={tapX} y={tankDeckBounds.pipeY + 3.5} />
                    </g>
                  );
                })}

                {/* Secondary pond supply pipe running along north side of P01 & P02 */}
                {pondUnits.length > 0 && (
                  <g>
                    <rect
                      x="60"
                      y={canalY + 23}
                      width="430"
                      height="5.5"
                      rx="2.5"
                      fill="url(#pvcPipeVert)"
                      stroke="#1C5366"
                      strokeWidth="0.8"
                    />
                    {pondUnits.map((p) => {
                      const pg = getUnitGeom(p);
                      const px = pg.x + 36;
                      return (
                        <g key={`ppipe-${p.id}`}>
                          <rect
                            x={px - 2.2}
                            y={canalY + 25}
                            width="4.4"
                            height={Math.max(12, pg.y - (canalY + 25) + 12)}
                            rx="2"
                            fill="url(#pvcPipeHoriz)"
                            stroke="#1C5366"
                            strokeWidth="0.7"
                          />
                          <PipeValve x={px} y={canalY + 25.5} />
                        </g>
                      );
                    })}
                  </g>
                )}
              </g>
            )}

            {/* 2.5D Pump House & Electric Aerator Station (Left end of canal) */}
            <g transform={`translate(18, ${canalY - 22})`} filter="url(#farmSoftShadow)">
              {/* Concrete foundation pad */}
              <rect
                x="0"
                y="12"
                width="54"
                height="44"
                rx="4"
                fill="#B8C2BD"
                stroke="#6C7C77"
                strokeWidth="1.2"
              />
              {/* Extruded concrete walls */}
              <rect
                x="5"
                y="14"
                width="44"
                height="36"
                rx="2"
                fill="#E0DDD3"
                stroke="#6F746F"
                strokeWidth="1.2"
              />
              {/* Shaded south masonry face (visible height) */}
              <rect
                x="5"
                y="38"
                width="44"
                height="12"
                fill="#A8A79D"
                stroke="#696F6A"
                strokeWidth="1"
              />
              {/* Pump house steel door & louver vent on front face */}
              <rect x="11" y="40" width="11" height="10" rx="1" fill="#32505A" />
              <rect x="29" y="42" width="14" height="6" rx="1" fill="#5A6C6E" />
              <line x1="30" y1="44" x2="42" y2="44" stroke="#B6C6C7" strokeWidth="0.8" />
              <line x1="30" y1="46" x2="42" y2="46" stroke="#B6C6C7" strokeWidth="0.8" />

              {/* Pitched corrugated metal roof (2.5D two-tone slopes) */}
              <polygon
                points="2,20 52,20 49,3 5,3"
                fill="url(#roofLightSlope)"
                stroke="#14333C"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <polygon
                points="2,20 52,20 52,38 2,38"
                fill="url(#roofDarkSlope)"
                stroke="#14333C"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Corrugated roof ribs */}
              {[10, 18, 26, 34, 42].map((rx) => (
                <line
                  key={rx}
                  x1={rx}
                  y1="4"
                  x2={rx}
                  y2="37"
                  stroke="#8CEFD0"
                  strokeOpacity="0.2"
                  strokeWidth="1"
                />
              ))}
              {/* Roof ridge cap */}
              <line
                x1="2"
                y1="20"
                x2="52"
                y2="20"
                stroke="#9FE8D6"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* External electric motor pump cylinder next to canal intake */}
              <rect
                x="44"
                y="24"
                width="18"
                height="11"
                rx="3"
                fill="#1D758A"
                stroke="#0B333E"
                strokeWidth="1.2"
              />
              <rect x="47" y="26" width="8" height="3" rx="1" fill="#8AE0EE" opacity="0.7" />
              <circle cx="58" cy="29.5" r="3" fill="#E86F3A" stroke="#6E2214" strokeWidth="0.8" />
            </g>
          </g>

          {/* 3. Interactive 2.5D Farming Units (Exact coordinates, labels & interactions preserved) */}
          {farmMap.units.map((unit) => {
            const g = getUnitGeom(unit);
            const isSelected = unit.id === selectedUnitId;
            const isStocked = Boolean(unit.latest_cycle);
            const isDimmed = hasActiveSearch && !matchingUnitIds.has(unit.id);
            const isEarthenPond = unit.unit_type === 'pond';
            const isLinedPond = unit.unit_type === 'lined_pond';
            const isPond = isEarthenPond || isLinedPond;
            const isCircle = g.shape === 'circle' || unit.unit_type === 'cage';
            const speciesLabel = unit.latest_cycle
              ? speciesNameById[unit.latest_cycle.species_id] ?? unit.latest_cycle.species_id
              : null;

            const wallDepth = 10; // Visible 2.5D exterior vertical height for tanks
            const innerWallTop = 11; // Visible interior recessed north wall depth
            const innerWallLeft = 8; // Visible interior recessed west wall depth

            return (
              <g
                key={unit.id}
                data-farm-unit={unit.name}
                role="button"
                tabIndex={0}
                aria-label={`${unit.name}${speciesLabel ? ` - ${speciesLabel}` : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  focusUnit(unit);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    focusUnit(unit);
                  }
                }}
                onPointerDown={(e) => {
                  if (!editMode) return;
                  e.stopPropagation();
                  const pt = clientToSvgPoint(e.clientX, e.clientY);
                  onSelectUnit(unit.id);
                  setDraggingUnit({
                    unitId: unit.id,
                    startSvgX: pt.x,
                    startSvgY: pt.y,
                    origGeom: g,
                  });
                }}
                opacity={isDimmed ? 0.32 : 1}
                style={{ cursor: editMode ? 'move' : 'pointer' }}
              >
                {/* Selection glow halo */}
                {isSelected &&
                  (isCircle ? (
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2 + 2}
                      rx={g.width / 2 + 8}
                      ry={g.height / 2 + 8}
                      fill="none"
                      stroke="#FF7844"
                      strokeWidth="3.5"
                      strokeDasharray={editMode ? '7 4' : undefined}
                    />
                  ) : (
                    <rect
                      x={g.x - 6}
                      y={g.y - 6}
                      width={g.width + 12}
                      height={g.height + (isPond ? 14 : 20)}
                      rx={isPond ? 22 : 14}
                      fill="none"
                      stroke="#FF7844"
                      strokeWidth="3.5"
                      strokeDasharray={editMode ? '7 4' : undefined}
                    />
                  ))}

                {/* A. 2.5D CIRCULAR FLOATING CAGE (e.g. C01) */}
                {isCircle ? (
                  <g>
                    {/* Submerged cage shadow in basin water */}
                    <ellipse
                      cx={g.x + g.width / 2 + 6}
                      cy={g.y + g.height / 2 + 10}
                      rx={g.width / 2 + 2}
                      ry={g.height / 2 + 1}
                      fill="#062831"
                      opacity="0.38"
                    />
                    {/* Visible 2.5D extruded submerged collar skirt */}
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2 + 7}
                      rx={g.width / 2}
                      ry={g.height / 2}
                      fill="#163E47"
                      stroke="#0A252C"
                      strokeWidth="1.6"
                    />
                    {/* Outer floating HDPE walkway collar */}
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2}
                      ry={g.height / 2}
                      fill="#314B52"
                      stroke="#0A232A"
                      strokeWidth={isSelected ? '2.4' : '1.6'}
                    />
                    {/* Sunlit inner collar ring highlight */}
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2 - 4}
                      ry={g.height / 2 - 4}
                      fill="none"
                      stroke="#789A9E"
                      strokeWidth="1.8"
                    />
                    {/* Recessed cage interior water */}
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2 - 9}
                      ry={g.height / 2 - 9}
                      fill={isStocked ? 'url(#linedPondWater)' : 'url(#emptyTankFloor)'}
                    />
                    {/* Submerged net mesh & water caustics */}
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2 - 9}
                      ry={g.height / 2 - 9}
                      fill="url(#cageNetPattern)"
                    />
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2 - 11}
                      ry={g.height / 2 - 11}
                      fill="url(#waterCausticPattern)"
                    />
                    {/* Floating handrail stanchion posts around ring */}
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                      const rad = (deg * Math.PI) / 180;
                      const px = g.x + g.width / 2 + Math.cos(rad) * (g.width / 2 - 4);
                      const py = g.y + g.height / 2 + Math.sin(rad) * (g.height / 2 - 4);
                      return (
                        <circle
                          key={deg}
                          cx={px}
                          cy={py}
                          r="2.4"
                          fill="#E6F1EE"
                          stroke="#11313B"
                          strokeWidth="0.9"
                        />
                      );
                    })}
                    {/* Swimming catfish silhouettes inside stocked cage */}
                    {isStocked && (
                      <g pointerEvents="none" opacity="0.82">
                        <ellipse
                          cx={g.x + g.width * 0.44}
                          cy={g.y + g.height * 0.68}
                          rx="11"
                          ry="3.8"
                          fill="#093842"
                          opacity="0.45"
                        />
                        <path
                          d={`M ${g.x + g.width * 0.34} ${g.y + g.height * 0.64} Q ${g.x + g.width * 0.46} ${g.y + g.height * 0.59} ${g.x + g.width * 0.56} ${g.y + g.height * 0.64} Q ${g.x + g.width * 0.46} ${g.y + g.height * 0.69} ${g.x + g.width * 0.34} ${g.y + g.height * 0.64} Z`}
                          fill="#B6E6E2"
                        />
                        <path
                          d={`M ${g.x + g.width * 0.52} ${g.y + g.height * 0.36} Q ${g.x + g.width * 0.63} ${g.y + g.height * 0.32} ${g.x + g.width * 0.72} ${g.y + g.height * 0.37} Q ${g.x + g.width * 0.63} ${g.y + g.height * 0.41} ${g.x + g.width * 0.52} ${g.y + g.height * 0.36} Z`}
                          fill="#8CEFD0"
                          opacity="0.85"
                        />
                      </g>
                    )}
                  </g>
                ) : isPond ? (
                  /* B. 2.5D EARTHEN POND (P01) & HDPE-LINED POND (P02) */
                  <g>
                    {/* Grounded outer berm shadow */}
                    <rect
                      x={g.x + 6}
                      y={g.y + 10}
                      width={g.width}
                      height={g.height}
                      rx="20"
                      fill="#153523"
                      opacity="0.34"
                    />
                    {/* Sloped outer embankment (earthen soil vs dark HDPE liner) */}
                    <rect
                      x={g.x}
                      y={g.y + 4}
                      width={g.width}
                      height={g.height}
                      rx="18"
                      fill={isLinedPond ? '#33464E' : '#7C6645'}
                      stroke="#1F3633"
                      strokeWidth="1.4"
                    />
                    {/* Sunlit upper berm / liner rim */}
                    <rect
                      x={g.x}
                      y={g.y}
                      width={g.width}
                      height={g.height - 2}
                      rx="17"
                      fill={isLinedPond ? '#4F656D' : 'url(#earthenBermGrad)'}
                      stroke={isSelected ? '#072F3A' : isLinedPond ? '#283B43' : '#6F5838'}
                      strokeWidth={isSelected ? '2.2' : '1.4'}
                    />
                    {/* Visible inner recessed embankment slope (depth into pond basin) */}
                    <rect
                      x={g.x + 9}
                      y={g.y + 9}
                      width={g.width - 18}
                      height={g.height - 20}
                      rx="12"
                      fill={isLinedPond ? '#24353C' : '#6A583B'}
                    />
                    {/* Pond water surface */}
                    <rect
                      x={g.x + 12}
                      y={g.y + 15}
                      width={g.width - 24}
                      height={g.height - 28}
                      rx="9"
                      fill={
                        isStocked
                          ? isLinedPond
                            ? 'url(#linedPondWater)'
                            : 'url(#earthenPondWater)'
                          : 'url(#emptyTankFloor)'
                      }
                    />
                    {/* Water caustic ripple sheen */}
                    {isStocked && (
                      <rect
                        x={g.x + 12}
                        y={g.y + 15}
                        width={g.width - 24}
                        height={g.height - 28}
                        rx="9"
                        fill="url(#waterCausticPattern)"
                      />
                    )}
                    {/* Inner bank water depth shadow on north/west edge */}
                    <path
                      d={`M ${g.x + 20} ${g.y + 15} L ${g.x + g.width - 20} ${g.y + 15} L ${g.x + g.width - 20} ${g.y + 22} L ${g.x + 22} ${g.y + 22} L ${g.x + 22} ${g.y + g.height - 18} L ${g.x + 12} ${g.y + g.height - 18} L ${g.x + 12} ${g.y + 22} Q ${g.x + 12} ${g.y + 15} ${g.x + 20} ${g.y + 15} Z`}
                      fill="#072D33"
                      opacity="0.3"
                    />
                    {/* HDPE liner fold seams on P02 rim */}
                    {isLinedPond && (
                      <g stroke="#7C949C" strokeOpacity="0.45" strokeWidth="1">
                        <line x1={g.x + 56} y1={g.y + 1} x2={g.x + 56} y2={g.y + 14} />
                        <line x1={g.x + 112} y1={g.y + 1} x2={g.x + 112} y2={g.y + 14} />
                        <line x1={g.x + 168} y1={g.y + 1} x2={g.x + 168} y2={g.y + 14} />
                      </g>
                    )}
                    {/* Grass/reed tufts along earthen pond P01 rim */}
                    {isEarthenPond && (
                      <g pointerEvents="none" opacity="0.88">
                        <path
                          d={`M ${g.x + g.width - 24} ${g.y + 7} Q ${g.x + g.width - 20} ${g.y - 2} ${g.x + g.width - 15} ${g.y + 7} M ${g.x + g.width - 18} ${g.y + 8} Q ${g.x + g.width - 12} ${g.y} ${g.x + g.width - 9} ${g.y + 8}`}
                          stroke="#3E824D"
                          strokeWidth="2"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${g.x + 18} ${g.y + g.height - 5} Q ${g.x + 22} ${g.y + g.height - 13} ${g.x + 26} ${g.y + g.height - 5}`}
                          stroke="#3B7D49"
                          strokeWidth="2"
                          fill="none"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Detailed 2.5D Paddlewheel Aerator & Churning Foam */}
                    {isStocked && (
                      <g pointerEvents="none">
                        {/* Aerated foam wake behind paddlewheel */}
                        <ellipse
                          cx={g.x + g.width - 54}
                          cy={g.y + 42}
                          rx="26"
                          ry="10"
                          fill="#D9FCF4"
                          opacity="0.28"
                        />
                        <ellipse
                          cx={g.x + g.width - 46}
                          cy={g.y + 42}
                          rx="16"
                          ry="6"
                          fill="#F4FFFC"
                          opacity="0.45"
                        />
                        {/* Yellow/cream floating pontoons */}
                        <rect
                          x={g.x + g.width - 62}
                          y={g.y + 32}
                          width="34"
                          height="5"
                          rx="2.5"
                          fill="#F2D488"
                          stroke="#6B5324"
                          strokeWidth="0.9"
                        />
                        <rect
                          x={g.x + g.width - 62}
                          y={g.y + 47}
                          width="34"
                          height="5"
                          rx="2.5"
                          fill="#F2D488"
                          stroke="#6B5324"
                          strokeWidth="0.9"
                        />
                        {/* Central motor housing & paddlewheel blades */}
                        <rect
                          x={g.x + g.width - 51}
                          y={g.y + 36}
                          width="12"
                          height="12"
                          rx="2"
                          fill="#0E4A56"
                          stroke="#072830"
                          strokeWidth="0.9"
                        />
                        <line
                          x1={g.x + g.width - 57}
                          y1={g.y + 42}
                          x2={g.x + g.width - 33}
                          y2={g.y + 42}
                          stroke="#DFF8EF"
                          strokeWidth="2"
                          strokeDasharray="3 2"
                        />

                        {/* Pond creatures with underwater shadows */}
                        {isLinedPond ? (
                          /* Shrimp silhouettes in P02 */
                          <g opacity="0.88">
                            {[
                              { dx: 52, dy: g.height - 34 },
                              { dx: 88, dy: g.height - 48 },
                              { dx: 122, dy: g.height - 32 },
                            ].map((sh, i) => (
                              <g key={i}>
                                <ellipse
                                  cx={g.x + sh.dx + 2}
                                  cy={g.y + sh.dy + 5}
                                  rx="7"
                                  ry="2.5"
                                  fill="#062831"
                                  opacity="0.35"
                                />
                                <path
                                  d={`M ${g.x + sh.dx - 7} ${g.y + sh.dy + 2} Q ${g.x + sh.dx} ${g.y + sh.dy - 4} ${g.x + sh.dx + 8} ${g.y + sh.dy}`}
                                  stroke="#F5A67E"
                                  strokeWidth="3.2"
                                  strokeLinecap="round"
                                  fill="none"
                                />
                              </g>
                            ))}
                          </g>
                        ) : (
                          /* Tilapia school silhouettes in P01 */
                          <g opacity="0.88">
                            {[
                              { dx: 56, dy: g.height - 36, rx: 11 },
                              { dx: 88, dy: g.height - 50, rx: 9 },
                              { dx: 112, dy: g.height - 32, rx: 8.5 },
                            ].map((fi, i) => (
                              <g key={i}>
                                <ellipse
                                  cx={g.x + fi.dx + 3}
                                  cy={g.y + fi.dy + 6}
                                  rx={fi.rx}
                                  ry="3.6"
                                  fill="#06292A"
                                  opacity="0.38"
                                />
                                <ellipse
                                  cx={g.x + fi.dx}
                                  cy={g.y + fi.dy}
                                  rx={fi.rx}
                                  ry="4.2"
                                  fill="#BCEEE4"
                                />
                                <polygon
                                  points={`${g.x + fi.dx - fi.rx},${g.y + fi.dy} ${g.x + fi.dx - fi.rx - 5},${g.y + fi.dy - 3.5} ${g.x + fi.dx - fi.rx - 5},${g.y + fi.dy + 3.5}`}
                                  fill="#8AD9CE"
                                />
                              </g>
                            ))}
                          </g>
                        )}
                      </g>
                    )}
                  </g>
                ) : (
                  /* C. 2.5D RAISED CONCRETE TANK (A01-A05) WITH VISIBLE WALL DEPTH */
                  <g>
                    {/* Grounded cast shadow on concrete deck */}
                    <rect
                      x={g.x + 7}
                      y={g.y + wallDepth + 4}
                      width={g.width}
                      height={g.height}
                      rx="9"
                      fill="#18322E"
                      opacity="0.28"
                    />
                    {/* Visible 2.5D Extruded South Concrete Exterior Wall */}
                    <rect
                      x={g.x}
                      y={g.y + wallDepth}
                      width={g.width}
                      height={g.height}
                      rx="8"
                      fill="#8B9A98"
                      stroke="#4E6160"
                      strokeWidth="1.4"
                    />
                    {/* Right side bevel shading on extruded wall */}
                    <path
                      d={`M ${g.x + g.width - 8} ${g.y + 4} L ${g.x + g.width} ${g.y + 8} L ${g.x + g.width} ${g.y + g.height + wallDepth - 6} Q ${g.x + g.width} ${g.y + g.height + wallDepth} ${g.x + g.width - 8} ${g.y + g.height + wallDepth} Z`}
                      fill="#768684"
                      opacity="0.65"
                    />
                    {/* Top sunlit concrete tank rim */}
                    <rect
                      x={g.x}
                      y={g.y}
                      width={g.width}
                      height={g.height}
                      rx="8"
                      fill="#E5ECE9"
                      stroke={isSelected ? '#072F3A' : '#5F7270'}
                      strokeWidth={isSelected ? '2.2' : '1.4'}
                    />
                    {/* Crisp sunlit bevel on north/west concrete rim */}
                    <path
                      d={`M ${g.x + 8} ${g.y + 1.5} L ${g.x + g.width - 8} ${g.y + 1.5}`}
                      stroke="#FFFFFF"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      opacity="0.85"
                    />

                    {/* Recessed Interior Tank Cavity (shows real concrete wall thickness & depth) */}
                    <rect
                      x={g.x + 7}
                      y={g.y + 7}
                      width={g.width - 14}
                      height={g.height - 14}
                      rx="4"
                      fill="#95A5A2"
                      stroke="#6E807E"
                      strokeWidth="1"
                    />
                    {/* Interior north shaded concrete wall visible above water/floor */}
                    <rect
                      x={g.x + 7}
                      y={g.y + 7}
                      width={g.width - 14}
                      height={innerWallTop}
                      rx="2"
                      fill="#869895"
                    />
                    {/* Interior west concrete wall face */}
                    <polygon
                      points={`${g.x + 7},${g.y + 7} ${g.x + 7 + innerWallLeft},${g.y + 7 + innerWallTop} ${g.x + 7 + innerWallLeft},${g.y + g.height - 7} ${g.x + 7},${g.y + g.height - 7}`}
                      fill="#A4B4B1"
                    />

                    {/* Recessed Water Surface (Stocked) or Sloped Concrete Floor (Empty) */}
                    <rect
                      x={g.x + 7 + innerWallLeft}
                      y={g.y + 7 + innerWallTop}
                      width={g.width - 14 - innerWallLeft}
                      height={g.height - 14 - innerWallTop}
                      rx="2"
                      fill={isStocked ? 'url(#tankWater25D)' : 'url(#emptyTankFloor)'}
                    />

                    {isStocked ? (
                      <g pointerEvents="none">
                        {/* Water caustic ripple layer */}
                        <rect
                          x={g.x + 7 + innerWallLeft}
                          y={g.y + 7 + innerWallTop}
                          width={g.width - 14 - innerWallLeft}
                          height={g.height - 14 - innerWallTop}
                          rx="2"
                          fill="url(#waterCausticPattern)"
                        />
                        {/* Water-line shadow cast by interior concrete rim */}
                        <rect
                          x={g.x + 7 + innerWallLeft}
                          y={g.y + 7 + innerWallTop}
                          width={g.width - 14 - innerWallLeft}
                          height="5"
                          fill="#052E36"
                          opacity="0.28"
                        />
                        {/* Inlet water trickle rings below top PVC spigot */}
                        <ellipse
                          cx={g.x + g.width * 0.5}
                          cy={g.y + 7 + innerWallTop + 6}
                          rx="7"
                          ry="2.5"
                          fill="none"
                          stroke="#C4FBF0"
                          strokeWidth="1.1"
                          opacity="0.7"
                        />
                        {/* Mud-free nylon shelter bundle with underwater shadow */}
                        <g opacity="0.86">
                          <path
                            d={`M ${g.x + 22} ${g.y + g.height - 17} Q ${g.x + 34} ${g.y + g.height - 30} ${g.x + 48} ${g.y + g.height - 17}`}
                            stroke="#083840"
                            strokeWidth="4"
                            fill="none"
                            opacity="0.4"
                          />
                          <path
                            d={`M ${g.x + 22} ${g.y + g.height - 19} Q ${g.x + 34} ${g.y + g.height - 34} ${g.x + 48} ${g.y + g.height - 19}`}
                            stroke="#7AE8C8"
                            strokeWidth="1.8"
                            fill="none"
                          />
                          <path
                            d={`M ${g.x + 26} ${g.y + g.height - 18} Q ${g.x + 38} ${g.y + g.height - 31} ${g.x + 52} ${g.y + g.height - 18}`}
                            stroke="#56C9B0"
                            strokeWidth="1.5"
                            fill="none"
                          />
                        </g>
                        {/* Swimming golden Asian swamp eels + floor shadow */}
                        <g className="animate-aqua-swim-slow">
                          <path
                            d={`M ${g.x + 46} ${g.y + g.height * 0.68} C ${g.x + 62} ${g.y + g.height * 0.56} ${g.x + 82} ${g.y + g.height * 0.76} ${g.x + 104} ${g.y + g.height * 0.63}`}
                            stroke="#072D33"
                            strokeWidth="4"
                            strokeLinecap="round"
                            fill="none"
                            opacity="0.4"
                          />
                          <path
                            d={`M ${g.x + 44} ${g.y + g.height * 0.64} C ${g.x + 60} ${g.y + g.height * 0.52} ${g.x + 80} ${g.y + g.height * 0.72} ${g.x + 102} ${g.y + g.height * 0.59}`}
                            stroke="#F2B85E"
                            strokeWidth="3.8"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <path
                            d={`M ${g.x + 48} ${g.y + g.height * 0.63} C ${g.x + 62} ${g.y + g.height * 0.54} ${g.x + 78} ${g.y + g.height * 0.68} ${g.x + 98} ${g.y + g.height * 0.59}`}
                            stroke="#FCE2A6"
                            strokeWidth="1.3"
                            strokeLinecap="round"
                            fill="none"
                          />
                        </g>
                        {/* Corner white PVC overflow standpipe */}
                        <circle
                          cx={g.x + g.width - 17}
                          cy={g.y + g.height - 17}
                          r="3.6"
                          fill="#E6F4F1"
                          stroke="#255A66"
                          strokeWidth="1"
                        />
                        <circle
                          cx={g.x + g.width - 17}
                          cy={g.y + g.height - 17}
                          r="1.6"
                          fill="#124752"
                        />
                      </g>
                    ) : (
                      /* Empty concrete tank: subtle floor slope lines & center drain grate */
                      <g pointerEvents="none" opacity="0.65">
                        <line
                          x1={g.x + 7 + innerWallLeft}
                          y1={g.y + 7 + innerWallTop}
                          x2={g.x + g.width * 0.54}
                          y2={g.y + g.height * 0.62}
                          stroke="#8DA09C"
                          strokeWidth="0.9"
                        />
                        <line
                          x1={g.x + g.width - 7}
                          y1={g.y + 7 + innerWallTop}
                          x2={g.x + g.width * 0.54}
                          y2={g.y + g.height * 0.62}
                          stroke="#8DA09C"
                          strokeWidth="0.9"
                        />
                        <circle
                          cx={g.x + g.width * 0.54}
                          cy={g.y + g.height * 0.62}
                          r="4.5"
                          fill="#687B78"
                          stroke="#4C5E5B"
                          strokeWidth="0.9"
                        />
                        <circle
                          cx={g.x + g.width * 0.54}
                          cy={g.y + g.height * 0.62}
                          r="1.8"
                          fill="#2D3C3B"
                        />
                      </g>
                    )}
                  </g>
                )}

                {/* Crisp High-Contrast Unit Label Plate */}
                {isCircle ? (
                  <g pointerEvents="none">
                    <rect
                      x={g.x + g.width / 2 - 40}
                      y={g.y + g.height / 2 - 17}
                      width="80"
                      height={unit.latest_cycle ? 34 : 22}
                      rx="6"
                      fill="#072F3A"
                      fillOpacity="0.82"
                    />
                    <text
                      x={g.x + g.width / 2}
                      y={g.y + g.height / 2 - 2}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="12.5"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {unit.name}
                    </text>
                    {unit.latest_cycle && (
                      <text
                        x={g.x + g.width / 2}
                        y={g.y + g.height / 2 + 12}
                        textAnchor="middle"
                        fill="#A4F4DC"
                        fontSize="10"
                        fontWeight="500"
                      >
                        {unit.latest_cycle.stocked_count.toLocaleString()} {t('common.animals')}
                      </text>
                    )}
                  </g>
                ) : (
                  <g pointerEvents="none">
                    <rect
                      x={g.x + (isPond ? 18 : 18)}
                      y={g.y + (isPond ? 20 : 21)}
                      width={unit.latest_cycle ? 86 : 38}
                      height={unit.latest_cycle ? 32 : 19}
                      rx="5"
                      fill={isStocked ? '#072F3A' : '#F4F8F6'}
                      fillOpacity={isStocked ? '0.8' : '0.92'}
                    />
                    <text
                      x={g.x + (isPond ? 24 : 24)}
                      y={g.y + (isPond ? 34 : 34)}
                      fill={isStocked ? '#FFFFFF' : '#072F3A'}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {unit.name}
                    </text>
                    {unit.latest_cycle && (
                      <text
                        x={g.x + (isPond ? 24 : 24)}
                        y={g.y + (isPond ? 47 : 47)}
                        fill="#A4F4DC"
                        fontSize="10"
                        fontWeight="500"
                      >
                        {unit.latest_cycle.stocked_count.toLocaleString()} {t('common.animals')}
                      </text>
                    )}
                  </g>
                )}

                {/* Feeding confirmation burst animation */}
                {feedingBurstUnitId === unit.id && (
                  <g pointerEvents="none">
                    <circle
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      r="20"
                      fill="none"
                      stroke="#F1E5CB"
                      strokeWidth="2.8"
                      className="animate-aqua-ripple"
                      style={{
                        transformOrigin: `${g.x + g.width / 2}px ${g.y + g.height / 2}px`,
                      }}
                    />
                    {[-14, -4, 6, 15].map((dx, i) => (
                      <circle
                        key={i}
                        cx={g.x + g.width / 2 + dx}
                        cy={g.y + g.height / 2 - 8}
                        r="3.4"
                        fill="#E86F3A"
                        className="animate-aqua-feed-drop"
                        style={{ animationDelay: `${i * 70}ms` }}
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })}

          {/* 4. Illustrated Farmer Avatar standing beside selected unit */}
          {selectedGeom && !editMode && (
            <g
              pointerEvents="none"
              transform={`translate(${Math.max(28, selectedGeom.x - 16)}, ${selectedGeom.y + selectedGeom.height - 6})`}
            >
              {/* Grounded directional shadow */}
              <ellipse cx="4" cy="11" rx="11" ry="5" fill="#0A241E" opacity="0.34" />
              {/* Shoulders / teal farm shirt */}
              <ellipse cx="0" cy="4" rx="9.5" ry="6" fill="#0F7E79" stroke="#072F3A" strokeWidth="1.1" />
              {/* Woven conical Vietnamese nón lá hat */}
              <circle cx="0" cy="0" r="11.5" fill="#F1E0B6" stroke="#8C6B3B" strokeWidth="1.4" />
              <circle cx="0" cy="0" r="7.5" fill="none" stroke="#C5A368" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="2.2" fill="#8C6B3B" />
            </g>
          )}

          {/* 5. Lush Tropical Perimeter Vegetation (Palms, Banana Clusters & Reeds — never blocking units) */}
          <g pointerEvents="none">
            <TropicalPalm x={36} y={42} scale={1.08} rotation={12} />
            <TropicalBushCluster x={24} y={108} scale={0.95} />
            <TropicalPalm x={worldBounds.width - 38} y={46} scale={1.12} rotation={-18} />
            <TropicalBushCluster x={worldBounds.width - 30} y={128} scale={1.0} />
            <TropicalPalm x={38} y={worldBounds.height - 46} scale={1.15} rotation={28} />
            <TropicalBushCluster x={108} y={worldBounds.height - 34} scale={0.92} />
            <TropicalBushCluster x={worldBounds.width - 120} y={worldBounds.height - 38} scale={0.96} />
            <TropicalPalm
              x={worldBounds.width - 42}
              y={worldBounds.height - 52}
              scale={1.1}
              rotation={-32}
            />
            <TropicalBushCluster x={worldBounds.width - 32} y={248} scale={0.85} />
          </g>
        </svg>

        {editMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-lg bg-[#072F3A]/90 px-3 py-1.5 text-xs text-[#DFF8EF]">
            <Move className="h-3.5 w-3.5 text-[#8CEFD0]" />
            <span>
              {t('farm.editLayout')} · {t('farm.dragHint')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
