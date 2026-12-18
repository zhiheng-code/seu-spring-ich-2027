# 烟火年味 · 南北非遗云端微展厅 V2

东南大学新生学院 2027 寒假社会实践 · 数字展示组选拔微任务小样

## 文件结构

- `index.html` 包含一页式展陈、影片播放器与无障碍标记。
- `style.css` 定义宣纸、朱砂与暖铜配色，以及桌面、平板和手机布局。
- `app.js` 实现卷轴对比、图集筛选和灯箱、访谈切换与合成鼓点、影片章节联动、滚动进度及集章。
- `assets/` 包含展品配图、影片及其封面、标题和印章矢量图。标题和印章字形取自 Ma Shan Zheng，授权见 `assets/OFL-Ma-Shan-Zheng.txt`。

默认先展示年俗卷轴。自动示范只播放一次，不计入集章。开启系统减弱动态效果后，动效、视差与自定义指针均关闭。

网站使用相对路径。无需构建、外部字体、CDN 或前端框架。观展印记在本次页面浏览期间保留，刷新后重新计数。

## Windows 本地预览

双击 `index.html` 可以直接预览。建议通过本地 HTTP 服务器验收，运行以下 PowerShell 命令后打开 [本地展厅](http://127.0.0.1:8000/)。

```powershell
Set-Location -LiteralPath 'D:\虚拟C盘\东南大学\社会实践\cloud-exhibition'
python -m http.server 8000 --bind 127.0.0.1
```

如果使用 ZIP 副本，将第一行替换为解压后的 `cloud-exhibition` 路径。手机实机验收可在部署后的 HTTPS 链接上进行。

## 素材与视频

原始素材位于 `D:\虚拟C盘\东南大学\社会实践\素材包\素材包`，开发时保持只读。安塞腰鼓、手工饺子、团圆饭三张新照片的署名和许可证见下文。访谈逐字比对了 `访谈对话.txt`，两段分开呈现，每段的总字数包含标点、引号与署名。

影片及封面沿用 V1，未再次编码。已用便携版 FFmpeg 在约 00:01 截帧，输出 `assets/yingge-poster.jpg`。影片从约 15.1 MB 压缩至约 7.3 MB（7,284,659 字节），使用 1280×720、H.264 Main、`yuv420p`、AAC-LC 和 `+faststart`。原片为 852×480，720p 版本由原片缩放。播放器保留原生控件及内联播放标记，支持从章节跳转；若浏览器拦截播放，仍可点播放器的播放键。

## 补充配图来源

下列三张照片选自 Wikimedia Commons，均允许在履行署名和相同方式共享条件下商用。展示版经过缩放、暖色调整与 JPEG 优化，团圆饭另有裁切。各展示版照片沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans)。作者与授权可在页面底部查看，网站加载不依赖联网。

| 展品与本地文件 | 摄影 | 原作与下载链接 | 展示版 | 授权 |
| --- | --- | --- | --- | --- |
| 黄土腰鼓 · `assets/ansai-drums.jpg` | Fanghong | [Waist drums in Ansai.jpg](https://commons.wikimedia.org/wiki/File:Waist_drums_in_Ansai.jpg) · [原图](https://upload.wikimedia.org/wikipedia/commons/9/99/Waist_drums_in_Ansai.jpg) | 1280×960 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 团圆饺子 · `assets/handmade-jiaozi.jpg` | Emcc83 | [Jiaozi GS CN.jpg](https://commons.wikimedia.org/wiki/File:Jiaozi_GS_CN.jpg) · [原图](https://upload.wikimedia.org/wikipedia/commons/e/ed/Jiaozi_GS_CN.jpg) | 1920×1280 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 团圆丰筵 · `assets/reunion-feast.jpg` | Peachyeung316 | [A Simply CNY Dinner at Chinese New Year on home.jpg](https://commons.wikimedia.org/wiki/File:A_Simply_CNY_Dinner_at_Chinese_New_Year_on_home.jpg) · [原图](https://upload.wikimedia.org/wikipedia/commons/9/91/A_Simply_CNY_Dinner_at_Chinese_New_Year_on_home.jpg) | 1540×850 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

古庙灯阵继续使用团队原图 `assets/south-custom.jpg`。D 盘项目中 V1 的三张旧图均保留，V2 未引用它们。交付 ZIP 仅收录当前展陈所需素材。

## 部署

- **GitHub Pages**。将项目内文件上传到已有发布权限的仓库根目录，确保 `index.html` 与 `assets/` 同级。在 Settings → Pages 选择 Deploy from a branch，指定 `main` 和 `/ (root)`。
- **Vercel**。导入包含项目文件的仓库，设项目目录为 `index.html` 所在目录。Framework Preset 选择 Other，保持构建命令为空并使用仓库根目录作为输出，完成 Deploy。
- **Cloudflare Pages**。以包含 `index.html` 的目录作为静态输出目录，留空构建命令，也可在有发布权限的项目里直接上传静态目录。

部分配图来自团队提供的素材包，仅作内部选拔展示。公开发布前，请核对配图和影片的授权与可见范围。

## 验收记录

- Edge 在 1440、768、390 像素宽度下通过布局、按钮热区、四项集章和主要交互测试。390 像素使用触摸事件验证卷轴拖动与灯箱滑动。测试中无横向溢出和控制台报错。
- Windows WebKit 在 390 像素下通过布局、核心交互和视频章节测试。此测试运行环境未暴露 Web Audio API，已验证提示。合成鼓点在 Edge 实测通过。
- 微信和 QQ 内置浏览器未进行真机实测。建议用 HTTPS 链接检查内联播放、章节跳转和用户主动试音。
