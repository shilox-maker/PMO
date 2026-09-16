<#
.SYNOPSIS
    PMO Control Tower - Validador del Servidor MCP en Producción
.DESCRIPTION
    Ejecuta la suite de pruebas y diagnósticos del servidor Model Context Protocol (MCP)
    invocando el script Node.js nativo scripts/test-mcp-prod.js.
.PARAMETER ApiKey
    Clave secreta MCP_API_KEY configurada en el servidor. Si no se indica, se toma de $env:MCP_API_KEY.
.PARAMETER Url
    URL base de la PMO (Por defecto: https://pmo.dacsa.com).
.PARAMETER Scope
    ID de ámbito para probar el aislamiento multitenant / departamental.
.PARAMETER Tool
    Nombre de una herramienta específica a probar (ej: list_projects, get_pmo_summary).
.PARAMETER VerboseOutput
    Muestra trazas de depuración JSON-RPC y eventos SSE.
.PARAMETER SkipAuthTest
    Omite las pruebas negativas de autenticación 401.
.EXAMPLE
    .\scripts\test-mcp-prod.ps1 -ApiKey "mi_clave_mcp"
.EXAMPLE
    .\scripts\test-mcp-prod.ps1 -Url "https://prepmo.dacsa.com" -ApiKey "mi_clave_mcp" -VerboseOutput
#>

[CmdletBinding()]
param (
    [Parameter(Position = 0)]
    [string]$ApiKey = $env:MCP_API_KEY,

    [Parameter(Position = 1)]
    [string]$Url = "https://pmo.dacsa.com",

    [Parameter()]
    [string]$Scope = $null,

    [Parameter()]
    [string]$Tool = $null,

    [Parameter()]
    [switch]$VerboseOutput,

    [Parameter()]
    [switch]$SkipAuthTest,

    [Parameter()]
    [int]$Timeout = 20000
)

$ErrorActionPreference = "Stop"

$scriptPath = Join-Path $PSScriptRoot "test-mcp-prod.js"
if (-not (Test-Path $scriptPath)) {
    Write-Error "No se encontró el script de validación en: $scriptPath"
    exit 1
}

$nodeArgs = @($scriptPath, "--url", $Url)

if (-not [string]::IsNullOrWhiteSpace($ApiKey)) {
    $nodeArgs += @("--key", $ApiKey)
}

if (-not [string]::IsNullOrWhiteSpace($Scope)) {
    $nodeArgs += @("--scope", $Scope)
}

if (-not [string]::IsNullOrWhiteSpace($Tool)) {
    $nodeArgs += @("--tool", $Tool)
}

if ($VerboseOutput) {
    $nodeArgs += @("--verbose")
}

if ($SkipAuthTest) {
    $nodeArgs += @("--skip-auth-test")
}

if ($Timeout -gt 0) {
    $nodeArgs += @("--timeout", $Timeout.ToString())
}

# Ejecutar el script Node
& node $nodeArgs
exit $LASTEXITCODE
