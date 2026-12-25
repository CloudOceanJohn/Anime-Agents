/**
 * Interactive Host PC Shell Manager.
 * Click any free computer desk in the 32-desk Anime HQ to open a live host shell
 * (`$SHELL`) in that Area's Directory, or drive PC shells via Anime Office MCP.
 */
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

export class PcShellManager extends EventEmitter {
  constructor({ ptyManager, store }) {
    super();
    this.ptyManager = ptyManager;
    this.store = store;
    this.shells = new Map();

    this.ptyManager.on('exit', ({ id, kind, exitCode }) => {
      if (kind !== 'pc_shell') return;
      const sh = this.shells.get(id);
      if (sh) {
        sh.exited = true;
        sh.exitCode = exitCode;
        this.shells.delete(id);
        this.emit('changed', { reason: 'pc_shell_exit', shellId: id });
      }
    });
  }

  _resolveDefaultCwd(area, explicitCwd = '', fallbackCwd = '') {
    if (explicitCwd && fs.existsSync(explicitCwd)) return path.resolve(explicitCwd);
    const dirs = this.store.getDirectories();
    const areaDir = dirs.find((d) => d.area === area && fs.existsSync(d.path));
    if (areaDir) return areaDir.path;
    if (fallbackCwd && fs.existsSync(fallbackCwd)) return path.resolve(fallbackCwd);
    return dirs[0]?.path || os.homedir();
  }

  open({ area = 'gemini', seatIndex = 0, cwd = '', label = '', fallbackCwd = '' } = {}) {
    const resolvedCwd = this._resolveDefaultCwd(area, cwd, fallbackCwd);
    const seatKey = `${area}:${seatIndex}`;
    for (const sh of this.shells.values()) {
      if (sh.seatKey === seatKey && !sh.exited) {
        return sh;
      }
    }
    const id = `pcshell-${crypto.randomBytes(4).toString('hex')}`;
    const shellBin = process.platform === 'win32'
      ? (process.env.COMSPEC || 'powershell.exe')
      : (process.env.SHELL || '/bin/zsh');
    const args = process.platform === 'win32' ? [] : ['-l'];

    const pty = this.ptyManager.create({
      id,
      kind: 'pc_shell',
      command: shellBin,
      args,
      cwd: resolvedCwd,
      env: {
        ANIME_PC_SHELL_ID: id,
      },
    });

    const record = {
      id,
      seatKey,
      area,
      seatIndex: Number(seatIndex) || 0,
      cwd: resolvedCwd,
      label: label || `PC Shell · ${path.basename(resolvedCwd)}`,
      shell: path.basename(shellBin),
      pid: pty.pid,
      createdAt: Date.now(),
      exited: false,
      exitCode: null,
    };
    this.shells.set(id, record);
    this.store.markTutorialQuest('interactOrShell');
    this.emit('changed', { reason: 'pc_shell_open', shellId: id });
    return record;
  }

  list() {
    return [...this.shells.values()].map((s) => ({
      id: s.id,
      seatKey: s.seatKey,
      area: s.area,
      seatIndex: s.seatIndex,
      cwd: s.cwd,
      label: s.label,
      shell: s.shell,
      pid: s.pid,
      createdAt: s.createdAt,
      exited: s.exited,
    }));
  }

  get(id) {
    return this.shells.get(id) || null;
  }

  read(id, maxLines = 80) {
    if (!this.shells.has(id)) return null;
    return this.ptyManager.readPlainScreen(id, maxLines);
  }

  type(id, { text = '', keys = [], pressEnter = false } = {}) {
    if (!this.shells.has(id)) throw new Error(`PC shell not found: ${id}`);
    if (text) this.ptyManager.sendText(id, text, { bracketedPaste: false, pressEnter });
    if (Array.isArray(keys) && keys.length > 0) this.ptyManager.sendKeys(id, keys);
    return { ok: true };
  }

  close(id) {
    const sh = this.shells.get(id);
    if (!sh) return false;
    this.ptyManager.kill(id);
    this.shells.delete(id);
    this.emit('changed', { reason: 'pc_shell_close', shellId: id });
    return true;
  }
}
