import jStat from 'jstat';
import { IDistribution } from '../../types';

export class NormalDist implements IDistribution {
  readonly type = 'normal' as const;

  constructor(
    private readonly _mean: number,
    private readonly _stdev: number
  ) {
    if (_stdev <= 0) {
      throw new Error('Standard deviation must be positive');
    }
  }

  sample(n: number): number[] {
    const samples: number[] = [];
    for (let i = 0; i < n; i++) {
      samples.push(jStat.normal.sample(this._mean, this._stdev));
    }
    return samples;
  }

  pdf(x: number): number {
    return jStat.normal.pdf(x, this._mean, this._stdev);
  }

  cdf(x: number): number {
    return jStat.normal.cdf(x, this._mean, this._stdev);
  }

  inverseCdf(p: number): number {
    return jStat.normal.inv(p, this._mean, this._stdev);
  }

  mean(): number {
    return this._mean;
  }

  median(): number {
    return this._mean; // Normal is symmetric
  }

  stdev(): number {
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

  // Expose parameters for potential analytical shortcuts
  get params() {
    return { mean: this._mean, stdev: this._stdev };
  }
}
