# TapPay global: porneste backendul, frontendul si un tunel Cloudflare,
# ca aplicatia sa fie accesibila de oriunde (de exemplu de pe telefon).
#
# Rulare: dublu-clic pe start-global.bat
# Oprire: Enter in aceasta fereastra
#
# Cat timp fereastra este deschisa, scriptul verifica tunelul. Daca tunelul
# cade, il reporneste, iar serverul foloseste imediat noua adresa in codurile
# QR (o citeste din tools/tappay-url.txt).

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$tools = Join-Path $root 'tools'
$tunnelLog = Join-Path $tools 'cloudflared.log'
$urlFile = Join-Path $tools 'tappay-url.txt'
$secretFile = Join-Path $tools 'jwt-secret.txt'
# Pagina locala de stare a tunelului: /ready raspunde 200 cat timp tunelul e conectat
$tunnelMetrics = '127.0.0.1:47321'
$cloudflaredUrl = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'

$env:Path = "$env:ProgramFiles\nodejs;$env:Path"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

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

function Stop-OldInstances {
    # Alta fereastra start-global ramasa deschisa ar supraveghea un tunel vechi
    # si ar suprascrie adresa; inchid si ferestrele vechi "TapPay backend/frontend"
    Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
        Where-Object {
            $_.ProcessId -ne $PID -and $_.CommandLine -and (
                $_.CommandLine -like '*start-global.ps1*' -or
                $_.CommandLine -like "*WindowTitle = 'TapPay backend'*" -or
                $_.CommandLine -like "*WindowTitle = 'TapPay frontend'*")
        } | ForEach-Object {
            Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
            Write-Host "   Am inchis o fereastra TapPay veche (PID $($_.ProcessId))"
        }
}

function Stop-OldTunnels {
    # Un cloudflared ramas de la o pornire anterioara (de exemplu dupa ce
    # fereastra a fost inchisa cu X) ar tine o adresa veche
    Get-Process -Name cloudflared -ErrorAction SilentlyContinue | Where-Object {
        $_.Path -eq $cloudflared
    } | ForEach-Object {
        Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
        Write-Host "   Am oprit un tunel vechi (PID $($_.Id))"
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

function Test-Url($url) {
    try {
        Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10 | Out-Null
        return $true
    } catch {
        return $false
    }
}

# Tunelul e conectat la Cloudflare? (nu depinde de DNS-ul calculatorului)
function Test-Tunnel {
    try {
        $response = Invoke-WebRequest -Uri "http://$tunnelMetrics/ready" -UseBasicParsing -TimeoutSec 5
        return $response.StatusCode -eq 200
    } catch {
        return $false
    }
}

# Porneste cloudflared si asteapta adresa publica (https://....trycloudflare.com)
function Start-Tunnel {
    if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force -ErrorAction SilentlyContinue }
    $process = Start-Process -FilePath $cloudflared `
        -ArgumentList 'tunnel', '--no-autoupdate', '--metrics', $tunnelMetrics, '--url', 'http://localhost:5173' `
        -RedirectStandardError $tunnelLog `
        -RedirectStandardOutput "$tunnelLog.out" `
        -NoNewWindow -PassThru

    $url = $null
    for ($i = 0; $i -lt 60 -and -not $url; $i++) {
        Start-Sleep -Seconds 1
        if ($process.HasExited) { break }
        if (Test-Path $tunnelLog) {
            $match = Select-String -Path $tunnelLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' |
                Select-Object -First 1
            if ($match) { $url = $match.Matches[0].Value }
        }
    }
    if (-not $url) {
        if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
        throw "Tunelul nu a pornit. Detalii in $tunnelLog"
    }

    # Serverul citeste adresa din acest fisier la fiecare cod QR
    Set-Content -Path $urlFile -Value $url -Encoding ascii
    return @{ Process = $process; Url = $url }
}

# Exista adresa in DNS-ul public? Intreb direct serverul DNS Cloudflare (1.1.1.1),
# ca sa nu depind de memoria DNS a calculatorului.
# 0 = exista, 3 = nu exista (NXDOMAIN), -1 = nu am putut verifica
function Get-DnsStatus($url) {
    try {
        $name = ([Uri]$url).Host
        $answer = Invoke-RestMethod -Uri "https://cloudflare-dns.com/dns-query?name=$name&type=A" `
            -Headers @{ accept = 'application/dns-json' } -UseBasicParsing -TimeoutSec 10
        return [int]$answer.Status
    } catch {
        return -1
    }
}

# Uneori Cloudflare creeaza tunelul, dar nu publica adresa in DNS: pe telefon
# apare "site inexistent". In acest caz cer alt tunel (alta adresa).
function Start-WorkingTunnel {
    $maxAttempts = 5
    for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
        $info = Start-Tunnel
        Write-Host "   Adresa primita: $($info.Url) - astept sa apara in DNS..."
        $status = -1
        for ($i = 0; $i -lt 24; $i++) {
            $status = Get-DnsStatus $info.Url
            if ($status -ne 3) { break }
            Start-Sleep -Seconds 5
        }
        if ($status -eq 0) { Write-Host '   Adresa este publica.'; return $info }
        if ($status -eq -1) {
            Write-Host '   Nu pot verifica DNS-ul public; continui cu aceasta adresa.' -ForegroundColor Yellow
            return $info
        }
        Write-Host "   Cloudflare nu a publicat adresa in 2 minute (incercarea $attempt/$maxAttempts). Cer alta adresa..." -ForegroundColor Yellow
        if (-not $info.Process.HasExited) { Stop-Process -Id $info.Process.Id -Force -ErrorAction SilentlyContinue }
    }
    throw 'Cloudflare nu a publicat nicio adresa dupa 5 incercari. Serviciul gratuit trycloudflare.com pare sa aiba probleme; incearca mai tarziu.'
}

function Show-Address($url) {
    Write-Host ''
    Write-Host '=============================================================' -ForegroundColor Green
    Write-Host " TapPay este online la: $url" -ForegroundColor Green
    Write-Host '=============================================================' -ForegroundColor Green
    Write-Host ' Scaneaza codul de mai jos cu telefonul ca sa deschizi aplicatia.'
    Write-Host ' Codurile QR ale cererilor folosesc mereu adresa de mai sus.'
    Write-Host ' Adresa se schimba la fiecare pornire (si daca tunelul este repornit).'

    Push-Location $backend
    $qrScript = "require('qrcode').toString(process.argv[1], { type: 'terminal', small: true }, (e, s) => console.log(e ? '' : s))"
    & node -e $qrScript $url
    Pop-Location
}

$started = @()
$tunnel = $null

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
            $ProgressPreference = 'SilentlyContinue'
            Invoke-WebRequest -Uri $cloudflaredUrl -OutFile $cloudflared -UseBasicParsing
        }
    }
    Write-Host "   $cloudflared"

    # 2. Opresc serverele si tunelurile pornite anterior
    Write-Step 'Opresc eventualele servere TapPay deja pornite'
    Stop-OldInstances
    Stop-NodeOnPort 3000
    Stop-NodeOnPort 5173
    Stop-OldTunnels

    # 3. Dependentele frontendului (doar daca lipsesc)
    if (-not (Test-Path (Join-Path $frontend 'node_modules'))) {
        Write-Step 'Instalez dependentele frontendului (prima rulare)'
        Push-Location $frontend
        npm.cmd install
        Pop-Location
    }

    # 4. Tunelul Cloudflare catre frontend (http://localhost:5173)
    Write-Step 'Pornesc tunelul Cloudflare'
    $tunnelInfo = Start-WorkingTunnel
    $tunnel = $tunnelInfo.Process
    $publicUrl = $tunnelInfo.Url
    Write-Host "   Adresa publica: $publicUrl"

    # 5. Cheia secreta pentru tokenuri: aleatoare, pastrata doar pe acest calculator
    #    (cea din backend/.env este publica in GitHub, deci nu e sigura pe internet)
    if (-not (Test-Path $secretFile)) {
        $bytes = New-Object byte[] 48
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        Set-Content -Path $secretFile -Value ([Convert]::ToBase64String($bytes)) -Encoding ascii
        Write-Step 'Am generat o cheie secreta noua pentru autentificare (tools/jwt-secret.txt)'
    }
    $jwtSecret = (Get-Content $secretFile -Raw).Trim()

    # 6. Backendul: codurile QR si linkurile din email folosesc adresa publica,
    #    citita din tools/tappay-url.txt (se actualizeaza daca tunelul e repornit)
    Write-Step 'Pornesc backendul (port 3000)'
    $backendCommand = "`$host.UI.RawUI.WindowTitle = 'TapPay backend'; " +
        "`$env:JWT_SECRET = '$jwtSecret'; " +
        "`$env:FRONTEND_URL = '$publicUrl'; " +
        "`$env:PUBLIC_URL_FILE = '$urlFile'; " +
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
        Write-Host '   Adresa publica nu raspunde inca; o verific in continuare.' -ForegroundColor Yellow
    }

    Show-Address $publicUrl
    Start-Process $publicUrl

    # 9. Supraveghez tunelul pana la Enter: daca nu mai este conectat de 3 ori
    #    la rand (sau cloudflared s-a oprit), pornesc un tunel nou
    Write-Host ''
    Write-Host ' Lasa fereastra deschisa (o poti minimiza). Apasa Enter ca sa opresti TapPay.' -ForegroundColor Yellow
    $failures = 0
    $nextCheck = (Get-Date).AddSeconds(30)
    while ($true) {
        if ([Console]::KeyAvailable) {
            $key = [Console]::ReadKey($true)
            if ($key.Key -eq 'Enter') { break }
        }

        if ((Get-Date) -ge $nextCheck) {
            if ($tunnel.HasExited) {
                $failures = 3
            } elseif (-not (Test-Tunnel)) {
                $failures++
                Write-Host "   [$(Get-Date -Format HH:mm:ss)] Tunelul nu este conectat ($failures/3)" -ForegroundColor Yellow
            } elseif ((Get-DnsStatus $publicUrl) -eq 3) {
                $failures++
                Write-Host "   [$(Get-Date -Format HH:mm:ss)] Adresa publica nu mai exista in DNS ($failures/3)" -ForegroundColor Yellow
            } else {
                $failures = 0
            }

            if ($failures -ge 3) {
                if (-not (Test-Url 'http://localhost:5173/')) {
                    Write-Host '   Frontendul nu raspunde. Vezi fereastra TapPay frontend.' -ForegroundColor Red
                } else {
                    Write-Step "[$(Get-Date -Format HH:mm:ss)] Tunelul a cazut, il repornesc"
                    if (-not $tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force -ErrorAction SilentlyContinue }
                    try {
                        $tunnelInfo = Start-WorkingTunnel
                        $tunnel = $tunnelInfo.Process
                        $publicUrl = $tunnelInfo.Url
                        Wait-Url $publicUrl 60 | Out-Null
                        Show-Address $publicUrl
                        Write-Host ' Codurile QR (si cele ale cererilor vechi) folosesc acum noua adresa.' -ForegroundColor Green
                    } catch {
                        Write-Host "   $($_.Exception.Message). Reincerc in 30 de secunde." -ForegroundColor Red
                    }
                }
                $failures = 0
            }
            $nextCheck = (Get-Date).AddSeconds(30)
        }
        Start-Sleep -Milliseconds 250
    }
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
    if ($tunnel -and -not $tunnel.HasExited) {
        Stop-Process -Id $tunnel.Id -Force -ErrorAction SilentlyContinue
    }
    Stop-NodeOnPort 3000
    Stop-NodeOnPort 5173
    # Adresa tunelului nu mai este valabila dupa oprire
    if (Test-Path $urlFile) { Remove-Item $urlFile -Force -ErrorAction SilentlyContinue }
}
