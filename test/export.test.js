'use strict';

// 書き出す HTML の組み立てだけを、VS Code なしで検証する。
//
// 本文の HTML を作るのは VS Code の `markdown.api.render` なので、ここでは
// その戻り値を手で用意して、1枚の HTML にまとめる部分（export-html.js）を見る。
// プレビューと同じ経路を通ること自体は、エディタで実際に書き出して確かめる。

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');

const { buildHtml, cleanBody, hasMermaid, MERMAID_SRC } = require('../export-html.js');
const {
  svgFile, imageName, pngWebviewHtml, renderBlocks, describeSkipped, PNG_SCALE,
} = require('../export-image.js');
const { findSwimlaneBlocks } = require('../swim-blocks.js');
const { extendMarkdownIt } = require('../extension.js');

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    failed++;
    console.error(`NOT OK - ${name}`);
    console.error('  ' + (err && err.message ? err.message : err));
  }
}

const styles = ['export.css', 'swimlane-preview.css'].map((n) =>
  fs.readFileSync(path.join(__dirname, '..', 'media', n), 'utf8')
);

// プレビューが返してくるのと同じ形の本文を、実際に markdown-it で作る
function body(markdown) {
  const md = new MarkdownIt();
  extendMarkdownIt(md);
  return md.render(markdown);
}

const SWIM = [
  '# 受注の流れ',
  '',
  '```swimlane',
  'swimlane',
  'lane a "営業"',
  'node n1 "見積を出す" lane=a',
  'node n2 "注文を受ける" lane=a',
  'n1 => n2 "承認" color=#D32F2F',
  '```',
  '',
  '本文のテキスト。',
].join('\n');

/* ---- 1. 1枚の HTML として成立している ---- */

check('doctype・charset・title が入った1枚の HTML になる', () => {
  const html = buildHtml({ bodyHtml: body(SWIM), title: '受注の流れ', styles });
  assert.ok(html.startsWith('<!doctype html>'), '先頭が doctype');
  assert.ok(/<meta charset="utf-8">/.test(html), 'charset がある');
  assert.ok(/<title>受注の流れ<\/title>/.test(html), 'title が入る');
  assert.ok(/<\/body>\s*<\/html>\s*$/.test(html), '閉じている');
});

check('title は HTML としてエスケープする', () => {
  const html = buildHtml({ bodyHtml: '<p>x</p>', title: '<script>&"' });
  assert.ok(/<title>&lt;script&gt;&amp;&quot;<\/title>/.test(html), html.slice(0, 300));
});

/* ---- 2. 図とスタイルが中に入っている ---- */

check('swimlane の図が inline SVG のまま入る（外部ファイルを参照しない）', () => {
  const html = buildHtml({ bodyHtml: body(SWIM), styles });
  assert.ok(/<div class="swimlane-diagram"><svg /.test(html), '図が本文に入っている');
  assert.ok(!/<img /.test(html), '画像ファイルとして出していないこと');
  assert.ok(/stroke-width="3"/.test(html), '線の太さまでそのまま入っている');
});

check('CSS は <style> にインラインで入る（別ファイルにしない）', () => {
  const html = buildHtml({ bodyHtml: body(SWIM), styles });
  assert.ok(/<style>/.test(html) && /\.swimlane-diagram\s*{/.test(html), 'プレビュー用の CSS');
  assert.ok(/max-width: 860px/.test(html), '本文用の CSS');
  assert.ok(!/<link /.test(html), '外部スタイルシートを参照しないこと');
});

check('CSS を渡さなければ <style> を作らない', () => {
  const html = buildHtml({ bodyHtml: '<p>x</p>' });
  assert.ok(!/<style>/.test(html));
});

/* ---- 3. mermaid（E4: 既定で読み込む） ---- */

check('mermaid のブロックがあれば mermaid.js を読み込む', () => {
  const html = buildHtml({ bodyHtml: '<pre class="mermaid" style="all: unset;">graph TD;</pre>' });
  assert.ok(html.includes(MERMAID_SRC), '既定の読み込み先が入る');
  assert.ok(/mermaid\.run\(\{ querySelector: "\.mermaid" \}\)/.test(html), '描画の呼び出しが入る');
});

check('mermaid が無い文書にはスクリプトを足さない', () => {
  const html = buildHtml({ bodyHtml: body(SWIM) });
  assert.ok(!/mermaid/.test(html.replace(/pre\.mermaid[^}]*}/g, '')), 'スクリプトは入らない');
});

check('設定で切れば、mermaid があっても読み込まない', () => {
  const html = buildHtml({
    bodyHtml: '<pre class="mermaid">graph TD;</pre>',
    mermaid: false,
  });
  assert.ok(!/<script/.test(html));
});

check('読み込み先は差し替えられる（オフライン用）', () => {
  const html = buildHtml({
    bodyHtml: '<pre class="mermaid">graph TD;</pre>',
    mermaidSrc: './mermaid.esm.min.mjs',
  });
  assert.ok(html.includes('"./mermaid.esm.min.mjs"'));
  assert.ok(!html.includes(MERMAID_SRC));
});

check('mermaid かどうかの判定が、VS Code が出す markup に合っている', () => {
  // 組み込みの mermaid-markdown-features は `<pre class="mermaid" style="all: unset;">` を出す
  assert.strictEqual(hasMermaid('<pre class="mermaid" style="all: unset;">a</pre>'), true);
  assert.strictEqual(hasMermaid('<div class="mermaid">a</div>'), true);
  assert.strictEqual(hasMermaid('<pre class="mermaid-ish">a</pre>'), false);
  assert.strictEqual(hasMermaid('<p>mermaid という言葉</p>'), false);
});

/* ---- 4. プレビュー用の目印を落とす ---- */

check('スクロール同期用の data-line と code-line を落とす', () => {
  const body = '<h1 data-line="0" class="code-line" dir="auto" id="a">A</h1>'
    + '<code data-line="36" class="code-line language-js">x</code>';
  const html = buildHtml({ bodyHtml: body });
  assert.ok(!/data-line=/.test(html), 'data-line が残らない');
  assert.ok(!/code-line/.test(html), 'code-line が残らない');
  assert.ok(/class="language-js"/.test(html), '他のクラスは残す');
  assert.ok(/id="a"/.test(html), 'id（見出しのアンカー）は残す');
  assert.ok(/dir="auto"/.test(html), 'dir は文字の向きに効くので残す');
});

check('クラスが code-line だけなら class 属性ごと消す', () => {
  assert.strictEqual(cleanBody('<p class="code-line">x</p>'), '<p>x</p>');
});

check('コードブロックの中の文字は書き換えない', () => {
  // `<` は &lt; になっているのでタグとして一致しない
  const body = '<pre><code>&lt;p data-line="1" class="code-line"&gt;</code></pre>';
  assert.strictEqual(cleanBody(body), body);
});

check('図の中の属性（data-pick など）はそのまま残す', () => {
  const body = '<div class="swimlane-diagram"><svg><g data-pick="node" data-idx="0"></g></svg></div>';
  assert.strictEqual(cleanBody(body), body);
});

/* ---- 5. 他の記法を壊さない ---- */

check('swimlane 以外のフェンスは、そのまま本文に残る', () => {
  const html = buildHtml({
    bodyHtml: body(['```js', 'const a = 1;', '```'].join('\n')),
    styles,
  });
  assert.ok(/<code class="language-js">/.test(html), 'コードブロックのまま');
  assert.ok(!/<svg /.test(html), '図にしていない');
});

check('本文が空でも壊れない', () => {
  const html = buildHtml({ bodyHtml: '' });
  assert.ok(html.startsWith('<!doctype html>') && /<\/html>\s*$/.test(html));
});

/* ---- 6. 図だけを書き出す ---- */

check('SVG は XML 宣言を付けて、単体で開ける形にする', () => {
  const out = svgFile('<svg width="10" height="10"></svg>');
  assert.ok(out.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), out.slice(0, 40));
  assert.ok(out.trimEnd().endsWith('</svg>'));
});

check('すでに XML 宣言があれば二重に付けない', () => {
  const src = '<?xml version="1.0" encoding="UTF-8"?>\n<svg></svg>';
  assert.strictEqual(svgFile(src), src);
});

check('ファイル名は連番になる', () => {
  assert.strictEqual(imageName('sample', 1, 'svg'), 'sample-1.svg');
  assert.strictEqual(imageName('受注フロー', 12, 'png'), '受注フロー-12.png');
});

check('PNG を作る画面は、nonce つきの CSP で閉じている', () => {
  const html = pngWebviewHtml('abc123');
  assert.ok(/Content-Security-Policy/.test(html), 'CSP がある');
  assert.ok(/default-src 'none'/.test(html), '既定で何も許していない');
  assert.ok(/img-src data:/.test(html), '図は data: で渡すので許す');
  assert.ok(/script-src 'nonce-abc123'/.test(html), 'nonce が入る');
  // CSP そのものに blob: が無いことを見る（コメント文には出てくるので、meta の行だけを見る）
  const csp = (html.match(/Content-Security-Policy"[^>]*content="([^"]*)"/) || [])[1] || '';
  assert.ok(csp && !/blob:/.test(csp), 'blob: は許していない（webview では使えない）: ' + csp);
  assert.ok(/img\.src = 'data:image\/svg\+xml;base64,'/.test(html), '図は data: で渡す');
  assert.ok(/<script nonce="abc123">/.test(html), 'スクリプトに nonce が付く');
});

check('PNG は2倍で描き、白を敷く', () => {
  const html = pngWebviewHtml('x');
  assert.strictEqual(PNG_SCALE, 2);
  assert.ok(/fillStyle = '#FFFFFF'/.test(html), '透明にしない');
  assert.ok(/toDataURL\('image\/png'\)/.test(html));
});

/* ---- 7. 誤りのある図があっても、残りは書き出す ---- */

// エンジンの代わり。`ng` という行があれば失敗したことにする
const fakeRender = (code) => (/\bng\b/.test(code)
  ? { ok: false, errors: ['2行目: 解釈できない行です'] }
  : { ok: true, svg: '<svg>' + code + '</svg>' });

const MIXED = [
  '```swimlane', 'swimlane', '```',      // 1つめ: 正しい
  '',
  '```swimlane', 'ng', '```',            // 2つめ: 壊れている
  '',
  '```swimlane', 'swimlane', '```',      // 3つめ: 正しい
].join('\n');

check('壊れた図は飛ばし、正しい図は描く', () => {
  const { drawn, skipped } = renderBlocks(findSwimlaneBlocks(MIXED), fakeRender);
  assert.deepStrictEqual(drawn.map((d) => d.block.index), [1, 3], '1つめと3つめが残る');
  assert.deepStrictEqual(skipped.map((d) => d.block.index), [2], '2つめを飛ばす');
});

check('飛ばしても番号は文書のままなので、ファイル名がずれない', () => {
  const { drawn } = renderBlocks(findSwimlaneBlocks(MIXED), fakeRender);
  const names = drawn.map((d) => imageName('sample', d.block.index, 'svg'));
  assert.deepStrictEqual(names, ['sample-1.svg', 'sample-3.svg']);
});

check('飛ばした図は、番号と行番号と理由で言い表す', () => {
  const { skipped } = renderBlocks(findSwimlaneBlocks(MIXED), fakeRender);
  assert.strictEqual(describeSkipped(skipped[0]), '2つめの図（5行目）: 2行目: 解釈できない行です');
});

check('描いている途中で例外が飛んでも、その図だけ飛ばす', () => {
  const blocks = findSwimlaneBlocks(MIXED);
  const { drawn, skipped } = renderBlocks(blocks, (code) => {
    if (/\bng\b/.test(code)) throw new Error('こわれた');
    return { ok: true, svg: '<svg/>' };
  });
  assert.strictEqual(drawn.length, 2);
  assert.deepStrictEqual(skipped[0].errors, ['こわれた']);
});

check('全部壊れていれば、描けたものは無い（呼び出し側がエラーにする）', () => {
  const t = ['```swimlane', 'ng', '```'].join('\n');
  const { drawn, skipped } = renderBlocks(findSwimlaneBlocks(t), fakeRender);
  assert.strictEqual(drawn.length, 0);
  assert.strictEqual(skipped.length, 1);
});

if (failed) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log('\nAll tests passed.');
