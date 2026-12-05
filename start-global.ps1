# TapPay global: porneste backendul, frontendul si un tunel Cloudflare,
# ca aplicatia sa fie accesibila de oriunde (de exemplu de pe telefon).
#
# Rulare: dublu-clic pe start-global.bat
# Oprire: Enter in aceasta fereastra (sau inchiderea ei)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$tools = Join-Path $root 'tools'
$tunnelLog = Join-Path $tools 'cloudflared.log'
$urlFile = Join-Path $tools 'tappay-url.txt'
$secretFile = Join-Path $tools 'jwt-secret.txt'
$cloudflaredUrl = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'

$env:Path = "$env:ProgramFiles\nodejs;$env:Path"

function Write-Step($text) {
    Write-Host ''
    Write-Host "== $text" -ForegroundColor Cyan
}

function Stop-NodeOnPort($port) {
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
        $process = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue
        if ($process -and $process.ProcessName -eq 'node') {
            Stop-Process -Id $process.Id -Force
            Write-Host "   Am oprit procesul node de pe portul $port (PID $($process.Id))"
        }
    }
}

function Wait-Url($url, $seconds) {
    for ($i = 0; $i -lt $seconds; $i++) {
        try {
            Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5 | Out-Null
            return $true
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

$started = @()

try {
    Write-Host 'TapPay - pornire cu acces global (Cloudflare Tunnel)' -ForegroundColor Green

    # 1. cloudflared
    Write-Step 'Verific cloudflared'
    New-Item -ItemType Directory -Force -Path $tools | Out-Null

    $cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
    if (-not $cloudflared) {
        $cloudflared = Join-Path $tools 'cloudflared.exe'
        if (-not (Test-Path $cloudflared)) {
            Write-Host "   Descarc cloudflared (programul oficial Cloudflare, ~55 MB) de pe GitHub..."
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            $ProgressPreference = 'SilentlyContinue'
            Invoke-WebRequest -Uri $cloudflaredUrl -OutFile $cloudflared -UseBasicParsing
        }
    }
    Write-Host "   $cloudflared"

    # 2. Opresc serverele pornite anterior
    Write-Step 'Opresc eventualele servere TapPay deja pornite'
    Stop-NodeOnPort 3000
    Stop-NodeOnPort 5173

    # 3. Dependentele frontendului (doar daca lipsesc)
    if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
        Write-Step 'Instalez dependentele frontendului (prima rulare)'
        Push-Location $frontend
        npm.cmd install
        Pop-Location
    }

    # 4. Tunelul Cloudflare catre frontend (http://localhost:5173)
    Write-Step 'Pornesc tunelul Cloudflare'
    if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force }
    $tunnel = Start-Process -FilePath $cloudflared `
        -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://localhost:5173' `
        -RedirectStandardError $tunnelLog `
        -RedirectStandardOutput "$tunnelLog.out" `
        -NoNewWindow -PassThru
    $started += $tunnel

    $publicUrl = $null
    for ($i = 0; $i -lt 60 -and -not $publicUrl; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Path $tunnelLog) {
            $match = Select-String -Path $tunnelLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' |
                Select-Object -First 1
            if ($match) { $publicUrl = $match.Matches[0].Value }
        }
    }
    if (-not $publicUrl) { throw "Tunelul nu a pornit. Detalii in $tunnelLog" }
    Write-Host "   Adresa publica: $publicUrl"
    Set-Content -Path $urlFile -Value $publicUrl -Encoding ascii

    # 5. Cheia secreta pentru tokenuri: aleatoare, pastrata doar pe acest calculator
    #    (cea din backend/.env este publica in GitHub, deci nu e sigura pe internet)
    if (-not (Test-Path $secretFile)) {
        $bytes = New-Object byte[] 48
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        Set-Content -Path $secretFile -Value ([Convert]::ToBase64String($bytes)) -Encoding ascii
        Write-Step 'Am generat o cheie secreta noua pentru autentificare (tools/jwt-secret.txt)'
    }
    $jwtSecret = (Get-Content $secretFile -Raw).Trim()

    # 6. Backendul: codurile QR si linkurile din email folosesc adresa publica
    Write-Step 'Pornesc backendul (port 3000)'
    $backendCommand = "`$host.UI.RawUI.WindowTitle = 'TapPay backend'; " +
        "`$env:JWT_SECRET = '$jwtSecret'; " +
        "`$env:FRONTEND_URL = '$publicUrl'; " +
        "`$env:RESET_PASSWORD_URL = '$publicUrl/reset-password'; " +
        "Set-Location '$backend'; npm.cmd start"
    $started += Start-Process powershell -PassThru `
        -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $backendCommand
    if (-not (Wait-Url 'http://localhost:3000/' 40)) { throw 'Backendul nu a pornit. Vezi fereastra TapPay backend.' }

    # 7. Frontendul
    Write-Step 'Pornesc frontendul (port 5173)'
    $frontendCommand = "`$host.UI.RawUI.WindowTitle = 'TapPay frontend'; " +
        "Set-Location '$frontend'; npm.cmd run dev"
    $started += Start-Process powershell -PassThru `
        -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $frontendCommand
    if (-not (Wait-Url 'http://localhost:5173/' 60)) { throw 'Frontendul nu a pornit. Vezi fereastra TapPay frontend.' }

    # 8. Verific adresa publica
    Write-Step 'Verific adresa publica'
    if (Wait-Url $publicUrl 60) {
        Write-Host '   Aplicatia raspunde prin Cloudflare.'
    } else {
        Write-Host '   Adresa publica nu raspunde inca; mai incearca in cateva secunde.' -ForegroundColor Yellow
    }

    Write-Host ''
    Write-Host '=============================================================' -ForegroundColor Green
    Write-Host " TapPay este online la: $publicUrl" -ForegroundColor Green
    Write-Host '=============================================================' -ForegroundColor Green
    Write-Host ' Scaneaza codul de mai jos cu telefonul ca sa deschizi aplicatia.'
    Write-Host ' Codurile QR ale cererilor si linkurile din email folosesc aceasta adresa.'
    Write-Host ' Adresa se schimba la fiecare pornire.'

    Push-Location $backend
    $qrScript = "require('qrcode').toString(process.argv[1], { type: 'terminal', small: true }, (e, s) => console.log(e ? '' : s))"
    & node -e $qrScript $publicUrl
    Pop-Location

    Start-Process $publicUrl

    Write-Host ''
    Read-Host ' Apasa Enter ca sa opresti TapPay'
}
catch {
    Write-Host ''
    Write-Host "EROARE: $($_.Exception.Message)" -ForegroundColor Red
    Read-Host ' Apasa Enter ca sa inchizi'
}
finally {
    Write-Host 'Opresc TapPay...'
    foreach ($process in $started) {
        if ($process -and -not $process.HasExited) {
            Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        }
    }
    Stop-NodeOnPort 3000
    Stop-NodeOnPort 5173
}
