# 每日九宫格 · Daily Todos 3×3

本项目的界面设计模仿了艺电（Electronic Arts，简称 EA）旗下游戏《The Sims FreePlay》的每日打卡界面。

每天从 12 个示例任务里选 9 项，组成一张九宫格。点一下格子就能标记完成，再点一下可以取消。横向、纵向或斜向连成三格时，页面会播放动画。

当天累计完成 9 项就算达成目标。填满一张九宫格后，可以再开一轮。页面会显示连续完成天数和最近 8 天的记录。

## 在电脑上运行

安装 [Node.js](https://nodejs.org/) 后，在终端运行以下命令。项目只用 Node.js 内置模块，无需安装其他依赖。

```sh
git clone https://github.com/JyiDeng/Daily-todos-3mult3.git
cd Daily-todos-3mult3
npm start
```

打开 [每日九宫格](http://127.0.0.1:5173)。服务会自动创建 `data/daily-records.json`，把打卡记录保存在本机。Git 默认忽略这个目录。

也可以直接打开 `index.html`，此时浏览器会在本地保存记录。两种方式各自保存进度。切换前请先导出记录，再到新页面导入。导入会替换现有记录。

## 自定义任务

打开 [src/tasks.js](src/tasks.js)，修改任务名称、图标和颜色。请保留至少 9 项，每项使用不同的标识符。已有任务改名时保留原标识符，方便页面识别之前的选择。这个文件会随 Git 提交，分享代码前请检查里面的个人内容。

## 背景音乐

如果想听背景音乐，把自己的音频放到项目根目录并命名为 `music.mp3`，然后在 `index.html` 的 `<audio>` 标签中添加 `src="./music.mp3"`。刷新后即可使用音乐按钮。
