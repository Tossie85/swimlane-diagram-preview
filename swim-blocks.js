'use strict';

/**
 * Markdown の中から ```swimlane のブロックを拾う。
 *
 * 「カーソルのある図だけを書き出す」ために、どの行からどの行までが1つの図なのかが要る。
 * markdown-it を通せば正確に分かるが、この拡張は markdown-it を同梱していない
 * （本文の HTML は VS Code に作らせている）ので、ここは自前で数える。
 *
 * CommonMark のフェンスの規則のうち、実際に効いてくる分だけを見ている:
 *   - ``` でも ~~~ でもよく、3つ以上
 *   - 閉じるのは同じ文字で、開いたときと同じ長さ以上
 *   - 行頭の空白は3つまで許される
 *   - 情報文字列の最初の語が言語（プレビューの差し替えと同じ判定にする）
 * 他の言語のフェンスも追いかけるので、```js の中に書いた ```swimlane は拾わない。
 */

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;

function langOf(info) {
  return String(info || '').trim().split(/\s+/)[0].toLowerCase();
}

/**
 * @param {string} text Markdown 全体
 * @returns {{index:number, lang:string, startLine:number, endLine:number,
 *            codeStartLine:number, codeEndLine:number, code:string}[]}
 *   startLine / endLine は ``` の行そのもの（0始まり）。
 *   code は中身だけ。index は swimlane のブロックだけを 1 から数えた番号。
 */
function findSwimlaneBlocks(text) {
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  const blocks = [];
  let open = null;   // { marker, indent, lang, startLine }
  let index = 0;

  lines.forEach((line, i) => {
    const m = line.match(FENCE);
    if (!m) return;
    const marker = m[2];

    if (!open) {
      open = { marker, char: marker[0], len: marker.length, lang: langOf(m[3]), startLine: i };
      return;
    }
    // 閉じるフェンス: 同じ文字で、開いたときと同じ長さ以上。情報文字列は付かない
    const closes = marker[0] === open.char && marker.length >= open.len && !m[3].trim();
    if (!closes) return;

    if (open.lang === 'swimlane') {
      index += 1;
      blocks.push({
        index,
        lang: open.lang,
        startLine: open.startLine,
        endLine: i,
        codeStartLine: open.startLine + 1,
        codeEndLine: i - 1,
        code: lines.slice(open.startLine + 1, i).join('\n'),
      });
    }
    open = null;
  });

  // 閉じていないまま終わった swimlane も、最後まで中身として扱う（プレビューも描く）
  if (open && open.lang === 'swimlane') {
    index += 1;
    blocks.push({
      index,
      lang: open.lang,
      startLine: open.startLine,
      endLine: lines.length - 1,
      codeStartLine: open.startLine + 1,
      codeEndLine: lines.length - 1,
      code: lines.slice(open.startLine + 1).join('\n'),
    });
  }

  return blocks;
}

/** 指定した行を含むブロック。``` の行そのものを指していても、その図とみなす */
function blockAtLine(blocks, line) {
  return (blocks || []).find((b) => line >= b.startLine && line <= b.endLine) || null;
}

module.exports = { findSwimlaneBlocks, blockAtLine, langOf };
