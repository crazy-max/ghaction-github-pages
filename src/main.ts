import addressparser from 'addressparser';
import {copy} from 'fs-extra';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as core from '@actions/core';

import * as git from './git.js';

async function run() {
  const currentdir = process.cwd();
  let tmpdir: string | undefined;

  try {
    const domain: string = core.getInput('domain') || 'github.com';
    const repo: string = core.getInput('repo') || process.env['GITHUB_REPOSITORY'] || '';
    const targetBranch: string = core.getInput('target_branch') || git.defaults.targetBranch;
    const keepHistory: boolean = /true/i.test(core.getInput('keep_history'));
    const allowEmptyCommit: boolean = /true/i.test(core.getInput('allow_empty_commit'));
    const buildDir: string = core.getInput('build_dir', {required: true});
    const absoluteBuildDir: boolean = /true/i.test(core.getInput('absolute_build_dir'));
    const followSymlinks: boolean = /true/i.test(core.getInput('follow_symlinks'));
    const committer: string = core.getInput('committer') || git.defaults.committer;
    const author: string = core.getInput('author') || git.defaults.author;
    const commitMessage: string = core.getInput('commit_message') || git.defaults.message;
    const fqdn: string = core.getInput('fqdn');
    const nojekyll: boolean = /false/i.test(core.getInput('jekyll'));
    const dryRun: boolean = /true/i.test(core.getInput('dry_run'));
    const verbose: boolean = /true/i.test(core.getInput('verbose'));

    const sourcePath = absoluteBuildDir ? path.resolve(buildDir) : path.join(currentdir, buildDir);
    if (!fs.existsSync(sourcePath)) {
      core.setFailed('Build dir does not exist');
      return;
    }

    let remoteURL = String('https://');
    const pat = process.env['GH_PAT']?.trim();
    const token = process.env['GITHUB_TOKEN']?.trim();
    if (pat) {
      core.setSecret(pat);
      core.debug(`Use GH_PAT`);
      remoteURL = remoteURL.concat(pat, '@');
    } else if (token) {
      core.setSecret(token);
      core.debug(`Use GITHUB_TOKEN`);
      remoteURL = remoteURL.concat('x-access-token:', token, '@');
    } else if (!dryRun) {
      core.setFailed('You have to provide a GITHUB_TOKEN or GH_PAT');
      return;
    }
    remoteURL = remoteURL.concat(domain, '/', repo, '.git');

    const cloneBranch = keepHistory && (await git.remoteBranchExists(remoteURL, targetBranch));
    tmpdir = fs.mkdtempSync(path.join(os.tmpdir(), 'github-pages-'));
    core.debug(`tmpdir=${tmpdir}`);
    core.debug(`currentdir=${currentdir}`);

    process.chdir(tmpdir);

    if (cloneBranch) {
      core.startGroup(`Cloning ${repo}`);
      await git.clone(remoteURL, targetBranch, '.');
      core.endGroup();
    } else {
      core.startGroup(`Initializing local git repo`);
      await git.init('.');
      await git.checkout(targetBranch);
      core.endGroup();
    }

    let copyCount = 0;
    await core.group(`Copying ${sourcePath} to ${tmpdir}`, async () => {
      await copy(sourcePath, tmpdir, {
        filter: (src, dest) => {
          if (path.basename(src).toLowerCase() === '.git') {
            return false;
          }
          if (verbose) {
            core.info(`${src} => ${dest}`);
          } else {
            if (copyCount > 1 && copyCount % 80 === 0) {
              process.stdout.write('\n');
            }
            process.stdout.write('.');
            copyCount++;
          }
          return true;
        },
        dereference: followSymlinks
      });
      core.info(`${copyCount} file(s) copied.`);
    });

    if (fqdn) {
      core.info(`Writing ${fqdn} domain name to ${path.join(tmpdir, 'CNAME')}`);
      await fs.promises.writeFile(path.join(tmpdir, 'CNAME'), fqdn.trim());
    }

    if (nojekyll) {
      core.info(`Disabling Jekyll support via ${path.join(tmpdir, '.nojekyll')}`);
      await fs.promises.writeFile(path.join(tmpdir, '.nojekyll'), '');
    }

    const commitEmpty = cloneBranch && allowEmptyCommit;
    if (!commitEmpty && !(await git.hasChanges())) {
      core.info('Nothing to deploy');
      return;
    }

    const committerPrs = addressparser(committer)[0];
    core.startGroup(`Configuring git committer`);
    await git.setConfig('user.name', committerPrs.name);
    await git.setConfig('user.email', committerPrs.address);
    core.endGroup();

    core.startGroup(`Updating index of working tree`);
    await git.add('.', verbose);
    core.endGroup();

    const authorPrs = addressparser(author)[0];
    await core.group(`Committing changes`, async () => {
      await git.commit(commitEmpty, `${authorPrs.name} <${authorPrs.address}>`, commitMessage);
      await git.showStat().then(output => {
        core.info(output);
      });
    });

    if (!dryRun) {
      core.startGroup(`Pushing ${buildDir} directory to ${targetBranch} branch on ${repo} repo`);
      if (!keepHistory) {
        core.debug(`Force push`);
      }
      await git.push(remoteURL, targetBranch, !keepHistory);
      core.endGroup();
      core.info(`Content of ${buildDir} has been deployed to GitHub Pages!`);
    } else {
      core.warning(`Push disabled (dry run)`);
    }
  } catch (error) {
    core.setFailed(error.message);
  } finally {
    if (tmpdir) {
      process.chdir(currentdir);
      await fs.promises.rm(tmpdir, {recursive: true, force: true, maxRetries: 3}).catch(error => {
        core.warning(`Could not remove ${tmpdir}: ${error.message}`);
      });
    }
  }
}

run();
