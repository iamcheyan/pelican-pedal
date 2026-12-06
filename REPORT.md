# Pelican Pedal — 开发、测试与部署记录

日期：2026-12-06 ～ 2026-12-07
项目目录：`/Users/tetsuya/Development/pelican-pedal`

## 1. 创意与设计

- **游戏名**：Pelican Pedal（鹈鹕骑士 · 海滩骑行）
- **类型**：无尽横版骑行跑酷（endless runner）
- **核心循环**：骑行 → 吃鱼攒连击 → 跳跃/下蹲躲避障碍 → 速度递增 → 三命耗尽结算
- **障碍设计**：交通锥（地面）、螃蟹（缓慢逼近）、海鸥（高/低两种高度分别对应下蹲/跳跃）、油渍（减速不扣血，风险与压迫感替代直接伤害）
- **计分**：距离分 + 鱼 50×连击（上限×5）+ 稀有金菠萝 500
- **难度曲线**：速度 150→420 线性增长，障碍生成间隔从 1.4s 收窄至 0.55s
- **美术**：统一像素语言（3px 逻辑像素放大），字符画定义角色/道具，圆形/线条算法绘制车轮与车架；无 Emoji、无外部素材
- **音频**：Web Audio 方波/三角波合成 BGM 与全部音效，零音频文件

## 2. 开发过程

- 技术选型：原生 Canvas 2D + JS，零依赖零构建（GitHub Pages 直接托管静态文件）
- 完成顺序：sprites.js（素材工厂）→ audio.js（合成音效）→ game.js（主循环/物理/状态机）→ 页面样式
- **修复的 Bug**：
  1. `sprites.js` 中 `wheel`/`ctxFillCircle` 引用了未定义的 `ctx`（作用域错误）→ 改为显式传参
  2. 菜单界面 "TAP TO START" 与鹈鹕精灵重叠 → 下移提示文字位置
  3. 手机竖屏下画面被压缩成小窗 → 重写 resize 逻辑：竖屏按 `LOGICAL_H × (w/h) × 1.6` 扩展可视世界宽度（上限 640），仅在损失 <20% 时吸附整数缩放，画面充满手机宽度

## 3. 测试

### 3.1 单元测试（jsdom 无头，`test/game.test.js`）

21 项断言全部通过，连续 3 次运行结果一致（ALL TESTS PASSED）：

- 初始化 / 菜单状态 / 素材构建
- 开始游戏、3 条生命、分数累积
- 跳跃起跳与落地（y 坐标验证）
- 暂停冻结分数、恢复继续
- 碰撞扣血（3 次受伤 → game over，含无敌帧处理）
- 最高分 localStorage 持久化
- 重开重置（分数/生命/状态）
- **3000 帧（约 50 秒模拟）浸泡测试无崩溃**，结束时状态合法（gameover，因随机碰撞耗尽生命——恰好证明碰撞系统在工作）

### 3.2 浏览器端到端验证（Playwright + Chrome）

| 检查项 | 结果 |
|---|---|
| 桌面 1280×720 / 1440×900 菜单、游玩、暂停、结束界面渲染 | ✅ 截图确认 |
| 移动 390×844（DPR 3，触屏）竖屏布局 | ✅ 画面充满宽度，可正常游玩 |
| 键盘操作（空格跳跃、P 暂停） | ✅ |
| 触屏点击开始/跳跃 | ✅ |
| 浏览器控制台错误 | **0 个**（桌面 + 移动） |
| 失败请求 | 0 个 |

### 3.3 语法检查

`node --check` 全部通过（sprites.js / audio.js / game.js）。

## 4. 部署

**方案**：GitHub Pages + Cloudflare 代理 DNS（依据 `~/.env` 中已有凭据与既有 fudoki/trn 记录模式，零新增付费服务，不触碰任何现有记录）。

步骤：

1. 敏感信息扫描：`grep -riE 'api[_-]?key|token|secret|password'` 无命中（代码全部原创，无凭据）
2. 创建公开仓库 `iamcheyan/pelican-pedal` 并推送（经用户明确授权公开）
3. 启用 GitHub Pages（source: main 根目录），设置 custom domain `pelican.iamcheyan.com`
4. 按 `~/.env` 指引先做 Cloudflare 写权限验证：创建临时 TXT → 读回 → 删除 → 确认删除 ✅
5. 创建 DNS 记录：`pelican CNAME iamcheyan.github.io`（proxied=true，与 fudoki/trn 模式一致）；未修改任何现有记录
6. GitHub Pages 状态 `built`，CNAME 绑定生效

## 5. 生产验证

- `curl -I https://pelican.iamcheyan.com/` → **HTTP 200**，TLS 校验通过（ssl_verify_result=0，Cloudflare 边缘证书）
- 全部静态资源 200：index.html、style.css、sprites.js、audio.js、game.js、favicon.svg
- Playwright 访问生产 URL：
  - 桌面：HTTP 200，游戏进入 playing 状态，分数正常累积（score=37）
  - 移动：触屏点击后正常进入 playing
  - **控制台错误：无；失败请求：无**

## 6. 已知问题与未完成事项

- GitHub 账号级 Pages 证书处于 `bad_authz` 状态（账户既有问题，与本项目无关）；当前通过 Cloudflare 代理提供 HTTPS，不影响访问
- 海鸥"低空"判定高度（GROUND_Y-55）对跳跃时机的容错偏紧，手感可调
- 未做 PWA 离线支持（超出本期范围）
- 音效在 iOS Safari 需要首次触屏解锁（已通过 touchstart 中 `GameAudio.unlock()` 处理）