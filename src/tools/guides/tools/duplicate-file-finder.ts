import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Scan entire local folders or hundreds of files in your browser to uncover byte-identical duplicates using fast size pre-grouping and Web Crypto SHA-256 hashing, then export CSV, JSON, or reviewable cleanup commands.',
    specs: [
      {
        label: 'Two-Pass Size + SHA-256 Engine',
        value: 'Groups files by exact byte size first and computes Web Crypto SHA-256 hashes only for matching size candidates',
      },
      {
        label: 'Folder & Multi-File Scanning',
        value: 'Select an entire directory tree or drag-and-drop batches of files with zero cloud uploads',
      },
      {
        label: 'Smart Auto-Keep Policies',
        value: 'Mark which copy to keep per group by shortest path, newest/oldest timestamp, or manual click',
      },
      {
        label: 'Reclaimable Space & Safe Reports',
        value: 'Calculates exact wasted storage and exports CSV/JSON audit logs plus interactive `rm -i` shell previews',
      },
    ],
  },
  'zh-CN': {
    summary:
      '拖入多个文件或直接选择本地整个文件夹，通过「精确字节体积预分组 + Web Crypto SHA-256 指纹校验」秒级揪出完全相同的重复副本，统计可释放空间并导出 CSV / JSON 或终端清理预览。',
    specs: [
      {
        label: '两阶段极速去重引擎',
        value: '先按精确文件字节数过滤候选文件，仅对同体积文件计算 SHA-256 哈希，海量文件也流畅响应',
      },
      {
        label: '整文件夹递归扫描零上传',
        value: '支持直接选取本地目录或多个文件，全程在浏览器内存内运行，隐私文件绝不离开本机',
      },
      {
        label: '一键保留策略与手动切换',
        value: '支持按最短路径、最新修改、最早修改自动标记保留项，也可逐组点击自定义保留哪一份',
      },
      {
        label: '空间浪费统计与安全导出',
        value: '精准汇总冗余副本数量与可释放容量，导出 CSV、JSON 报告及可供核对的 `rm -i` 命令清单',
      },
    ],
  },
  ja: {
    summary:
      'ローカルフォルダや大量ファイルをブラウザ内でスキャンし、サイズ事前グルーピングと Web Crypto SHA-256 ハッシュで完全一致の重複ファイルを高速検出。CSV / JSON レポートと削除コマンド例を出力します。',
    specs: [
      {
        label: 'サイズ一致＋SHA-256 の2段階高速判定',
        value: 'バイト数が一致する候補のみ SHA-256 を計算するため大量ファイルでも高速に動作',
      },
      {
        label: 'フォルダ単位スキャン＆完全オフライン',
        value: 'ディレクトリ丸ごと選択や複数ドロップに対応し、ファイル内容は一切外部送信されません',
      },
      {
        label: '自動保持ルール＆個別切替',
        value: '最短パス・最新・最古ルールで残すファイルを自動選択し、クリックで任意に変更可能',
      },
      {
        label: '削減容量集計＆レポート出力',
        value: '重複グループ数・削減可能容量を即時算出し、CSV / JSON および確認用 `rm -i` スクリプトを生成',
      },
    ],
  },
}

export default guide
