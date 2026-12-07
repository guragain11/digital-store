# Writes server/.env with the Supabase connection string.
# Asks for the database password without showing it; nothing is stored anywhere else.
$ref = 'ibxthulqypqdynmvhcdv'
$pw = Read-Host "Supabase database password for project $ref" -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pw))
if (-not $plain) { Write-Host 'No password entered; nothing changed.'; exit 1 }
$enc = [Uri]::EscapeDataString($plain)   # characters like @ must be encoded inside the URL
$env_file = Join-Path $PSScriptRoot '.env'
Set-Content -Path $env_file -Value "DATABASE_URL=postgresql://postgres:$enc@db.$ref.supabase.co:5432/postgres" -Encoding ascii
Write-Host "Saved $env_file"
