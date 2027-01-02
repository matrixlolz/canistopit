# Contributing

The most useful thing you can add is an entry: one YAML file that says whether people can stop one process.

## Add an entry

1. **Pick a process.** The [open tasks](https://matrixlolz.github.io/canistopit/tasks/) each name one and link its official page. Comment `/take` on the issue and it's yours. They are for people who are new here, so you can have one at a time. [WANTED.md](WANTED.md) has more, and `npx github:matrixlolz/canistopit --missing` lists what runs on your computer without an entry.
2. **Read the maker's own page or manual about it.** Forums, blogs and process websites don't count. For macOS, Apple publishes the manuals of many background programs with its [open source code](https://github.com/apple-oss-distributions).
3. **[Fill in the form](https://matrixlolz.github.io/canistopit/add/).** It tells you what is missing, shows how the page will look, writes the file, and opens it on GitHub. Add your GitHub name there if you want the page to name you.
4. **Send it from GitHub.** If GitHub asks, press **Fork this repository** first. That makes your own copy of the project. Then press **Commit changes**, then **Propose changes**, then **Create pull request**.

If you took an issue and there is no pull request after a week, it is free for someone else. Write `/drop` to give it back sooner. You can always pick another.

On your first pull request, GitHub holds the checks until a maintainer starts them. That happens to everyone and says nothing about your change. If a check finds a problem, it shows the message on the file in your pull request. Edit the file there, and the checks run again.

### With your own editor

Use Node.js 20 or newer. Fork and clone the project, and run this before you change anything:

```sh
npm install
```

Create `entries/<system>/<name>.yaml`, where the system is `windows`, `macos` or `linux`. Put quotes around text that has a colon in it, such as `what: "Chat: calls and games."`. Then check it and see how it looks:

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
| `folder` | no | For Windows, a list of the folders where the genuine file sits. See below |
| `by` | no | Your GitHub name, such as `[octocat]`. The page then says that you wrote it |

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

The tool writes the commands for services, so please don't add any. A service that runs inside `svchost.exe` has `process: [svchost.exe]` and its own name in `service`. `process` is always the program, and never the name of the service.

### Say where the real one is

Malware likes to borrow names that people trust, so an entry for Windows can name the folder of the genuine file: `folder: [C:\Windows\System32]`. To find it, right-click the process in Task Manager and choose **Open file location**.

- Name every folder where the maker puts it, each from `C:\` on and without a backslash at the end.
- `*` stands for any text inside one folder name. Use it for a version, as in `C:\Program Files\WindowsApps\Microsoft.YourPhone_*`, and for the name of a person, as in `C:\Users\*\AppData\Local`.
- Leave it out for a service inside `svchost.exe`, which has its own entry.

## How we check an entry

A wrong "you can stop it" could break someone's computer.

1. The checks compare the entry with `rules/`. `protected.yaml` lists what must always say no. `sources.yaml` lists the official sites. `commands.yaml` lists the few commands that an entry may mention.
2. For Windows, GitHub's machines compare the entry with what they have. They look for the file in its `folder`, and ask which program runs the `service` and how it starts. A difference fails the check. Windows Server may run a service differently, so there such a difference only shows up in the log.
3. For a service, GitHub's Windows or Ubuntu machine runs the steps to turn it off and on again, if it has that service.
4. A maintainer opens each source and compares it with the answer.
5. A maintainer merges it. Nothing merges on its own.

If the maker's site isn't in `rules/sources.yaml` yet, say in your pull request why it is official. Add it there in the same pull request if you can. If you can't, for example because you used the form, a maintainer adds it, and the check stays red until then.

## What makes a good entry

- **Use plain words.** Write for someone who has never opened a terminal.
- **Say what people lose.** "You can't print" helps more than "stops the spooler".
- **Write it yourself.** Don't copy text from other sites.
- **Try it if you can.** Turn it off and on again on your own computer, and tell us which version you used.

AI tools are fine to use, but read the source yourself before you open the pull request.

Please contribute as yourself, from one account. We merge work that a person stands behind, and we close pull requests that are sent in bulk, repeat another one or change nothing that matters. To tell us that an entry worked on your computer, use the [form](../../issues/new/choose) and not a pull request.

## Change the code

The [open tasks](https://matrixlolz.github.io/canistopit/tasks/) include some for the command and the website. You need Node.js 20 or newer, and nothing else has to be set up.

1. Fork and clone the project, then run `npm install`.
2. Make your change. To see the command, run `node bin/canistopit.js cupsd`. To see the website, run `npm start`, open the address that it prints, and reload the page after each change.
3. Add a test for it in `test/`. The file names say what each one covers, and most tests are a few lines long.
4. Run `npm test`, then open a pull request that says what people will notice. Put a picture in it if the website looks different.

Where things are:

| Place | What it does |
| --- | --- |
| `bin/canistopit.js` | the command and its options |
| `src/lookup.js` | finds the entry for a name |
| `src/render.js` | prints the answer in the terminal |
| `src/running.js` | asks the system what is running |
| `src/parse.js` | reads that list, and the lists that people paste on the website |
| `src/where.js` | compares the folder of a Windows program with its entry |
| `src/steps.js` | writes the commands that turn a service off and on |
| `src/check.js` | the rules for an entry |
| `src/index.js`, `src/index.d.ts` | what other programs import, and its types |
| `site/`, `scripts/pages.js` | the website, and the page for each entry |
| `scripts/try-facts.js` | compares the Windows entries with GitHub's Windows machines |
| `scripts/try-steps.js` | tries the steps for services on GitHub's Windows and Ubuntu machines |
| `scripts/claims.js` | answers `/take` and `/drop` |

The website runs most files in `src/` too, so only `running.js` may use things that come with Node.js, such as `node:fs`. Please keep to plain JavaScript and the one package that is there already. Open an issue before a large change, so that nobody's work is wasted.

## Make a release

This part is for maintainers. Make a release when there is something new in it, such as a batch of entries or a fix.

1. In `CHANGELOG.md`, name the version and the day, and say in plain words what changed for people who use it. Thank everyone whose work is in it by their GitHub name.
2. Put the same version in `package.json` with `npm version <version> --no-git-tag-version`. New entries and fixes raise the last number. New options raise the middle one. So does anything that could break another program, until version 1.0.0.
3. Merge both in one pull request. GitHub then runs the tests and publishes the release with the changelog text, `entries.json` and the package.
