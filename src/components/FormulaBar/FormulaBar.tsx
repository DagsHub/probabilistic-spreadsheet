import { Box, TextField, Typography, Paper } from '@mui/material';
import { CellId } from '../../types';

interface FormulaBarProps {
  value: string;
  selectedCell: CellId | null;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export function FormulaBar({ value, selectedCell, onChange, onSubmit, onCancel }: FormulaBarProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    } else if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        display: 'flex',
        alignItems: 'center',
        p: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          minWidth: 50,
          px: 1.5,
          py: 0.5,
          bgcolor: 'grey.100',
          borderRadius: 1,
          mr: 1,
          textAlign: 'center',
        }}
      >
        <Typography variant="body2" fontWeight="bold" fontFamily="monospace">
          {selectedCell ?? ''}
        </Typography>
      </Box>
      <Typography
        sx={{
          mx: 1,
          color: 'text.secondary',
          fontStyle: 'italic',
          fontSize: '0.9rem',
        }}
      >
        fx
      </Typography>
      <TextField
        fullWidth
        size="small"
        variant="outlined"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Enter value or formula (e.g., =NORMAL(10, 2) or =A1 + B1)"
        sx={{
          '& .MuiOutlinedInput-root': {
            fontFamily: 'monospace',
            fontSize: '0.9rem',
          },
        }}
      />
    </Paper>
  );
}
