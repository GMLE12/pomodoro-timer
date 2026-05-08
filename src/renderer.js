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

// 提示音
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

// 初始化计时器
function initTimer(settings) {
  timer = new PomodoroTimer(settings);

  timer.onTick((state) => {
    updateUI(state);
  });

  timer.onComplete((state) => {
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

    playNotificationSound();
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
