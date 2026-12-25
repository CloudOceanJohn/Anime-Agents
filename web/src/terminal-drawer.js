/**
 * Embedded xterm.js Multi-Tab Workstation Terminal Controller.
 * Drives live interactive `agy` CLI agent PTYs and host PC Shells side-by-side
 * with the 2.5D Anime HQ floor (and full-screen swipeable view on mobile!).
 *
 * Features:
 *  - Persistent xterm instances per PTY session so switching tabs preserves scrollback
 *  - Auto-fit via ResizeObserver + WebSocket replay/output/input/resize/exit
 *  - Drag-and-drop / paste / file-picker upload -> saves on host & types path into PTY
 *  - Quick CJK-friendly prompt composer + one-tap approval / navigation shortcut keys
 */
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';

const XTERM_THEME = {
  background: '#0b1020',
  foreground: '#e5ecff',
  cursor: '#a78bfa',
  cursorAccent: '#0b1020',
  selectionBackground: 'rgba(124, 92, 255, 0.36)',
  black: '#111827',
  red: '#fb7185',
  green: '#34d399',
  yellow: '#fbbf24',
  blue: '#60a5fa',
  magenta: '#c084fc',
  cyan: '#22d3ee',
  white: '#e2e8f0',
  brightBlack: '#64748b',
  brightRed: '#fda4af',
  brightGreen: '#6ee7b7',
  brightYellow: '#fde68a',
  brightBlue: '#93c5fd',
  brightMagenta: '#d8b4fe',
  brightCyan: '#67e8f9',
  brightWhite: '#ffffff',
};

export class TerminalManagerUI {
  constructor({ getToken, onToast, onUploadComplete }) {
    this.getToken = getToken;
    this.onToast = onToast || (() => {});
    this.onUploadComplete = onUploadComplete || (() => {});
    /** @type {Map<string, { term: Terminal, fit: FitAddon, ws: WebSocket | null, container: HTMLElement | null, reconnectTimer: any }>} */
    this.instances = new Map();
    this.activePtyId = '';
    this.resizeObserver = null;
    this.mountHost = null;
  }

  _buildWsUrl(ptyId) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const tok = this.getToken();
    const qs = tok ? `?token=${encodeURIComponent(tok)}` : '';
    return `${proto}//${window.location.host}/ws/terminal/${encodeURIComponent(ptyId)}${qs}`;
  }

  ensureSession(ptyId) {
    if (!ptyId) return null;
    let inst = this.instances.get(ptyId);
    if (inst) return inst;

    const term = new Terminal({
      fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Monaco, Consolas, monospace",
      fontSize: window.innerWidth <= 768 ? 12 : 13,
      lineHeight: 1.25,
      cursorBlink: true,
      scrollback: 6000,
      theme: XTERM_THEME,
      allowProposedApi: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    try {
      term.loadAddon(new WebLinksAddon());
    } catch {}

    const container = document.createElement('div');
    container.className = 'xterm-pane-host';
    container.dataset.ptyId = ptyId;

    inst = {
      ptyId,
      term,
      fit,
      ws: null,
      opened: false,
      container,
      exited: false,
      reconnectTimer: null,
    };

    term.onData((data) => {
      if (inst.ws && inst.ws.readyState === WebSocket.OPEN) {
        inst.ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    term.onResize(({ cols, rows }) => {
      if (inst.ws && inst.ws.readyState === WebSocket.OPEN) {
        inst.ws.send(JSON.stringify({ type: 'resize', cols, rows }));
      }
    });

    this.instances.set(ptyId, inst);
    this._connectWs(inst);
    return inst;
  }

  _connectWs(inst) {
    if (inst.ws && (inst.ws.readyState === WebSocket.OPEN || inst.ws.readyState === WebSocket.CONNECTING)) return;
    clearTimeout(inst.reconnectTimer);

    const ws = new WebSocket(this._buildWsUrl(inst.ptyId));
    inst.ws = ws;

    ws.onopen = () => {
      try {
        inst.fit.fit();
        ws.send(JSON.stringify({ type: 'resize', cols: inst.term.cols, rows: inst.term.rows }));
      } catch {}
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'replay') {
          inst.term.reset();
          if (msg.data) inst.term.write(msg.data);
          inst.exited = Boolean(msg.exited);
        } else if (msg.type === 'output' && msg.data) {
          inst.term.write(msg.data);
        } else if (msg.type === 'exit') {
          inst.exited = true;
          inst.term.write(`\r\n\x1b[90m─── 进程已退出 (code: ${msg.exitCode ?? 0}) ───\x1b[0m\r\n`);
        }
      } catch {}
    };

    ws.onclose = (ev) => {
      if (inst.ws === ws) inst.ws = null;
      if (!inst.exited && this.instances.has(inst.ptyId) && ev.code !== 1000 && ev.code !== 1008) {
        inst.reconnectTimer = setTimeout(() => {
          if (this.instances.has(inst.ptyId)) this._connectWs(inst);
        }, 1800);
      }
    };
  }

  mountInto(hostEl, ptyId) {
    if (!hostEl || !ptyId) return;
    this.mountHost = hostEl;
    this.activePtyId = ptyId;

    const inst = this.ensureSession(ptyId);
    if (!inst) return;

    // Detach other containers without destroying their xterm instances
    for (const child of [...hostEl.children]) {
      if (child !== inst.container) hostEl.removeChild(child);
    }
    if (inst.container.parentNode !== hostEl) {
      hostEl.appendChild(inst.container);
    }

    if (!inst.opened) {
      inst.term.open(inst.container);
      inst.opened = true;
    }

    // Reconnect if dropped
    if (!inst.ws && !inst.exited) {
      this._connectWs(inst);
    }

    // Fit cleanly after layout settles
    requestAnimationFrame(() => {
      try {
        inst.fit.fit();
        if (inst.ws && inst.ws.readyState === WebSocket.OPEN) {
          inst.ws.send(JSON.stringify({ type: 'resize', cols: inst.term.cols, rows: inst.term.rows }));
        }
        inst.term.focus();
      } catch {}
    });

    if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        const cur = this.instances.get(this.activePtyId);
        if (!cur || !cur.opened) return;
        try {
          cur.fit.fit();
          if (cur.ws && cur.ws.readyState === WebSocket.OPEN) {
            cur.ws.send(JSON.stringify({ type: 'resize', cols: cur.term.cols, rows: cur.term.rows }));
          }
        } catch {}
      });
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver.observe(hostEl);
    }
  }

  sendKeys(ptyId, keys) {
    const inst = this.instances.get(ptyId);
    if (inst?.ws && inst.ws.readyState === WebSocket.OPEN) {
      inst.ws.send(JSON.stringify({ type: 'keys', keys: Array.isArray(keys) ? keys : [keys] }));
      inst.term.focus();
      return true;
    }
    return false;
  }

  sendRawInput(ptyId, data) {
    const inst = this.instances.get(ptyId);
    if (inst?.ws && inst.ws.readyState === WebSocket.OPEN) {
      inst.ws.send(JSON.stringify({ type: 'input', data }));
      inst.term.focus();
      return true;
    }
    return false;
  }

  async uploadFileToTerminal(ptyId, file) {
    if (!ptyId || !file) return;
    const reader = new FileReader();
    const base64Data = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const tok = this.getToken();
    const res = await fetch('/api/agents/upload-file', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(tok ? { 'X-Anime-Token': tok } : {}),
      },
      body: JSON.stringify({
        ptyId,
        filename: file.name || `paste-${Date.now()}.png`,
        base64Data,
        typeIntoTerminal: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    this.onToast(`📎 已保存并写入路径：${data.file.filename}`);
    this.onUploadComplete(data.file);
    this.instances.get(ptyId)?.term?.focus();
    return data.file;
  }

  dispose(ptyId) {
    const inst = this.instances.get(ptyId);
    if (!inst) return;
    clearTimeout(inst.reconnectTimer);
    try { inst.ws?.close(1000); } catch {}
    try { inst.term?.dispose(); } catch {}
    try { inst.container?.remove(); } catch {}
    this.instances.delete(ptyId);
    if (this.activePtyId === ptyId) this.activePtyId = '';
  }

  pruneExcept(validIds) {
    const set = new Set(validIds);
    for (const id of [...this.instances.keys()]) {
      if (!set.has(id)) this.dispose(id);
    }
  }
}
