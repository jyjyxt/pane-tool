import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compute 14 standard CRC and protocol checksums simultaneously in your browser — including CRC-8/MAXIM, CRC-16/MODBUS, CCITT-FALSE, XMODEM, CRC-32, CRC-32C, Adler-32, Fletcher-16, XOR BCC, and RFC 1071 — plus a Modbus RTU frame builder and custom 256-entry lookup table generator.',
    specs: [
      {
        label: '14 Standard CRCs & Protocol Checksums',
        value: 'Evaluates 10 classic CRC-8/16/32 variants plus Adler-32, Fletcher-16, NMEA XOR BCC, and IPv4/TCP RFC 1071 checksum in real time',
      },
      {
        label: 'Text, Raw Hex & Local File Inputs',
        value: 'Switch cleanly between UTF-8 text, raw hex byte streams (with spaces or 0x prefixes), and arbitrary local files — with built-in "123456789" spec verification',
      },
      {
        label: 'Modbus RTU Wire Frame Builder',
        value: 'Automatically appends the Little-Endian CRC-16/MODBUS low byte and high byte to construct copy-ready RS-485 transmission frames',
      },
      {
        label: 'Custom Polynomial & 256-Entry Table Export',
        value: 'Configure width (8/16/32), polynomial, Init, RefIn, RefOut, and XorOut to test custom protocols and export C, TypeScript, or Rust lookup tables',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向嵌入式、串口通信与底层协议开发的纯本地 CRC 与校验和计算实验室。实时同步输出 14 种工业标准算法（含 CRC-8/MAXIM、CRC-16/MODBUS、CCITT、CRC-32/32C、Adler-32、Fletcher-16 与 RFC 1071），内置 Modbus RTU 组帧器与自定义多项式 256 项查表代码生成。',
    specs: [
      {
        label: '14 种工业标准算法同屏计算',
        value: '涵盖 10 种主流 CRC-8 / 16 / 32 变体，以及 Adler-32、Fletcher-16、NMEA 异或 BCC 与 IPv4/TCP RFC 1071 校验和',
      },
      {
        label: '文本、Hex 字节流与本地文件三输入',
        value: '支持 UTF-8 文本、原始十六进制帧及本地文件校验，内置标准 "123456789" 向量 10/10 一键验证',
      },
      {
        label: 'Modbus RTU 完整发送帧拼接',
        value: '自动按 Modbus 规范将 CRC-16 低字节在前、高字节在后附加至报文末尾，方便串口调试工具直接发送',
      },
      {
        label: '自定义参数与 256 项查找表导出',
        value: '自由设定位宽、多项式、初始值、输入/输出反转与结果异或，实时生成 C / TypeScript / Rust 256 项查表代码',
      },
    ],
  },
  ja: {
    summary:
      'CRC-8/MAXIM・CRC-16/MODBUS・CCITT・XMODEM・CRC-32・CRC-32C・Adler-32・Fletcher-16・XOR BCC・RFC 1071 の 14 種のチェックサムをブラウザ内で一括計算。Modbus RTU フレーム生成と任意多項式の 256 要素テーブル出力にも対応します。',
    specs: [
      {
        label: '14 種の標準 CRC＆チェックサム一括算出',
        value: '組込み・通信規格でよく使われる CRC-8/16/32 の 10 種に加え、Adler-32・Fletcher-16・NMEA BCC・RFC 1071 を同時表示',
      },
      {
        label: 'テキスト・Hex・ローカルファイル入力',
        value: 'UTF-8・生 Hex バイト列・任意ローカルファイルを 100% ローカル処理し、"123456789" 標準ベクタ 10/10 検証を内蔵',
      },
      {
        label: 'Modbus RTU 送信フレーム自動組立',
        value: 'CRC-16/MODBUS をリトルエンディアン（下位→上位）で自動付与し、シリアル送信にそのままコピー可能',
      },
      {
        label: 'カスタム多項式＆256 要素テーブル生成',
        value: 'ビット幅・多項式・初期値・RefIn/RefOut・XorOut を自在に検証し、C / TypeScript / Rust 用の 256 要素ルックアップ表を書き出し',
      },
    ],
  },
}

export default guide
