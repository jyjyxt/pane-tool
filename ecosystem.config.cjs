const fs = require('node:fs')

const CURRENT_LINK = '/home/web/panetool/current'
const appCwd = fs.existsSync(CURRENT_LINK) ? CURRENT_LINK : __dirname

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
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 5541,
      },
    },
  ],
}
