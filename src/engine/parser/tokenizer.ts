import { Token } from '../../types';

export class TokenizerError extends Error {
  constructor(
    message: string,
    public position: number
  ) {
    super(message);
    this.name = 'TokenizerError';
  }
}

/**
 * Tokenize a formula string into tokens
 */
export function tokenize(formula: string): Token[] {
  // Skip leading '=' if present
  let input = formula.startsWith('=') ? formula.slice(1) : formula;
  const tokens: Token[] = [];
  let position = formula.startsWith('=') ? 1 : 0;

  while (input.length > 0) {
    // Skip whitespace
    const wsMatch = input.match(/^\s+/);
    if (wsMatch) {
      input = input.slice(wsMatch[0].length);
      position += wsMatch[0].length;
      continue;
    }

    // NUMBER (including negative numbers handled as unary minus)
    const numMatch = input.match(/^\d+(\.\d+)?/);
    if (numMatch) {
      tokens.push({ type: 'NUMBER', value: numMatch[0], position });
      input = input.slice(numMatch[0].length);
      position += numMatch[0].length;
      continue;
    }

    // STRING
    const strMatch = input.match(/^"([^"]*)"/);
    if (strMatch) {
      tokens.push({ type: 'STRING', value: strMatch[0], position });
      input = input.slice(strMatch[0].length);
      position += strMatch[0].length;
      continue;
    }

    // COMPARISON operators (must check before single-char operators)
    const compMatch = input.match(/^(>=|<=|<>)/);
    if (compMatch) {
      tokens.push({ type: 'COMPARISON', value: compMatch[0], position });
      input = input.slice(compMatch[0].length);
      position += compMatch[0].length;
      continue;
    }

    // Single char comparison
    if (input[0] === '>' || input[0] === '<') {
      tokens.push({ type: 'COMPARISON', value: input[0], position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // OPERATOR
    if (['+', '-', '*', '/', '^'].includes(input[0])) {
      tokens.push({ type: 'OPERATOR', value: input[0], position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // LPAREN
    if (input[0] === '(') {
      tokens.push({ type: 'LPAREN', value: '(', position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // RPAREN
    if (input[0] === ')') {
      tokens.push({ type: 'RPAREN', value: ')', position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // COMMA
    if (input[0] === ',') {
      tokens.push({ type: 'COMMA', value: ',', position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // COLON
    if (input[0] === ':') {
      tokens.push({ type: 'COLON', value: ':', position });
      input = input.slice(1);
      position += 1;
      continue;
    }

    // CELL_REF or IDENTIFIER
    // Cell refs look like: A1, B2, AA10, etc.
    // Identifiers look like: SUM, NORMAL, etc.
    const identMatch = input.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identMatch) {
      const value = identMatch[0].toUpperCase();
      // Check if it's a cell reference (letters followed by numbers only)
      const cellRefMatch = value.match(/^([A-Z]+)([0-9]+)$/);
      if (cellRefMatch) {
        tokens.push({ type: 'CELL_REF', value, position });
      } else {
        tokens.push({ type: 'IDENTIFIER', value, position });
      }
      input = input.slice(identMatch[0].length);
      position += identMatch[0].length;
      continue;
    }

    // Unknown character
    throw new TokenizerError(`Unexpected character: ${input[0]}`, position);
  }

  tokens.push({ type: 'EOF', value: '', position });
  return tokens;
}
