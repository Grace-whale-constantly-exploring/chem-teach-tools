# chem-teach-tools · 化学每周过关

高中化学教师用的移动端闯关工具（MVP）。

## 功能

- **教师端**：建班（6 位班级码 + 密码）、手动录题（填空/判断）、布置 3 关任务、进度看板。
- **学生端**：班级码 + 姓名进入、闯关地图、限时答题、自动判分、未过关重刷。
- **判分**：第一层归一化（全角/空格/下标/罗马数字/大小写/标点），`Fe3O4` 与 `Fe₃O₄` 都判对。

## 当前范围（MVP）

- 固定 3 关 × 每关 3 题；
- 每关限时由老师设置（默认 180 秒）；
- 不做 AI 生成、AI 兜底判分、选择题、积分/徽章。

## 开发

```sh
pnpm install
pnpm dev
```

## 构建

```sh
pnpm build
```

## 数据

MVP 先用浏览器 localStorage（同一设备演示）。Supabase 接入是下一步。

## 技术栈

React 18 + Vite 5 + TypeScript + Tailwind CSS 4 + Supabase（待接）+ Vercel（待部署）。
