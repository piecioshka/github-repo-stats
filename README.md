# github-repo-stats 🔎

<!-- prettier-ignore-start -->

![cli-available](https://badgen.net/static/cli/available/?icon=terminal)
[![node version](https://img.shields.io/node/v/github-repo-stats.svg)](https://www.npmjs.com/package/github-repo-stats)
[![npm version](https://badge.fury.io/js/github-repo-stats.svg)](https://badge.fury.io/js/github-repo-stats)
[![downloads count](https://img.shields.io/npm/dt/github-repo-stats.svg)](https://www.npmjs.com/package/github-repo-stats)
[![size](https://packagephobia.com/badge?p=github-repo-stats)](https://packagephobia.com/result?p=github-repo-stats)
[![license](https://img.shields.io/npm/l/github-repo-stats.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/github-repo-stats/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/github-repo-stats/actions/workflows/ci.yml)
![typescript](https://img.shields.io/badge/built%20with-TypeScript-3178c6.svg)

<!-- prettier-ignore-end -->

🔎 CLI to inspect GitHub repository statistics: popularity, activity, issues, releases, timeline, and traffic.

> Give a ⭐️ if this project helped you!

## Preview 🎉

![github-repo-stats demo](docs/demo.gif)

## Why this exists

GitHub already has every number this tool prints, but they are scattered: stars on the repo page, contributors and commit activity in Insights, views and clones in Traffic, download counts in Releases. Answering "is this project alive and used?" means visiting four pages, and answering it for ten repositories means doing that forty times.

- One command, one screen. `npx github-repo-stats <owner>/<repo>` and the whole picture is in the terminal, no install, no browser.
- Numbers GitHub does not show directly. The open issue count on github.com includes pull requests; here they are separated. The timeline (created, first commit, first release, latest release, last push) is computed, with the gaps spelled out in plain words.
- Scriptable. `--json` returns the same data as the printed report, so the tool composes with `jq`, cron jobs, and dashboards.
- Cheap to run. Zero runtime dependencies, a handful of API calls, and it works anonymously (with a lower rate limit) or against a GitHub Enterprise instance.

## Features

- ✅ Overview: language, license, size, topics, archived/fork flags
- ✅ Popularity: stars, forks, watchers
- ✅ Activity: last push, commits from the last 52 weeks, contributors
- ✅ Issues / PRs: open issues (without PRs) and open pull requests
- ✅ Releases: count, latest tag, total asset downloads
- ✅ Timeline: repository created → first commit → first release → latest release → last push, with human-readable gaps
- ✅ Traffic (with `GITHUB_TOKEN` and push access): views, clones, top referrers, top paths
- ✅ `--json` output for scripting
- 💾 Disk cache in `~/.cache`, so a rerun costs no API requests
- ✅ Zero runtime dependencies

## Usage

Run without installation:

```bash
npx github-repo-stats <owner>/<repo>
```

Or install globally:

```bash
npm install -g github-repo-stats
```

```bash
github-repo-stats <owner>/<repo>
```

Examples:

```bash
github-repo-stats piecioshka/super-event-emitter
github-repo-stats https://github.com/nodejs/node
github-repo-stats piecioshka/super-event-emitter --json
github-repo-stats piecioshka/super-event-emitter --no-color
```

## Authentication (optional)

Without a token the tool uses the anonymous GitHub API limit (60 requests/hour). Generate a token on the [Personal access tokens](https://github.com/settings/personal-access-tokens) page and set the `GITHUB_TOKEN` environment variable to raise the limit and unlock the traffic section:

```bash
GITHUB_TOKEN=ghp_xxx github-repo-stats <owner>/<repo>
```

Alternatively, put the token in a `.env` file in the current working directory:

```bash
echo 'GITHUB_TOKEN=ghp_xxx' > .env
github-repo-stats <owner>/<repo>
```

Only `GITHUB_TOKEN` is read from `.env`; every other variable in it is ignored. A token already present in the shell environment takes precedence over the `.env` file.

### Required token permissions

Fine-grained tokens (the default on the linked page) start with the mandatory `Metadata: Read-only` permission only. Each report section needs the following access:

| Report section | Fine-grained permission | Classic token scope |
| --- | --- | --- |
| Overview, Popularity, Activity, Timeline | `Metadata: Read-only` | none (`repo` for private) |
| Issues / Pull requests | `Pull requests: Read-only` | none (`repo` for private) |
| Releases | `Contents: Read-only` | none (`repo` for private) |
| Traffic | `Administration: Read-only` | `repo` |

> [!WARNING]
>
> A fine-grained token without these permissions responds with `403 Resource not accessible by personal access token` - the affected sections show an error while the rest of the report still renders.

If you use the [GitHub CLI](https://cli.github.com), the quickest option is reusing its token, which already has the `repo` scope:

```bash
GITHUB_TOKEN=$(gh auth token) github-repo-stats <owner>/<repo>
```

## GitHub Enterprise

Set the `GITHUB_API_URL` environment variable to point the tool at a GitHub Enterprise instance:

```bash
GITHUB_API_URL=https://github.mycompany.com/api/v3 github-repo-stats <owner>/<repo>
```

When the variable is not set, the tool talks to `https://api.github.com`.

`GITHUB_API_URL` is read only from the shell environment, never from `.env`: the token is sent to that address, and a `.env` file in the current directory may come from a cloned repository you do not control. A `GITHUB_API_URL` found in `.env` is ignored with a warning.

> [!NOTE]
>
> The traffic section requires push access to the repository - GitHub exposes views and clones only to maintainers, and only for the last 14 days.

> [!TIP]
>
> The token is read exclusively from the environment. There is no `--token` flag on purpose: command-line arguments end up in the shell history.

## How it works

- The open PR count is read from the `Link` pagination header of `/pulls?per_page=1` - no Search API, no listing thousands of items. The open issue count is the repository's `open_issues_count` (which includes pull requests) minus that PR count.
- The first commit is found with two requests: the `Link` header points at the last page of `/commits?per_page=1`, which holds the oldest commit.
- The HTTP client waits out GitHub's secondary rate limit (detected by response body, not headers), retries transient failures, and reports the reset time when the primary limit is exhausted.
- Successful responses are cached on disk, so a rerun (switching to `--json`, a second look at the same repository) costs no API requests at all. Requests that never leave the machine cannot trip a rate limit either.

## Caching

Responses live in `$XDG_CACHE_HOME/github-repo-stats`, falling back to `~/.cache/github-repo-stats`. The cache belongs to the user rather than to the package, so a global install stays read-only and the cache survives a reinstall.

Entries are valid for **12 hours**. Set `CACHE_TTL_HOURS` to change the window, or `0` to keep them forever. `--no-cache` skips the cache for a single run; fresh responses still refresh it.

```bash
# Ignore anything cached more than an hour ago
CACHE_TTL_HOURS=1 github-repo-stats <owner>/<repo>

# Bypass the cache entirely for this run
github-repo-stats <owner>/<repo> --no-cache
```

A `202` response is never cached - GitHub returns it with an empty body while it computes an endpoint, and the point is to ask again later.

## Related tools

| Tool | What it does | How it differs |
| --- | --- | --- |
| [GitHub Insights](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository) (web UI) | Traffic, contributors, commit activity for a single repository | Browser only, one page per metric, nothing to pipe into a script |
| [`gh` CLI](https://cli.github.com) | Official CLI: `gh repo view`, `gh api <endpoint>` | Gives you raw endpoints; the derived values (issues without PRs, first commit, timeline gaps) are yours to assemble |
| [jgehrcke/github-repo-stats](https://github.com/jgehrcke/github-repo-stats) | GitHub Action that snapshots traffic data into a repository and renders HTML/PDF reports | Runs in CI and keeps history past GitHub's 14-day traffic window; this project is a one-shot snapshot from your terminal (same name, unrelated codebase) |
| [star-history.com](https://www.star-history.com) | Star count over time as a chart | Stars only, hosted web service |
| [git-quick-stats](https://github.com/git-quick-stats/git-quick-stats) | Statistics from a local clone: authors, commits per day, per branch | Reads git history offline, so it knows nothing about stars, issues, releases, or traffic |

## Related tools

| Tool | What it does | How it differs |
| --- | --- | --- |
| [GitHub Insights](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository) (web UI) | Traffic, contributors, commit activity for a single repository | Browser only, one page per metric, nothing to pipe into a script |
| [`gh` CLI](https://cli.github.com) | Official CLI: `gh repo view`, `gh api <endpoint>` | Gives you raw endpoints; the derived values (issues without PRs, first commit, timeline gaps) are yours to assemble |
| [jgehrcke/github-repo-stats](https://github.com/jgehrcke/github-repo-stats) | GitHub Action that snapshots traffic data into a repository and renders HTML/PDF reports | Runs in CI and keeps history past GitHub's 14-day traffic window; this project is a one-shot snapshot from your terminal (same name, unrelated codebase) |
| [star-history.com](https://www.star-history.com) | Star count over time as a chart | Stars only, hosted web service |
| [git-quick-stats](https://github.com/git-quick-stats/git-quick-stats) | Statistics from a local clone: authors, commits per day, per branch | Reads git history offline, so it knows nothing about stars, issues, releases, or traffic |

## Development

```bash
npm test              # unit tests (Vitest)
npm run lint          # ESLint
npm run build         # TypeScript
npm run format:check  # Prettier
```

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
