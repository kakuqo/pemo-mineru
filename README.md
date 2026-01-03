# MineRU API 客户端插件

这是一个基于 TypeScript 开发的 MineRU API 客户端插件，专为 Electron 应用的 Node.js 层设计。支持文档解析、OCR 识别、布局分析等功能。

## 功能特性

- ✅ **创建任务**: 支持多种文档解析任务类型
- ✅ **文件上传**: 支持大文件分片上传
- ✅ **状态轮询**: 自动轮询任务状态直到完成
- ✅ **批量处理**: 支持批量创建和处理任务
- ✅ **文件下载**: 支持多种格式的结果文件下载
- ✅ **错误处理**: 完善的错误处理和重试机制
- ✅ **TypeScript**: 完整的类型定义支持

## 支持的功能

### 任务类型
- `ocr`: OCR 文字识别
- `layout`: 文档布局分析
- `formula`: 公式识别
- `table`: 表格识别

### 输出格式
- `json`: JSON 格式
- `markdown`: Markdown 格式
- `html`: HTML 格式
- `txt`: 纯文本格式

### 支持的语言
- `zh`: 中文
- `en`: 英文
- `auto`: 自动识别

## 安装

```bash
# 安装依赖
npm install

# 或者使用 yarn
yarn install
```

## 快速开始

### 基本使用

```typescript
import MineRuClient from './lib/index';

// 初始化客户端
const client = new MineRuClient('https://mineru.net', 'your-api-key');

// 创建 OCR 任务
const task = await client.createTask('./document.pdf', {
  taskType: 'ocr',
  outputFormat: 'markdown',
  language: 'zh'
});

// 轮询任务状态
const result = await client.pollTaskStatus(task.task_id);

// 下载结果
if (result.status === 'completed') {
  await client.downloadFile(task.task_id, './output.md', 'markdown');
}
```

### 高级功能

#### 批量处理

```typescript
// 批量创建任务
const files = ['doc1.pdf', 'doc2.pdf', 'doc3.pdf'];
const batchResponse = await client.createBatchTasks(files, {
  taskOptions: {
    taskType: 'ocr',
    outputFormat: 'json'
  },
  concurrency: 3  // 并发数
});

// 批量轮询状态
const taskIds = batchResponse.tasks.map(t => t.task_id);
const batchStatus = await client.pollBatchTaskStatus(taskIds);

// 批量下载
const tasks = batchStatus.results
  .filter(r => r.status === 'completed')
  .map(r => ({ taskId: r.task_id }));
  
await client.downloadBatch(tasks, './output', 'json');
```

#### 大文件上传

```typescript
// 上传大文件（自动分片）
const uploadResponse = await client.uploadFile(
  './large-document.pdf',
  1024 * 1024 * 5  // 5MB 分片大小
);
```

#### 批量上传文件

```typescript
// 批量上传本地文件
const files = ['doc1.pdf', 'doc2.pdf', 'doc3.pdf'];
const batchUploadResult = await client.uploadBatchFiles(files, {
  concurrency: 3,           // 并发上传数
  chunkSize: 1024 * 1024 * 2,  // 2MB分片
  delayBetweenBatches: 1000,   // 批次间延迟
  onProgress: (progress) => {
    console.log(`上传进度: ${progress.percentage}%`);
    console.log(`当前文件: ${progress.current.fileName}`);
  }
});

// 查看上传结果
console.log(`成功: ${batchUploadResult.successful}/${batchUploadResult.total}`);
```

#### 批量上传并创建任务

```typescript
// 一次性上传文件并创建任务
const result = await client.uploadAndCreateBatchTasks(
  ['doc1.pdf', 'doc2.pdf', 'doc3.pdf'],
  {
    taskType: 'ocr',
    outputFormat: 'markdown',
    language: 'zh'
  },
  {
    concurrency: 2,
    onProgress: (progress) => {
      console.log(`处理进度: ${progress.percentage}%`);
    }
  }
);

console.log('处理结果:', result.summary);
```

## API 文档

### MineRuClient 类

#### 构造函数

```typescript
constructor(baseUrl?: string, apiKey?: string)
```

- `baseUrl`: API 基础地址，默认为 `https://mineru.net`
- `apiKey`: API 密钥（可选）

#### 主要方法

##### createTask(file, options)

创建文档解析任务

```typescript
async createTask(
  file: string | Buffer, 
  options?: CreateTaskOptions
): Promise<TaskResponse>
```

参数：
- `file`: 文件路径或 Buffer
- `options`: 任务选项
  - `taskType`: 任务类型 (`'ocr' | 'layout' | 'formula' | 'table'`)
  - `outputFormat`: 输出格式 (`'json' | 'markdown' | 'html' | 'txt'`)
  - `language`: 语言 (`'zh' | 'en' | 'auto'`)
  - `ocrEngine`: OCR 引擎 (`'paddle' | 'tesseract' | 'easyocr'`)

##### pollTaskStatus(taskId, interval, maxAttempts)

轮询任务状态

```typescript
async pollTaskStatus(
  taskId: string,
  interval?: number,
  maxAttempts?: number
): Promise<TaskStatusResponse>
```

参数：
- `taskId`: 任务 ID
- `interval`: 轮询间隔（毫秒），默认 2000
- `maxAttempts`: 最大尝试次数，默认 100

##### downloadFile(taskId, outputPath, format)

下载结果文件

```typescript
async downloadFile(
  taskId: string,
  outputPath: string,
  format?: string
): Promise<string>
```

参数：
- `taskId`: 任务 ID
- `outputPath`: 输出文件路径
- `format`: 下载格式，默认 'pdf'

##### createBatchTasks(files, options)

创建批量任务

```typescript
async createBatchTasks(
  files: string[],
  options?: BatchTaskOptions
): Promise<BatchTaskResponse>
```

##### uploadFile(filePath, chunkSize)

上传文件（支持分片）

```typescript
async uploadFile(
  filePath: string,
  chunkSize?: number
): Promise<UploadResponse>
```

##### uploadBatchFiles(filePaths, options)

批量上传本地文件

```typescript
async uploadBatchFiles(
  filePaths: string[],
  options?: BatchUploadOptions
): Promise<BatchUploadResponse>
```

参数：
- `filePaths`: 文件路径数组
- `options`: 批量上传选项
  - `concurrency`: 并发数，默认 3
  - `chunkSize`: 分片大小（字节），默认 5MB
  - `delayBetweenBatches`: 批次间延迟（毫秒）
  - `onProgress`: 进度回调函数

##### uploadAndCreateBatchTasks(filePaths, taskOptions, uploadOptions)

批量上传并创建任务

```typescript
async uploadAndCreateBatchTasks(
  filePaths: string[],
  taskOptions?: CreateTaskOptions,
  uploadOptions?: BatchUploadOptions
): Promise<BatchUploadAndTaskResponse>
```

参数：
- `filePaths`: 文件路径数组  
- `taskOptions`: 任务创建选项
- `uploadOptions`: 上传选项

### 类型定义

查看 `lib/index.ts` 文件了解完整的类型定义。

## 使用示例

项目包含了多个使用示例：

```bash
# 运行完整示例
npm run example

# 运行 OCR 示例
npm run example ocr

# 运行布局分析示例
npm run example layout

# 运行批量上传示例
npm run example batchUpload

# 运行批量上传并创建任务示例
npm run example batchUploadAndTask
```

## 配置

### 环境变量

可以通过环境变量配置：

```bash
export MINERU_API_URL=https://your-api-url.com
export MINERU_API_KEY=your-api-key
```

### 配置文件

创建 `config.json` 文件：

```json
{
  "apiUrl": "https://mineru.net",
  "apiKey": "your-api-key",
  "timeout": 30000,
  "retryAttempts": 3
}
```

## 错误处理

插件提供了完善的错误处理机制：

```typescript
try {
  const result = await client.createTask('./document.pdf');
} catch (error) {
  console.error('任务创建失败:', error.message);
  
  // 检查错误类型
  if (error.message.includes('文件不存在')) {
    // 处理文件不存在错误
  } else if (error.message.includes('API请求失败')) {
    // 处理 API 错误
  }
}
```

## 注意事项

1. **API 密钥**: 使用前请确保已获取有效的 API 密钥
2. **文件大小**: 大文件会自动进行分片上传
3. **并发限制**: 批量任务默认并发数为 3，可根据需要调整
4. **超时设置**: 默认请求超时时间为 30 秒
5. **轮询间隔**: 状态轮询默认间隔 2 秒，避免过于频繁的请求

## 开发

### 构建

```bash
npm run build
```

### 开发模式

```bash
npm run dev
```

### 测试

```bash
npm test
```

## 许可证

MIT License

## 更新日志

### v1.0.0
- 初始版本
- 支持基本的文档解析功能
- 支持批量处理
- 支持文件上传和下载

## 贡献

欢迎提交 Issue 和 Pull Request！

## 支持

如有问题请联系：
- 邮箱：support@example.com
- 文档：[https://mineru.net/apiManage/docs](https://mineru.net/apiManage/docs)

---

**注意**: 本插件专为 Electron 应用的 Node.js 层设计，不适用于浏览器环境。 