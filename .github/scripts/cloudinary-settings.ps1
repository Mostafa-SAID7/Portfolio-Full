# Writes the Cloudinary connection that the API reads from App_Data/keys.
# $Url is the "API environment variable" from the Cloudinary console:
# cloudinary://<API key>:<API secret>@<cloud name>
param([string] $Url, [string] $Path)

$Url = "$Url".Trim() -replace '^CLOUDINARY_URL=', ''
if (-not $Url) {
  Write-Output "Cloudinary is not set up in the secrets; the server keeps what it has."
  return
}
if ($Url -notmatch '^cloudinary://(?<key>\d+):(?<secret>[\w-]+)@(?<cloud>[\w-]+)$') {
  throw "CLOUDINARY_URL must look like cloudinary://<API key>:<API secret>@<cloud name>, without the < > marks."
}
$cloud = $Matches.cloud

# Asks Cloudinary whether the three values belong together; it changes nothing.
$pair = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("$($Matches.key):$($Matches.secret)"))
try {
  $answer = Invoke-WebRequest "https://api.cloudinary.com/v1_1/$cloud/ping" -Headers @{ Authorization = "Basic $pair" } -SkipHttpErrorCheck -TimeoutSec 30
}
catch {
  $answer = $null
  Write-Output "Cloudinary could not be reached, so the values were not checked."
}
if ($answer.StatusCode -in 401, 403, 404) {
  throw "Cloudinary refused CLOUDINARY_URL (HTTP $($answer.StatusCode)). Check that the key and secret are active and belong to this cloud name."
}

New-Item -ItemType Directory -Force (Split-Path $Path) | Out-Null
Set-Content $Path $Url
Write-Output "Cloudinary settings are ready to upload."
