# Wanted entries

Pick any of these, or something else that you know. Search the [issues](../../issues) first, in case someone has started on it. For a task with everything linked, see the [open tasks](https://matrixlolz.github.io/canistopit/tasks/).

## Windows services

Microsoft's [service guide](https://learn.microsoft.com/en-us/windows/iot/iot-enterprise/optimize/services) covers these:

- `Themes`
- `TrkWks` (Distributed Link Tracking Client)
- `PhoneSvc` (Phone Service)
- `OneSyncSvc` (Sync Host)
- `CDPSvc` (Connected Devices Platform)
- `TabletInputService` (touch keyboard)
- `Audiosrv` (Windows Audio)
- `DPS` (Diagnostic Policy Service)
- `DusmSvc` (Data Usage)
- `ShellHWDetection` (AutoPlay)
- `iphlpsvc` (IP Helper)
- `TokenBroker` (Web Account Manager)

## Windows programs

You need to find the maker's page for these:

- `ctfmon.exe`
- `taskhostw.exe`
- `sihost.exe`
- `fontdrvhost.exe`
- `StartMenuExperienceHost.exe`
- `MoUsoCoreWorker.exe`
- `CompatTelRunner.exe` (Microsoft Compatibility Telemetry)
- `smartscreen.exe`
- `PhoneExperienceHost.exe` (Phone Link)
- `Widgets.exe`
- `GameBar.exe`
- `gamingservices.exe`

## macOS

Apple's support pages say little about background programs. Apple does publish its manuals for many of them together with its [open source code](https://github.com/apple-oss-distributions), and those count as an official page. These have one:

- [`newsyslog`](https://github.com/apple-oss-distributions/syslog/blob/main/newsyslog/newsyslog.8)
- [`aslmanager`](https://github.com/apple-oss-distributions/syslog/blob/main/aslmanager.tproj/aslmanager.8)
- [`auditd`](https://github.com/apple-oss-distributions/OpenBSM/blob/main/openbsm/bin/auditd/auditd.8)
- [`CloudKeychainProxy`](https://github.com/apple-oss-distributions/Security/blob/main/keychain/SecureObjectSync/CloudKeychainProxy/CloudKeychainProxy.8)
- [`gssd`](https://github.com/apple-oss-distributions/gssd/blob/main/gssd.8)

For these, finding Apple's own page is the hard part:

- `WindowServer`
- `coreaudiod`
- `cloudd` and `bird`
- `photoanalysisd`
- `backupd` (Time Machine)
- `softwareupdated`

## Linux

- `sshd`. The service has different names on different systems, so read how yours starts it
- `packagekitd`
- `fwupd`
- `colord`
- `accounts-daemon`
- `rtkit-daemon`
- `gnome-shell`
- `gvfsd`
- `localsearch-3`, called `tracker-miner-fs-3` on older systems
- `irqbalance`
- `multipathd`

## Apps on every system

Update helpers and background programs of browsers, chat apps, game launchers and printers. Link the maker's own help page.
