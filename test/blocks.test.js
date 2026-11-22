'use strict';

// ```swimlane のブロックを拾う処理（swim-blocks.js）。
// 「カーソルのある図だけを書き出す」が、どの行を指しても正しい図に当たることを見る。

const assert = require('assert');
const { findSwimlaneBlocks, blockAtLine } = require('../swim-blocks.js');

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

const DOC = [
  '# 見出し',              // 0
  '',                      // 1
  '```swimlane',           // 2
  'swimlane',              // 3
  'lane a "A"',            // 4
  '```',                   // 5
  '',                      // 6
  '```js',                 // 7
  'const a = 1;',          // 8
  '```',                   // 9
  '',                      // 10
  '~~~swimlane',           // 11
  'swimlane',              // 12
  '~~~',                   // 13
].join('\n');

check('swimlane のブロックだけを、上から順に番号を振って拾う', () => {
  const b = findSwimlaneBlocks(DOC);
  assert.strictEqual(b.length, 2, 'js のブロックは拾わない');
  assert.deepStrictEqual(b.map((x) => x.index), [1, 2]);
  assert.deepStrictEqual(b.map((x) => [x.startLine, x.endLine]), [[2, 5], [11, 13]]);
  assert.strictEqual(b[0].code, 'swimlane\nlane a "A"');
});

check('~~~ のフェンスも拾う', () => {
  assert.strictEqual(findSwimlaneBlocks(DOC)[1].code, 'swimlane');
});

check('言語名は大文字でも前後に空白があってもよい（プレビューと同じ判定）', () => {
  const t = ['``` SwimLane  ', 'swimlane', '```'].join('\n');
  assert.strictEqual(findSwimlaneBlocks(t).length, 1);
});

check('他の言語のブロックの中に書いた ```swimlane は拾わない', () => {
  const t = ['````md', '```swimlane', 'swimlane', '```', '````'].join('\n');
  assert.strictEqual(findSwimlaneBlocks(t).length, 0);
});

check('行頭に3つまでの空白があっても拾う', () => {
  const t = ['   ```swimlane', '   swimlane', '   ```'].join('\n');
  assert.strictEqual(findSwimlaneBlocks(t).length, 1);
});

check('閉じていないブロックは、最後までを中身とみなす', () => {
  const t = ['```swimlane', 'swimlane', 'lane a "A"'].join('\n');
  const b = findSwimlaneBlocks(t);
  assert.strictEqual(b.length, 1);
  assert.strictEqual(b[0].endLine, 2);
  assert.strictEqual(b[0].code, 'swimlane\nlane a "A"');
});

check('ブロックが無ければ空', () => {
  assert.deepStrictEqual(findSwimlaneBlocks('# 見出しだけ'), []);
  assert.deepStrictEqual(findSwimlaneBlocks(''), []);
  assert.deepStrictEqual(findSwimlaneBlocks(null), []);
});

check('CRLF の文書でも中身に \\r が残らない', () => {
  const b = findSwimlaneBlocks('```swimlane\r\nswimlane\r\nlane a "A"\r\n```\r\n');
  assert.strictEqual(b[0].code, 'swimlane\nlane a "A"');
});

/* ---- 行から図を引く ---- */

check('ブロックの中のどの行からでも、その図に当たる', () => {
  const b = findSwimlaneBlocks(DOC);
  [2, 3, 4, 5].forEach((line) => {
    assert.strictEqual(blockAtLine(b, line).index, 1, line + '行目');
  });
  [11, 12, 13].forEach((line) => {
    assert.strictEqual(blockAtLine(b, line).index, 2, line + '行目');
  });
});

check('ブロックの外を指していたら null', () => {
  const b = findSwimlaneBlocks(DOC);
  [0, 1, 6, 7, 8, 9, 10].forEach((line) => {
    assert.strictEqual(blockAtLine(b, line), null, line + '行目');
  });
});

if (failed) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log('\nAll tests passed.');
