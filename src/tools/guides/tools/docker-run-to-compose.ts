import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Bidirectional converter between `docker run` CLI commands and `docker-compose.yml` definitions. Supports ports, volumes, bind mounts, env vars, networks, resource limits, capabilities, and multi-service Compose files locally.',
    specs: [
      {
        label: 'Bidirectional',
        value: 'Convert docker run → docker-compose.yml and multi-service docker-compose.yml → docker run',
      },
      {
        label: 'Comprehensive Flags',
        value: 'Maps --name, -p, -v, --mount, -e, --env-file, --restart, --network, -w, -u, --memory, --cpus, --cap-add',
      },
      {
        label: 'Named Volumes',
        value: 'Automatically detects named volumes and external networks to generate clean top-level declarations',
      },
      {
        label: 'Built-in Templates',
        value: 'Includes ready-to-edit PostgreSQL 16, Nginx Proxy, and Redis Cache container presets',
      },
    ],
  },
  'zh-CN': {
    summary:
      '本地双向转换 `docker run` 命令行与 `docker-compose.yml` 编排文件。完整解析端口映射、数据卷、环境变量、网络、资源限制与权限参数，并支持多服务 Compose 一键反向导出命令行。',
    specs: [
      {
        label: '双向无损互转',
        value: '支持 docker run → docker-compose.yml 及多服务 Compose → 多行/单行 docker run 命令',
      },
      {
        label: '丰富参数覆盖',
        value: '覆盖 --name、-p、-v、--mount、-e、--env-file、--restart、--network、-w、-u、--memory、--cpus 等',
      },
      {
        label: '顶层声明推断',
        value: '自动识别命名卷（named volumes）与外部网络，生成规范的顶层 volumes/networks 块',
      },
      {
        label: '常用容器模板',
        value: '内置 PostgreSQL 16、Nginx 反向代理与 Redis 缓存样例，开箱即改',
      },
    ],
  },
  ja: {
    summary:
      '`docker run` コマンドと `docker-compose.yml` をブラウザ内で双方向変換。ポート・ボリューム・環境変数・ネットワーク・リソース制限・複数サービス定義にローカル対応します。',
    specs: [
      {
        label: '双方向変換',
        value: 'docker run → docker-compose.yml および複数サービスの Compose → docker run',
      },
      {
        label: '主要フラグ網羅',
        value: '--name, -p, -v, --mount, -e, --env-file, --restart, --network, --memory, --cpus 等',
      },
      {
        label: 'トップレベル自動生成',
        value: '名前付きボリュームや外部ネットワークを自動検出し YAML 末尾に追記',
      },
      {
        label: 'テンプレート内蔵',
        value: 'PostgreSQL 16・Nginx・Redis の定番構成をワンクリックで呼び出し可能',
      },
    ],
  },
}

export default guide
