# EnvManager 公開チェックリスト（.vsixには含まれません）

- [x] Publisher ID：`tabulane`、サポートメール：`tabulane.support@gmail.com`
- [x] Gumroad商品「EnvManager Pro」を作成しLicense keyを有効化（価格 $29、Publish済み）
      https://tabulane.gumroad.com/l/envmanager-pro
- [x] 商品URLを `envmanager.purchaseUrl`、product_id を `envmanager.gumroadProductId` のdefaultに設定済み
- [x] PayPal Connect は接続していない
- [x] `npm test` / `npm run package` 成功を確認
- [x] GitHubリポジトリ tabulane/envmanager を作成しpush
- [x] GitHub Actions CI 成功
- [x] GitHub Release v1.0.0 公開（VSIX添付）
- [x] Marketplace Trusted Publishing ポリシーを追加（tabulane / envmanager / publish.yml）
- [x] publish ワークフローを実行し公開
      （`Published tabulane.envmanager-pro v1.0.0`。パッケージ名 `envmanager` は既存拡張と衝突したため `envmanager-pro` に変更）
