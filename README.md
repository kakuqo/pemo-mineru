# Mineru PDF 解析插件

这是一个基于 TypeScript 开发的本地 PDF 文档解析插件，专为 Electron 应用的 Node.js 层设计。使用本地引擎进行 PDF 文档解析、OCR 识别和内容提取，生成 Markdown 格式文件。

## 功能特性

- ✅ **PDF 解析**: 将 PDF 文档转换为 Markdown 格式
- ✅ **OCR 识别**: 本地 OCR 文字识别，支持多语言
- ✅ **布局分析**: 自动分析文档布局结构
- ✅ **进度追踪**: 实时回调解析进度
- ✅ **进程管理**: 支持取消正在进行的解析任务
- ✅ **多文件处理**: 支持批量处理多个 PDF 文件
- ✅ **TypeScript**: 完整的类型定义支持

## 输出文件

插件会为每个 PDF 文件生成以下输出：

- `full.md`: 完整的 Markdown 格式文档
- `content-list.json`: 文档内容列表和结构信息
- `layout.json`: 文档布局分析结果

## 平台支持

- ✅ macOS (arm64, x64)
- ❌ Windows (暂不支持)
- ❌ Linux (暂不支持)

## 安装

```bash
# 安装依赖
npm install

# 或者使用 pnpm
pnpm install

# 或者使用 yarn
yarn install
```

## 快速开始

### 基本使用

```typescript
import MineruPlugin from './lib/index';

// 获取插件实例
const plugin = MineruPlugin.getInstance();

// 解析单个 PDF 文件
const result = await plugin.convert({
  inputFiles: ['./document.pdf'],
  outputDir: './output',
  signalId: 'task-001',
  ocrLang: 'zh'
});

console.log('解析完成:', result);
console.log('生成的文件:', result.mdFiles);
```

### 进度回调

```typescript
const plugin = MineruPlugin.getInstance();

await plugin.convert({
  inputFiles: ['./document.pdf'],
  outputDir: './output',
  signalId: 'task-002',
  ocrLang: 'zh',
  onProgress: (progress) => {
    console.log(`进度: ${progress.percentage}%`);
    console.log(`阶段: ${progress.stage}`);
    console.log(`当前页: ${progress.current}/${progress.total}`);
  }
});
```

### 批量处理

```typescript
const plugin = MineruPlugin.getInstance();

const result = await plugin.convert({
  inputFiles: [
    './doc1.pdf',
    './doc2.pdf',
    './doc3.pdf'
  ],
  outputDir: './output',
  signalId: 'batch-001',
  ocrLang: 'zh',
  onProgress: (progress) => {
    console.log(`处理进度: ${progress.percentage}%`);
  }
});

console.log(`成功处理 ${result.mdFiles.length} 个文件`);
```

### 取消任务

```typescript
const plugin = MineruPlugin.getInstance();

// 启动解析任务（异步）
const task = plugin.convert({
  inputFiles: ['./document.pdf'],
  outputDir: './output',
  signalId: 'task-003',
  ocrLang: 'zh'
});

// 取消任务
plugin.cancelProcess('task-003');

// 或者取消所有任务
plugin.cancelAllProcesses();
```

## API 文档

### MineruPlugin 类

#### getInstance()

获取插件单例实例

```typescript
public static getInstance(): MineruPlugin
```

#### convert()

解析 PDF 文件

```typescript
public async convert(options: {
  inputFiles: string[];        // 输入文件路径数组
  outputDir: string;            // 输出目录路径
  signalId: string;             // 任务唯一标识，用于取消操作
  ocrLang: string;              // OCR 语言代码 (如: 'zh', 'en')
  onProgress?: (progress: {
    signalId: string;
    progress: string;
    stage: string;              // 'parsing' | 'ocr'
    current: number;
    total: number;
    percentage: string;
  }) => void;                   // 进度回调函数
}): Promise<{
  success: boolean;
  message: string;
  mdFiles: string[];            // 生成的 Markdown 文件路径列表
}>
```

#### cancelProcess()

取消指定任务

```typescript
public cancelProcess(processId: string): boolean
```

参数：
- `processId`: 任务 ID（即 convert 方法中的 signalId）

返回值：
- `true`: 成功取消
- `false`: 任务不存在或已完成

#### cancelAllProcesses()

取消所有正在进行的任务

```typescript
public cancelAllProcesses(): void
```

## 构建和打包

### 开发模式

```bash
# 编译 TypeScript
npm run tsc-build

# 或者使用 tsup 构建
npm run build
```

### 打包插件

```bash
# 打包 macOS 版本
npm run package -- --platform mac

# 打包 Windows 版本（暂不支持）
npm run package -- --platform win
```

打包后会生成：
- `output/Mineru@{version}-mac.pemox`: 插件安装包
- `output/Mineru.png`: 插件图标
- `output/fileInfo.json`: 插件信息文件

## 配置

插件会在首次运行时自动配置 `engine/config.json` 文件，设置模型目录路径。

### OCR 语言支持

- `zh`: 中文
- `en`: 英文
- `auto`: 自动识别（根据引擎支持）

## 输出文件说明

### full.md

完整的 Markdown 格式文档，包含：
- 文本内容
- 基本格式（标题、段落等）
- OCR 识别的文字

### content-list.json

文档内容结构列表，包含：
- 页面信息
- 内容块信息
- 章节结构

### layout.json

文档布局分析结果，包含：
- 页面布局
- 元素位置信息
- 文档结构

## 错误处理

插件提供了完善的错误处理机制：

```typescript
try {
  const result = await plugin.convert({
    inputFiles: ['./document.pdf'],
    outputDir: './output',
    signalId: 'task-001',
    ocrLang: 'zh'
  });
} catch (error) {
  console.error('解析失败:', error.message);

  if (error.message.includes('已被取消')) {
    console.log('任务已被用户取消');
  } else if (error.message.includes('不存在')) {
    console.log('文件不存在');
  }
}
```

## 注意事项

1. **平台限制**: 目前仅支持 macOS 平台，Windows 和 Linux 暂不支持
2. **本地处理**: 所有处理在本地完成，无需网络连接
3. **系统资源**: OCR 和解析过程需要较多的 CPU 和内存资源
4. **并发限制**: 建议同时处理的文件数量不超过 3 个
5. **输出目录**: 每次解析会清空输出目录中同名文件

## 系统要求

### macOS

- macOS 11.0 或更高版本
- 支持 Apple Silicon (M1/M2/M3) 和 Intel 芯片
- 至少 4GB 可用内存
- 至少 2GB 可用磁盘空间

## 技术架构

- **运行环境**: Node.js
- **核心引擎**: pdf2md (本地引擎)
- **设备加速**: 支持 MPS (Metal Performance Shaders) 加速
- **编程语言**: TypeScript
- **模块类型**: ES Module

## 许可证

MIT License

## 更新日志

### v1.0.3
- 支持 macOS 平台
- 本地 PDF 解析和 OCR
- 进度回调功能
- 任务取消功能
- 批量处理支持

## 贡献

欢迎提交 Issue 和 Pull Request！

## 支持

如有问题请联系：
- 邮箱：support@example.com
- 项目地址：[项目主页]

---

**注意**: 本插件专为 Electron 应用的 Node.js 层设计，不适用于浏览器环境。所有解析过程在本地完成，不依赖任何外部 API 服务。
