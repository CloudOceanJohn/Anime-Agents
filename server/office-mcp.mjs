/**
 * Anime Office MCP Server (Streamable HTTP JSON-RPC `/mcp` endpoint).
 * Full `pixel-agents` Office MCP parity built natively for Antigravity CLI (`agy`):
 *  - Per-agent revocable Bearer token authentication (isolated per launched agent)
 *  - Tool group permissions: `off` | `read` | `full` + per-tool overrides (instant effect)
 *  - 21 interactive tools across 6 groups:
 *      agents:      list_agents, launch_agent, close_agent, read_agent_terminal, send_message, visit
 *      shells:      list_pc_shells, open_pc_shell, read_pc_shell, type_in_pc_shell, close_pc_shell
 *      directories: list_directories, edit_directories
 *      layout:      get_layout, list_catalog, edit_layout, undo_layout_edit
 *      characters:  list_characters, edit_characters, undo_character_edit
 *      help:        get_feature_guide, tutorial
 *  - Drives live visual shows in the Anime HQ (agent walk-over + dialogue box, visit, layout buildout!)
 */
import { DECOR_CATALOG } from './config-store.mjs';

const TOOL_SPECS = [
  // ── agents ──
  {
    name: 'list_agents',
    group: 'agents',
    mode: 'read',
    description: 'List every active agent in the Anime HQ: id, nickname, directory, git worktree, status, tool activity, subagents, context window remaining %, conversation title, seat/wing, character, and which agent is yourself.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'launch_agent',
    group: 'agents',
    mode: 'write',
    description: 'Spawn a new live AI CLI employee (Gemini via "agy", OpenAI Codex/GPT via "codex", Claude Code via "claude", or "deepseek") into a Directory (or path) so a brand-new animated anime character visibly appears at her desk on the Anime HQ floor with a live interactive terminal and starts working immediately! Use this whenever the user asks to call out / summon / launch another agent (e.g. a new Gemini, Codex, Claude, or DeepSeek) to audit, review, code, or collaborate.',
    inputSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', enum: ['agy', 'claude', 'codex', 'deepseek'], description: 'Which CLI to spawn: agy (Gemini/Antigravity), claude (Claude Code), codex (OpenAI Codex / GPT), or deepseek. Defaults automatically to the chosen persona/wing.' },
        directoryId: { type: 'string', description: 'Saved Directory ID from list_directories' },
        cwd: { type: 'string', description: 'Absolute directory path (alternative to directoryId)' },
        initialPrompt: { type: 'string', description: 'First instruction sent immediately to the launched agent' },
        characterId: { type: 'string', description: 'Character ID from list_characters' },
        personaId: { type: 'string', enum: ['gemini', 'claude', 'gpt', 'deepseek'], description: 'Preferred department wing (gemini, claude, gpt/codex, deepseek)' },
        seatIndex: { type: 'integer', minimum: 0, maximum: 7 },
        nickname: { type: 'string' },
        model: { type: 'string' },
        effort: { type: 'string', enum: ['low', 'medium', 'high', 'xhigh'] },
        permissionMode: { type: 'string', enum: ['ask', 'accept-edits', 'auto', 'plan', 'skip'] },
        useWorktree: { type: 'boolean', description: 'Create an isolated Git Worktree branch for this agent' },
        branchName: { type: 'string' },
        resumeConversationId: { type: 'string' },
      },
    },
  },
  {
    name: 'close_agent',
    group: 'agents',
    mode: 'write',
    description: 'Close a running agent. If it owns a Git Worktree with uncommitted changes, specify worktreeAction ("remove", "park", or "keep").',
    inputSchema: {
      type: 'object',
      required: ['agentId'],
      properties: {
        agentId: { type: 'string' },
        worktreeAction: { type: 'string', enum: ['auto', 'remove', 'park', 'keep'] },
      },
    },
  },
  {
    name: 'read_agent_terminal',
    group: 'agents',
    mode: 'read',
    description: 'Read the plain-text terminal screen of another running agent in the Anime HQ.',
    inputSchema: {
      type: 'object',
      required: ['agentId'],
      properties: {
        agentId: { type: 'string' },
        maxLines: { type: 'integer', minimum: 10, maximum: 200 },
      },
    },
  },
  {
    name: 'send_message',
    group: 'agents',
    mode: 'write',
    description: 'Send a tagged message or keystrokes (e.g. ["y"] or ["Enter"]) to another running agent terminal. Visually walks your anime character over to the recipient and shows an anime dialogue exchange at the bottom of the HQ!',
    inputSchema: {
      type: 'object',
      required: ['targetAgentId'],
      properties: {
        targetAgentId: { type: 'string' },
        message: { type: 'string', description: 'Message text to type into the recipient terminal' },
        keys: { type: 'array', items: { type: 'string' }, description: 'Optional key names to press (e.g. ["y"], ["Enter"], ["Escape"], ["Tab"])' },
        pressEnter: { type: 'boolean', default: true },
      },
    },
  },
  {
    name: 'visit',
    group: 'agents',
    mode: 'write',
    description: 'Walk your anime character to a named spot (lounge, arcade, cafe, atrium, whiteboard, or a department wing) or coordinates (x, y) in the HQ.',
    inputSchema: {
      type: 'object',
      properties: {
        spot: { type: 'string', description: 'Spot name: arcade | lounge | atrium | whiteboard | cafe | coffee | gemini | claude | gpt | deepseek' },
        x: { type: 'number', minimum: 4, maximum: 96 },
        y: { type: 'number', minimum: 20, maximum: 95 },
        emote: { type: 'string' },
        stay: { type: 'boolean', description: 'Stay there until your next turn' },
      },
    },
  },

  // ── shells ──
  {
    name: 'list_pc_shells',
    group: 'shells',
    mode: 'read',
    description: 'List all currently open host PC Shells attached to desks in the Anime HQ.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'open_pc_shell',
    group: 'shells',
    mode: 'write',
    description: 'Open an interactive host shell on a free desk PC in a given wing/area or directory.',
    inputSchema: {
      type: 'object',
      properties: {
        area: { type: 'string', enum: ['gemini', 'claude', 'gpt', 'deepseek'] },
        seatIndex: { type: 'integer', minimum: 0, maximum: 7 },
        cwd: { type: 'string' },
        label: { type: 'string' },
      },
    },
  },
  {
    name: 'read_pc_shell',
    group: 'shells',
    mode: 'read',
    description: 'Read recent plain-text terminal output from an open PC Shell.',
    inputSchema: {
      type: 'object',
      required: ['shellId'],
      properties: {
        shellId: { type: 'string' },
        maxLines: { type: 'integer', minimum: 10, maximum: 200 },
      },
    },
  },
  {
    name: 'type_in_pc_shell',
    group: 'shells',
    mode: 'write',
    description: 'Type a command/text or send keys into an open host PC Shell.',
    inputSchema: {
      type: 'object',
      required: ['shellId'],
      properties: {
        shellId: { type: 'string' },
        text: { type: 'string' },
        keys: { type: 'array', items: { type: 'string' } },
        pressEnter: { type: 'boolean', default: true },
      },
    },
  },
  {
    name: 'close_pc_shell',
    group: 'shells',
    mode: 'write',
    description: 'Close an open host PC Shell.',
    inputSchema: {
      type: 'object',
      required: ['shellId'],
      properties: { shellId: { type: 'string' } },
    },
  },

  // ── directories ──
  {
    name: 'list_directories',
    group: 'directories',
    mode: 'read',
    description: 'List saved project Directories, their bound HQ wing/area, default characters, models, and Git worktree settings.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'edit_directories',
    group: 'directories',
    mode: 'write',
    description: 'Add, update, or remove saved project Directories.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['add', 'update', 'remove'] },
        id: { type: 'string' },
        name: { type: 'string' },
        path: { type: 'string' },
        area: { type: 'string', enum: ['gemini', 'claude', 'gpt', 'deepseek'] },
        defaultCharacterId: { type: 'string' },
        defaultModel: { type: 'string' },
        autoWorktree: { type: 'boolean' },
      },
    },
  },

  // ── layout ──
  {
    name: 'get_layout',
    group: 'layout',
    mode: 'read',
    description: 'Read the current Anime HQ layout: Areas (4 wings), placed furniture/decor/pets, and seat overrides.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_catalog',
    group: 'layout',
    mode: 'read',
    description: 'List all anime office furniture, plants, tech props, and interactive pets available to place in the HQ.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'edit_layout',
    group: 'layout',
    mode: 'write',
    description: 'Add, move, recolor, or remove props/pets or rename Areas in the Anime HQ. Changes animate visually and can be undone via undo_layout_edit.',
    inputSchema: {
      type: 'object',
      properties: {
        addDecor: {
          type: 'array',
          items: {
            type: 'object',
            required: ['catalogId', 'x', 'y'],
            properties: {
              catalogId: { type: 'string' },
              x: { type: 'number' },
              y: { type: 'number' },
              scale: { type: 'number' },
              tint: { type: 'number' },
              label: { type: 'string' },
            },
          },
        },
        removeDecorIds: { type: 'array', items: { type: 'string' } },
        renameAreas: { type: 'object', additionalProperties: { type: 'string' } },
      },
    },
  },
  {
    name: 'undo_layout_edit',
    group: 'layout',
    mode: 'write',
    description: 'Undo the last layout edit made by an agent.',
    inputSchema: { type: 'object', properties: {} },
  },

  // ── characters ──
  {
    name: 'list_characters',
    group: 'characters',
    mode: 'read',
    description: 'List the anime character roster (our 4 built-in personas + all custom anime variants).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'edit_characters',
    group: 'characters',
    mode: 'write',
    description: 'Create, update, or delete a custom anime character variant in the roster.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['create', 'update', 'delete'] },
        id: { type: 'string' },
        name: { type: 'string' },
        basePersona: { type: 'string', enum: ['gemini', 'claude', 'gpt', 'deepseek'] },
        hueRotate: { type: 'number' },
        saturate: { type: 'number' },
        accessory: { type: 'string' },
        badgeColor: { type: 'string' },
        roleTitle: { type: 'string' },
      },
    },
  },
  {
    name: 'undo_character_edit',
    group: 'characters',
    mode: 'write',
    description: 'Undo the last character roster edit made by an agent.',
    inputSchema: { type: 'object', properties: {} },
  },

  // ── help & tutorial ──
  {
    name: 'get_feature_guide',
    group: 'help',
    mode: 'read',
    description: 'Read a feature-by-feature guide to AGY-Anime-Agents v2 so you can accurately answer user questions about the office.',
    inputSchema: { type: 'object', properties: { topic: { type: 'string' } } },
  },
  {
    name: 'tutorial',
    group: 'help',
    mode: 'read',
    description: 'Inspect the interactive onboarding tutorial quest checklist or skip/complete a quest.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'complete', 'skip'] },
        quest: { type: 'string', enum: ['addDirectory', 'launchAgent', 'interactOrShell', 'customizeOffice'] },
      },
    },
  },
];

const FEATURE_GUIDE_TEXT = `# AGY-Anime-Agents v2 Feature Guide
- **Native Antigravity CLI (\`agy\`) Workstation**: Every launched agent runs a real interactive \`agy\` CLI inside a server-side PTY streamed to an embedded xterm.js drawer.
- **Click to Work**: Click any character on the 32-desk 2.5D Anime HQ floor to open their live terminal, chat directly, approve permissions (\`y\`/\`n\`), or drag/drop files into their prompt.
- **Directories & Recent Conversations**: Open the \`+\` Launch Drawer to save project Directories, bind them to one of the 4 wings (Gemini/DeepSeek/Claude/Codex), set default anime characters/models/modes, and 1-click resume past \`agy\` conversations.
- **Git Worktrees**: Toggle Worktree when launching an agent to isolate edits on a fresh \`anime/*\` branch; closing checks for uncommitted files and lets you Remove, Park (WIP commit), or Keep.
- **PC Shells**: Click any empty computer desk on the HQ floor to open a live host shell in that wing's Directory.
- **Anime Office MCP**: Enabled agents can list coworkers, launch helper \`agy\` agents, read terminals, message each other (walking over visually with a VN dialogue box), open/control PC shells, visit spots, and decorate the office with undo support.
- **Anime Art, Patrol Leads & Fun**: Preserves all 3 time-of-day HQ maps (Sunny / Sunset / Cyber), 4 chibi persona kits, 60fps nav-mesh physics, patrolling team leads, catch-slacker skits, JOJO subagent stands, glass KPI boards, WebAudio chimes, and procedural Office Radio.`;

export class OfficeMcpHandler {
  constructor({ store, runtime, ptyManager, pcShellManager }) {
    this.store = store;
    this.runtime = runtime;
    this.ptyManager = ptyManager;
    this.pcShellManager = pcShellManager;
  }

  getToolCatalog() {
    return TOOL_SPECS.map(({ name, group, mode, description }) => ({ name, group, mode, description }));
  }

  isToolAllowed(toolSpec, v2Settings, callerAgent) {
    if (!v2Settings.mcpEnabled) return false;
    // Tutorial tool stays enabled for the Tutorial Guide
    if (toolSpec.name === 'tutorial' && callerAgent?.isTutorialGuide) return true;
    const override = v2Settings.mcpToolOverrides?.[toolSpec.name];
    if (typeof override === 'boolean') return override;
    const groupMode = v2Settings.mcpGroups?.[toolSpec.group] || 'off';
    if (groupMode === 'off') return false;
    if (groupMode === 'read') return toolSpec.mode === 'read';
    return true;
  }

  async handleJsonRpc(body, callerAgent) {
    const id = body?.id ?? null;
    const method = body?.method;
    const params = body?.params || {};
    const v2 = this.store.getV2Settings();

    if (method === 'notifications/initialized' || method === 'ping') {
      return id !== null ? { jsonrpc: '2.0', id, result: {} } : null;
    }

    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: 'anime-office-mcp', version: '2.0.0' },
        },
      };
    }

    if (method === 'tools/list') {
      const allowed = TOOL_SPECS.filter((t) => this.isToolAllowed(t, v2, callerAgent)).map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      }));
      return { jsonrpc: '2.0', id, result: { tools: allowed } };
    }

    if (method === 'tools/call') {
      const toolName = params.name;
      const args = params.arguments || {};
      const spec = TOOL_SPECS.find((t) => t.name === toolName);
      if (!spec) {
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
      }
      if (!this.isToolAllowed(spec, v2, callerAgent)) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: `Tool "${toolName}" is currently disabled in Anime Office MCP Settings.` }],
          },
        };
      }
      try {
        const resultObj = await this._executeTool(toolName, args, callerAgent, v2);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: typeof resultObj === 'string' ? resultObj : JSON.stringify(resultObj, null, 2) }],
          },
        };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
          },
        };
      }
    }

    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported MCP method: ${method}` } };
  }

  async _executeTool(name, args, caller, v2) {
    switch (name) {
      case 'list_agents': {
        const list = [...this.runtime.agents.values()].filter((a) => !a.exited).map((a) => ({
          id: a.id,
          isSelf: a.id === caller.id,
          provider: a.provider || 'agy',
          nickname: a.nickname,
          directory: a.directoryName,
          cwd: a.cwd,
          worktree: a.worktree ? { branch: a.worktree.branch, path: a.worktree.worktreePath } : null,
          status: a.state,
          activity: a.toolAction?.shortLabel || a.state,
          toolConfirmationPending: a.toolConfirmationPending,
          model: a.model,
          contextRemainingPct: a.contextWindow ? a.contextWindow.remainingPct : null,
          conversationId: a.conversationId || null,
          title: a.title,
          wing: a.personaId,
          seatIndex: a.seatIndex,
          characterId: a.characterId,
          subagents: a.subagents || [],
          canMessage: a.id !== caller.id && !a.exited,
        }));
        return { selfAgentId: caller.id, count: list.length, agents: list };
      }

      case 'launch_agent': {
        if (args.permissionMode === 'skip' && v2.permissionMode !== 'skip') {
          throw new Error('Launching with permissionMode="skip" is only allowed when host Settings → Permission Mode is set to Skip.');
        }
        const launched = this.runtime.launchAgent({
          provider: args.provider,
          directoryId: args.directoryId,
          cwd: args.cwd,
          initialPrompt: args.initialPrompt,
          characterId: args.characterId,
          personaId: args.personaId,
          seatIndex: args.seatIndex,
          nickname: args.nickname,
          model: args.model,
          effort: args.effort,
          permissionMode: args.permissionMode,
          useWorktree: Boolean(args.useWorktree),
          branchName: args.branchName,
          resumeConversationId: args.resumeConversationId,
          spawnImmediately: true,
        });
        return { launched };
      }

      case 'close_agent': {
        return this.runtime.closeAgent(args.agentId, { worktreeAction: args.worktreeAction || 'auto' });
      }

      case 'read_agent_terminal': {
        const screen = this.ptyManager.readPlainScreen(args.agentId, args.maxLines || 80);
        if (!screen) throw new Error(`Agent terminal not found: ${args.agentId}`);
        return screen;
      }

      case 'send_message': {
        const target = this.runtime.agents.get(args.targetAgentId);
        if (!target || target.exited) throw new Error(`Target agent not found or exited: ${args.targetAgentId}`);
        if (target.id === caller.id) throw new Error('Cannot send_message to yourself.');

        const msgText = String(args.message || '').trim();
        const keys = Array.isArray(args.keys) ? args.keys : [];
        if (!msgText && keys.length === 0) throw new Error('Provide either message or keys.');

        if (msgText) {
          const tagged = `[From ${caller.nickname} (${caller.id})]: ${msgText}`;
          this.ptyManager.sendText(target.id, tagged, {
            bracketedPaste: true,
            pressEnter: args.pressEnter !== false,
          });
        }
        if (keys.length > 0) {
          this.ptyManager.sendKeys(target.id, keys);
        }

        // Trigger visual anime walk-over & VN dialogue box in the HQ!
        this.runtime.emit('theater', {
          type: 'agent_message_show',
          fromAgentId: caller.id,
          fromNickname: caller.nickname,
          fromPersona: caller.personaId,
          toAgentId: target.id,
          toNickname: target.nickname,
          toPersona: target.personaId,
          text: msgText || `按键: ${keys.join(' + ')}`,
          ts: Date.now(),
        });
        return { delivered: true, from: caller.nickname, to: target.nickname };
      }

      case 'visit': {
        this.runtime.emit('theater', {
          type: 'agent_visit',
          agentId: caller.id,
          nickname: caller.nickname,
          spot: args.spot || '',
          x: typeof args.x === 'number' ? args.x : null,
          y: typeof args.y === 'number' ? args.y : null,
          emote: String(args.emote || '✨ 过来串个门～').slice(0, 40),
          stay: Boolean(args.stay),
          ts: Date.now(),
        });
        return { ok: true, agentId: caller.id, spot: args.spot || `${args.x},${args.y}` };
      }

      case 'list_pc_shells':
        return { shells: this.pcShellManager.list() };

      case 'open_pc_shell':
        return {
          shell: this.pcShellManager.open({
            area: args.area || caller.personaId || 'gemini',
            seatIndex: args.seatIndex,
            cwd: args.cwd || '',
            label: args.label || '',
            fallbackCwd: this.runtime.startDir,
          }),
        };

      case 'read_pc_shell': {
        const screen = this.pcShellManager.read(args.shellId, args.maxLines || 80);
        if (!screen) throw new Error(`PC shell not found: ${args.shellId}`);
        return screen;
      }

      case 'type_in_pc_shell':
        return this.pcShellManager.type(args.shellId, {
          text: args.text || '',
          keys: args.keys || [],
          pressEnter: args.pressEnter !== false,
        });

      case 'close_pc_shell':
        return { ok: this.pcShellManager.close(args.shellId) };

      case 'list_directories':
        return { directories: this.store.getDirectories(), startDir: this.runtime.startDir };

      case 'edit_directories': {
        if (args.action === 'add') return this.store.addDirectory(args);
        if (args.action === 'update') return this.store.updateDirectory(args.id, args);
        if (args.action === 'remove') return { directories: this.store.removeDirectory(args.id) };
        throw new Error(`Invalid action: ${args.action}`);
      }

      case 'get_layout':
        return this.store.getLayout();

      case 'list_catalog':
        return { catalog: DECOR_CATALOG };

      case 'edit_layout': {
        const cur = this.store.getLayout();
        if (Array.isArray(args.removeDecorIds) && args.removeDecorIds.length > 0) {
          const rm = new Set(args.removeDecorIds);
          cur.decor = cur.decor.filter((d) => !rm.has(d.id));
        }
        if (Array.isArray(args.addDecor)) {
          for (const item of args.addDecor) {
            const cat = DECOR_CATALOG.find((c) => c.id === item.catalogId);
            if (!cat) throw new Error(`Unknown catalogId: ${item.catalogId}`);
            cur.decor.push({
              id: `dec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
              catalogId: cat.id,
              x: item.x,
              y: item.y,
              scale: item.scale ?? 1,
              flipX: false,
              tint: item.tint ?? 0,
              label: item.label || cat.name,
            });
          }
        }
        if (args.renameAreas && typeof args.renameAreas === 'object') {
          for (const [k, label] of Object.entries(args.renameAreas)) {
            if (cur.areas[k]) cur.areas[k].name = String(label).slice(0, 40);
          }
        }
        const saved = this.store.saveLayout(cur, { byAgent: caller.nickname });
        this.runtime.emit('theater', {
          type: 'layout_buildout',
          agentId: caller.id,
          agentName: caller.nickname,
          ts: Date.now(),
        });
        this.runtime.emit('changed', { reason: 'mcp_edit_layout' });
        return { ok: true, layout: saved };
      }

      case 'undo_layout_edit': {
        const r = this.store.undoAgentLayoutEdit();
        if (r.ok) this.runtime.emit('changed', { reason: 'mcp_undo_layout' });
        return r;
      }

      case 'list_characters':
        return { roster: this.store.getRoster() };

      case 'edit_characters': {
        if (args.action === 'delete') {
          const roster = this.store.deleteCharacter(args.id, { byAgent: caller.nickname });
          this.runtime.emit('changed', { reason: 'mcp_edit_characters' });
          return { ok: true, roster };
        }
        const res = this.store.upsertCharacter(args, { byAgent: caller.nickname });
        this.runtime.emit('changed', { reason: 'mcp_edit_characters' });
        return res;
      }

      case 'undo_character_edit': {
        const r = this.store.undoAgentCharacterEdit();
        if (r.ok) this.runtime.emit('changed', { reason: 'mcp_undo_characters' });
        return r;
      }

      case 'get_feature_guide':
        return FEATURE_GUIDE_TEXT;

      case 'tutorial': {
        if ((args.action === 'complete' || args.action === 'skip') && args.quest) {
          const tut = this.store.markTutorialQuest(args.quest);
          this.runtime.emit('changed', { reason: 'tutorial_progress' });
          return { tutorial: tut };
        }
        return { tutorial: this.store.getV2Settings().tutorial };
      }

      default:
        throw new Error(`Unhandled tool: ${name}`);
    }
  }
}
