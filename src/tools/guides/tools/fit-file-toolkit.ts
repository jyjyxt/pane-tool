import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'All-in-one browser-native toolkit for Garmin, Wahoo, COROS, Suunto, Polar, and Zwift .FIT (and Garmin .ZIP) activity files. Visualize GPS routes and synchronized telemetry charts, repair corrupted headers/CRCs, trim accidental car rides, scrub start/end privacy zones, cap power or HR spikes, stitch or merge dual-device streams, and export clean .FIT, .GPX, .TCX, .CSV, or .GeoJSON — 100% locally with zero uploads.',
    specs: [
      {
        label: '100% Local Privacy & Zero Uploads',
        value: 'All binary FIT parsing, CRC-16 repair, trimming, and re-encoding run in browser memory — home coordinates and health data never leave your device',
      },
      {
        label: 'Corrupt File Salvage & Rebuild',
        value: 'Recovers readable telemetry from battery-dead truncated files, fixes invalid CRC-16 checksums, and rebuilds spec-compliant lap/session/activity headers for Strava & Garmin Connect',
      },
      {
        label: 'Trim, Privacy Zones & Spike Cleaner',
        value: 'Cut forgotten post-ride car drives visually, mask GPS around start/end radii, cap extreme power/HR spikes, filter GPS teleport jumps, and shift timestamps or device identity',
      },
      {
        label: 'Multi-File Stitch, Dual-Device Merge & Export',
        value: 'Sequentially stitch split activities, fuse heart rate/power from a second device by timestamp, compare tracks side-by-side, and export .FIT, .GPX, .TCX, .CSV, or .GeoJSON',
      },
    ],
    steps: [
      'Drop one or more .FIT or Garmin .ZIP files (or load the Clean / Corrupted Ride demo to try repair and trimming immediately).',
      'Inspect the interactive GPS route map and synchronized Heart Rate / Power / Speed / Cadence / Elevation telemetry chart.',
      'Use Trim & Privacy to cut unwanted start/end segments or hide home coordinates, or use Repair, Clean & Meta to fix spikes, shift timestamps, or change sport/device.',
      'Load multiple .FIT files under Merge & Compare to stitch split recordings sequentially or merge sensor streams from two devices, then download clean .FIT, .GPX, .TCX, .CSV, or .GeoJSON.',
    ],
    faq: [
      {
        question: 'Can this repair a corrupted Garmin .FIT file that Strava or Garmin Connect refuses to upload?',
        answer: 'Yes. When a watch battery dies or crashes mid-activity, the file often ends abruptly with a wrong header data size, broken CRC-16, or missing session summary. The parser salvages every intact record message, and clicking Download .FIT rebuilds a clean, spec-compliant binary with valid CRC-16 and recalculated lap/session/activity summaries.',
      },
      {
        question: 'Can I upload a .ZIP file exported directly from Garmin Connect ("Export Original")?',
        answer: 'Yes. The toolkit includes a built-in client-side ZIP extractor using native browser decompression, so you can drop Garmin Connect .zip archives directly without unzipping them first.',
      },
      {
        question: 'How does Dual-Device Stream Merge work?',
        answer: 'Load your primary file (for example, GPS and power from a cycling computer) and add a second file (such as heart rate from a watch). Under Merge & Compare, choose Dual-Device Stream Merge, pick which channels to borrow, and the engine aligns timestamps within your chosen tolerance.',
      },
      {
        question: 'Are my GPS tracks or heart rate metrics uploaded to any server?',
        answer: 'No. File parsing, editing, and exporting happen 100% locally in your browser. Even the route map renders offline on a dark vector canvas by default — external network tiles are only fetched if you explicitly toggle OSM Map.',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 浏览器本地运行的 .FIT 运动数据文件全能工具箱，支持 Garmin 佳明、Wahoo、COROS 高驰、Suunto 颂拓、Polar、Zwift 等设备导出的 .FIT 及 .ZIP 文件。集轨迹地图、多维曲线联动、断电损坏修复、忘关表首尾裁剪、起终点隐私圈、功率/心率毛刺清洗、多文件拼接融合与多格式转换于一体，全程零上传。',
    specs: [
      {
        label: '100% 浏览器本地解析（零上传）',
        value: '全部二进制解析、CRC-16 校验重建与导出均在浏览器内存完成，家庭住址轨迹与心率数据绝不离开设备',
      },
      {
        label: '损坏 FIT 抢救与一键重建',
        value: '自动抢救中途断电/死机导致的截断记录，修复错误的文件头与 CRC-16，并重建合规 Lap/Session/Activity 供上传 Strava 与佳明',
      },
      {
        label: '可视化裁剪、隐私圈与毛刺清洗',
        value: '轻松切掉运动后忘关表开车片段，一键隐藏起点/终点指定半径 GPS，过滤 2000W+ 功率毛刺、心率尖峰与 GPS 飞点',
      },
      {
        label: '多文件拼接、双设备融合与多格式导出',
        value: '支持多段活动首尾拼接、按时间戳融合双设备心率/功率数据、多轨迹对比，并导出 .FIT / .GPX / .TCX / .CSV / .GeoJSON',
      },
    ],
    steps: [
      '拖入一个或多个 .FIT 或佳明导出的 .ZIP 文件（也可直接点击「加载故障示例」一键体验修复、去毛刺和裁剪开车尾部）。',
      '在顶部查看 GPS 轨迹地图（支持按速度/心率/功率/海拔着色）与联动遥测曲线图。',
      '按需进入「首尾裁剪与隐私区」切掉多余路段或隐藏家庭住址，或进入「修复清洗与改元信息」修复毛刺、平移时间、修改运动类型与设备厂商。',
      '如需合并断点记录或融合手表心率与码表功率，追加文件后在「多文件拼接与对比」选择模式，最后点击导出合规 .FIT / .GPX / .TCX / .CSV / .GeoJSON。',
    ],
    faq: [
      {
        question: '手表半路没电导致 FIT 文件损坏、Strava / 佳明拒收，能修好吗？',
        answer: '可以。半路断电或死机通常会造成文件尾部截断、CRC-16 校验失败或缺少 Session/Activity 总结消息。本工具会逐条抢救所有完整采样点，导出 .FIT 时自动重建合规的 14 字节文件头、分段/会话汇总和 CRC-16 校验和。',
      },
      {
        question: '佳明网页端「导出原始文件」下载的是 .ZIP，能直接拖进来吗？',
        answer: '支持。内置纯浏览器原生 ZIP 解压能力，直接把 .ZIP 拖入页面即可自动提取内部的 .FIT 文件。',
      },
      {
        question: '双设备数据融合（比如码表录功率 + 手表录心率）怎么用？',
        answer: '先加载主文件（例如码表记录），再点击「追加 .FIT 文件」导入手表记录，在「多文件拼接与对比」切换到「双设备通道融合」，勾选要从辅助文件提取的通道（如心率），工具会自动按时间戳对齐并合并。',
      },
      {
        question: '我的轨迹会不会被上传到服务器？',
        answer: '不会。文件解析、编辑与导出 100% 在本地内存运行；地图默认采用离线矢量网格渲染，只有当你手动打开「OSM 街道底图」开关时，浏览器才会按需加载公开地图瓦片，且原始轨迹始终不会上传。',
      },
    ],
  },
  ja: {
    summary:
      'Garmin・Wahoo・COROS・Suunto・Polar・Zwift などの .FIT（および Garmin .ZIP）ファイルをブラウザ内だけで解析・修復・編集・変換できるオールインワンツール。GPS ルート表示と連動グラフ、破損 CRC 修復、止め忘れ区間のトリミング、プライバシーゾーン、スパイク除去、複数ファイル結合に対応し、外部サーバーへの送信は一切ありません。',
    specs: [
      {
        label: '100% ローカル処理・アップロード不要',
        value: 'バイナリ解析から CRC-16 再計算・再エンコードまでブラウザ内で完結し、自宅周辺の GPS や心拍データを外部に送信しません',
      },
      {
        label: '破損 FIT のサルベージ＆再構築',
        value: 'バッテリー切れ等で途中切断されたファイルから有効レコードを救出し、Strava / Garmin Connect 準拠のヘッダと CRC-16 を再生成します',
      },
      {
        label: 'トリミング・プライバシー保護・スパイク除去',
        value: '止め忘れの車移動を視覚的にカットし、開始・終了付近の GPS マスクやパワー/心拍異常値キャップ、時刻シフト・機種変更に対応',
      },
      {
        label: '複数ファイル結合・デュアルデバイス統合＆多形式出力',
        value: '分割アクティビティの時系列結合、別デバイスの心拍/パワー統合、重ね合わせ比較を行い、FIT / GPX / TCX / CSV / GeoJSON へ書き出せます',
      },
    ],
    steps: [
      '.FIT または Garmin Connect の .ZIP ファイルをドロップ（またはサンプル／破損デモを読み込んで即座に試せます）。',
      'GPS ルートマップと心拍・パワー・速度・ケイデンス・標高の連動グラフを確認します。',
      '「トリミング＆プライバシー」で不要区間カットや自宅周辺の非表示設定を行い、「修復・補正・メタ情報」でスパイク除去や時刻・デバイス変更を行います。',
      '複数ファイルを追加して結合・比較した後、修復済み .FIT や .GPX / .TCX / .CSV / .GeoJSON をダウンロードします。',
    ],
    faq: [
      {
        question: 'Strava や Garmin Connect にアップロードできない破損 FIT ファイルを修復できますか？',
        answer: 'はい。途中切断や CRC 不整合、セッション要約欠落のあるファイルから読み取り可能な全レコードを救出し、.FIT 書き出し時に正常な 14 バイトヘッダ・要約メッセージ・CRC-16 を再生成します。',
      },
      {
        question: 'Garmin Connect から書き出した .ZIP ファイルのままドロップできますか？',
        answer: 'はい。ブラウザ標準の展開機能で .ZIP 内の .FIT ファイルをローカル自動抽出します。',
      },
      {
        question: 'サイコンの GPS/パワーと腕時計の心拍ファイルを統合できますか？',
        answer: 'はい。2 つのファイルを読み込み、「結合・比較」タブで「別デバイスデータ統合」を選択して取り込むチャンネル（心拍数など）を選ぶと、タイムスタンプ基準で自動統合されます。',
      },
      {
        question: 'ファイルや位置情報がサーバーに送信されることはありますか？',
        answer: '一切ありません。すべてブラウザ内のローカルメモリで処理されます。OSM 地図レイヤーをオンにした場合のみ地図タイルを取得しますが、軌跡データ自体は送信されません。',
      },
    ],
  },
}

export default guide
