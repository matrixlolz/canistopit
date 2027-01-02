$ErrorActionPreference='SilentlyContinue'
New-Item -ItemType Directory out | Out-Null
Get-ComputerInfo -Property OsName,OsVersion,OsBuildNumber,WindowsVersion,OsArchitecture | ConvertTo-Json | Out-File out/os.json -Encoding utf8
Get-CimInstance Win32_Service | % {
  $k="HKLM:\SYSTEM\CurrentControlSet\Services\$($_.Name)"
  [pscustomobject]@{name=$_.Name;display=$_.DisplayName;start=$_.StartMode;delayed=$_.DelayedAutoStart;state=$_.State;path=$_.PathName;description=$_.Description;dll=(Get-ItemProperty "$k\Parameters" ServiceDll).ServiceDll;deps=((Get-Service $_.Name).DependentServices.Name -join ',')}
} | ConvertTo-Json -Depth 3 | Out-File out/services.json -Encoding utf8
Get-CimInstance Win32_Process | Select Name,ExecutablePath | Sort Name -Unique | ConvertTo-Json | Out-File out/processes.json -Encoding utf8
$names = Get-Content names.txt
$files = Get-ChildItem C:\Windows,'C:\Program Files','C:\Program Files (x86)',C:\ProgramData -Recurse -File -Include $names -Force | ? { $_.FullName -notmatch '\\WinSxS\\|\\servicing\\|SoftwareDistribution' }
$files | % {
  $s=Get-AuthenticodeSignature $_.FullName
  [pscustomobject]@{file=$_.FullName;description=$_.VersionInfo.FileDescription;company=$_.VersionInfo.CompanyName;product=$_.VersionInfo.ProductName;signer=$s.SignerCertificate.Subject;status="$($s.Status)"}
} | ConvertTo-Json | Out-File out/files.json -Encoding utf8
