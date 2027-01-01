# Contributing

The most useful thing you can add is an entry: one YAML file that says whether people can stop one process.

## Add an entry

1. **Pick a process.** The [open tasks](https://matrixlolz.github.io/canistopit/tasks/) each name one and link its official page. Comment `/take` on the issue and it's yours. They are for people who are new here, so you can have one at a time. [WANTED.md](WANTED.md) has more, and `npx github:matrixlolz/canistopit --missing` lists what runs on your computer without an entry.
2. **Read the maker's own page or manual about it.** Forums, blogs and process websites don't count. For macOS, Apple publishes the manuals of many background programs with its [open source code](https://github.com/apple-oss-distributions).
3. **[Fill in the form](https://matrixlolz.github.io/canistopit/add/).** It tells you what is missing, writes the file, and opens it on GitHub.
4. **Send it from GitHub.** Press **Commit changes**, then **Propose changes**, then **Create pull request**. GitHub makes your own copy of the project along the way.

If you took an issue and there is no pull request after a week, it is free for someone else. Write `/drop` to give it back sooner. You can always pick another.

On your first pull request, GitHub holds the checks until a maintainer starts them. That happens to everyone and says nothing about your change. If a check finds a problem, it shows the message on the file in your pull request. Edit the file there, and the checks run again.

### With your own editor

Use Node.js 20 or newer. Fork and clone the project, and run this before you change anything:

```sh
npm install
```

Create `entries/<system>/<name>.yaml`, where the system is `windows`, `macos` or `linux`. Then check it and see how it looks:

```sh
npm test
node bin/canistopit.js <your process>
```

## Fields

| Field | Required | Meaning |
| --- | --- | --- |
| `name` | yes | What people call it |
| `process` | yes | A list of the names that a task manager shows, such as `[spoolsv.exe]` |
| `what` | yes | One sentence on what it does |
| `stop` | yes | `yes`, `depends` or `no` |
| `if_stopped` | yes | What stops working without it |
| `sources` | yes | A list of `url` (an official page) and `says` (what that page states, in your words) |
| `checked` | yes | The day you read the source, such as `2026-12-31` |
| `try_first` | no | Something gentler to try, such as pausing it |
| `note` | no | One more thing that people should know |
| `aliases` | no | Other names that people search for |

### Choose the answer

- `yes`: stopping it loses nothing that most people would notice.
- `depends`: you can stop it if you don't use what it provides. `if_stopped` says what that is.
- `no`: leave it running. Use this too when no official page settles it.

When two official pages disagree, follow the one for the reader's own system and mention the other in `says`. If that doesn't settle it, use `no`.

### Say how to turn it off and on

An entry with `yes` or `depends` needs one of these. An entry with `no` has none of them.

| For | Fields |
| --- | --- |
| A Windows service | `service: WSearch` and `start:`, which is how it normally starts. Services in Windows shows both: Automatic is `auto`, Automatic (Delayed Start) is `delayed-auto`, and Manual is `demand` |
| A Linux service | `units: [cups.service, cups.socket]`. List every unit that can start it |
| Anything else | `turn_off:` and `turn_on:`, each a list of short sentences |

The tool writes the commands for services, so please don't add any. A service that runs inside `svchost.exe` has `process: [svchost.exe]` and its own name in `service`.

## How we check an entry

A wrong "you can stop it" could break someone's computer.

1. The checks compare the entry with `rules/`. `protected.yaml` lists what must always say no. `sources.yaml` lists the official sites. `commands.yaml` lists the few commands that an entry may mention.
2. For a service, GitHub's Windows or Ubuntu machine runs the steps to turn it off and on again, if it has that service.
3. A maintainer opens each source and compares it with the answer.
4. A maintainer merges it. Nothing merges on its own.

If the maker's site isn't in `rules/sources.yaml` yet, add it in the same pull request and say why it is official.

## What makes a good entry

- **Use plain words.** Write for someone who has never opened a terminal.
- **Say what people lose.** "You can't print" helps more than "stops the spooler".
- **Write it yourself.** Don't copy text from other sites.
- **Try it if you can.** Turn it off and on again on your own computer, and tell us which version you used.

AI tools are fine to use, but read the source yourself before you open the pull request.

Please contribute as yourself, from one account. We merge work that a person stands behind, and we close pull requests that are sent in bulk, repeat another one or change nothing that matters. To tell us that an entry worked on your computer, use the [form](../../issues/new/choose) and not a pull request.

## Change the code

`src/lookup.js` finds the entry, `src/check.js` holds the rules for an entry, and `src/steps.js` writes the commands. The website runs the same files. `scripts/claims.js` answers `/take` and `/drop`. `src/index.js` is what other programs import, and `src/index.d.ts` describes it. `bin/` holds the command, `site/` the website and `scripts/` the build. Please open an issue before a large change.

## Make a release

This part is for maintainers. Make a release when there is something new in it, such as a batch of entries or a fix.

1. In `CHANGELOG.md`, name the version and the day, and say in plain words what changed for people who use it. Thank everyone whose work is in it by their GitHub name.
2. Put the same version in `package.json` with `npm version <version> --no-git-tag-version`. New entries and fixes raise the last number. New options raise the middle one. So does anything that could break another program, until version 1.0.0.
3. Merge both in one pull request. GitHub then runs the tests and publishes the release with the changelog text, `entries.json` and the package.
