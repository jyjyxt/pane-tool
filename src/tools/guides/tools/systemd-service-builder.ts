import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate hardened Linux systemd .service and paired .timer unit files for Node.js, Go, Rust, Python FastAPI, background workers, and scheduled backups. Includes a live security sandbox score, cgroups v2 resource limits, best-practice audit warnings, and ready-to-run deploy/journalctl commands.',
    specs: [
      {
        label: '5 Production Stack Presets',
        value: 'Instant templates for Node.js API, Go/Rust static binary, Python FastAPI/Uvicorn, Nightly Backup + .timer, and sd_notify Queue Worker',
      },
      {
        label: 'Security Sandbox & Hardening Score',
        value: 'Toggle NoNewPrivileges, PrivateTmp, ProtectSystem=strict, ProtectHome, ProtectKernel*, RestrictSUIDSGID, and ReadWritePaths with a live 0–100 score',
      },
      {
        label: 'Paired .timer Cron Replacement',
        value: 'Builds matching OnCalendar timers with Persistent=true catch-up and RandomizedDelaySec jitter',
      },
      {
        label: 'Audit & Deploy Shell Snippet',
        value: 'Flags root execution or relative ExecStart paths and outputs copy-ready tee, systemd-analyze verify, systemctl enable --now, and journalctl commands',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化生成生产级 Linux systemd .service 与配套 .timer 定时单元：内置 Node.js、Go/Rust、Python FastAPI、定时备份与队列 Worker 模板，集成 cgroups 资源限额、安全沙箱加固评分、规范审计及一键部署与 journalctl 排查命令。',
    specs: [
      {
        label: '5 套高频生产技术栈模板',
        value: '一键加载 Node.js API、Go/Rust 二进制、Python FastAPI、数据库定时备份（含 .timer）与后台队列服务配置',
      },
      {
        label: '安全沙箱加固与实时评分',
        value: '可视化开关 NoNewPrivileges、PrivateTmp、ProtectSystem=strict、ProtectHome、内核保护与只读白名单路径',
      },
      {
        label: '配套 .timer 定时器（替代 Cron）',
        value: '自动生成 OnCalendar 日历触发规则、开机补跑（Persistent）与防雪崩随机延迟抖动',
      },
      {
        label: '配置审计与一键部署命令',
        value: '自动提示 root 权限或相对路径风险，同步输出 tee 写入、systemd-analyze verify、systemctl enable 与 journalctl 命令',
      },
    ],
  },
  ja: {
    summary:
      'Node.js・Go/Rust・Python FastAPI・定期バックアップ向けの堅牢な Linux systemd .service / .timer ユニットファイルを視覚的に生成。セキュリティサンドボックス評価、cgroups v2 リソース制限、設定監査、デプロイ＆journalctl コマンド出力を備えます。',
    specs: [
      {
        label: '5 種の本番スタックプリセット',
        value: 'Node.js API・Go/Rust バイナリ・Python FastAPI・夜間バックアップ（.timer 付）・キューワーカーを即ロード',
      },
      {
        label: 'サンドボックス強化＆セキュリティ評価',
        value: 'NoNewPrivileges・PrivateTmp・ProtectSystem=strict・ProtectHome・カーネル保護を切替えて 0〜100 評価を確認',
      },
      {
        label: 'cron 代替の連携 .timer 生成',
        value: 'OnCalendar プリセット・Persistent=true 補完実行・RandomizedDelaySec ジッター付きタイマーを自動出力',
      },
      {
        label: '設定監査＆そのまま使える投入コマンド',
        value: 'root 実行や相対パス指定を警告し、tee・systemd-analyze verify・systemctl・journalctl コマンドを即コピー可能',
      },
    ],
  },
}

export default guide
