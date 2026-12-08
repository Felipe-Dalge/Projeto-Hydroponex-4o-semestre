# Desenvolvimento e testes

Para preparar a base e as credenciais, siga a [instalação manual](../instalacao/INSTALACAO_XAMPP.md). Defina as variáveis da [configuração de exemplo](../../.env.example) no mesmo terminal que executará o PHP. O arquivo é uma referência. O PHP lê as variáveis do processo ou a configuração privada apontada pelo marcador da instalação.

Para executar o servidor de desenvolvimento a partir da raiz do repositório:

```powershell
& C:/xampp/php/php.exe -S localhost:8000 -t public public/server/router.php
```

Acesse [http://localhost:8000/](http://localhost:8000/). O router protege os diretórios internos e serve os recursos estáticos de `public/`.

## Verificações locais

Execute os comandos da raiz. As três suítes abaixo verificam configuração, perfis de servidor e carregamento da configuração privada sem conexão ao banco:

```powershell
& C:/xampp/php/php.exe tests/configuracao.php
& C:/xampp/php/php.exe tests/compatibilidade.php
& C:/xampp/php/php.exe tests/instalacao_local.php
```

## Integração com MariaDB

Crie uma base descartável cujo nome termine em `_test` ou `_tests`, importe o [esquema MariaDB](../../database/mariadb/hydroponex_mariadb.sql) e configure as variáveis `HYDROPONEX_DB_*` para essa base. Use uma conta restrita a ela e uma chave `HYDROPONEX_AUTH_KEY` de teste com 64 caracteres hexadecimais. Use Python 3.10+ para as suítes HTTP.

```powershell
& C:/xampp/php/php.exe scripts/diagnostico_mariadb.php --schema
& C:/xampp/php/php.exe tests/integridade.php
& C:/xampp/php/php.exe tests/integridade_tarefas.php
python tests/colaboracao.py --executar --php C:/xampp/php/php.exe
python tests/equipe.py --executar --php C:/xampp/php/php.exe
python tests/operacional.py --executar --php C:/xampp/php/php.exe
python tests/tarefas.py --executar --php C:/xampp/php/php.exe
python tests/integracao.py --executar --php C:/xampp/php/php.exe
python tests/autenticacao.py --executar --php C:/xampp/php/php.exe
python tests/hortas.py --executar --php C:/xampp/php/php.exe
python tests/plantas.py --executar --php C:/xampp/php/php.exe
python tests/infraestrutura.py --executar --php C:/xampp/php/php.exe
python tests/monitoramento.py --executar --php C:/xampp/php/php.exe
```

Execute as suítes sequencialmente na mesma base. Elas usam cópias temporárias de `public/` e removem os registros de teste. O teste de integridade reverte a transação ao terminar. As instruções de publicação local do assistente estão em [Arquitetura do instalador](INSTALADOR.md).

A suíte de equipe requer `composer install` na raiz do clone. Ela fornece seu próprio SMTP de teste em loopback. [Configuração SMTP e Mailpit](../instalacao/CONVITES_SMTP.md)

A suíte `integracao.py` também requer Composer e usa um capturador SMTP em loopback. Ela cobre os cinco cenários completos da Etapa 5, com tarefas, revogação e permissões distintas por horta. A suíte `node tests/frontend_integracao.cjs` verifica respostas atrasadas de autenticação e os controles de paginação, sem banco ou navegador. [Relatório final](VALIDACAO-FINAL.md)

Para verificar o transporte seguro em loopback, execute `python tests/smtp.py --php C:/xampp/php/php.exe --openssl C:/xampp/apache/bin/openssl.exe`. A suíte verifica STARTTLS, TLS implícito e rejeição de certificados sem CA confiável. Os certificados ficam em uma pasta temporária, e o banco fica fora desse teste.

## Atualizador XAMPP

[Arquitetura, testes executados e reprodução](ATUALIZADOR.md) · [Uso e recuperação](../instalacao/ATUALIZACAO_XAMPP.md). A suíte tests/atualizador.py cria somente bancos aleatórios próprios; a cadeia legada pode ser verificada fornecendo o esquema MariaDB 1.3.0 original.

## Relatórios

Unitários: C:/xampp/php/php.exe tests/relatorios_unit.php. Integração: python tests/relatorios.py --executar --php C:/xampp/php/php.exe, em base exclusiva sem usuários, schema 1.7.0 e nome _test/_tests. Configure as mesmas variáveis PDO/chave de autenticação do ambiente de testes. [Resultados e limites](RELATORIOS.md) · [Contrato](../apis/RELATORIOS.md)

PDF: PHP tests/relatorios_pdf.php, com dom/mbstring/GD e Composer; integração: python tests/relatorios.py --executar --pdf --php C:/xampp/php/php.exe. [Detalhes e resultados](../apis/RELATORIOS_PDF.md).

Interface de relatórios: node tests/relatorios_transport.cjs; navegador controlado: node tests/relatorios_ui.cjs; E2E real: node tests/relatorios_e2e.cjs. [Pré-requisitos, variáveis e resultados](../apis/RELATORIOS_INTERFACE.md).

Auditoria de recursos/autorização com banco exclusivo vazio: PHP tests/relatorios_auditoria.php --executar. Volume do renderizador: PHP tests/relatorios_pdf.php --carga (Composer/GD necessários). [Correções, todos os resultados, ambiente e limitações](AUDITORIA_RELATORIOS.md).

Publicação e referências: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/publicacao.ps1; python tests/estrutura.py. Não alteram banco ou instalação. O teste de publicação extrai a função real por AST sem executar o atualizador completo. [Consolidação e validações atuais](CONSOLIDACAO_MAIN.md). Para escolher o navegador da suíte controlada de relatórios, utilize HYDROPONEX_TEST_BROWSER (padrão msedge).

## Instalador Linux

`python tests/linux_installer.py --bash /bin/bash` verifica sintaxe/LF, entradas e funções Bash com fixtures. `PHP tests/linux_runtime.php` testa políticas PHP de publicação, configuração e prova HTTP sem acessar banco real. Em Windows, informe o Git Bash no primeiro comando; isso **não comprova instalação Linux**. Casos POSIX/ShellCheck ausentes são relatados como não executados. [Arquitetura, resultados e homologação pendente](INSTALADOR_LINUX.md) · [Instalação Linux Mint](../instalacao/INSTALACAO_XAMPP_LINUX.md).

`python tests/linux_http.py --php /opt/lampp/bin/php` verifica a página inicial, autenticação obrigatória e bloqueios de arquivos internos no roteador real, usando um servidor PHP descartável. Não testa o Apache Linux.

## Funções multifuncionais — etapa 1

Unitários: `php tests/perfis_unit.php`. HTTP com schema 1.8.0 vazio descartável: `python tests/perfis.py --executar --php CAMINHO_PHP`. Migração em servidor descartável: `python tests/perfis_migracao.py --executar --php CAMINHO_PHP --legacy-schema ESQUEMA_1_7.sql`. Interface real com respostas controladas: `node tests/perfis_ui.cjs`, com os mesmos Playwright/Edge e scripts CDN locais da suíte de relatórios. [Ambiente e reprodução](../apis/PERFIS_MULTIFUNCIONAIS.md#testes-reproduzíveis) · [Resultados reais](PERFIS_MULTIFUNCIONAIS.md).

## Modalidades e visões — etapa 2

`python tests/visoes.py --executar --php CAMINHO_PHP` usa base descartável 1.9 e SMTP local. `node tests/visoes_unit.cjs` verifica contexto e revisões; `node tests/visoes_ui.cjs` testa duas abas reais com respostas controladas. A suíte de migração de perfis também cobre 010 sobre uma base 1.8 com vínculo técnico anterior. [Contrato](../apis/VISOES.md) · [Resultados](VISOES.md).

## Design System e auditoria visual

`node tests/design_system_ui.cjs` verifica componentes, contraste, rótulos, teclado, temas, convites e responsividade com APIs controladas, sem alterar banco. Requer Playwright e navegador; as bibliotecas são servidas de `public/assets/vendor/`. [Preparação, resultados reais e limites](AUDITORIA_VISUAL.md) · [Padrões dos componentes](../arquitetura/DESIGN_SYSTEM.md).

## Recursos gráficos

`python tests/recursos_graficos.py` verifica integridade e capitalização. `node tests/recursos_graficos_ui.cjs` valida renderização/fallbacks e gráficos sem internet externa. `python tests/recursos_apache.py` usa Apache descartável; `php tests/recursos_publicacao.php` verifica a cópia dos assets pelo publicador Linux. [Comandos, requisitos, resultados e limites](RECURSOS_GRAFICOS.md).

## Temas

`node tests/temas_unit.cjs` verifica o bootstrap sem navegador. `node tests/temas_ui.cjs` mede contraste, persistência, múltiplas abas, sistema operacional, formulários, diálogos e gráficos em Edge/Playwright. [Preparação, resultados reais e limitações](TEMAS.md).

## Refinamento estético

`node tests/refinamento_ui.cjs` verifica contagens/estados preservados, acentos das visões, ações dos recursos, notebook e cadastro multifuncional. `HYDROPONEX_DESIGN_OUTPUT` escolhe a pasta de capturas da suíte de Design System. [Paleta, resultados e limites](REFINAMENTO_VISUAL.md).

## Auditoria estética final

`node tests/auditoria_estetica_ui.cjs` percorre as visões e telas públicas em cinco resoluções e dois temas, com contas isoladas. Gera galeria e medições em `dist/final-audit/`. [Correções, resultados, evidências e limitações](AUDITORIA_ESTETICA_FINAL.md), incluindo os avisos encontrados pelo Composer.
