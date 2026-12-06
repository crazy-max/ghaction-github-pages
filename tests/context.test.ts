import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {getInputs} from '../src/context.js';

describe('getInputs', () => {
  beforeEach(() => {
    vi.stubEnv('GITHUB_REPOSITORY', 'owner/site');
    for (const name of ['DOMAIN', 'REPO', 'TARGET_BRANCH', 'COMMITTER', 'AUTHOR', 'COMMIT_MESSAGE', 'FQDN']) {
      vi.stubEnv(`INPUT_${name}`, '');
    }
    for (const name of [
      'KEEP_HISTORY',
      'ALLOW_EMPTY_COMMIT',
      'ABSOLUTE_BUILD_DIR',
      'FOLLOW_SYMLINKS',
      'DRY_RUN',
      'VERBOSE'
    ]) {
      vi.stubEnv(`INPUT_${name}`, 'false');
    }
    vi.stubEnv('INPUT_JEKYLL', 'true');
    vi.stubEnv('INPUT_BUILD_DIR', 'public');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('uses the workflow repository and deployment defaults', async () => {
    expect(await getInputs()).toEqual({
      domain: 'github.com',
      repo: 'owner/site',
      targetBranch: 'gh-pages',
      keepHistory: false,
      allowEmptyCommit: false,
      buildDir: 'public',
      absoluteBuildDir: false,
      followSymlinks: false,
      committer: 'GitHub <noreply@github.com>',
      author: 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
      commitMessage: 'Deploy to GitHub pages',
      fqdn: '',
      jekyll: true,
      dryRun: false,
      verbose: false
    });
  });

  it('reads deployment overrides', async () => {
    vi.stubEnv('INPUT_REPO', 'other/site');
    vi.stubEnv('INPUT_TARGET_BRANCH', 'pages');
    vi.stubEnv('INPUT_KEEP_HISTORY', 'true');
    vi.stubEnv('INPUT_ALLOW_EMPTY_COMMIT', 'True');
    vi.stubEnv('INPUT_JEKYLL', 'false');
    vi.stubEnv('INPUT_DRY_RUN', 'TRUE');
    expect(await getInputs()).toMatchObject({
      repo: 'other/site',
      targetBranch: 'pages',
      keepHistory: true,
      allowEmptyCommit: true,
      jekyll: false,
      dryRun: true
    });
  });

  it.each(['yes', 'untrue', ''])('rejects invalid dry_run value %j', async value => {
    vi.stubEnv('INPUT_DRY_RUN', value);
    await expect(getInputs()).rejects.toThrow(/dry_run/);
  });

  it('requires a build directory', async () => {
    vi.stubEnv('INPUT_BUILD_DIR', '');
    await expect(getInputs()).rejects.toThrow(/build_dir/);
  });
});
