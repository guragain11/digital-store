# Writes server/.env with the Supabase settings this store needs.
# Asks for each secret without showing it on screen; nothing is stored anywhere else.
$ref = 'ibxthulqypqdynmvhcdv'
function Ask($label) {
  $s = Read-Host $label -AsSecureString
  [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
}
Write-Host ''
Write-Host '1) Database password  - Supabase > Project Settings > Database (the one you chose when you reset it)'
$pw = Ask 'Database password'
if (-not $pw) { Write-Host 'No password entered; nothing changed.'; exit 1 }
Write-Host ''
Write-Host '2) Secret API key     - Supabase > Project Settings > API Keys > "service_role" / Secret key'
Write-Host '   (a long key starting with eyJ... or sb_secret_... ; NOT the database password)'
$key = Ask 'Secret API key'
if ($key -and $key -eq $pw) { Write-Host 'That is the database password again, not the API key. Nothing changed.'; exit 1 }
$enc = [Uri]::EscapeDataString($pw)   # characters like @ must be encoded inside the URL
$lines = @(
  "DATABASE_URL=postgresql://postgres:$enc@db.$ref.supabase.co:5432/postgres",
  "SUPABASE_URL=https://$ref.supabase.co"
)
if ($key) { $lines += "SUPABASE_SERVICE_ROLE_KEY=$key" }
Set-Content -Path (Join-Path $PSScriptRoot '.env') -Value $lines -Encoding ascii
Write-Host ''
Write-Host 'Saved server\.env  - now tell Claude "done".'
