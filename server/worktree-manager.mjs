/**
 * Native Git Worktree Lifecycle Manager.
 * Lets any launched `agy` agent work in an isolated git branch + checkout
 * under ~/.anime-agents/worktrees/<repo>/<slug>, and cleanly removes, parks,
 * or keeps the worktree when the agent leaves.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    timeout: 8000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export class WorktreeManager {
  constructor({ worktreesDir }) {
    this.worktreesDir = worktreesDir;
    fs.mkdirSync(this.worktreesDir, { recursive: true });
  }

  getRepoInfo(dirPath) {
    try {
      const topLevel = git(dirPath, ['rev-parse', '--show-toplevel']);
      const branch = git(dirPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
      return {
        isGitRepo: true,
        repoRoot: topLevel,
        repoName: path.basename(topLevel),
        currentBranch: branch,
      };
    } catch {
      return { isGitRepo: false, repoRoot: '', repoName: '', currentBranch: '' };
    }
  }

  listWorktrees(dirPath) {
    const info = this.getRepoInfo(dirPath);
    if (!info.isGitRepo) return [];
    try {
      const out = git(info.repoRoot, ['worktree', 'list', '--porcelain']);
      const entries = [];
      let cur = null;
      for (const line of out.split('\n')) {
        if (line.startsWith('worktree ')) {
          if (cur) entries.push(cur);
          cur = { path: line.slice(9).trim(), head: '', branch: '', bare: false, detached: false };
        } else if (cur && line.startsWith('HEAD ')) {
          cur.head = line.slice(5).trim();
        } else if (cur && line.startsWith('branch ')) {
          cur.branch = line.slice(7).trim().replace(/^refs\/heads\//, '');
        } else if (cur && line === 'bare') {
          cur.bare = true;
        } else if (cur && line === 'detached') {
          cur.detached = true;
        }
      }
      if (cur) entries.push(cur);
      return entries.map((e) => ({
        ...e,
        isMain: path.resolve(e.path) === path.resolve(info.repoRoot),
        managedByAnime: path.resolve(e.path).startsWith(path.resolve(this.worktreesDir)),
      }));
    } catch {
      return [];
    }
  }

  createWorktree(dirPath, { branchName = '', baseRef = '' } = {}) {
    const info = this.getRepoInfo(dirPath);
    if (!info.isGitRepo) {
      throw new Error(`Not a git repository: ${dirPath}`);
    }
    const slug = (branchName || `task-${crypto.randomBytes(3).toString('hex')}`)
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44);
    const fullBranch = branchName ? slug : `anime/${slug}`;
    const folderSlug = fullBranch.replace(/\//g, '--');
    const targetDir = path.join(this.worktreesDir, info.repoName, `${folderSlug}-${Date.now().toString(36).slice(-4)}`);
    fs.mkdirSync(path.dirname(targetDir), { recursive: true });

    // Check if branch already exists
    let branchExists = false;
    try {
      git(info.repoRoot, ['show-ref', '--verify', '--quiet', `refs/heads/${fullBranch}`]);
      branchExists = true;
    } catch {}

    if (branchExists) {
      git(info.repoRoot, ['worktree', 'add', targetDir, fullBranch]);
    } else {
      const startRef = baseRef || info.currentBranch || 'HEAD';
      git(info.repoRoot, ['worktree', 'add', '-b', fullBranch, targetDir, startRef]);
    }

    return {
      repoRoot: info.repoRoot,
      repoName: info.repoName,
      worktreePath: targetDir,
      branch: fullBranch,
      baseBranch: baseRef || info.currentBranch || 'HEAD',
      createdAt: Date.now(),
    };
  }

  inspectWorktree(worktreePath, repoRoot = '', baseBranch = '') {
    if (!worktreePath || !fs.existsSync(worktreePath)) {
      return { exists: false, dirty: false, dirtyCount: 0, files: [], branch: '', aheadCount: 0 };
    }
    let branch = '';
    let files = [];
    let aheadCount = 0;
    try {
      branch = git(worktreePath, ['rev-parse', '--abbrev-ref', 'HEAD']);
    } catch {}
    try {
      const status = git(worktreePath, ['status', '--porcelain']);
      files = status ? status.split('\n').filter(Boolean).slice(0, 30) : [];
    } catch {}
    try {
      const baseRef = baseBranch || (repoRoot ? git(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD']) : '');
      if (baseRef && branch && baseRef !== branch) {
        const ahead = git(worktreePath, ['rev-list', '--count', `${baseRef}..HEAD`]);
        aheadCount = Number(ahead) || 0;
      }
    } catch {}
    return {
      exists: true,
      worktreePath,
      branch,
      dirty: files.length > 0,
      dirtyCount: files.length,
      files,
      aheadCount,
    };
  }

  resolveWorktree(worktreeInfo, action = 'auto') {
    if (!worktreeInfo?.worktreePath) return { resolved: true, action: 'none' };
    const { repoRoot, worktreePath, branch, baseBranch } = worktreeInfo;
    const status = this.inspectWorktree(worktreePath, repoRoot, baseBranch);
    if (!status.exists) return { resolved: true, action: 'already_gone' };

    if (action === 'keep') {
      return { resolved: true, action: 'kept', worktreePath, branch };
    }

    if (action === 'auto' && status.dirty) {
      return {
        resolved: false,
        needsDecision: true,
        status,
        message: `Worktree "${branch}" has ${status.dirtyCount} uncommitted change(s).`,
      };
    }

    if (action === 'park') {
      if (status.dirty) {
        try {
          git(worktreePath, ['add', '-A']);
          git(worktreePath, ['commit', '-m', `chore(anime-agents): park WIP on ${branch}`]);
        } catch {}
      }
      try {
        git(repoRoot, ['worktree', 'remove', '--force', worktreePath]);
      } catch {
        fs.rmSync(worktreePath, { recursive: true, force: true });
        try { git(repoRoot, ['worktree', 'prune']); } catch {}
      }
      return { resolved: true, action: 'parked', branch };
    }

    // 'remove' or clean 'auto'
    try {
      git(repoRoot, ['worktree', 'remove', '--force', worktreePath]);
    } catch {
      fs.rmSync(worktreePath, { recursive: true, force: true });
      try { git(repoRoot, ['worktree', 'prune']); } catch {}
    }
    // Delete branch only if it has no unique commits or user explicitly chose remove
    if (branch && branch.startsWith('anime/')) {
      try {
        git(repoRoot, ['branch', '-d', branch]);
      } catch {
        if (action === 'remove') {
          try { git(repoRoot, ['branch', '-D', branch]); } catch {}
        }
      }
    }
    return { resolved: true, action: 'removed', branch };
  }
}
