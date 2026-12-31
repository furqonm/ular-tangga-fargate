# Used by class-on.ps1 and class-off.ps1
$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
function Invoke-Aws {
    $out = & aws @args --profile $AwsProfile --region $Region --output text
    if ($LASTEXITCODE -ne 0) { throw "aws $($args[0]) $($args[1]) failed" }
    $out
}
