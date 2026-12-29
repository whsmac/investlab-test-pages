# Optional one-time personal source fetch, deliberately not invoked by InvestLab.
# Run only when ready, after extracting the existing 33-file private ZIP.
# Direct publisher URLs; no proxy, credentials, upload, server start or overwrite.
param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $Folder).Path
if (-not (Test-Path -LiteralPath $root -PathType Container)) { throw 'Select an existing personal folder.' }
$files = @(
    @{ Name = 'NASDAQCOM.csv'; Url = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=NASDAQCOM&cosd=2023-12-15&coed=2026-12-28'; Hashes = @('51E1B0CCDE5E83AB196F23CDB773B601A5E050E04A50E73DC34F92BEE9ADE2E7') }
    @{ Name = 'DJIA.csv'; Url = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DJIA&cosd=2023-12-15&coed=2026-12-28'; Hashes = @('3C1DBEA8737517790DB9851D5471C9204A5A8D503C5658302292EEBFB6C943D6', '183F1C1A38FBBE09AFA1F303A1A769552DF8AC0D40934604316D6233733BCDE8') }
    @{ Name = 'NASDAQSOX.csv'; Url = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=NASDAQSOX&cosd=2023-12-15&coed=2026-12-28'; Hashes = @('50EDAAF2856089E3935EFA0D3D8DABFFA9593DC1DED4FD2242106E06A2AAA811') }
    @{ Name = 'BAMLH0A0HYM2.csv'; Url = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=BAMLH0A0HYM2&cosd=2023-12-15&coed=2026-12-28'; Hashes = @('6C08DBEDB5866D48B8A429AA4ED93E5E6C3BCFAD0E6D86A48962401A5B0E9651', 'F7063190F8B005B8EC19947AFF18BD4FE070563E4F86F23CC56617EC48D1D476') }
    @{ Name = '2026-november-financial-stability-report-accessibility-tables.htm'; Url = 'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm'; Hashes = @('12BAF1AE7E0DC2E081042729396FE8544E82CB64E56B5A5EA41103478AEEAD60') }
    @{ Name = 'Yahoo_NQ_daily_20261224.csv'; Url = 'https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/704dfbb06607a7fa7c308dc5ab3368aa7a7e7602/data/nq_daily/history.csv'; Hashes = @('785FB386F4A41EB76DE8823159383E6965C4B76C5D704BA9129441432D6947B4') }
    @{ Name = 'Nasdaq_GIW_COMP_EOD_20231215_20261228.xlsx'; Url = 'https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2023-12-15T00:00:00.000&endDate=2026-12-28T00:00:00.000&timeOfDay=EOD'; Hashes = @('ABBC220108F5913B201AD9C8F21097FB8E58FA430271C4BB4520E6763D2B13CD') }
    @{ Name = 'Nasdaq_GIW_SOX_EOD_20231215_20261228.xlsx'; Url = 'https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2023-12-15T00:00:00.000&endDate=2026-12-28T00:00:00.000&timeOfDay=EOD'; Hashes = @('F60CD246BD1BEE0556BCB788281C19C96E7A912ED6C62AA6C2FD563872E4A700') }
)
$ok = 0
foreach ($spec in $files) {
    $dest = Join-Path $root $spec.Name
    $tmp = $null
    try {
        if (Test-Path -LiteralPath $dest) {
            if ((Test-Path -LiteralPath $dest -PathType Leaf) -and ($spec.Hashes -contains (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash)) {
                Write-Host ('Existing verified: ' + $spec.Name); $ok++; continue
            }
            Write-Warning ('Existing file preserved, not verified: ' + $spec.Name); continue
        }
        $tmp = Join-Path $root ('.investlab-' + [Guid]::NewGuid().ToString('N') + '.tmp')
        Invoke-WebRequest -UseBasicParsing -Uri $spec.Url -OutFile $tmp -TimeoutSec 45
        if ($spec.Hashes -notcontains (Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash) {
            Write-Warning ('Different edition, not added: ' + $spec.Name); continue
        }
        # Two-argument Move refuses to overwrite a destination created concurrently.
        [System.IO.File]::Move($tmp, $dest)
        Write-Host ('Verified: ' + $spec.Name); $ok++
    } catch {
        Write-Warning ('Unavailable or download failed: ' + $spec.Name)
    } finally {
        if ($tmp -and (Test-Path -LiteralPath $tmp)) { Remove-Item -LiteralPath $tmp -Force }
    }
}
Write-Host ('Verified or already present: ' + $ok + '/' + $files.Count)
Write-Host 'S&P DJI XLS excluded (HTTP 403 on B194); FRED DJIA alternative included.'
Write-Host 'Personal files only. Do not upload or distribute. No app or server action taken.'
