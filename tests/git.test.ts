import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as exec from '@actions/exec';

import {hasChanges, remoteBranchExists} from '../src/git.js';

vi.mock('@actions/exec', {spy: true});

describe('hasChanges', () => {
  it.each([
    ['fatal: cannot read index\n', 'fatal: cannot read index'],
    ['', 'git status exited with code 128']
  ])('propagates a failed status with stderr %j', async (stderr, message) => {
    vi.mocked(exec.getExecOutput).mockResolvedValueOnce({exitCode: 128, stdout: '', stderr});
    await expect(hasChanges()).rejects.toThrow(message);
  });
});

describe('remoteBranchExists', () => {
  let repo: string;

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'pages-test-'));
    for (const name of Object.keys(process.env).filter(name => name.startsWith('GIT_'))) {
      vi.stubEnv(name, undefined);
    }
    vi.stubEnv('GIT_CONFIG_GLOBAL', join(repo, 'empty.gitconfig'));
    vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
    execFileSync('git', ['init', '--quiet', '--initial-branch=feature/pages', repo]);
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        'commit',
        '--quiet',
        '--allow-empty',
        '-m',
        'fixture'
      ],
      {cwd: repo}
    );
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(repo, {recursive: true, force: true});
  });

  it('finds an existing branch', async () => {
    expect(await remoteBranchExists(repo, 'feature/pages')).toBe(true);
  });

  it('ignores a branch with only a matching suffix', async () => {
    expect(await remoteBranchExists(repo, 'pages')).toBe(false);
  });

  it('propagates a Git error for an unavailable repository', async () => {
    await expect(remoteBranchExists(join(repo, 'missing'), 'pages')).rejects.toThrow();
  });
});
