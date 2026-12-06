import * as core from '@actions/core';

import {defaults} from './git.js';

export interface Inputs {
  domain: string;
  repo: string;
  targetBranch: string;
  keepHistory: boolean;
  allowEmptyCommit: boolean;
  buildDir: string;
  absoluteBuildDir: boolean;
  followSymlinks: boolean;
  committer: string;
  author: string;
  commitMessage: string;
  fqdn: string;
  jekyll: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export async function getInputs(): Promise<Inputs> {
  return {
    domain: core.getInput('domain') || 'github.com',
    repo: core.getInput('repo') || process.env['GITHUB_REPOSITORY'] || '',
    targetBranch: core.getInput('target_branch') || defaults.targetBranch,
    keepHistory: core.getBooleanInput('keep_history'),
    allowEmptyCommit: core.getBooleanInput('allow_empty_commit'),
    buildDir: core.getInput('build_dir', {required: true}),
    absoluteBuildDir: core.getBooleanInput('absolute_build_dir'),
    followSymlinks: core.getBooleanInput('follow_symlinks'),
    committer: core.getInput('committer') || defaults.committer,
    author: core.getInput('author') || defaults.author,
    commitMessage: core.getInput('commit_message') || defaults.message,
    fqdn: core.getInput('fqdn'),
    jekyll: core.getBooleanInput('jekyll'),
    dryRun: core.getBooleanInput('dry_run'),
    verbose: core.getBooleanInput('verbose')
  };
}
