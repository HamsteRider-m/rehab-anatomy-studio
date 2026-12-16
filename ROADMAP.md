# Roadmap

Aligned with GitHub Milestones and Issues in `HamsteRider-m/rehab-anatomy-studio`.

## v0.2.0 — P0 运动解剖深化 & 多原型统一整合 (Current Milestone)
- [x] **P1-4 模块解耦**：抽离 `src/modules/anatomy-engine/` 独立引擎与 FMA `conceptId` 数据契约
- [x] **P0-1 体态解剖对照**：10 组红（过紧）/蓝（薄弱）/琥珀（受压骨）3D 体态失衡图谱
- [x] **P0-2 3D 关节力矩矢量箭头**：程序化回旋弧箭与线性力矩箭
- [x] **P0-3 全关节动作解剖扩充 & 双向反查**：扩充至 47 组全关节运动 + 肌肉/症状双向反查
- [x] **P0-4 代偿解剖专题**：8 组「理想募集 ↔ 代偿抢工现场」一键切换对比
- [x] **多原型收敛**：整合 3D 表面标点/HPI 转译/PGHD 导出与交互式解剖定位板能力
- [x] **仓库规范与 CI**：README / LICENSE / ADRs / Vitest / ESLint / GitHub Actions CI

## v0.3.0 — P1 软组织骨连结层 & 运动康复学习站并入
- [ ] **P1-1 骨连结与软组织专题层**：基于开源 Z-Anatomy / BodyParts3D 提取腰椎间盘、髋臼盂唇、膝半月板与韧带子集（`joints.glb`）
- [ ] **P1-2 4 档深度逐层剥离 + 起止点 3D 拉力线**：在独显模式渲染起点→止点力学连线
- [ ] **P1-3 半透明皮肤触诊外壳层**：接入开源 CC0 半透明轮廓 `skin.glb` 辅助体表触诊
- [ ] **P1-5 嵌入「运动康复学习站」**：通过 `src/modules/anatomy-engine` 契约完成宿主挂载与双向跳转
- [ ] **P1-6 分性别参考图谱 (CCF Crosswalk)**：预留 `sexAtlas` 切换接口并接入女性开源参考模型映射

## v0.4.0 — P2 进阶扩展（按需排期）
- [ ] **P2-1 盆底肌 9 肌精细专层**
- [ ] **P2-2 症状时间轴纵向对比图 & JSON 备份导入 UI**
- [ ] **P2-3 AI-Native 前端工具桥接（AG-UI / Shared Frontend Tools）**
