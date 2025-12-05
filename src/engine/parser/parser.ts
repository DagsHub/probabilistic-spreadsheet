import { Token, TokenType, ASTNode } from '../../types';
import { tokenize } from './tokenizer';
import { cellIdToCoord, expandRange } from '../../utils/cellReference';

export class ParseError extends Error {
  constructor(
    message: string,
    public position: number
  ) {
    super(message);
    this.name = 'ParseError';
  }
}

/**
 * Recursive descent parser for Excel-like formulas
 *
 * Grammar:
 * expression  -> comparison
 * comparison  -> term (('>' | '<' | '>=' | '<=') term)?
 * term        -> factor (('+' | '-') factor)*
 * factor      -> power (('*' | '/') power)*
 * power       -> unary ('^' power)?          // Right-associative
 * unary       -> '-' unary | primary
 * primary     -> NUMBER | STRING | cell_or_range | function_call | '(' expression ')'
 * cell_or_range -> CELL_REF (':' CELL_REF)?
 * function_call -> IDENTIFIER '(' args? ')'
 * args        -> expression (',' expression)*
 */
export class Parser {
  private tokens: Token[] = [];
  private pos: number = 0;

  parse(formula: string): ASTNode {
    this.tokens = tokenize(formula);
    this.pos = 0;
    const ast = this.parseExpression();
    this.expect('EOF');
    return ast;
  }

  private parseExpression(): ASTNode {
    return this.parseComparison();
  }

  private parseComparison(): ASTNode {
    let left = this.parseTerm();

    if (this.check('COMPARISON')) {
      const operator = this.advance().value as '>' | '<' | '>=' | '<=';
      const right = this.parseTerm();
      left = { type: 'binary', operator, left, right };
    }

    return left;
  }

  private parseTerm(): ASTNode {
    let left = this.parseFactor();

    while (this.check('OPERATOR') && ['+', '-'].includes(this.peek().value)) {
      const operator = this.advance().value as '+' | '-';
      const right = this.parseFactor();
      left = { type: 'binary', operator, left, right };
    }

    return left;
  }

  private parseFactor(): ASTNode {
    let left = this.parsePower();

    while (this.check('OPERATOR') && ['*', '/'].includes(this.peek().value)) {
      const operator = this.advance().value as '*' | '/';
      const right = this.parsePower();
      left = { type: 'binary', operator, left, right };
    }

    return left;
  }

  private parsePower(): ASTNode {
    const base = this.parseUnary();

    if (this.check('OPERATOR') && this.peek().value === '^') {
      this.advance();
      const exponent = this.parsePower(); // Right-associative
      return { type: 'binary', operator: '^', left: base, right: exponent };
    }

    return base;
  }

  private parseUnary(): ASTNode {
    if (this.check('OPERATOR') && this.peek().value === '-') {
      this.advance();
      const operand = this.parseUnary();
      return { type: 'unary', operator: '-', operand };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ASTNode {
    // NUMBER
    if (this.check('NUMBER')) {
      const token = this.advance();
      return { type: 'number', value: parseFloat(token.value) };
    }

    // STRING
    if (this.check('STRING')) {
      const token = this.advance();
      // Remove surrounding quotes
      return { type: 'string', value: token.value.slice(1, -1) };
    }

    // CELL_REF (possibly range)
    if (this.check('CELL_REF')) {
      const startToken = this.advance();
      const startId = startToken.value;
      const startCoord = cellIdToCoord(startId);

      if (this.check('COLON')) {
        this.advance();
        if (!this.check('CELL_REF')) {
          throw new ParseError('Expected cell reference after :', this.peek().position);
        }
        const endToken = this.advance();
        const endId = endToken.value;
        const endCoord = cellIdToCoord(endId);
        return {
          type: 'range',
          start: startCoord,
          end: endCoord,
          cells: expandRange(startCoord, endCoord),
        };
      }

      return { type: 'cell', id: startId, coord: startCoord };
    }

    // FUNCTION CALL
    if (this.check('IDENTIFIER')) {
      const nameToken = this.advance();
      const name = nameToken.value;

      if (!this.check('LPAREN')) {
        throw new ParseError(`Expected '(' after function name ${name}`, this.peek().position);
      }
      this.advance(); // consume '('

      const args = this.parseArgs();

      if (!this.check('RPAREN')) {
        throw new ParseError(`Expected ')' after function arguments`, this.peek().position);
      }
      this.advance(); // consume ')'

      return { type: 'function', name, args };
    }

    // PARENTHESIZED EXPRESSION
    if (this.check('LPAREN')) {
      this.advance();
      const expr = this.parseExpression();
      if (!this.check('RPAREN')) {
        throw new ParseError(`Expected ')' after expression`, this.peek().position);
      }
      this.advance();
      return expr;
    }

    throw new ParseError(`Unexpected token: ${this.peek().value || 'end of input'}`, this.peek().position);
  }

  private parseArgs(): ASTNode[] {
    const args: ASTNode[] = [];

    if (!this.check('RPAREN')) {
      args.push(this.parseExpression());

      while (this.check('COMMA')) {
        this.advance();
        args.push(this.parseExpression());
      }
    }

    return args;
  }

  // Helper methods

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private advance(): Token {
    const token = this.tokens[this.pos];
    this.pos++;
    return token;
  }

  private expect(type: TokenType): Token {
    if (!this.check(type)) {
      throw new ParseError(
        `Expected ${type} but got ${this.peek().type}`,
        this.peek().position
      );
    }
    return this.advance();
  }
}

/**
 * Convenience function to parse a formula
 */
export function parseFormula(formula: string): ASTNode {
  const parser = new Parser();
  return parser.parse(formula);
}
