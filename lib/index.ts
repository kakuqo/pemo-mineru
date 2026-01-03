import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

export default class MineruPlugin {
    private static instance: MineruPlugin | null = null;
    private processMap: Map<string, ChildProcess> = new Map();
    private cancelledProcesses: Set<string> = new Set();
    private configPath: string;
    private pluginDir: string;

    private constructor() {
        // 初始化路径
        this.pluginDir = path.dirname(__filename);
        this.configPath = path.join(this.pluginDir, 'engine', 'config.json');
        if (fs.existsSync(this.configPath)) {
            const config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
            config["models-dir"].pipeline = path.join(this.pluginDir, 'engine', 'models');
            fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
        }
    }

    public static getInstance(): MineruPlugin {
        if (!MineruPlugin.instance) {
            MineruPlugin.instance = new MineruPlugin();
        }
        return MineruPlugin.instance;
    }

    public async convert(options: {
        inputFiles: string[];
        outputDir: string;
        signalId: string;
        ocrLang: string;
        onProgress?: (progress: any) => void;
    }) {
        if (!options.inputFiles || options.inputFiles.length === 0) {
            throw new Error('输入文件不存在');
        }
        const processId = options.signalId;
        const cacheInputDir = path.resolve(this.pluginDir, 'cache_input');
        if (fs.existsSync(cacheInputDir)) {
            fs.rmSync(cacheInputDir, { recursive: true });
        }
        try {
            // 检查是否已被取消
            if (processId && this.cancelledProcesses.has(processId)) {
                throw new Error('解析pdf已被取消');
            }

            // 根据平台选择不同的可执行文件
            let pdf2mdPath = "";
            if (process.platform === 'win32') {
                pdf2mdPath = path.resolve(__dirname, 'engine', 'pdf2md.exe');
            } else {
                pdf2mdPath = path.resolve(__dirname, 'engine', 'pdf2md');
            }
            fs.mkdirSync(cacheInputDir, { recursive: true });
            // 拷贝输入文件到缓存目录
            for (const inputFile of options.inputFiles) {
                fs.copyFileSync(inputFile, path.join(cacheInputDir, path.basename(inputFile)));
            }
            fs.mkdirSync(options.outputDir, { recursive: true });
            const args = [
                '--config', this.configPath,
                '--output-dir', options.outputDir,
                '--input-dir', cacheInputDir,
                '--device', 'mps',
            ];
            console.log('args', args);
            // 确保 pdf2md 具有执行权限
            try {
                // 检查文件是否存在
                if (!fs.existsSync(pdf2mdPath)) {
                    throw new Error(`可执行文件不存在: ${pdf2mdPath}`);
                }

                // 检查文件权限
                const stats = fs.statSync(pdf2mdPath);
                console.log('文件权限:', stats.mode.toString(8));

                await promisify(fs.chmod)(pdf2mdPath, '755');
                console.log('已添加执行权限到', pdf2mdPath);

                // 再次检查权限
                const newStats = fs.statSync(pdf2mdPath);
                console.log('更新后文件权限:', newStats.mode.toString(8));
            } catch (error) {
                console.error('文件权限处理失败:', error);
                throw error;
            }

            // 在启动进程前再次检查是否已被取消
            if (processId && this.cancelledProcesses.has(processId)) {
                throw new Error('解析pdf已被取消');
            }

            return new Promise<{
                success: boolean,
                message: string,
                mdFiles: string[]
            }>((resolve, reject) => {
                // 添加调试信息
                console.log('执行命令:', pdf2mdPath);
                console.log('命令参数:', args);
                console.log('工作目录:', process.cwd());
                console.log('当前环境变量 PATH:', process.env.PATH);

                const childProcess = spawn(pdf2mdPath, args, {
                    cwd: process.cwd(),
                    env: process.env,
                    stdio: ["pipe", "pipe", "pipe"],
                });

                if (processId) {
                    this.processMap.set(processId, childProcess);
                }

                // 检查是否已被取消
                if (processId && this.cancelledProcesses.has(processId)) {
                    throw new Error('cancel');
                }

                let output = '', page = 0;
                // 处理标准输出
                childProcess.stdout?.on('data', (data) => {
                    output += data.toString();
                    // console.log('output', output);
                    // 可以在这里解析进度信息
                    const lines = data.toString().split('\n');
                    for (const line of lines) {
                        if (line.trim() && line.trim().startsWith('PROGRESS:')) {
                            const message = line.trim().replace('PROGRESS:', '').trim();
                            if (message.length > 0) {
                                try {
                                    // 解析JSON格式的进度信息
                                    const progressData = JSON.parse(message);
                                    if (!page) {
                                        page = progressData.total
                                    }
                                    if (typeof options.onProgress === 'function') {
                                        options.onProgress({
                                            signalId: processId,
                                            progress: progressData.percentage,
                                            stage: page == progressData.total ? 'parsing' : 'ocr',
                                            current: progressData.current,
                                            total: progressData.total,
                                            percentage: progressData.percentage
                                        });
                                    }
                                } catch (error) {
                                    // 如果JSON解析失败，尝试解析为数字
                                    const numericProgress = parseFloat(message);
                                    if (!isNaN(numericProgress) && typeof options.onProgress === 'function') {
                                        options.onProgress({
                                            signalId: processId,
                                            stage: 'processing',
                                            progress: (numericProgress * 100).toFixed(2)
                                        });
                                    }
                                }
                            }
                        }
                    }
                });

                childProcess.on('close', async (code: number | null) => {
                    // 从进程Map和取消集合中移除
                    if (processId) {
                        this.processMap.delete(processId);
                        this.cancelledProcesses.delete(processId);
                    }
                    console.log('进程退出，退出码:', code);
                    if (code === 0) {
                        console.log('PDF转换完成');
                        const destDir = options.outputDir;
                        const mdFiles: string[] = [];

                        // 递归查找包含 json 文件的目录
                        function findJsonFilesDir(dir: string): string | null {
                            if (!fs.existsSync(dir)) {
                                return null;
                            }

                            const items = fs.readdirSync(dir);
                            const hasJson = items.some(item => item.endsWith('.json'));

                            if (hasJson) {
                                return dir;
                            }

                            for (const item of items) {
                                const itemPath = path.join(dir, item);
                                const stat = fs.statSync(itemPath);
                                if (stat.isDirectory()) {
                                    const result = findJsonFilesDir(itemPath);
                                    if (result) {
                                        return result;
                                    }
                                }
                            }

                            return null;
                        }

                        // 移动文件并重命名
                        for (const inputFile of options.inputFiles) {
                            const fileName = path.basename(inputFile, path.extname(inputFile));
                            const sourceDir = path.join(destDir, fileName);
                            const destFile = path.join(destDir, fileName + '.md');

                            // 查找包含 json 文件的目录
                            const jsonDir = findJsonFilesDir(sourceDir);
                            if (jsonDir) {
                                console.log(`找到包含json文件的目录: ${jsonDir}`);
                                const files = fs.readdirSync(jsonDir);
                                
                                for (const file of files) {
                                    const sourceFile = path.join(jsonDir, file);
                                    const targetFile = path.join(destDir, file);
                                    
                                    // 如果目标已存在，先删除
                                    if (fs.existsSync(targetFile)) {
                                        const stat = fs.statSync(targetFile);
                                        if (stat.isDirectory()) {
                                            fs.rmSync(targetFile, { recursive: true });
                                        } else {
                                            fs.unlinkSync(targetFile);
                                        }
                                    }
                                    
                                    // 移动文件
                                    fs.renameSync(sourceFile, targetFile);
                                    console.log(`移动文件: ${sourceFile} -> ${targetFile}`);
                                }

                                // 清理子目录
                                fs.rmSync(path.join(destDir, fileName), { recursive: true });
                            }

                            // 重命名特定文件
                            const destFiles = fs.readdirSync(destDir);
                            for (const file of destFiles) {
                                const sourceFile = path.join(destDir, file);
                                const stat = fs.statSync(sourceFile);
                                
                                if (stat.isFile()) {
                                    // 重命名包含 _content_list 的文件为 content-list.json
                                    if (file.includes('_content_list') && file.endsWith('.json')) {
                                        const newFileName = 'content-list.json';
                                        const newFilePath = path.join(destDir, newFileName);
                                        // 如果目标文件已存在，先删除
                                        if (fs.existsSync(newFilePath)) {
                                            fs.unlinkSync(newFilePath);
                                        }
                                        fs.renameSync(sourceFile, newFilePath);
                                        console.log(`重命名文件: ${file} -> ${newFileName}`);
                                    }
                                    
                                    // 重命名包含 _middle.json 的文件为 layout.json
                                    if (file.includes('_middle.json')) {
                                        const newFileName = 'layout.json';
                                        const newFilePath = path.join(destDir, newFileName);
                                        // 如果目标文件已存在，先删除
                                        if (fs.existsSync(newFilePath)) {
                                            fs.unlinkSync(newFilePath);
                                        }
                                        fs.renameSync(sourceFile, newFilePath);
                                        console.log(`重命名文件: ${file} -> ${newFileName}`);
                                    }
                                    
                                    // 重命名 md 文件为 full.md
                                    if (file.endsWith('.md') && file !== 'full.md') {
                                        const newFileName = 'full.md';
                                        const newFilePath = path.join(destDir, newFileName);
                                        // 如果目标文件已存在，先删除
                                        if (fs.existsSync(newFilePath)) {
                                            fs.unlinkSync(newFilePath);
                                        }
                                        fs.renameSync(sourceFile, newFilePath);
                                        console.log(`重命名文件: ${file} -> ${newFileName}`);
                                        // 更新 mdFiles 数组
                                        const idx = mdFiles.indexOf(sourceFile);
                                        if (idx !== -1) {
                                            mdFiles[idx] = newFilePath;
                                        }
                                    }
                                }
                            }

                            mdFiles.push(destFile);
                        }

                        resolve({
                            success: true,
                            message: 'PDF转换完成',
                            mdFiles: mdFiles
                        });
                    } else {
                        const codeMessage = code === null ? '进程被信号终止' : `错误码: ${code}`;
                        console.log('转换进程异常退出:', codeMessage);
                        reject(new Error(`pdf2md 进程退出，${codeMessage}`));
                    }
                });

                childProcess.on('error', (err: Error) => {
                    // 从进程Map和取消集合中移除
                    if (processId) {
                        this.processMap.delete(processId);
                        this.cancelledProcesses.delete(processId);
                    }
                    console.log('进程启动错误:', err.message);
                    console.log('错误详情:', err);
                    reject(err);
                });
            });
        } catch (error) {
            console.error('解析pdf异常:', error);
            throw error;
        } finally {
            // 清理缓存目录
            // if (fs.existsSync(cacheInputDir)) {
            //     fs.rmSync(cacheInputDir, { recursive: true });
            // }
        }
    }

    /**
     * 取消指定进程
     */
    public cancelProcess(processId: string): boolean {
        const process = this.processMap.get(processId);
        if (process) {
            this.cancelledProcesses.add(processId);
            process.kill('SIGTERM');
            this.processMap.delete(processId);
            return true;
        }
        return false;
    }

    /**
     * 取消所有进程
     */
    public cancelAllProcesses(): void {
        for (const [processId, process] of this.processMap.entries()) {
            this.cancelledProcesses.add(processId);
            process.kill('SIGTERM');
        }
        this.processMap.clear();
    }
}

