import addressparser from 'addressparser';
import {copy} from 'fs-extra';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as core from '@actions/core';

import {getInputs} from './context.js';
import * as git from './git.js';

async function run() {
  const currentdir = process.cwd();
  let tmpdir: string | undefined;

  try {
    const inputs = await getInputs();

    const sourcePath = inputs.absoluteBuildDir ? path.resolve(inputs.buildDir) : path.join(currentdir, inputs.buildDir);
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
    } else if (!inputs.dryRun) {
      core.setFailed('You have to provide a GITHUB_TOKEN or GH_PAT');
      return;
    }
    remoteURL = remoteURL.concat(inputs.domain, '/', inputs.repo, '.git');

    const cloneBranch = inputs.keepHistory && (await git.remoteBranchExists(remoteURL, inputs.targetBranch));
    tmpdir = fs.mkdtempSync(path.join(os.tmpdir(), 'github-pages-'));
    core.debug(`tmpdir=${tmpdir}`);
    core.debug(`currentdir=${currentdir}`);

    process.chdir(tmpdir);

    if (cloneBranch) {
      await core.group(`Cloning ${inputs.repo}`, async () => {
        await git.clone(remoteURL, inputs.targetBranch, '.');
      });
    } else {
      await core.group(`Initializing local git repo`, async () => {
        await git.init('.');
        await git.checkout(inputs.targetBranch);
      });
    }

    let copyCount = 0;
    await core.group(`Copying ${sourcePath} to ${tmpdir}`, async () => {
      await copy(sourcePath, tmpdir, {
        filter: (src, dest) => {
          if (path.basename(src).toLowerCase() === '.git') {
            return false;
          }
          if (inputs.verbose) {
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
        dereference: inputs.followSymlinks
      });
      core.info(`${copyCount} file(s) copied.`);
    });

    if (inputs.fqdn || !inputs.jekyll) {
      await core.group('Configuring GitHub Pages', async () => {
        if (inputs.fqdn) {
          const cname = path.join(tmpdir, 'CNAME');
          core.info(`Writing ${inputs.fqdn} domain name to ${cname}`);
          await fs.promises.writeFile(cname, inputs.fqdn.trim());
        }
        if (!inputs.jekyll) {
          const nojekyll = path.join(tmpdir, '.nojekyll');
          core.info(`Disabling Jekyll support via ${nojekyll}`);
          await fs.promises.writeFile(nojekyll, '');
        }
      });
    }

    const commitEmpty = cloneBranch && inputs.allowEmptyCommit;
    if (!commitEmpty && !(await git.hasChanges())) {
      core.info('Nothing to deploy');
      return;
    }

    const committerPrs = addressparser(inputs.committer)[0];
    await core.group(`Configuring git committer`, async () => {
      await git.setConfig('user.name', committerPrs.name);
      await git.setConfig('user.email', committerPrs.address);
    });

    await core.group(`Updating index of working tree`, async () => {
      await git.add('.', inputs.verbose);
    });

    const authorPrs = addressparser(inputs.author)[0];
    await core.group(`Committing changes`, async () => {
      await git.commit(commitEmpty, `${authorPrs.name} <${authorPrs.address}>`, inputs.commitMessage);
      await git.showStat().then(output => {
        core.info(output);
      });
    });

    if (!inputs.dryRun) {
      await core.group(
        `Pushing ${inputs.buildDir} directory to ${inputs.targetBranch} branch on ${inputs.repo} repo`,
        async () => {
          if (!inputs.keepHistory) {
            core.debug(`Force push`);
          }
          await git.push(remoteURL, inputs.targetBranch, !inputs.keepHistory);
        }
      );
      core.info(`Content of ${inputs.buildDir} has been deployed to GitHub Pages!`);
    } else {
      core.warning(`Push disabled (dry run)`);
      const file = core.getInput('preview_file');
      if (file) {
        const preview = await git.previewPage(file);
        core.setOutput('page_changes', preview);
      }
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
