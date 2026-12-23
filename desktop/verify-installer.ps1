# Use the exact installer returned by SignPath for the final release checksum.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Directory,
  [switch]$Unsigned
)
$ErrorActionPreference = 'Stop'
$version = (Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'package.json') | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid release version' }
$installer = Get-Item -LiteralPath (Join-Path $Directory 'OpenBeat-Studio-Setup.exe')
$info = $installer.VersionInfo
if ($info.ProductName -cne 'OpenBeat Studio' -or $info.ProductVersion -cne $version -or $info.FileVersion -cne $version) {
  throw 'Unexpected installer product name or version'
}
$signature = Get-AuthenticodeSignature -LiteralPath $installer.FullName
if ($Unsigned) {
  if ($signature.Status -ne 'NotSigned') { throw 'Expected an unsigned input' }
  Write-Output "Verified unsigned OpenBeat Studio $version"
  return
}
if ($signature.Status -ne 'Valid' -or $signature.SignatureType -ne 'Authenticode' -or !$signature.TimeStamperCertificate) {
  throw 'Expected a trusted, timestamped Authenticode signature'
}
$publisher = $signature.SignerCertificate.GetNameInfo('SimpleName', $false)
if ($publisher -cne 'SignPath Foundation') { throw "Unexpected publisher $publisher" }
$digest = (Get-FileHash -Algorithm SHA256 -LiteralPath $installer.FullName).Hash.ToLowerInvariant()
"$digest  $($installer.Name)" | Set-Content -LiteralPath (Join-Path $Directory 'SHA256SUMS.txt') -Encoding ascii
Write-Output "Verified OpenBeat Studio $version signed by $publisher, SHA-256 $digest"
