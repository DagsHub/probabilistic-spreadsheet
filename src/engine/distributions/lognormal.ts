import jStat from 'jstat';
import { IDistribution } from '../../types';

export class LogNormalDist implements IDistribution {
  readonly type = 'lognormal' as const;

  constructor(
    private readonly _mu: number, // mean of underlying normal
    private readonly _sigma: number // stdev of underlying normal
  ) {
    if (_sigma <= 0) {
      throw new Error('Sigma must be positive');
    }
  }

  sample(n: number): number[] {
    const samples: number[] = [];
    for (let i = 0; i < n; i++) {
      samples.push(jStat.lognormal.sample(this._mu, this._sigma));
    }
    return samples;
  }

  pdf(x: number): number {
    if (x <= 0) return 0;
    return jStat.lognormal.pdf(x, this._mu, this._sigma);
  }

  cdf(x: number): number {
    if (x <= 0) return 0;
    return jStat.lognormal.cdf(x, this._mu, this._sigma);
  }

  inverseCdf(p: number): number {
    return jStat.lognormal.inv(p, this._mu, this._sigma);
  }

  mean(): number {
    return Math.exp(this._mu + (this._sigma * this._sigma) / 2);
  }

  median(): number {
    return Math.exp(this._mu);
  }

  stdev(): number {
    const variance =
      (Math.exp(this._sigma * this._sigma) - 1) *
      Math.exp(2 * this._mu + this._sigma * this._sigma);
    return Math.sqrt(variance);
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

  get params() {
    return { mu: this._mu, sigma: this._sigma };
  }
}
