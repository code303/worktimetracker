<#
.SYNOPSIS
  Collects the daily WorkTimeTracker backups from the Raspberry Pi over SSH (ADR-0020).

.DESCRIPTION
  Lists the backup files on the Pi and downloads only those missing locally, via SFTP with the
  OpenSSH client built into Windows. Files are written under a temporary name first, so an
  interrupted transfer never looks complete. Every run is logged in pull-backups.log in the
  target folder; last-pull.txt holds the time of the last successful run.
  Meant to run as a scheduled task (see docker/README.md); works in Windows PowerShell 5.1 and
  PowerShell 7.

.EXAMPLE
  .\pull-backups.ps1 -SshHost wtt-backup -RemoteDir /mnt/backup/worktimetracker -Target D:\Backups\worktimetracker
#>
[CmdletBinding()]
param(
  # Host alias from ~/.ssh/config or user@host.
  [Parameter(Mandatory = $true)] [string] $SshHost,
  # Backup folder on the Pi (BACKUP_PATH in .env).
  [Parameter(Mandatory = $true)] [string] $RemoteDir,
  # Local folder for the copies.
  [Parameter(Mandatory = $true)] [string] $Target,
  # Warn if the newest backup on the Pi is older than this many days.
  [int] $MaxAgeDays = 2,
  # Optional SSH config file instead of ~/.ssh/config.
  [string] $SshConfigFile
)

$ErrorActionPreference = 'Stop'
$pattern = '^wtt-(\d{4}-\d{2}-\d{2})\.sqlite$'

New-Item -ItemType Directory -Force -Path $Target | Out-Null
$log = Join-Path $Target 'pull-backups.log'

function Write-Log([string] $message) {
  $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $message
  Add-Content -Path $log -Value $line -Encoding UTF8
  Write-Host $line
}

# Runs SFTP commands in batch mode; aborts on the first failing command.
function Invoke-Sftp([string[]] $commands) {
  $batch = Join-Path $env:TEMP ('wtt-sftp-{0}.txt' -f [guid]::NewGuid())
  try {
    # SFTP reads the batch as plain text; no byte order mark.
    [IO.File]::WriteAllLines($batch, $commands)
    # Windows PowerShell turns stderr lines of native programs into errors; judge by exit code.
    $ErrorActionPreference = 'Continue'
    $sshArgs = @('-q', '-b', $batch, '-o', 'BatchMode=yes')
    if ($SshConfigFile) { $sshArgs += @('-F', $SshConfigFile) }
    $output = & sftp @sshArgs $SshHost 2>&1
    if ($LASTEXITCODE -ne 0) { throw "sftp fehlgeschlagen ($LASTEXITCODE): $($output -join ' ')" }
    return $output
  } finally {
    Remove-Item -Force -ErrorAction SilentlyContinue $batch
  }
}

try {
  $remote = "'" + $RemoteDir.TrimEnd('/') + "'"
  $listing = Invoke-Sftp @("cd $remote", 'ls -1')
  $names = @($listing | ForEach-Object { "$_".Trim() } | ForEach-Object { Split-Path -Leaf $_ } |
      Where-Object { $_ -match $pattern } | Sort-Object -Unique)
  if ($names.Count -eq 0) { throw "Keine Backups in $RemoteDir auf $SshHost gefunden" }

  $missing = @($names | Where-Object { -not (Test-Path (Join-Path $Target $_)) })
  if ($missing.Count -gt 0) {
    $commands = @("cd $remote")
    foreach ($name in $missing) {
      $part = (Join-Path $Target "$name.part") -replace '\\', '/'
      $commands += "get $name `"$part`""
    }
    Invoke-Sftp $commands | Out-Null
    foreach ($name in $missing) {
      $part = Join-Path $Target "$name.part"
      if ((Get-Item $part).Length -eq 0) { throw "$name ist leer" }
      Move-Item -Force $part (Join-Path $Target $name)
    }
  }
  Write-Log ("OK: {0} neu abgeholt, {1} auf dem Pi" -f $missing.Count, $names.Count)

  $newest = [datetime]::ParseExact(([regex]::Match($names[-1], $pattern)).Groups[1].Value, 'yyyy-MM-dd', $null)
  if ($newest -lt (Get-Date).Date.AddDays(-$MaxAgeDays)) {
    Write-Log ("WARNUNG: Neuestes Backup auf dem Pi ist vom {0:dd.MM.yyyy}; laeuft der Container?" -f $newest)
    Set-Content -Path (Join-Path $Target 'last-pull.txt') -Value ('{0:yyyy-MM-dd HH:mm:ss} (Backup veraltet)' -f (Get-Date))
    exit 2
  }
  Set-Content -Path (Join-Path $Target 'last-pull.txt') -Value ('{0:yyyy-MM-dd HH:mm:ss}' -f (Get-Date))
  exit 0
} catch {
  Get-ChildItem -Path $Target -Filter '*.part' -ErrorAction SilentlyContinue | Remove-Item -Force
  Write-Log "FEHLER: $($_.Exception.Message)"
  exit 1
}
