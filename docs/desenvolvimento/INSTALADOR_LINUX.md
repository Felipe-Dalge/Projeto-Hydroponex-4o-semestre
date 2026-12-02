# Implementação do instalador Linux — Hydroponex

Entrega de 02/12/2026. **Implementação realizada; homologação completa em Linux Mint/XAMPP pendente.** Não foi instalada VM/WSL nem outro servidor. O ambiente disponível é Windows com PHP/MariaDB do XAMPP e Git Bash.

## Análise e decisões

Foram analisados README, BATs, scripts PowerShell, configuração privada/PDO/sessão, .htaccess, Composer, schema MariaDB e manifesto/migrações, serviços de e-mail/PDF e testes de instalação/integração. Não há AGENTS.md aplicável. A fonte é a main atual, sem o módulo descontinuado.

| Operações Windows identificadas | Classificação e implementação Linux |
|---|---|
| Importação, versão, migrações e validação SQL | Reutilizadas: install-database.php, update-database.php e scripts/lib/database_schema.php. Schema 1.7.0 e migrações não alterados. |
| Configuração privada/chave e conta restrita | Reproduzidas no mesmo formato JSON; chave e senha existentes preservadas; nova conta por componente oficial. |
| Composer/PHPMailer/Dompdf | Lock preservado; PHP do XAMPP executa Composer sem scripts/plugins e fora de htdocs. |
| Manutenção, backup e troca de árvore pública | Adaptadas para Bash/PHP, com espera de requisições, dump privado, SHA-256 e retirada de arquivos obsoletos. |
| Processos/portas e serviços | ss, /proc/PID/exe e ações específicas do gerenciador lampp; sem iniciar um segundo servidor do sistema. |
| Configuração Apache | Include dedicado e Directory somente do Hydroponex; backup, sintaxe, restauração e verificação HTTP. |
| ACLs icacls | Substituídas por dono root/grupo Apache e modos POSIX específicos, sem 777 ou chown de todo o XAMPP. |
| Get-NetTCPConnection, BAT, Read-Host seguro e Start-Process | Substituídos por Bash, entrada sem eco, sudo pontual e mensagens no terminal; sem abrir navegador como root. |
| Configuração global/serviço Windows | Não reproduzida; usa o XAMPP Linux existente e não configura inicialização automática do sistema. |

Não há Docker, framework, servidor adicional ou migração nova. A aceitação exata de MariaDB 10.4.32 foi mantida por homologação; não há evidência de incompatibilidade universal com outras versões, mas tampouco há testes que autorizem liberá-las. A edição Linux XAMPP 8.2.12 com essa versão é confirmada no [anúncio oficial](https://www.apachefriends.org/blog/new_xampp_20231119.html). Ela é alvo do código, não uma instalação Linux declarada aprovada.

## Arquivos

Criados:

- INSTALAR_HYDROPONEX.sh, ATUALIZAR_HYDROPONEX.sh e DIAGNOSTICAR_HYDROPONEX.sh;
- scripts/linux/install-hydroponex.sh, update-hydroponex.sh, diagnose-hydroponex.sh e common.sh;
- scripts/linux/runtime.php, helper exclusivamente CLI;
- scripts/linux/smtp.example.json, sem credenciais reais;
- .gitattributes, fixando LF para scripts Bash;
- tests/linux_installer.py, tests/linux_runtime.php e tests/linux_http.py;
- docs/instalacao/INSTALACAO_XAMPP_LINUX.md e este relatório.

Modificados: README.md; docs/desenvolvimento/README.md; docs/arquitetura/README.md; docs/instalacao/CONVITES_SMTP.md; public/php/services/mail.php; .htaccess; public/.htaccess e public/server/router.php. O serviço de e-mail passou a aceitar os campos SMTP do JSON privado, com fallback para o ambiente quando ausentes. As proteções HTTP passaram a recusar também arquivos .sh. Essas adaptações são compartilhadas; os fluxos anteriores foram reexecutados.

Os BATs/PowerShell, componentes PHP oficiais do instalador/atualizador, database, config/PDO/autenticação e composer.json/lock têm diff vazio em relação ao início desta entrega. Nenhum commit/push foi executado nesta etapa.

## Fluxo e segurança

1. Entradas resolvem seu próprio diretório, sem depender do cwd. Bash valida Linux x86_64, ferramentas, espaço, XAMPP, configurações e versões/extensões.
2. Apache efetivo informa usuário/grupo/DocumentRoot/módulos. As opções de porta precisam corresponder ao XAMPP já configurado. Processos de outra origem provocam recusa, sem matar/desativar serviços.
3. Configuração e bloqueio ficam fora de htdocs. A pasta privada pertence a root/grupo Apache; trabalho/backups ficam 0700. O lock registra o PID do Bash e token para só o dono da operação poder liberá-lo.
4. Credenciais entram sem eco ou por JSON 0600 e via stdin aos componentes de banco. Não são argumentos, logs ou configuração permanente administrativa. Logs precisam de nome novo, fora de public/htdocs; a criação recusa sobrescrita e links.
5. O plano consulta o estado atual e o manifesto. Recusa downgrade, versões desconhecidas, configuração/chave incompletas e migração interrompida. Não descarta tabelas.
6. Composer é preparado pelo usuário, com assinatura SHA-384 quando baixado. Dependências e requisitos são conferidos antes da fase sensível; sempre com o PHP do XAMPP. Não há composer update ou TLS desativado.
7. Se necessário, entra em manutenção, comprova o bloqueio HTTP e aguarda requisições; só depois cria os backups e seus hashes. Para bancos existentes, o dump é obrigatório antes de DDL.
8. Usa os componentes de migração existentes e seu diário. Copia apenas a árvore pública filtrada, com marcador sem credenciais, bibliotecas privadas e permissões do Apache. A configuração Apache é dedicada; guarda o estado anterior, preserva metadados e restaura caso inválida.
9. A validação pelo Apache usa nonce aleatório, loopback e verificação temporária removida em sucesso/falha. Exige PHP configurado pelo XAMPP, PDO preparado nativo, schema íntegro, sessões/tmp privados graváveis e PDF válido em memória. Verifica página, CSRF, API privada sem login e bloqueios HTTP. Não cria usuários/leituras para testar.
10. Só então registra conclusão. Erros depois de começar a fase de banco mantêm manutenção e o backup, sem restaurar SQL destrutivamente. Em falha de troca de diretórios, restaura a pasta anterior. Encerramento forçado do processo exige revisão manual do lock/diário.

Reexecução reconhece hashes públicos, configuração dedicada e lock de dependências, mas ainda exige prova funcional HTTP. Migrações, arquivos obsoletos ou SMTP explicitamente fornecido impedem o atalho. Runtime/dependências anteriores são mantidos para não invalidar backups.

## Resultados efetivamente executados

| Suíte | Resultado nesta entrega |
|---|---|
| tests/linux_installer.py, Git Bash | **38** verificações aprovadas: bash -n de sete scripts, LF, ajuda/cwd, portas/argumentos e funções com fixtures de serviços/conflitos/ausência de XAMPP. Não executa XAMPP Linux. |
| tests/linux_runtime.php, PHP 8.2.12 Windows | **39** unitárias aprovadas; **duas POSIX não executadas**, explicitamente sinalizadas. Configuração, chave, publicação, hashes, restauração Apache em fixture, geração de código temporário, provas HTTP inválidas, extensões ausentes, sigilo de mensagens e SMTP privado/ambiente. |
| tests/linux_http.py, servidor PHP descartável | **Oito** verificações aprovadas: bloqueio HTTP de scripts e arquivos internos, página inicial e recusa de API privada sem sessão. Usa o roteador PHP existente, não o Apache Linux. |
| Sintaxe PHP / integridade do diff | 71 arquivos PHP sem erros de sintaxe; git diff --check aprovado. |
| ShellCheck | Não disponível; não declarado aprovado. |
| Autenticação / hortas / plantas | 64 / 62 / 72 verificações aprovadas em PHP/MariaDB descartáveis Windows. |
| Monitoramento / infraestrutura | 92 / 83 aprovadas. |
| Colaboração / tarefas / operacional / equipe | 50 / 50 / 46 / 40 aprovadas. |
| Integração A–E | 43 aprovadas, com SMTP capturado em loopback. |
| Integridade SQL / tarefas | 24 / 9 aprovadas. |
| Atualizador com esquema legado 1.3.0 | 25 aprovadas, preservando registros e hashes. |
| Instalador de banco | Três verificações: instalação limpa, chave/credenciais e dados preservados na reinstalação, em MariaDB descartável. |
| Relatórios HTTP/PDF / controles | 93 / 15 aprovadas. |
| Relatórios interface / E2E real | 49 / 9 aprovadas no Edge com PHP/MariaDB/Dompdf reais; não uma instalação Linux. |
| Relatórios unitários / transporte / JS anterior | 35 / 10 / 9 aprovadas. |
| Configuração / versões / carregador privado | 18 / 8 / 4 aprovadas. |
| SMTP TLS/STARTTLS existente | Cinco aprovadas; certificados e destinatários fictícios em loopback. |
| Publicação Windows | Seis aprovadas, função real do PowerShell existente. |
| Estrutura | 19 referências locais/16 APIs verificadas, sem reintrodução do módulo descontinuado. |

Esses resultados separam testes de componentes de uma instalação real: **nenhuma versão Linux Mint/XAMPP Linux foi executada ou homologada neste ambiente**. O Git Bash não substitui Linux. O WSL foi consultado e está ausente; nenhum sistema operacional/serviço foi instalado para disfarçar a limitação.

## Cobertura pendente e reprodução

O [guia Linux](../instalacao/INSTALACAO_XAMPP_LINUX.md#10-testes-e-homologação-linux-pendente) contém matriz reprodutível para instalação limpa, reexecução, atualização, serviços parados, conflitos 80/3306/SSL, credenciais inválidas, bancos existentes/legados, extensões/dependências ausentes, permissões insuficientes, falhas SQL/Apache e interrupção com recuperação.

Ainda precisam de execução Linux real: privilégios sudo/UID/GID, POSIX/chmod/chown, parser do httpd efetivamente instalado, mod_php por Directory, controle lampp e portas/processos, Composer no PHP XAMPP Linux, dump/backup/publicação e seus pontos de falha como fluxo completo. Os testes com fixtures não são apresentados como aprovação desses cenários no sistema operacional alvo.

Problemas de desenvolvimento encontrados/corrigidos: valor PHP servido como texto poderia ser confundido com sucesso se apenas o status fosse checado; arquivo de log poderia sobrescrever configuração se reaproveitasse um caminho existente; credenciais/TMPDIR na origem public precisavam ser recusados; reexecução precisava verificar arquivos obsoletos e a configuração dedicada; dependências privadas precisavam de diretório atravessável pelo Apache, separado dos backups 0700. Essas políticas foram implementadas e exercitadas pelos testes aplicáveis.

Não foram alterados dados reais, PHP global ou serviços do computador. Não foram enviados e-mails reais, removidos bancos, desligados serviços concorrentes ou reduzidas verificações de integridade. Instalação padrão e diagnóstico usam somente o endereço local; publicação na rede exige análise administrativa separada.
