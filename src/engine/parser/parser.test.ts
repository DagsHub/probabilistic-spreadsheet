import { describe, it, expect } from 'vitest';
import { parseFormula, ParseError } from './index';

describe('parseFormula', () => {
  describe('numbers', () => {
    it('parses integer', () => {
      const ast = parseFormula('=42');
      expect(ast).toEqual({ type: 'number', value: 42 });
    });

    it('parses float', () => {
      const ast = parseFormula('=3.14');
      expect(ast).toEqual({ type: 'number', value: 3.14 });
    });

    it('parses negative number', () => {
      const ast = parseFormula('=-5');
      expect(ast).toEqual({
        type: 'unary',
        operator: '-',
        operand: { type: 'number', value: 5 },
      });
    });
  });

  describe('cell references', () => {
    it('parses single cell reference', () => {
      const ast = parseFormula('=A1');
      expect(ast.type).toBe('cell');
      expect(ast.id).toBe('A1');
    });

    it('parses multi-letter column', () => {
      const ast = parseFormula('=AA10');
      expect(ast.type).toBe('cell');
      expect(ast.id).toBe('AA10');
    });

    it('parses range reference', () => {
      const ast = parseFormula('=SUM(A1:B2)');
      expect(ast.type).toBe('function');
      expect(ast.args[0].type).toBe('range');
    });
  });

  describe('binary operations', () => {
    it('parses addition', () => {
      const ast = parseFormula('=1 + 2');
      expect(ast).toEqual({
        type: 'binary',
        operator: '+',
        left: { type: 'number', value: 1 },
        right: { type: 'number', value: 2 },
      });
    });

    it('parses subtraction', () => {
      const ast = parseFormula('=5 - 3');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('-');
    });

    it('parses multiplication', () => {
      const ast = parseFormula('=2 * 3');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('*');
    });

    it('parses division', () => {
      const ast = parseFormula('=10 / 2');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('/');
    });

    it('parses exponentiation', () => {
      const ast = parseFormula('=2 ^ 3');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('^');
    });

    it('respects operator precedence (multiplication before addition)', () => {
      const ast = parseFormula('=1 + 2 * 3');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('+');
      expect(ast.right.type).toBe('binary');
      expect(ast.right.operator).toBe('*');
    });

    it('respects parentheses', () => {
      const ast = parseFormula('=(1 + 2) * 3');
      expect(ast.type).toBe('binary');
      expect(ast.operator).toBe('*');
      expect(ast.left.type).toBe('binary');
      expect(ast.left.operator).toBe('+');
    });
  });

  describe('function calls', () => {
    it('parses NORMAL function', () => {
      const ast = parseFormula('=NORMAL(10, 2)');
      expect(ast).toEqual({
        type: 'function',
        name: 'NORMAL',
        args: [
          { type: 'number', value: 10 },
          { type: 'number', value: 2 },
        ],
      });
    });

    it('parses LOGNORMAL function', () => {
      const ast = parseFormula('=LOGNORMAL(0, 1)');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('LOGNORMAL');
    });

    it('parses UNIFORM function', () => {
      const ast = parseFormula('=UNIFORM(0, 100)');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('UNIFORM');
    });

    it('parses MEAN function', () => {
      const ast = parseFormula('=MEAN(A1)');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('MEAN');
      expect(ast.args.length).toBe(1);
      expect(ast.args[0].type).toBe('cell');
      expect(ast.args[0].id).toBe('A1');
    });

    it('parses nested functions', () => {
      const ast = parseFormula('=MEAN(NORMAL(10, 2))');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('MEAN');
      expect(ast.args[0].type).toBe('function');
      expect(ast.args[0].name).toBe('NORMAL');
    });

    it('parses SUM with range', () => {
      const ast = parseFormula('=SUM(A1:A10)');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('SUM');
      expect(ast.args[0].type).toBe('range');
    });

    it('parses PROB function with string operator', () => {
      const ast = parseFormula('=PROB(A1, ">", 5)');
      expect(ast.type).toBe('function');
      expect(ast.name).toBe('PROB');
      expect(ast.args[1].type).toBe('string');
      expect(ast.args[1].value).toBe('>');
    });
  });

  describe('complex expressions', () => {
    it('parses cell reference with operation', () => {
      const ast = parseFormula('=A1 + B1');
      expect(ast.type).toBe('binary');
      expect(ast.left.type).toBe('cell');
      expect(ast.right.type).toBe('cell');
    });

    it('parses function result with operation', () => {
      const ast = parseFormula('=NORMAL(10, 2) + 5');
      expect(ast.type).toBe('binary');
      expect(ast.left.type).toBe('function');
      expect(ast.right.type).toBe('number');
    });
  });

  describe('error handling', () => {
    it('throws on unclosed parenthesis', () => {
      expect(() => parseFormula('=(1 + 2')).toThrow(ParseError);
    });

    it('throws on empty formula', () => {
      expect(() => parseFormula('=')).toThrow(ParseError);
    });

    it('throws on invalid syntax', () => {
      expect(() => parseFormula('=1 + + 2')).toThrow(ParseError);
    });
  });
});
