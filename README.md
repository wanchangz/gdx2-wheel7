# GDX2 七号轮 · 36 工位烘干转塔

A standalone, interactive exploded view of a 36-position drying turret. Built with Python, NumPy and Three.js. Both the source code and the 3D model are released under the [MIT License](LICENSE).

拖动滑杆，观察两片轮架如何夹住模盒。沿轴向看烙铁和电热管，沿径向看包体怎样坐进模盒。

**[下载完整 ZIP](https://github.com/wanchangz/gdx2-wheel7/archive/refs/heads/main.zip)**，解压后双击 [index.html](index.html) 即可离线操作。也可单独下载 [GLB 模型](assets/wheel7.glb)。

![七号轮分解视图，标出电热管、轮架、模盒和烙铁](docs/preview.png)

## 先看这三个位置

1. 选 **正视 → 合拢**，找到下方开口。点 **工位索引**，依次看 01、27 和 28。01 是进包位置，27 是出包位置，28 至 36 保留空模盒。
2. 选 **第 27 工位 → 单独查看**，旋转模型后拉动滑杆。包体、标记与拉线作为一组离开模盒。切换到第 28 工位可对照空模盒。
3. 点 **返回整体 → 侧视 → 展开**，查看轴向层次。点 **复位** 回到有四个标注的斜视图。

鼠标拖动或单指拖动旋转，滚轮或双指捏合缩放。点模型或右侧目录可以选择部件。按 Esc 退出选择。

## 读图范围

这份非官方教学模型只覆盖七号轮的转塔和加热组件。工位分布是一个静态示例，滑杆控制显示距离。模型没有实机标定，不提供检修步骤、制造尺寸、热分析或运行参数建议。

- **36 个工位，27 个包体**。正视图沿顺时针每步 10°。第 1 至第 27 工位相隔 26 步，两者中心的顺时针夹角是 260°。两片烙铁的设计覆盖各约 270°。
- **12 个来源编号，8 个目录项，161 个网格**。编号用于追溯原来的建模分组。一个网格可以包含多个实体，网格数不能用作采购数量。
- **范围外的结构**包括两边的交接叉、整机传动、轴承立柱与现场环境。紧固件只画出螺栓头。烙铁和支架均有简化。

| 编号 | 对象 | 可观察内容 |
| --- | --- | --- |
| E16、E17 | 主轴、轮毂、前后轮架 | 中心轴线与两片轮架的位置 |
| E18 | 36 个模盒 | 每个模盒独立点选，开口沿径向向外 |
| E19–E21 | 包体、标记、拉线 | 三层共用相同的位移 |
| E22 | 36 个螺栓头 | 每侧 18 个 |
| E23、E25 | 两片弧形烙铁 | 下方开口与两侧间距 |
| E24、E26 | 两组电热管 | 每侧两段带状电热管 |
| E27 | 电热支架 | 后方支承和跨过转塔的顶梁 |

## 从源码构建

只查看模型时可以跳过这一节。开发环境使用 Node.js 20 或更高版本。仓库已包含 [GLB 模型](assets/wheel7.glb) 和单文件网页。以下命令在项目根目录运行。

```sh
npm ci
npm run build
npm test
```

修改三维几何时还需要 Python 和 NumPy。本例在 Python 3.12、NumPy 1.26.4、Node.js 22 上测试过。

```sh
python -m pip install -r requirements.txt
python model/wheel7.py
npm run build
npm test
```

- [model/wheel7.py](model/wheel7.py) 按转塔局部坐标生成模型，Z 轴沿主轴，单位为米。[model/glb.py](model/glb.py) 将网格和部件编号写入 glTF 2.0 二进制文件。
- [src/motion.js](src/motion.js) 定义拆解位移。[src/viewer.js](src/viewer.js) 管理点选、相机和标注。[src/catalog.js](src/catalog.js) 提供部件说明。
- [build.mjs](build.mjs) 校验 GLB，并将模型、样式、脚本和第三方许可合并到 `index.html`。可把该文件单独复制到静态站点，或在本机离线打开。
- [tests/view.test.mjs](tests/view.test.mjs) 用 Three.js 的 GLTFLoader 加载模型，检查材质、网格边界和工位信息。测试还覆盖分组、包面层同步、三处几何配合、相邻模盒和 101 档滑杆位置的中截面检查。浏览器交互和所有部件的完整三维退出路径仍需单独验证。

## 对照几何

运行 `python model/wheel7.py --reference` 会另存 `reference.glb`，保留拆分前的几何尺寸，默认网页不会加载它。下表列出教学版采用的三处假设，全部是模型值。

| 位置 | 对照模型 | 教学模型 | 调整原因 |
| --- | --- | --- | --- |
| 轮毂外缘 | 半径 90 mm，32 段 | 半径 100 mm，64 段 | 使轮毂和轮架内孔共用同一圈顶点 |
| 模盒根部 | 宽 52 mm | 宽 51.4 mm | 消除相邻根部的细小重叠 |
| 螺栓头 | 中心距中面 90 mm | 中心距中面 88 mm | 使头部底面贴到轮架外侧 |

## 依赖与授权

本项目原创代码和七号轮三维模型（包括 `assets/wheel7.glb` 与生成器输出的对照模型）均按 [MIT 许可证](LICENSE) 发布。单文件网页和 GLB 内均附有版权及许可文本。

网页内含 Three.js r160 及配套加载器和控制器。相关版权及许可见 [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt)。
