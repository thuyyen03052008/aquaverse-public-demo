import type { FarmMapUnit, GeometryInput } from '../types/api';

export const MAP_PADDING_X = 68;
export const MAP_PADDING_Y = 76;
export const DEFAULT_UNIT_WIDTH = 136;
export const DEFAULT_UNIT_HEIGHT = 96;
export const UNIT_GAP_X = 28;
export const UNIT_GAP_Y = 28;

export interface GeneratedUnitPosition {
  name: string;
  geometry: GeometryInput;
}

export function generateGridPositions(
  rows: number,
  columns: number,
  prefix: string,
  unitType: 'tank' | 'pond' | 'cage',
  startIndex = 1
): GeneratedUnitPosition[] {
  const safeRows = Math.max(1, Math.min(25, Math.round(rows)));
  const safeCols = Math.max(1, Math.min(25, Math.round(columns)));
  const cleanPrefix = prefix.trim() || 'A';

  const width = unitType === 'pond' ? 168 : unitType === 'cage' ? 124 : DEFAULT_UNIT_WIDTH;
  const height = unitType === 'pond' ? 114 : unitType === 'cage' ? 104 : DEFAULT_UNIT_HEIGHT;
  const shape: 'rectangle' | 'circle' = unitType === 'cage' ? 'circle' : 'rectangle';

  const result: GeneratedUnitPosition[] = [];
  let seq = startIndex;

  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      const padded = String(seq).padStart(2, '0');
      result.push({
        name: `${cleanPrefix}${padded}`,
        geometry: {
          x: MAP_PADDING_X + c * (width + UNIT_GAP_X),
          y: MAP_PADDING_Y + r * (height + UNIT_GAP_Y),
          width,
          height,
          shape,
        },
      });
      seq += 1;
    }
  }

  return result;
}

export function arrangeUnitsInGrid(
  units: FarmMapUnit[],
  columns: number
): FarmMapUnit[] {
  const safeCols = Math.max(1, Math.min(25, Math.round(columns)));
  return units.map((unit, index) => {
    const col = index % safeCols;
    const row = Math.floor(index / safeCols);
    const width = Math.max(55, Math.min(600, unit.geometry.width || DEFAULT_UNIT_WIDTH));
    const height = Math.max(55, Math.min(600, unit.geometry.height || DEFAULT_UNIT_HEIGHT));
    return {
      ...unit,
      geometry: {
        ...unit.geometry,
        x: MAP_PADDING_X + col * (DEFAULT_UNIT_WIDTH + 34),
        y: MAP_PADDING_Y + row * (DEFAULT_UNIT_HEIGHT + 34),
        width,
        height,
      },
    };
  });
}

export function clampGeometry(input: GeometryInput): GeometryInput {
  return {
    x: Math.max(0, Math.min(20000, Math.round(input.x))),
    y: Math.max(0, Math.min(20000, Math.round(input.y))),
    width: Math.max(55, Math.min(600, Math.round(input.width))),
    height: Math.max(55, Math.min(600, Math.round(input.height))),
    shape: input.shape === 'circle' ? 'circle' : 'rectangle',
  };
}
