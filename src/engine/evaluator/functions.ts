import { IDistribution, CellId, RangeReference, EvalResult, SamplerContext } from '../../types';
import { NormalDist, LogNormalDist, UniformDist, EmpiricalDist } from '../distributions';
import { binaryOp } from '../distributions/operations';

type FnArg = EvalResult | RangeReference | string;

type BuiltinFn = (
  args: FnArg[],
  getCellValue: (id: CellId) => EvalResult,
  samplerContext: SamplerContext
) => EvalResult;

/**
 * Check if an argument is a range reference
 */
function isRangeRef(arg: FnArg): arg is RangeReference {
  return (
    typeof arg === 'object' &&
    arg !== null &&
    'type' in arg &&
    (arg as RangeReference).type === 'range'
  );
}

/**
 * Assert argument count
 */
function assertArgCount(name: string, args: FnArg[], min: number, max?: number): void {
  const count = args.length;
  if (count < min) {
    throw new Error(`${name} requires at least ${min} argument(s), got ${count}`);
  }
  if (max !== undefined && count > max) {
    throw new Error(`${name} accepts at most ${max} argument(s), got ${count}`);
  }
}

/**
 * Get numeric value from argument
 */
function toNumber(arg: EvalResult, name: string): number {
  if (typeof arg === 'number') return arg;
  if (typeof arg === 'string') throw new Error(`${name}: got error ${arg}`);
  throw new Error(`${name}: expected number, got distribution`);
}

/**
 * Get distribution or number from argument
 */
function toDistOrNumber(arg: EvalResult): number | IDistribution {
  if (typeof arg === 'number') return arg;
  if (typeof arg === 'string') throw new Error(`Unexpected error: ${arg}`);
  return arg;
}

export const builtinFunctions: Record<string, BuiltinFn> = {
  // =====================================
  // Distribution Constructors
  // =====================================

  NORMAL: (args, _getCellValue, _ctx) => {
    assertArgCount('NORMAL', args, 2, 3);
    const mean = toNumber(args[0] as EvalResult, 'NORMAL');
    const stdev = toNumber(args[1] as EvalResult, 'NORMAL');
    if (stdev <= 0) return '#VALUE!';
    return new NormalDist(mean, stdev);
  },

  LOGNORMAL: (args, _getCellValue, _ctx) => {
    assertArgCount('LOGNORMAL', args, 2, 3);
    const mu = toNumber(args[0] as EvalResult, 'LOGNORMAL');
    const sigma = toNumber(args[1] as EvalResult, 'LOGNORMAL');
    if (sigma <= 0) return '#VALUE!';
    return new LogNormalDist(mu, sigma);
  },

  UNIFORM: (args, _getCellValue, _ctx) => {
    assertArgCount('UNIFORM', args, 2, 3);
    const min = toNumber(args[0] as EvalResult, 'UNIFORM');
    const max = toNumber(args[1] as EvalResult, 'UNIFORM');
    if (max <= min) return '#VALUE!';
    return new UniformDist(min, max);
  },

  // =====================================
  // Statistical Extractors
  // =====================================

  MEAN: (args) => {
    assertArgCount('MEAN', args, 1, 1);
    const dist = args[0] as EvalResult;
    if (typeof dist === 'number') return dist;
    if (typeof dist === 'string') return dist; // Error
    return dist.mean();
  },

  MEDIAN: (args) => {
    assertArgCount('MEDIAN', args, 1, 1);
    const dist = args[0] as EvalResult;
    if (typeof dist === 'number') return dist;
    if (typeof dist === 'string') return dist;
    return dist.median();
  },

  STDEV: (args) => {
    assertArgCount('STDEV', args, 1, 1);
    const dist = args[0] as EvalResult;
    if (typeof dist === 'number') return 0;
    if (typeof dist === 'string') return dist;
    return dist.stdev();
  },

  PERCENTILE: (args) => {
    assertArgCount('PERCENTILE', args, 2, 2);
    const dist = args[0] as EvalResult;
    const p = args[1] as EvalResult;

    if (typeof dist === 'string') return dist;
    if (typeof p !== 'number' || p < 0 || p > 100) return '#VALUE!';

    if (typeof dist === 'number') return dist;
    return dist.percentile(p);
  },

  PROB: (args) => {
    assertArgCount('PROB', args, 3, 3);
    const dist = args[0] as EvalResult;
    const op = args[1];
    const x = args[2] as EvalResult;

    if (typeof dist === 'string') return dist;
    if (typeof x !== 'number') return '#VALUE!';

    // op should be a string from the formula, but we receive it as evaluated
    // In our case, comparisons in formulas become strings
    let opStr: string;
    if (typeof op === 'string' && ['>', '<', '>=', '<='].includes(op)) {
      opStr = op;
    } else {
      return '#VALUE!';
    }

    if (typeof dist === 'number') {
      // Point value - return 0 or 1
      switch (opStr) {
        case '>':
          return dist > x ? 1 : 0;
        case '<':
          return dist < x ? 1 : 0;
        case '>=':
          return dist >= x ? 1 : 0;
        case '<=':
          return dist <= x ? 1 : 0;
        default:
          return '#VALUE!';
      }
    }

    const d = dist as IDistribution;
    switch (opStr) {
      case '>':
        return 1 - d.cdf(x);
      case '<':
        return d.cdf(x);
      case '>=':
        return 1 - d.cdf(x);
      case '<=':
        return d.cdf(x);
      default:
        return '#VALUE!';
    }
  },

  // =====================================
  // Aggregators
  // =====================================

  SUM: (args, getCellValue, ctx) => {
    if (args.length === 0) return '#VALUE!';

    let result: number | IDistribution = 0;
    const sampleSize = ctx.getSampleSize();

    for (const arg of args) {
      if (isRangeRef(arg)) {
        // Range: sum all cells in range
        for (const cellId of arg.cells) {
          const value = getCellValue(cellId);
          if (typeof value === 'string') return value; // Propagate error

          const numOrDist = toDistOrNumber(value);
          if (typeof result === 'number' && typeof numOrDist === 'number') {
            result = result + numOrDist;
          } else {
            const opResult = binaryOp('+', result, numOrDist, sampleSize);
            if (typeof opResult === 'number') {
              result = opResult;
            } else {
              result = opResult;
            }
          }
        }
      } else {
        // Single value
        const value = arg as EvalResult;
        if (typeof value === 'string') return value;

        const numOrDist = toDistOrNumber(value);
        if (typeof result === 'number' && typeof numOrDist === 'number') {
          result = result + numOrDist;
        } else {
          const opResult = binaryOp('+', result, numOrDist, sampleSize);
          if (typeof opResult === 'number') {
            result = opResult;
          } else {
            result = opResult;
          }
        }
      }
    }

    return result;
  },

  // =====================================
  // Math Functions
  // =====================================

  ABS: (args) => {
    assertArgCount('ABS', args, 1, 1);
    const val = args[0] as EvalResult;
    if (typeof val === 'number') return Math.abs(val);
    if (typeof val === 'string') return val;
    // For distributions, sample and take absolute values
    const samples = val.sample(10000).map(Math.abs);
    return new EmpiricalDist(samples);
  },

  SQRT: (args) => {
    assertArgCount('SQRT', args, 1, 1);
    const val = args[0] as EvalResult;
    if (typeof val === 'number') {
      if (val < 0) return '#VALUE!';
      return Math.sqrt(val);
    }
    if (typeof val === 'string') return val;
    // For distributions, sample and take sqrt (filter negatives)
    const samples = val.sample(10000).filter(x => x >= 0).map(Math.sqrt);
    if (samples.length === 0) return '#VALUE!';
    return new EmpiricalDist(samples);
  },

  LN: (args) => {
    assertArgCount('LN', args, 1, 1);
    const val = args[0] as EvalResult;
    if (typeof val === 'number') {
      if (val <= 0) return '#VALUE!';
      return Math.log(val);
    }
    if (typeof val === 'string') return val;
    const samples = val.sample(10000).filter(x => x > 0).map(Math.log);
    if (samples.length === 0) return '#VALUE!';
    return new EmpiricalDist(samples);
  },

  EXP: (args) => {
    assertArgCount('EXP', args, 1, 1);
    const val = args[0] as EvalResult;
    if (typeof val === 'number') return Math.exp(val);
    if (typeof val === 'string') return val;
    const samples = val.sample(10000).map(Math.exp).filter(x => isFinite(x));
    if (samples.length === 0) return '#VALUE!';
    return new EmpiricalDist(samples);
  },

  MIN: (args, getCellValue) => {
    if (args.length === 0) return '#VALUE!';

    let minVal = Infinity;

    for (const arg of args) {
      if (isRangeRef(arg)) {
        for (const cellId of arg.cells) {
          const value = getCellValue(cellId);
          if (typeof value === 'string') return value;
          if (typeof value === 'number') {
            minVal = Math.min(minVal, value);
          } else {
            // For distributions, use the mean as representative
            minVal = Math.min(minVal, value.mean());
          }
        }
      } else {
        const value = arg as EvalResult;
        if (typeof value === 'string') return value;
        if (typeof value === 'number') {
          minVal = Math.min(minVal, value);
        } else {
          minVal = Math.min(minVal, value.mean());
        }
      }
    }

    return minVal === Infinity ? '#VALUE!' : minVal;
  },

  MAX: (args, getCellValue) => {
    if (args.length === 0) return '#VALUE!';

    let maxVal = -Infinity;

    for (const arg of args) {
      if (isRangeRef(arg)) {
        for (const cellId of arg.cells) {
          const value = getCellValue(cellId);
          if (typeof value === 'string') return value;
          if (typeof value === 'number') {
            maxVal = Math.max(maxVal, value);
          } else {
            maxVal = Math.max(maxVal, value.mean());
          }
        }
      } else {
        const value = arg as EvalResult;
        if (typeof value === 'string') return value;
        if (typeof value === 'number') {
          maxVal = Math.max(maxVal, value);
        } else {
          maxVal = Math.max(maxVal, value.mean());
        }
      }
    }

    return maxVal === -Infinity ? '#VALUE!' : maxVal;
  },
};
