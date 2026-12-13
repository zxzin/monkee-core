# Monkee Core

让 AI 助手用眼神、尾巴和动作回应你。一个原生 Web Component，内置 SVG 绘制和动画，可以离线运行，零运行时依赖。

[在线试玩](https://zxzin.github.io/monkee-core/) · [导演喊话](https://zxzin.github.io/monkee-core/#director) · [下载组件](https://github.com/zxzin/monkee-core/releases/latest/download/monkee.js) · [English](README.md)

<a href="https://zxzin.github.io/monkee-core/#director"><img src="director.gif" width="380" alt="Monkee 戴上香蕉胡子，用尾巴举起香蕉喇叭喊话，最后眯起眼睛笑"></a>

[**观看 26 秒实机短片**](https://zxzin.github.io/monkee-core/media/monkee-core.mp4) · 拉一拉尾巴，看看 12 种眼神，再看尾尖的进度数字变成对勾。

## 快速开始

把下载的 `monkee.js` 和你的 HTML 放在同一目录，在页面里加两行。

```html
<script src="./monkee.js"></script>
<monkee-character id="monkee" size="180" state="listening"></monkee-character>
```

打开项目中的 `index.html` 可以离线试玩，点击「嵌入代码」可以导出当前造型。打开 [最小示例](https://zxzin.github.io/monkee-core/example.html) 试试用真实的 HTML 标签让尾尖托着任务标记。模型、音频和任务进度由你的应用提供。

## 基础造型和导演道具

![平静表情与笑眼状态下的香蕉胡子](mustache.png)

圆脸、圆耳、豆豆眼、卷尾是基础造型。平时留出嘴部空白，笑时眼睛弯成月牙，腮红和耳朵稍后抬起。尾巴承担抓握和指向动作。

- 「香蕉胡子」是一撇平涂、无高光的黄色八字胡。中间饱满相连，两端向上回卷，棕色小尖和细斑点暗示香蕉。说话时胡尖随语调抬起，下缘随音量开合，中心保持相连，眼睛下方始终留白。
- 「香蕉喇叭」让尾尖握着把手。平时放在身侧，说话时举到嘴边。声线在喇叭就位后出现，音量控制长短和张角，音调控制方向。安静时声线收起。
- 「导演喊话」同时打开两件道具并进入说话状态。「强调一下」或点击喇叭触发一段重读动作，随后回到之前的状态。打开 `index.html#director` 可直接预览导演。开启系统减少动态时，页面用静态姿态显示喊话。
- 页面用内置节奏演示，无需麦克风。宿主可把语音时间轴上的音量和音调同步传给角色。声音由宿主播放。

```html
<script src="./dist/monkee.js"></script>
<monkee-character id="director" size="240" mustache megaphone state="speaking"></monkee-character>
```

```js
const director = document.querySelector('#director');
director.setLevel(0.82);
director.setPitch(0.45);
director.setLevel(null);
director.setPitch(null);
director.play('emphasize');
```

## 试试这些动作

- 移动鼠标，看眼睛先跟随，身体、耳朵和帽子依次跟上。分别戳左右耳朵，眨眼的方向会改变。
- 按住额头，松开后再快速点脸三次。拉住尾尖绕到另一侧再松手，尾巴会绕开脸并回弹。
- 点「表情」里的「笑眼」，或按住脸颊。眼睛会先眯成圆豆，再弯成月牙，耳朵和腮红稍晚跟上。松开后，笑容会停留片刻再舒展。
- 点「表情」，连续换两种眼形。点右下的速度数字可切到半速，观察两次变形如何衔接。
- 点「应用」中的「模拟一个任务」，留意数字和完成标记。它们是插在尾尖的普通 HTML 元素。
- 模拟语音用程序产生音量曲线，页面无需麦克风权限。组件不采集音频。

## 接进自己的页面

下面的例子使用同目录下的 `monkee.js`，你可以继续调整尺寸、配色和帽子。

```html
<script src="./monkee.js"></script>
<monkee-character id="mica" size="144" color="#42d9bc" hat="cap"></monkee-character>
```

以浏览器原生 Web Component 运行。组件使用透明 SVG 与 Shadow DOM。每页只加载一次脚本，可放多只角色。无需框架、外部图片或网络。服务端渲染项目应在浏览器加载脚本。TypeScript 项目可引入 `dist/monkee.d.ts` 获取标签与事件类型。

```js
const mica = document.querySelector('#mica');
mica.state = 'thinking';
mica.expression = 'suspect';
mica.expression = 'auto';        // 眼形交还给状态和手势
mica.state = 'success';
mica.play('jump');               // 动作结束后保持 success
mica.addEventListener('monkee-react', event => console.log(event.detail));
```

## 状态、眼形和输入

| 接口 | 值和作用 |
| --- | --- |
| state | idle、listening、thinking、speaking、working、success、error、sleeping |
| expression | auto、neutral、smile、wink、suspect、focus、surprise、squeeze、love、star、sad、sleep、dizzy |
| play(name, side) | 单次动作 emphasize、wink、wave、jump、nod、pet、tap、ear、wake、tug、hat、dizzy。side 取 −1 或 1，控制左右。stopAction() 结束单次动作 |
| mustache、megaphone | 独立布尔开关，默认关闭。用 HTML 属性启用，或用同名 JS 属性设置 true / false。可见的 tail 插槽内容优先使用尾尖 |
| color、hat | 六位十六进制色值。帽型支持 none、cap、beret、beanie、bucket、fedora。预览页选了其中五种 |
| size | 方形区域宽度，单位 CSS 像素，默认 180。也可通过 CSS 设置宽度或 --monkee-size |
| CSS 变量 `--monkee-blush` | 笑眼时的腮红颜色，默认 `#ff9697`。在组件上设置 `--monkee-blush: transparent` 可单独隐藏腮红 |
| temperament | curious、careful、playful 分别控制靠近时的倾斜、退缩和收势 |
| follow | local 默认仅响应局部指针，page 跟随所在网页指针，none 关闭自动追视 |
| lookAt(x, y) | 视口坐标，与 clientX 和 clientY 一致。lookAt(null) 释放目标 |
| setLevel(value) | 说话状态接收宿主提供的 0 到 1 音量。传 null 恢复模拟节奏 |
| setPitch(value) | 语调从低到高取 −1 到 1。传 null 恢复内置变化。声线颜色可用 CSS 变量 `--monkee-rays` 设置 |
| pause()、resume() | 暂停与继续。布尔属性 paused 同效 |
| HTML 属性 static、passive | static 固定代表帧并关闭交互。passive 保持动画，关闭角色自身的指针和键盘交互，适合放在按钮内 |
| HTML 属性 speed、seed | 动画倍速范围 0.2 到 2。seed 给每个实例设置固定的眨眼、呼吸时序 |
| monkee-react | 自定义事件，detail 包含 type、side、state。可监听 ear、pet、tailstart、tailend、dizzy 等 |
| monkee-change | 宿主设置状态或用户唤醒角色时发出，detail.state 是新状态 |

在角色上按回车挥尾，按空格起跳。可用 aria-label 设置可访问名称。关闭动效或开启系统减少动态后显示稳定姿态，切换 state 与 expression 仍可看到变化。

## 尾巴携带业务内容

```html
<monkee-character id="job" size="160" state="working" passive>
  <span slot="tail" style="padding:4px 8px;border-radius:18px;background:#ffd358;color:#111">65%</span>
</monkee-character>
<script>
  const job = document.querySelector('#job');
  function finish() {
    job.state = 'success';
    job.querySelector('[slot="tail"]').textContent = '✓';
  }
</script>
```

插槽跟随尾尖，文字始终正向。用短标签或小图标并在外围预留运动空间，父容器裁切会截断尾尖。页面中的任务耗时和进度为模拟数据，产品接入时由宿主提供真实事件。

## 源码与复验

- `src/character.ts` 管理 Web Component、手势、焦点、视口可见性和共享动画时钟。
- `src/eyes.ts` 用 48 个轮廓点描述每只眼睛。睁眼与笑眼间按闭合程度调整眼高、弧度和眼尾，其他表情从当前可见轮廓继续过渡。
- `src/motion.ts` 合并业务状态、输入与临时动作。`src/art.ts` 负责渲染、配饰回弹与尾尖投影。
- `src/voice.ts` 控制音节和重读节奏。`src/props.ts` 统一绘制香蕉胡子、喇叭和声线，按嘴部坐标计算尾尖握点。
- `src/tail-spring.ts` 处理抓取、避让、回弹和中途再次抓取。
- `src/base` 定义角色与帽子的轮廓、视线跟随和尾巴曲线。

直接使用成品只需浏览器。源码构建需要支持 TypeScript 类型擦除的 Node.js 22.18+，浏览器测试使用 Chromium，会生成本地截图和 JSON 结果。

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

## 参与开发与许可

欢迎用中文或英文提交 [Issue](https://github.com/zxzin/monkee-core/issues) 或贡献新的动作、表情和道具。请先看 [贡献指南](CONTRIBUTING.md)，修改源文件后一起提交重新构建的 HTML、脚本和类型声明。

Monkee Core 由 [zxzin](https://github.com/zxzin) 创建，角色源自 Monkee Club。动效设计参考了 Grok Bot 和 [blessonism 的角色动画研究](https://github.com/blessonism/grok-icon-study) 中的状态切换与弹簧思路。角色轮廓、眼形和动作由 Monkee 自己的代码绘制。

软件代码以 [MIT 许可](LICENSE) 开源。个人和商业应用都可以接入。角色展示、官方品牌和周边使用范围见 [角色与品牌说明](BRAND.md)。
