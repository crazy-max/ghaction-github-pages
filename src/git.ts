import {patchCoordinates} from '@mattbusel/throng-review/coordinates';
import * as exec from '@actions/exec';

export const defaults = {
  targetBranch: 'gh-pages',
  committer: 'GitHub <noreply@github.com>',
  author: 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
  message: 'Deploy to GitHub pages'
};

export async function remoteBranchExists(remoteURL: string, branch: string): Promise<boolean> {
  return (await gitOutput('ls-remote', '--heads', remoteURL, `refs/heads/${branch}`)).length > 0;
}

export async function clone(remoteURL: string, branch: string, dest: string): Promise<void> {
  await exec.exec('git', ['clone', '--quiet', '--branch', branch, '--depth', '1', remoteURL, dest]);
}

export async function init(dest: string): Promise<void> {
  await exec.exec('git', ['init', dest]);
}

export async function checkout(branch: string): Promise<void> {
  await exec.exec('git', ['checkout', '--orphan', branch]);
}

export async function hasChanges(): Promise<boolean> {
  return (await gitOutput('status', '--porcelain')).length > 0;
}

export async function setConfig(key: string, value: string): Promise<void> {
  await exec.exec('git', ['config', key, value]);
}

export async function add(pattern: string, verbose: boolean): Promise<void> {
  const args: Array<string> = ['add'];
  if (verbose) {
    args.push('--verbose');
  }
  args.push('--all', pattern);
  await exec.exec('git', args);
}

export async function commit(allowEmptyCommit: boolean, author: string, message: string): Promise<void> {
  const args: Array<string> = [];
  args.push('commit');
  if (allowEmptyCommit) {
    args.push('--allow-empty');
  }
  if (author !== '') {
    args.push('--author', author);
  }
  args.push('--message', message);
  await exec.exec('git', args);
}

export async function showStat(): Promise<string> {
  return gitOutput('show', '--stat-count=1000', 'HEAD');
}

// Read the candidate commit, not the build directory or an unstaged edit.
export async function previewPage(
  file: string
): Promise<{added: number; removed: number; firstAddedLine?: number; firstRemovedLine?: number}> {
  const patch = await gitOutput(
    'show',
    '--format=',
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
    '--unified=0',
    'HEAD',
    '--',
    `:(top,literal)${file}`
  );
  if (patch.includes('\ndiff --git ')) {
    throw new Error('preview_file must select a single file');
  }
  let added = 0;
  let removed = 0;
  let firstAddedLine: number | undefined;
  let firstRemovedLine: number | undefined;
  for (const row of patchCoordinates(patch)) {
    if (row.type === 'added') {
      firstAddedLine ??= row.newLine;
      added++;
    } else if (row.type === 'removed') {
      firstRemovedLine ??= row.oldLine;
      removed++;
    }
  }
  return {added, removed, firstAddedLine, firstRemovedLine};
}

export async function push(remoteURL: string, branch: string, force: boolean): Promise<void> {
  const args: Array<string> = [];
  args.push('push');
  if (force) {
    args.push('--force');
  }
  args.push(remoteURL, branch);
  await exec.exec('git', args);
}

async function gitOutput(command: string, ...args: string[]): Promise<string> {
  const {exitCode, stdout, stderr} = await exec.getExecOutput('git', [command, ...args], {
    silent: true,
    ignoreReturnCode: true
  });
  if (exitCode !== 0) {
    throw new Error(stderr.trim() || `git ${command} exited with code ${exitCode}`);
  }
  return stdout.trim();
}
