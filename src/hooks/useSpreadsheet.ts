import { useReducer, useEffect, useCallback, useState, useMemo } from 'react';
import { SpreadsheetState, Cell, CellId, CellValue, IDistribution } from '../types';
import { evaluateSpreadsheet, parseCellFormula } from '../engine/evaluator';
import { useLocalStorage } from './useLocalStorage';
import { coordToCellId } from '../utils/cellReference';

const ROWS = 25;
const COLS = 10;
const STORAGE_KEY = 'probabilistic-excel-state';

/**
 * Default content demonstrating a probabilistic cash runway model
 */
const DEFAULT_CONTENT: Record<string, string> = {
  // Title and headers
  A1: 'Startup Cash Runway Model',

  // Starting cash section
  A3: 'Starting Cash',
  B3: '500000',

  // Monthly burn section
  A5: 'Month',
  B5: 'Burn Rate',
  C5: 'Cumulative',

  // Month labels and burn rates (probabilistic)
  A6: '1',
  B6: '=LOGNORMAL(10.8, 0.2)',  // ~$50k mean, right-skewed
  C6: '=B6',

  A7: '2',
  B7: '=LOGNORMAL(10.8, 0.2)',
  C7: '=C6 + B7',

  A8: '3',
  B8: '=LOGNORMAL(10.9, 0.2)',  // Slight growth
  C8: '=C7 + B8',

  A9: '4',
  B9: '=LOGNORMAL(10.9, 0.2)',
  C9: '=C8 + B9',

  A10: '5',
  B10: '=LOGNORMAL(11.0, 0.25)',  // More uncertainty
  C10: '=C9 + B10',

  A11: '6',
  B11: '=LOGNORMAL(11.0, 0.25)',
  C11: '=C10 + B11',

  A12: '7',
  B12: '=LOGNORMAL(11.1, 0.3)',  // Growing burn & uncertainty
  C12: '=C11 + B12',

  A13: '8',
  B13: '=LOGNORMAL(11.1, 0.3)',
  C13: '=C12 + B13',

  A14: '9',
  B14: '=LOGNORMAL(11.2, 0.3)',
  C14: '=C13 + B14',

  A15: '10',
  B15: '=LOGNORMAL(11.2, 0.35)',
  C15: '=C14 + B15',

  A16: '11',
  B16: '=LOGNORMAL(11.3, 0.35)',
  C16: '=C15 + B16',

  A17: '12',
  B17: '=LOGNORMAL(11.3, 0.35)',
  C17: '=C16 + B17',

  // Summary statistics
  A19: 'Total 12-mo Burn',
  B19: '=C17',

  A20: 'Cash Remaining',
  B20: '=B3 - C17',

  // Key metrics
  E3: 'Key Metrics',

  E5: 'Mean Total Burn',
  F5: '=MEAN(C17)',

  E6: 'Median Burn',
  F6: '=MEDIAN(C17)',

  E7: 'Std Dev',
  F7: '=STDEV(C17)',

  E9: 'P(Run out of cash)',
  F9: '=PROB(C17, ">", B3)',

  E11: '5th %ile Burn',
  F11: '=PERCENTILE(C17, 5)',

  E12: '95th %ile Burn',
  F12: '=PERCENTILE(C17, 95)',

  E14: 'Mean Remaining',
  F14: '=MEAN(B20)',

  E15: 'Worst Case (95%)',
  F15: '=PERCENTILE(B20, 5)',
};

// Serializable state for localStorage (without computed values)
interface SerializedState {
  cells: Record<CellId, { rawInput: string }>;
  selectedCell: CellId | null;
}

/**
 * Create initial empty cells
 */
function createInitialCells(withDefaultContent = false): Record<CellId, Cell> {
  const cells: Record<CellId, Cell> = {};

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const id = coordToCellId({ row, col });
      const defaultValue = withDefaultContent ? (DEFAULT_CONTENT[id] || '') : '';
      const { dependencies } = defaultValue ? parseCellFormula(defaultValue) : { dependencies: [] };

      cells[id] = {
        id,
        rawInput: defaultValue,
        formula: defaultValue.startsWith('=') ? defaultValue : null,
        computedValue: { kind: 'empty' },
        dependencies,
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

  // Load from localStorage on mount, or use default content if empty
  useEffect(() => {
    if (isLoaded) {
      if (savedState?.cells && Object.keys(savedState.cells).length > 0) {
        // Restore from saved state
        const cells = createInitialCells();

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
      } else {
        // No saved state - load default content
        const cells = createInitialCells(true);
        dispatch({ type: 'LOAD_STATE', cells });
      }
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
