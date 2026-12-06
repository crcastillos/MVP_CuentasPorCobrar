param(
    [string] $PostgreSqlBin = 'C:/Program Files/PostgreSQL/17/bin',
    [string] $Chromium = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    [ValidateSet('Debug', 'Release')] [string] $Configuration = 'Debug',
    [switch] $SoloApi,
    [switch] $Baseline
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

if ($Baseline -and $SoloApi) {
    throw 'Usa -SoloApi o -Baseline, no ambos: el baseline de UI necesita la SPA en ejecución.'
}

function Get-PuertoLocal {
    $socket = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $socket.Start()
    try { return $socket.LocalEndpoint.Port }
    finally { $socket.Stop() }
}

function Invoke-Paso([string] $nombre, [scriptblock] $accion) {
    & $accion
    if ($LASTEXITCODE -ne 0) { throw "$nombre terminó con código $LASTEXITCODE." }
}

function Wait-Servicio([string] $url, [Diagnostics.Process] $proceso) {
    $hasta = [DateTime]::UtcNow.AddSeconds(30)
    do {
        $proceso.Refresh()
        if ($proceso.HasExited) { throw "El servicio $url terminó antes de iniciar." }
        try {
            Invoke-WebRequest -Uri $url -TimeoutSec 2 | Out-Null
            return
        } catch {
            Start-Sleep -Milliseconds 300
        }
    } while ([DateTime]::UtcNow -lt $hasta)
    throw "El servicio $url no respondió."
}

$work = Join-Path $root ('node_modules/.cobros-test-' + [Guid]::NewGuid().ToString('N'))
$pgData = Join-Path $work 'pg'
$pgPort = Get-PuertoLocal
$apiPort = Get-PuertoLocal
$webPort = Get-PuertoLocal
$base = "http://127.0.0.1:$apiPort"
$pg = Join-Path $PostgreSqlBin 'pg_ctl.exe'
$app = Join-Path $root 'Backend/TributoSV.Api'
$dll = Join-Path $app "bin/$Configuration/net10.0/TributoSV.Api.dll"
$pgLog = Join-Path $work 'postgres.log'
$env:ConnectionStrings__DefaultConnection = "Host=127.0.0.1;Port=$pgPort;Database=cobros_acceptance;Username=postgres;SSL Mode=Disable;Timeout=5"
$env:COBROS_TEST_DATABASE_URL = "postgresql://postgres@127.0.0.1:$pgPort/cobros_acceptance?sslmode=disable"
$env:COBROS_TEST_BASE_URL = $base
$env:COBROS_TEST_PSQL = Join-Path $PostgreSqlBin 'psql.exe'
$env:COBROS_TEST_EMAIL = 'prueba-cobros@example.test'
$env:COBROS_TEST_PASSWORD = 'CobrosLocal2026!'
$env:Admin__Email = $env:COBROS_TEST_EMAIL
$env:Admin__Password = $env:COBROS_TEST_PASSWORD
$env:Jwt__Secret = 'clave-local-exclusiva-de-pruebas-cobros-2026'
$env:DOTNET_ENVIRONMENT = 'Development'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:Logging__LogLevel__Default = 'Warning'
$env:Logging__LogLevel__Microsoft = 'Warning'

$backend = $null
$vite = $null
$postgres = $false
$ef = @('--no-build', '--configuration', $Configuration,
    '--project', 'Backend/TributoSV.Infrastructure', '--startup-project', 'Backend/TributoSV.Api')
function Start-Backend([string] $etapa) {
    $opciones = @{
        FilePath = 'dotnet'
        ArgumentList = @(('"{0}"' -f $dll), '--urls', $base)
        WorkingDirectory = $app
        WindowStyle = 'Hidden'
        PassThru = $true
        RedirectStandardOutput = Join-Path $work "api-$etapa.log"
        RedirectStandardError = Join-Path $work "api-$etapa.err.log"
    }
    Start-Process @opciones
}

try {
    New-Item -ItemType Directory -Path $work | Out-Null
    Invoke-Paso 'Inicialización local' {
        & (Join-Path $PostgreSqlBin 'initdb.exe') -D $pgData -U postgres -A trust --encoding=UTF8 --no-locale | Out-Null
    }
    Invoke-Paso 'Inicio de PostgreSQL' {
        & $pg -D $pgData -l $pgLog -o "-h 127.0.0.1 -p $pgPort -c shared_buffers=16MB" -w start
    }
    $postgres = $true
    Invoke-Paso 'Creación de la base de aceptación' {
        & (Join-Path $PostgreSqlBin 'createdb.exe') -h 127.0.0.1 -p $pgPort -U postgres cobros_acceptance
    }
    if ($Baseline) {
        # El baseline no necesita el DTE histórico: aplica el esquema completo y arranca la API una sola vez.
        Invoke-Paso 'Migración completa del esquema' { dotnet ef database update @ef }
        $backend = Start-Backend 'baseline'
        Wait-Servicio "$base/health" $backend
    } else {
        Invoke-Paso 'Migración al esquema anterior' { dotnet ef database update 20261128213624_ReforzarSesiones @ef }
        $backend = Start-Backend 'anterior'
        Wait-Servicio "$base/health" $backend
        Invoke-Paso 'Carga del DTE histórico' { node scripts/check-cobros-api.mjs --historico }
        Stop-Process -Id $backend.Id
        $backend.WaitForExit()
        $backend = $null

        Invoke-Paso 'Migración de cuentas por cobrar' { dotnet ef database update @ef }
        $backend = Start-Backend 'actual'
        Wait-Servicio "$base/health" $backend
    }
    if (!$SoloApi) {
        if (!(Test-Path -LiteralPath $Chromium)) { throw 'Indica el ejecutable de Chromium con -Chromium o usa -SoloApi.' }
        $env:COBROS_TEST_CHROMIUM = $Chromium
        $env:COBROS_TEST_OUTPUT = $work
        $env:COBROS_TEST_FRONTEND_URL = "http://127.0.0.1:$webPort"
        $env:VITE_API_URL = $env:COBROS_TEST_FRONTEND_URL
        $env:TRIBUTO_API_PROXY_TARGET = $base
        $opciones = @{
            FilePath = 'node'
            ArgumentList = @('node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', $webPort, '--strictPort')
            WorkingDirectory = $root
            WindowStyle = 'Hidden'
            PassThru = $true
            RedirectStandardOutput = Join-Path $work 'vite.log'
            RedirectStandardError = Join-Path $work 'vite.err.log'
        }
        $vite = Start-Process @opciones
        Wait-Servicio $env:COBROS_TEST_FRONTEND_URL $vite
    }
    if ($Baseline) {
        Invoke-Paso 'Baseline de UI' { node scripts/check-ui-baseline.mjs }
    } else {
        Invoke-Paso 'Pruebas de aceptación' { node scripts/check-cobros-api.mjs }
    }
} catch {
    Get-ChildItem -LiteralPath $work -Filter '*.log' -ErrorAction SilentlyContinue | ForEach-Object {
        Write-Output $_.Name
        Get-Content -LiteralPath $_.FullName -Tail 12
    }
    throw
} finally {
    foreach ($proceso in @($vite, $backend)) {
        if ($null -ne $proceso -and !$proceso.HasExited) { Stop-Process -Id $proceso.Id }
    }
    if ($postgres) { & $pg -D $pgData -m fast -w stop | Out-Null }
}
