import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Arrange front and back photos of ID cards, passports, or licenses at true 1:1 physical print scale on an A4 sheet (300 DPI) with customizable diagonal anti-theft watermarks and grayscale scan filters—100% offline inside browser memory.',
    specs: [
      {
        label: 'True 1:1 Physical Scale on A4',
        value: 'Supports ISO/IEC 7810 ID-1 cards (85.6 × 54 mm), passport bio pages (125 × 88 mm), and driver licenses at 300 DPI',
      },
      {
        label: 'Anti-Theft Tiled Watermark',
        value: 'Customize purpose-specific text, opacity, angle, font size, spacing, color, and card-only or full-page coverage',
      },
      {
        label: 'Photocopy & Scan Filters',
        value: 'Switch between original color, grayscale photocopy, and high-contrast B&W scan modes with 90° rotation per side',
      },
      {
        label: 'Zero-Upload PNG / PDF / Print',
        value: 'Export print-ready 300 DPI PNG, standard A4 PDF via pdf-lib, or print directly without uploading sensitive ID photos',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地内存将身份证、护照或驾驶证正反面按 1:1 真实物理尺寸排入标准 A4 纸（300 DPI），一键叠加斜向平铺防盗专用水印与黑白复印件滤镜，支持导出高清 PNG、标准 A4 PDF 或直接打印，零上传不留痕。',
    specs: [
      {
        label: '1:1 真实物理打印尺寸',
        value: '内置二代身份证/银行卡（85.6×54mm）、护照页（125×88mm）与驾照规格，严格按 300 DPI 映射 A4 纸尺寸',
      },
      {
        label: '防盗专用斜向平铺水印',
        value: '自定义“仅供办理 XX 业务使用”文字，自由调节透明度、角度、字号、间距与仅覆盖证件/整页覆盖范围',
      },
      {
        label: '黑白复印件与扫描增强',
        value: '支持原彩、黑白灰阶复印件与高对比度扫描三种色调，正反面支持独立 90° 旋转校正',
      },
      {
        label: '绝对零上传导出 PNG / PDF',
        value: '全程离线本地绘制，一键导出 300 DPI PNG、标准 A4 PDF 或调用浏览器直接 1:1 打印',
      },
    ],
  },
  ja: {
    summary:
      'マイナンバーカード・運転免許証・パスポートの表裏画像を A4 用紙（300 DPI）へ 1:1 実寸配置し、悪用防止の斜め透かしと白黒コピー風フィルターを完全オフラインで適用。PNG / A4 PDF 出力・直接印刷に対応します。',
    specs: [
      {
        label: 'A4 実寸（1:1）スケール配置',
        value: 'ID-1 規格（85.6 × 54 mm）・パスポート（125 × 88 mm）・許可証を 300 DPI で正確にレイアウト',
      },
      {
        label: '悪用防止ウォーターマーク',
        value: '「本人確認専用」などの定型文や任意テキストを角度・不透明度・間隔・適用範囲を指定して斜め配置',
      },
      {
        label: 'コピー色調＆個別回転',
        value: 'カラー・グレースケール・高コントラストスキャン風の切替と、表裏それぞれの 90° 回転に対応',
      },
      {
        label: '外部送信ゼロで PNG / PDF 出力',
        value: 'すべての処理をブラウザ内で完結し、300 DPI PNG・標準 A4 PDF 書き出しまたは直接印刷が可能',
      },
    ],
  },
}

export default guide
