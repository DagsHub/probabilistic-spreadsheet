import { describe, it, expect } from 'vitest';
import { NormalDist, LogNormalDist, UniformDist, EmpiricalDist } from './index';

describe('NormalDist', () => {
  it('has correct mean', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.mean()).toBe(10);
  });

  it('has correct stdev', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.stdev()).toBe(2);
  });

  it('median equals mean for normal distribution', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.median()).toBeCloseTo(10, 1);
  });

  it('samples produce values near mean', () => {
    const dist = new NormalDist(100, 1);
    const samples = dist.sample(1000);
    const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
    expect(avg).toBeCloseTo(100, 0);
  });

  it('cdf at mean is 0.5', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.cdf(10)).toBeCloseTo(0.5, 2);
  });

  it('percentile 50 equals mean', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.percentile(50)).toBeCloseTo(10, 1);
  });

  it('pdf is positive at mean', () => {
    const dist = new NormalDist(10, 2);
    expect(dist.pdf(10)).toBeGreaterThan(0);
  });
});

describe('LogNormalDist', () => {
  it('has positive mean', () => {
    const dist = new LogNormalDist(0, 1);
    expect(dist.mean()).toBeGreaterThan(0);
  });

  it('samples are always positive', () => {
    const dist = new LogNormalDist(0, 1);
    const samples = dist.sample(100);
    expect(samples.every(s => s > 0)).toBe(true);
  });

  it('median is exp(mu)', () => {
    const dist = new LogNormalDist(2, 0.5);
    expect(dist.median()).toBeCloseTo(Math.exp(2), 1);
  });
});

describe('UniformDist', () => {
  it('has correct mean', () => {
    const dist = new UniformDist(0, 10);
    expect(dist.mean()).toBe(5);
  });

  it('samples are within bounds', () => {
    const dist = new UniformDist(5, 15);
    const samples = dist.sample(100);
    expect(samples.every(s => s >= 5 && s <= 15)).toBe(true);
  });

  it('cdf at midpoint is 0.5', () => {
    const dist = new UniformDist(0, 10);
    expect(dist.cdf(5)).toBeCloseTo(0.5, 2);
  });

  it('pdf is constant within range', () => {
    const dist = new UniformDist(0, 10);
    expect(dist.pdf(3)).toBeCloseTo(dist.pdf(7), 5);
  });
});

describe('EmpiricalDist', () => {
  it('mean is close to sample mean', () => {
    const samples = [1, 2, 3, 4, 5];
    const dist = new EmpiricalDist(samples);
    expect(dist.mean()).toBeCloseTo(3, 1);
  });

  it('median is close to sample median', () => {
    const samples = [1, 2, 3, 4, 5];
    const dist = new EmpiricalDist(samples);
    expect(dist.median()).toBeCloseTo(3, 1);
  });

  it('sampling returns values from original samples', () => {
    const originalSamples = [10, 20, 30];
    const dist = new EmpiricalDist(originalSamples);
    const newSamples = dist.sample(100);
    // Should return values that were in original
    expect(newSamples.every(s => originalSamples.includes(s))).toBe(true);
  });

  it('percentile 0 is minimum', () => {
    const samples = [1, 5, 10, 15, 20];
    const dist = new EmpiricalDist(samples);
    expect(dist.percentile(0)).toBe(1);
  });

  it('percentile 100 is maximum', () => {
    const samples = [1, 5, 10, 15, 20];
    const dist = new EmpiricalDist(samples);
    expect(dist.percentile(100)).toBe(20);
  });
});
