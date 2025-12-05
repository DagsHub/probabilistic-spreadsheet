import { CellCoord, CellId } from '../types';

/**
 * Convert cell ID (e.g., "A1", "AA10") to coordinates
 */
export function cellIdToCoord(id: string): CellCoord {
  const match = id.match(/^([A-Z]+)(\d+)$/);
  if (!match) {
    throw new Error(`Invalid cell reference: ${id}`);
  }

  const colStr = match[1];
  const rowStr = match[2];

  // Convert column letters to number (A=0, B=1, ..., Z=25, AA=26, ...)
  let col = 0;
  for (let i = 0; i < colStr.length; i++) {
    col = col * 26 + (colStr.charCodeAt(i) - 64);
  }
  col -= 1; // 0-indexed

  const row = parseInt(rowStr, 10) - 1; // 0-indexed

  return { row, col };
}

/**
 * Convert coordinates to cell ID
 */
export function coordToCellId(coord: CellCoord): CellId {
  let col = coord.col;
  let colStr = '';

  do {
    colStr = String.fromCharCode(65 + (col % 26)) + colStr;
    col = Math.floor(col / 26) - 1;
  } while (col >= 0);

  return `${colStr}${coord.row + 1}`;
}

/**
 * Expand a range into a list of cell IDs
 */
export function expandRange(start: CellCoord, end: CellCoord): CellId[] {
  const cells: CellId[] = [];
  const minRow = Math.min(start.row, end.row);
  const maxRow = Math.max(start.row, end.row);
  const minCol = Math.min(start.col, end.col);
  const maxCol = Math.max(start.col, end.col);

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      cells.push(coordToCellId({ row, col }));
    }
  }

  return cells;
}

/**
 * Check if a string looks like a cell reference
 */
export function isCellReference(str: string): boolean {
  return /^[A-Z]+[0-9]+$/.test(str);
}
