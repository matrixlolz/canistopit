# Wanted entries

Pick any of these, or something else that you know. Search the [issues](../../issues) first, in case someone has started on it. For a task with everything linked, see the [open tasks](https://matrixlolz.github.io/canistopit/tasks/).

## Windows services

Microsoft's [service guide](https://learn.microsoft.com/en-us/windows/iot/iot-enterprise/optimize/services) covers these. Each one is a small entry from one or two pages:

- `SCardSvr` (Smart Card)
- `PhoneSvc` (Phone Service)
- `WwanSvc` (WWAN AutoConfig)
- `dot3svc` (Wired AutoConfig)
- `lltdsvc` (Link-Layer Topology Discovery Mapper)
- `RasAuto` (Remote Access Auto Connection Manager)
- `SstpSvc` (Secure Socket Tunneling Protocol Service)
- `PolicyAgent` (IPsec Policy Agent)
- `IKEEXT` (IKE and AuthIP IPsec Keying Modules)
- `FDResPub` (Function Discovery Resource Publication)
- `seclogon` (Secondary Logon)
- `UserManager` (User Manager)
- `SDRSVC` (Windows Backup)
- `Fax`
- `wisvc` (Windows Insider Service)
- `WalletService`
- `SEMgrSvc` (Payments and NFC/SE Manager)
- `CscService` (Offline Files)
- `StorSvc` (Storage Service)
- `InstallService` (Microsoft Store Install Service)

## Windows programs

You need to find the maker's page for these:

- `ApplicationFrameHost.exe`
- `LockApp.exe`
- `Widgets.exe`
- `GameBar.exe`
- `dasHost.exe`
- `UserOOBEBroker.exe`
- `wermgr.exe`
- `MSBuild.exe`
- `WindowsTerminal.exe`

## Apps on Windows

Link the maker's own help page that says what the program does, and how to close it or keep it from starting:

- Steam: `steam.exe`, `steamwebhelper.exe` and `SteamService.exe`. Its [help article](https://help.steampowered.com/en/faqs/view/6089-6768-F7FB-C46F) says how to keep it from starting
- `NVDisplay.Container.exe` and `nvcontainer.exe` (NVIDIA)
- `RadeonSoftware.exe` (AMD)
- `igfxEM.exe` and `igfxCUIService.exe` (Intel graphics)
- `RtkAudUService64.exe` (Realtek)
- `iCUE.exe` (Corsair)
- `Lenovo.Modern.ImController.exe`
- `TeamViewer_Service.exe`
- `AnyDesk.exe`
- `Spotify.exe`
- `EADesktop.exe`
- `Battle.net.exe`
- `WhatsApp.exe`
- `opera.exe` and `brave.exe`
- `vmware-authd.exe` (VMware Workstation)

## macOS

Apple's support pages say little about background programs. Apple does publish its manuals for many of them together with its [open source code](https://github.com/apple-oss-distributions), and those count as an official page. These have one:

- [`newsyslog`](https://github.com/apple-oss-distributions/syslog/blob/main/newsyslog/newsyslog.8)
- [`aslmanager`](https://github.com/apple-oss-distributions/syslog/blob/main/aslmanager.tproj/aslmanager.8)
- [`auditd`](https://github.com/apple-oss-distributions/OpenBSM/blob/main/openbsm/bin/auditd/auditd.8)
- [`CloudKeychainProxy`](https://github.com/apple-oss-distributions/Security/blob/main/keychain/SecureObjectSync/CloudKeychainProxy/CloudKeychainProxy.8)
- [`gssd`](https://github.com/apple-oss-distributions/gssd/blob/main/gssd.8)

For these, finding Apple's own page is the hard part:

- `bird`
- `photoanalysisd` and `mediaanalysisd`
- `backupd` (Time Machine)
- `softwareupdated`
- `nsurlsessiond`
- `trustd`
- `hidd`
- `powerd`

## Linux

- `multipathd` can often be turned off. Who finds the official page that says when?
- `apport` and `whoopsie`
- `kerneloops`
- `acpid`
- `boltd`
- `iio-sensor-proxy`
- `auditd`
- `udisksd`
- `smbd` and `nmbd`
- `tuned`
- `power-profiles-daemon`
- `networkd-dispatcher`
- `evolution-data-server`
- `xdg-desktop-portal`
- `kdeconnectd` and `baloo_file`
- kernel threads such as `rcu_preempt`, `migration`, `kauditd`, `ksmd` and `khungtaskd`

## Apps on every system

Update helpers and background programs of browsers, chat apps, game launchers and printers. Most entries for apps cover Windows only so far, so the same app on macOS or Linux is welcome too.
