# 揆象排盘

在自己的电脑上排盘。八字、紫微斗数、奇门遁甲、灵签、解梦、起名、合婚、黄历、户型、六爻、塔罗、太阳星座，全部本地计算。不联网，不登录，不调用模型。

界面为简体中文。年柱以立春交接，月柱以节交接。夜子时默认日柱仍算当天。奇门用时家转盘、拆补定局，中宫寄坤。紫微按农历安星。八宅以坐山起卦。起名用康熙笔画（简体按对应繁体）和简化扶抑，分数可以逐项核对，不是断语。

## 在 Windows 上直接用

下载 `release/揆象排盘-windows.zip`，解压后：

1. 双击 `揆象.exe`。它只在本机打开一个页面，并唤起浏览器。
2. 若系统拦截 exe，改双击 `启动.bat`。这是用 Windows 自带的 PowerShell 做的同一件事，不用安装 Node。
3. 关掉黑色窗口，服务就停了。

命例保存在浏览器本机存储里，也可以在「命例」里导出 JSON。灵签、解梦、六爻、塔罗和星座不上传任何资料。合婚用同一套八字比较两组出生时间。星座只取太阳星座。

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

## 计算来源

历法、节气、四柱、黄历宜忌用 [lunar-javascript](https://github.com/6tail/lunar-javascript)（MIT）。紫微用 [iztro](https://github.com/SylarLong/iztro)（MIT）。康熙笔画表来自 [kangxi-strokecount](https://github.com/breezyreeds/kangxi-strokecount)（MIT），简体经 OpenCC 对到繁体再取笔画。音律用 pinyin-pro（MIT）。字体是 Noto Sans SC / Noto Serif SC（OFL）。
