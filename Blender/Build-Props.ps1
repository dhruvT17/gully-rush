$ErrorActionPreference = 'Stop'
$blender = Get-Command blender.exe -ErrorAction SilentlyContinue
if ($blender) {
    $exe = $blender.Source
} else {
    $exe = Get-ChildItem 'C:/Program Files/Blender Foundation/Blender */blender.exe' -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (!$exe) {throw 'Install Blender or add blender.exe to PATH'}
$folder = Join-Path $PSScriptRoot ('Props-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
& $exe --background --factory-startup --python-exit-code 1 -P (Join-Path $PSScriptRoot 'make_props.py') -- $folder
if ($LASTEXITCODE -ne 0) {throw 'Blender export failed'}
Get-ChildItem $folder
