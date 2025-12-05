import {
  ASTNode,
  CellId,
  CellValue,
  Cell,
  CellError,
  IDistribution,
  EvalResult,
  SamplerContext,
  RangeReference,
} from '../../types';
import { parseFormula, ParseError } from '../parser';
import { binaryOp, negateDistribution } from '../distributions/operations';
import { builtinFunctions } from './functions';
import { createSamplerContext } from '../sampling/sampler';
import { topologicalSort, extractDependencies } from './dependency';

/**
 * Main evaluator for the spreadsheet
 */
export class Evaluator {
  private cellCache: Map<CellId, CellValue> = new Map();
  private samplerContext: SamplerContext;

  constructor(
    private cells: Record<CellId, Cell>,
    private evaluationOrder: CellId[],
    sampleSizeOverride?: number
  ) {
    this.samplerContext = createSamplerContext(sampleSizeOverride);
  }

  /**
   * Evaluate all cells in dependency order
   */
  evaluateAll(): Record<CellId, CellValue> {
    this.cellCache.clear();
    const results: Record<CellId, CellValue> = {};

    for (const cellId of this.evaluationOrder) {
      const cell = this.cells[cellId];
      if (cell) {
        results[cellId] = this.evaluateCell(cell);
      }
    }

    return results;
  }

  /**
   * Evaluate a single cell
   */
  private evaluateCell(cell: Cell): CellValue {
    // Check cache
    if (this.cellCache.has(cell.id)) {
      return this.cellCache.get(cell.id)!;
    }

    // Empty cell
    if (!cell.rawInput || cell.rawInput.trim() === '') {
      const result: CellValue = { kind: 'empty' };
      this.cellCache.set(cell.id, result);
      return result;
    }

    // Plain number (not a formula)
    if (!cell.rawInput.startsWith('=')) {
      const num = parseFloat(cell.rawInput);
      if (!isNaN(num)) {
        const result: CellValue = { kind: 'number', value: num };
        this.cellCache.set(cell.id, result);
        return result;
      }
      // Non-formula, non-number text - treat as text
      const result: CellValue = { kind: 'text', value: cell.rawInput };
      this.cellCache.set(cell.id, result);
      return result;
    }

    // Formula
    try {
      const ast = parseFormula(cell.rawInput);
      const evalResult = this.evaluateAST(ast);

      const cellValue = this.resultToCellValue(evalResult);
      this.cellCache.set(cell.id, cellValue);
      return cellValue;
    } catch (e) {
      let error: CellError = '#VALUE!';
      let message = 'Unknown error';

      if (e instanceof ParseError) {
        error = '#VALUE!';
        message = e.message;
      } else if (e instanceof Error) {
        message = e.message;
        if (message.includes('circular')) {
          error = '#CIRC!';
        }
      }

      const result: CellValue = { kind: 'error', error, message };
      this.cellCache.set(cell.id, result);
      return result;
    }
  }

  /**
   * Evaluate an AST node
   */
  private evaluateAST(node: ASTNode): EvalResult {
    switch (node.type) {
      case 'number':
        return node.value;

      case 'string':
        // Strings are used for operators in PROB function (">", "<", etc.)
        // Return as error since strings aren't valid computation results
        // Functions that need strings handle them specially
        return '#VALUE!';

      case 'cell':
        return this.evaluateCellReference(node.id);

      case 'range':
        // Ranges should only be used inside functions
        throw new Error('Range must be used inside a function');

      case 'binary':
        return this.evaluateBinaryOp(node);

      case 'unary':
        return this.evaluateUnaryOp(node);

      case 'function':
        return this.evaluateFunction(node);
    }
  }

  /**
   * Evaluate a cell reference
   * IMPORTANT: Each reference gets the cell's value, and distributions
   * will be sampled independently when used in operations
   */
  private evaluateCellReference(cellId: CellId): EvalResult {
    const cell = this.cells[cellId];
    if (!cell) {
      return '#REF!';
    }

    const value = this.evaluateCell(cell);

    switch (value.kind) {
      case 'empty':
        return 0; // Empty cells treated as 0
      case 'number':
        return value.value;
      case 'text':
        return 0; // Text cells treated as 0 in formulas
      case 'distribution':
        // Return the distribution - it will be sampled when used in operations
        return value.distribution;
      case 'error':
        return value.error;
    }
  }

  /**
   * Evaluate binary operation
   */
  private evaluateBinaryOp(node: {
    type: 'binary';
    operator: '+' | '-' | '*' | '/' | '^' | '>' | '<' | '>=' | '<=';
    left: ASTNode;
    right: ASTNode;
  }): EvalResult {
    const left = this.evaluateAST(node.left);
    const right = this.evaluateAST(node.right);

    // Propagate errors
    if (typeof left === 'string' && left.startsWith('#')) return left as CellError;
    if (typeof right === 'string' && right.startsWith('#')) return right as CellError;

    // Comparison operators - return numbers
    if (['>', '<', '>=', '<='].includes(node.operator)) {
      const leftNum = typeof left === 'number' ? left : (left as IDistribution).mean();
      const rightNum = typeof right === 'number' ? right : (right as IDistribution).mean();

      switch (node.operator) {
        case '>':
          return leftNum > rightNum ? 1 : 0;
        case '<':
          return leftNum < rightNum ? 1 : 0;
        case '>=':
          return leftNum >= rightNum ? 1 : 0;
        case '<=':
          return leftNum <= rightNum ? 1 : 0;
      }
    }

    // Both are numbers
    if (typeof left === 'number' && typeof right === 'number') {
      switch (node.operator) {
        case '+':
          return left + right;
        case '-':
          return left - right;
        case '*':
          return left * right;
        case '/':
          return right === 0 ? '#DIV/0!' : left / right;
        case '^':
          return Math.pow(left, right);
        default:
          return '#VALUE!';
      }
    }

    // At least one is a distribution - use Monte Carlo
    const sampleSize = this.samplerContext.getSampleSize();
    const result = binaryOp(
      node.operator as '+' | '-' | '*' | '/' | '^',
      left as number | IDistribution,
      right as number | IDistribution,
      sampleSize
    );

    return result as EvalResult;
  }

  /**
   * Evaluate unary operation (negation)
   */
  private evaluateUnaryOp(node: { type: 'unary'; operator: '-'; operand: ASTNode }): EvalResult {
    const operand = this.evaluateAST(node.operand);

    if (typeof operand === 'string') return operand as CellError;
    if (typeof operand === 'number') return -operand;

    return negateDistribution(operand as IDistribution);
  }

  /**
   * Evaluate function call
   */
  private evaluateFunction(node: { type: 'function'; name: string; args: ASTNode[] }): EvalResult {
    const fn = builtinFunctions[node.name];
    if (!fn) {
      return '#NAME!';
    }

    // Evaluate arguments, but keep ranges and strings as-is for functions that accept them
    const args = node.args.map((arg) => {
      if (arg.type === 'range') {
        return arg as RangeReference;
      }
      // Keep string literals as strings for functions like PROB
      if (arg.type === 'string') {
        return arg.value;
      }
      return this.evaluateAST(arg);
    });

    // Create a getCellValue function for functions that need it
    const getCellValue = (cellId: CellId): EvalResult => {
      return this.evaluateCellReference(cellId);
    };

    try {
      return fn(args, getCellValue, this.samplerContext);
    } catch (e) {
      return '#VALUE!';
    }
  }

  /**
   * Convert evaluation result to CellValue
   */
  private resultToCellValue(result: EvalResult): CellValue {
    if (typeof result === 'string') {
      if (result.startsWith('#')) {
        return { kind: 'error', error: result as CellError };
      }
      // Plain string - treat as empty for now
      return { kind: 'empty' };
    }
    if (typeof result === 'number') {
      return { kind: 'number', value: result };
    }
    return { kind: 'distribution', distribution: result };
  }
}

/**
 * Evaluate all cells in a spreadsheet
 */
export function evaluateSpreadsheet(
  cells: Record<CellId, Cell>,
  sampleSizeOverride?: number
): Record<CellId, CellValue> {
  // Get evaluation order
  const { order, hasCycle, cycleNodes } = topologicalSort(cells);

  // If there's a cycle, mark those cells with errors
  if (hasCycle && cycleNodes) {
    const results: Record<CellId, CellValue> = {};

    // First evaluate non-cycle cells
    const evaluator = new Evaluator(cells, order, sampleSizeOverride);
    const evaluated = evaluator.evaluateAll();
    Object.assign(results, evaluated);

    // Mark cycle cells as errors
    for (const cellId of cycleNodes) {
      results[cellId] = { kind: 'error', error: '#CIRC!', message: 'Circular reference' };
    }

    return results;
  }

  const evaluator = new Evaluator(cells, order, sampleSizeOverride);
  return evaluator.evaluateAll();
}

/**
 * Parse a cell's formula and extract dependencies
 */
export function parseCellFormula(rawInput: string): {
  dependencies: CellId[];
  error?: string;
} {
  if (!rawInput || !rawInput.startsWith('=')) {
    return { dependencies: [] };
  }

  try {
    const ast = parseFormula(rawInput);
    const dependencies = extractDependencies(ast);
    return { dependencies };
  } catch (e) {
    return {
      dependencies: [],
      error: e instanceof Error ? e.message : 'Parse error',
    };
  }
}
