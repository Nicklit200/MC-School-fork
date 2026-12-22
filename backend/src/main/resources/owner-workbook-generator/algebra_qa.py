#!/usr/bin/env python3
"""Bounded, non-evaluating symbolic QA for explicit lesson assertions.

SymPy receives only expression trees built by this parser, never untrusted Python
or parse_expr/eval input. Missing assertions are reported as missing coverage.
"""
import json
import re
import sys
from pathlib import Path
import sympy as s

SYMBOLS = {name: s.Symbol(name, real=True) for name in ('x', 'y', 'z', 'a', 'b', 'c', 'm', 'n',
                                                      'd', 'h', 'k', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w')}
FUNCTIONS = {'sqrt': s.sqrt, 'sin': s.sin, 'cos': s.cos, 'exp': s.exp, 'log': s.log, 'abs': s.Abs}
TOKEN = re.compile(r'\s*(\d+(?:\.\d+)?|[A-Za-z]+|\*\*|[+\-*/^(),])')


def degree_bound(value):
    if value.is_Atom:
        return 1 if value.is_Symbol else 0
    if value.is_Add:
        return max(map(degree_bound, value.args))
    if value.is_Mul:
        return sum(map(degree_bound, value.args))
    if value.is_Pow and value.exp.is_Integer:
        return degree_bound(value.base) * abs(int(value.exp))
    return sum(map(degree_bound, value.args))


def bounded(value):
    if s.count_ops(value) > 120 or degree_bound(value) > 32:
        raise ValueError('Symbolic complexity limit exceeded')
    for number in value.atoms(s.Rational):
        if int(number.p).bit_length() > 4096 or int(number.q).bit_length() > 4096:
            raise ValueError('Numeric complexity limit exceeded')
    return value


def plain_tex(text):
    if not isinstance(text, str) or not text.strip() or len(text) > 2000:
        raise ValueError('Expression must contain 1..2000 characters')
    text = text.replace('−', '-').replace('×', '*').replace('·', '*')
    text = text.replace('÷', '/').replace('∶', '/').replace(':', '/')
    # Only complete TeX command names are aliases. For example \divide and
    # \colonize must remain unsupported, not become a different expression.
    text = re.sub(r'\\(?:div|colon)(?![A-Za-z])', '/', text)
    text = re.sub(r'\\(?:dfrac|tfrac)(?![A-Za-z])', lambda _: r'\frac', text)
    text = text.replace(r'\left', '').replace(r'\right', '').replace(r'\cdot', '*').replace(r'\times', '*')
    # A whole number directly followed by a numeric proper fraction is a
    # mixed number: 1\frac{7}{12} = 1 + 7/12, NOT 1 * 7/12.
    # This also accepts 1 7/12 and spacing commands such as 1\,\frac{7}{12}.
    # Explicit multiplication (1 * \frac{7}{12}) and symbolic coefficients
    # (x\frac{7}{12}) retain their existing multiplication semantics.
    def mixed_number(match):
        whole, numerator, denominator = match.groups()
        if int(denominator) == 0:
            raise ValueError('Zero denominator')
        return f'({whole}+({numerator}/{denominator}))'

    text = re.sub(
        r'(?<![A-Za-z0-9_.\)])(\d+)(?:[ \t]|\\[,; ]|\\quad)*\\frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\}',
        mixed_number, text
    )
    text = re.sub(
        r'(?<![A-Za-z0-9_.\)])(\d+)[ \t]+(\d+)[ \t]*/[ \t]*(\d+)(?![A-Za-z0-9_.])',
        mixed_number, text
    )
    def group(pos):
        while pos < len(text) and text[pos].isspace():
            pos += 1
        if pos >= len(text) or text[pos] != '{':
            raise ValueError('TeX command requires a braced argument')
        end, depth = pos + 1, 1
        while end < len(text) and depth:
            depth += (text[end] == '{') - (text[end] == '}')
            end += 1
        if depth:
            raise ValueError('Unbalanced TeX group')
        return text[pos + 1:end - 1], end
    # Each expansion removes one command. Nested commands are handled recursively.
    for _ in range(100):
        match = re.search(r'\\(frac|sqrt)\b', text)
        if not match:
            break
        first, end = group(match.end())
        if match[1] == 'frac':
            second, end = group(end)
            replacement = f'(({plain_tex(first)})/({plain_tex(second)}))'
        else:
            replacement = f'sqrt({plain_tex(first)})'
        text = text[:match.start()] + replacement + text[end:]
    if '\\' in text:
        raise ValueError('Unsupported TeX command in algebra assertion')
    return text.replace('{', '(').replace('}', ')')


class Parser:
    def __init__(self, text):
        self.tokens = []
        self.denominators = []
        text = plain_tex(text).strip()
        pos = 0
        while pos < len(text):
            match = TOKEN.match(text, pos)
            if not match:
                raise ValueError('Unsupported algebra syntax')
            self.append(match[1])
            pos = match.end()
        if len(self.tokens) > 400:
            raise ValueError('Algebra assertion is too complex')
        self.pos = 0
        self.depth = 0

    def append(self, token):
        """School products may be written without a sign: 12ab means 12*a*b."""
        letters = (2 <= len(token) <= 4 and all(letter in SYMBOLS for letter in token)
                   and not any(token.startswith(name) for name in FUNCTIONS))
        if not letters:
            self.tokens.append(token)
            return
        # 1/ab and 6ab/2ab can be read in two ways, so a fraction must be explicit.
        before = self.tokens[-2:]
        if before and (before[-1] == '/' or len(before) == 2 and before[0] == '/' and before[1][0].isdigit()):
            raise ValueError('Ambiguous division: use a fraction or parentheses')
        self.tokens.extend(token)

    def peek(self):
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def take(self):
        token = self.peek()
        self.pos += 1
        return token

    def expression(self, minimum=0):
        self.depth += 1
        if self.depth > 35:
            raise ValueError('Algebra nesting limit exceeded')
        token = self.take()
        if token in ('+', '-'):
            result = self.expression(25)
            if token == '-':
                result = -result
        elif token == '(':
            result = self.expression()
            if self.take() != ')':
                raise ValueError('Unbalanced parentheses')
        elif token in FUNCTIONS:
            if self.take() != '(':
                raise ValueError('Function needs parentheses')
            argument = self.expression()
            if self.take() != ')':
                raise ValueError('Function needs one argument')
            result = FUNCTIONS[token](argument)
        elif token in SYMBOLS:
            result = SYMBOLS[token]
        elif token and re.fullmatch(r'\d+(?:\.\d+)?', token):
            if len(token) > 30:
                raise ValueError('Numeric literal is too long')
            result = s.Rational(token)
        else:
            raise ValueError('Unknown symbol or invalid expression')
        while True:
            op = self.peek()
            implicit = op is not None and (op == '(' or op in SYMBOLS or op in FUNCTIONS)
            priority = 20 if implicit else {'+': 10, '-': 10, '*': 20, '/': 20, '^': 30, '**': 30}.get(op, -1)
            if priority < minimum:
                break
            if not implicit:
                self.take()
            right = self.expression(priority if op in ('^', '**') else priority + 1)
            if implicit or op == '*':
                result *= right
            elif op == '+':
                result += right
            elif op == '-':
                result -= right
            elif op == '/':
                if right == 0:
                    raise ValueError('Zero denominator')
                self.denominators.append(right)
                result /= right
            else:
                if not right.is_Integer or abs(right) > 12:
                    raise ValueError('Only integer powers from -12 to 12 are supported in QA')
                if degree_bound(result) * abs(int(right)) > 32:
                    raise ValueError('Power complexity limit exceeded')
                if result.is_Rational and max(int(result.p).bit_length(), int(result.q).bit_length()) * abs(int(right)) > 4096:
                    raise ValueError('Numeric power complexity limit exceeded')
                if right < 0:
                    self.denominators.append(result)
                result = result ** right
            bounded(result)
        self.depth -= 1
        return result

    def parse(self):
        value = self.expression()
        if self.pos != len(self.tokens) or value.has(s.zoo, s.nan, s.oo, -s.oo):
            raise ValueError('Invalid or non-finite expression')
        return value


def parse(text):
    parser = Parser(text)
    return parser.parse(), parser.denominators


def restrictions(raw):
    if not isinstance(raw, list) or len(raw) > 20:
        raise ValueError('restrictions must be a list with at most 20 exclusions')
    values = []
    for text in raw:
        if not isinstance(text, str):
            raise ValueError('Restriction must be text, for example x != 3')
        pair = re.split(r'!=|≠|\\ne(?:q)?\b', text)
        if len(pair) != 2:
            raise ValueError('Only explicit != domain exclusions are supported')
        left, _ = parse(pair[0])
        right, _ = parse(pair[1])
        exclusion = s.simplify(left - right)
        if not exclusion.free_symbols or exclusion == 0:
            raise ValueError('Restriction must exclude a meaningful variable value')
        values.append(exclusion)
    return values


def real_poles(denominators):
    result = set()
    for denominator in denominators:
        symbols = denominator.free_symbols
        if len(symbols) != 1:
            if symbols:
                raise ValueError('Domain validation supports one variable per denominator')
            continue
        variable = next(iter(symbols))
        if not denominator.is_polynomial(variable) or s.degree(denominator, variable) > 4:
            raise ValueError('Domain validation requires polynomial denominators of degree <= 4')
        for root in s.solveset(denominator, variable, domain=s.S.Reals):
            result.add((variable, root))
    return result


def canonical_answer(value):
    """Exact output from a bounded expression tree, never a proposed AI answer."""
    value = bounded(s.simplify(value))
    if value.has(s.zoo, s.nan, s.oo, -s.oo) or value.is_real is False:
        raise ValueError('Derived answer is not a finite real expression')
    symbols = value.free_symbols
    # Rational functions are real on their original denominator domain. Other
    # forms must be provably real and finite, not an unchecked sqrt/log domain.
    rational = bool(symbols) and value.is_rational_function(*symbols)
    if not rational and (value.is_real is not True or value.is_finite is not True):
        raise ValueError('Derived answer has an unsupported real or finite domain')
    answer = s.sstr(value).replace('Abs(', 'abs(')
    # Keep outputs inside the same safe parser language and complexity budget.
    parsed, _ = parse(answer)
    if s.simplify(parsed - value) != 0:
        raise ValueError('Derived answer cannot be represented exactly')
    return answer


def visible_terms(text):
    """Split the printed task at its top-level plus and minus signs."""
    terms, current, depth = [], [], 0
    for token in Parser(text).tokens:
        if token == '(':
            depth += 1
        elif token == ')':
            depth -= 1
        elif token in ('+', '-') and depth == 0 and current and current[-1] not in ('+', '-', '*', '/', '^', '**'):
            terms.append(current)
            current = []
        current.append(token)
    terms.append(current)
    return [parse(' '.join(term))[0] for term in terms]


def factored_answer(text):
    """Take the greatest common factor out of a visible sum (Ausklammern)."""
    value, denominators = parse(text)
    terms = visible_terms(text)
    if denominators or len(terms) < 2 or not value.free_symbols:
        raise ValueError('Factoring requires a visible sum of polynomial terms')
    symbols = sorted(value.free_symbols, key=str)
    if not value.is_polynomial(*symbols):
        raise ValueError('Factoring requires a polynomial')
    polynomial = s.Poly(value, *symbols)
    if not all(number.is_Integer for number in polynomial.coeffs()):
        raise ValueError('Factoring requires integer coefficients')
    if len(polynomial.terms()) < 2:
        raise ValueError('Factoring requires at least two different terms')
    common = s.Integer(s.gcd_list(polynomial.coeffs()))
    for symbol, power in zip(symbols, map(min, zip(*polynomial.monoms()))):
        common *= symbol ** power
    brackets = []
    # x(a+b)-y(a+b): a whole bracket is shared by every printed term. A bracket that only
    # appears after a binomial formula, as in x^2-9, is a different exercise.
    for factor, _ in s.factor_list(value)[1]:
        if factor.is_Add and all(s.Poly(term, *symbols).rem(s.Poly(factor, *symbols)).is_zero for term in terms):
            brackets.append(factor)
    if common == 1 and not brackets:
        raise ValueError('The terms have no common factor')
    if common != 1 and Parser(text).tokens[0] == '-':
        common = -common
    rest = s.expand(s.cancel(value / s.Mul(common, *brackets)))
    if not rest.is_Add:
        raise ValueError('Factoring requires a visible sum of polynomial terms')
    # Joined as text: SymPy would multiply 2*(a + b) out again.
    parts = [f'({s.sstr(factor)})' for factor in (*brackets, rest)]
    answer = '*'.join(([] if common == 1 else [s.sstr(common)]) + parts)
    parsed, _ = parse(answer)
    if s.expand(parsed - value) != 0:
        raise ValueError('Derived factorisation cannot be represented exactly')
    return answer


def validate(assertion):
    if not isinstance(assertion, dict):
        raise ValueError('Algebra assertion must be an object')
    excluded = restrictions(assertion.get('restrictions', []))
    kind = assertion.get('kind')
    if kind == 'expressionValue':
        expression, _ = parse(assertion['expression'])
        answer = canonical_answer(expression)
        # Reuse the existing equivalence and original-domain proof. In
        # particular cancellation still requires the visible exclusion.
        validate({'kind': 'equivalence', 'expression': assertion['expression'],
                  'answer': answer, 'restrictions': assertion.get('restrictions', [])})
        return {'kind': kind, 'passed': True, 'answer': answer}
    elif kind == 'factorValue':
        if excluded:
            raise ValueError('Factoring a polynomial needs no restrictions')
        return {'kind': kind, 'passed': True, 'answer': factored_answer(assertion['expression'])}
    elif kind == 'equationValue':
        # Server-derived exact solutions for bounded, single-variable
        # polynomial/rational equations, including genuine quadratic tasks.
        sides = assertion['equation'].split('=')
        if len(sides) != 2:
            raise ValueError('Equation must have exactly one equals sign')
        left, ld = parse(sides[0])
        right, rd = parse(sides[1])
        variables = left.free_symbols | right.free_symbols
        declared = assertion.get('variable')
        if len(variables) != 1 or declared not in SYMBOLS or variables != {SYMBOLS[declared]}:
            raise ValueError('Equation variable must match the visible task')
        variable = SYMBOLS[declared]
        denominators = ld + rd
        # Validate the entire original domain before any cancellation.
        real_poles(denominators)
        numerator, denominator = s.fraction(bounded(s.cancel(left - right)))
        if not numerator.is_polynomial(variable) or s.degree(numerator, variable) > 2:
            raise ValueError('Homework equation requires a polynomial numerator of degree <= 2')
        if numerator == 0:
            raise ValueError('Identity requires a different explicit task type')
        roots = s.solveset(numerator, variable, domain=s.S.Reals)
        if roots == s.S.EmptySet:
            roots = []
        elif not isinstance(roots, s.FiniteSet):
            raise ValueError('Equation solution set cannot be verified exactly')
        answers = []
        for root in sorted(roots, key=s.default_sort_key):
            if any(s.simplify(d.subs(variable, root)) == 0 for d in denominators + excluded + [denominator]):
                continue
            residual = s.simplify((left - right).subs(variable, root))
            if residual != 0 or residual.has(s.zoo, s.nan, s.oo, -s.oo):
                raise ValueError('Derived root does not satisfy the original equation')
            answers.append(canonical_answer(root))
        return {'kind': kind, 'passed': True, 'variable': declared, 'answers': answers}
    elif kind == 'linearValue':
        sides = assertion['equation'].split('=')
        if len(sides) != 2:
            raise ValueError('Equation must have exactly one equals sign')
        left, _ = parse(sides[0])
        right, _ = parse(sides[1])
        variables = left.free_symbols | right.free_symbols
        if len(variables) != 1:
            raise ValueError('A linear task must contain exactly one variable')
        variable = next(iter(variables))
        if 'variable' in assertion and assertion['variable'] != str(variable):
            raise ValueError('Declared variable does not match the visible linear equation')
        difference = bounded(s.cancel(left - right))
        if not difference.is_polynomial(variable) or s.degree(difference, variable) != 1:
            raise ValueError('A linear task requires a nonconstant affine difference')
        polynomial = s.Poly(difference, variable)
        answer = canonical_answer(-polynomial.TC() / polynomial.LC())
        validate({'kind': 'linearSolution', 'equation': assertion['equation'],
                  'solution': {str(variable): answer}, 'restrictions': assertion.get('restrictions', [])})
        return {'kind': kind, 'passed': True, 'variable': str(variable), 'answer': answer}
    elif kind == 'equivalence':
        expression, denominators = parse(assertion['expression'])
        answer, answer_denominators = parse(assertion['answer'])
        if s.count_ops(expression) + s.count_ops(answer) > 120:
            raise ValueError('Symbolic complexity limit exceeded')
        if s.simplify(expression - answer) != 0:
            raise ValueError('Expressions are not equivalent')
        changed_domain = real_poles(denominators) ^ real_poles(answer_denominators)
        for variable, pole in changed_domain:
            if not any(s.simplify(item.subs(variable, pole)) == 0 for item in excluded):
                raise ValueError(f'Missing domain restriction: {variable} != {pole}')
    elif kind in ('solution', 'linearSolution'):
        sides = assertion['equation'].split('=')
        if len(sides) != 2:
            raise ValueError('Equation must have exactly one equals sign')
        left, ld = parse(sides[0])
        right, rd = parse(sides[1])
        solution = assertion.get('solution')
        if not isinstance(solution, dict) or not solution:
            raise ValueError('Solution must map variables to values')
        if kind == 'linearSolution':
            variables = left.free_symbols | right.free_symbols
            if len(variables) != 1:
                raise ValueError('A linear task must contain exactly one variable')
            variable = next(iter(variables))
            if set(solution) != {str(variable)}:
                raise ValueError('A linear task must supply exactly its own variable')
            difference = bounded(s.cancel(left - right))
            if not difference.is_polynomial(variable) or s.degree(difference, variable) != 1:
                raise ValueError('A linear task requires a nonconstant affine difference')
            polynomial = s.Poly(difference, variable)
            root = s.simplify(-polynomial.TC() / polynomial.LC())
            proposed, _ = parse(str(solution[str(variable)]))
            if root.is_real is not True or proposed.free_symbols or s.simplify(proposed - root) != 0:
                raise ValueError('Answer is not the unique real solution of the linear task')
        values = {}
        for name, raw in solution.items():
            if name not in SYMBOLS:
                raise ValueError('Unknown solution variable')
            value, _ = parse(str(raw))
            if value.free_symbols or value.is_real is not True:
                raise ValueError('Solution values must be real constants')
            values[SYMBOLS[name]] = value
        if (left.free_symbols | right.free_symbols) - values.keys():
            raise ValueError('Solution omits an equation variable')
        if any(s.simplify(d.subs(values)) == 0 for d in ld + rd + excluded):
            raise ValueError('Solution violates the original domain or an exclusion')
        residual = s.simplify((left - right).subs(values))
        if residual != 0 or residual.has(s.zoo, s.nan, s.oo, -s.oo):
            raise ValueError('Solution does not satisfy the original equation')
    else:
        raise ValueError('Unknown algebra assertion kind')
    return {'kind': kind, 'passed': True}


def verify_teacher_numeric_solutions(document):
    """Verify arithmetic equalities in private teacher PDFs, even when an
    unrelated qa.algebra assertion happens to be valid. Symbolic equations
    are left to explicit qa.algebra assertions and teacher review.
    """
    checked = 0
    failures = []

    def check_item(item, position):
        nonlocal checked
        if not isinstance(item, dict):
            return
        value = item.get('math')
        if isinstance(value, dict):
            raw = value.get('latex')
            if raw is None and isinstance(value.get('tokens'), list):
                raw = ''.join(str(x) for x in value['tokens'])
        elif isinstance(value, list):
            raw = ''.join(str(x) for x in value) if all(isinstance(x, str) for x in value) else None
        else:
            raw = value if isinstance(value, str) else None
        if not raw or '=' not in raw or len(raw) > 2000:
            return
        parts = [part.strip() for part in raw.split('=')]
        if not 2 <= len(parts) <= 8 or any(not part for part in parts):
            return
        try:
            values = [parse(part)[0] for part in parts]
        except (ValueError, TypeError, KeyError, NotImplementedError):
            # Some teacher equations contain symbols or notation outside the
            # bounded parser. Never claim these were automatically verified.
            return
        if any(v.free_symbols for v in values):
            return
        checked += 1
        if any(v.is_real is not True or v.is_finite is not True for v in values):
            failures.append({'position': position, 'error': 'Non-finite numeric teacher solution'})
        elif any(s.simplify(a - b) != 0 for a, b in zip(values, values[1:])):
            failures.append({'position': position, 'error': 'Incorrect numeric teacher solution'})

    def walk(node, depth=0):
        if depth > 24:
            raise ValueError('Teacher solution nesting limit exceeded')
        if isinstance(node, list):
            for child in node:
                walk(child, depth + 1)
        elif isinstance(node, dict):
            if node.get('type') == 'solutions':
                items = node.get('items', [])
                if not isinstance(items, list) or len(items) > 200:
                    raise ValueError('Invalid teacher solution list')
                for i, item in enumerate(items):
                    check_item(item, i + 1)
            for key in ('blocks', 'children', 'left', 'right'):
                if key in node:
                    walk(node[key], depth + 1)

    for page in document.get('teacherPages', []):
        walk(page)
    return {'checked': checked, 'failed': failures}


def verify_document(document):
    assertions = list(document.get('qa', {}).get('algebra', []))
    def walk(node, depth=0):
        if depth > 40:
            raise ValueError('Document nesting limit exceeded')
        if isinstance(node, dict):
            if 'validation' in node:
                assertions.append(node['validation'])
            for key, item in node.items():
                if key not in ('qa', 'validation'):
                    walk(item, depth + 1)
        elif isinstance(node, list):
            for item in node:
                walk(item, depth + 1)
    walk(document)
    if len(assertions) > 120:
        raise ValueError('At most 120 algebra assertions are allowed')
    explicit = len(list(document.get('qa', {}).get('algebra', [])))
    results = []
    for index, assertion in enumerate(assertions):
        # Tell the author where the assertion lives: the qa.algebra list comes
        # first, inline "validation" objects follow in document order.
        where = f'qa.algebra[{index}]' if index < explicit else f'inline validation #{index - explicit + 1}'
        try:
            results.append({'index': index, 'where': where, **validate(assertion)})
        except (ValueError, KeyError, TypeError, NotImplementedError) as error:
            kind = assertion.get('kind') if isinstance(assertion, dict) else None
            reason = f'Missing field {error}' if isinstance(error, KeyError) else str(error)
            results.append({'index': index, 'where': where, 'kind': kind if isinstance(kind, str) else None,
                            'passed': False, 'error': reason})
    numeric = verify_teacher_numeric_solutions(document)
    return {'passed': all(item['passed'] for item in results) and not numeric['failed'],
            'checked': len(results), 'teacherNumericSolutions': numeric,
            'coverage': 'explicit assertions and parseable teacher numeric equalities' if results else 'teacher numeric equalities only',
            'results': results}


if __name__ == '__main__':
    try:
        document = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
        result = verify_document(document)
    except Exception as error:
        result = {'passed': False, 'checked': 0, 'error': str(error)}
    print(json.dumps(result, ensure_ascii=True))
    if not result['passed']:
        # One short line that survives log truncation: which checks failed and why.
        # It holds positions and fixed reasons only, never task text.
        failures = [{'where': item.get('where'), 'kind': item.get('kind'), 'error': item.get('error')}
                    for item in result.get('results', []) if not item.get('passed')]
        failures += [{'where': f"teacher solutions item {item.get('position')}", 'kind': None, 'error': item.get('error')}
                     for item in result.get('teacherNumericSolutions', {}).get('failed', [])]
        if not failures and result.get('error'):
            failures = [{'where': 'document', 'kind': None, 'error': result['error']}]
        print('MATH_QA_FAILURES=' + json.dumps(failures[:12], ensure_ascii=True), file=sys.stderr)
    sys.exit(0 if result['passed'] else 1)
