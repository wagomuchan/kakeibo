# かしかりメモ

家族の「あれ、どうなったっけ？（もらったっけ／返したっけ）」を、
記憶じゃなくて **思い出と証拠つき** で覚えておくためのスマホ向け Web アプリ。

![画面](docs/images/screens.png)

**デモ：https://wagomuchan.github.io/kakeibo/** （「デモモードで試す」で、ダミーデータのまま全部さわれます）

## できること

### 🎁 プレゼントをもらう権利
- 誕生日・クリスマス・合格祝い…を「権利の枠」として登録
- 日付を過ぎてまだもらってない枠を目立たせる
- 複数の枠をまとめて1つのモノに使える（合算）
- 日付より前にもらったら自動で **前借り** のハンコ
- まちがえたら取り消して元にもどせる

### 💴 お金の貸し借り
- 1件ずつメモ（だれが・だれに・いくら・なにに）
- 同じ2人の項目を選ぶと「だれがだれにいくら払えばちゃらか」をその場で計算（0円相殺もあり）
- まとめて精算、精算ごとに取り消しもできる

### 📷 写真（1件1まい）
- レシートや買ったモノの写真をつけられる
- 端末の中で 45,000 文字以下まで縮めてからスプレッドシートのセルに保存
- 写真は開いたときだけ読みこむ

## しくみ

```
スマホ（GitHub Pages の静的サイト）
   │  POST text/plain { action, auth, payload }
   ▼
自分の Google アカウントの GAS ウェブアプリ
   │
   ▼
自分のスプレッドシート（members / gift_entitlements / gift_redemptions / loans / settlements / photos）
```

- 開発者のサーバーはありません。データは各家庭の Google スプレッドシートにだけ入ります。無料。
- 冷蔵庫に貼った QR（`/?gas=<デプロイID>`）から開いて、最初の1回だけ合言葉を入れる。
- 合言葉はハッシュだけ保存。`logoutAll` で全端末をまとめてログアウトできる。

## うちで使う（セルフホスト）

1. **GAS を用意する** → [gas/README.md](gas/README.md) の手順どおり（10分くらい）
2. **アプリをひらく** → https://wagomuchan.github.io/kakeibo/ で「自分のGASに接続する」に GAS の URL を貼る
   - アプリも自分で持ちたい人はこのリポジトリをフォークして、下の「デプロイ」を
3. **QR を作る** → アプリの **設定 → QRコード** から印刷して冷蔵庫へ
   （外の QR 作成サイトに GAS の URL を渡さなくていいように、アプリの中で作ってます）

合言葉には、ペットの名前や誕生日みたいな個人情報を使わないでね。

## 開発

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # ユニットテスト（Vitest）
npm run build   # dist/ に出力
```

```
src/
  logic/        差額計算・前借り判定・写真圧縮など（UIなしの関数 + テスト）
  repo/         Repository 層
                  LocalStorageRepository … デモ用
                  GasApiRepository       … 本番用
                  contract.test.ts       … 両方に同じテストをかける
  screens/      ホーム / プレゼント / お金 / 設定 / はじめ / 合言葉
  components/   お絵かき帳っぽい部品
  test/gasFake.ts  Node で gas/Code.gs を動かすための にせGAS
gas/
  Code.gs       スプレッドシートに貼る GAS（コピペで配布）
docs/SPEC.md    仕様
```

## デプロイ（フォークした人向け）

1. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする
2. `main` に push すると `.github/workflows/deploy.yml` がテスト → ビルド → GitHub Pages に公開
3. `https://<ユーザー名>.github.io/<リポジトリ名>/` で開ける

PR や main 以外のブランチは `test.yml` でテストとビルドだけ走ります。

## 使ってるもの

Vite / React / TypeScript / Tailwind CSS / Vitest / Google Apps Script / qrcode
フォント：Klee One・Yomogi（Google Fonts）
