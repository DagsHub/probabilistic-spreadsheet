import { IDistribution } from '../../types';

export class UniformDist implements IDistribution {
  readonly type = 'uniform' as const;

  constructor(
    private readonly _min: number,
    private readonly _max: number
  ) {
    if (_max <= _min) {
      throw new Error('Max must be greater than min');
    }
  }

  sample(n: number): number[] {
    const samples: number[] = [];
    const range = this._max - this._min;
    for (let i = 0; i < n; i++) {
      samples.push(this._min + Math.random() * range);
    }
    return samples;
  }

  pdf(x: number): number {
    if (x < this._min || x > this._max) return 0;
    return 1 / (this._max - this._min);
  }

  cdf(x: number): number {
    if (x < this._min) return 0;
    if (x > this._max) return 1;
    return (x - this._min) / (this._max - this._min);
  }

  inverseCdf(p: number): number {
    return this._min + p * (this._max - this._min);
  }

  mean(): number {
    return (this._min + this._max) / 2;
  }

  median(): number {
    return this.mean();
  }

  stdev(): number {
    return (this._max - this._min) / Math.sqrt(12);
  }

  percentile(p: number): number {
    return this.inverseCdf(p / 100);
  }

  getDisplayRange(): { min: number; max: number } {
    return { min: this._min, max: this._max };
  }

  get params() {
    return { min: this._min, max: this._max };
  }
}
