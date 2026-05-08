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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PomodoroTimer };
} else {
  window.PomodoroTimer = PomodoroTimer;
}
