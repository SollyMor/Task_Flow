# Один раз: применить таблицы в Neon. Подставь DATABASE_URL из Neon (не коммить в git).
param(
  [Parameter(Mandatory = $true)]
  [string]$DatabaseUrl
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

$env:DATABASE_URL = $DatabaseUrl
npx prisma migrate deploy --schema=prisma/schema.postgres.prisma

Write-Host "Готово. Дальше: npx vercel login && npx vercel --prod"