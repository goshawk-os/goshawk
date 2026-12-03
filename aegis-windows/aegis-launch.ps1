# Aegis Browser 2.0 - Windows Native Qt6 WebEngine Launcher (Zero Firefox)
# Pure ASCII for universal Windows PowerShell 5.1+ compatibility.
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$BrowserArgs
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$NativeExe = Join-Path $Root "Aegis.exe"
$PyScript = Join-Path $Root "aegis_browser.py"
$VenvDir = Join-Path $Root ".venv"
$VenvPy = Join-Path $VenvDir "Scripts\python.exe"
$VenvPyW = Join-Path $VenvDir "Scripts\pythonw.exe"

if (Test-Path $NativeExe) {
    Start-Process -FilePath $NativeExe -ArgumentList $BrowserArgs
    exit 0
}

# Check if PySide6 (Qt6 + Qt6 WebEngine) is already installed in local portable .venv
if (Test-Path $VenvPyW) {
    $argList = @($PyScript)
    if ($BrowserArgs) { $argList += $BrowserArgs }
    Start-Process -FilePath $VenvPyW -ArgumentList $argList
    exit 0
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Aegis Browser 2.0 (Native Qt6 WebEngine - Zero Firefox)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# Option 1: Try downloading the prebuilt standalone Aegis.exe from Cloudflare R2 if available
$R2ZipUrl = "https://downloads.goshawk-os.com/aegis/AegisBrowser-Windows-x64.zip"
try {
    $head = Invoke-WebRequest -Uri $R2ZipUrl -Method Head -TimeoutSec 5 -UseBasicParsing -ErrorAction Stop
    if ($head.StatusCode -eq 200) {
        Write-Host "Prebuilt standalone Aegis.exe found on downloads.goshawk-os.com!" -ForegroundColor Green
        Write-Host "Downloading native C++ Qt6 WebEngine build..."
        $tmpZip = Join-Path $Root "Aegis-Native-Download.zip"
        Invoke-WebRequest -Uri $R2ZipUrl -OutFile $tmpZip -UseBasicParsing
        Write-Host "Extracting standalone Aegis.exe..."
        Expand-Archive -Path $tmpZip -DestinationPath $Root -Force
        Remove-Item $tmpZip -Force -ErrorAction SilentlyContinue
        $nestedExe = Join-Path $Root "Aegis-Windows\Aegis.exe"
        if (Test-Path $nestedExe) {
            Get-ChildItem (Join-Path $Root "Aegis-Windows") | Move-Item -Destination $Root -Force
            Remove-Item (Join-Path $Root "Aegis-Windows") -Recurse -Force -ErrorAction SilentlyContinue
        }
        if (Test-Path $NativeExe) {
            Write-Host "Launching native Aegis.exe..." -ForegroundColor Green
            Start-Process -FilePath $NativeExe -ArgumentList $BrowserArgs
            exit 0
        }
    }
} catch {
    # Prebuilt binary not yet published on R2 - fall back smoothly to local Qt6 PySide6 runtime
}

# Option 2: Run the bundled native Qt6 WebEngine browser via local Python 3 + PySide6
$sysPy = $null
foreach ($cand in @("py", "python", "python3")) {
    $cmd = Get-Command $cand -ErrorAction SilentlyContinue
    if ($cmd) {
        try {
            $ver = if ($cand -eq "py") { & py -3 --version 2>&1 } else { & $cand --version 2>&1 }
            if ($ver -match "Python 3\.(9|10|11|12|13)") {
                $sysPy = $cand
                break
            }
        } catch {}
    }
}

if (-not $sysPy) {
    Write-Host "To run Aegis Browser 2.0 on Windows, you have two easy options:" -ForegroundColor Yellow
    Write-Host "  1) Run 'Build Aegis Browser (Native Qt6 WebEngine)' in GitHub Actions to get"
    Write-Host "     the standalone Aegis.exe (zero Python required)."
    Write-Host "  2) Or install Python 3.12 once with:  winget install Python.Python.3.12"
    Write-Host "     and then double-click Aegis.cmd again to set up Qt6 WebEngine automatically."
    exit 1
}

Write-Host "First-time setup: creating local portable Qt6 WebEngine environment..." -ForegroundColor Cyan
if ($sysPy -eq "py") {
    & py -3 -m venv $VenvDir
} else {
    & $sysPy -m venv $VenvDir
}

if (-not (Test-Path $VenvPy)) {
    Write-Host "Failed to create local Python virtual environment." -ForegroundColor Red
    exit 1
}

Write-Host "Installing PySide6 (Qt6 + Chromium WebEngine runtime) locally into .venv..." -ForegroundColor Cyan
& $VenvPy -m pip install --upgrade pip --quiet
& $VenvPy -m pip install PySide6 --no-warn-script-location
if ($LASTEXITCODE -ne 0) {
    Write-Host "PySide6 installation failed. Check your internet connection and retry." -ForegroundColor Red
    exit 1
}

Write-Host "Setup complete! Launching Aegis Browser 2.0..." -ForegroundColor Green
$argList = @($PyScript)
if ($BrowserArgs) { $argList += $BrowserArgs }
Start-Process -FilePath $VenvPyW -ArgumentList $argList
exit 0
