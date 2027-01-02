# canistopit

![Three answers: yes, you can stop SearchHost.exe. You can stop spoolsv.exe if you don't use it. Leave RuntimeBroker.exe running.](site/card.png)

**Can I stop this process?** Look up a name from Task Manager, Activity Monitor or `top`, and get a checked answer.

[Look one up on the website](https://matrixlolz.github.io/canistopit/), [check your whole computer](https://matrixlolz.github.io/canistopit/check/) by pasting the list of what is running, or use the command:

```console
$ canistopit spoolsv.exe

Print Spooler (spoolsv.exe, Windows)
  You can stop it if you don't use it.
  Queues print jobs and talks to your printers.

  If you stop it: You can't print, and Windows doesn't show your printers.

  Right-click the Start button and choose Terminal (Admin), or Windows PowerShell (Admin) on Windows 10. Say yes when Windows asks. Then paste one line at a time and press Enter.

  # See how it starts now, and write down START_TYPE. It is usually AUTO_START. DISABLED means that it is off already
  sc.exe qc Spooler

  Turn it off
  # Keep it from starting again
  sc.exe config Spooler start= disabled
  # Stop it now
  net stop Spooler

  Turn it back on
  # Let it start as usual. If START_TYPE was AUTO_START (DELAYED), write delayed-auto in place of auto. If it was DEMAND_START, write demand
  sc.exe config Spooler start= auto
  # Start it now
  net start Spooler
```

- **Every answer has an official source.** Each entry links the maker's own page and says what that page states.
- **It is careful.** Core parts of a system, antivirus and updates always say "leave it running". So does anything that no official page settles.
- **It shows the way back.** An entry that lets you stop something also says how to turn it on again.
- **It only gives advice.** It never stops or changes anything, and it sends nothing.

It covers 55 processes and services on Windows, macOS and Linux so far. Adding one takes a single small file.

## Try it

You need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/en/download) 20 or newer.

```sh
npx github:matrixlolz/canistopit SearchIndexer.exe
```

In this table, `canistopit` is short for `npx github:matrixlolz/canistopit`.

| Command | What it does |
| --- | --- |
| `canistopit <name>` | Looks up a process or a Windows service |
| `canistopit --running` | Explains what is running on your computer now. On Windows, it also lists programs that run from another folder than the real one |
| `canistopit --missing` | Lists what is running and has no entry yet |
| `canistopit --list` | Lists every entry |

Add `--system windows`, `macos` or `linux` to ask about another computer, and `--json` for JSON.

## Add a process

You don't need to write code. Pick an [open task](https://matrixlolz.github.io/canistopit/tasks/), or any program that you know, and [fill in the form](https://matrixlolz.github.io/canistopit/add/). It shows how the page will look, writes the file and opens it on GitHub, where you send it as a pull request. The page can name you as its writer.

This is all of the entry for ModemManager:

```yaml
name: ModemManager
process: [ModemManager]
units: [ModemManager.service]
what: Controls mobile broadband modems, such as a SIM card slot or a 4G stick.
stop: depends
if_stopped: Mobile data through a modem stops working. Wi-Fi and cable aren't affected.
sources:
  - url: https://www.freedesktop.org/software/ModemManager/man/1.22.0/ModemManager.8.html
    says: It manages mobile broadband modems.
checked: 2026-12-31
```

You don't write any commands. The tool makes them from the service's name.

[CONTRIBUTING.md](CONTRIBUTING.md) explains the fields and how we check them, and [WANTED.md](WANTED.md) lists more ideas.

## Use it in your own program

Task managers, scripts and AI assistants are welcome to use the entries under the MIT license. Please show the source link next to the answer.

**From JavaScript or TypeScript:** install it with `npm install github:matrixlolz/canistopit`, then look up a name.

```js
import { lookup, steps } from 'canistopit';

const [entry] = lookup('spoolsv.exe', { system: 'windows' });
entry.stop;              // 'depends': people can stop it if they don't use it. The others are 'yes' and 'no'.
entry.if_stopped;        // "You can't print, and Windows doesn't show your printers."
entry.sources[0].url;    // the maker's own page
steps(entry).off[0].run; // 'sc.exe config Spooler start= disabled'
```

`lookup` returns a list, which is empty when there is no entry. A Windows service that runs inside `svchost.exe` goes by its service name, such as `WSearch`. `steps` returns `null` when the answer is to leave it running. `entries` holds them all. It has no dependencies, never runs a command itself, and works in browsers too.

**From any other language:** read [entries.json](https://matrixlolz.github.io/canistopit/entries.json). It changes with every merged entry. For a copy that stays the same, take the one attached to a [release](https://github.com/matrixlolz/canistopit/releases). [src/index.d.ts](src/index.d.ts) says what each field holds.

## What it can't tell you

- **Whether a program is genuine.** Malware can use any name. For some Windows programs the answer says where the real one is, so a copy in another folder stands out. The right folder isn't proof. In Task Manager, right-click the process and choose Open file location. The file's Properties may name who signed it, and Windows Security can scan it.
- **What your computer depends on.** A program that you installed may need a service that most people don't.
- **Whether the steps work on your version.** GitHub's Windows and Ubuntu machines turn the services that they have off and on again with every change. Your computer may behave differently, so please [tell us](https://github.com/matrixlolz/canistopit/issues/new/choose) how it went.

## If an answer is wrong

Every entry links to an official page and shows the day it was checked. If you find a wrong answer, please [report it](https://github.com/matrixlolz/canistopit/issues/new/choose).

## License

[MIT](LICENSE)
