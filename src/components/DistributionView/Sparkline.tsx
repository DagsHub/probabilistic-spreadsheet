import { useMemo } from 'react';
import { SparkLineChart } from '@mui/x-charts/SparkLineChart';
import { Box } from '@mui/material';
import { IDistribution } from '../../types';

interface SparklineProps {
  distribution: IDistribution;
  width?: number;
  height?: number;
  onClick?: () => void;
}

/**
 * Generate PDF curve data for a distribution
 */
function getPdfCurveData(dist: IDistribution, numPoints: number = 50): number[] {
  const range = dist.getDisplayRange();

  // Handle edge case where range is invalid
  if (range.max <= range.min || !isFinite(range.min) || !isFinite(range.max)) {
    return Array(numPoints).fill(0);
  }

  const step = (range.max - range.min) / (numPoints - 1);
  const data: number[] = [];

  for (let i = 0; i < numPoints; i++) {
    const x = range.min + i * step;
    const y = dist.pdf(x);
    data.push(isFinite(y) ? y : 0);
  }

  return data;
}

export function Sparkline({ distribution, width = 80, height = 24, onClick }: SparklineProps) {
  const pdfData = useMemo(() => getPdfCurveData(distribution, 50), [distribution]);

  return (
    <Box
      onClick={onClick}
      sx={{
        width: '100%',
        height: height,
        cursor: onClick ? 'pointer' : 'default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SparkLineChart
        data={pdfData}
        height={height}
        width={width}
        curve="natural"
        area
        color="#1976d2"
        margin={{ top: 2, bottom: 2, left: 2, right: 2 }}
      />
    </Box>
  );
}
