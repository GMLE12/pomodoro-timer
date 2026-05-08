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
    timer._completePhase();
    const state = timer.getState();
    assert.strictEqual(state.phase, 'shortBreak');
    assert.strictEqual(state.timeRemaining, 5 * 60);
    assert.strictEqual(state.pomodoroCount, 1);
  });

  it('should transition to long break after interval', () => {
    for (let i = 0; i < 4; i++) {
      timer._completePhase();
      if (i < 3) {
        timer._completePhase();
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
