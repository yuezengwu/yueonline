# Ermine

[在线查看白鼬](https://yueonline.com/visuals/ermine)。开场五秒镜头从斜上方缓缓降低，白鼬每五秒跑完一轮。用鼠标或单指拖动，左右转向，上下调整俯角。松手后保留当前视角，白鼬继续奔跑。

空格暂停或继续，左右方向键逐帧查看，Home 回到开场。按 Tab 可聚焦返回主页的链接。系统启用减少动态效果时从静帧开始，轻点即可播放。缺少 WebGL 2 时显示静态封面。

Three.js 用高斯泼溅实时绘制雪地和脚印。`src/scene.ts` 用正交相机展示雪层、网格和白鼬。`src/ermine.png` 保存白鼬和投影的透明帧，`src/motion.json` 记录每帧的镜头、落点、头部轨迹和贴图位置。时间轴共 300 帧，最后一帧复用首帧的动作。

在网站根目录运行 `pnpm dev:ermine` 单独预览，或运行 `pnpm dev` 查看完整站点。站点运行时用 `pnpm test:ermine` 检查首页入口、首尾帧、鼠标和触屏拖动、播放和返回。使用其他本地端口时设置 `PREVIEW_URL`。构建产物由 `pnpm build:visuals` 写入 `public/visuals/ermine/`。

## 许可与来源

网页源码采用仓库的 [MIT 许可证](../../LICENSE)。[Three.js 许可说明](public/THIRD_PARTY_LICENSES.txt) 随构建产物分发。

白鼬图集、封面和动作轨迹基于 [@Birdse6dd 发布的视频](https://x.com/Birdse6dd/status/2134546986120409194) 制作。仓库不含原视频和音轨，源码许可不授予第三方素材的权利。
