import { SamplerContext } from '../../types';

const TARGET_TIME_MS = 50; // Target computation time
const MIN_SAMPLES = 1000;
const MAX_SAMPLES = 100000;
const CALIBRATION_SAMPLES = 1000;

let calibratedRate: number | null = null;

/**
 * Calibrate sampling rate by measuring how long it takes
 * to perform basic operations
 */
function calibrate(): number {
  if (calibratedRate !== null) return calibratedRate;

  const start = performance.now();
  const samples: number[] = [];

  // Simulate typical workload
  for (let i = 0; i < CALIBRATION_SAMPLES; i++) {
    const a = Math.random();
    const b = Math.random();
    samples.push(a * b + Math.sqrt(a) + Math.log(a + 1));
  }

  const elapsed = performance.now() - start;
  // Avoid division by zero
  calibratedRate = elapsed > 0 ? CALIBRATION_SAMPLES / elapsed : CALIBRATION_SAMPLES;

  return calibratedRate;
}

/**
 * Get optimal sample size for a given operation complexity
 * @param complexity - Estimated operation complexity (1 = simple add, higher = more complex)
 */
export function getOptimalSampleSize(complexity: number = 1): number {
  const rate = calibrate();
  const targetSamples = Math.floor((rate * TARGET_TIME_MS) / complexity);
  return Math.max(MIN_SAMPLES, Math.min(MAX_SAMPLES, targetSamples));
}

/**
 * Create a sampler context for a formula evaluation
 * This allows override of sample size
 */
export function createSamplerContext(overrideSampleSize?: number): SamplerContext {
  return {
    getSampleSize(complexity = 1) {
      return overrideSampleSize ?? getOptimalSampleSize(complexity);
    },
  };
}

/**
 * Default sample size for simple operations
 */
export const DEFAULT_SAMPLE_SIZE = 10000;
