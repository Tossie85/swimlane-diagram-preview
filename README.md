# Swimlane Diagram Preview

[English](#swimlane-diagram-preview-english) | **日本語**

VS Code の標準Markdownプレビューで、` ```swimlane ` フェンスコードブロックをその場でスイムレーン図（業務フロー図）として描画する拡張機能です。Mermaidのコードブロックが標準プレビューでそのまま図になるのと同じ感覚で使えます。

![レンダリング例: 受注から入金までの流れ](docs/example-ja.png)

上の図は、以下のようなコードブロックをMarkdownに書くだけで得られます。

```swimlane
swimlane
    title "受注から入金までの流れ"
    direction TB

    lane sales "営業" color=#FFF1E0
    lane back "業務" color=#E6EFFC
    lane ware "倉庫" color=#E7F6EC

    phase p1 "受付"
    phase p2 "出荷"
    phase p3 "請求"

    node s "引合" lane=sales phase=p1 shape=startdot
    node n1 "見積を出す" lane=sales phase=p1
    node n2 "注文を受ける" lane=sales phase=p1 shape=io
    node d1 "与信は足りるか" lane=back phase=p1 shape=decision
    node n3 "条件を見直す" lane=sales phase=p1 color=#FFE0E0
    node n4 "受注を登録する" lane=back phase=p2
    node d2 "在庫はあるか" lane=ware phase=p2 shape=decision
    node n5 "取り寄せる" lane=ware phase=p2 color=#FFF3D6
    node n6 "出荷する" lane=ware phase=p2
    node n7 "請求書を送る" lane=back phase=p3
    node n8 "入金を確認する" lane=back phase=p3
    node e "完了" lane=back phase=p3 shape=enddot

    s -> n1
    n1 => n2
    n2 => d1 "審査を依頼"
    d1 => n4 "OK"
    d1 ==> n3 "NG" color=#D32F2F
    n3 --> n2 "再見積" color=#D32F2F
    n4 => d2 "出荷を指示"
    d2 => n6 "あり"
    d2 ==> n5 "なし" color=#1565C0
    n5 --> n6 "入荷後" color=#1565C0
    n6 --> n7 "出荷を通知"
    n7 => n8
    n8 -> e
```

## 使い方

1. この拡張機能をインストールする
2. Markdownファイル（`.md`）に ` ```swimlane ` フェンスで `.swim` 記法のコードを書く
3. プレビュー（`Ctrl+Shift+V` / `Cmd+Shift+V`）を開くと、その場で図が描画される

まずは以下をそのまま `.md` ファイルに貼り付けて試すのがおすすめです。

```markdown
​```swimlane
swimlane
    title "使用イメージ"
    direction LR

    lane you "あなた"
    node n1 "```swimlane を書く" lane=you shape=start
    node n2 "プレビューを開く (Ctrl+Shift+V)" lane=you
    node n3 "図が見える" lane=you shape=end

    n1 -> n2
    n2 -> n3
​```
```

構文エラーがある場合は、図の代わりにエラー内容（何行目のどこが問題か）がプレビュー上に表示されます。

手で書くのがつらい場合は、[Swimlane GUI Studio](https://tossie85.site/tools/swimlane-gui-studio.html) のGUIで組み立てて `.swim` を書き出し、貼り付けて使うこともできます。

## HTML に書き出す

開いている Markdown を1枚の HTML にします（呼び出し方は[下](#書き出しの呼び出し方)）。

- **図はそのまま inline SVG で入る**ので、画像ファイルは出ません
- CSS もインラインなので、HTML 1つを渡せばそのまま読めます
- **プレビューと同じエンジン**（VS Code の `markdown.api.render`）を通すので、見た目がズレません。
  他の拡張が足した記法もそのまま効きます
- **mermaid のブロックがあれば `mermaid.js` を読み込む行を足します**（表示にはネットワークが要ります）

**PDF にしたいとき**は、書き出した HTML をブラウザで開いて印刷（`Ctrl+P`）し、
「PDF として保存」を選んでください。図や表が改ページで割れないように指定してあります。

## 図だけを SVG / PNG で書き出す

図だけを画像にできます。右クリックとコマンドパレットのどちらからでも実行できます。

| | 何をするか |
|---|---|
| この図を SVG で保存 | **カーソルのある** ```swimlane ブロックを1枚だけ |
| この図を PNG で保存 | 同上。2倍の大きさで描きます |
| すべての図を SVG で保存（連番） | 文書の中の図を上から順に `名前-1.svg` `名前-2.svg` … |
| すべての図を PNG で保存（連番） | 同上 |

**記法に誤りのある図は飛ばして、残りを書き出します。** 飛ばしたものは
「2つめの図（28行目）: 2行目: 解釈できない行です」のように、番号・行番号・理由で知らせます。
すべての図に誤りがあるときは、何も書かずにエラーだけ出します。

SVG は拡張がそのまま書き出します。PNG は変換のために小さな画面が一瞬開いて、
終わると自動で閉じます（canvas で描くため）。どちらも背景は白で、文字は図に埋め込まれます。

保存先は既定で Markdown と同じ場所です。設定で変えられます。

## 書き出しの呼び出し方

**コマンドパレット**（`Ctrl+Shift+P` / `Cmd+Shift+P`）で **`swimlane`** と入力すると、5つとも出ます。
いずれも頭に `Swimlane:` が付くので、この語で探すのが確実です。

| コマンドパレットでの名前 | |
|---|---|
| `Swimlane: Markdown を HTML に書き出す（図も一緒に）` | 文書ごと1枚の HTML に |
| `Swimlane: この図を SVG で保存` | カーソルのある図だけ |
| `Swimlane: この図を PNG で保存` | 同上 |
| `Swimlane: すべての図を SVG で保存（連番）` | 文書の中の図を全部 |
| `Swimlane: すべての図を PNG で保存（連番）` | 同上 |

ほかに2つの入り口があります。

- **右クリック** … エディタの右クリックに「Swimlane: 書き出す」。中に上の4つ（HTML と SVG/PNG）
- **エディタのタイトルバー** … HTML の書き出しだけ、ボタンとして出ます

どれも**開いている Markdown のエディタ**に対して動きます。プレビューの画面に焦点があるときは、
先にエディタ側のタブをクリックしてください（プレビューの右クリックには足せません）。

## 設定

`Ctrl+,`（`Cmd+,`）で設定を開き、**`swimlanePreview`** で検索すると4つ出ます。
`settings.json` に直接書いてもかまいません。

| 設定 | 既定 | 何をするか |
|---|---|---|
| `swimlanePreview.export.mermaid` | `true` | 書き出した HTML で mermaid の図も出す。文書に mermaid が無ければ何も足しません |
| `swimlanePreview.export.mermaidScriptUrl` | jsDelivr の `mermaid@11.16.0` | その読み込み先。ローカルに置いた複製を指せば、オフラインでも図になります |
| `swimlanePreview.export.askForPath` | `false` | 保存先を毎回聞く（HTML はファイル名、画像は置き場所のフォルダー）。off のときは Markdown と同じ場所に書きます |
| `swimlanePreview.export.overwriteWithoutAsking` | `false` | 同じ名前のファイルがあっても、確認せず上書きする。繰り返し書き出すなら on が楽です |

```json
// settings.json
"swimlanePreview.export.overwriteWithoutAsking": true,
"swimlanePreview.export.mermaid": false
```

## `.swim` 記法

`.swim` は行ベースの簡易な記法です。行の前後の空白は無視されます。

- `swimlane` — 先頭行の目印（あってもなくても解析結果は変わりません）
- `# コメント` — `#` から始まる行はコメントとして無視されます
- `title "タイトル"` — 図のタイトル（省略可）
- `direction LR` / `direction TB` — 図の向き。`TD` は `TB` の別名として扱われます。省略時は `TB`

属性値（`lane=` / `phase=` / `shape=` / `color=` など）は空白で区切られたトークンとして解析されるため、値の中に空白を含めることはできません。

### lane（レーン）

```
lane <id> "<ラベル>" [color=<色>]
```

| 項目 | 説明 |
|---|---|
| `<id>` | レーンを識別するID。`node` の `lane=` から参照する。必須 |
| `"<ラベル>"` | レーン名。省略時は `<id>` がそのまま表示名になる |
| `color=` | レーンの背景色。省略可。書き方は[色の書き方](#色の書き方) |

レーンだけは `lane sales "営業部" #FFF9C4` のように `color=` を省いた昔からの形も読めます。
互換のために残しているもので、**この形で読めるのは16進だけ**です。

### phase（フェーズ）

```
phase <id> "<ラベル>"
```

レーンを横断する区切り（工程・時系列など）を表します。1つも定義しない場合、図全体が単一フェーズとして扱われます。

| 項目 | 説明 |
|---|---|
| `<id>` | `node` の `phase=` から参照するID。必須 |
| `"<ラベル>"` | フェーズ名。省略時は `<id>` がそのまま表示名になる |

### node（ノード / 図形）

```
node <id> "<ラベル>" [lane=<laneId>] [phase=<phaseId>] [shape=<shape>] [color=#RRGGBB]
```

| 項目 | 説明 |
|---|---|
| `<id>` | 接続（edge）から参照するID。必須 |
| `"<ラベル>"` | ノード内に表示するテキスト。`shape=startdot` / `enddot` のときは省略可 |
| `lane=` | 所属するレーンのID。省略時は先頭のレーンに属する |
| `phase=` | 所属するフェーズのID。省略可 |
| `shape=` | 図形の種類。省略時は `process` |
| `color=` | ノードの塗り色。省略可 |

`shape=` に指定できる値:

| 値 | 形状 |
|---|---|
| `process`（既定） | 四角（処理） |
| `start` | 角丸（開始） |
| `end` | 角丸（終了） |
| `decision` | ひし形（判断） |
| `io` | 平行四辺形（入出力） |
| `startdot` | ●（開始点。状態遷移図の `[*]` に相当し、他の図形より小さく描画） |
| `enddot` | ◉（終了点） |

### edge（接続）

```
<fromId> -> <toId> ["<ラベル>"] [color=<色>]
```

| 記法 | 意味 |
|---|---|
| `->` | 実線の矢印 |
| `-->` | 破線の矢印 |
| `=>` | 太い実線の矢印 |
| `==>` | 太い破線の矢印 |
| `"<ラベル>"` | 接続線上に表示するテキスト。省略可 |
| `color=` | 線の色。矢じりとラベルの枠も同じ色になる。省略可 |

線が1本なら実線、2本なら破線。`=` にすると太くなります。
Mermaid のフローチャートでは `-->` が実線・`==>` が太い実線ですが、こちらはどちらも逆の意味です。

`<fromId>` / `<toId>` は `node` で定義した `<id>` を参照します。未定義のIDを指定した場合や、`lane=` / `phase=` が未定義のIDを参照している場合は、プレビュー上にエラーとして表示されます。

### 色の書き方

`color=` に書けるのは次の3つです。`lane` / `node` / `edge` で共通です。

| 書き方 | 例 |
|---|---|
| 16進 | `#F60` / `#FF6600` / `#FF6600CC`（3・4・6・8桁） |
| 色名 | `tomato` / `rebeccapurple`（CSSの色名147語と `transparent`。大文字小文字は問いません） |
| 関数形 | `rgb(255,102,0)` / `hsl(24,100%,50%)`（**空白を入れずに**書いてください） |

どれにも当てはまらない値は、行番号つきのエラーとして表示されます。色名と関数形が読めるのは
`swimlane.js` 1.5.0 からです。

## しくみ

VS Codeの `markdown.markdownItPlugins` 拡張ポイントを使い、標準プレビューが使っている `markdown-it` の fence レンダラーを横取りしています。`swimlane` 言語のフェンスだけを [swimlane.js](https://github.com/Tossie85/swimlane-diagram)（外部依存ゼロの描画ライブラリ）でSVGに変換し、それ以外の言語は通常どおり（シンタックスハイライト等）に描画します。

`swimlane.js` はDOMに依存せず解析・レイアウト計算・SVG生成ができる作りになっているため、Webview側で追加のスクリプトを実行する必要がなく、拡張機能ホスト（Node.js）側で同期的に変換しています。

## 関連するもの

同じ `.swim` 記法を使う仲間がいます。**図を描く部分（エンジン）は全部同じ**なので、
どれで作った `.swim` でも、この拡張のプレビューにそのまま貼れます。

| | |
|---|---|
| [Swimlane GUI Studio（VS Code 拡張）](https://marketplace.visualstudio.com/items?itemName=tossie85.swimlane-gui-studio) | **VS Code の中で**フォームから図を組み立てて `.swim` を書き出す。この拡張と一緒に入れると、作る→貼る→プレビュー、が VS Code だけで完結します |
| [Swimlane GUI Studio（Web 版）](https://tossie85.site/tools/swimlane-gui-studio.html) | 同じものをブラウザで。入れずに試したいときはこちら |
| [swimlane-diagram](https://www.npmjs.com/package/swimlane-diagram)（[GitHub](https://github.com/Tossie85/swimlane-diagram)） | 図を描いている**描画エンジン本体**。依存ゼロの1ファイルで、自分のサイトやビルドに組み込めます（npm / CDN） |

## 開発

```
npm ci
npm test
```

ビルドが `vendor/swimlane.js` を `media/` へ同梱し、そのうえで41件のテストが
プレビューの差し替え・ブロックの数え方・書き出しの組み立てを確かめます。
描画エンジンの本家は [swimlane-diagram](https://github.com/Tossie85/swimlane-diagram) で、
`vendor/` にあるのはその複製です。`media/swimlane.js` は生成物なので持ちません。

## ライセンス

MIT License. **拡張そのものは外部と通信しません。**
書き出した HTML を開いたときに限り、mermaid の図が入っていれば mermaid.js を CDN から
読み込みます（設定で off にできます。読み込み先をローカルの複製に変えることもできます）。

---

## Swimlane Diagram Preview (English)

[日本語](#swimlane-diagram-preview) | **English**

A VS Code extension that renders ` ```swimlane ` fenced code blocks as swimlane diagrams directly inside the built-in Markdown preview — the same feeling as Mermaid code blocks turning into diagrams in the standard preview.

![Rendered example: from order to payment](docs/example-en.png)

The diagram above is produced from a code block like this:

```swimlane
swimlane
    title "From order to payment"
    direction TB

    lane sales "Sales" color=#FFF1E0
    lane back "Back office" color=#E6EFFC
    lane ware "Warehouse" color=#E7F6EC

    phase p1 "Intake"
    phase p2 "Fulfillment"
    phase p3 "Billing"

    node s "Inquiry" lane=sales phase=p1 shape=startdot
    node n1 "Send a quote" lane=sales phase=p1
    node n2 "Take the order" lane=sales phase=p1 shape=io
    node d1 "Credit approved?" lane=back phase=p1 shape=decision
    node n3 "Revise the terms" lane=sales phase=p1 color=#FFE0E0
    node n4 "Register the order" lane=back phase=p2
    node d2 "In stock?" lane=ware phase=p2 shape=decision
    node n5 "Order from supplier" lane=ware phase=p2 color=#FFF3D6
    node n6 "Ship it" lane=ware phase=p2
    node n7 "Send the invoice" lane=back phase=p3
    node n8 "Confirm payment" lane=back phase=p3
    node e "Done" lane=back phase=p3 shape=enddot

    s -> n1
    n1 => n2
    n2 => d1 "Ask for review"
    d1 => n4 "OK"
    d1 ==> n3 "NG" color=#D32F2F
    n3 --> n2 "Re-quote" color=#D32F2F
    n4 => d2 "Request shipment"
    d2 => n6 "Yes"
    d2 ==> n5 "No" color=#1565C0
    n5 --> n6 "On arrival" color=#1565C0
    n6 --> n7 "Shipment notice"
    n7 => n8
    n8 -> e
```

### Usage

1. Install this extension
2. In a Markdown file (`.md`), write `.swim` code inside a ` ```swimlane ` fence
3. Open the preview (`Ctrl+Shift+V` / `Cmd+Shift+V`) — the diagram renders in place

The quickest way to try it is to paste the following straight into a `.md` file:

```markdown
​```swimlane
swimlane
    title "Example"
    direction LR

    lane you "You"
    node n1 "Write a ```swimlane block" lane=you shape=start
    node n2 "Open the preview (Ctrl+Shift+V)" lane=you
    node n3 "See the diagram" lane=you shape=end

    n1 -> n2
    n2 -> n3
​```
```

If there's a syntax error, the preview shows the error message (with the offending line number) instead of the diagram.

If writing it by hand is tedious, you can assemble the diagram in [Swimlane GUI Studio](https://tossie85.site/tools/swimlane-gui-studio.html), export the `.swim` code, and paste it in.

### Exporting to HTML

Turns the open Markdown file into a single HTML file.

- Diagrams are embedded as **inline SVG** — no image files are written
- The CSS is inlined too, so the one HTML file is all you need to hand over
- It goes through **the same engine as the preview** (`markdown.api.render`), so the output
  matches what you see, and notations added by other extensions keep working
- If the document contains a mermaid block, a `mermaid.js` script tag is added (needs network)

**For PDF**, open the exported HTML in a browser and print it (`Ctrl+P`) with "Save as PDF".
The stylesheet keeps diagrams and tables from being split across pages.

### Exporting the diagrams only (SVG / PNG)

You can export the diagrams on their own, from the right-click menu or the command palette:

| | What it does |
|---|---|
| Save this diagram as SVG | Just the ```swimlane block **the cursor is in** |
| Save this diagram as PNG | The same, drawn at 2x |
| Save every diagram as SVG | Every block, numbered `name-1.svg`, `name-2.svg`, … |
| Save every diagram as PNG | The same |

**Diagrams with syntax errors are skipped and the rest are written.** Each skipped one is
reported with its number, its line in the document and the reason. If every diagram is
broken, nothing is written and only the error is shown.

SVG is written directly. PNG needs a canvas, so a small window opens for a moment and
closes itself when the conversion is done. Both have a white background and embedded text.

By default the files are written next to the Markdown file.

### Running the export

Open the command palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and type **`swimlane`** — all five
commands are listed under the `Swimlane:` category.

| In the command palette | |
|---|---|
| `Swimlane: Export Markdown to HTML (with diagrams)` | The whole document as one HTML file |
| `Swimlane: Save this diagram as SVG` | Just the diagram the cursor is in |
| `Swimlane: Save this diagram as PNG` | The same |
| `Swimlane: Save every diagram as SVG` | Every diagram in the document |
| `Swimlane: Save every diagram as PNG` | The same |

There are two other entry points:

- **Right-click** in the editor — "Swimlane: export", with the four export entries inside
- **The editor title bar** — a button for the HTML export

They all act on the **Markdown editor**, so if the preview pane has focus, click the editor tab
first (VS Code does not let extensions add entries to the preview's own context menu).

### Settings

Press `Ctrl+,` (`Cmd+,`) and search for **`swimlanePreview`**, or edit `settings.json` directly.

| Setting | Default | What it does |
|---|---|---|
| `swimlanePreview.export.mermaid` | `true` | Render mermaid blocks in the exported HTML. Nothing is added when the document has none |
| `swimlanePreview.export.mermaidScriptUrl` | jsDelivr `mermaid@11.16.0` | Where mermaid.js is loaded from; point at a local copy for offline use |
| `swimlanePreview.export.askForPath` | `false` | Always ask where to save (a file name for HTML, a folder for images) |
| `swimlanePreview.export.overwriteWithoutAsking` | `false` | Overwrite existing files without asking. Handy when you export repeatedly |

### `.swim` syntax

`.swim` is a simple line-based notation. Leading/trailing whitespace on each line is ignored.

- `swimlane` — a marker on the first line (parsing works the same with or without it)
- `# comment` — lines starting with `#` are ignored as comments
- `title "Title"` — the diagram's title (optional)
- `direction LR` / `direction TB` — diagram orientation. `TD` is accepted as an alias for `TB`. Defaults to `TB`

Attribute values (`lane=`, `phase=`, `shape=`, `color=`, etc.) are parsed as whitespace-separated tokens, so a value cannot contain spaces.

#### lane

```
lane <id> "<label>" [color=<color>]
```

| Field | Description |
|---|---|
| `<id>` | ID identifying the lane, referenced from a `node`'s `lane=`. Required |
| `"<label>"` | The lane's display name. Defaults to `<id>` if omitted |
| `color=` | Background color of the lane. Optional — see [Writing colors](#writing-colors) |

A lane also reads the older form with a bare hex at the end (`lane sales "Sales" #FFF9C4`),
kept for compatibility — and **that form reads hex only**.

#### phase

```
phase <id> "<label>"
```

Represents a division that cuts across lanes (e.g. process steps or time periods). If none are defined, the whole diagram is treated as a single phase.

| Field | Description |
|---|---|
| `<id>` | ID referenced from a `node`'s `phase=`. Required |
| `"<label>"` | The phase's display name. Defaults to `<id>` if omitted |

#### node

```
node <id> "<label>" [lane=<laneId>] [phase=<phaseId>] [shape=<shape>] [color=#RRGGBB]
```

| Field | Description |
|---|---|
| `<id>` | ID referenced by edges. Required |
| `"<label>"` | Text shown inside the node. Optional when `shape=startdot` / `enddot` |
| `lane=` | ID of the lane this node belongs to. Defaults to the first lane if omitted |
| `phase=` | ID of the phase this node belongs to. Optional |
| `shape=` | The node's shape. Defaults to `process` |
| `color=` | Fill color of the node. Optional |

Values accepted by `shape=`:

| Value | Shape |
|---|---|
| `process` (default) | Rectangle (process) |
| `start` | Rounded rectangle (start) |
| `end` | Rounded rectangle (end) |
| `decision` | Diamond (decision) |
| `io` | Parallelogram (input/output) |
| `startdot` | ● (start point — like the `[*]` in a state diagram, drawn smaller than other shapes) |
| `enddot` | ◉ (end point) |

#### edge

```
<fromId> -> <toId> ["<label>"] [color=<color>]
```

| Notation | Meaning |
|---|---|
| `->` | Solid arrow |
| `-->` | Dashed arrow |
| `=>` | Thick solid arrow |
| `==>` | Thick dashed arrow |
| `"<label>"` | Text shown on the connecting line. Optional |
| `color=` | Line colour. The arrowhead and the label border follow it. Optional |

One line means solid, two mean dashed, and `=` makes it thick.
In Mermaid flowcharts `-->` is solid and `==>` is a thick solid line; here both mean the opposite.

`<fromId>` / `<toId>` reference the `<id>`s defined with `node`. If an ID is undefined, or a `lane=` / `phase=` references an ID that hasn't been declared, the preview shows an error instead of the diagram.

#### Writing colors

`color=` takes one of three forms, the same for `lane`, `node` and `edge`.

| Form | Example |
|---|---|
| Hex | `#F60` / `#FF6600` / `#FF6600CC` (3, 4, 6 or 8 digits) |
| Name | `tomato` / `rebeccapurple` (the 147 CSS color names plus `transparent`; case does not matter) |
| Function | `rgb(255,102,0)` / `hsl(24,100%,50%)` — write them **without spaces** |

Anything else is reported as an error with its line number. Names and function forms need
`swimlane.js` 1.5.0 or newer.

### How it works

This extension uses VS Code's `markdown.markdownItPlugins` extension point to intercept the fence renderer of the `markdown-it` instance the built-in preview uses. Only fences with the `swimlane` language are converted to SVG via [swimlane.js](https://github.com/Tossie85/swimlane-diagram) (a zero-dependency rendering library); every other language is rendered as usual (syntax highlighting, etc.).

Because `swimlane.js` can parse, compute layout, and generate SVG without touching the DOM, there's no need to run extra scripts in the webview — the conversion happens synchronously on the extension host (Node.js) side.

### Related projects

They all share the same `.swim` notation and **the same rendering engine**, so a `.swim`
file written in any of them renders in this preview as-is.

| | |
|---|---|
| [Swimlane GUI Studio (VS Code extension)](https://marketplace.visualstudio.com/items?itemName=tossie85.swimlane-gui-studio) | Build a diagram from forms **inside VS Code** and export the `.swim` code. With this extension installed too, you never leave the editor |
| [Swimlane GUI Studio (web)](https://tossie85.site/tools/swimlane-gui-studio.html) | The same tool in a browser, if you would rather not install anything |
| [swimlane-diagram](https://www.npmjs.com/package/swimlane-diagram) ([GitHub](https://github.com/Tossie85/swimlane-diagram)) | The rendering engine itself — one dependency-free file you can drop into your own site or build (npm / CDN) |

### Development

```
npm ci
npm test
```

The build copies `vendor/swimlane.js` into `media/`, then 41 tests check the preview
replacement, the block scanner and the exporters. The engine itself lives in
[swimlane-diagram](https://github.com/Tossie85/swimlane-diagram); `vendor/` holds a copy,
and `media/swimlane.js` is generated, not committed.

### License

MIT License. **The extension itself makes no external network requests.**
Only an exported HTML file does, and only when it contains a mermaid diagram: it loads
mermaid.js from a CDN (you can turn that off, or point it at a local copy).
