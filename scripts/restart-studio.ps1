$ErrorActionPreference = 'Stop'
$studio = 'D:\Projects\QoderProjects\小说生成动画片\studio'
try {
  $p = Start-Process node -ArgumentList "`"$studio\server\app.js`"" -WorkingDirectory $studio -RedirectStandardOutput "$studio\server\app.log" -RedirectStandardError "$studio\server\app.err.log" -WindowStyle Hidden -PassThru
  Write-Output ("started pid=" + $p.Id)
} catch {
  Write-Output ("START FAILED: " + $_.Exception.Message)
}
Start-Sleep -Seconds 4
try {
  $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3100/' -UseBasicParsing -TimeoutSec 10
  $m = [regex]::Match($r.Content, '/assets/[^"]+\.js')
  Write-Output ("HTTP " + $r.StatusCode + " bundle " + $m.Value)
} catch {
  Write-Output ("probe ERROR: " + $_.Exception.Message)
}
Write-Output "--- app.log head ---"
Get-Content "$studio\server\app.log" -TotalCount 5 -ErrorAction SilentlyContinue
Write-Output "--- app.err.log tail ---"
Get-Content "$studio\server\app.err.log" -Tail 8 -ErrorAction SilentlyContinue
