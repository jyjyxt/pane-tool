import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-local .torrent file inspector and bidirectional Bencode ↔ JSON codec. Drop any .torrent file to compute exact BitTorrent v1 SHA-1 (Hex & Base32) and v2 SHA-256 InfoHashes directly over raw info dictionary bytes, generate magnet URIs, inspect tracker lists and file trees, or encode/decode Bencode.',
    specs: [
      {
        label: 'Exact Raw-Byte InfoHash Engine',
        value: 'Hashes the exact original Bencode byte slice of the info dictionary via Web Crypto to produce BitTorrent v1 SHA-1, Base32, and v2 SHA-256 hashes',
      },
      {
        label: 'One-Click Magnet URI Generator',
        value: 'Builds ready-to-copy magnet:?xt=urn:btih:... links complete with URL-encoded display name (dn) and tracker announce parameters (tr)',
      },
      {
        label: 'File Tree, Piece & Privacy Inspector',
        value: 'Lists single-file and multi-file paths with byte sizes, piece length/count, creation date, client info, and private (PT) flag',
      },
      {
        label: 'Bidirectional Bencode ↔ JSON Codec',
        value: 'Decode arbitrary Bencode dictionaries/lists/integers into readable JSON or re-encode canonical sorted-key Bencode binaries locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 .torrent 种子文件解析器与 Bencode ↔ JSON 双向编解码器：直接基于原始 info 字典字节切片计算精准 BitTorrent v1 (SHA-1 Hex/Base32) 与 v2 (SHA-256) InfoHash，一键生成 Magnet 磁力链接、查看内部文件树与 Tracker 列表，零文件上传。',
    specs: [
      {
        label: '原始字节级精准 InfoHash 计算',
        value: '不经过重编码失真，直接截取原始 .torrent 中 info 字典字节段调用 Web Crypto 计算 SHA-1 (Hex/Base32) 与 SHA-256',
      },
      {
        label: '一键生成完整 Magnet 磁力链接',
        value: '自动拼装 xt=urn:btih、名称 dn 与多组 Tracker tr 参数，支持一键复制使用',
      },
      {
        label: '文件树、分片与私有种子体检',
        value: '完整列出单文件/多文件目录树与体积、分片大小与总数、制作客户端、创建时间及私有 (PT) 标志',
      },
      {
        label: 'Bencode ↔ JSON 双向编解码',
        value: '支持将任意 Bencode 文本解码为易读 JSON，或将 JSON 按字典序规范重新编码为标准 Bencode 并下载',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結の .torrent ファイル解析＆双方向 Bencode ↔ JSON コーデック。生 info 辞書のバイト列から正確な BitTorrent v1 (SHA-1 Hex/Base32) および v2 (SHA-256) InfoHash とマグネット URI を算出し、ファイルツリーやトラッカー一覧を安全に検査できます。',
    specs: [
      {
        label: '生バイト列ベースの正確な InfoHash 算出',
        value: 'info 辞書の元バイト範囲を直接 Web Crypto でハッシュ化し、SHA-1 (Hex/Base32) と SHA-256 を誤差なく計算',
      },
      {
        label: 'マグネット URI ワンクリック生成',
        value: 'InfoHash・表示名 (dn)・トラッカー URL (tr) を含む magnet:? リンクを自動生成して即コピー可能',
      },
      {
        label: 'ファイルツリー・ピース・PT フラグ検査',
        value: '収録ファイル一覧と合計容量、ピース長／数、作成クライアント、作成日時、プライベート設定を一覧表示',
      },
      {
        label: '双方向 Bencode ↔ JSON 変換',
        value: '任意の Bencode を JSON にデコードしたり、キー昇順の正規 Bencode バイナリへ再エンコードして保存可能',
      },
    ],
  },
}

export default guide
