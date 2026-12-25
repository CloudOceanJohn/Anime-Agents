/**
 * Real PTY Session Manager built on `@lydell/node-pty`.
 * Drives both managed `agy` CLI agent terminals and interactive host PC Shells.
 * Maintains:
 *  - Raw ANSI scrollback buffer (for instant xterm.js replay on browser connect/reconnect)
 *  - Plain-text stripped line mirror (for Office MCP `read_agent_terminal` / `read_pc_shell`)
 *  - Bracketed paste / named key sender (`Enter`, `Escape`, `Tab`, `Shift+Tab`, `Ctrl+C`, etc.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';

let nodePty = null;
try {
  nodePty = await import('@lydell/node-pty');
} catch {
  nodePty = null;
}

const MAX_RAW_REPLAY_BYTES = 260 * 1024;
const MAX_PLAIN_LINES = 240;

const KEY_SEQUENCES = {
  enter: '\r',
  return: '\r',
  escape: '\x1b',
  esc: '\x1b',
  tab: '\t',
  'shift+tab': '\x1b[Z',
  backtab: '\x1b[Z',
  backspace: '\x7f',
  space: ' ',
  up: '\x1b[A',
  down: '\x1b[B',
  right: '\x1b[C',
  left: '\x1b[D',
  home: '\x1b[H',
  end: '\x1b[F',
  pgup: '\x1b[5~',
  pgdn: '\x1b[6~',
  'ctrl+c': '\x03',
  'ctrl+d': '\x04',
  'ctrl+l': '\x0c',
  'ctrl+k': '\x0b',
  'ctrl+o': '\x0f',
  'ctrl+r': '\x12',
  'ctrl+z': '\x1a',
  'alt+j': '\x1bj',
  'alt+s': '\x1bs',
  y: 'y',
  n: 'n',
};

export function stripAnsi(str) {
  return String(str || '')
    // OSC sequences (BEL or ST terminated)
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    // CSI sequences
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    // Remaining 2-byte ESC sequences
    .replace(/\x1b[@-Z\\-_]/g, '')
    // Carriage returns & control chars except newline/tab
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
}

export function shellQuotePath(filePath) {
  if (/^[a-zA-Z0-9._/@:+-]+$/.test(filePath)) return filePath;
  return `'${filePath.replace(/'/g, `'\\''`)}'`;
}

export class PtyManager extends EventEmitter {
  constructor({ uploadsDir }) {
    super();
    this.uploadsDir = uploadsDir;
    this.sessions = new Map();
  }

  isAvailable() {
    return Boolean(nodePty && typeof nodePty.spawn === 'function');
  }

  create({ id, kind = 'agent', command, args = [], cwd, env = {}, cols = 110, rows = 32 }) {
    if (!this.isAvailable()) {
      throw new Error('PTY engine (@lydell/node-pty) is not available on this platform.');
    }
    if (this.sessions.has(id)) {
      throw new Error(`PTY session already exists: ${id}`);
    }

    const mergedEnv = {
      ...process.env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      LANG: process.env.LANG || 'en_US.UTF-8',
      ...env,
    };

    const ptyProc = nodePty.spawn(command, args, {
      name: 'xterm-256color',
      cols: Math.max(40, Math.min(300, Number(cols) || 110)),
      rows: Math.max(12, Math.min(120, Number(rows) || 32)),
      cwd,
      env: mergedEnv,
    });

    const session = {
      id,
      kind,
      command,
      args,
      cwd,
      pid: ptyProc.pid,
      cols: ptyProc.cols,
      rows: ptyProc.rows,
      pty: ptyProc,
      createdAt: Date.now(),
      lastOutputAt: Date.now(),
      exited: false,
      exitCode: null,
      signal: null,
      rawChunks: [],
      rawBytes: 0,
      plainTail: '',
      listeners: new Set(),
    };

    ptyProc.onData((data) => {
      session.lastOutputAt = Date.now();
      session.rawChunks.push(data);
      session.rawBytes += Buffer.byteLength(data, 'utf8');
      while (session.rawBytes > MAX_RAW_REPLAY_BYTES && session.rawChunks.length > 1) {
        const removed = session.rawChunks.shift();
        session.rawBytes -= Buffer.byteLength(removed, 'utf8');
      }
      // Update plain screen tail
      const cleaned = stripAnsi(data);
      if (cleaned) {
        session.plainTail = (session.plainTail + cleaned).slice(-48000);
      }
      for (const fn of session.listeners) {
        try { fn({ type: 'output', data }); } catch {}
      }
      this.emit('data', { id, kind, data });
    });

    ptyProc.onExit(({ exitCode, signal }) => {
      session.exited = true;
      session.exitCode = exitCode;
      session.signal = signal;
      for (const fn of session.listeners) {
        try { fn({ type: 'exit', exitCode, signal }); } catch {}
      }
      this.emit('exit', { id, kind, pid: session.pid, exitCode, signal });
    });

    this.sessions.set(id, session);
    return session;
  }

  get(id) {
    return this.sessions.get(id) || null;
  }

  has(id) {
    return this.sessions.has(id);
  }

  subscribe(id, listener) {
    const s = this.sessions.get(id);
    if (!s) return null;
    s.listeners.add(listener);
    // Immediately replay buffered terminal contents
    const replay = s.rawChunks.join('');
    try {
      listener({ type: 'replay', data: replay, cols: s.cols, rows: s.rows, exited: s.exited, exitCode: s.exitCode });
    } catch {}
    return () => {
      s.listeners.delete(listener);
    };
  }

  write(id, data) {
    const s = this.sessions.get(id);
    if (!s || s.exited) return false;
    s.pty.write(String(data));
    return true;
  }

  sendText(id, text, { bracketedPaste = true, pressEnter = true } = {}) {
    const s = this.sessions.get(id);
    if (!s || s.exited) return false;
    const str = String(text || '');
    if (str) {
      if (bracketedPaste) {
        s.pty.write(`\x1b[200~${str}\x1b[201~`);
      } else {
        s.pty.write(str);
      }
    }
    if (pressEnter) {
      setTimeout(() => {
        if (!s.exited) {
          try { s.pty.write('\r'); } catch {}
        }
      }, 65);
    }
    return true;
  }

  sendKeys(id, keys = []) {
    const s = this.sessions.get(id);
    if (!s || s.exited) return false;
    const list = Array.isArray(keys) ? keys : [keys];
    list.forEach((rawKey, idx) => {
      const k = String(rawKey || '').trim();
      const seq = KEY_SEQUENCES[k.toLowerCase()] ?? k;
      setTimeout(() => {
        if (!s.exited) {
          try { s.pty.write(seq); } catch {}
        }
      }, idx * 45);
    });
    return true;
  }

  resize(id, cols, rows) {
    const s = this.sessions.get(id);
    if (!s || s.exited) return false;
    const c = Math.max(40, Math.min(300, Number(cols) || 110));
    const r = Math.max(12, Math.min(120, Number(rows) || 32));
    s.cols = c;
    s.rows = r;
    try {
      s.pty.resize(c, r);
      return true;
    } catch {
      return false;
    }
  }

  readPlainScreen(id, maxLines = 80) {
    const s = this.sessions.get(id);
    if (!s) return null;
    const lines = s.plainTail
      .split('\n')
      .map((l) => l.replace(/\s+$/g, ''))
      .filter((l, idx, arr) => l.length > 0 || (idx > 0 && arr[idx - 1].length > 0));
    const clamped = Math.max(10, Math.min(MAX_PLAIN_LINES, Number(maxLines) || 80));
    return {
      id: s.id,
      pid: s.pid,
      cwd: s.cwd,
      exited: s.exited,
      exitCode: s.exitCode,
      lastOutputAt: s.lastOutputAt,
      text: lines.slice(-clamped).join('\n'),
    };
  }

  saveUploadedFileAndType(id, { filename, base64Data, typeIntoTerminal = true }) {
    const safeBase = path
      .basename(String(filename || 'attachment.bin'))
      .replace(/[^a-zA-Z0-9._\u4e00-\u9fff-]/g, '_')
      .slice(0, 80);
    const outName = `${Date.now()}-${safeBase}`;
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    const fullPath = path.join(this.uploadsDir, outName);
    const raw = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(raw, 'base64');
    if (buf.length > 25 * 1024 * 1024) {
      throw new Error('File exceeds 25 MB limit');
    }
    fs.writeFileSync(fullPath, buf);
    if (typeIntoTerminal && id && this.has(id)) {
      this.write(id, `${shellQuotePath(fullPath)} `);
    }
    return { path: fullPath, size: buf.length, filename: outName };
  }

  kill(id) {
    const s = this.sessions.get(id);
    if (!s) return false;
    if (!s.exited) {
      try {
        s.pty.kill('SIGTERM');
      } catch {}
      setTimeout(() => {
        if (!s.exited) {
          try { s.pty.kill('SIGKILL'); } catch {}
        }
      }, 1500).unref();
    }
    this.sessions.delete(id);
    return true;
  }

  killAll() {
    for (const id of [...this.sessions.keys()]) {
      this.kill(id);
    }
  }
}
