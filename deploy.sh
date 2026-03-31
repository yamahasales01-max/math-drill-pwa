#!/bin/bash
# ============================================
# 数学計算ドリル デプロイスクリプト
# Macのターミナルで実行してください
# ============================================

set -e

# プロジェクトフォルダに移動（パスは自分の環境に合わせて変更）
echo "📁 プロジェクトフォルダを探しています..."
cd "$HOME"

# ユーザーにフォルダの場所を確認
echo ""
echo "========================================"
echo "  数学計算ドリル デプロイツール"
echo "========================================"
echo ""
echo "「難関校対策-数学計算ドリル」フォルダのパスを入力してください"
echo "（例: /Users/takafumi/Desktop/難関校対策-数学計算ドリル）"
echo ""
read -p "パス: " PROJECT_DIR

if [ ! -d "$PROJECT_DIR" ]; then
    echo "❌ フォルダが見つかりません: $PROJECT_DIR"
    exit 1
fi

cd "$PROJECT_DIR"
echo "✅ フォルダを確認しました"

# Step 1: node_modules を削除して再インストール
echo ""
echo "📦 Step 1/4: 依存パッケージをインストール中..."
rm -rf node_modules package-lock.json
npm install
echo "✅ パッケージインストール完了"

# Step 2: ビルド
echo ""
echo "🔨 Step 2/4: アプリをビルド中..."
npm run build
echo "✅ ビルド完了"

# Step 3: Git初期化 & コミット
echo ""
echo "📝 Step 3/4: Gitリポジトリを準備中..."
if [ ! -d ".git" ]; then
    git init
fi
git add -A
git commit -m "数学計算ドリル PWA版" 2>/dev/null || echo "（変更なし - スキップ）"

# Step 4: GitHubリポジトリ作成 & プッシュ
echo ""
echo "🚀 Step 4/4: GitHubにプッシュ中..."
echo ""

# gh CLI がインストールされているか確認
if command -v gh &> /dev/null; then
    echo "GitHub CLIが見つかりました。自動でリポジトリを作成します。"
    gh repo create math-drill --private --source=. --push 2>/dev/null || {
        echo "⚠️  リポジトリが既に存在するかもしれません。手動でプッシュします..."
        git remote add origin "https://github.com/$(gh api user -q .login)/math-drill.git" 2>/dev/null || true
        git push -u origin main 2>/dev/null || git push -u origin master
    }
else
    echo "⚠️  GitHub CLI (gh) がインストールされていません。"
    echo ""
    echo "以下のどちらかを実行してください："
    echo ""
    echo "【方法A】 GitHub CLIをインストール（おすすめ）:"
    echo "  brew install gh"
    echo "  gh auth login"
    echo "  このスクリプトを再実行"
    echo ""
    echo "【方法B】 手動でGitHubリポジトリを作成:"
    echo "  1. https://github.com/new にアクセス"
    echo "  2. Repository name: math-drill"
    echo "  3. Private を選択"
    echo "  4. 「Create repository」をクリック"
    echo "  5. 以下のコマンドを実行:"
    echo "     git remote add origin https://github.com/あなたのユーザー名/math-drill.git"
    echo "     git branch -M main"
    echo "     git push -u origin main"
    exit 0
fi

echo ""
echo "========================================"
echo "  🎉 GitHubへのプッシュ完了！"
echo "========================================"
echo ""
echo "次のステップ："
echo "  1. https://vercel.com にアクセス"
echo "  2. GitHubアカウントでサインアップ/ログイン"
echo "  3. 「Add New Project」→ math-drill を選択"
echo "  4. Framework: Vite を選択"
echo "  5. 「Deploy」をクリック"
echo ""
echo "デプロイが完了すると、URLが発行されます。"
echo "そのURLを娘さんのスマホで開いて、"
echo "「ホーム画面に追加」すればアプリとして使えます！"
echo ""
