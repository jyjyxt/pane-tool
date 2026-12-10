const fs = require('node:fs')

const CURRENT_LINK = '/home/web/panetool/current'
const LOG_DIR = '/home/web/panetool/shared/logs'
const isProdLayout = fs.existsSync(CURRENT_LINK)
const appCwd = isProdLayout ? CURRENT_LINK : __dirname

if (isProdLayout) {
  fs.mkdirSync(LOG_DIR, { recursive: true })
}

module.exports = {
  apps: [
    {
      name: 'panetool',
      script: './server.mjs',
      cwd: appCwd,
      instances: 2,
      exec_mode: 'cluster',
      wait_ready: true,
      listen_timeout: 10000,
      kill_timeout: 10000,
      max_memory_restart: '512M',
      time: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      ...(isProdLayout
        ? {
            out_file: `${LOG_DIR}/panetool-out.log`,
            error_file: `${LOG_DIR}/panetool-error.log`,
          }
        : {}),
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 5541,
      },
    },
  ],
}
