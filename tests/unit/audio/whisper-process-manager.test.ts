/**
 * WhisperProcessManager — start() fail-fast verification.
 *
 * Demonstrates three behaviors:
 *  1. Missing whisper_server module → start() rejects in <2s (not the 30s timeout).
 *  2. Working sidecar ("Server started") → start() resolves normally.
 *  3. Runtime crash AFTER successful startup → existing handleCrash/restart path.
 *
 * `spawn` is mocked so no real Python process is ever launched.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventEmitter } from 'events';
import { WhisperProcessManager } from '../../../src/main/audio/whisper-process-manager';
import type { WhisperConfig } from '../../../src/shared/types/audio.types';

const CONFIG: WhisperConfig = {
  model: 'base',
  language: 'en',
  computeType: 'int8',
  device: 'cpu',
  cpuThreads: 0,
  vadFilter: true,
};

/** Minimal stand-in for a spawned ChildProcess. */
class FakeChildProcess extends EventEmitter {
  pid: number;
  stdout = new EventEmitter();
  stderr = new EventEmitter();

  constructor(pid: number) {
    super();
    this.pid = pid;
  }

  kill(): boolean {
    setTimeout(() => this.emit('exit', null, 'SIGTERM'), 0);
    return true;
  }
}

const spawnedProcesses: FakeChildProcess[] = [];

vi.mock('child_process', () => ({
  spawn: () => {
    const proc = new FakeChildProcess(9000 + spawnedProcesses.length);
    spawnedProcesses.push(proc);
    return proc;
  },
}));

function createMockDeps() {
  const events: Array<{ event: string; data: unknown }> = [];
  return {
    events,
    logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} } as never,
    eventBus: {
      emit: (event: string, data: unknown) => {
        events.push({ event, data });
      },
    } as never,
  };
}

describe('WhisperProcessManager.start() fail-fast', () => {
  let manager: WhisperProcessManager;
  let deps: ReturnType<typeof createMockDeps>;

  beforeEach(() => {
    deps = createMockDeps();
    manager = new WhisperProcessManager(deps.logger, deps.eventBus, CONFIG);
    spawnedProcesses.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fails fast (<2s) when whisper_server module is missing', async () => {
    const startedAt = Date.now();

    const startPromise = manager.start();
    const proc = spawnedProcesses[0]!;

    // Simulate `python -m whisper_server` when the module is not installed:
    // stderr reports the missing module, process exits immediately with code 1.
    proc.stderr.emit('data', Buffer.from('python: No module named whisper_server'));
    proc.emit('exit', 1, null);

    // Await the actual rejection. If the fail-fast fix were absent, this would
    // hang until vitest's timeout (start() would wait on the 30s timer).
    const err = await startPromise.then(
      () => {
        throw new Error('expected start() to reject');
      },
      (e: unknown) => e as Error,
    );

    const elapsed = Date.now() - startedAt;

    expect(err.message).toMatch(/whisper_server module is installed/);
    expect(err.message).toMatch(/No module named whisper_server/);
    expect(elapsed).toBeLessThan(2_000);
    expect(manager.state).toBe('error');
    expect(manager.getInfo().lastError).toContain('No module named whisper_server');
  });

  it('resolves normally when the sidecar reports "Server started"', async () => {
    const startPromise = manager.start();
    const proc = spawnedProcesses[0]!;

    proc.stdout.emit('data', Buffer.from('Server started on port: 4321'));

    await expect(startPromise).resolves.toBeUndefined();
    expect(manager.state).toBe('running');
    expect(manager.getInfo().port).toBe(4321);

    await manager.stop();
    expect(manager.state).toBe('stopped');
  });

  it('keeps the runtime-crash restart path after a successful startup', async () => {
    vi.useFakeTimers();

    const startPromise = manager.start();
    const proc = spawnedProcesses[0]!;

    proc.stdout.emit('data', Buffer.from('Server started on port: 1234'));
    await expect(startPromise).resolves.toBeUndefined();
    expect(manager.state).toBe('running');

    // Runtime crash AFTER successful startup: state was 'running' and the promise
    // already settled, so the fail-fast branch must NOT fire — handleCrash runs.
    proc.emit('exit', 1, null);
    expect(manager.state).toBe('restarting');

    // Restart is scheduled (2s) and re-runs start(), spawning a second process.
    vi.advanceTimersByTime(2_000);
    expect(spawnedProcesses.length).toBe(2);
    expect(manager.state).toBe('starting');
  });
});
