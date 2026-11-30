// Layout checks for src/screens/Paywall.tsx: the purchase button, the plans and
// Apple's required lines live in the pinned bottom bar, never inside the scroll area.
// Reads the component tree with the TypeScript compiler (already in devDependencies).
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const file = fileURLToPath(new URL('../src/screens/Paywall.tsx', import.meta.url));
const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

const tagName = (node) =>
  ts.isJsxElement(node) ? node.openingElement.tagName.getText(source) : ts.isJsxSelfClosingElement(node) ? node.tagName.getText(source) : null;
const attrs = (node) => (ts.isJsxElement(node) ? node.openingElement.attributes : ts.isJsxSelfClosingElement(node) ? node.attributes : null);
const testId = (node) => {
  const a = attrs(node)?.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(source) === 'testID');
  return a && a.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : null;
};
function findAll(node, pred, out = []) {
  if (pred(node)) out.push(node);
  // forEachChild stops at the first truthy return, so the callback returns nothing.
  ts.forEachChild(node, (c) => {
    findAll(c, pred, out);
  });
  return out;
}
const byTestId = (id) => {
  const found = findAll(source, (n) => testId(n) === id);
  assert.equal(found.length, 1, `exactly one element with testID="${id}"`);
  return found[0];
};
const contains = (outer, inner) => inner.getStart(source) >= outer.getStart(source) && inner.getEnd() <= outer.getEnd();
const textIn = (node) => node.getText(source);

const scroll = byTestId('paywall-scroll');
const bottom = byTestId('paywall-bottom');
const buy = byTestId('paywall-buy');
const pillButtons = findAll(source, (n) => tagName(n) === 'PillButton');

test('the scroll area is a ScrollView and the bottom bar is a View', () => {
  assert.equal(tagName(scroll), 'ScrollView');
  assert.equal(tagName(bottom), 'View');
});

test('the purchase button sits outside the scroll area', () => {
  assert.equal(pillButtons.length, 1, 'one purchase button');
  assert.ok(!contains(scroll, pillButtons[0]), 'PillButton must not be inside the ScrollView');
  assert.ok(!contains(scroll, buy), 'paywall-buy must not be inside the ScrollView');
});

test('the purchase button sits in the pinned bottom bar', () => {
  assert.ok(contains(bottom, buy), 'paywall-buy inside paywall-bottom');
  assert.ok(contains(buy, pillButtons[0]), 'PillButton inside paywall-buy');
});

test('scroll area and bottom bar are siblings, not nested', () => {
  assert.ok(!contains(scroll, bottom) && !contains(bottom, scroll));
  assert.ok(scroll.getEnd() <= bottom.getStart(source), 'bottom bar comes after the scroll area');
});

test('every plan card is in the bottom bar, none in the scroll area', () => {
  const planMaps = findAll(source, (n) => ts.isCallExpression(n) && n.expression.getText(source) === 'packages.map');
  assert.equal(planMaps.length, 1, 'plans are rendered in one place');
  assert.ok(contains(bottom, planMaps[0]) && !contains(scroll, planMaps[0]));
});

test("Apple's required lines are in the bottom bar", () => {
  const b = textIn(bottom);
  for (const s of ['Chores Pro. {disclosure}', "'Restore purchases'", 'Terms of Use (EULA)', 'Privacy Policy', 'TERMS_URL', 'privacyUrl']) {
    assert.ok(b.includes(s), `bottom bar has ${s}`);
    assert.ok(!textIn(scroll).includes(s), `scroll area does not have ${s}`);
  }
});

test('the close button stays at the top of the scroll area', () => {
  const s = textIn(scroll);
  assert.ok(s.includes('onPress={hidePaywall}') && s.includes('✕'));
});

// Dynamic Type: the pinned bar's text is capped so the bar can never grow taller than
// the screen and push the button off it. The scrolling part above keeps growing freely.
const attrValue = (node, name) => {
  const a = attrs(node)?.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(source) === name);
  return a?.initializer ? a.initializer.getText(source) : undefined;
};
const textsIn = (outer) => findAll(outer, (n) => tagName(n) === 'Text');

test('BAR_TEXT_SCALE is 1.3', () => {
  const decl = findAll(source, (n) => ts.isVariableDeclaration(n) && n.name.getText(source) === 'BAR_TEXT_SCALE');
  assert.equal(decl.length, 1);
  assert.equal(decl[0].initializer.getText(source), '1.3');
});

test('every Text in the pinned bar has maxFontSizeMultiplier={BAR_TEXT_SCALE}', () => {
  const texts = textsIn(bottom);
  assert.ok(texts.length >= 16, `found ${texts.length} Text elements in the bar`);
  for (const t of texts) {
    const line = source.getLineAndCharacterOfPosition(t.getStart(source)).line + 1;
    assert.equal(attrValue(t, 'maxFontSizeMultiplier'), '{BAR_TEXT_SCALE}', `Paywall.tsx line ${line}`);
  }
});

test('the button label is capped too', () => {
  assert.equal(attrValue(pillButtons[0], 'maxFontSizeMultiplier'), '{BAR_TEXT_SCALE}');
  const comp = readFileSync(fileURLToPath(new URL('../src/components.tsx', import.meta.url)), 'utf8');
  const pill = comp.slice(comp.indexOf('export function PillButton'), comp.indexOf('\n}\n', comp.indexOf('export function PillButton')));
  assert.match(pill, /<Text maxFontSizeMultiplier=\{maxFontSizeMultiplier\}[^>]*>\{label\}<\/Text>/, 'PillButton passes the cap to its label');
});

test('text in the scroll area is not capped', () => {
  for (const t of textsIn(scroll)) assert.equal(attrValue(t, 'maxFontSizeMultiplier'), undefined);
});
