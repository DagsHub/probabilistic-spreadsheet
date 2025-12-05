import { useReducer, useEffect, useCallback, useState, useMemo } from 'react';
import { SpreadsheetState, Cell, CellId, CellValue, IDistribution } from '../types';
import { evaluateSpreadsheet, parseCellFormula } from '../engine/evaluator';
import { useLocalStorage } from './useLocalStorage';
import { coordToCellId } from '../utils/cellReference';

const ROWS = 20;
const COLS = 20;
const STORAGE_KEY = 'probabilistic-excel-state';

// Serializable state for localStorage (without computed values)
interface SerializedState {
  cells: Record<CellId, { rawInput: string }>;
  selectedCell: CellId | null;
}

/**
 * Create initial empty cells
 */
function createInitialCells(): Record<CellId, Cell> {
  const cells: Record<CellId, Cell> = {};

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const id = coordToCellId({ row, col });
      cells[id] = {
        id,
        rawInput: '',
        formula: null,
        computedValue: { kind: 'empty' },
        dependencies: [],
      };
    }
  }

  return cells;
}

function createInitialState(): SpreadsheetState {
  return {
    cells: createInitialCells(),
    selectedCell: 'A1',
    editingCell: null,
    editingValue: '',
    dimensions: { rows: ROWS, cols: COLS },
  };
}

type Action =
  | { type: 'SELECT_CELL'; cellId: CellId }
  | { type: 'START_EDIT'; cellId: CellId }
  | { type: 'SET_EDITING_VALUE'; value: string }
  | { type: 'COMMIT_CELL' }
  | { type: 'CANCEL_EDIT' }
  | { type: 'UPDATE_COMPUTED_VALUES'; values: Record<CellId, CellValue> }
  | { type: 'LOAD_STATE'; cells: Record<CellId, Cell> }
  | { type: 'CLEAR_ALL' };

function reducer(state: SpreadsheetState, action: Action): SpreadsheetState {
  switch (action.type) {
    case 'SELECT_CELL':
      return {
        ...state,
        selectedCell: action.cellId,
        editingCell: null,
        editingValue: state.cells[action.cellId]?.rawInput ?? '',
      };

    case 'START_EDIT':
      return {
        ...state,
        editingCell: action.cellId,
        editingValue: state.cells[action.cellId]?.rawInput ?? '',
      };

    case 'SET_EDITING_VALUE':
      return {
        ...state,
        editingValue: action.value,
      };

    case 'COMMIT_CELL': {
      if (!state.selectedCell) return state;

      const cellId = state.selectedCell;
      const rawInput = state.editingValue;

      // Parse formula to extract dependencies
      const { dependencies } = parseCellFormula(rawInput);

      const updatedCell: Cell = {
        ...state.cells[cellId],
        rawInput,
        formula: rawInput.startsWith('=') ? rawInput : null,
        dependencies,
      };

      const newCells = {
        ...state.cells,
        [cellId]: updatedCell,
      };

      return {
        ...state,
        cells: newCells,
        editingCell: null,
      };
    }

    case 'CANCEL_EDIT':
      return {
        ...state,
        editingCell: null,
        editingValue: state.cells[state.selectedCell ?? '']?.rawInput ?? '',
      };

    case 'UPDATE_COMPUTED_VALUES': {
      const newCells = { ...state.cells };
      for (const [id, value] of Object.entries(action.values)) {
        if (newCells[id]) {
          newCells[id] = { ...newCells[id], computedValue: value };
        }
      }
      return { ...state, cells: newCells };
    }

    case 'LOAD_STATE':
      return {
        ...state,
        cells: action.cells,
        editingValue: action.cells[state.selectedCell ?? 'A1']?.rawInput ?? '',
      };

    case 'CLEAR_ALL':
      return createInitialState();

    default:
      return state;
  }
}

export function useSpreadsheet() {
  const [state, dispatch] = useReducer(reducer, null, createInitialState);

  // Load/save to localStorage
  const [savedState, setSavedState, isLoaded] = useLocalStorage<SerializedState | null>(
    STORAGE_KEY,
    null
  );

  // Modal state for distribution details
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDistribution, setModalDistribution] = useState<IDistribution | null>(null);
  const [modalCellId, setModalCellId] = useState<CellId | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    if (isLoaded && savedState?.cells) {
      const cells = createInitialCells();

      // Restore raw inputs and parse dependencies
      for (const [id, saved] of Object.entries(savedState.cells)) {
        if (cells[id] && saved.rawInput) {
          const { dependencies } = parseCellFormula(saved.rawInput);
          cells[id] = {
            ...cells[id],
            rawInput: saved.rawInput,
            formula: saved.rawInput.startsWith('=') ? saved.rawInput : null,
            dependencies,
          };
        }
      }

      dispatch({ type: 'LOAD_STATE', cells });
    }
  }, [isLoaded]); // Only run when loaded status changes

  // Save to localStorage when cells change
  useEffect(() => {
    if (!isLoaded) return;

    const toSave: SerializedState = {
      cells: {},
      selectedCell: state.selectedCell,
    };

    // Only save non-empty cells
    for (const [id, cell] of Object.entries(state.cells)) {
      if (cell.rawInput) {
        toSave.cells[id] = { rawInput: cell.rawInput };
      }
    }

    setSavedState(toSave);
  }, [state.cells, state.selectedCell, isLoaded, setSavedState]);

  // Re-evaluate all cells when cell inputs change
  useEffect(() => {
    const results = evaluateSpreadsheet(state.cells);
    dispatch({ type: 'UPDATE_COMPUTED_VALUES', values: results });
  }, [
    // Create a stable dependency on rawInputs only
    useMemo(
      () =>
        Object.entries(state.cells)
          .map(([id, cell]) => `${id}:${cell.rawInput}`)
          .join('|'),
      [state.cells]
    ),
  ]);

  // Actions
  const selectCell = useCallback((cellId: CellId) => {
    dispatch({ type: 'SELECT_CELL', cellId });
  }, []);

  const startEdit = useCallback((cellId: CellId) => {
    dispatch({ type: 'START_EDIT', cellId });
  }, []);

  const setEditingValue = useCallback((value: string) => {
    dispatch({ type: 'SET_EDITING_VALUE', value });
  }, []);

  const commitCell = useCallback(() => {
    dispatch({ type: 'COMMIT_CELL' });
  }, []);

  const cancelEdit = useCallback(() => {
    dispatch({ type: 'CANCEL_EDIT' });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  const openDistributionModal = useCallback((dist: IDistribution, cellId: CellId) => {
    setModalDistribution(dist);
    setModalCellId(cellId);
    setModalOpen(true);
  }, []);

  const closeDistributionModal = useCallback(() => {
    setModalOpen(false);
    setModalDistribution(null);
    setModalCellId(null);
  }, []);

  return {
    cells: state.cells,
    selectedCell: state.selectedCell,
    editingCell: state.editingCell,
    editingValue: state.editingValue,
    dimensions: state.dimensions,
    selectCell,
    startEdit,
    setEditingValue,
    commitCell,
    cancelEdit,
    clearAll,
    modalOpen,
    modalDistribution,
    modalCellId,
    openDistributionModal,
    closeDistributionModal,
  };
}
