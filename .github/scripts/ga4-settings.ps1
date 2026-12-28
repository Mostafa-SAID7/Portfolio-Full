# Writes the Google Analytics settings that the API reads from App_Data/keys.
# $Key is the JSON key file of the service account, exactly as Google gives it.
param([string] $PropertyId, [string] $Key, [string] $Path)

$PropertyId = "$PropertyId".Trim()
if (-not $PropertyId -and -not "$Key".Trim()) {
  Write-Output "Google Analytics is not set up in the secrets; the server keeps what it has."
  return
}
if ($PropertyId -notmatch '^\d+$') {
  throw "GA4_PROPERTY_ID must be the numeric property ID (GA4 > Admin > Property details), not the G- measurement ID."
}

# The parser's own message can quote the text, so it is not passed on.
try { $account = $Key | ConvertFrom-Json -ErrorAction Stop } catch { $account = $null }
if (-not $account.client_email -or "$($account.private_key)" -notmatch 'BEGIN PRIVATE KEY') {
  throw "GA4_SERVICE_ACCOUNT_JSON must be the whole JSON key file of the service account."
}

New-Item -ItemType Directory -Force (Split-Path $Path) | Out-Null
[ordered]@{
  property_id = $PropertyId
  client_email = $account.client_email
  private_key = $account.private_key
} | ConvertTo-Json | Set-Content $Path
Write-Output "Google Analytics settings are ready to upload."
