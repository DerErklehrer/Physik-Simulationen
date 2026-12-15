export const operations = ['+', '−', '·', ':'];
export const operationNames = { '+': 'Addition', '−': 'Subtraktion', '·': 'Multiplikation', ':': 'Division' };

function gcd(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

export function rational(n, d = 1) {
  const divisor = gcd(Math.abs(n), Math.abs(d));
  const sign = Math.sign(d);
  return { n: sign * (n / divisor), d: Math.abs(d) / divisor };
}

export function calculate(op, a, b) {
  switch (op) {
    case '+': return rational(a.n * b.d + b.n * a.d, a.d * b.d);
    case '−': return rational(a.n * b.d - b.n * a.d, a.d * b.d);
    case '·': return rational(a.n * b.n, a.d * b.d);
    case ':':
      if (b.n === 0) throw new RangeError('Division durch null');
      return rational(a.n * b.d, a.d * b.n);
    default: throw new Error('Unbekannte Rechenart');
  }
}

function finiteDecimal(value) {
  let denominator = value.d;
  for (const factor of [2, 5]) {
    while (denominator % factor === 0) denominator /= factor;
  }
  if (denominator !== 1) return null;
  let remainder = Math.abs(value.n) % value.d;
  let digits = '';
  while (remainder) {
    remainder *= 10;
    digits += Math.floor(remainder / value.d);
    remainder %= value.d;
  }
  return (value.n < 0 ? '−' : '') + Math.floor(Math.abs(value.n) / value.d) + (digits ? ',' + digits : '');
}

const mn = x => '<mn>' + x + '</mn>';
const mo = x => '<mo>' + x + '</mo>';
const row = x => '<mrow>' + x + '</mrow>';
const fraction = (n, d) => '<mfrac>' + (n < 0 ? row(mo('−') + mn(-n)) : mn(n)) + (d < 0 ? row(mo('−') + mn(-d)) : mn(d)) + '</mfrac>';
export const math = content => '<math>' + content + '</math>';

function numberMath(value, style = 'fraction') {
  const magnitude = Math.abs(value.n);
  const sign = value.n < 0 ? mo('−') : '';
  if (style === 'decimal') {
    const decimal = finiteDecimal({ n: magnitude, d: value.d });
    if (decimal !== null) return sign + mn(decimal);
  }
  if (value.d === 1) return sign + mn(magnitude);
  if (style === 'mixed' && magnitude > value.d) {
    return sign + row(mn(Math.floor(magnitude / value.d)) + '<mspace width="0.22em"/>' + fraction(magnitude % value.d, value.d));
  }
  if (value.raw) return sign + fraction(Math.abs(value.raw[0]), value.raw[1]);
  return sign + fraction(magnitude, value.d);
}

const integer = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
const pick = arr => arr[integer(0, arr.length - 1)];
const shuffle = arr => {
  const pending = arr.slice(), result = [];
  while (pending.length) result.push(pending.splice(integer(0, pending.length - 1), 1)[0]);
  return result;
};

function randomLeaf(style, level, denominator, divisor = false) {
  let n, d;
  if (style === 'decimal') {
    if (divisor) {
      [n, d] = pick(level === 0
        ? [[2, 10], [4, 10], [5, 10], [8, 10]]
        : [[125, 100], [25, 10], [4, 10], [8, 10], [32, 10], [625, 100]]);
    } else {
      d = level === 0 ? 10 : pick(level === 1 ? [10, 100] : [10, 100, 1000]);
      const places = d === 1000 ? 100 : d === 100 ? 10 : 1;
      n = (level === 0 ? integer(0, 2) : integer(0, 4)) * d + integer(1, 9) * places + (places > 1 ? integer(0, places - 1) : 0);
    }
  } else {
    d = denominator;
    n = integer(1, d - 1);
    if (style === 'mixed' || style === 'improper') n += integer(1, level === 0 ? 2 : 3) * d;
  }
  if (level >= 2 && Math.random() < (level === 2 ? .22 : .39)) n = -n;
  const value = rational(n, d);
  if (style === 'fraction' || style === 'improper') value.raw = [n, d];
  return { style, value };
}

function leafStyles(category, count) {
  if (category === 'fractions') return Array(count).fill('fraction');
  if (category === 'decimals') return Array(count).fill('decimal');
  if (category === 'mixed') return Array.from({ length: count }, (_, i) => i % 2 ? 'improper' : 'mixed');
  if (category === 'pairs') {
    const pair = pick([['fraction', 'decimal'], ['mixed', 'fraction'], ['decimal', 'mixed']]);
    return shuffle(Array.from({ length: count }, (_, i) => pair[i % 2]));
  }
  const styles = ['fraction', 'mixed', 'decimal'];
  return shuffle(count === 4 ? [...styles, pick(styles)] : styles);
}

function expressionNode(op, left, right) {
  return { op, left, right, value: calculate(op, left.value, right.value) };
}

function makeTask(category, level, op) {
  const count = level === 3 ? 4 : level === 2 || category === 'all' ? 3 : 2;
  const styles = leafStyles(category, count);
  const d = pick([3, 4, 5, 6, 8, 10]);
  const denominators = level === 0 && (op === '+' || op === '−') ? [d] : [2, 3, 4, 5, 6, 8, 9, 10, 12];
  const secondary = level === 3 ? pick(operations.filter(x => x !== op)) : '+';
  const divisorIndex = count === 3 ? 2 : 1;
  const leaves = styles.map((style, i) => randomLeaf(style, level, pick(denominators), (i === divisorIndex && op === ':') || (i === 3 && secondary === ':')));
  const [a, b, c, e] = leaves;
  const node = count === 2 ? expressionNode(op, a, b)
    : count === 3 ? (op === ':' || level < 2)
      ? expressionNode(op, expressionNode('+', a, b), c)
      : expressionNode(op, a, expressionNode('+', b, c))
    : expressionNode(pick(['+', '−']), expressionNode(op, a, b), expressionNode(secondary, c, e));
  return { node, leaves, category, level };
}

const priority = op => op === '+' || op === '−' ? 1 : 2;
const parens = content => mo('(') + content + mo(')');

export function term(task, parentOp, right = false) {
  if (!task.op) {
    const part = numberMath(task.value, task.style);
    return parentOp && (task.value.n < 0 || (task.style === 'mixed' && priority(parentOp) === 2)) ? parens(part) : part;
  }
  const content = row(term(task.left, task.op) + mo(task.op) + term(task.right, task.op, true));
  const needsParens = parentOp && (priority(task.op) < priority(parentOp) || (right && priority(task.op) === priority(parentOp)));
  return needsParens ? parens(content) : content;
}

export function createTask(category, level, operation, previous = '') {
  for (let attempt = 0; attempt < 120; attempt++) {
    const task = makeTask(category, level, operation === 'random' ? pick(operations) : operation);
    if (level === 0 && task.node.value.n < 0) continue;
    if (attempt < 119 && term(task.node) === previous) continue;
    return task;
  }
  throw new Error('Keine passende Aufgabe erzeugt');
}

export function postorder(node) {
  if (!node.op) return [];
  return [...postorder(node.left), ...postorder(node.right), node];
}

export function answerMatches(input, value) {
  const normalized = input.trim().replaceAll('−', '-');
  if (!normalized || normalized.length > 40) return null;
  const wholeAndFraction = normalized.match(/^([+-]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  const quotient = normalized.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  const decimal = normalized.match(/^([+-]?)(\d*)(?:[,.](\d+))?$/);
  let n, d;
  if (wholeAndFraction) {
    const [, sign, whole, part, denominator] = wholeAndFraction;
    d = BigInt(denominator);
    if (BigInt(part) >= d) return null;
    n = (sign === '-' ? -1n : 1n) * (BigInt(whole) * d + BigInt(part));
  } else if (quotient) {
    n = BigInt(quotient[1]);
    d = BigInt(quotient[2]);
  } else if (decimal && (decimal[2] || decimal[3])) {
    const [, sign, whole, digits = ''] = decimal;
    n = BigInt((sign || '+') + (whole || '0') + digits);
    d = 10n ** BigInt(digits.length);
  } else {
    return null;
  }
  if (d === 0n) return null;
  return n * BigInt(value.d) === d * BigInt(value.n);
}

export function ruleFor(op, decimals) {
  if (decimals) {
    return {
      '+': 'Schreibe Komma unter Komma. Ergänze bei Bedarf rechts Nullen und addiere stellenweise.',
      '−': 'Schreibe Komma unter Komma. Ergänze Nullen und subtrahiere stellenweise. Beim Subtrahieren einer negativen Zahl addierst du ihre Gegenzahl.',
      '·': 'Multipliziere zunächst ohne Kommas. Zähle die Nachkommastellen der Faktoren zusammen. So viele Nachkommastellen hat das Produkt vor dem Streichen überflüssiger Nullen.',
      ':': 'Multipliziere Dividend und Divisor mit derselben Zehnerpotenz, bis der Divisor ganzzahlig ist. Dividiere dann durch diese ganze Zahl. Der Divisor darf nie null sein.'
    }[op];
  }
  return {
    '+': 'Mache die Brüche gleichnamig. Addiere die Zähler und behalte den gemeinsamen Nenner.',
    '−': 'Mache die Brüche gleichnamig. Subtrahiere die Zähler und behalte den gemeinsamen Nenner.',
    '·': 'Zähler mal Zähler, Nenner mal Nenner. Du kannst im Produkt gemeinsame Faktoren in Zähler und Nenner kürzen.',
    ':': 'Multipliziere den ersten Bruch mit dem Kehrbruch des zweiten. Für den Kehrbruch vertauschst du Zähler und Nenner. Durch null darfst du nicht teilen.'
  }[op];
}

const exactFraction = value => value.n < 0
  ? mo('−') + fraction(-value.n, value.d)
  : fraction(value.n, value.d);
const signedFraction = value => value.n < 0 ? parens(exactFraction(value)) : exactFraction(value);
const signRule = 'Bei Multiplikation und Division liefern gleiche Vorzeichen ein positives Ergebnis, verschiedene Vorzeichen ein negatives.';

export function tipFor(task) {
  const first = postorder(task.node)[0];
  const introduction = task.node === first ? '' : 'Beginne mit diesem Teilterm: ';
  const label = introduction ? math(term(first)) + '. ' : '';
  const decimals = task.category === 'decimals';
  const conversions = [first.left.style, first.right.style];
  const preparation = decimals ? ''
    : conversions.includes('mixed') ? 'Wandle die gemischte Zahl zuerst in einen unechten Bruch um. '
    : conversions.includes('decimal') ? 'Schreibe die Dezimalzahl zunächst als Zehntel, Hundertstel oder Tausendstel und kürze bei Bedarf. ' : '';
  const sign = priority(first.op) === 2 && (first.left.value.n < 0 || first.right.value.n < 0) ? ' ' + signRule : '';
  return introduction + label + preparation + ruleFor(first.op, decimals) + sign;
}

function fractionStep(node) {
  const { op, left, right, value } = node;
  const a = left.value, b = right.value;
  const equal = mo('=');
  const formula = signedFraction(a) + mo(op) + signedFraction(b) + equal;
  const common = a.d * b.d / gcd(a.d, b.d);
  const topA = a.n * (common / a.d), topB = b.n * (common / b.d);
  let calculation, instruction;
  if (op === '+' || op === '−') {
    const top = op === '+' ? topA + topB : topA - topB;
    const withCommon = fraction(topA, common) + mo(op) + (topB < 0 ? parens(fraction(topB, common)) : fraction(topB, common));
    calculation = (a.d !== b.d ? withCommon + equal : '') + fraction(top, common);
    instruction = 'Gemeinsamer Nenner ' + common + '. Rechne mit den vorzeichenbehafteten Zählern und kürze das Ergebnis.';
  } else if (op === '·') {
    calculation = fraction(a.n * b.n, a.d * b.d);
    instruction = 'Multipliziere Zähler und Nenner und kürze das Ergebnis.';
  } else {
    const inverse = rational(b.d, b.n);
    calculation = signedFraction(a) + mo('·') + signedFraction(inverse) + equal + fraction(a.n * inverse.n, a.d * inverse.d);
    instruction = 'Multipliziere mit dem Kehrbruch des Divisors und kürze.';
  }
  return { instruction, expression: formula + calculation + equal + numberMath(value) };
}

function decimalOperand(value) {
  const part = numberMath(value, 'decimal');
  return value.n < 0 ? parens(part) : part;
}

function decimalStep(node) {
  const { op, left, right, value } = node;
  const a = left.value, b = right.value;
  const dp = x => finiteDecimal(x).split(',')[1]?.length ?? 0;
  let instruction = ruleFor(op, true);
  let work = '';
  if (op === ':' && dp(b) > 0) {
    const scale = 10 ** dp(b);
    const scaled = v => decimalOperand(rational(v.n * scale, v.d));
    instruction = 'Multipliziere Dividend und Divisor mit ' + scale + '.';
    work = scaled(a) + mo(':') + scaled(b) + mo('=');
  } else if (op === '·') {
    const places = dp(a) + dp(b);
    const withoutComma = x => decimalOperand(rational(x.n * 10 ** dp(x), x.d));
    instruction = 'Multipliziere ohne Kommas und setze das Komma mit ' + places + (places === 1 ? ' Nachkommastelle.' : ' Nachkommastellen.');
    work = row(withoutComma(a) + mo('·') + withoutComma(b)) + mo(':') + mn(10 ** places) + mo('=');
  }
  return {
    instruction,
    expression: decimalOperand(a) + mo(op) + decimalOperand(b) + mo('=') + work + numberMath(value, 'decimal')
  };
}

export function solutionSteps(task) {
  const decimals = task.category === 'decimals';
  const steps = [];
  if (!decimals) {
    for (const leaf of task.leaves) {
      if (leaf.value.raw && leaf.value.raw[1] !== leaf.value.d) {
        steps.push({
          instruction: 'Kürze den Bruch.',
          expression: numberMath(leaf.value) + mo('=') + exactFraction(leaf.value)
        });
      }
      if (leaf.style !== 'mixed' && leaf.style !== 'decimal') continue;
      const value = leaf.value;
      let working = '';
      if (leaf.style === 'decimal') {
        const digits = finiteDecimal(value).replace('−', '');
        const places = digits.split(',')[1]?.length ?? 0;
        const denominator = 10 ** places;
        const numerator = Number(digits.replace(',', ''));
        if (value.d !== denominator) working = (value.n < 0 ? mo('−') : '') + fraction(numerator, denominator) + mo('=');
      } else {
        const magnitude = Math.abs(value.n);
        const whole = Math.floor(magnitude / value.d), remainder = magnitude % value.d;
        const numerator = mn(whole) + mo('·') + mn(value.d) + mo('+') + mn(remainder);
        working = (value.n < 0 ? mo('−') : '') + '<mfrac>' + row(numerator) + mn(value.d) + '</mfrac>' + mo('=');
      }
      steps.push({
        instruction: leaf.style === 'mixed' ? 'Schreibe die gemischte Zahl als unechten Bruch.' : 'Schreibe die Dezimalzahl als Bruch.',
        expression: numberMath(value, leaf.style) + mo('=') + working + exactFraction(value)
      });
    }
  }
  for (const node of postorder(task.node)) steps.push(decimals ? decimalStep(node) : fractionStep(node));
  const result = task.node.value;
  const alternative = !decimals && result.d !== 1 && finiteDecimal(result) !== null ? mo('=') + numberMath(result, 'decimal') : '';
  steps.push({ instruction: 'Ergebnis', expression: numberMath(result, decimals ? 'decimal' : 'fraction') + alternative });
  return steps;
}
