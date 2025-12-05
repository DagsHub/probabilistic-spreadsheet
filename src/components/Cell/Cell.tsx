import { useRef, useEffect } from 'react';
import { TableCell, TextField, Box, Typography } from '@mui/material';
import { Cell as CellType, CellId, CellValue } from '../../types';
import { Sparkline } from '../DistributionView/Sparkline';

interface CellProps {
  cellId: CellId;
  cell: CellType | undefined;
  isSelected: boolean;
  isEditing: boolean;
  editingValue: string;
  onSelect: () => void;
  onStartEdit: () => void;
  onChange: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
  onDistributionClick: () => void;
  onNavigate: (direction: 'up' | 'down' | 'left' | 'right') => void;
}

function formatNumber(n: number): string {
  if (!isFinite(n)) return 'ERR';
  if (Number.isInteger(n)) return n.toString();
  if (Math.abs(n) < 0.0001 && n !== 0) return n.toExponential(2);
  if (Math.abs(n) >= 10000) return n.toExponential(2);
  return n.toFixed(4);
}

function CellDisplay({
  value,
  onDistributionClick,
}: {
  value: CellValue;
  onDistributionClick: () => void;
}) {
  switch (value.kind) {
    case 'empty':
      return null;

    case 'number':
      return (
        <Box
          sx={{
            fontSize: '0.8rem',
            textAlign: 'right',
            fontFamily: 'monospace',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {formatNumber(value.value)}
        </Box>
      );

    case 'text':
      return (
        <Box
          sx={{
            fontSize: '0.75rem',
            textAlign: 'left',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {value.value}
        </Box>
      );

    case 'distribution':
      return (
        <Sparkline
          distribution={value.distribution}
          onClick={onDistributionClick}
          height={22}
          width={75}
        />
      );

    case 'error':
      return (
        <Typography
          sx={{
            fontSize: '0.75rem',
            color: 'error.main',
            fontWeight: 'bold',
          }}
        >
          {value.error}
        </Typography>
      );
  }
}

export function Cell({
  cellId: _cellId,
  cell,
  isSelected,
  isEditing,
  editingValue,
  onSelect,
  onStartEdit,
  onChange,
  onCommit,
  onCancel,
  onDistributionClick,
  onNavigate,
}: CellProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isSelected) {
      onSelect();
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onStartEdit();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (isEditing) {
      if (e.key === 'Enter') {
        e.preventDefault();
        onCommit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        onCommit();
        onNavigate(e.shiftKey ? 'left' : 'right');
      }
    } else if (isSelected) {
      if (e.key === 'Enter' || e.key === 'F2') {
        e.preventDefault();
        onStartEdit();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onNavigate('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onNavigate('down');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate('right');
      } else if (e.key === 'Tab') {
        e.preventDefault();
        onNavigate(e.shiftKey ? 'left' : 'right');
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onChange('');
        onCommit();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        // Start editing on any printable character
        e.preventDefault();
        onChange(e.key);
        onStartEdit();
      }
    }
  };

  const computedValue = cell?.computedValue ?? { kind: 'empty' as const };

  return (
    <TableCell
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      tabIndex={isSelected ? 0 : -1}
      sx={{
        p: 0.5,
        height: 28,
        minWidth: 85,
        maxWidth: 85,
        width: 85,
        overflow: 'hidden',
        border: '1px solid',
        borderColor: isSelected ? 'primary.main' : 'divider',
        borderWidth: isSelected ? 2 : 1,
        bgcolor: isSelected ? 'primary.50' : 'background.paper',
        cursor: 'cell',
        outline: 'none',
        '&:focus': {
          outline: 'none',
        },
      }}
    >
      {isEditing ? (
        <TextField
          inputRef={inputRef}
          variant="standard"
          size="small"
          fullWidth
          value={editingValue}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={onCommit}
          InputProps={{
            disableUnderline: true,
            sx: {
              fontSize: '0.8rem',
              fontFamily: 'monospace',
              p: 0,
            },
          }}
          sx={{
            '& input': {
              p: 0,
            },
          }}
        />
      ) : (
        <CellDisplay value={computedValue} onDistributionClick={onDistributionClick} />
      )}
    </TableCell>
  );
}
