import { describe, it, expect } from 'vitest';
import { evaluateSpreadsheet, parseCellFormula } from './index';
import { Cell, CellId } from '../../types';

function createCell(id: CellId, rawInput: string): Cell {
  const { dependencies } = parseCellFormula(rawInput);
  return {
    id,
    rawInput,
    formula: rawInput.startsWith('=') ? rawInput : null,
    computedValue: { kind: 'empty' },
    dependencies,
  };
}

function createCells(inputs: Record<string, string>): Record<CellId, Cell> {
  const cells: Record<CellId, Cell> = {};
  for (const [id, rawInput] of Object.entries(inputs)) {
    cells[id] = createCell(id, rawInput);
  }
  return cells;
}

describe('evaluateSpreadsheet', () => {
  describe('basic values', () => {
    it('evaluates empty cell', () => {
      const cells = createCells({ A1: '' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('empty');
    });

    it('evaluates number', () => {
      const cells = createCells({ A1: '42' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1).toEqual({ kind: 'number', value: 42 });
    });

    it('evaluates text', () => {
      const cells = createCells({ A1: 'hello' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1).toEqual({ kind: 'text', value: 'hello' });
    });
  });

  describe('formulas', () => {
    it('evaluates simple addition', () => {
      const cells = createCells({ A1: '=1 + 2' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1).toEqual({ kind: 'number', value: 3 });
    });

    it('evaluates cell reference', () => {
      const cells = createCells({
        A1: '10',
        B1: '=A1',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1).toEqual({ kind: 'number', value: 10 });
    });

    it('evaluates formula with cell references', () => {
      const cells = createCells({
        A1: '10',
        B1: '20',
        C1: '=A1 + B1',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.C1).toEqual({ kind: 'number', value: 30 });
    });

    it('handles chain of references', () => {
      const cells = createCells({
        A1: '5',
        B1: '=A1 * 2',
        C1: '=B1 + 3',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1).toEqual({ kind: 'number', value: 10 });
      expect(results.C1).toEqual({ kind: 'number', value: 13 });
    });
  });

  describe('distributions', () => {
    it('creates NORMAL distribution', () => {
      const cells = createCells({ A1: '=NORMAL(10, 2)' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('distribution');
    });

    it('creates LOGNORMAL distribution', () => {
      const cells = createCells({ A1: '=LOGNORMAL(0, 1)' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('distribution');
    });

    it('creates UNIFORM distribution', () => {
      const cells = createCells({ A1: '=UNIFORM(0, 10)' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('distribution');
    });

    it('MEAN extracts mean from distribution', () => {
      const cells = createCells({
        A1: '=NORMAL(100, 10)',
        B1: '=MEAN(A1)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('number');
      expect((results.B1 as { kind: 'number'; value: number }).value).toBeCloseTo(100, 0);
    });

    it('MEDIAN extracts median', () => {
      const cells = createCells({
        A1: '=NORMAL(50, 5)',
        B1: '=MEDIAN(A1)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('number');
      expect((results.B1 as { kind: 'number'; value: number }).value).toBeCloseTo(50, 0);
    });

    it('STDEV extracts standard deviation', () => {
      const cells = createCells({
        A1: '=NORMAL(0, 15)',
        B1: '=STDEV(A1)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('number');
      expect((results.B1 as { kind: 'number'; value: number }).value).toBeCloseTo(15, 0);
    });

    it('arithmetic on distributions creates new distribution', () => {
      const cells = createCells({
        A1: '=NORMAL(10, 1)',
        B1: '=A1 * 2',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('distribution');
    });

    it('adding two distributions creates distribution', () => {
      const cells = createCells({
        A1: '=NORMAL(10, 1)',
        B1: '=NORMAL(20, 2)',
        C1: '=A1 + B1',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.C1.kind).toBe('distribution');
    });
  });

  describe('SUM function', () => {
    it('sums numbers', () => {
      const cells = createCells({
        A1: '1',
        A2: '2',
        A3: '3',
        B1: '=SUM(A1:A3)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1).toEqual({ kind: 'number', value: 6 });
    });

    it('sums distributions', () => {
      const cells = createCells({
        A1: '=NORMAL(10, 1)',
        A2: '=NORMAL(20, 1)',
        B1: '=SUM(A1:A2)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('distribution');
    });
  });

  describe('error handling', () => {
    it('returns error for invalid function', () => {
      const cells = createCells({ A1: '=INVALID()' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('error');
      expect((results.A1 as { kind: 'error'; error: string }).error).toBe('#NAME!');
    });

    it('returns error for invalid reference', () => {
      const cells = createCells({ A1: '=ZZ999' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('error');
      expect((results.A1 as { kind: 'error'; error: string }).error).toBe('#REF!');
    });

    it('returns error for division by zero', () => {
      const cells = createCells({ A1: '=1/0' });
      const results = evaluateSpreadsheet(cells);
      expect(results.A1.kind).toBe('error');
      expect((results.A1 as { kind: 'error'; error: string }).error).toBe('#DIV/0!');
    });

    it('detects circular reference', () => {
      const cells = createCells({
        A1: '=B1',
        B1: '=A1',
      });
      const results = evaluateSpreadsheet(cells);
      // At least one should have circular error
      const hasCirc =
        results.A1.kind === 'error' && (results.A1 as { error: string }).error === '#CIRC!' ||
        results.B1.kind === 'error' && (results.B1 as { error: string }).error === '#CIRC!';
      expect(hasCirc).toBe(true);
    });

    it('propagates error through formulas', () => {
      const cells = createCells({
        A1: '=1/0',
        B1: '=A1 + 1',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('error');
    });
  });

  describe('PROB function', () => {
    it('calculates probability for number comparison', () => {
      const cells = createCells({
        A1: '10',
        B1: '=PROB(A1, ">", 5)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1).toEqual({ kind: 'number', value: 1 });
    });

    it('calculates probability for distribution', () => {
      const cells = createCells({
        A1: '=NORMAL(0, 1)',
        B1: '=PROB(A1, ">", 0)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('number');
      // P(X > 0) for standard normal should be ~0.5
      expect((results.B1 as { kind: 'number'; value: number }).value).toBeCloseTo(0.5, 1);
    });
  });

  describe('PERCENTILE function', () => {
    it('calculates percentile for distribution', () => {
      const cells = createCells({
        A1: '=NORMAL(100, 10)',
        B1: '=PERCENTILE(A1, 50)',
      });
      const results = evaluateSpreadsheet(cells);
      expect(results.B1.kind).toBe('number');
      // 50th percentile should be near mean
      expect((results.B1 as { kind: 'number'; value: number }).value).toBeCloseTo(100, 0);
    });
  });
});

describe('parseCellFormula', () => {
  it('extracts dependencies from formula', () => {
    const { dependencies } = parseCellFormula('=A1 + B1');
    expect(dependencies).toContain('A1');
    expect(dependencies).toContain('B1');
  });

  it('extracts range dependencies', () => {
    const { dependencies } = parseCellFormula('=SUM(A1:A3)');
    expect(dependencies).toContain('A1');
    expect(dependencies).toContain('A2');
    expect(dependencies).toContain('A3');
  });

  it('returns empty for non-formula', () => {
    const { dependencies } = parseCellFormula('hello');
    expect(dependencies).toEqual([]);
  });
});
