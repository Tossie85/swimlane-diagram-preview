'use strict';

const fs = require('fs');
const path = require('path');

const { buildHtml, MERMAID_SRC } = require('./export-html.js');
const { findSwimlaneBlocks, blockAtLine } = require('./swim-blocks.js');
const {
  svgFile, imageName, pngWebviewHtml, renderBlocks, describeSkipped, PNG_SCALE,
} = require('./export-image.js');

// swimlane.js は parse/render がDOMに依存しないので、拡張機能ホスト（Node.js）側で
// そのまま require して同期的にSVG文字列を作れる。Webview側でスクリプトを走らせる必要がない。
let swimlaneModule = null;
function getSwimlane() {
  if (!swimlaneModule) {
    swimlaneModule = require(path.join(__dirname, 'media', 'swimlane.js'));
  }
  return swimlaneModule;
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * VS Code の Markdown プレビュー拡張点。
 * ```swimlane フェンスだけを横取りしてSVGに差し替え、それ以外の言語は
 * 既定のfenceレンダラー（シンタックスハイライト等）にそのまま委譲する。
 */
function extendMarkdownIt(md) {
  const defaultFence = md.renderer.rules.fence || function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
  };

  md.renderer.rules.fence = function (tokens, idx, options, env, self) {
    const token = tokens[idx];
    const lang = (token.info || '').trim().split(/\s+/)[0].toLowerCase();

    if (lang !== 'swimlane') {
      return defaultFence(tokens, idx, options, env, self);
    }

    let result;
    try {
      result = getSwimlane().render(token.content);
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      return `<pre class="swimlane-error">${escapeHtml(message)}</pre>\n`;
    }

    if (result.ok) {
      return `<div class="swimlane-diagram">${result.svg}</div>\n`;
    }
    return `<pre class="swimlane-error">${escapeHtml(result.errors.join('\n'))}</pre>\n`;
  };

  return md;
}

/* ------------------------------------------------------------------ *
 *  ここから下は書き出し。`vscode` は引数で受け取る（先頭で require すると
 *  素の Node で動かしているテストが落ちるため）。
 * ------------------------------------------------------------------ */

/** 対象の Markdown を取る。開いていなければ知らせて null を返す */
function activeMarkdown(vscode) {
  const editor = vscode.window.activeTextEditor;
  const doc = editor && editor.document;
  if (!doc || doc.languageId !== 'markdown') {
    vscode.window.showWarningMessage('Markdown のエディタを開いてから実行してください。');
    return null;
  }
  return { editor, doc };
}

/** 拡張子を外したファイル名。書き出すファイルの名前の素にする */
function baseNameOf(doc) {
  return path.basename(doc.uri.path).replace(/\.[^./]*$/, '') || 'untitled';
}

function siblingUri(doc, name) {
  const dir = doc.uri.path.replace(/\/[^/]*$/, '');
  return doc.uri.with({ path: `${dir}/${name}` });
}

async function exists(vscode, uri) {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch (err) {
    return false;
  }
}

/** すでにあるファイルを上書きしてよいか。設定で無条件に上書きもできる */
async function confirmOverwrite(vscode, uris, cfg) {
  if (cfg.get('overwriteWithoutAsking')) return true;
  const found = [];
  for (const uri of uris) {
    if (await exists(vscode, uri)) found.push(path.basename(uri.path));
  }
  if (!found.length) return true;
  const label = found.length === 1
    ? `${found[0]} はすでにあります。上書きしますか？`
    : `${found.length} 件のファイルがすでにあります（${found.slice(0, 3).join('、')}${found.length > 3 ? ' ほか' : ''}）。上書きしますか？`;
  const overwrite = '上書きする';
  return (await vscode.window.showWarningMessage(label, { modal: true }, overwrite)) === overwrite;
}

/* ---- HTML ---- */

/* 本文の HTML は VS Code の組み込みコマンドに作らせる。
   これはプレビューと同じエンジンなので、他の拡張が足した記法（mermaid など）も
   そのまま効くし、プレビューと書き出しの見た目がズレない。
   markdown-it を同梱しないで済むのも、この作りのおかげ。 */
async function renderBody(vscode, doc) {
  try {
    return await vscode.commands.executeCommand('markdown.api.render', doc);
  } catch (err) {
    // 古い VS Code など、文書をそのまま受け取れないときは文字列で渡し直す
    return await vscode.commands.executeCommand('markdown.api.render', doc.getText());
  }
}

/* 書き出しに入れる CSS。プレビュー用の swimlane-preview.css と、
   エディタの外で本文を読めるようにするための export.css を並べる。 */
function exportStyles() {
  return ['export.css', 'swimlane-preview.css'].map((name) => {
    try {
      return fs.readFileSync(path.join(__dirname, 'media', name), 'utf8');
    } catch (err) {
      return '';
    }
  });
}

async function exportHtmlCommand(vscode) {
  const found = activeMarkdown(vscode);
  if (!found) return;
  const { doc } = found;
  const cfg = vscode.workspace.getConfiguration('swimlanePreview.export');

  const untitled = doc.isUntitled || doc.uri.scheme !== 'file';
  let target = untitled ? undefined : siblingUri(doc, baseNameOf(doc) + '.html');
  if (cfg.get('askForPath') || !target) {
    target = await vscode.window.showSaveDialog({
      defaultUri: target, filters: { HTML: ['html'] },
    });
    if (!target) return;
  } else if (!(await confirmOverwrite(vscode, [target], cfg))) {
    // 黙って終わると「動かなかった」のか「やめたのか」が分からない
    vscode.window.showInformationMessage('上書きしないので、書き出しませんでした。');
    return;
  }

  let bodyHtml;
  try {
    bodyHtml = await renderBody(vscode, doc);
  } catch (err) {
    vscode.window.showErrorMessage(
      'HTML を作れませんでした（markdown.api.render が使えません）: ' + (err && err.message)
    );
    return;
  }

  const html = buildHtml({
    bodyHtml,
    title: baseNameOf(doc),
    styles: exportStyles(),
    mermaid: cfg.get('mermaid') !== false,
    mermaidSrc: cfg.get('mermaidScriptUrl') || MERMAID_SRC,
  });

  await vscode.workspace.fs.writeFile(target, Buffer.from(html, 'utf8'));
  const open = 'ブラウザで開く';
  const picked = await vscode.window.showInformationMessage(
    `${path.basename(target.path)} に書き出しました。PDF にするときは、ブラウザで開いて印刷してください。`,
    open
  );
  if (picked === open) vscode.env.openExternal(target);
}

/* ---- 図（SVG / PNG） ---- */

/** PNG を作る webview を1枚だけ立てて、使い終わったら閉じる */
async function withPngConverter(vscode, run) {
  const panel = vscode.window.createWebviewPanel(
    'swimlanePngExport',
    'PNG を作っています…',
    { viewColumn: vscode.ViewColumn.Active, preserveFocus: true },
    { enableScripts: true, localResourceRoots: [] }
  );
  try {
    const nonce = Date.now().toString(36) + Math.random().toString(36).slice(2);
    const pending = new Map();
    let onReady;
    const ready = new Promise((resolve) => { onReady = resolve; });

    panel.webview.onDidReceiveMessage((msg) => {
      if (!msg) return;
      if (msg.ready) { onReady(); return; }
      const waiting = pending.get(msg.id);
      if (!waiting) return;
      pending.delete(msg.id);
      if (msg.error) waiting.reject(new Error(msg.error));
      else waiting.resolve(msg);
    });
    panel.webview.html = pngWebviewHtml(nonce);

    await Promise.race([
      ready,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('PNG を作る画面が開きませんでした')), 10000)
      ),
    ]);

    let seq = 0;
    const convert = (svg) => new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      panel.webview.postMessage({ id, svg, scale: PNG_SCALE });
    });
    return await run(convert);
  } finally {
    panel.dispose();
  }
}

/**
 * 図を画像として書き出す。
 * @param {'svg'|'png'} kind
 * @param {'cursor'|'all'} scope  カーソルのある図だけか、文書の全部か
 */
async function exportImagesCommand(vscode, kind, scope) {
  const found = activeMarkdown(vscode);
  if (!found) return;
  const { editor, doc } = found;
  const cfg = vscode.workspace.getConfiguration('swimlanePreview.export');

  const blocks = findSwimlaneBlocks(doc.getText());
  if (!blocks.length) {
    vscode.window.showWarningMessage('この文書に ```swimlane のブロックがありません。');
    return;
  }

  let targets;
  if (scope === 'cursor') {
    const hit = blockAtLine(blocks, editor.selection.active.line);
    if (!hit) {
      vscode.window.showWarningMessage(
        'カーソルが ```swimlane のブロックの中にありません。'
        + '文書の図をまとめて出すときは「すべての図を…」を使ってください。'
      );
      return;
    }
    targets = [hit];
  } else {
    targets = blocks;
  }

  // 先に全部描く。誤りのあるものは飛ばし、描けたものだけ書き出す
  const { drawn, skipped } = renderBlocks(targets, (code) => getSwimlane().render(code));
  if (!drawn.length) {
    vscode.window.showErrorMessage(
      '誤りがあるので書き出せませんでした。' + skipped.map(describeSkipped).join(' / ')
    );
    return;
  }

  // 置き場所を決める
  const base = baseNameOf(doc);
  const untitled = doc.isUntitled || doc.uri.scheme !== 'file';
  let dir = untitled ? undefined : doc.uri.with({ path: doc.uri.path.replace(/\/[^/]*$/, '') });
  if (cfg.get('askForPath') || !dir) {
    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: false, canSelectFolders: true, canSelectMany: false,
      openLabel: '図の置き場所にする',
    });
    if (!picked || !picked.length) return;
    dir = picked[0];
  }

  const files = drawn.map((d) => ({
    ...d,
    uri: dir.with({ path: `${dir.path}/${imageName(base, d.block.index, kind)}` }),
  }));
  if (!(await confirmOverwrite(vscode, files.map((f) => f.uri), cfg))) {
    vscode.window.showInformationMessage('上書きしないので、書き出しませんでした。');
    return;
  }

  // 書き出す
  try {
    if (kind === 'svg') {
      for (const f of files) {
        await vscode.workspace.fs.writeFile(f.uri, Buffer.from(svgFile(f.svg), 'utf8'));
      }
    } else {
      await withPngConverter(vscode, async (convert) => {
        for (const f of files) {
          const png = await convert(f.svg);
          await vscode.workspace.fs.writeFile(f.uri, Buffer.from(png.base64, 'base64'));
        }
      });
    }
  } catch (err) {
    vscode.window.showErrorMessage('画像を書き出せませんでした: ' + (err && err.message || err));
    return;
  }

  const names = files.map((f) => path.basename(f.uri.path));
  const label = files.length === 1
    ? `${names[0]} に書き出しました。`
    : `${files.length} 枚の図を書き出しました（${names[0]} 〜 ${names[names.length - 1]}）。`;
  if (skipped.length) {
    // 飛ばしたものは必ず知らせる。黙って減っているのがいちばん困る
    vscode.window.showWarningMessage(
      `${label}${skipped.length}枚は誤りがあるので飛ばしました。`
      + skipped.map(describeSkipped).join(' / ')
    );
  } else if (files.length === 1) {
    const open = '開く';
    const picked = await vscode.window.showInformationMessage(label, open);
    if (picked === open) vscode.env.openExternal(files[0].uri);
  } else {
    vscode.window.showInformationMessage(label);
  }
}

function activate(context) {
  // `vscode` は拡張機能ホストの中でしか解決できない。ファイルの先頭で require すると
  // test/plugin.test.js（素の Node で extendMarkdownIt を呼ぶ）が落ちるので、ここで読む。
  if (context && context.subscriptions) {
    const vscode = require('vscode');
    const register = (id, fn) =>
      context.subscriptions.push(vscode.commands.registerCommand(id, fn));

    register('swimlane-preview.exportHtml', () => exportHtmlCommand(vscode));
    register('swimlane-preview.exportSvg', () => exportImagesCommand(vscode, 'svg', 'cursor'));
    register('swimlane-preview.exportPng', () => exportImagesCommand(vscode, 'png', 'cursor'));
    register('swimlane-preview.exportAllSvg', () => exportImagesCommand(vscode, 'svg', 'all'));
    register('swimlane-preview.exportAllPng', () => exportImagesCommand(vscode, 'png', 'all'));
  }
  return { extendMarkdownIt };
}

function deactivate() {}

module.exports = { activate, deactivate, extendMarkdownIt };
