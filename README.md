# Rehab Anatomy Studio（3D 人体解剖与运动康复工作台）

[![CI](https://github.com/HamsteRider-m/rehab-anatomy-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/HamsteRider-m/rehab-anatomy-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/Code-MIT-blue.svg)](LICENSE)
[![Models: CC BY-SA](https://img.shields.io/badge/3D%20Models-CC%20BY--SA-green.svg)](THIRD_PARTY_NOTICES.md)

开源 3D 人体解剖、运动解剖学、体态代偿分析与三维症状定位工作台（`TypeScript + React 19 + Vite + Three.js`），基于 100% 合法开源的 **BodyExplorer / BodyParts3D / Z-Anatomy**（467 块肌肉肌腱 + 201 块骨骼）构建，核心引擎完全解耦并支持嵌入任意康复学习站或运动科学 Web 应用。

## 界面预览

| 3D 和纸图鉴与胸大肌三束联动力学图 | 臀中肌物理分束与 3D/2D 联动 | 纠偏后动作矢量与 2D 同步 |
| :---: | :---: | :---: |
| ![和纸解剖图鉴总览](docs/images/atlas-overview.png) | ![臀中肌物理三束分色](docs/images/gluteus-medius-2d.png) | ![动作力学矢量与 2D 联动](docs/images/posture-3d-arrows.png) |

---

## 核心功能与架构收敛

本项目将多套 3D 解剖与症状定位原型收敛至单一真源仓库（`TypeScript + React 19 + Vite + Three.js`）：

| 能力模块 | 核心特性 | 落位路径 |
| :--- | :--- | :--- |
| **3D 解剖图谱引擎** | 灰色解剖基底 + 重点红 `#bb5d5d` + 关联蓝 `#5d7dbb` 三色视觉系统、467 肌肉 + 201 骨骼分层剥离、起止骨联动、词典/测验/离线笔记 | `src/modules/anatomy-engine/` + `src/components/InspectorPanel.tsx` |
| **全关节运动与体态代偿解剖** | 47 组全关节运动解剖、Three.js 程序化 3D 关节旋转/力矩矢量箭头、10 组体态失衡红蓝对照、8 组「理想募集 ↔ 代偿现场」一键对比、肌肉/症状双向反查 | `src/modules/anatomy-engine/data/` + `vectorArrows.ts` + `reverseLookup.ts` |
| **3D 表面症状定位与导出** | 3D 表面射线拾取标点（疼痛 / 弹响 / 紧绷 / 发麻）、FMA `conceptId` 坐标契约、体感位置与疑似结构分离、结构化 HPI 转译、PGHD Markdown 导出与非诊断免责边界 | `src/modules/anatomy-engine/symptomLocator.ts` + `src/components/KinesiologyPanels.tsx` |

---

## 快速开始（Clone 后一键启动）

前置依赖：**Node.js >= 20**（推荐 22/24/26）。开源双 GLB 模型（`anatomy.glb` 25 MB + `skeleton.glb` 9.8 MB）已随仓内置，无需额外下载即可离线运行。

```bash
git clone https://github.com/HamsteRider-m/rehab-anatomy-studio.git
cd rehab-anatomy-studio
cp .env.example .env.local   # 可选，全部配置均有安全默认值
npm ci
npm run dev
```

浏览器打开 **http://127.0.0.1:4173/** 即可使用（Windows 用户也可直接运行 `.\start-anatobase.ps1`）。

### 常用工程命令

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 启动本地热更新开发服务器 (`127.0.0.1:4173`) |
| `npm run lint` | ESLint 静态代码检查 |
| `npm run typecheck` | TypeScript 严格类型检查 (`tsc --noEmit`) |
| `npm test` | 运行 Vitest 单元测试（668 结构、47 动作、10 体态、8 代偿、症状定位与 PGHD 导出） |
| `npm run build` | 类型检查 + Vite 生产构建 |
| `npm run preview` | 启动生产构建本地预览 (`127.0.0.1:4173`) |

---

## 仓库目录结构

```text
rehab-anatomy-studio/
├── .github/
│   ├── ISSUE_TEMPLATE/         # 功能需求 / Bug / 解剖内容提案模板
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/ci.yml        # GitHub Actions CI (lint + typecheck + test + build)
├── docs/
│   ├── architecture.md         # 系统分层架构与 3D 渲染管线
│   ├── modules.md              # 六大模块职责与扩展方式
│   ├── integration-guide.md    # 多原型整合说明与并入「运动康复学习站」接入指南
│   └── adr/                    # 架构决策记录 (ADR-001 ~ ADR-003)
├── public/models/
│   ├── anatomy.glb             # BodyExplorer 开源肌肉/肌腱网格 (CC BY-SA，运行时过滤重复块并精拆 4 大核心肌群)
│   ├── skeleton.glb            # BodyExplorer 开源骨骼网格 (CC BY-SA)
│   └── sacrum_coccyx.glb       # BodyParts3D FJ6484 开源骶骨 (FMA16202) 与尾骨 (FMA20225) 补齐层 (CC BY-SA 2.1)
├── scripts/
│   └── build-sacrum-coccyx-glb.py # 可复现的开源骶尾骨 GLB 生成脚本
├── src/
│   ├── modules/anatomy-engine/ # 【核心可嵌入引擎】零外部应用耦合，直接导出供康复学习站复用
│   │   ├── index.ts            # 统一 Barrel 导出
│   │   ├── types.ts            # FMA conceptId / 动作 / 体态 / 代偿 / 矢量箭 / 分束类型契约
│   │   ├── catalog.ts          # 洁净解剖词典（0 重复块、按功能分束独立建档、含骶尾骨与同侧附着骨过滤）
│   │   ├── musclePartitioning.ts # 4 大核心肌群物理几何拆束 + 6 大整块肌群程序分区着色 + 8 色矿物色板
│   │   ├── vectorArrows.ts     # Three.js 哑光矿彩 3D 旋转弧箭与线性力矩矢量生成器
│   │   ├── reverseLookup.ts    # 左右侧保真的肌肉/骨骼/症状双向反查引擎
│   │   ├── symptomLocator.ts   # 3D 表面标点、HPI 转译与 PGHD Markdown 导出
│   │   ├── AnatomyViewport.tsx # 和纸 NPR 3D 视口（NoToneMapping、双阶哑光、三层暖墨描边、无 UV 纤维线）
│   │   └── data/               # motions.ts (47) / posturePatterns.ts (10) / compensationCases.ts (8) / schematics2d.ts (15)
│   ├── components/             # 精装书双栏外壳 UI（BiomechanicsSchematic2D / InspectorPanel / Sidebar / KinesiologyPanels）
│   ├── data/raw/               # BodyExplorer mesh_mapping.json & bone_mapping.json
│   └── styles/                 # AnatoBase 风格设计令牌 (tokens.css) 与布局样式 (app.css)
└── tests/                      # Vitest 单元测试
```

---

## 如何并入「运动康复学习站」

核心三维引擎已完整解耦在 `src/modules/anatomy-engine/`，不依赖顶层路由或全局状态：
1. 将 `src/modules/anatomy-engine/` 与 `public/models/` 接入宿主项目（或作为 workspace 包引入）。
2. 通过统一入口导入 `<AnatomyViewport />`、`ANATOMY_CATALOG`、`searchAllAnatomy`、`createSymptomPin` 等 API，并传入 `modelsBaseUrl` 即可挂载至任意学习页面或条目详情弹窗。
3. 详见 [docs/integration-guide.md](docs/integration-guide.md)。

---

## 开源许可、致谢与合规边界

- **代码许可**：本仓库自研代码采用 [MIT License](LICENSE)。
- **3D 解剖资产致谢与许可**：底层 3D 模型 100% 来自开源项目 [JohanBellander/BodyExplorer](https://github.com/JohanBellander/BodyExplorer)（MIT 代码打包管线），上游解剖网格与 FMA 本体源自 **DBCLS BodyParts3D**（CC BY-SA 2.1 Japan）与 **Z-Anatomy**（CC BY-SA 4.0），详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。再分发 `public/models/` 时须遵循 CC BY-SA 署名与相同方式共享要求。
- **洁净室边界**：严格遵循 Clean-Room 规范，不包含、不打包、不分发任何商业解剖或健身 App 的付费模型、贴图、视频或音频资产。
- **非医疗声明**：本工具仅用于人体解剖学习与个人体感位置整理，**不构成医疗诊断或临床处方**。
