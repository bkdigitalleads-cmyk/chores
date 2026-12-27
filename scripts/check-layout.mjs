// iPad layout (1.0.6): the app is one column, as wide as an iPhone screen and no wider than
// CONTENT_MAX_WIDTH on an iPad, in any orientation or window size. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONTENT_MAX_WIDTH, WIDEST_PHONE, column, columnWidth } from '../src/layout.ts';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** Code without its comments. A JSX comment leaves its braces behind as "{}". */
const code = (p) => src(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const count = (s, re) => (s.match(re) ?? []).length;
const SCREENS = readdirSync(new URL('../src/screens/', import.meta.url)).filter((f) => f.endsWith('.tsx')).map((f) => `src/screens/${f}`);
const SHEETS = SCREENS.filter((f) => /<Modal\b[^>]*presentationStyle=/.test(code(f)));

test('an iPhone keeps its whole width; an iPad is held to the column', () => {
  // Every iPhone the app runs on, in points, and narrow iPad windows (Slide Over, a resized window).
  for (const w of [320, 375, 390, 393, 402, 414, 430, 440, 507]) assert.equal(columnWidth(w), w, `${w} pt`);
  assert.ok(CONTENT_MAX_WIDTH > WIDEST_PHONE, 'the column is wider than the widest iPhone, so no phone changes');
  // iPad mini, iPad, Air and Pro, portrait and landscape.
  for (const w of [744, 768, 820, 834, 1024, 1032, 1133, 1180, 1210, 1366, 1376]) assert.equal(columnWidth(w), CONTENT_MAX_WIDTH, `${w} pt`);
  assert.equal(columnWidth(0), 0);
  assert.equal(columnWidth(-5), 0);
  assert.deepEqual({ ...column }, { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' });
});

test('app.json: iPad is on and can share the screen; the iPhone app stays portrait; 1.0.6 build 10', () => {
  const app = JSON.parse(src('app.json')).expo;
  assert.equal(app.ios.supportsTablet, true);
  // Not full-screen-only: Split View, Slide Over and resized windows stay available, which also means every orientation on iPad.
  assert.ok(!app.ios.requireFullScreen);
  assert.ok(!app.ios.isTabletOnly);
  assert.equal(app.orientation, 'portrait');
  assert.equal(app.version, '1.0.6');
  assert.equal(app.ios.buildNumber, '10');
});

test('the tabs and the first-launch screens sit in the column; the tab bar runs edge to edge with its tabs in the column', () => {
  const app = code('App.tsx');
  assert.equal(count(app, /<Column fill>/g), 2);
  assert.match(app, /<Column fill>\s*\{paywallShown \? \(\s*setupDone \? \(\s*<Onboarding onDone=\{finishOnboarding\} \/>\s*\) : \(\s*<Setup onDone=\{\(\) => setSetupDone\(true\)\} \/>\s*\)\s*\) : null\}\s*<\/Column>/);
  assert.match(app, /<Column fill>\s*\{tab === 'today' && \([\s\S]{0,400}?\{tab === 'rooms' && <RoomsScreen[^\n]*\}\s*\{tab === 'chart' && <ChartScreen \/>\}\s*\{tab === 'settings' && <SettingsScreen \/>\}\s*<\/Column>/);
  assert.match(app, /styles\.tabBar,[\s\S]{0,200}?>\s*<Column style=\{styles\.tabRow\}>\s*\{TABS\.map\(/);
  assert.match(app, /tabBar: \{ borderTopWidth: StyleSheet\.hairlineWidth, paddingTop: 8 \},\s*tabRow: \{ flexDirection: 'row' \},/);
  // The chore editor and the upgrade screen are sheets of their own, outside the column wrappers.
  assert.ok(!/<Column[^>]*>\s*(\{[^}]*\}\s*)*<(PaywallModal|TaskEditor)/.test(app));
  assert.equal(count(app, /<PaywallModal privacyUrl=\{PRIVACY_URL\} \/>/g), 2);
});

test('Column is the column style, plus flex when it fills', () => {
  const c = code('src/components.tsx');
  assert.match(c, /import \{ column \} from '\.\/layout';/);
  assert.match(c, /export function Column\(\{[\s\S]{0,260}?\}\) \{\s*return <View style=\{\[column, fill && styles\.fill, style\]\}>\{children\}<\/View>;\s*\}/);
  assert.match(c, /\n  fill: \{ flex: 1 \},/);
});

test('every sheet: the header line edge to edge, its row and the body in the column', () => {
  assert.deepEqual(SHEETS, ['src/screens/Chart.tsx', 'src/screens/Paywall.tsx', 'src/screens/Rooms.tsx', 'src/screens/TaskEditor.tsx']);
  for (const f of ['src/screens/Chart.tsx', 'src/screens/Rooms.tsx', 'src/screens/TaskEditor.tsx']) {
    const s = code(f);
    assert.match(s, /import \{[^}]*\bColumn\b[^}]*\} from '\.\.\/components';/, f);
    const headers = count(s, /<View style=\{\[styles\.headerBar, \{ borderBottomColor: theme\.border \}\]\}>\s*<Column style=\{styles\.header\}>/g);
    assert.equal(headers, f.endsWith('Rooms.tsx') ? 2 : 1, `${f}: header rows`);
    // No header is left with its row outside the column.
    assert.equal(count(s, /<View style=\{\[styles\.header,/g), 0, f);
    assert.match(s, /\n  headerBar: \{ borderBottomWidth: StyleSheet\.hairlineWidth \},\n  header: \{\n    flexDirection: 'row',\n    alignItems: 'center',\n    justifyContent: 'space-between',\n    paddingHorizontal: 18,\n    paddingVertical: 14,\n  \},/, `${f}: header styles`);
  }
  const rooms = code('src/screens/Rooms.tsx');
  assert.equal(count(rooms, /contentContainerStyle=\{\[styles\.detailScroll, column\]\}/g), 3);
  assert.equal(count(rooms, /contentContainerStyle=\{styles\.detailScroll\}/g), 0);
  assert.match(rooms, /<View style=\{\[styles\.sheetFooterBar, \{[^\n]*\}\]\}>\s*<Column style=\{styles\.sheetFooter\}>\s*<PillButton/);
  assert.match(rooms, /\n  sheetFooterBar: \{ borderTopWidth: StyleSheet\.hairlineWidth \},\n  sheetFooter: \{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 30 \},/);
  assert.match(code('src/screens/TaskEditor.tsx'), /<ScrollView contentContainerStyle=\{\[styles\.scroll, column\]\} keyboardShouldPersistTaps="handled">/);
  assert.match(code('src/screens/Chart.tsx'), /<\/View>\s*<Column style=\{\{ padding: 20 \}\}>/);
  // A view given the column style directly must not have a side margin (width 100% plus a margin overflows).
  for (const [f, names] of [['src/screens/Rooms.tsx', ['detailScroll']], ['src/screens/TaskEditor.tsx', ['scroll']], ['src/screens/Paywall.tsx', ['scroll', 'scrollCompact']]]) {
    for (const n of names) {
      const line = code(f).match(new RegExp(`\\n  ${n}: \\{([^\\n]*)\\},`))?.[1] ?? '';
      assert.ok(line, `${f} ${n}`);
      assert.ok(!/margin(Left|Right|Horizontal)?:|\bmargin:/.test(line), `${f} ${n} has a side margin`);
    }
  }
});

test('the upgrade screen: headline, features, plans, button and the legal lines all in the column', () => {
  const s = code('src/screens/Paywall.tsx');
  assert.match(s, /contentContainerStyle=\{\[styles\.scroll, compact && styles\.scrollCompact, column\]\}/);
  assert.match(s, /testID="paywall-bottom"\s*style=\{\[\s*styles\.bottom,\s*compact && styles\.bottomCompact,\s*\{[^\n]*\},\s*\]\}\s*>\s*<Column style=\{\[styles\.bottomRow, compact && styles\.bottomRowCompact\]\}>\s*\{loading \? \(/);
  assert.match(s, /Privacy Policy\s*<\/Text>\s*<\/View>\s*<\/Column>\s*<\/View>\s*<\/View>\s*<\/Modal>/);
  // The side padding and the gaps moved from the bar to the row inside it, with the same numbers.
  assert.match(s, /\n  bottom: \{ borderTopWidth: StyleSheet\.hairlineWidth, paddingTop: 12 \},\n  bottomCompact: \{ paddingTop: 8 \},\n  bottomRow: \{ paddingHorizontal: 20, gap: 8 \},\n  bottomRowCompact: \{ paddingHorizontal: 16, gap: 5 \},/);
});

test('every sheet turns with an iPad; the iPhone app stays portrait', () => {
  let sheets = 0;
  for (const f of SCREENS) {
    const s = code(f);
    const n = count(s, /<Modal\b[^>]*presentationStyle=/g);
    sheets += n;
    assert.equal(count(s, /supportedOrientations=\{SCREEN_ORIENTATIONS\}/g), n, f);
  }
  assert.equal(sheets, 5, 'two in Areas, the chore editor, the person form, the upgrade screen');
  const c = code('src/components.tsx');
  assert.match(c, /SCREEN_ORIENTATIONS[^=]*=\s*Platform\.OS === 'ios' && Platform\.isPad\s*\? \['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right'\]\s*: \['portrait'\];/);
});

test('wording: the app says iPad on an iPad', () => {
  const c = code('src/components.tsx');
  assert.match(c, /export const DEVICE_NAME = Platform\.OS === 'ios' && Platform\.isPad \? 'iPad' : 'iPhone';/);
  const settings = code('src/screens/Settings.tsx');
  assert.match(settings, /\{`Your areas, chores, and household stay on this \$\{DEVICE_NAME\}\. No account, no cloud, no tracking\.`\}/, 'one string, so the line is laid out as before');
  assert.match(settings, /Unlocked on this \$\{DEVICE_NAME\} for good\./);
  assert.match(code('App.tsx'), /are unlocked on this \$\{DEVICE_NAME\}, and they stay unlocked\./);
  for (const f of [...SCREENS, 'App.tsx']) assert.ok(!/(this|your) iPhone/.test(code(f)), f);
  assert.match(src('src/chart.ts'), /Made with Chores: Cleaning Schedule for iPhone and iPad<\/div>/);
});

test('typing: the keyboard does not cover the box being typed in (sheets and setup)', () => {
  const c = code('src/components.tsx');
  // A KeyboardAvoidingView inside a sheet starts below the top of the screen; this makes up the difference.
  assert.match(c, /export function useKeyboardOffset\(\)/);
  assert.match(c, /keyboardVerticalOffset: Math\.max\(0, window\.height - viewHeight\)/);
  // The app's own ScrollView brings the focused box into view once the keyboard is up.
  assert.match(c, /export function ScrollView\(props: ScrollViewProps\)/);
  assert.match(c, /Keyboard\.addListener\('keyboardDidShow'/);
  for (const f of ['src/screens/Rooms.tsx', 'src/screens/TaskEditor.tsx', 'src/screens/Setup.tsx']) {
    const s = code(f);
    assert.ok(!/import \{[^}]*\bScrollView\b[^}]*\} from 'react-native'/.test(s), `${f} uses the app's ScrollView`);
    assert.match(s, /import \{[^}]*\bScrollView\b[^}]*\} from '\.\.\/components'/, f);
    const all = count(s, /<KeyboardAvoidingView\b/g);
    assert.ok(all > 0, f);
    assert.equal(count(s, /<KeyboardAvoidingView\s+behavior=\{Platform\.OS === 'ios' \? 'padding' : undefined\}\s+\{\.\.\.keyboardOffset\}/g), all, f);
  }
});
