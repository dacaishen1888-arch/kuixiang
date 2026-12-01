# 揆象排盘

在浏览器里排盘。八字、紫微斗数、奇门遁甲、灵签、解梦、起名、合婚、黄历、户型、六爻、塔罗、太阳星座，都在本地推算。排盘数据不上传，不调用模型。账户、引介、象筹和献案是可选项，见 `docs/accounts.md`。

界面为简体中文。年柱以立春交接，月柱以节交接。夜子时默认日柱仍算当天。奇门用时家转盘、拆补定局，中宫寄坤。紫微按农历安星。八宅以坐山起卦。起名用康熙笔画（简体按对应繁体）和简化扶抑，分数可以逐项核对，不是断语。

## 在 Windows 上直接用

下载 `release/揆象排盘-windows.zip`，解压后：

1. 双击 `揆象.exe`。它只在本机打开一个页面，并唤起浏览器。
2. 若系统拦截 exe，改双击 `启动.bat`。这是用 Windows 自带的 PowerShell 做的同一件事，不用安装 Node。
3. 关掉黑色窗口，服务就停了。

命例只存在你的浏览器里，也可以在「命例」里导出档案。灵签、解梦、六爻、塔罗和星座都不上传。合婚用同一套八字比较两组出生时间。星座只取太阳星座。

## 在这台开发机上改代码

需要 Node.js 20 以上。

```bash
npm install
npm test
npm run dev
```

开发地址是 [http://127.0.0.1:47321](http://127.0.0.1:47321)。

校验用例：公历 1990-05-15 10:30，男，不开启真太阳时。四柱应为庚午、辛巳、庚辰、辛巳。紫微命宫戊子、破军、火六局。奇门为阳遁上元四局，旬首甲戌，旬空申酉，值符天芮，值使死门。

重新打包 Windows：

```bash
bash scripts/pack-windows.sh
```

## 发布到 Cloudflare Pages

网页版是纯静态站点，不使用 `揆象.exe`、`启动.bat` 或 `launcher/serve.ps1`。计算仍在浏览器里完成。

在 Cloudflare Pages 连接本仓库后，构建配置填：

| 设置 | 值 |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Build output directory | `dist` |
| 环境变量 | `NODE_VERSION` = `22` |

`NODE_VERSION` 写在 Pages 项目的环境变量里，不要写进仓库。本地验证用的是 Node.js 22。

产物在 `dist/`。站点放在域名根目录。页面地址是 `/bazi`、`/ziwei` 这样的路径；旧的 `/#bazi`、`/#zodiac` 打开后会换成对应路径。已知页面在构建时写成各自目录下的 `index.html`（说明页是预渲染正文，其余页面是首页同一份外壳）。打开 `/bazi` 会到 `/bazi/`。不要在 `public/_redirects` 里把这些地址改写到 `.html` 文件，Pages 会把这类改写收成另一个地址。没有列出的地址不会再整站回退，构建时会写出 `dist/404.html`，由 Pages 以 404 返回。`public/_headers` 带上安全和缓存头：带指纹的 `/assets/*` 长期缓存，页面本身不缓存。Windows 安装包里的程序名仍是 `揆象.exe`。安装包没有账户接口，账户页会显示服务未接通。

本地先构建再看产物：

```bash
npm test
npm run build
npx --yes serve dist -l 4173
```

## 计算来源

历法、节气、四柱、黄历宜忌用 [lunar-javascript](https://github.com/6tail/lunar-javascript)（MIT）。紫微用 [iztro](https://github.com/SylarLong/iztro)（MIT）。康熙笔画表来自 [kangxi-strokecount](https://github.com/breezyreeds/kangxi-strokecount)（MIT），简体经 OpenCC 对到繁体再取笔画。音律用 pinyin-pro（MIT）。字体是 Noto Sans SC / Noto Serif SC（OFL）。
