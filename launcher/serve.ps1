$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'app'
if (-not (Test-Path -LiteralPath $root)) {
  Write-Host '找不到 app 目录。请保持本脚本与 app 文件夹在一起。'
  exit 1
}
$listener = $null
$port = 47123
for ($i = 0; $i -lt 30; $i++) {
  $tryPort = 47123 + $i
  try {
    $candidate = New-Object System.Net.HttpListener
    $candidate.Prefixes.Add("http://127.0.0.1:$tryPort/")
    $candidate.Start()
    $listener = $candidate
    $port = $tryPort
    break
  } catch {
    if ($candidate) { $candidate.Close() }
  }
}
if (-not $listener) {
  Write-Host '本机端口无法监听。可改用 揆象.exe。'
  exit 1
}
$url = "http://127.0.0.1:$port/"
Write-Host "揆象排盘已启动 $url"
Write-Host '只对本机开放。关闭本窗口即停止。'
Start-Process $url
$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.woff2' = 'font/woff2'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.json' = 'application/json'
  '.ico' = 'image/x-icon'
}
$rootFull = [IO.Path]::GetFullPath($root)
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $relUrl = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ([string]::IsNullOrWhiteSpace($relUrl) -or $relUrl -eq '/') { $relUrl = '/index.html' }
    $rel = $relUrl.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar)
    $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not $full.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase)) {
      $ctx.Response.StatusCode = 403
      $ctx.Response.Close()
      continue
    }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      $full = Join-Path $rootFull 'index.html'
    }
    $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
    if ($mime.ContainsKey($ext)) { $ctx.Response.ContentType = $mime[$ext] }
    $bytes = [IO.File]::ReadAllBytes($full)
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  } catch {
    try { $ctx.Response.Abort() } catch {}
  }
}
