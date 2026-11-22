'use strict';

/**
 * 図を1枚ずつ SVG / PNG として書き出すための部品。
 *
 * SVG はエンジンが Node 側で作れるのでそのまま書ける。
 * PNG は Node 側にラスタライザが無いので、webview（＝ブラウザ）の canvas に描かせる。
 * やり方は Swimlane GUI Studio の `svgToPngBase64` と同じで、
 * SVG を data: URI にして <img> に読ませ、canvas へ描いて toDataURL する。
 * 外部の画像を参照していないので canvas は汚染されず、そのまま取り出せる。
 */

/* PNG の倍率。等倍だと文字がにじむので2倍で描く（GUI Studio と同じ） */
const PNG_SCALE = 2;
/* キャンバスの面積の上限。ブラウザ側の制限（およそ2.68億画素）の手前で倍率を下げる */
const PNG_MAX_PIXELS = 2.4e8;

/** SVG として書き出す中身。XML 宣言を付けて、単体のファイルとして開けるようにする */
function svgFile(svg) {
  const text = String(svg || '');
  if (/^\s*<\?xml/.test(text)) return text;
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + text.trim() + '\n';
}

/** 連番つきのファイル名。`sample-1.svg` のようになる */
function imageName(base, index, ext) {
  return `${base}-${index}.${ext}`;
}

/**
 * PNG を作らせる webview の中身。
 * 図そのものは埋め込まず、postMessage で受け取って返す（HTML は作り直さなくてよい）。
 */
function pngWebviewHtml(nonce) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>body{margin:0;background:#fff;color:#444;font:13px sans-serif;padding:10px}</style>
</head>
<body>
図を PNG にしています…
<script nonce="${nonce}">
const api = acquireVsCodeApi();
const MAX = ${PNG_MAX_PIXELS};
window.addEventListener('message', (ev) => {
  const req = ev.data || {};
  if (!req.svg) return;
  const img = new Image();
  img.onload = () => {
    try {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!(w > 0 && h > 0)) throw new Error('図の大きさが取れませんでした');
      let scale = req.scale || 2;
      while (scale > 1 && w * scale * h * scale > MAX) scale -= 0.5;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      api.postMessage({
        id: req.id,
        base64: canvas.toDataURL('image/png').split(',')[1],
        width: canvas.width,
        height: canvas.height,
      });
    } catch (err) {
      api.postMessage({ id: req.id, error: String(err && err.message || err) });
    }
  };
  img.onerror = () => api.postMessage({ id: req.id, error: '図を画像に変換できませんでした' });
  // webview の CSP は blob: を許していないので data: で渡す
  img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(req.svg)));
});
api.postMessage({ ready: true });
</script>
</body>
</html>`;
}

/**
 * ブロックをまとめて描く。誤りのあるものは飛ばして、残りを書き出せるようにする。
 *
 * 1枚でも描けなければ全部やめる、という作りにしていたら、確認用のサンプルのように
 * **わざと壊したブロックが1つ混じっているだけで、正しい図まで1枚も出なくなった**。
 * 一括のときは、出せるものは出して、飛ばしたものを後で知らせるほうがよい。
 *
 * @param {object[]} blocks findSwimlaneBlocks() の結果
 * @param {(code:string)=>{ok:boolean, svg?:string, errors?:string[]}} render エンジンの render
 */
function renderBlocks(blocks, render) {
  const drawn = [];
  const skipped = [];
  (blocks || []).forEach((block) => {
    let result;
    try {
      result = render(block.code);
    } catch (err) {
      result = { ok: false, errors: [String((err && err.message) || err)] };
    }
    if (result && result.ok) drawn.push({ block, svg: result.svg });
    else skipped.push({ block, errors: (result && result.errors) || ['描けませんでした'] });
  });
  return { drawn, skipped };
}

/** 「2つめの図（28行目）: ○○」という言い方にそろえる */
function describeSkipped(entry) {
  const line = entry.block.startLine + 1;
  return `${entry.block.index}つめの図（${line}行目）: ${entry.errors.join(' / ')}`;
}

module.exports = {
  svgFile, imageName, pngWebviewHtml, renderBlocks, describeSkipped,
  PNG_SCALE, PNG_MAX_PIXELS,
};
