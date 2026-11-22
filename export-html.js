'use strict';

/**
 * 書き出す HTML を組み立てる。
 *
 * VS Code に依存しないように、ここは「本文の HTML と CSS を受け取って1枚の文書にする」
 * だけにしてある。本文を作るのは拡張側（`markdown.api.render` に投げる）で、
 * このファイルはテストから直接呼べる（test/export.test.js）。
 */

const MERMAID_SRC = 'https://cdn.jsdelivr.net/npm/mermaid@11.16.0/dist/mermaid.esm.min.mjs';

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* mermaid は swimlane と違って Node 側で SVG にできない。プレビューでは VS Code の
   組み込み拡張が `<pre class="mermaid">` を出して webview 側で描いているので、
   書き出した HTML でも同じ要素を mermaid.js に描かせる。
   本文に mermaid が無ければスクリプトは足さない（要らない通信をさせない）。 */
function hasMermaid(bodyHtml) {
  // `\bmermaid\b` だと `class="mermaid-ish"` も拾ってしまう（`-` が単語の切れ目に
  // なるため）。class 属性を空白で割って、ちょうど mermaid という語があるかを見る。
  const re = /class="([^"]*)"/g;
  let m;
  while ((m = re.exec(String(bodyHtml || '')))) {
    if (m[1].split(/\s+/).indexOf('mermaid') >= 0) return true;
  }
  return false;
}

/* プレビューは、エディタとの行の対応づけ（スクロール同期）のために
   `data-line` と `class="code-line"` を全部の要素に足している。
   書き出した HTML では使い道が無いので落とす。

   置換はタグの中だけを見る。コードブロックの中では `<` が `&lt;` になっていて
   タグとして一致しないので、本文の文字を書き換えてしまう心配はない。
   `dir="auto"` は文字の向きに効くので残す。 */
function cleanBody(html) {
  return String(html || '').replace(/<[a-zA-Z][^>]*>/g, (tag) => {
    let t = tag.replace(/\s+data-line="[^"]*"/g, '');
    t = t.replace(/\s+class="([^"]*)"/g, (whole, value) => {
      const kept = value.split(/\s+/).filter((c) => c && c !== 'code-line');
      return kept.length ? ' class="' + kept.join(' ') + '"' : '';
    });
    return t;
  });
}

function mermaidScript(src) {
  return [
    '<script type="module">',
    `  import mermaid from ${JSON.stringify(src)};`,
    '  mermaid.initialize({ startOnLoad: false });',
    '  mermaid.run({ querySelector: ".mermaid" });',
    '</script>',
  ].join('\n');
}

/**
 * @param {object} options
 * @param {string} options.bodyHtml  本文（`markdown.api.render` が返した HTML）
 * @param {string} [options.title]   <title> と lang 属性に使う
 * @param {string} [options.lang]
 * @param {string[]} [options.styles] インラインにする CSS。渡した順に並べる
 * @param {boolean} [options.mermaid] mermaid.js を読み込むか（既定 true）
 * @param {string} [options.mermaidSrc] 読み込み先。差し替えればオフラインでも使える
 * @returns {string} 1ファイルで完結した HTML
 */
function buildHtml(options) {
  const o = options || {};
  const body = cleanBody(o.bodyHtml);
  const styles = (o.styles || []).filter((s) => s && String(s).trim());
  const useMermaid = o.mermaid !== false && hasMermaid(body);

  const head = [
    '<!doctype html>',
    `<html lang="${escapeHtml(o.lang || 'ja')}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(o.title || 'Document')}</title>`,
  ];
  if (styles.length) {
    head.push('<style>');
    head.push(styles.join('\n\n').trim());
    head.push('</style>');
  }
  head.push('</head>', '<body>');

  const tail = [];
  if (useMermaid) tail.push(mermaidScript(o.mermaidSrc || MERMAID_SRC));
  tail.push('</body>', '</html>', '');

  return head.join('\n') + '\n' + body.trim() + '\n' + tail.join('\n');
}

module.exports = { buildHtml, cleanBody, hasMermaid, escapeHtml, MERMAID_SRC };
