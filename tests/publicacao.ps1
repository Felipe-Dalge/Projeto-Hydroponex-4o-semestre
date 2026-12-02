# Testa a função real do atualizador sem executar instalação/atualização.
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$tokens=$null;$errors=$null
$ast=[Management.Automation.Language.Parser]::ParseFile((Join-Path $root 'scripts/update-hydroponex.ps1'),[ref]$tokens,[ref]$errors)
if($errors.Count){throw 'Sintaxe do atualizador inválida.'}
$definition=$ast.Find({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Same-PublicFiles'},$true)
if(!$definition){throw 'Comparador de publicação não encontrado.'}
. ([scriptblock]::Create($definition.Extent.Text))
$temporary=Join-Path ([IO.Path]::GetTempPath()) ('hx-publication-'+[Guid]::NewGuid().ToString('N'))
$source=Join-Path $temporary 'source';$target=Join-Path $temporary 'target'
New-Item -ItemType Directory -Path $source,$target -Force|Out-Null
$checks=0
function Assert-Publication([bool]$Condition,[string]$Label){if(!$Condition){throw $Label};$script:checks++;Write-Output "OK: $Label"}
try {
    Set-Content -LiteralPath (Join-Path $source 'index.html') -Value 'atual'
    Set-Content -LiteralPath (Join-Path $target 'index.html') -Value 'atual'
    Assert-Publication (Same-PublicFiles $source $target) 'arquivos idênticos reconhecidos'
    Set-Content -LiteralPath (Join-Path $target 'installation.local.php') -Value 'configuração privada fictícia'
    Assert-Publication (Same-PublicFiles $source $target) 'marcador privado não provoca atualização repetida'
    New-Item -ItemType Directory -Path (Join-Path $target 'modulo-obsoleto')|Out-Null
    Set-Content -LiteralPath (Join-Path $target 'modulo-obsoleto/index.html') -Value 'antigo'
    Assert-Publication (!(Same-PublicFiles $source $target)) 'módulo obsoleto detectado mesmo com index atual'
    Assert-Publication (Test-Path -LiteralPath (Join-Path $target 'modulo-obsoleto/index.html')) 'diagnóstico não apaga arquivos antigos'
    Remove-Item -LiteralPath (Join-Path $target 'modulo-obsoleto/index.html')
    Set-Content -LiteralPath (Join-Path $target 'index.html') -Value 'antigo'
    Assert-Publication (!(Same-PublicFiles $source $target)) 'alteração de conteúdo detectada'
    Set-Content -LiteralPath (Join-Path $target 'index.html') -Value 'atual'
    Set-Content -LiteralPath (Join-Path $source 'script.js') -Value 'codigo novo'
    Assert-Publication (!(Same-PublicFiles $source $target)) 'arquivo novo ausente detectado'
    Write-Output "$checks verificações de publicação aprovadas."
} finally {
    # A árvore foi criada por este teste, dentro do diretório temporário verificado.
    $resolved=[IO.Path]::GetFullPath($temporary)
    $tempRoot=[IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\','/')
    if(!$resolved.StartsWith($tempRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or (Split-Path $resolved -Leaf) -notlike 'hx-publication-*'){throw 'Caminho de limpeza inválido.'}
    if(Test-Path -LiteralPath $resolved){Remove-Item -LiteralPath $resolved -Recurse -Force}
}
