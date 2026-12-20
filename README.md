# 陶艺工坊 - 3D 虚拟陶艺制作平台

🏺 一个基于 WebGL 的 3D 虚拟陶艺制作平台，让您在浏览器中体验真实的拉坯、塑形、上釉和烧制过程。

## 项目简介

陶艺工坊是一个在线 3D 陶艺模拟器，使用 Three.js 构建，提供完整的陶艺制作流程体验：

- **拉坯塑形**：使用手指、拇指、手掌等工具在旋转的陶轮上塑造陶器
- **装饰添加**：添加额外的泥料和把手来装饰您的作品
- **釉色涂抹**：为陶器涂抹各种釉色，预览烧制效果
- **烧制模拟**：模拟真实的窑炉烧制过程，包括升温、保温、降温阶段
- **作品导出**：支持多种 3D 格式导出（GLB、OBJ、STL、DAE 等）

## 如何运行

### 方式一：直接打开（推荐用于快速体验）

1. 下载或克隆本仓库
2. 直接用浏览器打开 `index.html` 文件
3. 等待资源加载完成（约 5-10 秒）

### 方式二：使用本地服务器（推荐用于开发）

```bash
# 使用 Python 3
cd refactored
python -m http.server 8000

# 或使用 Node.js
npx http-server

# 然后访问 http://localhost:8000
```

### 方式三：使用 VS Code Live Server

1. 在 VS Code 中安装 "Live Server" 扩展
2. 右键点击 `index.html` 选择 "Open with Live Server"

## 系统要求

- **浏览器**：Chrome 90+、Firefox 88+、Edge 90+、Safari 14+
- **WebGL**：需要支持 WebGL 2.0
- **内存**：建议 4GB 以上
- **显卡**：支持硬件加速的独立显卡或集成显卡

## 技术栈

- **核心框架**：Three.js r128
- **3D 渲染**：WebGL 2.0
- **事件系统**：自定义 EventEmitter
- **模块系统**：ES6 Classes
- **UI 样式**：原生 CSS3

### 项目结构

```
refactored/
├── index.html              # 主页面
├── css/
│   └── styles.css          # 样式文件
├── js/
│   ├── core/
│   │   └── SculptEngine.js # 核心引擎
│   ├── modules/
│   │   ├── SceneManager.js      # 场景管理
│   │   ├── CameraManager.js     # 相机管理
│   │   ├── RendererManager.js   # 渲染器管理
│   │   ├── ClayManager.js       # 泥料管理
│   │   ├── ToolManager.js       # 工具管理
│   │   ├── WheelManager.js      # 转盘管理
│   │   ├── SelectionManager.js  # 选择管理
│   │   ├── SculptingManager.js  # 塑形管理
│   │   ├── FiringManager.js     # 烧制管理
│   │   ├── GlazeManager.js      # 釉色管理
│   │   └── ObjectManager.js     # 对象管理
│   ├── ui/
│   │   └── UIManager.js    # UI 管理器
│   ├── events/
│   │   ├── EventEmitter.js # 事件发射器
│   │   └── EventTypes.js   # 事件类型定义
│   └── ui-handlers.js      # UI 处理函数（兼容层）
└── README.md               # 本文件
```

## 功能特性

### 制作模式

- **多种工具**：手指、拇指、手掌、海绵、提拉工具
- **塑形操作**：内推、外拉、平滑、开孔、扩底
- **自动拉坯**：一键生成碗、花瓶、杯子、茶壶等形状
- **泥料属性**：可调节湿度、颜色、形状、大小
- **转盘控制**：可调节转速，支持 6 种视角切换

### 烧制模式

- **温度控制**：500°C - 1300°C 可调
- **烧制阶段**：升温 → 保温 → 降温
- **釉色预览**：实时预览烧制后的釉色效果
- **开片效果**：模拟高温烧制产生的自然开片纹理

### 导出功能

- **图片导出**：保存当前视图为 PNG 图片
- **3D 模型导出**：
  - GLB（二进制 glTF）
  - GLTF（JSON 格式）
  - OBJ（Wavefront，附 .mtl 材质）
  - STL（3D 打印）
  - DAE（Collada）
  - FBX（二进制 7.4，兼容 Blender / Unity / Maya / Max；自研轻量导出器，仅静态几何体+顶点色，不含动画/蒙皮/贴图）

## 使用指南

### 基础操作

1. **选择工具**：点击左侧工具栏选择塑形工具
2. **塑形操作**：在陶轮上按住鼠标左键拖动进行塑形
3. **旋转视角**：按住鼠标右键拖动
4. **缩放视角**：滚动鼠标滚轮

### 快捷键

- `空格键`：启动/停止转盘
- `Ctrl + Z`：撤销操作
- `R`：重置视角
- `F`：全屏模式

### 制作流程

1. **选择泥料**：在"泥料属性"面板选择陶土类型和形状
2. **拉坯塑形**：使用各种工具塑造陶器基本形状
3. **添加装饰**：使用"装饰工具"添加把手或额外泥料
4. **上釉**：切换到烧制模式，涂抹釉色
5. **烧制**：设置目标温度，开始烧制
6. **导出**：保存您的作品为图片或 3D 模型

## 注意事项

1. **性能优化**：复杂模型可能会影响性能，建议定期保存
2. **浏览器兼容性**：推荐使用 Chrome 或 Edge 浏览器
3. **内存管理**：长时间使用后建议刷新页面释放内存
4. **自动保存**：作品不会自动保存到服务器，请及时导出

## 已知问题

- 在某些移动设备上可能存在性能问题
- FBX 为静态几何体导出（含顶点色），不包含动画、蒙皮和贴图；如需这些请导出 GLB 后在 DCC 工具中转换
- 复杂的釉色效果在低端显卡上可能显示不正确

## 开发计划

- [ ] 添加更多陶器预设形状
- [ ] 支持导入自定义 3D 模型
- [ ] 添加纹理贴图支持
- [ ] 实现云端保存功能
- [ ] 添加社交分享功能
- [ ] 支持 VR 设备

## 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建您的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交您的更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开一个 Pull Request

## 许可证

本项目采用 MIT 许可证 - 详见 [LICENSE](LICENSE) 文件

## 致谢

- [Three.js](https://threejs.org/) - 3D 图形库
- [Google Fonts](https://fonts.google.com/) - 字体资源
- 所有贡献者和测试者

## 联系方式

如有问题或建议，欢迎通过以下方式联系：

- 提交 [Issue](../../issues)
- 发送邮件至：[your-email@example.com]

---

**享受您的陶艺创作之旅！** 🎨🏺
