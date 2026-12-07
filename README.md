# かしかりメモ（kakeibo）
うちの家族用貸借管理アプリ

- 🎁 プレゼントをもらう権利（後回し・まとめ・前借り）
- 💴 お金の貸し借り（差額でまとめて精算）

仕様は [docs/SPEC.md](docs/SPEC.md)。

## 開発

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # ユニットテスト
npm run build
```

- デモモード：ブラウザの localStorage だけで動く
- 本番：自分の Google スプレッドシート＋GAS につなぐ → [gas/README.md](gas/README.md)

`gas/Code.gs` は Node 上のにせ GAS（`src/test/gasFake.ts`）でテストしてます。
