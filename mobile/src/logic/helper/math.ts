import { formatQuantity } from './units';

const PERCENT_OF = /^(-?\d+(?:\.\d+)?)\s*%\s*of\s+(-?\d+(?:\.\d+)?)$/i;

export function tryMath(input: string): string | null {
  let text = input.trim();
  if (!text) return null;
  text = text.replace(/^(?:calc|calculate|what(?:'s| is))\s+/i, '').trim();
  const percent = PERCENT_OF.exec(text.replace(/\s+/g, ' '));
  if (percent) {
    const result = (Number(percent[1]) / 100) * Number(percent[2]);
    return formatQuantity(result);
  }
  if (!looksLikeExpression(text)) return null;
  try {
    return formatQuantity(evaluate(text));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'bad expression';
    if (message === 'divide by zero') return 'I can’t divide by zero.';
    if (message === 'sqrt') return 'I can’t take the square root of a negative number.';
    return 'I couldn’t read that as math. Try `2 * (3 + 4)` or `20% of 80`.';
  }
}

function looksLikeExpression(text: string): boolean {
  if (!/\d/.test(text)) return false;
  return /^(?:sqrt|abs|pi|\d|\s|[()+\-*/.^%])+$/i.test(text);
}

function evaluate(input: string): number {
  const src = input.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
  if (src.length > 200) throw new Error('too long');
  let index = 0;
  const peek = () => src[index];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = src[index++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = src[index++];
      const right = parsePower();
      if (op === '/' && right === 0) throw new Error('divide by zero');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function parsePower(): number {
    const left = parseUnary();
    if (peek() !== '^') return left;
    index += 1;
    const right = parsePower();
    if (!Number.isInteger(right) || right < 0 || right > 20) throw new Error('exponent');
    return left ** right;
  }
  function parseUnary(): number {
    if (peek() === '+') {
      index += 1;
      return parseUnary();
    }
    if (peek() === '-') {
      index += 1;
      return -parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary(): number {
    if (peek() === '(') {
      index += 1;
      const value = parseExpr();
      if (peek() !== ')') throw new Error('paren');
      index += 1;
      return value;
    }
    if (src.startsWith('sqrt(', index) || src.startsWith('abs(', index)) {
      const name = src.startsWith('sqrt(', index) ? 'sqrt' : 'abs';
      index += name.length + 1;
      const value = parseExpr();
      if (peek() !== ')') throw new Error('paren');
      index += 1;
      if (name === 'sqrt') {
        if (value < 0) throw new Error('sqrt');
        return Math.sqrt(value);
      }
      return Math.abs(value);
    }
    const match = /^(\d+(?:\.\d+)?)/.exec(src.slice(index));
    if (!match) throw new Error('number');
    index += match[1].length;
    if (peek() === '%') {
      index += 1;
      return Number(match[1]) / 100;
    }
    return Number(match[1]);
  }

  const value = parseExpr();
  if (index !== src.length || !Number.isFinite(value)) throw new Error('end');
  return value;
}
