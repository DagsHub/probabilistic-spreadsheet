// ============================================
// Cell Reference Types
// ============================================
export interface CellCoord {
  row: number; // 0-indexed
  col: number; // 0-indexed
}

export type CellId = string; // "A1", "B2", etc.

// ============================================
// Distribution Types
// ============================================
export type DistributionType = 'normal' | 'lognormal' | 'uniform' | 'empirical';

export interface IDistribution {
  readonly type: DistributionType;
  sample(n: number): number[];
  pdf(x: number): number;
  cdf(x: number): number;
  inverseCdf(p: number): number;
  mean(): number;
  median(): number;
  stdev(): number;
  percentile(p: number): number; // p in 0-100
  getDisplayRange(): { min: number; max: number }; // For visualization (1st-99th percentile)
}

// ============================================
// Cell Value Types
// ============================================
export type CellError = '#REF!' | '#VALUE!' | '#CIRC!' | '#NAME!' | '#DIV/0!';

export type CellValue =
  | { kind: 'empty' }
  | { kind: 'number'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'distribution'; distribution: IDistribution }
  | { kind: 'error'; error: CellError; message?: string };

// ============================================
// Cell Types
// ============================================
export interface Cell {
  id: CellId;
  rawInput: string; // What user typed (e.g., "=NORMAL(10, 2)")
  formula: string | null; // The formula part (null if plain value)
  computedValue: CellValue; // Evaluated result
  dependencies: CellId[]; // Cells this cell depends on
}

// ============================================
// Spreadsheet State
// ============================================
export interface SpreadsheetState {
  cells: Record<CellId, Cell>;
  selectedCell: CellId | null;
  editingCell: CellId | null;
  editingValue: string; // Current value in formula bar/cell editor
  dimensions: { rows: number; cols: number };
}

// ============================================
// AST Node Types (for formula parsing)
// ============================================
export type ASTNode =
  | NumberLiteral
  | StringLiteral
  | CellReference
  | RangeReference
  | BinaryOperation
  | UnaryOperation
  | FunctionCall;

export interface NumberLiteral {
  type: 'number';
  value: number;
}

export interface StringLiteral {
  type: 'string';
  value: string;
}

export interface CellReference {
  type: 'cell';
  id: CellId;
  coord: CellCoord;
}

export interface RangeReference {
  type: 'range';
  start: CellCoord;
  end: CellCoord;
  cells: CellId[]; // Expanded list of all cells in range
}

export interface BinaryOperation {
  type: 'binary';
  operator: '+' | '-' | '*' | '/' | '^' | '>' | '<' | '>=' | '<=';
  left: ASTNode;
  right: ASTNode;
}

export interface UnaryOperation {
  type: 'unary';
  operator: '-';
  operand: ASTNode;
}

export interface FunctionCall {
  type: 'function';
  name: string; // NORMAL, SUM, MEAN, etc.
  args: ASTNode[];
}

// ============================================
// Token Types (for lexer)
// ============================================
export type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'CELL_REF'
  | 'OPERATOR'
  | 'COMPARISON'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'COLON'
  | 'IDENTIFIER'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  position: number;
}

// ============================================
// Evaluation Types
// ============================================
export type EvalResult = number | IDistribution | CellError;

export interface SamplerContext {
  getSampleSize(complexity?: number): number;
}
