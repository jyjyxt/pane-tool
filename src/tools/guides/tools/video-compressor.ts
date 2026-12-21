import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Reduces video file size locally via quality presets, automatic Target MB bitrate calculation, resolution caps, and FPS limits.",
    "specs": [
      {
        "label": "Bitrate Control",
        "value": "Quality presets or Target MB auto-fit"
      },
      {
        "label": "Scale & FPS",
        "value": "Cap resolution (1080p/720p/480p/360p) & 30/24/15 FPS"
      },
      {
        "label": "Output",
        "value": "MP4 (H.264) or compact WebM (VP9), optional mute"
      },
      {
        "label": "Privacy",
        "value": "100% local encoding — no upload file size caps"
      }
    ],
    "steps": [
      "Drop a video to inspect original file size and estimated source bitrate.",
      "Select a compression level or enter a Target File Size (MB) plus optional resolution/FPS caps.",
      "Compress locally and download with before/after size savings."
    ],
    "note": "Entering a Target MB automatically computes target video bitrate from clip duration — ideal for Discord, Slack, or email limits.",
    "faq": [
      {
        "question": "How do I shrink a video under Discord (10 MB / 25 MB) or email size limits?",
        "answer": "Scale resolution down to 720p (or 480p for longer clips) first, then lower target bitrate or pick a stronger compression preset. Downscaling resolution saves far more MB with cleaner detail than crushing 4K at low bitrate."
      },
      {
        "question": "Are private screen recordings or family videos uploaded anywhere?",
        "answer": "Never. Compression runs 100% inside your browser via WebCodecs and FFmpeg.wasm—disconnect your Wi-Fi after loading the page and it still works."
      }
    ]
  },
  "zh-CN": {
    "summary": "在本地通过压缩档位、目标 MB 自动反算码率、分辨率上限和帧率上限显著缩小视频体积。",
    "specs": [
      {
        "label": "码率控制",
        "value": "画质档位预设或按目标 MB 自动反算码率"
      },
      {
        "label": "尺寸与帧率",
        "value": "支持 1080p/720p/480p/360p 及 30/24/15 FPS 上限"
      },
      {
        "label": "输出格式",
        "value": "MP4（H.264）或轻量 WebM（VP9），可选去音轨"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地压缩，不受服务器上传体积限制"
      }
    ],
    "steps": [
      "拖入视频查看原始体积与估算源码率。",
      "选择压缩档位，或直接填入「目标文件大小（MB）」并配合分辨率/帧率上限。",
      "点击开始压缩，完成后查看体积对比并下载成品。"
    ],
    "note": "填写目标 MB 会按视频时长自动反算视频码率，非常适合微信、Discord、Slack 或邮件附件的大小限制。",
    "faq": [
      {
        "question": "怎么把视频压到微信/邮件/Discord（10MB 或 25MB）限制以内？",
        "answer": "优先把分辨率降到 720p（较长视频可降到 480p），再调低码率或选更高压缩档位；直接降分辨率比死压 4K 码率画质更清晰、体积更小。"
      },
      {
        "question": "压缩私密录屏或家庭视频会上传到云端吗？",
        "answer": "绝对不会。全部压缩运算都在本地浏览器内通过 WebCodecs 与 FFmpeg.wasm 完成，页面加载后甚至断网也能正常压缩。"
      }
    ]
  },
  "ja": {
    "summary": "品質プリセットや目標MBからのビットレート自動逆算、解像度・FPS上限設定で動画容量をブラウザ内で削減します。",
    "specs": [
      {
        "label": "ビットレート制御",
        "value": "品質プリセットまたは目標MB自動計算"
      },
      {
        "label": "解像度・FPS",
        "value": "1080p/720p/480p/360p 上限および 30/24/15 FPS"
      },
      {
        "label": "出力形式",
        "value": "MP4 (H.264) または軽量 WebM (VP9)・音声削除可"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル圧縮・アップロード上限なし"
      }
    ],
    "steps": [
      "動画をドロップして元サイズと推定ビットレートを確認します。",
      "圧縮レベルまたは目標ファイルサイズ（MB）と解像度/FPS上限を設定します。",
      "圧縮を実行し、削減率を確認して保存します。"
    ],
    "note": "目標MBを入力すると再生時間から自動でビットレートを逆算するため、Discord・Slack・メール添付の容量制限に最適です。",
    "faq": [
      {
        "question": "Discord（10MB/25MB）やメール添付の上限以下に収めるコツは？",
        "answer": "まず解像度を 720p（長尺なら 480p）へ下げてからビットレートを調整してください。4K のまま低ビットレートにするより鮮明かつ軽量に仕上がります。"
      },
      {
        "question": "社外秘の画面録画やプライベート動画はアップロードされますか？",
        "answer": "いいえ。WebCodecs と FFmpeg.wasm により 100% ブラウザ内で圧縮されるため、サーバーへの送信は一切ありません。"
      }
    ]
  }
}

export default guide
