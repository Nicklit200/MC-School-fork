import test from 'node:test';
import assert from 'node:assert/strict';
import {formatPlainMathText} from './math-typography.mjs';
import {richText,renderMath} from './math.mjs';
import {functionLabel,graphSvg} from './diagrams.mjs';
import {compileVisual} from './visual-tasks.mjs';

test('quadratic functions use raised exponents instead of caret text', () => {
  const label=functionLabel({kind:'quadratic',a:1,b:0,c:-1});
  assert.equal(label,'f(x) = x^2 - 1', 'canonical numeric source remains unchanged');
  assert.equal(formatPlainMathText(label),'f(x) = x<sup>2</sup> - 1');
  assert.equal(richText(label),'f(x) = x<sup>2</sup> - 1');
  assert.ok(!richText(label).includes('x^2'));
});

test('draw visual task prints correct raised powers without changing math evaluation', () => {
  const task=compileVisual({type:'graph',language:'de',objective:'draw',
    series:[{kind:'quadratic',parameters:[1,0,-1]}],
    xRange:[-3,3],yRange:[-2,6]});
  assert.equal(task.blocks[1].text,'f(x) = x^2 - 1');
  assert.equal(richText(task.blocks[1].text),'f(x) = x<sup>2</sup> - 1');
  assert.equal(task.blocks[2].type,'coordinateGrid');
  assert.ok(!task.blocks[2].series);
});

test('all graph legends show powers as superscripts for polynomial curves', () => {
  const rendered=graphSvg({series:[{kind:'quadratic',a:1,b:0,c:-1}],
    xRange:[-3,3],yRange:[-2,6]});
  assert.match(rendered,/f\(x\) = x<sup>2<\/sup> - 1/);
  assert.ok(!rendered.includes('f(x) = x^2 - 1'));
});

test('covers multi-digit, negative and parenthesized powers in plain instructions', () => {
  assert.equal(formatPlainMathText('a^10 + b^-2 + (x+1)^2'),
    'a<sup>10</sup> + b<sup>-2</sup> + (x+1)<sup>2</sup>');
  assert.equal(formatPlainMathText('f(x) = e^(x - 2)'),
    'f(x) = e<sup>x - 2</sup>');
  assert.equal(formatPlainMathText('log_10(x) = y_1'),
    'log<sub>10</sub>(x) = y<sub>1</sub>');
  assert.equal(richText({type:'richText',content:[{text:'Bestimme y=x^2.'}]}),
    'Bestimme y=x<sup>2</sup>.');
});

test('only safe renderer-generated sup and sub tags survive escaping', () => {
  assert.equal(formatPlainMathText('<img src=x onerror=alert(1)> x^2 & a'),
    '&lt;img src=x onerror=alert(1)&gt; x<sup>2</sup> &amp; a');
  assert.equal(formatPlainMathText('x<sup>2</sup>'),
    'x&lt;sup&gt;2&lt;/sup&gt;');
  assert.ok(!formatPlainMathText('<script>alert(1)</script>^2').includes('<script>'));
});

import {slashFractionsToFrac, normalizeMath} from './math.mjs';
test('flat AI fractions and stars become stacked fractions and a centred dot', () => {
  assert.equal(slashFractionsToFrac('1/2*3/5+1/4=\\square'), '\\frac{1}{2} \\cdot \\frac{3}{5}+\\frac{1}{4}=\\square');
  assert.equal(slashFractionsToFrac('(x+1)/(x-1)'), '\\frac{x+1}{x-1}');
  assert.equal(slashFractionsToFrac('\\text{km/h}'), '\\text{km/h}');
  assert.equal(slashFractionsToFrac('x^{2}/2'), 'x^{2}/2');
  assert.equal(normalizeMath({latex:'3/8+2/8=\\square'}).latex, '\\frac{3}{8}+\\frac{2}{8}=\\square');
});

test('a whole expression in one token still gets stacked fractions and a dot', () => {
  const html = renderMath({tokens: ['1/2*3/5+1/4=□']});
  assert.equal((html.match(/math-fraction/g) || []).length, 3);
  assert.ok(html.includes('·') && !html.includes('*'));
});
