[![GitHub release](https://img.shields.io/github/release/crazy-max/ghaction-github-pages.svg?style=flat-square)](https://github.com/crazy-max/ghaction-github-pages/releases/latest)
[![GitHub marketplace](https://img.shields.io/badge/marketplace-github--pages-blue?logo=github&style=flat-square)](https://github.com/marketplace/actions/github-pages)
[![CI workflow](https://img.shields.io/github/actions/workflow/status/crazy-max/ghaction-github-pages/ci.yml?branch=dev&label=ci&logo=github&style=flat-square)](https://github.com/crazy-max/ghaction-github-pages/actions?workflow=ci)
[![Test workflow](https://img.shields.io/github/actions/workflow/status/crazy-max/ghaction-github-pages/test.yml?branch=dev&label=test&logo=github&style=flat-square)](https://github.com/crazy-max/ghaction-github-pages/actions?workflow=test)
[![Codecov](https://img.shields.io/codecov/c/github/crazy-max/ghaction-github-pages?logo=codecov&style=flat-square)](https://codecov.io/gh/crazy-max/ghaction-github-pages)

[![Become a sponsor](https://img.shields.io/badge/sponsor-crazy--max-181717.svg?logo=github&style=flat-square)](https://github.com/sponsors/crazy-max)
[![Paypal Donate](https://img.shields.io/badge/donate-paypal-00457c.svg?logo=paypal&style=flat-square)](https://www.paypal.me/crazyws)

## About

A GitHub Action to deploy to GitHub Pages

![GitHub Pages](.github/ghaction-github-pages.png)

___

* [Usage](#usage)
  * [Workflow](#workflow)
  * [Deploy to another repository](#deploy-to-another-repository)
  * [Sign commits](#sign-commits)
  * [Check availability of GitHub Pages](#check-availability-of-github-pages)
* [Customizing](#customizing)
  * [inputs](#inputs)
  * [environment variables](#environment-variables)
* [Contributing](#contributing)
* [License](#license)

## Usage

### Workflow

Below is a simple snippet to deploy to GitHub Pages with a dummy HTML page.

A [workflow](https://github.com/crazy-max/ghaction-github-pages/actions?query=workflow%3Aci)
is also available for this repository and deploys [every day to GitHub Pages](https://crazy-max.github.io/ghaction-github-pages/).

```yaml
name: website

on: push

permissions: 
  contents: write

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      -
        name: Gen dummy page
        run: |
          mkdir public
          cat > public/index.html <<EOL
          <!doctype html>
          <html>
            <head>
              <title>GitHub Pages deployed!</title>
            </head>
            <body>
              <p>GitHub Pages with <strong>${{ github.sha }}</strong> commit ID has been deployed through <a href="https://github.com/marketplace/actions/github-pages">GitHub Pages action</a> successfully.</p>
            </body>
          </html>
          EOL
      -
        name: Deploy to GitHub Pages
        uses: crazy-max/ghaction-github-pages@v5
        with:
          target_branch: gh-pages
          build_dir: public
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### Deploy to another repository

The built-in `GITHUB_TOKEN` is scoped to the repository running the workflow.
To publish to another repository, you can generate a GitHub App installation
token for the destination on each run.

Give the app the **Contents: Read and write** repository permission and install
it on the destination repository. In the repository running the workflow, save
the app's client ID as the `APP_CLIENT_ID` variable and its private key as the
`APP_PRIVATE_KEY` secret.

After building your site into `public`, add these steps. Replace `octo-org` and
`pages-site` with the destination owner and repository name. Leave `GH_PAT`
unset because it takes precedence over `GITHUB_TOKEN`.

```yaml
      -
        name: Create a token for the destination repository
        id: app-token
        uses: actions/create-github-app-token@v3.4.0
        with:
          client-id: ${{ vars.APP_CLIENT_ID }}
          private-key: ${{ secrets.APP_PRIVATE_KEY }}
          owner: octo-org
          repositories: pages-site
          permission-contents: write
      -
        name: Deploy to GitHub Pages
        uses: crazy-max/ghaction-github-pages@v5
        with:
          repo: octo-org/pages-site
          build_dir: public
        env:
          GITHUB_TOKEN: ${{ steps.app-token.outputs.token }}
```

### Sign commits

You can use the [Import GPG](https://github.com/crazy-max/ghaction-import-gpg)
action along with this one to sign commits:

```yaml
      -
        name: Import GPG key
        uses: crazy-max/ghaction-import-gpg@v6
        with:
          gpg_private_key: ${{ secrets.GPG_PRIVATE_KEY }}
          passphrase: ${{ secrets.PASSPHRASE }}
          git_user_signingkey: true
          git_commit_gpgsign: true
      -
        name: Deploy to GitHub Pages
        uses: crazy-max/ghaction-github-pages@v5
        with:
          target_branch: gh-pages
          build_dir: public
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### Check availability of GitHub Pages

You can use the [GitHub Status](https://github.com/crazy-max/ghaction-github-status)
action along with this one to check the availability of GitHub Pages before
deploying:

```yaml
      -
        name: Check GitHub Pages status
        uses: crazy-max/ghaction-github-status@v3
        with:
          pages_threshold: major_outage
      -
        name: Deploy to GitHub Pages
        uses: crazy-max/ghaction-github-pages@v5
        with:
          target_branch: gh-pages
          build_dir: public
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

## Customizing

### inputs

Following inputs can be used as `step.with` keys

| Name                 | Type   | Description                                                                                                         |
|----------------------|--------|---------------------------------------------------------------------------------------------------------------------|
| `domain`             | String | Git domain (default `github.com`)                                                                                   |
| `repo`               | String | GitHub repository where assets will be deployed (default `$GITHUB_REPOSITORY`)                                      |
| `target_branch`      | String | Git branch where assets will be deployed (default `gh-pages`)                                                       |
| `keep_history`       | Bool   | Create incremental commit instead of doing push force (default `false`)                                             |
| `allow_empty_commit` | Bool   | Allow an empty commit when updating an existing branch with `keep_history` (default `false`)                        |
| `build_dir`          | String | Build directory to deploy (**required**)                                                                            |
| `absolute_build_dir` | Bool   | Whether to treat `build_dir` as an absolute path (defaults to `false`, making it relative to the working directory) |
| `follow_symlinks`    | Bool   | If enabled, the content of symbolic links will be copied (default `false`)                                          |
| `committer`          | String | Committer name and email address as `Display Name <joe@foo.bar>` (defaults to the GitHub Actions bot user)          |
| `author`             | String | Author name and email address as `Display Name <joe@foo.bar>` (defaults to the GitHub Actions bot user)             |
| `commit_message`     | String | Commit message (default `Deploy to GitHub pages`)                                                                   |
| `fqdn`               | String | Write the given domain name to the CNAME file                                                                       |
| `jekyll`             | Bool   | Allow Jekyll to build your site (default `true`)                                                                    |
| `preview_file`       | String | Inspect one text file relative to the deployment root in a dry run (see below) |
| `dry_run`            | Bool   | If enabled, nothing will be pushed (default `false`)                                                                |
| `verbose`            | Bool   | Enable verbose output (default `false`)                                                                             |

### Dry run output

Set `dry_run: true` and `preview_file: index.html` to check how the generated
landing page would change before deploying. The `page_changes` output is JSON,
for example `{"added":2,"removed":1,"firstAddedLine":17,"firstRemovedLine":17}`.
The positions are one-based in the candidate and parent versions respectively.
No file contents are returned. Missing, binary or unchanged text yields zero
line counts and absent positions. The path is literal, without glob expansion.

Use `keep_history: true` to compare with an existing target branch. An orphan
commit treats the entire page as new. No output is set if no commit is made,
if no preview file is requested, or during a real push.

### environment variables

Following environment variables can be used as `step.env` keys

| Name           | Description                                                                                                                                                                                                           |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `GITHUB_TOKEN` | Workflow token for the current repository or a [GitHub App installation token](#deploy-to-another-repository) for the destination.                                                                                    |
| `GH_PAT`       | [Personal access token](https://docs.github.com/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) with write access to the destination. Takes precedence over `GITHUB_TOKEN`. |

## Contributing

Want to contribute? Awesome! The most basic way to show your support is to star
the project, or to raise issues. You can also support this project by [**becoming a sponsor on GitHub**](https://github.com/sponsors/crazy-max)
or by making a [PayPal donation](https://www.paypal.me/crazyws) to ensure this
journey continues indefinitely!

Thanks again for your support, it is much appreciated! :pray:

## License

MIT. See `LICENSE` for more details.
