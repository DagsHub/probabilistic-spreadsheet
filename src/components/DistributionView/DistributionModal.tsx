import { useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Box,
  Typography,
  IconButton,
  Divider,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { BarChart } from '@mui/x-charts/BarChart';
import { IDistribution } from '../../types';

interface DistributionModalProps {
  open: boolean;
  distribution: IDistribution | null;
  cellId?: string;
  onClose: () => void;
}

interface StatRowProps {
  label: string;
  value: number;
}

function StatRow({ label, value }: StatRowProps) {
  const formatted = formatNumber(value);
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, py: 0.25 }}>
      <Typography variant="body2" color="text.secondary">
        {label}:
      </Typography>
      <Typography variant="body2" fontFamily="monospace">
        {formatted}
      </Typography>
    </Box>
  );
}

function formatNumber(n: number): string {
  if (!isFinite(n)) return 'N/A';
  if (Math.abs(n) < 0.0001 && n !== 0) return n.toExponential(3);
  if (Math.abs(n) >= 10000) return n.toExponential(3);
  return n.toFixed(4);
}

/**
 * Compute histogram data from samples
 */
function computeHistogram(
  samples: number[],
  bins: number
): { binLabels: string[]; counts: number[] } {
  if (samples.length === 0) {
    return { binLabels: [], counts: [] };
  }

  // Use percentiles to avoid outlier issues
  const sorted = [...samples].sort((a, b) => a - b);
  const p1Idx = Math.floor(sorted.length * 0.01);
  const p99Idx = Math.floor(sorted.length * 0.99);
  const min = sorted[p1Idx];
  const max = sorted[Math.min(p99Idx, sorted.length - 1)];

  if (max <= min) {
    return { binLabels: [formatNumber(min)], counts: [samples.length] };
  }

  const binWidth = (max - min) / bins;
  const counts = new Array(bins).fill(0);
  const binLabels: string[] = [];

  for (let i = 0; i < bins; i++) {
    const binStart = min + i * binWidth;
    binLabels.push(formatNumber(binStart));
  }

  for (const sample of samples) {
    if (sample >= min && sample <= max) {
      const binIndex = Math.min(bins - 1, Math.floor((sample - min) / binWidth));
      counts[binIndex]++;
    }
  }

  return { binLabels, counts };
}

export function DistributionModal({ open, distribution, cellId, onClose }: DistributionModalProps) {
  const { histogramData, stats } = useMemo(() => {
    if (!distribution) {
      return { histogramData: { binLabels: [], counts: [] }, stats: null };
    }

    // Get samples for histogram
    const samples =
      distribution.type === 'empirical'
        ? (distribution as any).samples
        : distribution.sample(10000);

    const histogramData = computeHistogram(samples, 40);

    const stats = {
      mean: distribution.mean(),
      median: distribution.median(),
      stdev: distribution.stdev(),
      p5: distribution.percentile(5),
      p10: distribution.percentile(10),
      p25: distribution.percentile(25),
      p75: distribution.percentile(75),
      p90: distribution.percentile(90),
      p95: distribution.percentile(95),
    };

    return { histogramData, stats };
  }, [distribution]);

  if (!distribution || !stats) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">
          Distribution Details {cellId && `(${cellId})`}
        </Typography>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3 }}>
          <Box sx={{ flex: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              Probability Density
            </Typography>
            <Box sx={{ height: 300, width: '100%' }}>
              {histogramData.counts.length > 0 ? (
                <BarChart
                  xAxis={[
                    {
                      data: histogramData.binLabels,
                      scaleType: 'band',
                      tickLabelStyle: { fontSize: 10, angle: 45 },
                    },
                  ]}
                  series={[
                    {
                      data: histogramData.counts,
                      color: '#1976d2',
                    },
                  ]}
                  height={300}
                  margin={{ left: 50, right: 20, top: 20, bottom: 60 }}
                />
              ) : (
                <Box
                  sx={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography color="text.secondary">No data to display</Typography>
                </Box>
              )}
            </Box>
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography variant="subtitle2" gutterBottom>
              Statistics
            </Typography>
            <Box sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 1 }}>
              <StatRow label="Mean" value={stats.mean} />
              <StatRow label="Median" value={stats.median} />
              <StatRow label="Std Dev" value={stats.stdev} />
              <Divider sx={{ my: 1 }} />
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Percentiles
              </Typography>
              <StatRow label="5th" value={stats.p5} />
              <StatRow label="10th" value={stats.p10} />
              <StatRow label="25th" value={stats.p25} />
              <StatRow label="75th" value={stats.p75} />
              <StatRow label="90th" value={stats.p90} />
              <StatRow label="95th" value={stats.p95} />
            </Box>

            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Distribution Type
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {distribution.type.charAt(0).toUpperCase() + distribution.type.slice(1)}
              </Typography>
            </Box>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
