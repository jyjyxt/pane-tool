import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Derive and verify password hashes locally using Web Crypto PBKDF2 (SHA-256 / SHA-512) and standard RFC 7914 Scrypt — output PHC format strings, benchmark computation time, evaluate OWASP strength, and decode Bcrypt/Argon2/Scrypt/PBKDF2 parameters.',
    specs: [
      {
        label: 'Native Web Crypto PBKDF2 & RFC 7914 Scrypt',
        value: 'Supports PBKDF2-HMAC-SHA256, PBKDF2-HMAC-SHA512, and pure-JS memory-hard Scrypt (N, r, p) completely offline',
      },
      {
        label: 'Standard PHC Format & Hex Output',
        value: 'Generates standard $pbkdf2-sha256$ and $scrypt$ strings alongside raw Hex derived keys and cryptographic random salts',
      },
      {
        label: 'Constant-Time Password Verifier',
        value: 'Verify candidate passwords against PHC PBKDF2 or Scrypt hashes using constant-time byte comparison',
      },
      {
        label: 'Universal Hash Parameter Inspector',
        value: 'Decodes cost, iterations, memory, and salt fields from PBKDF2, Scrypt, Bcrypt ($2a$/$2b$), and Argon2 strings',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地密码哈希派生与校验工具：基于原生 Web Crypto PBKDF2 (SHA-256/512) 与标准 RFC 7914 Scrypt 实现密码加盐派生、本地耗时与内存评估、OWASP 强度分级、恒定时间验证及 Bcrypt/Argon2/PHC 参数解析。',
    specs: [
      {
        label: 'PBKDF2 与标准 RFC 7914 Scrypt',
        value: '支持 PBKDF2-HMAC-SHA256/512 与内存困难型 Scrypt（可调 N/r/p 成本因子），零网络请求',
      },
      {
        label: '标准 PHC 格式与 Hex 密钥输出',
        value: '一键生成 16 字节加密安全随机盐，输出规范 $pbkdf2-sha256$ / $scrypt$ 串与原始 Hex',
      },
      {
        label: '恒定时间密码匹配验证',
        value: '支持将候选密码与存储的 PBKDF2 / Scrypt PHC 哈希串进行恒定时间安全校验',
      },
      {
        label: '多格式哈希参数解析器',
        value: '自动识别并拆解 PBKDF2、Scrypt、Bcrypt ($2a$/$2b$) 与 Argon2 哈希中的成本与盐值字段',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto PBKDF2（SHA-256/512）および標準 RFC 7914 Scrypt によるローカル完結パスワードハッシュ生成・検証ツール。PHC 形式出力、計算時間計測、OWASP 強度判定、Bcrypt/Argon2 パラメータ解析に対応します。',
    specs: [
      {
        label: 'PBKDF2 ＆ RFC 7914 Scrypt 完全実装',
        value: 'PBKDF2-HMAC-SHA256/512 とメモリハードな Scrypt (N, r, p) をブラウザ内で安全に計算',
      },
      {
        label: '標準 PHC 文字列＆Hex 出力',
        value: '暗号論的乱数ソルト生成に対応し、標準 PHC 形式と生の Hex 導出キーを同時出力',
      },
      {
        label: '定数時間パスワード照合',
        value: '保存された PBKDF2 / Scrypt ハッシュに対し、定数時間比較でパスワード一致を検証',
      },
      {
        label: 'PHC / Bcrypt / Argon2 パラメータ解析',
        value: 'Bcrypt ($2a$/$2b$) や Argon2id を含む各種ハッシュのコスト・ソルト構成を即時分解表示',
      },
    ],
  },
}

export default guide
