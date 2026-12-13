import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect and strip hidden AI image generation metadata 100% locally — decode Stable Diffusion (A1111/Forge), ComfyUI workflow JSON, and NovelAI prompts, seeds, samplers, and models directly from PNG tEXt/iTXt/zTXt chunks, or remove all metadata losslessly.',
    specs: [
      {
        label: 'Automatic1111, ComfyUI & NovelAI Support',
        value: 'Automatically separates Positive/Negative prompts, Steps, Sampler, CFG Scale, Seed, Model, and ComfyUI node JSON',
      },
      {
        label: 'Binary PNG Chunk Reader (tEXt / iTXt / zTXt)',
        value: 'Parses uncompressed and zlib-compressed PNG text chunks plus EXIF UserComment fallback directly in browser memory',
      },
      {
        label: 'Lossless Privacy Metadata Stripper',
        value: 'Strips tEXt, iTXt, zTXt, eXIf, and tIME chunks from PNGs without re-encoding image pixels (zero quality loss)',
      },
      {
        label: 'One-Click ComfyUI JSON & Sample PNG',
        value: 'Download extracted ComfyUI workflow JSON or generate a sample AI PNG locally to test inspection and stripping',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 AI 绘画图片提示词与工作流元数据解析/清除器：直读 PNG 二进制 tEXt/iTXt/zTXt 块，自动拆解 Stable Diffusion (A1111/Forge)、ComfyUI 节点 JSON 与 NovelAI 的正反向 Prompt、种子、采样器与模型，并支持零画质损失一键抹除元数据。',
    specs: [
      {
        label: '兼容 SD WebUI / ComfyUI / NovelAI',
        value: '自动提取正向/反向提示词、Steps、Sampler、CFG、Seed、Model 与完整 ComfyUI 节点 JSON',
      },
      {
        label: '二进制 PNG 数据块直读',
        value: '完整支持未压缩与 zlib 压缩的 tEXt / iTXt / zTXt 文本块，并兼容 JPEG/WebP EXIF 扫描',
      },
      {
        label: '无损画质一键清除隐私元数据',
        value: '直接剔除 PNG 内的文本与 EXIF 块而不重编码像素，零画质损失安全分享作品',
      },
      {
        label: '工作流 JSON 导出与内置示例图',
        value: '支持导出 ComfyUI workflow.json，内置一键生成含完整元数据的示例 AI 图片随时测试',
      },
    ],
  },
  ja: {
    summary:
      'Stable Diffusion (A1111/Forge)・ComfyUI・NovelAI で生成された PNG 画像の tEXt/iTXt/zTXt チャンクをローカル解析。プロンプト・シード・モデル・ComfyUI ワークフロー JSON の抽出と、無劣化メタデータ削除に対応します。',
    specs: [
      {
        label: 'A1111 / ComfyUI / NovelAI 自動判定',
        value: 'ポジティブ／ネガティブプロンプト、Steps、Sampler、CFG、Seed、Model と ComfyUI JSON を自動整理',
      },
      {
        label: 'PNG バイナリチャンク直接解析',
        value: '非圧縮・zlib 圧縮の tEXt / iTXt / zTXt および EXIF UserComment をブラウザ内で直接読み取り',
      },
      {
        label: '再圧縮なしの無劣化プライバシー削除',
        value: '画像ピクセルを再エンコードせず PNG テキスト／EXIF チャンクのみを安全に除去',
      },
      {
        label: 'ComfyUI JSON 保存＆サンプル PNG 生成',
        value: '抽出したワークフロー JSON のダウンロードや、テスト用サンプル AI PNG の即時生成に対応',
      },
    ],
  },
}

export default guide
