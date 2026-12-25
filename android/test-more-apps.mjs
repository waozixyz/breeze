// Isolated JSX checks. No Android package or installer state is changed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(new URL('../../../ziran/package.json', import.meta.url))('typescript');
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const words = new Map(read('i18n/en.txt').split('\n').map(line => line.split('|')));
function compile(fileName, folder = 'navigation') {
  const result = ts.transpileModule(read(folder + '/' + fileName), {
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
const direct = 'https://github.com/waozixyz/werk/releases/latest/download/werk-android.apk';
const fdroid = 'https://f-droid.org/packages/xyz.waozi.pass/';
const web = 'https://werk.waozi.xyz/';
const cases = process.argv[2] ? JSON.parse(process.argv[2]) : [
  [null, web], ['sideload', direct],
  ['com.android.packageinstaller', direct],
  ['com.google.android.packageinstaller', direct], ['com.android.shell', direct],
  ['org.fdroid.fdroid', fdroid], ['org.fdroid.basic', fdroid],
  ['com.android.vending', web], ['unknown', web], ['unverified.store', web],
  ['', web], ['null', web], ['org.fdroid.fdroid.extra', web],
  ['com.android.vending.extra', web]
];
const element = (type, props, ...children) =>
  typeof type === 'function' ? type({...props, children}) : {type, props, children};
function texts(node) {
  if (typeof node === 'string') return [node];
  return (node?.children ?? []).flat().flatMap(texts);
}
for (const [source, expected, edition = 'direct'] of [
  ...cases, ['sideload', direct, 'gplay'], ['com.android.vending', web, 'gplay']
]) {
  const requests = [];
  const modules = {
    ziran: { service(name) {
      assert.equal(name, 'breeze-installer');
      return request => {
        requests.push(request);
        if (request === 'source') return source ?? undefined;
      };
    } },
    './launcher-state': { word: (_, key) => {
      const text = words.get('apps_' + key);
      assert.ok(text, key);
      return text;
    } },
    '../profile/distribution': { localDistribution: () => ({edition}) },
    './releases': releases
  };
  const view = {};
  render(view, name => modules[name] ?? {default: name}, element);
  const cards = view.MoreApps({locale: 0}).children.filter(Boolean);
  assert.deepEqual(requests, ['source']);
  // Google Play and unknown stores see only what Google Play lists, and the shop.
  const apps = edition !== 'gplay' && (source === null || expected !== web);
  assert.deepEqual(cards.map(card => texts(card)[0]),
    [...(apps && expected !== fdroid ? ['Shovey'] : []), ...(apps ? ['Werkzeug'] : []), 'Waozi Shop']);
  // Only a direct install is offered package files, and only F-Droid its page.
  const shovey = expected === direct
    ? 'https://shovey.xyz/#landing-downloads' : 'https://shovey.xyz/?play';
  const action = {[direct]: 'Android app', [fdroid]: 'F-Droid', [web]: 'Open'}[expected];
  if (apps) {
    assert.equal(texts(cards.at(-2))[2], action);
    if (expected !== fdroid) {
      assert.equal(texts(cards[0])[2], expected === direct ? 'Android app' : 'Play now');
    }
  }
  const urls = [...(apps && expected !== fdroid ? [shovey] : []), ...(apps ? [expected] : []), 'https://waozi.xyz/shop/'];
  for (const [index, card] of cards.entries()) {
    if (source === null) {
      assert.equal(card.type, 'a');
      assert.equal(card.props.href, urls[index]);
    } else {
      assert.equal(card.type, 'button');
      card.props.onClick();
      assert.equal(requests.at(-1), urls[index]);
    }
  }
}
console.log(`PASS ${cases.length + 2} isolated More Apps cases: cards and where they lead (no store-install claim)`);

// The Profile link is independent of whether this installer permits updates.
const updateModule = compile('update.ts', 'profile');
const profileFooter = compile('update-view.tsx', 'profile');
for (const source of [undefined, 'sideload', 'com.android.vending', 'org.fdroid.fdroid']) {
  const opened = [];
  const update = {};
  const view = {};
  const modules = {
    ziran: {signal: value => ({value})},
    'ziran/host/host': {service: name => request => {
      assert.equal(name, 'breeze-installer');
      if (request === 'source') return source;
      opened.push(request);
      return 'opened';
    }},
    'ziran/mui/material': {Button: 'button'},
    '../i18n/locale': {t: (_, key) => words.get(key)},
    '../version.txt': read('version.txt'),
    './update': update
  };
  const resolve = name => modules[name] ?? {};
  updateModule(update, resolve, element);
  profileFooter(view, resolve, element);
  const footer = view.VersionLine({locale: () => 0});
  const action = footer.children.at(-1).children[0];
  assert.equal(action.props.id, 'breeze-report');
  assert.deepEqual(opened, []);
  if (source === undefined) {
    assert.equal(action.props.href, 'https://t.me/inlumi_bot');
  } else {
    action.props.onClick();
    assert.deepEqual(opened, ['https://t.me/inlumi_bot']);
  }
}
console.log('PASS Profile support opens only the public bot address on explicit action');
