import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Calculates Unix file permission octals (e.g. 755, 644), symbolic rwx strings, and ready-to-run chmod CLI commands.",
    specs: [
      {
        label: "Formats",
        value: "Octal (000–777), symbolic (-rwxr-xr-x) & CLI command",
      },
      {
        label: "Scopes",
        value: "Owner (u), Group (g), and Public/Others (o)",
      },
      {
        label: "Matrix",
        value: "Interactive Read (4), Write (2), Execute (1) flags",
      },
      {
        label: "Presets",
        value: "Quick picks for 644, 755, 600 & 700",
      },
    ],
    note: "Common defaults: 644 for regular files, 755 for executables/directories, and 600 for private SSH keys.",
  },
  'zh-CN': {
    summary: "可视化计算 Unix 文件八进制权限（如 755/644）、符号权限串，并生成可直接执行的 chmod 命令。",
    specs: [
      {
        label: "权限表示",
        value: "八进制（000–777）、符号串（-rwxr-xr-x）与 CLI 命令",
      },
      {
        label: "作用范围",
        value: "所有者（u）、所属组（g）、其他用户（o）",
      },
      {
        label: "矩阵交互",
        value: "可视化勾选 读（4）/ 写（2）/ 执行（1）",
      },
      {
        label: "常用预设",
        value: "内置 644、755、600、700 一键切换",
      },
    ],
    note: "常见实践：普通文件用 644，目录与可执行脚本用 755，SSH 私钥务必设为 600。",
  },
  ja: {
    summary: "Unixファイル権限の8進数（755/644等）、シンボル表記、実行可能なchmodコマンドをインタラクティブに算出します。",
    specs: [
      {
        label: "出力形式",
        value: "8進数（000–777）、シンボル表記、chmod CLIコマンド",
      },
      {
        label: "対象",
        value: "所有者 (u)、グループ (g)、その他 (o)",
      },
      {
        label: "操作",
        value: "読取(4)・書込(2)・実行(1)のチェックボックス連動",
      },
      {
        label: "プリセット",
        value: "644, 755, 600, 700 をワンクリック選択",
      },
    ],
    note: "一般的な目安：通常ファイルは 644、ディレクトリや実行ファイルは 755、SSH秘密鍵は 600。",
  },
}

export default guide
