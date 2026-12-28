# Returns the Web Deploy password from the MONSTERASP_PASSWORD secret. The secret
# may hold the password alone, the userPWD="..." part, or the whole
# .publishSettings file, so nothing has to be picked out of the file by hand.
param([string] $Secret)

$text = "$Secret".Trim().TrimStart([char] 0xFEFF)
if ($text -match 'userPWD\s*=\s*(["''])(.*?)\1') {
  # The file is XML, where & and quotes in a password are escaped.
  $text = [System.Net.WebUtility]::HtmlDecode($Matches[2])
}
elseif ($text -match '^(["''])(.*)\1$') {
  $text = $Matches[2]
}

$text = $text.Trim()
# GitHub hides the secret itself in the log, but not a part taken out of it.
if ($text) { [Console]::WriteLine("::add-mask::$text") }
$text
