import { IDistribution } from '../../types';

export class EmpiricalDist implements IDistribution {
  readonly type = 'empirical' as const;
  private sortedSamples: number[];
  private _mean: number | null = null;
  private _stdev: number | null = null;
  private _bandwidth: number | null = null;

  constructor(public readonly samples: number[]) {
    if (samples.length === 0) {
      throw new Error('Empirical distribution requires at least one sample');
    }
    this.sortedSamples = [...samples].sort((a, b) => a - b);
  }

  sample(n: number): number[] {
    // Resample from existing samples (bootstrap)
    const result: number[] = [];
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(Math.random() * this.samples.length);
      result.push(this.samples[idx]);
    }
    return result;
  }

  /**
   * PDF via Kernel Density Estimation (Gaussian kernel)
   */
  pdf(x: number): number {
    const h = this.bandwidth();
    let sum = 0;
    for (const xi of this.samples) {
      const u = (x - xi) / h;
      sum += Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
    }
    return sum / (this.samples.length * h);
  }

  /**
   * Silverman's rule of thumb for bandwidth
   */
  private bandwidth(): number {
    if (this._bandwidth === null) {
      const n = this.samples.length;
      const sigma = this.stdev();
      // Silverman's rule: h = 1.06 * sigma * n^(-1/5)
      this._bandwidth = 1.06 * sigma * Math.pow(n, -0.2);
    }
    return this._bandwidth;
  }

  /**
   * Empirical CDF
   */
  cdf(x: number): number {
    let count = 0;
    for (const s of this.sortedSamples) {
      if (s <= x) count++;
      else break;
    }
    return count / this.sortedSamples.length;
  }

  /**
   * Inverse CDF (quantile function)
   */
  inverseCdf(p: number): number {
    const idx = Math.floor(p * (this.sortedSamples.length - 1));
    return this.sortedSamples[Math.max(0, Math.min(idx, this.sortedSamples.length - 1))];
  }

  mean(): number {
    if (this._mean === null) {
      this._mean = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    }
    return this._mean;
  }

  median(): number {
    return this.percentile(50);
  }

  stdev(): number {
    if (this._stdev === null) {
      const mean = this.mean();
      const variance =
        this.samples.reduce((sum, x) => sum + (x - mean) ** 2, 0) / this.samples.length;
      this._stdev = Math.sqrt(variance);
    }
    return this._stdev;
  }

  percentile(p: number): number {
    return this.inverseCdf(p / 100);
  }

  getDisplayRange(): { min: number; max: number } {
    return {
      min: this.percentile(1),
      max: this.percentile(99),
    };
  }

  /**
   * Get PDF curve data for visualization
   */
  getPdfCurve(numPoints: number = 100): { x: number; y: number }[] {
    const range = this.getDisplayRange();
    const step = (range.max - range.min) / (numPoints - 1);
    const curve: { x: number; y: number }[] = [];

    for (let i = 0; i < numPoints; i++) {
      const x = range.min + i * step;
      curve.push({ x, y: this.pdf(x) });
    }

    return curve;
  }
}
