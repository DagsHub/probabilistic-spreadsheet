import { IDistribution } from '../../types';
import { EmpiricalDist } from './empirical';
import { NormalDist } from './normal';

const DEFAULT_SAMPLE_SIZE = 10000;

type BinaryOp = '+' | '-' | '*' | '/' | '^';

/**
 * Check if a value is a distribution
 */
export function isDistribution(x: unknown): x is IDistribution {
  return (
    typeof x === 'object' &&
    x !== null &&
    'type' in x &&
    'sample' in x &&
    typeof (x as IDistribution).sample === 'function'
  );
}

/**
 * Check if distribution is Normal
 */
function isNormalDist(x: IDistribution): x is NormalDist {
  return x.type === 'normal';
}

/**
 * Perform binary operation on two distributions or numbers.
 * Each distribution is sampled independently.
 */
export function binaryOp(
  op: BinaryOp,
  left: IDistribution | number,
  right: IDistribution | number,
  sampleSize: number = DEFAULT_SAMPLE_SIZE
): IDistribution | number {
  const leftIsNum = typeof left === 'number';
  const rightIsNum = typeof right === 'number';

  // Both are numbers - return number
  if (leftIsNum && rightIsNum) {
    return numericOp(op, left, right);
  }

  // Analytical shortcut: sum/difference of normals
  if (
    (op === '+' || op === '-') &&
    !leftIsNum &&
    !rightIsNum &&
    isNormalDist(left) &&
    isNormalDist(right)
  ) {
    const newMean =
      op === '+' ? left.mean() + right.mean() : left.mean() - right.mean();
    const newStdev = Math.sqrt(left.stdev() ** 2 + right.stdev() ** 2);
    return new NormalDist(newMean, newStdev);
  }

  // Analytical shortcut: scalar * normal
  if (op === '*' && leftIsNum && !rightIsNum && isNormalDist(right)) {
    return new NormalDist(left * right.mean(), Math.abs(left) * right.stdev());
  }
  if (op === '*' && !leftIsNum && rightIsNum && isNormalDist(left)) {
    return new NormalDist(right * left.mean(), Math.abs(right) * left.stdev());
  }

  // Analytical shortcut: normal + scalar or normal - scalar
  if ((op === '+' || op === '-') && !leftIsNum && rightIsNum && isNormalDist(left)) {
    const newMean = op === '+' ? left.mean() + right : left.mean() - right;
    return new NormalDist(newMean, left.stdev());
  }
  if (op === '+' && leftIsNum && !rightIsNum && isNormalDist(right)) {
    return new NormalDist(left + right.mean(), right.stdev());
  }

  // Monte Carlo for general case
  const leftSamples = leftIsNum
    ? Array(sampleSize).fill(left)
    : (left as IDistribution).sample(sampleSize);

  const rightSamples = rightIsNum
    ? Array(sampleSize).fill(right)
    : (right as IDistribution).sample(sampleSize);

  const resultSamples: number[] = [];

  for (let i = 0; i < sampleSize; i++) {
    const l = leftSamples[i];
    const r = rightSamples[i];
    const result = numericOp(op, l, r);

    if (!isNaN(result) && isFinite(result)) {
      resultSamples.push(result);
    }
  }

  if (resultSamples.length === 0) {
    throw new Error('Operation resulted in no valid samples');
  }

  return new EmpiricalDist(resultSamples);
}

/**
 * Perform numeric operation
 */
function numericOp(op: BinaryOp, l: number, r: number): number {
  switch (op) {
    case '+':
      return l + r;
    case '-':
      return l - r;
    case '*':
      return l * r;
    case '/':
      return r === 0 ? NaN : l / r;
    case '^':
      return Math.pow(l, r);
  }
}

/**
 * Negate a distribution
 */
export function negateDistribution(
  dist: IDistribution,
  sampleSize: number = DEFAULT_SAMPLE_SIZE
): IDistribution {
  if (isNormalDist(dist)) {
    return new NormalDist(-dist.mean(), dist.stdev());
  }

  const samples = dist.sample(sampleSize);
  return new EmpiricalDist(samples.map((x) => -x));
}
