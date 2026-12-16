import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Pure-math local geographic coordinate and spatial hash lab. Auto-detects Decimal Degrees, DMS, Base32 Geohashes (1–12 chars), and Google Plus Codes (Open Location Code), converts across WGS84, GCJ-02 (Amap/Tencent), and BD-09 (Baidu), explores 3×3 Geohash neighbor cells interactively, calculates Haversine distance/bearing/midpoint, and batch-exports CSV.',
    specs: [
      {
        label: 'Multi-Datum Coordinate Transform',
        value: 'Accurate local conversion between WGS84 (Decimal, DMS, DDM, GeoJSON), GCJ-02 (Krasovsky ellipsoid + iterative inverse), and BD-09',
      },
      {
        label: 'Geohash & Plus Code (OLC) Codecs',
        value: 'Encodes and decodes 1–12 char Base32 Geohashes with bounding box & cell dimensions, plus pure TypeScript 10/11-char Google Plus Codes',
      },
      {
        label: 'Interactive 3×3 Neighbor Explorer',
        value: 'Click any adjacent NW–SE Geohash tile to jump across cells and zoom precisions while inspecting live error margins',
      },
      {
        label: 'Distance, Bearing & Batch CSV',
        value: 'Computes Haversine distance (km/m/mi), 16-wind compass bearing, spherical midpoint, and bulk multi-line CSV conversion offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地数学驱动的地理坐标与空间网格转换实验室：自动识别十进制经纬度、度分秒 DMS、1–12 位 Geohash 与 Google Plus Code (OLC)，精准互转 WGS84、GCJ-02（高德/腾讯火星）与 BD-09（百度）坐标系，支持 3×3 邻格交互探索、球面距离/方位角/中点计算以及批量导出 CSV。',
    specs: [
      {
        label: 'WGS84 / GCJ-02 / BD-09 精准互转',
        value: '支持十进制度、DMS、DDM、GeoJSON Point 及高德/腾讯 GCJ-02（含迭代高精度逆变换）与百度 BD-09 坐标一键转换',
      },
      {
        label: 'Geohash 与 Plus Code 双向编解码',
        value: '纯前端实现 1–12 位 Base32 Geohash（含边界框与物理尺寸）以及 10/11 位 Open Location Code (Plus Code) 编码与解码',
      },
      {
        label: '3×3 Geohash 邻格交互漫游',
        value: '可视化展示 NW 至 SE 九宫格相邻编码，点击任意邻格即可原地跳转并自由缩放 1–12 级精度',
      },
      {
        label: '球面距离测算与批量 CSV 导出',
        value: '内置 Haversine 距离（km/m/mi）、16 方位角、球面中点计算以及多行坐标/Geohash 批量转 CSV 下载',
      },
    ],
  },
  ja: {
    summary:
      '完全ローカルの数理計算による地理座標・空間ハッシュ変換ラボ。10進度・DMS・1〜12桁 Base32 Geohash・Google Plus Code (OLC) を自動判別し、WGS84・GCJ-02（高徳/Tencent）・BD-09（百度）間を相互変換。3×3 隣接 Geohash グリッド探索、Haversine 距離／方位角／中点計算、一括 CSV 変換までブラウザ内で完結します。',
    specs: [
      {
        label: 'WGS84 / GCJ-02 / BD-09 測地系変換',
        value: 'WGS84（10進度・DMS・DDM・GeoJSON）、GCJ-02（クラソフスキー楕円体＋反復逆変換）、BD-09 を高精度に相互変換',
      },
      {
        label: 'Geohash ＆ Plus Code (OLC) コーデック',
        value: '1〜12桁 Base32 Geohash（境界ボックス・セル寸法付き）と 10/11桁 Open Location Code を純 TypeScript でエンコード／デコード',
      },
      {
        label: 'インタラクティブ 3×3 隣接グリッド',
        value: 'NW〜SE の隣接 Geohash セルをクリックして連続移動でき、桁数ズームと誤差範囲をリアルタイム確認可能',
      },
      {
        label: '距離・方位角計算＆一括 CSV 出力',
        value: 'Haversine 距離（km/m/mi）、16方位角、球面中点の算出に加え、複数行の座標・Geohash を一括 CSV 変換・保存',
      },
    ],
  },
}

export default guide
