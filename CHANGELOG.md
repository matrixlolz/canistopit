# Changelog

What changed for people who use canistopit. The newest version is on top.

## 0.2.0 (2027-01-02)

- **Check your whole computer.** On the [new page](https://matrixlolz.github.io/canistopit/check/), paste the list of what is running and see what you can turn off, what to leave alone, and what has no entry yet. You install nothing, and the list stays in your browser.
- **Is it the real one?** Malware likes to borrow the names of Windows programs. For 53 entries, the answer now says which folder the real file is in. On Windows, `canistopit --running` lists names that run from somewhere else.
- **202 more entries**, so there are 257. Most are for Windows: its desktop programs, security parts and services, and apps such as Chrome, Edge, Teams, Discord, Zoom, Dropbox and Adobe's helpers. macOS went from 4 to 24 and Linux from 20 to 45.
- Names that Task Manager shows now find their entry too, such as "Client Server Runtime Process" and "Service Host: SysMain".
- The steps say how to open Terminal as an administrator, what START_TYPE means, and what to do when Windows asks about other services.
- Downloaded Maps starts as Automatic (Delayed Start), which its steps now bring back. They said Automatic before.
- The form for a new entry no longer chooses a startup type for you. It has boxes for the folder and for something to try first, and it opens with the right system when you come from a name without an entry.
- GitHub's Windows 11 and Windows Server machines compare the Windows entries with what they really have: the folder, the program that runs a service, and how the service starts.

## 0.1.2 (2027-01-01)

- The checks are stricter: an entry can't call a protected process stoppable under its display name, another name for it, or the shortened name that Linux shows.
- The form for a new entry shows how the page will look while you fill it in.
- You can fill in the form while it loads, and try again without losing your answers if loading fails.
- A page can name the people who wrote it. Put your GitHub name in the form, or in `by` in the file.
- Sharing a link to the website shows a picture, and search engines hear about new pages at once.

## 0.1.1 (2027-01-01)

- 15 more entries, for names that many people look up: Runtime Broker, Windows Explorer, the Windows Search box, COM Surrogate, Console Window Host, Audio Device Graph Isolation, Edge WebView2, Windows Driver Foundation, AppX Deployment (`wsappx`), Software Protection and Delivery Optimization on Windows, and `jbd2`, `ksoftirqd`, `kcompactd` and `khugepaged` on Linux.
- Linux shows `jbd2` with the name of a disk, such as `jbd2/sda1-8`. That name now finds its entry.
- Apple's published manuals count as an official source, so many more Mac processes can get an entry.
- The website has a page with the [open tasks](https://matrixlolz.github.io/canistopit/tasks/). Comment `/take` on one and it's yours for a week.
- `npm start` shows the website on your own computer, for people who work on it.

## 0.1.0 (2027-01-01)

The first version.

- 40 checked entries for Windows, macOS and Linux. Each one says whether you can stop the process, what you lose, and which official page says so.
- A [website](https://matrixlolz.github.io/canistopit/) and a command that look up a name. The command can also explain what is running on your computer.
- Steps to turn a service off and back on.
- A [form](https://matrixlolz.github.io/canistopit/add/) that writes a new entry for you.
- `lookup`, `steps` and `entries` for other programs, with types for TypeScript, and all entries as one JSON file.
