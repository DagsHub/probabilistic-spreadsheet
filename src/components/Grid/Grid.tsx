import { useCallback } from 'react';
import { Box, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { Cell as CellComponent } from '../Cell';
import { CellId, Cell, IDistribution } from '../../types';
import { coordToCellId, cellIdToCoord } from '../../utils/cellReference';

interface GridProps {
  cells: Record<CellId, Cell>;
  selectedCell: CellId | null;
  editingCell: CellId | null;
  editingValue: string;
  rows: number;
  cols: number;
  onSelectCell: (id: CellId) => void;
  onStartEdit: (id: CellId) => void;
  onCellChange: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
  onDistributionClick: (distribution: IDistribution, cellId: CellId) => void;
}

export function Grid({
  cells,
  selectedCell,
  editingCell,
  editingValue,
  rows,
  cols,
  onSelectCell,
  onStartEdit,
  onCellChange,
  onCommit,
  onCancel,
  onDistributionClick,
}: GridProps) {
  // Generate column headers (A, B, C, ...)
  const colHeaders = Array.from({ length: cols }, (_, i) => String.fromCharCode(65 + i));

  const handleNavigate = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      if (!selectedCell) return;

      const coord = cellIdToCoord(selectedCell);
      let newRow = coord.row;
      let newCol = coord.col;

      switch (direction) {
        case 'up':
          newRow = Math.max(0, coord.row - 1);
          break;
        case 'down':
          newRow = Math.min(rows - 1, coord.row + 1);
          break;
        case 'left':
          newCol = Math.max(0, coord.col - 1);
          break;
        case 'right':
          newCol = Math.min(cols - 1, coord.col + 1);
          break;
      }

      const newCellId = coordToCellId({ row: newRow, col: newCol });
      onSelectCell(newCellId);
    },
    [selectedCell, rows, cols, onSelectCell]
  );

  return (
    <Box sx={{ overflow: 'auto', flex: 1 }}>
      <Table
        size="small"
        sx={{
          tableLayout: 'fixed',
          width: 'auto',
          borderCollapse: 'collapse',
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell
              sx={{
                width: 40,
                minWidth: 40,
                bgcolor: 'grey.100',
                border: '1px solid',
                borderColor: 'divider',
                position: 'sticky',
                left: 0,
                top: 0,
                zIndex: 3,
              }}
            />
            {colHeaders.map((col) => (
              <TableCell
                key={col}
                align="center"
                sx={{
                  width: 85,
                  minWidth: 85,
                  maxWidth: 85,
                  bgcolor: 'grey.100',
                  fontWeight: 'bold',
                  fontSize: '0.75rem',
                  border: '1px solid',
                  borderColor: 'divider',
                  p: 0.5,
                  position: 'sticky',
                  top: 0,
                  zIndex: 2,
                }}
              >
                {col}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {Array.from({ length: rows }, (_, rowIndex) => (
            <TableRow key={rowIndex}>
              <TableCell
                sx={{
                  bgcolor: 'grey.100',
                  fontWeight: 'bold',
                  fontSize: '0.75rem',
                  textAlign: 'center',
                  border: '1px solid',
                  borderColor: 'divider',
                  p: 0.5,
                  position: 'sticky',
                  left: 0,
                  zIndex: 1,
                }}
              >
                {rowIndex + 1}
              </TableCell>
              {Array.from({ length: cols }, (_, colIndex) => {
                const cellId = coordToCellId({ row: rowIndex, col: colIndex });
                const cell = cells[cellId];
                const isSelected = selectedCell === cellId;
                const isEditing = editingCell === cellId;

                return (
                  <CellComponent
                    key={cellId}
                    cellId={cellId}
                    cell={cell}
                    isSelected={isSelected}
                    isEditing={isEditing}
                    editingValue={isEditing ? editingValue : ''}
                    onSelect={() => onSelectCell(cellId)}
                    onStartEdit={() => onStartEdit(cellId)}
                    onChange={onCellChange}
                    onCommit={onCommit}
                    onCancel={onCancel}
                    onDistributionClick={() => {
                      if (cell?.computedValue.kind === 'distribution') {
                        onDistributionClick(cell.computedValue.distribution, cellId);
                      }
                    }}
                    onNavigate={handleNavigate}
                  />
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
