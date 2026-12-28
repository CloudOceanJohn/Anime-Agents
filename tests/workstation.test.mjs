import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { startWorkstationServer } from '../server/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

test('AGY-Anime-Agents v2 end-to-end workstation, PTY, worktree, agy CLI, and Office MCP', async (t) => {
  const tempHome = makeTempDir('anime-v2-home-');
  const tempRepo = makeTempDir('anime-v2-repo-');

  // Initialize a clean temp git repository for Worktree testing
  execFileSync('git', ['init', '-b', 'main'], { cwd: tempRepo });
  execFileSync('git', ['config', 'user.email', 'anime@test.local'], { cwd: tempRepo });
  execFileSync('git', ['config', 'user.name', 'Anime Tester'], { cwd: tempRepo });
  fs.writeFileSync(path.join(tempRepo, 'README.md'), '# Test Repo\n', 'utf8');
  execFileSync('git', ['add', '.'], { cwd: tempRepo });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: tempRepo });

  const srv = await startWorkstationServer({
    port: 0,
    host: '127.0.0.1',
    startDir: tempRepo,
    homeDir: tempHome,
  });

  t.after(() => {
    srv.close();
    fs.rmSync(tempHome, { recursive: true, force: true });
    fs.rmSync(tempRepo, { recursive: true, force: true });
  });

  const authHeaders = {
    'Content-Type': 'application/json',
    'X-Anime-Token': srv.token,
  };

  // 1. Auth token boundary (read-only vs full control)
  const roState = await fetch(`${srv.url}/api/state`).then((r) => r.json());
  assert.equal(roState.auth.readOnly, true, 'Missing token must be read-only');
  const blockedLaunch = await fetch(`${srv.url}/api/agents/launch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd: tempRepo }),
  });
  assert.equal(blockedLaunch.status, 401, 'Unauthenticated launch must return 401');

  const rwState = await fetch(`${srv.url}/api/state`, { headers: authHeaders }).then((r) => r.json());
  assert.equal(rwState.auth.readOnly, false, 'Valid token unlocks full control');
  assert.equal(rwState.v2.ptyAvailable, true, 'node-pty should be available');
  assert.equal(rwState.v2.layout.decor.length, 0, 'Default layout should have zero emoji pets/decor');
  assert.equal(typeof rwState.v2.providers.agy.installed, 'boolean', 'agy provider should report boolean installed');
  assert.equal(typeof rwState.v2.providers.codex.installed, 'boolean', 'codex provider should report boolean installed');
  assert.equal(typeof rwState.v2.providers.claude.installed, 'boolean', 'claude provider should report boolean installed');
  assert.equal(rwState.v2.providers.agy.installed, true, 'agy provider should be detected');
  assert.equal(rwState.v2.v2Settings.floorScope, 'active', 'Default floorScope should be active (not cluttered with 48h history)');

  // 2. Directories CRUD
  const addDirRes = await fetch(`${srv.url}/api/directories`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ action: 'add', path: tempRepo, name: 'TestRepo', area: 'claude' }),
  }).then((r) => r.json());
  assert.equal(addDirRes.ok, true);
  assert.equal(addDirRes.directory.area, 'claude');

  // 3. PC Shell PTY + WebSocket stream + File upload into terminal
  const shellRes = await fetch(`${srv.url}/api/pc-shells/open`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ area: 'claude', seatIndex: 2, cwd: tempRepo }),
  }).then((r) => r.json());
  assert.equal(shellRes.ok, true);
  const shellId = shellRes.shell.id;

  const wsTerm = new WebSocket(`ws://127.0.0.1:${srv.port}/ws/terminal/${shellId}?token=${srv.token}`);
  let termOutput = '';
  await new Promise((resolve, reject) => {
    wsTerm.on('open', resolve);
    wsTerm.on('error', reject);
  });
  wsTerm.on('message', (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.data) termOutput += msg.data;
  });
  wsTerm.send(JSON.stringify({ type: 'input', data: 'echo ANIME_SHELL_OK_2026\r' }));
  for (let i = 0; i < 30 && !termOutput.includes('ANIME_SHELL_OK_2026'); i++) await sleep(100);
  assert.match(termOutput, /ANIME_SHELL_OK_2026/, 'PC Shell PTY should echo command over WebSocket');

  // Upload file into PC Shell terminal
  const uploadRes = await fetch(`${srv.url}/api/agents/upload-file`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      ptyId: shellId,
      filename: 'hello.txt',
      base64Data: Buffer.from('anime upload test').toString('base64'),
    }),
  }).then((r) => r.json());
  assert.equal(uploadRes.ok, true);
  assert.equal(fs.existsSync(uploadRes.file.path), true);
  wsTerm.close();
  await fetch(`${srv.url}/api/pc-shells/close`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ shellId }),
  });

  // 4. Live `agy` CLI launch with isolated Git Worktree + Theater WebSocket + Office MCP
  assert.equal(srv.runtime.agyInfo.installed, true, 'agy CLI should be detected');

  const officeWs = new WebSocket(`ws://127.0.0.1:${srv.port}/ws/office?token=${srv.token}`);
  const theaterEvents = [];
  await new Promise((resolve, reject) => {
    officeWs.on('open', resolve);
    officeWs.on('error', reject);
  });
  officeWs.on('message', (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.type === 'theater') theaterEvents.push(msg.event);
  });

  const ag1Res = await fetch(`${srv.url}/api/agents/launch`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      cwd: tempRepo,
      personaId: 'gemini',
      nickname: 'Gemini-TestA',
      useWorktree: true,
      branchName: 'feat-test-wt',
    }),
  }).then((r) => r.json());
  assert.equal(ag1Res.ok, true);
  const ag1 = ag1Res.agent;
  assert.equal(ag1.hasTask, false, 'Blank agent launched without initialPrompt starts as draft (not cluttering HQ floor yet)');
  assert.ok(ag1.worktree?.worktreePath, 'Worktree should be created for agent 1');
  assert.equal(fs.existsSync(ag1.worktree.worktreePath), true);

  // Verify draft agent is NOT on the HQ floor yet, and IMMEDIATELY appears on her desk once a task is given!
  const beforeTaskSnap = await fetch(`${srv.url}/api/state`, { headers: authHeaders }).then((r) => r.json());
  const gemBefore = beforeTaskSnap.snapshot.squads.find((s) => s.personaId === 'gemini');
  assert.equal(gemBefore.members.some((m) => m.memberId === ag1.id), false, 'Draft agent should wait until user sends a task');

  await fetch(`${srv.url}/api/agents/send`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ agentId: ag1.id, text: '帮我检查一下 README.md', pressEnter: false }),
  });
  await sleep(100);
  const afterTaskSnap = await fetch(`${srv.url}/api/state`, { headers: authHeaders }).then((r) => r.json());
  const gemAfter = afterTaskSnap.snapshot.squads.find((s) => s.personaId === 'gemini');
  assert.equal(gemAfter.members.some((m) => m.memberId === ag1.id && m.isManaged), true, 'Once user gives a task, brand-new employee must immediately appear on HQ floor!');
  assert.ok(
    theaterEvents.some((e) => e.type === 'agent_activated' && e.agentId === ag1.id),
    'Giving first task must emit agent_activated theater event'
  );

  // Launch second live `agy` agent to test inter-agent Office MCP messaging
  const ag2Res = await fetch(`${srv.url}/api/agents/launch`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      cwd: tempRepo,
      personaId: 'claude',
      nickname: 'Claude-TestB',
    }),
  }).then((r) => r.json());
  assert.equal(ag2Res.ok, true);
  const ag2 = ag2Res.agent;

  // Give PTYs a brief moment to boot `agy`
  await sleep(600);

  // Retrieve agent 1's per-agent MCP token from runtime
  const ag1Runtime = srv.runtime.agents.get(ag1.id);
  assert.ok(ag1Runtime?.mcpToken, 'Agent 1 should have a per-agent MCP token');

  // Verify `/mcp` rejects bad token (and browser token!)
  const badMcp = await fetch(`${srv.url}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${srv.token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(badMcp.status, 401, 'Browser token must NOT work on /mcp');

  const mcpCall = async (method, params = {}) => {
    const resp = await fetch(`${srv.url}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ag1Runtime.mcpToken}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
    });
    assert.equal(resp.status, 200);
    return resp.json();
  };

  const toolsList = await mcpCall('tools/list');
  assert.ok(toolsList.result.tools.length >= 20, `Expected >=20 MCP tools, got ${toolsList.result.tools.length}`);

  // MCP `list_agents`
  const listResp = await mcpCall('tools/call', { name: 'list_agents', arguments: {} });
  const parsedAgents = JSON.parse(listResp.result.content[0].text);
  assert.equal(parsedAgents.count, 2);
  assert.equal(parsedAgents.selfAgentId, ag1.id);

  // MCP `launch_agent` with provider: 'codex' -> spawns a real live Codex agent in the gpt wing!
  const mcpLaunchCodex = await mcpCall('tools/call', {
    name: 'launch_agent',
    arguments: { provider: 'codex', cwd: tempRepo, nickname: 'Codex-MCP-Audit' },
  });
  assert.equal(mcpLaunchCodex.result.isError, undefined, 'MCP launch_agent(codex) should succeed');
  const launchedCodex = JSON.parse(mcpLaunchCodex.result.content[0].text).launched;
  assert.equal(launchedCodex.provider, 'codex');
  assert.equal(launchedCodex.personaId, 'gpt');
  assert.equal(launchedCodex.state, 'ready', 'Newly launched live agent should stay seated at desk (ready)');

  // Verify the live Codex agent stays running (did NOT crash from invalid CLI flags!) and appears in the HQ snapshot gpt wing
  await sleep(900);
  const codexRt = srv.runtime.agents.get(launchedCodex.id);
  assert.ok(codexRt && !codexRt.exited, `Live Codex PTY must stay running (exitCode=${codexRt?.exitCode})`);
  const snapWithCodex = await fetch(`${srv.url}/api/state`, { headers: authHeaders }).then((r) => r.json());
  const gptWing = snapWithCodex.snapshot.squads.find((s) => s.personaId === 'gpt');
  assert.ok(gptWing.members.some((m) => m.memberId === launchedCodex.id && m.isManaged && m.state === 'ready'));

  // Close the MCP-launched Codex agent cleanly
  await mcpCall('tools/call', { name: 'close_agent', arguments: { agentId: launchedCodex.id } });

  // MCP `send_message` -> fires visual `agent_message_show` theater event!
  const msgResp = await mcpCall('tools/call', {
    name: 'send_message',
    arguments: { targetAgentId: ag2.id, message: '测试通过啦，准备合并！', pressEnter: false },
  });
  assert.equal(msgResp.result.isError, undefined);
  await sleep(150);
  assert.ok(
    theaterEvents.some((e) => e.type === 'agent_message_show' && e.fromAgentId === ag1.id && e.toAgentId === ag2.id),
    'send_message must emit agent_message_show theater event'
  );

  // MCP `edit_layout` + `undo_layout_edit`
  const beforeDecorCount = srv.store.getLayout().decor.length;
  await mcpCall('tools/call', {
    name: 'edit_layout',
    arguments: { addDecor: [{ catalogId: 'prop_boba', x: 48, y: 76, label: '测试奶茶车' }] },
  });
  assert.equal(srv.store.getLayout().decor.length, beforeDecorCount + 1);
  await mcpCall('tools/call', { name: 'undo_layout_edit', arguments: {} });
  assert.equal(srv.store.getLayout().decor.length, beforeDecorCount);

  // MCP permission group enforcement: set layout to `read`, write must fail immediately
  await fetch(`${srv.url}/api/v2/settings`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ mcpGroups: { layout: 'read' } }),
  });
  const deniedEdit = await mcpCall('tools/call', {
    name: 'edit_layout',
    arguments: { addDecor: [{ catalogId: 'prop_boba', x: 40, y: 70 }] },
  });
  assert.equal(deniedEdit.result.isError, true, 'Write tool must be blocked in read-only MCP group mode');

  // 5. StatusLine telemetry bridge script (`scripts/agy-statusline-bridge.mjs`) — run async so server event loop handles POST!
  const slScript = path.join(PKG_ROOT, 'scripts', 'agy-statusline-bridge.mjs');
  const slPayload = {
    conversation_id: 'test-conv-999',
    conversation_title: 'Test Live Context Bar',
    model: { id: 'gemini-4-neon-high', display_name: 'Gemini Neon (High)', effort: 'high' },
    context_window: {
      total_input_tokens: 45000,
      total_output_tokens: 12000,
      context_window_size: 1000000,
      used_percentage: 27.5,
      remaining_percentage: 72.5,
    },
    agent_state: 'working',
    tool_confirmation_pending: true,
    subagents: [{ name: 'Code Researcher', role: 'research', status: 'running' }],
    cost: { total_usd: 0.18, subagent_usd: 0.02 },
  };
  const slRun = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [slScript], {
      env: {
        ...process.env,
        ANIME_AGENTS_SERVER_URL: srv.url,
        ANIME_AGENTS_AGENT_ID: ag1.id,
        ANIME_AGENTS_AGENT_LABEL: ag1.nickname,
        ANIME_AGENTS_BRIDGE_SECRET: srv.runtime.bridgeSecret,
      },
    });
    let stdout = '';
    child.stdout.on('data', (c) => { stdout += String(c); });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, stdout }));
    child.stdin.end(JSON.stringify(slPayload));
  });
  assert.equal(slRun.status, 0);
  assert.match(slRun.stdout, /ctx 28%/);
  assert.equal(ag1Runtime.contextWindow.usedPct, 27.5);
  assert.equal(ag1Runtime.toolConfirmationPending, true);
  assert.equal(ag1Runtime.subagents.length, 1);

  // 5a-bis. Resuming an already-running conversationId must return the existing agent (zero duplicate PTY!)
  const resumeDup = await fetch(`${srv.url}/api/agents/launch`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ cwd: tempRepo, resumeConversationId: 'test-conv-999' }),
  }).then((r) => r.json());
  assert.equal(resumeDup.ok, true);
  assert.equal(resumeDup.agent.id, ag1.id, 'Resuming live conversation must reuse existing agent');
  assert.equal(resumeDup.agent.alreadyRunning, true);

  // 5b. Verify per-agent stdio MCP bridge (`bin/anime-office-mcp-bridge.mjs`)
  const bridgeScript = path.join(PKG_ROOT, 'bin', 'anime-office-mcp-bridge.mjs');
  const bridgeResp = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bridgeScript], {
      env: {
        ...process.env,
        ANIME_AGENTS_SERVER_URL: srv.url,
        ANIME_AGENTS_AGENT_ID: ag1.id,
        ANIME_AGENTS_MCP_TOKEN: ag1Runtime.mcpToken,
      },
    });
    let out = '';
    child.stdout.on('data', (c) => {
      out += String(c);
      if (out.includes('\n')) {
        child.kill();
        resolve(JSON.parse(out.split('\n')[0]));
      }
    });
    child.on('error', reject);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 42, method: 'tools/list', params: {} }) + '\n');
  });
  assert.equal(bridgeResp.id, 42);
  assert.ok(bridgeResp.result.tools.length >= 19, 'Stdio MCP bridge should return live Anime Office tools');

  // 5c. Verify shared-daemon dynamic server registry fallback in stdio MCP bridge (no env token!)
  const sharedBridgeResp = await new Promise((resolve, reject) => {
    const cleanEnv = { ...process.env, ANIME_AGENTS_HOME: tempHome };
    delete cleanEnv.ANIME_AGENTS_SERVER_URL;
    delete cleanEnv.ANIME_AGENTS_AGENT_ID;
    delete cleanEnv.ANIME_AGENTS_MCP_TOKEN;
    const child = spawn(process.execPath, [bridgeScript], { env: cleanEnv });
    let out = '';
    child.stdout.on('data', (c) => {
      out += String(c);
      if (out.includes('\n')) {
        child.kill();
        resolve(JSON.parse(out.split('\n')[0]));
      }
    });
    child.on('error', reject);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 43, method: 'tools/list', params: {} }) + '\n');
  });
  assert.equal(sharedBridgeResp.id, 43);
  assert.ok(sharedBridgeResp.result.tools.length >= 19, 'Shared-daemon fallback bridge should discover live local server');

  // 6. Dirty Git Worktree decision flow on close
  fs.writeFileSync(path.join(ag1.worktree.worktreePath, 'uncommitted.txt'), 'wip work\n', 'utf8');
  const closeAuto = await fetch(`${srv.url}/api/agents/close`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ agentId: ag1.id, worktreeAction: 'auto' }),
  }).then((r) => r.json());
  assert.equal(closeAuto.needsWorktreeDecision, true, 'Dirty worktree must ask before closing');
  assert.equal(closeAuto.worktreeStatus.dirtyCount, 1);

  const closePark = await fetch(`${srv.url}/api/agents/close`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ agentId: ag1.id, worktreeAction: 'park' }),
  }).then((r) => r.json());
  assert.equal(closePark.ok, true);
  assert.equal(closePark.worktreeResult.action, 'parked');
  assert.equal(fs.existsSync(ag1.worktree.worktreePath), false, 'Parked worktree folder should be removed');

  // Per-agent MCP token must be revoked immediately after agent exits/closes!
  const revokedMcp = await fetch(`${srv.url}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ag1Runtime.mcpToken}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }),
  });
  assert.equal(revokedMcp.status, 401, 'Closed agent MCP token must be revoked immediately');

  // Close agent 2 cleanly
  await fetch(`${srv.url}/api/agents/close`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ agentId: ag2.id }),
  });
  officeWs.close();
});
