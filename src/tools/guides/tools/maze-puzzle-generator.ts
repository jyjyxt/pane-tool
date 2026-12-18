import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate deterministic, playable, and print-ready Mazes and unique-solution 9×9 Sudoku puzzles completely locally in your browser. Switch between Rectangular and Circular Polar mazes powered by three true spanning-tree algorithms with a live BFS shortest-path solver, or play mathematically verified unique-solution Sudokus across four difficulty tiers with pencil notes, hints, and crisp vector SVG or high-res PNG exports.',
    specs: [
      {
        label: '3 True Maze Algorithms & 2 Geometries',
        value: "Carve Rectangular grids (8×8 to 36×36) or Circular Polar labyrinths (4–12 rings) using Recursive Backtracker (DFS), Randomized Prim's, or Randomized Kruskal's (Union-Find) from any reproducible seed",
      },
      {
        label: 'Playable Labyrinth & Live BFS Solver',
        value: 'Navigate from Start (S) to Exit (E) via Arrow keys / WASD, on-screen D-pad, or clicking adjacent open cells with breadcrumb tracking, step counter, live timer, dead-end stats, and toggleable BFS shortest-path overlay',
      },
      {
        label: 'Verified Unique-Solution 9×9 Sudoku',
        value: 'Bitmask MRV backtracking generates puzzles across Easy (~38), Medium (~31), Hard (~26), and Expert (~22 clues) with optional 180° rotational symmetry, real-time conflict detection, pencil notes, hints, progress checks, and 81-char string copy',
      },
      {
        label: 'Print-Ready SVG & High-Res PNG Sheets',
        value: 'Export clean black-and-white printable SVG vectors or high-resolution PNG sheets for either Puzzle Only or Side-by-Side Puzzle + Solution Key completely offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的迷宫与数独谜题生成工坊。迷宫模式支持矩形与圆形极坐标两种几何形态及三种经典生成树算法，内置 BFS 最短路径求解与键盘/点击即玩体验；数独模式内置位运算 MRV 唯一解验证引擎，覆盖四个难度与中心对称挖空，并支持导出打印级矢量 SVG 与高清 PNG 题卡。',
    specs: [
      {
        label: '3 种经典迷宫算法与双几何形态',
        value: '支持 8×8 至 36×36 矩形网格与 4–12 环圆形极坐标迷宫，内置递归回溯（DFS）、随机 Prim 与并查集随机 Kruskal 算法，同一随机种子可完全复现',
      },
      {
        label: '浏览器直接闯关与 BFS 最短路径',
        value: '支持方向键 / WASD、屏幕十字键或点击相邻通道从起点 (S) 走到出口 (E)，实时记录面包屑路径、步数、用时与死胡同数量，并可一键叠加 BFS 最优解',
      },
      {
        label: '真唯一解 9×9 数独交互棋盘',
        value: '基于位掩码 MRV 求解器严格校验唯一解，提供简单/中等/困难/专家四档难度与 180° 旋转对称开关，支持候选笔记、实时冲突高亮、提示、检查进度及 81 位字符串复制',
      },
      {
        label: '打印级黑白 SVG 与高清 PNG 导出',
        value: '支持自由切换「仅题目」或「左右对照（题目 + 答案）」排版，纯本地一键导出高清印刷级 SVG 矢量图与高分辨率 PNG 图片',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内だけで再現可能な迷路と唯一解保証の 9×9 数独を生成・プレイ・印刷書き出しできるローカルパズル工房です。3種の本格アルゴリズムと BFS 最短経路ソルバーを備えた長方形／円形迷路、さらに4段階の難易度と候補メモ機能を備えた数独を、オフラインで鮮明な SVG・高解像度 PNG として保存できます。',
    specs: [
      {
        label: '3種の迷路アルゴリズム＆2つの形状',
        value: '長方形グリッド（8×8〜36×36）と円形極座標迷路（4〜12リング）に対し、再帰バックトラッカー（DFS）・ランダム化プリム法・Union-Find クラスカル法をシード値付きで生成',
      },
      {
        label: 'そのまま遊べる迷路＆リアルタイム BFS 解析',
        value: '矢印キー / WASD・画面十字キー・隣接セルクリックでスタート (S) からゴール (E) へ移動でき、足跡表示・歩数・タイマー・行き止まり数・BFS 最短経路オーバーレイに対応',
      },
      {
        label: '唯一解検証済み 9×9 インタラクティブ数独',
        value: 'ビットマスク MRV ソルバーで唯一解を保証し、初級・中級・上級・達人の4難易度と 180° 点対称配置に対応。候補メモ、重複ハイライト、ヒント、進捗チェック、81文字コピーを搭載',
      },
      {
        label: '印刷向け SVG＆高解像度 PNG 書き出し',
        value: '「問題のみ」または「問題＋解答キー左右並び」を選択し、くっきりとしたモノクロ印刷仕様の SVG ベクターおよび高解像度 PNG を完全ローカルで書き出し可能',
      },
    ],
  },
}

export default guide
