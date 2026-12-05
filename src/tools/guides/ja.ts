import type { GuideLocaleBundle } from './types'

export const JA_GUIDES: GuideLocaleBundle = {
  labels: {
    capabilitiesEyebrow: '仕様一覧',
    capabilitiesTitle: '主な機能',
    howToEyebrow: '使い方',
    howToTitle: '操作手順',
    categoryCapabilitiesEyebrow: 'カテゴリ概要',
    categoryCapabilitiesTitle: '対応機能まとめ',
    noteLabel: 'ヒント',
  },
  categories: {
    images: {
      summary:
        '圧縮・形式変換・リサイズ・トリミング・フィルター・透かし・Favicon作成・配色抽出・EXIF削除までを完結できる10種のブラウザ完結画像ツール。',
      specs: [
        { label: '対応形式', value: 'PNG, JPEG, WebP, AVIF, BMP, SVG, ICO' },
        { label: '処理エンジン', value: '100% ブラウザ Canvas / Web API' },
        { label: '出力品質', value: '元解像度対応・一括書き出し・透かしなし' },
        { label: 'プライバシー', value: 'サーバー送信ゼロ（端末内のみで処理）' },
      ],
    },
    videos: {
      summary:
        'WebCodecs ハードウェア支援と FFmpeg.wasm 自動フォールバックを組み合わせた、10種のローカル完結動画ツール群。',
      specs: [
        { label: '対応コンテナ', value: 'MP4, WebM, MOV, MKV, AVI, GIF および音声' },
        { label: 'デュアルエンジン', value: 'WebCodecs（Mediabunny）+ FFmpeg.wasm 自動切替' },
        { label: '対応ワークフロー', value: '変換・圧縮・切り出し・クロップ・連番ZIP・GIF・音声抽出' },
        { label: 'プライバシー', value: 'ブラウザ内完結・アップロード容量制限や待ち時間なし' },
      ],
    },
    crypto: {
      summary:
        'Web Crypto API ベースのローカル暗号・セキュリティツール。ハッシュ計算、UUID/NanoID、パスワード生成、JWT解析、HMAC署名に対応。',
      specs: [
        { label: 'アルゴリズム', value: 'MD5, SHA-1/256/384/512, HMAC, CSPRNG' },
        { label: 'ID 生成', value: 'UUID v4、時系列順 UUID v7、NanoID' },
        { label: 'トークン解析', value: 'JWT ヘッダー・ペイロード・有効期限確認' },
        { label: '安全性', value: '秘密鍵やトークンはブラウザメモリ外へ一切送信されません' },
      ],
    },
    encoders: {
      summary:
        'Base64・URL解析・BigInt任意進数変換・WCAGコントラスト比付きカラー変換を瞬時に実行できるエンコードツール集。',
      specs: [
        { label: 'エンコード', value: 'UTF-8 Base64, Base64URL, Data URI, URI 変換' },
        { label: '進数変換', value: 'BigInt 2/8/10/16進および2〜36進数' },
        { label: 'カラー', value: 'HEX, RGB, HSL, CMYK + WCAG AA/AAA 判定' },
        { label: '動作方式', value: 'ローカル即時計算・外部通信ゼロ' },
      ],
    },
    data: {
      summary:
        'JSON整形・検証、JSON/YAML/CSV相互変換、行単位・単語単位のテキスト/コード差分比較をローカルで安全に実行。',
      specs: [
        { label: '対応形式', value: 'JSON, YAML, CSV, テキスト・ソースコード' },
        { label: '整形機能', value: 'インデント整形・圧縮・キー並び替え・構文検証' },
        { label: '差分表示', value: '並列行比較およびインライン単語ハイライト' },
        { label: 'プライバシー', value: '本番設定やログも安全に貼り付け可能（送信ゼロ）' },
      ],
    },
    web: {
      summary:
        'Cron式の自然言語解説、HTTPステータス検索、Unix chmod権限計算、IPv4 CIDRサブネット計算をオフライン対応で提供。',
      specs: [
        { label: 'スケジュール', value: '5フィールド Cron 解析と次回実行時刻プレビュー' },
        { label: 'HTTP / Unix', value: 'RFC 1xx–5xx 検索と8進数/シンボル chmod' },
        { label: 'ネットワーク', value: 'IPv4/CIDR ネットワーク・ブロードキャスト・ホスト範囲' },
        { label: '動作方式', value: 'ローカル決定論計算・オフライン利用可' },
      ],
    },
    text: {
      summary:
        '正規表現のライブ検証、各種命名規則変換とUTF-8バイト数計測、URLスラッグ・ダミー文章生成を高速に実行。',
      specs: [
        { label: '正規表現', value: 'ライブハイライト・キャプチャグループ・置換プレビュー' },
        { label: 'ケース変換', value: 'camelCase, snake_case, kebab-case, PascalCase' },
        { label: '公開補助', value: 'SEO向け URL スラッグと段落ダミーテキスト生成' },
        { label: '動作方式', value: '入力と同時にローカルでリアルタイム更新' },
      ],
    },
    time: {
      summary:
        'Unixタイムスタンプの秒/ミリ秒/ISO 8601/ローカル時刻双方向変換と、ベクターSVG QRコード生成ツール。',
      specs: [
        { label: 'タイムスタンプ', value: 'Unix秒・ミリ秒・ISO 8601・UTC・ローカル時刻' },
        { label: 'QR書き出し', value: '劣化しない SVG および高解像度 PNG' },
        { label: '精度', value: 'リアルタイムクロック + 双方向即時変換' },
        { label: 'プライバシー', value: '追跡URLなしのローカル直接生成' },
      ],
    },
  },
  tools: {
    'image-compressor': {
      summary: 'PNG・JPEG・WebP画像を品質スライダーまたは目標KB自動調整でブラウザ内圧縮し、分割比較で確認できます。',
      specs: [
        { label: '対応形式', value: 'JPEG, WebP, PNG（削減率を即時表示）' },
        { label: '圧縮制御', value: '品質スライダー、目標KB自動調整、最大幅上限' },
        { label: '画質確認', value: 'ドラッグ式の圧縮前後スプリット比較' },
        { label: 'プライバシー', value: '100% ローカル Canvas 処理・送信ゼロ' },
      ],
      steps: [
        '画像をドロップ（またはサンプル読込）して元サイズを確認します。',
        '出力形式を選び、品質スライダーか目標KB上限を指定します。',
        '分割プレビューで画質を確認して圧縮ファイルを保存します。',
      ],
    },
    'image-converter': {
      summary: '画像およびSVGをPNG・JPEG・WebP・AVIF・BMP・マルチサイズICOへブラウザ内で一括変換します。',
      specs: [
        { label: '入力形式', value: 'PNG, JPEG, WebP, AVIF, GIF, BMP, SVG' },
        { label: '出力形式', value: 'PNG, JPEG, WebP, AVIF, BMP, マルチサイズ ICO' },
        { label: '一括処理', value: '複数ファイルを同じ設定でまとめて変換' },
        { label: 'プライバシー', value: 'ブラウザ内メモリで変換・サーバー送信ゼロ' },
      ],
      steps: [
        '1枚または複数の画像 / SVG ファイルをドロップします。',
        '出力形式・画質・透過画像の背景色を設定します。',
        'ローカル変換を実行し、個別または一括でダウンロードします。',
      ],
    },
    'image-resizer': {
      summary: 'ピクセル指定・倍率・SNSプリセットで画像をリサイズ。縦横比維持、カバー/コンテイン、ドット絵補間に対応。',
      specs: [
        { label: 'サイズ指定', value: 'ピクセル指定、％指定、OG/SNSプリセット' },
        { label: 'フィット方式', value: '比率固定、Cover/Contain、ドット絵モード' },
        { label: '出力形式', value: 'PNG, JPEG, WebP（リアルタイムサイズ表示）' },
        { label: 'プライバシー', value: '100% クライアント完結・送信ゼロ' },
      ],
      steps: [
        '画像を読み込み、SNSプリセットまたは希望の幅・高さを入力します。',
        '縦横比ロックやフィット方式、ドット絵モードを選択します。',
        'プレビューを確認して変換後の画像を保存します。',
      ],
    },
    'image-cropper': {
      summary: '比率固定・正確なピクセル座標指定・円形アバター切り抜きに対応したインタラクティブ画像トリミング。',
      specs: [
        { label: '比率プリセット', value: '自由, 1:1, 16:9, 4:3, 3:2, 9:16, 4:5' },
        { label: '位置調整', value: 'ドラッグ枠操作 + X/Y/幅/高さの数値指定' },
        { label: 'マスク', value: '矩形クロップまたは透過円形アバターPNG' },
        { label: 'プライバシー', value: 'Canvas上でローカル処理・送信ゼロ' },
      ],
      steps: [
        'トリミングしたい画像をキャンバスに読み込みます。',
        '比率プリセットまたは円形アバターモードを選び範囲を調整します。',
        '希望形式で切り抜き画像を保存します。',
      ],
    },
    'image-transform': {
      summary: '90°刻み・自由角度の回転、左右/上下反転、角丸加工、余白パディング追加をブラウザ内で完結。',
      specs: [
        { label: '向き調整', value: '90°回転、任意角度、左右反転・上下反転' },
        { label: '装飾加工', value: '角丸半径と周囲パディング幅の調整' },
        { label: '背景設定', value: '透過PNGまたは任意の単色背景' },
        { label: 'プライバシー', value: '100% ローカル描画・送信ゼロ' },
      ],
      steps: [
        '加工したい画像をドロップします。',
        '回転・反転・角丸・余白スライダーを調整しながらプレビューします。',
        'PNG / JPEG / WebP で書き出します。',
      ],
    },
    'image-filters': {
      summary: '明るさ・コントラスト・彩度・色相・セピア・ぼかし・周辺減光とワンクリックプリセットをリアルタイム適用。',
      specs: [
        { label: '色調補正', value: '明るさ、コントラスト、彩度、色相、ぼかし、セピア' },
        { label: 'エフェクト', value: 'モノクロ、階調反転、ビネット、プリセット' },
        { label: 'プレビュー', value: 'リアルタイム Canvas 反映・即時リセット対応' },
        { label: 'プライバシー', value: '100% ブラウザ処理・送信ゼロ' },
      ],
      steps: [
        '写真を読み込むかサンプル画像を開きます。',
        'プリセットを選択するか各スライダーで色味を微調整します。',
        '元解像度のまま補正済み画像をダウンロードします。',
      ],
    },
    'image-watermark': {
      summary: '文字やロゴの透かしを9点配置または斜め全面タイルで合成。透明度・角度・間隔を自在に制御できます。',
      specs: [
        { label: '透かし種別', value: 'テキストスタンプまたは透過PNG/SVGロゴ' },
        { label: '配置モード', value: '9点アンカー配置または全面斜めタイリング' },
        { label: '詳細調整', value: '不透明度、サイズ、角度、間隔、配色' },
        { label: 'プライバシー', value: '端末内で合成するため元画像は外部送信されません' },
      ],
      steps: [
        '透かしを入れたい元画像を読み込みます。',
        'テキストまたはロゴを設定し、配置・タイル・不透明度を調整します。',
        'プレビューを確認して透かし入り画像を保存します。',
      ],
    },
    'image-favicon': {
      summary: 'ロゴ・文字・絵文字からマルチサイズ favicon.ico と Apple/PWA アイコンおよび HTML タグを一括生成。',
      specs: [
        { label: '元データ', value: '画像/SVGアップロード、文字モノグラム、絵文字' },
        { label: '出力ファイル', value: 'マルチサイズ favicon.ico, 180px Apple Touch, PWA PNG' },
        { label: 'HTMLコード', value: 'コピー可能な <link> タグを自動生成' },
        { label: 'プライバシー', value: 'バイナリICO/PNGをローカル生成・送信ゼロ' },
      ],
      steps: [
        '正方形ロゴを読み込むか、文字/絵文字モードで配色と余白を設定します。',
        '16px〜512px の各サイズプレビューで視認性を確認します。',
        'favicon.ico と PNG を保存し、HTML タグをコピーします。',
      ],
    },
    'image-palette': {
      summary: '画像から主要カラーパレットを自動抽出し、任意のピクセル色も取得。CSS変数・Tailwind・JSON出力に対応。',
      specs: [
        { label: '抽出機能', value: '主要色クラスタリング + ピクセルスポイト' },
        { label: '色表記', value: '各スウォッチで HEX, RGB, HSL を表示' },
        { label: '書き出し', value: 'CSS カスタムプロパティ、Tailwind 設定、JSON' },
        { label: 'プライバシー', value: 'Canvas 上でローカル解析・送信ゼロ' },
      ],
      steps: [
        '画像またはサンプルアートをドロップします。',
        '任意のピクセルをクリックして色を取得するか抽出色数を調整します。',
        '個別コピーまたは CSS / Tailwind / JSON 形式で一括出力します。',
      ],
    },
    'image-metadata': {
      summary: '写真内のEXIFカメラ情報やGPS位置情報を解析し、メタデータを完全に削除した画像やBase64 Data URIを出力。',
      specs: [
        { label: '解析項目', value: 'カメラ機種、撮影設定、日時、GPS座標' },
        { label: 'プライバシー保護', value: 'EXIF/GPSを除去したクリーン画像を再書き出し' },
        { label: '開発者出力', value: 'Base64文字列、HTML <img>、CSS Data URI' },
        { label: 'プライバシー', value: '位置情報を含む原画はブラウザ外に出ません' },
      ],
      steps: [
        '写真をドロップするとEXIF・解像度・位置情報を即時解析します。',
        '検出されたタグ一覧または Base64 / Data URI を確認します。',
        'メタデータ除去済み画像を保存するか Data URI をコピーします。',
      ],
    },

    // Hall V — Videos
    'video-converter': {
      summary: 'MP4・WebM・MOV・MKVをWebCodecs高速処理とFFmpeg.wasm自動フォールバックでブラウザ内変換します。',
      specs: [
        { label: '対応コンテナ', value: 'MP4 (H.264/AAC), WebM (VP9/Opus), MOV, MKV' },
        { label: '変換モード', value: 'スマート変換（高速リマックス）または再エンコード' },
        { label: '処理エンジン', value: 'WebCodecs (Mediabunny) + FFmpeg.wasm フォールバック' },
        { label: 'プライバシー', value: '100% ブラウザ内完結・アップロード不要' },
      ],
      steps: [
        '動画ファイル（MP4/WebM/MOV/MKV/AVI）をドロップまたはサンプルを読み込みます。',
        '出力コンテナ・画質・FPS・スマート変換または再エンコードを選択します。',
        '変換を実行し、処理完了後にローカルから保存します。',
      ],
      note: 'コンテナ形式だけを変更したい場合（例：MOV/MKV → MP4）はスマート変換を選ぶと無劣化・超高速でリマックスされます。',
    },
    'video-compressor': {
      summary: '品質プリセットや目標MBからのビットレート自動逆算、解像度・FPS上限設定で動画容量をブラウザ内で削減します。',
      specs: [
        { label: 'ビットレート制御', value: '品質プリセットまたは目標MB自動計算' },
        { label: '解像度・FPS', value: '1080p/720p/480p/360p 上限および 30/24/15 FPS' },
        { label: '出力形式', value: 'MP4 (H.264) または軽量 WebM (VP9)・音声削除可' },
        { label: 'プライバシー', value: '100% ローカル圧縮・アップロード上限なし' },
      ],
      steps: [
        '動画をドロップして元サイズと推定ビットレートを確認します。',
        '圧縮レベルまたは目標ファイルサイズ（MB）と解像度/FPS上限を設定します。',
        '圧縮を実行し、削減率を確認して保存します。',
      ],
      note: '目標MBを入力すると再生時間から自動でビットレートを逆算するため、Discord・Slack・メール添付の容量制限に最適です。',
    },
    'video-to-frames': {
      summary: 'FPS間隔・総フレーム数・単一時点からPNG/JPEG/WebP静止画を抽出し、ワンクリックでZIP一括保存できます。',
      specs: [
        { label: '抽出モード', value: 'FPS間隔、指定枚数、単一フレームスナップショット' },
        { label: '画像形式', value: 'PNG, JPEG, WebP（品質調整対応）' },
        { label: '書き出し', value: '個別保存または全フレームZIPアーカイブ' },
        { label: 'プライバシー', value: 'WebCodecs/Canvasでローカル展開・送信ゼロ' },
      ],
      steps: [
        '動画を読み込み、必要に応じて開始・終了区間を指定します。',
        '抽出方式（FPS / 枚数 / 現在フレーム）と画像形式を選びます。',
        '抽出後にサムネイルを確認し、個別またはZIPで保存します。',
      ],
    },
    'video-to-gif': {
      summary: '動画の指定区間をカスタムFPS・幅・パレット色数で最適化されたループアニメーションGIFに変換します。',
      specs: [
        { label: '調整項目', value: '開始/終了トリム、FPS（5–24）、幅、パレット色数' },
        { label: '減色最適化', value: '適応パレット量子化で軽量なGIFを生成' },
        { label: 'エンジン', value: 'ローカル連番キャプチャ + GIFエンコーダ / FFmpeg' },
        { label: 'プライバシー', value: '100% クライアント処理・透かしなし・送信ゼロ' },
      ],
      steps: [
        '動画をドロップしてループさせたい短い区間を選択します。',
        'GIFの幅・FPS・色数を調整して滑らかさと容量のバランスを取ります。',
        '生成後にプレビューを確認してGIFを保存します。',
      ],
    },
    'video-trimmer': {
      summary: 'タイムラインスライダーとIN/OUT指定で動画を正確に切り出し。高速無劣化コピーとフレーム正確再エンコードに対応。',
      specs: [
        { label: 'タイムライン', value: '範囲スライダー + 再生ヘッドIN/OUTボタン' },
        { label: 'カット方式', value: '高速無劣化ストリームコピーまたはフレーム正確再エンコード' },
        { label: '出力形式', value: 'MP4, WebM, MOV, MKV（元品質を維持）' },
        { label: 'プライバシー', value: 'ブラウザ内完結・アップロード不要' },
      ],
      steps: [
        '動画を読み込み、プレビューで開始点と終了点を確認します。',
        'IN/OUT範囲を設定し、高速コピーかフレーム正確モードを選びます。',
        'トリミングを実行して切り出した動画を保存します。',
      ],
    },
    'video-resize-crop': {
      summary: '16:9・9:16・1:1・4:5などの縦横比にライブ確認しながらクロップし、4K・1080p・720pや任意サイズへ拡大縮小します。',
      specs: [
        { label: '縦横比', value: '元比率, 16:9, 9:16 (ショート), 1:1, 4:5, カスタム' },
        { label: '解像度', value: '4K, 1080p, 720p, 480p または任意ピクセル' },
        { label: 'プレビュー', value: 'エンコード前に構図を確認できるライブクロップ枠' },
        { label: 'プライバシー', value: '100% ローカル処理・送信ゼロ' },
      ],
      steps: [
        '動画をドロップしてライブフレーミング画面を開きます。',
        'アスペクト比と切り抜き位置、出力解像度を設定します。',
        'ローカル処理を実行して書き出します。',
      ],
    },
    'video-transform': {
      summary: '縦横がずれた動画を90°・180°・270°回転および左右・上下反転し、正しい向きで書き出します。',
      specs: [
        { label: '回転', value: '時計回り 90°, 180°, 270°（反時計回り 90°）' },
        { label: '反転', value: '左右反転・上下反転（組み合わせ可能）' },
        { label: '出力', value: '向きを固定した MP4 または WebM' },
        { label: 'プライバシー', value: 'ブラウザ内処理・送信ゼロ' },
      ],
      steps: [
        '向きを修正したい動画を読み込みます。',
        '回転・反転ボタンを組み合わせ、プレビューで向きを確認します。',
        '変換を実行して修正済み動画を保存します。',
      ],
    },
    'video-speed-mute': {
      summary: '0.25倍速スローから4倍速タイムラプスまで音声同期で速度変更、または音声トラックを完全削除します。',
      specs: [
        { label: '速度倍率', value: '0.25×, 0.5×, 0.75×, 1.25×, 1.5×, 2×, 4×' },
        { label: '音声処理', value: 'テンポ同期または音声トラック完全削除（ミュート）' },
        { label: '出力形式', value: '汎用性の高い MP4 / WebM' },
        { label: 'プライバシー', value: '100% ブラウザ処理・送信ゼロ' },
      ],
      steps: [
        '動画をワークスペースへドロップします。',
        '再生速度倍率と音声同期/ミュート設定を選択します。',
        'ローカル処理を実行して動画をダウンロードします。',
      ],
    },
    'video-to-audio': {
      summary: '動画ファイルから音声トラックをWAV・MP3・M4A（AAC）・OGG形式で抽出し、任意区間の切り出しにも対応します。',
      specs: [
        { label: '音声形式', value: '無劣化 WAV, MP3, M4A (AAC), OGG' },
        { label: '設定項目', value: 'ビットレート選択および開始/終了区間トリム' },
        { label: '試聴', value: '保存前にブラウザ内蔵プレーヤーで再生確認可能' },
        { label: 'プライバシー', value: 'ローカル分離・変換で送信ゼロ' },
      ],
      steps: [
        '音声を含む動画ファイルを読み込みます。',
        '出力音声形式・ビットレート・必要に応じた切り出し区間を選びます。',
        '抽出後に試聴して音声ファイルを保存します。',
      ],
    },
    'video-inspector': {
      summary: '動画のコーデック・ビットレート・FPS・色空間・音声ストリームを解析し、タイムスタンプ付きサムネイル一覧画像を生成します。',
      specs: [
        { label: 'ストリーム解析', value: 'コンテナ、長さ、総ビットレート、映像/音声コーデック、FPS' },
        { label: '詳細情報', value: '解像度、回転、色空間、チャンネル数、サンプルレート' },
        { label: 'コンタクトシート', value: '列×行を指定してタイムスタンプ付きグリッド画像を書き出し' },
        { label: 'プライバシー', value: 'ブラウザ内ローカル解析・送信ゼロ' },
      ],
      steps: [
        '動画ファイルをドロップするとコンテナとトラック詳細を即座に解析します。',
        'コーデック情報・WebCodecs対応状況・埋め込みタグを確認します。',
        '必要に応じてグリッド行列数を設定し、サムネイル一覧画像を生成・保存します。',
      ],
    },

    // Hall B — Crypto
    'hash-generator': {
      summary: 'MD5・SHA-1・SHA-256・SHA-384・SHA-512ダイジェストをHEX/Base64形式で同時にローカル計算します。',
      specs: [
        { label: 'アルゴリズム', value: 'MD5, SHA-1, SHA-256, SHA-384, SHA-512' },
        { label: '出力形式', value: '大文字/小文字 HEX および Base64' },
        { label: 'エンジン', value: 'ブラウザ標準 Web Crypto API (SubtleCrypto)' },
        { label: 'プライバシー', value: '入力文字列はローカルメモリ内のみでハッシュ化' },
      ],
      note: '改ざん検知には SHA-256 / SHA-512 を推奨します（MD5/SHA-1 はレガシー互換用途向け）。',
    },
    'uuid-generator': {
      summary: '暗号論的に安全なUUID v4、時系列ソート可能なUUID v7、NanoIDを単発または一括で生成します。',
      specs: [
        { label: 'ID種別', value: 'UUID v4、時系列順 UUID v7、NanoID' },
        { label: '一括生成', value: '1件〜複数件をワンクリック生成・一括コピー' },
        { label: '乱数源', value: 'crypto.getRandomValues() による暗号論的乱数' },
        { label: '書式調整', value: 'ハイフン有無・大文字化・長さ指定' },
      ],
      note: 'DB主キーには B-Tree インデックス効率の良い時系列順 UUID v7 が推奨されます。',
    },
    'password-generator': {
      summary: '高エントロピーなランダムパスワードと覚えやすいパスフレーズを、リアルタイムの強度計測付きで生成します。',
      specs: [
        { label: 'モード', value: 'ランダム文字パスワードおよび単語パスフレーズ' },
        { label: '文字制御', value: '長さ・文字種・紛らわしい文字の除外' },
        { label: '指標', value: 'シャノンエントロピー（bit）と強度判定' },
        { label: '安全性', value: 'ローカル CSPRNG 生成・保存や送信は一切なし' },
      ],
    },
    'jwt-decoder': {
      summary: 'JWTのHeader・Payload・Signatureを整形表示し、iat/expなどの有効期限ステータスを自動判定します。',
      specs: [
        { label: '解析内容', value: 'Header JSON、Payload クレーム、Base64URL 署名' },
        { label: '期限確認', value: 'exp/iat/nbf の日時変換と期限切れ判定' },
        { label: '互換性', value: 'HS256, RS256, ES256 など標準 RFC 7519 JWT' },
        { label: '安全性', value: 'トークンはローカルのみで解析・外部送信ゼロ' },
      ],
      note: 'ローカルでBase64URL内容をデコード表示します（秘密鍵やJWKSによる署名検証は行いません）。',
    },
    'hmac-generator': {
      summary: 'Webhook検証やAPI署名向けにHMAC-SHA256・SHA-512・SHA-1署名をブラウザ内で計算します。',
      specs: [
        { label: 'アルゴリズム', value: 'HMAC-SHA256, HMAC-SHA512, HMAC-SHA1' },
        { label: '出力形式', value: 'HEX および Base64 署名値' },
        { label: 'エンジン', value: 'ブラウザ標準 Web Crypto API' },
        { label: '安全性', value: 'シークレットキーはタブ外へ一切送信されません' },
      ],
      steps: [
        '署名対象のメッセージまたは Webhook ペイロードを入力します。',
        '秘密鍵を入力し、使用する HMAC アルゴリズムを選択します。',
        '算出された HEX / Base64 署名をコピーして検証に利用します。',
      ],
    },

    // Hall C — Encoders
    base64: {
      summary: 'UTF-8対応のBase64/Base64URL双方向変換に加え、ローカルファイルのData URI化にも対応します。',
      specs: [
        { label: '方式', value: '標準 Base64 および URL安全な Base64URL' },
        { label: '文字対応', value: '日本語・絵文字を含む UTF-8 フル対応' },
        { label: 'ファイル変換', value: 'ローカルファイルから Data URI を即時生成' },
        { label: 'プライバシー', value: '100% クライアント処理・送信ゼロ' },
      ],
      note: 'URLパラメータやJWT内で使う場合は + と / のエスケープを避けるため Base64URL を利用してください。',
    },
    'url-parser': {
      summary: 'URLの構成要素とクエリパラメータ一覧を分解表示し、encodeURI/encodeURIComponent変換も行えます。',
      specs: [
        { label: '分解項目', value: 'プロトコル、ホスト、ポート、パス、ハッシュ、クエリ表' },
        { label: 'エンコード', value: 'encodeURI / encodeURIComponent 双方向変換' },
        { label: '準拠', value: 'ブラウザ標準 URL / URLSearchParams API' },
        { label: 'プライバシー', value: '署名付きURLやトークン付きURLも安全に確認可能' },
      ],
    },
    'number-base': {
      summary: 'BigIntにより巨大な整数を2進・8進・10進・16進および任意の2〜36進数間でオーバーフローなく相互変換します。',
      specs: [
        { label: '対応進数', value: '2進・8進・10進・16進・カスタム2〜36進' },
        { label: '精度', value: 'JavaScript BigInt（53bit 制限なし）' },
        { label: '表示', value: '全進数リアルタイム連動 + ビット長表示' },
        { label: '動作', value: 'ローカル即時計算' },
      ],
    },
    'color-converter': {
      summary: 'HEX・RGB・HSL・CMYK間の相互変換とWCAG 2.1 AA/AAAコントラスト比のリアルタイム判定を行います。',
      specs: [
        { label: 'カラーモデル', value: 'HEX, RGB, HSL, CMYK + カラーピッカー' },
        { label: 'アクセシビリティ', value: 'WCAG AA/AAA 通常文字・大文字の即時判定' },
        { label: 'プレビュー', value: '文字色と背景色の視認性スウォッチ' },
        { label: '出力', value: 'CSS 記述をワンクリックコピー' },
      ],
      note: 'WCAG AA 基準では通常本文で 4.5:1 以上、大きな見出しやUI部品で 3.0:1 以上が必要です。',
    },

    // Hall D — Data
    'json-formatter': {
      summary: 'JSONの整形・圧縮・構文検証・キー並び替えをローカル実行し、バイト数やネスト深度も表示します。',
      specs: [
        { label: '操作', value: '整形（2/4スペース・Tab）、圧縮、キー昇順ソート' },
        { label: '検証', value: '構文エラー箇所を即時診断' },
        { label: '統計', value: 'バイト容量・キー数・最大ネスト深度' },
        { label: 'プライバシー', value: '100% ローカル処理・APIレスポンスも安心' },
      ],
    },
    'json-yaml-csv': {
      summary: 'JSON・YAML設定ファイル・CSV表データ間をブラウザ内で双方向変換します。',
      specs: [
        { label: '相互変換', value: 'JSON ↔ YAML ↔ CSV 双方向対応' },
        { label: '用途', value: 'K8s/CI YAML設定やスプレッドシートCSV整形' },
        { label: '検証', value: '変換前に構文エラーを即時表示' },
        { label: 'プライバシー', value: 'ローカル完結・外部送信ゼロ' },
      ],
      steps: [
        '変換元と変換先の形式（JSON / YAML / CSV）を選択します。',
        'データを貼り付けると自動で検証・変換されます。',
        '変換結果をコピーまたはファイル保存します。',
      ],
    },
    'text-diff': {
      summary: '2つのテキストやコードを並列比較し、行単位または単語単位の追加・削除をハイライト表示します。',
      specs: [
        { label: '比較粒度', value: '行単位 Diff およびインライン単語ハイライト' },
        { label: '集計', value: '追加・削除・変更なし行数の自動カウント' },
        { label: '用途', value: '設定差分確認、JSONパッチ、コード・文章レビュー' },
        { label: 'プライバシー', value: 'ローカル完結で機密コードも安全' },
      ],
      steps: [
        '左側に元のテキスト、右側に変更後のテキストを貼り付けます。',
        '行比較または単語比較モードを切り替えて差分を確認します。',
        'ハイライトされた追加・削除箇所をレビューします。',
      ],
    },

    // Hall E — Web
    'cron-explainer': {
      summary: '5フィールドのUnix Cron式をわかりやすい説明文に変換し、次回以降の実行予定日時をプレビューします。',
      specs: [
        { label: '書式', value: '標準 5フィールド Cron（分・時・日・月・曜日）' },
        { label: '演算子', value: '*, /, -, カンマ区切りリストに対応' },
        { label: 'プレビュー', value: '次回実行時刻リストおよび定番プリセット' },
        { label: '動作', value: 'ローカルタイムゾーン基準で即時計算' },
      ],
      note: '標準 Unix Cron（5項目）対応です。秒を含む6項目の Quartz 形式とは異なります。',
    },
    'http-status': {
      summary: 'HTTP 1xx〜5xxステータスコードのRFC上の意味とAPI実装上の使い分けを瞬時に検索できるリファレンスです。',
      specs: [
        { label: '収録範囲', value: '1xx 情報レスポンス 〜 5xx サーバーエラー' },
        { label: '検索', value: 'コード番号・名称・キーワードで即時絞り込み' },
        { label: '解説', value: '簡潔な RFC 仕様と実践的なトラブル対処指針' },
        { label: '動作', value: 'ローカルインデックスで遅延ゼロ' },
      ],
    },
    'chmod-calculator': {
      summary: 'Unixファイル権限の8進数（755/644等）、シンボル表記、実行可能なchmodコマンドをインタラクティブに算出します。',
      specs: [
        { label: '出力形式', value: '8進数（000–777）、シンボル表記、chmod CLIコマンド' },
        { label: '対象', value: '所有者 (u)、グループ (g)、その他 (o)' },
        { label: '操作', value: '読取(4)・書込(2)・実行(1)のチェックボックス連動' },
        { label: 'プリセット', value: '644, 755, 600, 700 をワンクリック選択' },
      ],
      note: '一般的な目安：通常ファイルは 644、ディレクトリや実行ファイルは 755、SSH秘密鍵は 600。',
    },
    'ipv4-subnet': {
      summary: 'IPv4/CIDRからネットワークアドレス・ブロードキャスト・サブネットマスク・利用可能ホスト範囲・2進表記を算出します。',
      specs: [
        { label: '入力', value: 'IPv4アドレス + CIDR プレフィックス（/0〜/32）' },
        { label: '算出項目', value: 'ネットワーク、ブロードキャスト、ホスト範囲・台数' },
        { label: 'ビット表示', value: 'サブネットマスク、ワイルドカード、32bit 2進表記' },
        { label: '動作', value: '正確なローカルビット演算' },
      ],
    },

    // Hall F — Text
    'regex-tester': {
      summary: 'JavaScript正規表現をマッチハイライト・キャプチャグループ表・フラグ切替・置換プレビュー付きで検証できます。',
      specs: [
        { label: 'フラグ', value: 'g（全体）, i（大小無視）, m（複数行）, s, u' },
        { label: '解析表示', value: 'インラインマッチ強調と番号付きキャプチャ一覧' },
        { label: '置換検証', value: '$1/$2 参照の置換結果をリアルタイム表示' },
        { label: '動作', value: '入力と同時にローカル評価・構文エラー検知' },
      ],
      steps: [
        '正規表現パターンを入力し、必要なフラグ（g, i, m, s, u）を設定します。',
        '対象テキストを貼り付け、ハイライト箇所とキャプチャ結果を確認します。',
        '必要に応じて置換テンプレートを入力して変換結果を検証します。',
      ],
    },
    'case-converter': {
      summary: 'camelCase・PascalCase・snake_case・kebab-caseなどの命名変換と同時に文字数・単語数・UTF-8バイト数を計測します。',
      specs: [
        { label: '対応形式', value: 'camelCase, PascalCase, snake_case, kebab-case, UPPER' },
        { label: '計測値', value: '文字数・単語数・行数・UTF-8 バイト長' },
        { label: '用途', value: '変数リファクタリング、APIキー・CSSクラス命名' },
        { label: '動作', value: 'ローカルリアルタイム変換・ワンクリックコピー' },
      ],
    },
    'slug-lorem': {
      summary: '見出しからSEO向けURLスラッグを生成し、デザイン検証用のダミー段落テキストも自在に出力できます。',
      specs: [
        { label: 'スラッグ化', value: '小文字正規化・区切り文字指定・記号整理' },
        { label: 'ダミー文章', value: '段落数・文数・語数をカスタマイズ生成' },
        { label: '用途', value: '記事パーマリンク、ルート名、UIモック作成' },
        { label: '動作', value: 'ローカル即時生成・外部API不要' },
      ],
    },

    // Hall G — Time
    timestamp: {
      summary: 'Unix秒（10桁）・ミリ秒（13桁）・ISO 8601・UTC・ローカル時刻を双方向で即座に変換します。',
      specs: [
        { label: '対応単位', value: 'Unix秒（10桁）およびミリ秒（13桁）' },
        { label: '出力形式', value: 'ISO 8601, RFC 2822, UTC, ブラウザ現地時刻' },
        { label: 'ライブ時計', value: '現在エポック秒をリアルタイム表示・即コピー' },
        { label: '動作', value: 'ローカル Date/Intl API による正確な変換' },
      ],
    },
    'qr-code': {
      summary: 'カスタム配色・余白・誤り訂正レベル対応の鮮明なベクターSVGおよびPNG QRコードをローカル生成します。',
      specs: [
        { label: '出力形式', value: '劣化しない SVG および高解像度 PNG' },
        { label: '誤り訂正', value: 'L (7%), M (15%), Q (25%), H (30%)' },
        { label: 'デザイン', value: '前景色・背景色・マージン・ピクセルサイズ調整' },
        { label: 'プライバシー', value: 'リダイレクトなしの直接ローカルエンコード' },
      ],
      steps: [
        'URL、Wi-Fi情報、または任意のテキストを入力します。',
        '誤り訂正レベル（印刷用途は M または Q 推奨）と配色・余白を調整します。',
        'SVG / PNG を保存するかインライン SVG コードをコピーします。',
      ],
    },
  },
}
