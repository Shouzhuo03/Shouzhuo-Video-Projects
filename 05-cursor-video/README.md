# 守拙鼠标动效源码

## 本地预览

使用 Node.js 22 或更新版本，在本目录运行

```sh
npm start
```

用 Chrome 或 Edge 打开终端显示的地址，点击「播放」。默认地址为 [本地预览](http://127.0.0.1:4173/)。无需联网或安装依赖。预览为无声动画，空格播放或暂停，左右方向键逐帧查看。

## 修改动画

在 [params.json](video/segments/seg01/params.json) 中修改 `welcomeText` 可更换问候语，`size` 控制开场光标大小，`holdFrames` 控制片尾停留帧数。保存后刷新页面。动画为 1440 × 1080，每秒 30 帧。

## 许可

本作品采用 [CC BY 4.0](LICENSE)，署名 **@守拙Shouzhuo**。

- [鼠标动效组件](video/shared/cursor/) 采用 [MIT 许可](video/shared/cursor/LICENSE.txt)。
- Video Sans 字体子集和开场字形轮廓来自 Adobe 思源黑体简体中文版 2.005，采用 [SIL OFL 1.1](video/assets/fonts/OFL.txt)。文案中新增的字由系统字体补充。
- 片尾 GitHub 标志来自 [Octicons](https://github.com/primer/octicons)，采用 [MIT 许可](video/shared/descent/Octicons-LICENSE.txt)。
