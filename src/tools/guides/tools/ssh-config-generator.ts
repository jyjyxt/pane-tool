import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual OpenSSH ~/.ssh/config builder for multi-host servers, bastion ProxyJump chains, GitHub/GitLab multi-key identities, and Local/Remote/SOCKS5 port forwarding—with downloadable config output and ready-to-run SSH commands.',
    specs: [
      {
        label: 'Bastion ProxyJump Topology',
        value: 'Chain private servers behind jump hosts with auto-suggested aliases from your host list',
      },
      {
        label: 'Port Forwarding & SOCKS5 Tunnels',
        value: 'Configure LocalForward (-L), RemoteForward (-R), and DynamicForward (-D) per host without memorizing flags',
      },
      {
        label: 'Multi-Account Git & Key Isolation',
        value: 'One-click GitHub identity preset with IdentityFile and IdentitiesOnly yes to avoid SSH key collisions',
      },
      {
        label: 'Safe Permissions & Direct Export',
        value: 'Download the generated config file directly alongside the exact chmod 600 ~/.ssh/config command',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化生成规范的 OpenSSH ~/.ssh/config 配置文件。轻松管理多台服务器别名、Bastion 跳板机 ProxyJump 链路、多账号 GitHub 密钥隔离、本地/动态 SOCKS5 端口转发与全局保活心跳。',
    specs: [
      {
        label: '跳板机 ProxyJump 可视化编排',
        value: '自动联想已定义的跳板机别名，免手写复杂 ProxyCommand，一条 ssh 命令直达内网主机',
      },
      {
        label: '端口转发与 SOCKS5 隧道',
        value: '支持为单台主机配置 LocalForward 数据库端口映射与 DynamicForward SOCKS5 代理隧道',
      },
      {
        label: '多密钥隔离与 Git 身份模板',
        value: '内置 GitHub 多账号密钥模板，默认勾选 IdentitiesOnly yes 防止 Too many authentication failures',
      },
      {
        label: '一键下载与权限修复命令',
        value: '直接导出 config 文件，并附带各主机快捷连接命令及 chmod 600 ~/.ssh/config 权限设置',
      },
    ],
  },
  ja: {
    summary:
      '複数サーバーのエイリアス・踏み台（ProxyJump）・GitHub マルチ鍵設定・ローカル/SOCKS5 ポートフォワーディングを視覚的に組み立て、正しい ~/.ssh/config を生成・ダウンロードできるツールです。',
    specs: [
      {
        label: '踏み台 ProxyJump チェーン',
        value: '登録済みホストのエイリアスを候補表示し、踏み台経由の内網サーバー接続を簡潔に記述',
      },
      {
        label: 'ポート転送＆SOCKS5 トンネル',
        value: 'LocalForward や DynamicForward を GUI 入力するだけで設定ブロックへ自動出力',
      },
      {
        label: '複数鍵の分離管理',
        value: 'IdentityFile と IdentitiesOnly yes により GitHub 仕事用・個人用の鍵衝突を防止',
      },
      {
        label: '設定ファイル保存＆コマンド出力',
        value: 'config ファイルの直接ダウンロードと chmod 600 権限設定コマンドを同時提供',
      },
    ],
  },
}

export default guide
