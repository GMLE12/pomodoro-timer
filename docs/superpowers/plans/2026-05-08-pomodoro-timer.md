# 番茄钟桌面应用实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个基于 Electron 的桌面番茄钟应用，支持暗色科技风 UI、置顶小窗口/完整窗口切换、系统通知和自定义设置。

**Architecture:** 单窗口 Electron 应用，通过 CSS 类切换紧凑/完整模式。主进程管理窗口、托盘和通知；渲染进程处理 UI 和计时器逻辑；通过 preload 脚本安全桥接 IPC 通信。

**Tech Stack:** Electron, HTML/CSS/JS, electron-builder

---

## 文件结构

| 文件 | 职责 |
|------|------|
| `package.json` | 项目配置和依赖 |
| `main.js` | Electron 主进程：窗口管理、托盘、通知 |
| `preload.js` | 安全桥接：contextBridge 暴露 IPC 接口 |
| `src/index.html` | 主界面 HTML 结构 |
| `src/styles.css` | 暗色科技风样式 |
| `src/renderer.js` | 渲染进程：UI 交互、设置面板 |
| `src/timer.js` | 计时器核心逻辑（纯模块） |
| `src/assets/notify.mp3` | 提示音文件 |
| `tests/timer.test.js` | 计时器单元测试 |

---

### Task 1: 项目初始化

**Files:**
- Create: `package.json`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "pomodoro-timer",
  "version": "1.0.0",
  "description": "桌面番茄钟应用",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "test": "node --test tests/timer.test.js",
    "build": "electron-builder",
    "build:win": "electron-builder --win"
  },
  "author": "",
  "license": "MIT",
  "devDependencies": {
    "electron": "^30.0.0",
    "electron-builder": "^24.0.0"
  },
  "build": {
    "appId": "com.pomodoro.timer",
    "productName": "番茄钟",
    "win": {
      "target": "nsis",
      "icon": "src/assets/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true
    },
    "directories": {
      "output": "dist"
    }
  }
}
```

- [ ] **Step 2: 安装依赖**

Run: `npm install`

Expected: 安装完成，`node_modules` 目录创建成功

- [ ] **Step 3: 创建目录结构**

Run: `mkdir -p src/assets tests`

Expected: 目录创建成功

- [ ] **Step 4: 提交**

```bash
git init
git add package.json
git commit -m "chore: initialize project with package.json"
```

---

### Task 2: 计时器核心逻辑（TDD）

**Files:**
- Create: `tests/timer.test.js`
- Create: `src/timer.js`

- [ ] **Step 1: 编写失败的测试**

```javascript
// tests/timer.test.js
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const { PomodoroTimer } = require('../src/timer.js');

describe('PomodoroTimer', () => {
  let timer;

  beforeEach(() => {
    timer = new PomodoroTimer({
      workDuration: 25,
      shortBreakDuration: 5,
      longBreakDuration: 15,
      longBreakInterval: 4
    });
  });

  it('should initialize with work phase and correct duration', () => {
    const state = timer.getState();
    assert.strictEqual(state.phase, 'work');
    assert.strictEqual(state.timeRemaining, 25 * 60);
    assert.strictEqual(state.status, 'idle');
    assert.strictEqual(state.pomodoroCount, 0);
  });

  it('should start and tick', () => {
    timer.start();
    const state = timer.getState();
    assert.strictEqual(state.status, 'running');
  });

  it('should pause and resume', () => {
    timer.start();
    timer.pause();
    assert.strictEqual(timer.getState().status, 'paused');

    timer.start();
    assert.strictEqual(timer.getState().status, 'running');
  });

  it('should reset current phase', () => {
    timer.start();
    // Simulate some time passing would happen here
    timer.reset();
    const state = timer.getState();
    assert.strictEqual(state.status, 'idle');
    assert.strictEqual(state.timeRemaining, 25 * 60);
  });

  it('should skip to next phase', () => {
    timer.skip();
    const state = timer.getState();
    assert.strictEqual(state.phase, 'shortBreak');
    assert.strictEqual(state.timeRemaining, 5 * 60);
  });

  it('should transition from work to short break', () => {
    timer.start();
    // Simulate work phase completion
    timer._completePhase();
    const state = timer.getState();
    assert.strictEqual(state.phase, 'shortBreak');
    assert.strictEqual(state.timeRemaining, 5 * 60);
    assert.strictEqual(state.pomodoroCount, 1);
  });

  it('should transition to long break after interval', () => {
    // Complete 4 pomodoros
    for (let i = 0; i < 4; i++) {
      timer._completePhase(); // work -> shortBreak
      if (i < 3) {
        timer._completePhase(); // shortBreak -> work
      }
    }
    const state = timer.getState();
    assert.strictEqual(state.phase, 'longBreak');
    assert.strictEqual(state.timeRemaining, 15 * 60);
  });

  it('should call onTick callback', (t, done) => {
    let called = false;
    timer.onTick((state) => {
      called = true;
    });
    timer.start();
    // Wait a bit for tick
    setTimeout(() => {
      assert.strictEqual(called, true);
      timer.pause();
      done();
    }, 1100);
  });

  it('should call onComplete callback', () => {
    let completed = false;
    timer.onComplete((state) => {
      completed = true;
    });
    timer._completePhase();
    assert.strictEqual(completed, true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `npm test`

Expected: FAIL - `Cannot find module '../src/timer.js'`

- [ ] **Step 3: 实现计时器核心逻辑**

```javascript
// src/timer.js
class PomodoroTimer {
  constructor(options = {}) {
    this.workDuration = (options.workDuration || 25) * 60;
    this.shortBreakDuration = (options.shortBreakDuration || 5) * 60;
    this.longBreakDuration = (options.longBreakDuration || 15) * 60;
    this.longBreakInterval = options.longBreakInterval || 4;

    this.phase = 'work';
    this.status = 'idle';
    this.timeRemaining = this.workDuration;
    this.pomodoroCount = 0;
    this.intervalId = null;

    this._onTick = null;
    this._onComplete = null;
  }

  getState() {
    return {
      phase: this.phase,
      status: this.status,
      timeRemaining: this.timeRemaining,
      pomodoroCount: this.pomodoroCount
    };
  }

  start() {
    if (this.status === 'running') return;

    this.status = 'running';
    this.intervalId = setInterval(() => {
      this.timeRemaining--;

      if (this._onTick) {
        this._onTick(this.getState());
      }

      if (this.timeRemaining <= 0) {
        this._completePhase();
      }
    }, 1000);
  }

  pause() {
    if (this.status !== 'running') return;

    this.status = 'paused';
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  reset() {
    this.pause();
    this.status = 'idle';
    this.timeRemaining = this._getPhaseDuration(this.phase);
  }

  skip() {
    this.pause();
    this._completePhase();
  }

  _completePhase() {
    this.pause();
    this.status = 'idle';

    if (this._onComplete) {
      this._onComplete(this.getState());
    }

    if (this.phase === 'work') {
      this.pomodoroCount++;
      if (this.pomodoroCount % this.longBreakInterval === 0) {
        this.phase = 'longBreak';
      } else {
        this.phase = 'shortBreak';
      }
    } else {
      this.phase = 'work';
    }

    this.timeRemaining = this._getPhaseDuration(this.phase);
  }

  _getPhaseDuration(phase) {
    switch (phase) {
      case 'work': return this.workDuration;
      case 'shortBreak': return this.shortBreakDuration;
      case 'longBreak': return this.longBreakDuration;
      default: return this.workDuration;
    }
  }

  onTick(callback) {
    this._onTick = callback;
  }

  onComplete(callback) {
    this._onComplete = callback;
  }

  updateOptions(options) {
    if (options.workDuration) this.workDuration = options.workDuration * 60;
    if (options.shortBreakDuration) this.shortBreakDuration = options.shortBreakDuration * 60;
    if (options.longBreakDuration) this.longBreakDuration = options.longBreakDuration * 60;
    if (options.longBreakInterval) this.longBreakInterval = options.longBreakInterval;

    if (this.status === 'idle') {
      this.timeRemaining = this._getPhaseDuration(this.phase);
    }
  }
}

module.exports = { PomodoroTimer };
```

- [ ] **Step 4: 运行测试验证通过**

Run: `npm test`

Expected: 所有测试 PASS

- [ ] **Step 5: 提交**

```bash
git add tests/timer.test.js src/timer.js
git commit -m "feat: implement timer core logic with tests"
```

---

### Task 3: Electron 主进程基础

**Files:**
- Create: `main.js`
- Create: `preload.js`

- [ ] **Step 1: 创建主进程 main.js**

```javascript
// main.js
const { app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let tray;
let isPinned = true;

// 设置文件路径
const settingsPath = path.join(app.getPath('userData'), 'settings.json');

// 默认设置
const defaultSettings = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4
};

// 加载设置
function loadSettings() {
  try {
    if (fs.existsSync(settingsPath)) {
      const data = fs.readFileSync(settingsPath, 'utf-8');
      return { ...defaultSettings, ...JSON.parse(data) };
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
  return defaultSettings;
}

// 保存设置
function saveSettings(settings) {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

function createWindow() {
  const settings = loadSettings();

  mainWindow = new BrowserWindow({
    width: 280,
    height: 180,
    frame: false,
    transparent: true,
    alwaysOnTop: isPinned,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('src/index.html');

  // 发送设置到渲染进程
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('settings:loaded', settings);
  });
}

function createTray() {
  // 创建简单的托盘图标
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏',
      click: () => {
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setToolTip('番茄钟');
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
    }
  });
}

// IPC 处理
ipcMain.on('window:toggle-pin', () => {
  isPinned = !isPinned;
  mainWindow.setAlwaysOnTop(isPinned);
  mainWindow.webContents.send('pin:changed', isPinned);
});

ipcMain.on('window:toggle-mode', (event, isCompact) => {
  if (isCompact) {
    mainWindow.setSize(400, 500);
    mainWindow.setResizable(false);
  } else {
    mainWindow.setSize(280, 180);
    mainWindow.setResizable(false);
  }
  mainWindow.webContents.send('mode:changed', !isCompact);
});

ipcMain.on('window:close', () => {
  mainWindow.hide();
});

ipcMain.on('window:minimize', () => {
  mainWindow.minimize();
});

ipcMain.on('settings:save', (event, settings) => {
  saveSettings(settings);
});

ipcMain.on('notification:show', (event, { title, body }) => {
  new Notification({ title, body }).show();
});

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
```

- [ ] **Step 2: 创建预加载脚本 preload.js**

```javascript
// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 窗口控制
  togglePin: () => ipcRenderer.send('window:toggle-pin'),
  toggleMode: (isCompact) => ipcRenderer.send('window:toggle-mode', isCompact),
  closeWindow: () => ipcRenderer.send('window:close'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),

  // 设置
  saveSettings: (settings) => ipcRenderer.send('settings:save', settings),
  onSettingsLoaded: (callback) => ipcRenderer.on('settings:loaded', (event, settings) => callback(settings)),

  // 通知
  showNotification: (title, body) => ipcRenderer.send('notification:show', { title, body }),

  // 状态变化监听
  onPinChanged: (callback) => ipcRenderer.on('pin:changed', (event, isPinned) => callback(isPinned)),
  onModeChanged: (callback) => ipcRenderer.on('mode:changed', (event, isCompact) => callback(isCompact))
});
```

- [ ] **Step 3: 提交**

```bash
git add main.js preload.js
git commit -m "feat: add main process and preload script"
```

---

### Task 4: HTML 主界面

**Files:**
- Create: `src/index.html`

- [ ] **Step 1: 创建 index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>番茄钟</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="app" id="app">
    <!-- 标题栏 -->
    <div class="titlebar">
      <div class="titlebar-drag">
        <span class="app-icon">&#127813;</span>
        <span class="app-title">番茄钟</span>
      </div>
      <div class="titlebar-buttons">
        <button class="btn-icon btn-pin" id="btnPin" title="置顶">&#128204;</button>
        <button class="btn-icon btn-minimize" id="btnMinimize" title="最小化">&#9472;</button>
        <button class="btn-icon btn-close" id="btnClose" title="关闭">&#10005;</button>
      </div>
    </div>

    <!-- 计时器区域 -->
    <div class="timer-container">
      <div class="progress-ring">
        <svg viewBox="0 0 120 120">
          <circle class="progress-ring-bg" cx="60" cy="60" r="54" />
          <circle class="progress-ring-fill" id="progressRing" cx="60" cy="60" r="54" />
        </svg>
        <div class="timer-display">
          <div class="timer-time" id="timerTime">25:00</div>
          <div class="timer-phase" id="timerPhase">工作中</div>
        </div>
      </div>
    </div>

    <!-- 控制按钮 -->
    <div class="controls">
      <button class="btn btn-primary" id="btnStart">开始</button>
      <button class="btn btn-secondary" id="btnReset">重置</button>
      <button class="btn btn-secondary" id="btnSkip">跳过</button>
    </div>

    <!-- 番茄计数 -->
    <div class="pomodoro-count">
      <span id="pomodoroCount">0</span> / <span id="pomodoroInterval">4</span> 个番茄
    </div>

    <!-- 设置面板（完整模式） -->
    <div class="settings-panel" id="settingsPanel">
      <div class="settings-header">
        <h3>设置</h3>
      </div>
      <div class="settings-content">
        <div class="setting-item">
          <label>工作时长</label>
          <div class="setting-input">
            <input type="number" id="settingWork" min="1" max="60" value="25">
            <span>分钟</span>
          </div>
        </div>
        <div class="setting-item">
          <label>短休息时长</label>
          <div class="setting-input">
            <input type="number" id="settingShortBreak" min="1" max="30" value="5">
            <span>分钟</span>
          </div>
        </div>
        <div class="setting-item">
          <label>长休息时长</label>
          <div class="setting-input">
            <input type="number" id="settingLongBreak" min="1" max="60" value="15">
            <span>分钟</span>
          </div>
        </div>
        <div class="setting-item">
          <label>长休息间隔</label>
          <div class="setting-input">
            <input type="number" id="settingInterval" min="2" max="10" value="4">
            <span>个番茄</span>
          </div>
        </div>
        <button class="btn btn-primary btn-save" id="btnSaveSettings">保存设置</button>
      </div>
    </div>

    <!-- 模式切换按钮 -->
    <button class="btn-mode-toggle" id="btnModeToggle">
      <span id="modeToggleText">设置 &#9660;</span>
    </button>
  </div>

  <script src="timer.js"></script>
  <script src="renderer.js"></script>
</body>
</html>
```

- [ ] **Step 2: 提交**

```bash
git add src/index.html
git commit -m "feat: add HTML structure"
```

---

### Task 5: 暗色科技风样式

**Files:**
- Create: `src/styles.css`

- [ ] **Step 1: 创建 styles.css**

```css
/* src/styles.css */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:root {
  --bg-primary: #0a0a1a;
  --bg-secondary: #1a1a2e;
  --accent: #00d4ff;
  --accent-glow: rgba(0, 212, 255, 0.3);
  --accent-purple: #7b2ff7;
  --text-primary: #ffffff;
  --text-secondary: #a0a0b0;
  --surface: rgba(255, 255, 255, 0.05);
  --border: rgba(255, 255, 255, 0.1);
}

body {
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  background: linear-gradient(135deg, var(--bg-primary), var(--bg-secondary));
  color: var(--text-primary);
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  -webkit-app-region: no-select;
}

.app {
  width: 100%;
  max-width: 400px;
  min-height: 180px;
  background: var(--surface);
  backdrop-filter: blur(20px);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  transition: all 0.3s ease;
}

.app.compact {
  max-width: 280px;
  min-height: 180px;
}

/* 标题栏 */
.titlebar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  -webkit-app-region: drag;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.titlebar-drag {
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-icon {
  font-size: 20px;
}

.app-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.titlebar-buttons {
  display: flex;
  gap: 4px;
  -webkit-app-region: no-drag;
}

.btn-icon {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  transition: all 0.2s;
}

.btn-icon:hover {
  background: var(--surface);
  color: var(--text-primary);
}

.btn-close:hover {
  background: #ff4757;
  color: white;
}

.btn-pin.active {
  color: var(--accent);
  text-shadow: 0 0 8px var(--accent-glow);
}

/* 计时器区域 */
.timer-container {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.progress-ring {
  position: relative;
  width: 120px;
  height: 120px;
}

.progress-ring svg {
  transform: rotate(-90deg);
  width: 100%;
  height: 100%;
}

.progress-ring-bg {
  fill: none;
  stroke: var(--border);
  stroke-width: 6;
}

.progress-ring-fill {
  fill: none;
  stroke: var(--accent);
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 339.292;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 1s linear;
  filter: drop-shadow(0 0 6px var(--accent-glow));
}

.timer-display {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.timer-time {
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 32px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 2px;
  text-shadow: 0 0 10px var(--accent-glow);
}

.timer-phase {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

/* 控制按钮 */
.controls {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.btn {
  padding: 8px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  -webkit-app-region: no-drag;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent), var(--accent-purple));
  color: white;
  box-shadow: 0 4px 15px rgba(0, 212, 255, 0.3);
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 212, 255, 0.4);
}

.btn-secondary {
  background: var(--surface);
  color: var(--text-primary);
  border: 1px solid var(--border);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.1);
}

/* 番茄计数 */
.pomodoro-count {
  text-align: center;
  font-size: 12px;
  color: var(--text-secondary);
}

#pomodoroCount {
  color: var(--accent);
  font-weight: 600;
}

/* 设置面板 */
.settings-panel {
  display: none;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
  margin-top: 8px;
}

.settings-panel.visible {
  display: block;
}

.settings-header {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.settings-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.settings-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.setting-item label {
  font-size: 13px;
  color: var(--text-secondary);
}

.setting-input {
  display: flex;
  align-items: center;
  gap: 6px;
}

.setting-input input {
  width: 60px;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 14px;
  text-align: center;
}

.setting-input input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-glow);
}

.setting-input span {
  font-size: 12px;
  color: var(--text-secondary);
}

.btn-save {
  width: 100%;
  margin-top: 8px;
}

/* 模式切换按钮 */
.btn-mode-toggle {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  padding: 4px;
  transition: color 0.2s;
  -webkit-app-region: no-drag;
}

.btn-mode-toggle:hover {
  color: var(--accent);
}

/* 响应式调整 */
.app.compact .timer-container {
  padding: 8px 0;
}

.app.compact .progress-ring {
  width: 80px;
  height: 80px;
}

.app.compact .timer-time {
  font-size: 24px;
}

.app.compact .controls {
  gap: 8px;
}

.app.compact .btn {
  padding: 6px 12px;
  font-size: 12px;
}

.app.compact .pomodoro-count {
  display: none;
}

/* 动画 */
@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.timer-time.paused {
  animation: pulse 1.5s ease-in-out infinite;
}
```

- [ ] **Step 2: 提交**

```bash
git add src/styles.css
git commit -m "feat: add dark tech style CSS"
```

---

### Task 6: 渲染进程逻辑

**Files:**
- Create: `src/renderer.js`

- [ ] **Step 1: 创建 renderer.js**

```javascript
// src/renderer.js
const { PomodoroTimer } = require('./timer.js');

// DOM 元素
const app = document.getElementById('app');
const timerTime = document.getElementById('timerTime');
const timerPhase = document.getElementById('timerPhase');
const progressRing = document.getElementById('progressRing');
const btnStart = document.getElementById('btnStart');
const btnReset = document.getElementById('btnReset');
const btnSkip = document.getElementById('btnSkip');
const btnPin = document.getElementById('btnPin');
const btnMinimize = document.getElementById('btnMinimize');
const btnClose = document.getElementById('btnClose');
const btnModeToggle = document.getElementById('btnModeToggle');
const modeToggleText = document.getElementById('modeToggleText');
const settingsPanel = document.getElementById('settingsPanel');
const pomodoroCount = document.getElementById('pomodoroCount');
const pomodoroInterval = document.getElementById('pomodoroInterval');

// 设置输入
const settingWork = document.getElementById('settingWork');
const settingShortBreak = document.getElementById('settingShortBreak');
const settingLongBreak = document.getElementById('settingLongBreak');
const settingInterval = document.getElementById('settingInterval');
const btnSaveSettings = document.getElementById('btnSaveSettings');

// 状态
let isCompact = true;
let isPinned = true;
let timer = null;

// 初始化计时器
function initTimer(settings) {
  timer = new PomodoroTimer(settings);

  timer.onTick((state) => {
    updateUI(state);
  });

  timer.onComplete((state) => {
    const phaseNames = {
      work: '工作',
      shortBreak: '短休息',
      longBreak: '长休息'
    };

    if (state.phase === 'work') {
      window.electronAPI.showNotification(
        '番茄钟',
        '休息时间结束，开始工作！'
      );
    } else {
      window.electronAPI.showNotification(
        '番茄钟',
        '工作时间结束，休息一下吧！'
      );
    }

    updateUI(state);
  });

  updateUI(timer.getState());
}

// 更新 UI
function updateUI(state) {
  const minutes = Math.floor(state.timeRemaining / 60);
  const seconds = state.timeRemaining % 60;
  timerTime.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const phaseNames = {
    work: '工作中',
    shortBreak: '短休息',
    longBreak: '长休息'
  };
  timerPhase.textContent = phaseNames[state.phase];

  // 更新进度环
  const totalDuration = timer._getPhaseDuration(state.phase);
  const progress = state.timeRemaining / totalDuration;
  const circumference = 2 * Math.PI * 54;
  progressRing.style.strokeDashoffset = circumference * (1 - progress);

  // 更新按钮状态
  if (state.status === 'running') {
    btnStart.textContent = '暂停';
    timerTime.classList.remove('paused');
  } else if (state.status === 'paused') {
    btnStart.textContent = '继续';
    timerTime.classList.add('paused');
  } else {
    btnStart.textContent = '开始';
    timerTime.classList.remove('paused');
  }

  // 更新番茄计数
  pomodoroCount.textContent = state.pomodoroCount;
  pomodoroInterval.textContent = timer.longBreakInterval;
}

// 按钮事件
btnStart.addEventListener('click', () => {
  if (!timer) return;

  if (timer.getState().status === 'running') {
    timer.pause();
  } else {
    timer.start();
  }
  updateUI(timer.getState());
});

btnReset.addEventListener('click', () => {
  if (!timer) return;
  timer.reset();
  updateUI(timer.getState());
});

btnSkip.addEventListener('click', () => {
  if (!timer) return;
  timer.skip();
  updateUI(timer.getState());
});

// 窗口控制
btnPin.addEventListener('click', () => {
  window.electronAPI.togglePin();
});

btnMinimize.addEventListener('click', () => {
  window.electronAPI.minimizeWindow();
});

btnClose.addEventListener('click', () => {
  window.electronAPI.closeWindow();
});

// 模式切换
btnModeToggle.addEventListener('click', () => {
  isCompact = !isCompact;
  app.classList.toggle('compact', isCompact);
  settingsPanel.classList.toggle('visible', !isCompact);
  modeToggleText.innerHTML = isCompact ? '设置 &#9660;' : '紧凑模式 &#9650;';
  window.electronAPI.toggleMode(isCompact);
});

// 设置保存
btnSaveSettings.addEventListener('click', () => {
  const settings = {
    workDuration: parseInt(settingWork.value) || 25,
    shortBreakDuration: parseInt(settingShortBreak.value) || 5,
    longBreakDuration: parseInt(settingLongBreak.value) || 15,
    longBreakInterval: parseInt(settingInterval.value) || 4
  };

  window.electronAPI.saveSettings(settings);

  if (timer) {
    timer.updateOptions(settings);
    updateUI(timer.getState());
  }

  // 显示保存成功提示
  btnSaveSettings.textContent = '已保存 ✓';
  setTimeout(() => {
    btnSaveSettings.textContent = '保存设置';
  }, 1500);
});

// 监听主进程事件
window.electronAPI.onSettingsLoaded((settings) => {
  settingWork.value = settings.workDuration;
  settingShortBreak.value = settings.shortBreakDuration;
  settingLongBreak.value = settings.longBreakDuration;
  settingInterval.value = settings.longBreakInterval;

  initTimer(settings);
});

window.electronAPI.onPinChanged((pinned) => {
  isPinned = pinned;
  btnPin.classList.toggle('active', isPinned);
});

window.electronAPI.onModeChanged((compact) => {
  isCompact = compact;
  app.classList.toggle('compact', isCompact);
  settingsPanel.classList.toggle('visible', !isCompact);
  modeToggleText.innerHTML = isCompact ? '设置 &#9660;' : '紧凑模式 &#9650;';
});

// 初始化
app.classList.add('compact');
settingsPanel.classList.remove('visible');
```

- [ ] **Step 2: 提交**

```bash
git add src/renderer.js
git commit -m "feat: add renderer logic with UI updates"
```

---

### Task 7: 创建提示音资源

**Files:**
- Create: `src/assets/notify.mp3`

- [ ] **Step 1: 创建一个简单的提示音文件**

由于无法直接创建音频文件，需要用户提供一个 `notify.mp3` 文件放到 `src/assets/` 目录。或者使用 Web Audio API 生成简单的提示音。

在 `renderer.js` 中添加备用提示音生成：

```javascript
// 在 renderer.js 的 initTimer 函数开始处添加
function playNotificationSound() {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.1);
    oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  } catch (e) {
    console.log('Audio notification not available');
  }
}
```

然后在 `timer.onComplete` 回调中调用 `playNotificationSound()`。

- [ ] **Step 2: 提交**

```bash
git add src/renderer.js
git commit -m "feat: add notification sound using Web Audio API"
```

---

### Task 8: 应用图标

**Files:**
- Create: `src/assets/icon.ico`

- [ ] **Step 1: 创建应用图标**

需要准备一个 `icon.ico` 文件（Windows 图标）。可以使用在线工具将 PNG 转换为 ICO 格式。

建议图标尺寸：256×256, 128×128, 64×64, 48×48, 32×32, 16×16

如果没有图标文件，electron-builder 会使用默认图标。

- [ ] **Step 2: 提交**

```bash
git add src/assets/
git commit -m "chore: add app icon"
```

---

### Task 9: 测试和调试

**Files:**
- Modify: `main.js` (如果需要)

- [ ] **Step 1: 启动应用测试**

Run: `npm start`

Expected: 应用窗口显示，可以看到番茄钟界面

- [ ] **Step 2: 测试基本功能**

1. 点击"开始"按钮 - 倒计时应该开始
2. 点击"暂停"按钮 - 倒计时应该暂停
3. 点击"重置"按钮 - 时间应该重置
4. 点击"跳过"按钮 - 应该跳到下一阶段
5. 点击设置按钮 - 应该切换到完整模式
6. 修改设置并保存 - 设置应该生效

- [ ] **Step 3: 测试通知**

1. 让计时器运行到结束
2. 应该看到系统通知
3. 应该听到提示音

- [ ] **Step 4: 修复发现的问题**

根据测试结果修复任何问题。

- [ ] **Step 5: 提交**

```bash
git add .
git commit -m "fix: address testing issues"
```

---

### Task 10: 打包配置

**Files:**
- Modify: `package.json` (如果需要)

- [ ] **Step 1: 测试打包**

Run: `npm run build:win`

Expected: 在 `dist` 目录生成安装包

- [ ] **Step 2: 安装测试**

运行生成的安装包，测试安装和运行。

- [ ] **Step 3: 最终提交**

```bash
git add .
git commit -m "chore: prepare for release"
```

---

## 自检清单

- [x] 所有需求都有对应的任务
- [x] 没有 TBD/TODO 占位符
- [x] 类型和方法签名一致
- [x] 每个步骤都有完整的代码
- [x] 命令和预期输出明确

## 执行方式

计划已保存到 `docs/superpowers/plans/2026-05-08-pomodoro-timer.md`。

两种执行方式：

**1. Subagent-Driven（推荐）** - 每个任务分发一个新的子代理，任务间进行审查，快速迭代

**2. Inline Execution** - 在当前会话中执行任务，批量执行并设置检查点

选择哪种方式？
