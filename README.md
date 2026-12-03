# digitpad

基于 Vue 3、TypeScript 与 TensorFlow.js 的纯浏览器手写数字（0–9）实时识别画板，面向本地 ML 演示与预处理可视化。

## 快速开始

```bash
pnpm install
pnpm dev
```

生产构建与静态预览：

```bash
pnpm build
pnpm preview
```

## 目录与用法

| 模块 / 路径 | 说明 |
| :--- | :--- |
| `src/core/stroke.ts` | Pointer Events 笔画采样、二次贝塞尔平滑与实时包围盒计算 |
| `src/core/preprocess.ts` | 包围盒裁剪 → `20×20` 等比缩放 → 灰度质心居中至 `28×28` |
| `src/ml/recognizer.ts` | `@tensorflow/tfjs@4.22.0` GraphModel 加载、预热、张量回收与节流调度 |
| `src/components/` | 画板、主预测卡、`28×28` 模型视角预览、十档概率条与浅/深色顶栏 |
| `public/model/` | 本地 MNIST CNN 权重（`model.json` 6.8 KB + 分片 136 KB） |

## 配置与机制

| 项目 | 默认值 / 约定 | 说明 |
| :--- | :--- | :--- |
| 主题模式 | `light`（支持深色切换） | 状态保存于 `localStorage` 键 `digitpad-theme` |
| TF.js 运行时 | `4.22.0`（jsDelivr CDN） | 固定版本加载，仅在浏览器本地执行推理 |
| 模型输入 / 输出 | `[1, 28, 28, 1]` / `[1, 10]` | 若输出和偏离 `1` 超 `0.05`，自动补做 `softmax` |
| GitHub Pages | `.github/workflows/deploy.yml` | 推送 `main` 自动构建 `dist/` 发布 |

## 测试命令

```bash
pnpm typecheck && pnpm test && pnpm build
```

## 已知问题

- 首次加载需从 jsDelivr 拉取 `@tensorflow/tfjs@4.22.0`，离线或弱网环境下需待网络恢复后点状态胶囊重试。
- 当前默认模型仅针对单一位数（0–9）训练，多位数连写会整体居中识别。

## 致谢

本项目由 **gemini4hydrogenhigh** 重构（原名 `tegaki`）。

## License

[MIT](./LICENSE)
