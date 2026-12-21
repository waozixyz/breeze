// Isolated JSX checks. No Android package or installer state is changed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(new URL('../../../ziran/package.json', import.meta.url))('typescript');
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const words = new Map(read('i18n/en.txt').split('\n').map(line => line.split('|')));
function compile(fileName) {
  const result = ts.transpileModule(read('navigation/' + fileName), {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.React, jsxFactory: 'element'
    }
  });
  return new Function('exports', 'require', 'element', result.outputText);
}
const releases = {};
compile('releases.ts')(releases);
const render = compile('more-apps.tsx');
// null represents an absent host provider in this JSON-compatible matrix.
// These are isolated policy inputs, never evidence of a store installation.
const website = 'https://werk.waozi.xyz/';
const fdroid = 'https://f-droid.org/packages/xyz.waozi.pass/';
const cases = process.argv[2] ? JSON.parse(process.argv[2]) : [
  [null, website], ['sideload', website],
  ['com.android.packageinstaller', website],
  ['com.google.android.packageinstaller', website], ['com.android.shell', website],
  ['org.fdroid.fdroid', fdroid], ['org.fdroid.basic', fdroid],
  ['com.android.vending', ''], ['unknown', ''], ['unverified.store', ''],
  ['', ''], ['null', ''], ['org.fdroid.fdroid.extra', ''],
  ['com.android.vending.extra', '']
];
for (const [source, expected] of cases) {
  const requests = [];
  const modules = {
    ziran: { service(name) {
      assert.equal(name, 'breeze-installer');
      return request => {
        requests.push(request);
        if (request === 'source') return source ?? undefined;
      };
    } },
    'ziran/mui/material': { Button: 'Button', Stack: 'Stack' },
    './launcher-state': { word: (_, key) => words.get('apps_' + key) },
    './releases': releases
  };
  const view = {};
  render(view, name => modules[name], (type, props, ...children) => ({type, props, children}));
  const children = view.MoreApps({locale: 0}).children;
  // Shovey remains absent until its official F-Droid listing is live.
  assert.equal(children.length, 2);
  const [preview, link] = children;
  assert.deepEqual(preview.children.map(node => node.children[0]), ['Inkfinity', 'Coming Soon']);
  assert.deepEqual(requests, ['source']);
  if (!expected) {
    assert.equal(link, undefined);
    continue;
  }
  const label = expected.startsWith('https://f-droid.org/') ? 'F-Droid' : 'Website';
  assert.deepEqual(link.children, [`Werkzeug · ${label} ↗`]);
  if (source === null) {
    assert.equal(link.type, 'a');
    assert.equal(link.props.href, expected);
  } else {
    assert.equal(link.type, 'Button');
    link.props.onClick();
    assert.deepEqual(requests, ['source', expected]);
  }
}
console.log(`PASS ${cases.length} isolated More Apps cases: labels, visibility and link actions (no store-install claim)`);
