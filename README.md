# Pelican Pedal · 鹈鹕骑士

一款复古像素风的海滩无尽骑行网页小游戏。骑上自行车的鹈鹕骑士沿着海岸线一路狂奔，吃鱼得分、躲避障碍、挑战最高分！

**在线游玩：https://pelican.iamcheyan.com/**

## 玩法

- **跳跃**：点击 / 空格 / ↑ / W —— 跳过交通锥、螃蟹和低空海鸥
- **下蹲 / 快速下落**：↓ / S / 触屏下滑 —— 躲过高飞的海鸥，空中加速落地
- **暂停**：P / Esc / 右上角 ⏸ 按钮
- **静音**：M / 右上角 ♪ 按钮

### 规则

| 元素 | 效果 |
|---|---|
| 🐟 小鱼 | +50 分 × 连击倍率（最高 ×5） |
| 🍍 金菠萝（稀有） | +500 分 |
| 交通锥 / 螃蟹 / 海鸥 | 碰撞 -1 生命（共 3 条命，受伤后短暂无敌） |
| 油渍 | 不扣血，但速度骤降、连击清零 |

- 速度随距离持续提升（150 → 420），障碍生成间隔随之缩短
- 连续吃鱼累积连击倍率，受伤清零
- 最高分保存在浏览器 localStorage

## 技术栈

- **纯原生前端**：HTML5 Canvas + 原生 JavaScript，零运行时依赖，无构建步骤
- **像素美术**：全部素材由代码程序化绘制（字符画映射 + 像素圆形/线条算法），启动时烘焙到离屏 Canvas 缓存，无任何图片素材、不用 Emoji
- **音效音乐**：Web Audio API 实时合成（芯片音乐风格 BGM + 全部音效），无音频文件
- **渲染**：480×270 逻辑分辨率，整数倍缩放保持像素锐利；竖屏手机自动扩展可视世界宽度（最高 640），避免画面过小
- **测试**：jsdom 无头单元测试（21 项）+ Playwright/Chrome 真实浏览器端到端验证（桌面 + 移动视口、控制台零错误）

## 项目结构

```
pelican-pedal/
├── index.html          # 入口页面
├── style.css           # 全屏画布样式
├── assets/favicon.svg  # 代码绘制的图标
├── src/
│   ├── sprites.js      # 像素素材工厂（鹈鹕骑行4帧动画、障碍物、收集品、装饰）
│   ├── audio.js        # Web Audio 合成音效与芯片音乐
│   └── game.js         # 游戏主循环、物理、碰撞、生成器、状态机、渲染
└── test/
    ├── game.test.js    # jsdom 单元测试（状态机/计分/碰撞/暂停/重开/3000帧浸泡）
    ├── screenshot.js   # 本地浏览器截图与控制台错误检查
    ├── mshot.js        # 移动端视口验证
    └── prod-check.js   # 生产环境端到端验证
```

## 运行

```bash
python3 -m http.server 8080   # 任意静态服务器
# 打开 http://localhost:8080

npm test                      # 单元测试（需要 npm install）
```

## 部署

GitHub Pages（仓库 `iamcheyan/pelican-pedal`）+ Cloudflare 代理 DNS：
`pelican.iamcheyan.com` CNAME → `iamcheyan.github.io`（proxied，HTTPS 由 Cloudflare 边缘证书提供）。

开发、测试与部署详细记录见 [REPORT.md](REPORT.md)。