import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveBinaryPath } from '../server/agy-runtime.mjs';
import { scanAiProcesses } from '../server/scanner.mjs';
import { scanAiProcesses as scanAiProcessesV1 } from '../agents-plugins/server/scanner.mjs';
import {
  AnimeAudioEngine,
  RADIO_MOODS,
  buildRadioSong,
  computeSceneMood,
} from '../web/src/audio-engine.js';

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Issue #1: Windows CLI resolution supports .exe > .cmd > .bat shims and %APPDATA%\\npm', (t) => {
  const dirA = makeTempDir('win-bin-a-');
  const dirB = makeTempDir('win-bin-b-');
  const fakeAppData = makeTempDir('win-appdata-');
  const npmDir = path.join(fakeAppData, 'npm');
  fs.mkdirSync(npmDir, { recursive: true });
  t.after(() => {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
    fs.rmSync(fakeAppData, { recursive: true, force: true });
  });

  // 1. npm .cmd shim on PATH (like @openai/codex & @anthropic-ai/claude-code on Windows 11)
  const codexCmd = path.join(dirA, 'codex.cmd');
  fs.writeFileSync(codexCmd, '@echo off\r\n', 'utf8');
  const resolvedCodex = resolveBinaryPath('codex', [], {
    platform: 'win32',
    pathEnv: `${dirA};${dirB}`,
    homeDir: dirB,
    appData: fakeAppData,
  });
  assert.equal(resolvedCodex, codexCmd, 'should resolve codex.cmd on win32 PATH');

  // 2. .bat fallback when neither .exe nor .cmd exists
  const claudeBat = path.join(dirB, 'claude.bat');
  fs.writeFileSync(claudeBat, '@echo off\r\n', 'utf8');
  const resolvedClaude = resolveBinaryPath('claude', [], {
    platform: 'win32',
    pathEnv: `${dirA};${dirB}`,
    homeDir: dirB,
    appData: fakeAppData,
  });
  assert.equal(resolvedClaude, claudeBat, 'should fall back to .bat shim on win32 PATH');

  // 3. Real .exe takes precedence over .cmd in the same directory
  const codexExe = path.join(dirA, 'codex.exe');
  fs.writeFileSync(codexExe, 'MZ', 'utf8');
  const resolvedExeWins = resolveBinaryPath('codex', [], {
    platform: 'win32',
    pathEnv: `${dirA};${dirB}`,
    homeDir: dirB,
    appData: fakeAppData,
  });
  assert.equal(resolvedExeWins, codexExe, 'real .exe must beat .cmd shim in same PATH entry');

  // 4. Resolves shim inside %APPDATA%\\npm even if PATH is minimal
  const dsCmd = path.join(npmDir, 'deepseek.cmd');
  fs.writeFileSync(dsCmd, '@echo off\r\n', 'utf8');
  const resolvedAppData = resolveBinaryPath('deepseek', [], {
    platform: 'win32',
    pathEnv: '',
    homeDir: dirB,
    appData: fakeAppData,
  });
  assert.equal(resolvedAppData, dsCmd, 'should find .cmd shim in %APPDATA%\\npm');
});

test('Issue #1: scanAiProcesses("win32") always returns all four persona arrays in v2 & v1 plugin', () => {
  for (const [label, fn] of [['v2 server/scanner.mjs', scanAiProcesses], ['v1 agents-plugins/server/scanner.mjs', scanAiProcessesV1]]) {
    const res = fn('win32');
    assert.deepEqual(res.procs, [], `${label}: procs should be empty on win32`);
    assert.deepEqual(
      res.liveByPersona,
      { gemini: [], gpt: [], claude: [], deepseek: [] },
      `${label}: liveByPersona must retain all 4 persona keys as arrays`,
    );
    assert.equal(res.liveByPersona.gpt.some(() => true), false);
    assert.equal(res.liveByPersona.claude.some(() => true), false);
  }
});

test('Issue #2: Office Radio v2 builds deterministic 8-bar A/B songs with drums, arp, fills & scene-aware moods', () => {
  assert.equal(RADIO_MOODS[0].id, 'auto', 'Auto scene-aware mood should be first option');

  // 1. Deterministic song generation & A/B section structure
  const song1 = buildRadioSong('sunny', 'SAKURA-420');
  const song2 = buildRadioSong('sunny', 'SAKURA-420');
  assert.equal(song1.totalSteps, 64, 'Song should be 64 eighth-note steps (8 bars: 4A + 4B)');
  assert.deepEqual(song1.steps, song2.steps, 'Same mood+seed must generate identical song');

  const secA = song1.steps.filter((s) => s.section === 'A');
  const secB = song1.steps.filter((s) => s.section === 'B');
  assert.equal(secA.length, 32);
  assert.equal(secB.length, 32);
  assert.ok(song1.steps.some((s) => s.kick), 'Track must contain kick drum hits');
  assert.ok(song1.steps.some((s) => s.snare), 'Track must contain snare/brush hits');
  assert.ok(song1.steps.some((s) => s.hat > 0), 'Track must contain hi-hat groove');
  assert.ok(song1.steps.some((s) => s.arp !== null), 'Track must contain counter-melody / arp layer');
  assert.ok(song1.steps.some((s) => s.isFill), 'Track must include turnaround fill bars');
  assert.notDeepEqual(secA[0].chord, secB[0].chord, 'Section B must introduce harmonic progression change');

  // 2. Scene-aware mood selection
  assert.equal(computeSceneMood({ workingCount: 0, timeScene: 'sunny' }), 'sunny');
  assert.equal(computeSceneMood({ workingCount: 1, timeScene: 'cyber' }), 'cyber');
  assert.equal(computeSceneMood({ workingCount: 3, timeScene: 'sunny' }), 'turbo');
  assert.equal(computeSceneMood({ workingCount: 1, turboCount: 1, timeScene: 'cyber' }), 'turbo');
  assert.equal(computeSceneMood({ workingCount: 3, waitingApprovalCount: 1, timeScene: 'cyber' }), 'sunset');
  assert.equal(computeSceneMood({ workingCount: 2, errorCount: 1, timeScene: 'sunny' }), 'sunset');

  // 3. Engine state & mode cycling without browser AudioContext
  const engine = new AnimeAudioEngine();
  assert.equal(engine.radioMood, 'auto');
  engine.updateSceneContext({ workingCount: 4, turboCount: 1, timeScene: 'cyber' });
  assert.equal(engine.resolvedMood, 'turbo', 'Auto mode updates resolvedMood when idle');
  engine.updateSceneContext({ waitingApprovalCount: 1 });
  assert.equal(engine.resolvedMood, 'sunset', 'Approval pending smoothly shifts mood to warm sunset jazz');
  const cycled = engine.cycleMood();
  assert.equal(cycled, 'sunny');
  const newSeed = engine.rerollSeed();
  assert.match(newSeed, /^[A-Z]+-\d{3}$/);
});
