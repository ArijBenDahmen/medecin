$ErrorActionPreference = "Stop"

$mongod = "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe"
$mongosh = "C:\Program Files\MongoDB\mongosh-2.5.8-win32-x64\bin\mongosh.exe"
$port = 27018
$replSet = "rs0"
$dataDir = Join-Path $env:LOCALAPPDATA "cabinet-dentaire\mongo-rs"
$logDir = Join-Path $env:LOCALAPPDATA "cabinet-dentaire"
$logPath = Join-Path $logDir "mongo-rs.log"

if (-not (Test-Path $mongod)) {
  throw "mongod introuvable : $mongod"
}
if (-not (Test-Path $mongosh)) {
  throw "mongosh introuvable : $mongosh"
}

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$listening = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  Write-Host "Démarrage de MongoDB replica set sur le port $port..."
  Start-Process -FilePath $mongod -ArgumentList @(
    "--port", "$port",
    "--dbpath", $dataDir,
    "--replSet", $replSet,
    "--bind_ip", "127.0.0.1",
    "--logpath", $logPath,
    "--logappend"
  ) -WindowStyle Hidden
}

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  $listening = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($listening) {
    $ready = $true
    break
  }
  Start-Sleep -Seconds 1
}
if (-not $ready) {
  throw "MongoDB n'écoute pas sur le port $port. Voir $logPath"
}

$initScript = @"
try {
  const status = rs.status();
  if (status.ok === 1) {
    print('REPLICA_OK');
  }
} catch (e) {
  rs.initiate({
    _id: '$replSet',
    members: [{ _id: 0, host: '127.0.0.1:$port' }]
  });
  print('REPLICA_INIT');
}
"@

& $mongosh --port $port --quiet --eval $initScript

$primary = $false
for ($i = 0; $i -lt 30; $i++) {
  $hello = & $mongosh --port $port --quiet --eval "const h = db.hello(); print(h.setName + '|' + h.isWritablePrimary);"
  if ($hello -match "rs0\|true") {
    $primary = $true
    break
  }
  Start-Sleep -Seconds 1
}

if (-not $primary) {
  throw "Le replica set n'est pas devenu PRIMARY. Voir $logPath"
}

Write-Host "Replica set rs0 prêt sur mongodb://127.0.0.1:$port/?replicaSet=rs0"
