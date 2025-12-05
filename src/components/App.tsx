import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { Box, Typography, IconButton, Tooltip, AppBar, Toolbar } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { FormulaBar } from './FormulaBar';
import { Grid } from './Grid';
import { DistributionModal } from './DistributionView';
import { useSpreadsheet } from '../hooks';
import { useState } from 'react';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2',
      50: '#e3f2fd',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
  components: {
    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: '4px',
        },
      },
    },
  },
});

function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <Box
      onClick={onClose}
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        bgcolor: 'rgba(0,0,0,0.5)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Box
        onClick={(e) => e.stopPropagation()}
        sx={{
          bgcolor: 'background.paper',
          p: 3,
          borderRadius: 2,
          maxWidth: 600,
          maxHeight: '80vh',
          overflow: 'auto',
        }}
      >
        <Typography variant="h6" gutterBottom>
          Probabilistic Excel - Help
        </Typography>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 1, color: 'primary.main' }}>
          Distribution Functions
        </Typography>
        <Typography variant="body2" component="div">
          <code>=NORMAL(mean, stdev)</code> - Normal distribution
          <br />
          <code>=LOGNORMAL(mu, sigma)</code> - Log-normal distribution
          <br />
          <code>=UNIFORM(min, max)</code> - Uniform distribution
        </Typography>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 1, color: 'primary.main' }}>
          Statistical Functions
        </Typography>
        <Typography variant="body2" component="div">
          <code>=MEAN(cell)</code> - Expected value
          <br />
          <code>=MEDIAN(cell)</code> - 50th percentile
          <br />
          <code>=STDEV(cell)</code> - Standard deviation
          <br />
          <code>=PERCENTILE(cell, p)</code> - p-th percentile (0-100)
          <br />
          <code>=PROB(cell, "&gt;", value)</code> - P(X &gt; value)
        </Typography>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 1, color: 'primary.main' }}>
          Operations
        </Typography>
        <Typography variant="body2" component="div">
          <code>+</code> <code>-</code> <code>*</code> <code>/</code> <code>^</code> - Arithmetic
          <br />
          <code>=SUM(A1:A10)</code> - Sum of range
          <br />
          <code>=A1 + B1</code> - Cell references (independent samples)
        </Typography>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 1, color: 'primary.main' }}>
          Tips
        </Typography>
        <Typography variant="body2">
          • Click a distribution cell to see detailed statistics
          <br />
          • Each cell reference is an independent sample
          <br />
          • Use arrow keys to navigate, Enter to edit
          <br />• Data auto-saves to your browser
        </Typography>
      </Box>
    </Box>
  );
}

export function App() {
  const spreadsheet = useSpreadsheet();
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
        }}
      >
        <AppBar position="static" elevation={0} sx={{ bgcolor: 'primary.main' }}>
          <Toolbar variant="dense">
            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              Probabilistic Excel
            </Typography>
            <Tooltip title="Help">
              <IconButton color="inherit" onClick={() => setHelpOpen(true)} size="small">
                <HelpOutlineIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Clear all">
              <IconButton
                color="inherit"
                onClick={() => {
                  if (window.confirm('Clear all cells? This cannot be undone.')) {
                    spreadsheet.clearAll();
                  }
                }}
                size="small"
              >
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          </Toolbar>
        </AppBar>

        <FormulaBar
          value={spreadsheet.editingValue}
          selectedCell={spreadsheet.selectedCell}
          onChange={spreadsheet.setEditingValue}
          onSubmit={spreadsheet.commitCell}
          onCancel={spreadsheet.cancelEdit}
        />

        <Grid
          cells={spreadsheet.cells}
          selectedCell={spreadsheet.selectedCell}
          editingCell={spreadsheet.editingCell}
          editingValue={spreadsheet.editingValue}
          rows={spreadsheet.dimensions.rows}
          cols={spreadsheet.dimensions.cols}
          onSelectCell={spreadsheet.selectCell}
          onStartEdit={spreadsheet.startEdit}
          onCellChange={spreadsheet.setEditingValue}
          onCommit={spreadsheet.commitCell}
          onCancel={spreadsheet.cancelEdit}
          onDistributionClick={spreadsheet.openDistributionModal}
        />

        <DistributionModal
          open={spreadsheet.modalOpen}
          distribution={spreadsheet.modalDistribution}
          cellId={spreadsheet.modalCellId ?? undefined}
          onClose={spreadsheet.closeDistributionModal}
        />

        <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      </Box>
    </ThemeProvider>
  );
}
