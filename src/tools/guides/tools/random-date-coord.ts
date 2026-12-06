import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate random dates within custom ranges (with optional weekdays-only filtering and multiple formats) plus area-uniform spherical geographic coordinates with DMS, map links, and CSV export.',
    specs: [
      { label: 'Date Ranges', value: 'Output YYYY-MM-DD, ISO 8601 UTC, Unix seconds, or local strings' },
      { label: 'Weekday Filter', value: 'Optionally restrict dates to Monday–Friday and sort chronologically' },
      { label: 'Spherical Math', value: 'Uses asin(sin(lat)) sampling so global coordinates stay uniform across latitudes' },
      { label: 'Geo Presets', value: 'Global, East Asia, Europe, North America, Japan, or custom bounding box + OSM links' },
    ],
  },
  'zh-CN': {
    summary:
      '集随机日期时间与随机地理坐标于一体的采样工具：支持指定日期区间、仅工作日过滤与多格式输出，并采用球面面积均匀算法生成全球或区域经纬度及地图直达链接。',
    specs: [
      { label: '随机日期', value: '支持 YYYY-MM-DD、ISO 8601 UTC、Unix 时间戳与本地可读格式' },
      { label: '条件筛选', value: '可勾选仅限工作日（周一至周五）并按时间先后自动排序' },
      { label: '球面均匀', value: '经纬度采用球面正弦反演采样，避免高纬度极地扎堆偏差' },
      { label: '区域与导出', value: '内置全球、东亚、欧洲、北美、日本与自定义边界框，附地图链接与 CSV 导出' },
    ],
  },
  ja: {
    summary:
      '期間指定のランダム日時生成（平日限定・ソート対応）と、球面面積補正を用いた偏りのないランダム緯度経度生成を1つにまとめたデータサンプリングツールです。',
    specs: [
      { label: '日時出力', value: 'YYYY-MM-DD / ISO 8601 UTC / Unix 秒 / ローカル表記に対応' },
      { label: '平日フィルター', value: '月〜金の平日のみ抽出および時系列ソートを切り替え可能' },
      { label: '球面一様分布', value: 'arcsin 補正により高緯度へ偏らない正確な地球表面サンプリング' },
      { label: 'エリア・出力', value: '全世界・東アジア・欧州・北米・日本・カスタム範囲、地図リンク＆CSV出力' },
    ],
  },
}

export default guide
