# Expansão de funções — etapa 1

> Registro da etapa 1 (1.8). A etapa 2 (1.9) acrescenta modalidades, persistência/sincronização de visão e convites técnicos: [contrato atual](../apis/VISOES.md). As limitações e resultados abaixo são os da etapa anterior.


Implementação em 02/12/2026 sobre `c8f4c25` (main), inicialmente sem alterações locais. Não havia AGENTS.md aplicável. Não foram criados commit/push nesta etapa, nem alterados bancos ou serviços pessoais.

## Análise e decisões

Foram lidos README, arquitetura/contratos de autenticação, colaboração, equipe, banco/migrações; serviços de hortas, plantas, infraestrutura, monitoramento, tarefas, operação e relatórios; endpoints, sessão/CSRF, navegação/cadastro e testes. Também foram revistos os BATs/PowerShell, scripts Bash/helper Linux, provisionamento e migrador PHP oficiais, SQL e manifesto.

O sistema anterior tinha `perfil_entrada` singular, mas as visões também eram derivadas de vínculos. Um agricultor gestor podia acessar a administração daquela horta sem criar hortas próprias; administrador com horta podia abrir operação. Essa funcionalidade anterior **não correspondia a uma promoção global de função** e foi preservada como derivação dinâmica de visão.

- Catálogo fechado `perfil_funcional`, associação normalizada `usuario_perfil`, 1–3 funções por conta; não há quarto perfil nem duplicação de identidade.
- Funções carregadas do banco em toda autenticação. Criação de horta consulta a função administrativa normalizada; o campo inicial legado não autoriza.
- Visão preferida em sessão, validada contra funções/vínculos atuais; nenhuma API usa a visão como substituta da autorização por horta/recurso.
- Papel técnico por horta com leitura contextual e registros técnicos. Gestão agrícola, equipes, relatórios, equipamentos e sensores continua com os papéis anteriores.
- Duas concessões separadas, falsas por padrão: configurar limites e alterar estado de sensores. Somente proprietário atribui/revoga; trocar papel zera concessões. Escritas revalidam a sessão/vínculo na transação.
- Tipos técnicos reutilizam horta_registro, autoria e histórico; sensor opcional exige FK composta da mesma horta. Ocorrências/diagnósticos têm representação de autorização para a próxima etapa, sem novos endpoints/motor técnico.
- Cadastro é transacional. Trigger de uma instrução cria a primeira função também para INSERTs legados/seeds. Não exige DELIMITER nem alterar o parser SQL. A conta administrativa precisa de TRIGGER; a aplicação mantém somente DML.
- CASCADE somente na associação usuario_perfil ao apagar fisicamente usuário; não apaga cultivo nem histórico. Mínimo de uma função é invariante da aplicação, validado no diagnóstico; adulteração SQL que apague todas falha fechada na autenticação.

## Migração e instaladores

Aplicação/schema 1.8.0, migração **009** acrescentada ao manifesto oficial. Variantes MariaDB/MySQL e esquemas consolidados atualizados. Migrações históricas 002–008 intactas. Não há DROP TABLE/DATABASE nem alteração de IDs, hashes, auth_versao, datas e vínculos antigos.

O migrador preserva o perfil inicial declarado, sem transformar automaticamente gestor em administrador global. As áreas anteriores continuam derivadas dos vínculos. Flags técnicas antigas começam falsas. Reexecução pelo migrador usa schema_version/diário e não duplica associações. O catálogo já preenchido não é confundido com dados pessoais ao solicitar demonstração explícita em banco vazio.

BATs, PowerShell, Bash, Composer/lock, PDO e configuração de sessão não tiveram alterações nesta etapa. Seus componentes PHP compartilhados foram adaptados ao schema 1.8 e reexecutados nos testes aplicáveis. A expansão não constitui homologação de XAMPP Linux ou de versões adicionais de MariaDB.

## Resultados executados

Ambiente: Windows, PHP 8.2.12, **MariaDB 10.4.32 descartável**, portas/diretórios próprios, usuário DML para as APIs e conta administrativa somente nos testes de instalação/migração. Bases das suítes isoladas entre si; sem e-mails reais. Navegador Edge/Playwright.

| Teste | Resultado real |
|---|---|
| perfis_unit.php | 125 verificações aprovadas: sete combinações, listas inválidas, matriz anterior para os quatro papéis e exceções técnicas. |
| perfis.py | 122 verificações HTTP/SQL aprovadas: sete combinações, login/visões, CSRF, duplicata sem promoção/hash alterado, FKs/CHECK/PK, permissões por horta/campo, revogação, conta sem função e isolamento. Validador do schema também funciona com conta DML, sem TRIGGER. |
| perfis_migracao.py | 15 aprovadas: migração oficial 1.7→1.8, campos/IDs/hashes/vínculos preservados, gestor com áreas anteriores sem promoção global, flags falsas, trigger, reexecução, diagnóstico de associação ausente e recuperação. |
| perfis_ui.cjs | 18 aprovadas, navegador real com APIs controladas: checkboxes, três áreas, troca/recarregamento, celular, rejeição, limpeza de senha, localStorage e ausência de erros JS. |
| Autenticação / hortas / plantas | 64 / 62 / 72 aprovadas. |
| Monitoramento / infraestrutura | 92 / 83 aprovadas. |
| Colaboração / tarefas / operação / equipe | 50 / 50 / 46 / 40 aprovadas. |
| Fluxos integrados A–E | 43 aprovadas. |
| Integridade SQL / tarefas | 24 / 9 aprovadas. |
| Atualizador | 25 aprovadas, incluindo cadeia oficial 1.3→1.8 com dados legados. Asserção adaptada para comparar o plano inteiro ao manifesto, não para ignorar migrações. |
| Instalador PHP de banco | Instalação limpa 1.8 e reexecução com chave, credenciais e dados preservados; três verificações. Repetido com demonstração explicitamente solicitada: catálogo não bloqueia seed, sem importar demo implicitamente. |
| Relatórios HTTP/PDF / auditoria | 93 / 15 aprovadas. |
| Relatórios interface / E2E real | 49 / 9 aprovadas; interface repetida após separar o seletor de áreas. |
| Relatórios unitários / transporte / regressão JS | 35 / 10 / 9 aprovadas. |
| Configuração / versões / carregador privado | 18 / 8 / 4 aprovadas. |
| Publicação Windows | Seis aprovadas sobre a função real existente do PowerShell. Não é execução interativa completa do BAT/Apache. |
| Linux Bash / helper / roteador HTTP | 38 / 39 / 8 aprovadas; Bash com fixtures e servidor PHP descartável. Duas POSIX não executadas; ShellCheck indisponível. |
| Sintaxe / estrutura | 73 PHP sem erros; JavaScript validado com node --check; 19 referências e 16 APIs preservadas; git diff --check aprovado. |

Durante o desenvolvimento, o teste novo de interface detectou que esconder o contexto de horta também escondia o seletor de visão, impedindo voltar da área técnica. O seletor passou a ter contêiner independente em todas as áreas autenticadas, incluindo perfil/relatórios e dispositivos móveis. O teste foi repetido com sucesso e a interface de relatórios permaneceu aprovada.

## Atualização e validação local

1. Preserve backup e suspenda escritas. Execute ATUALIZAR_HYDROPONEX.bat no Windows ou ATUALIZAR_HYDROPONEX.sh no Linux com a cópia completa nova fora de htdocs. Não importe o SQL inicial em banco existente.
2. O manifesto deve apresentar 009 para uma base 1.7. Confirme backup e privilégios administrativos TRIGGER. Em erro de DDL, preserve diário/backup e não reaplique SQL parcial.
3. Execute scripts/test_connection.php --schema usando o PHP da instalação; confira 1.8.0, 30 tabelas e as consultas verificar_mariadb.sql.
4. Cadastre conta com uma, duas ou três funções, faça login e alterne as áreas. Atualize a página para conferir a visão do servidor. A área técnica contém apenas a base de navegação desta etapa.
5. Com duas hortas e duas contas, atribua papel técnico pelo proprietário e confira limites/estado com concessões separadas. Tente horta/sensor de terceiro e mutação sem CSRF; devem ser negados. Revogue e repita sem novo login.
6. Valide tarefas, operação, relatórios e dados anteriores. [Contrato e execução reproduzível](../apis/PERFIS_MULTIFUNCIONAIS.md).

## Limites

Não foram executados MySQL 8 nem Linux Mint/XAMPP Linux; variantes SQL e homologação nesse ambiente permanecem pendentes. Não foi executado o instalador completo sobre a instalação real do usuário. Não há painel técnico completo, diagnósticos automáticos, modelo estruturado de ocorrências, convites SMTP técnicos ou interface de promoção global de funções nesta etapa. Convites de equipe permanecem agrícolas, podendo o proprietário adaptar o vínculo após aceitação. A manutenção autorizada de funções deve conservar uma associação e ocorrer com backup/transação.

Os testes SQL e de HTTP são reais nas bases descartáveis; os testes visuais usam respostas controladas, exceto o E2E de relatórios explicitamente indicado. Nenhum teste não executado foi contabilizado como aprovado.

## Arquivos

Criados:

- public/php/config/profiles.php;
- database/mariadb/migrations/009_perfis_multifuncionais.sql e database/migrations/009_perfis_multifuncionais.sql;
- tests/perfis_unit.php, tests/perfis.py, tests/perfis_migracao.py e tests/perfis_ui.cjs;
- docs/apis/PERFIS_MULTIFUNCIONAIS.md e este relatório.

Modificados:

- public/php/config/auth.php e permissions.php; public/php/services/gardens.php e collaboration.php;
- public/php/api/auth/cadastro.php, membros.php, sensores.php e registros.php;
- public/index.html; public/assets/js/script.js, colaboracao.js e operacional.js; public/version.json;
- database/hydroponex.sql; database/mariadb/hydroponex_mariadb.sql; database/mariadb/migrations/manifest.json; database/verificar.sql e database/mariadb/verificar_mariadb.sql;
- scripts/install-database.php, update-database.php, test_connection.php e lib/database_schema.php;
- tests/atualizador.py;
- README.md; docs/apis/AUTENTICACAO.md e COLABORACAO.md; docs/arquitetura/README.md; docs/banco-de-dados/README.md, MIGRACAO_MARIADB.md e diagrama.md; docs/desenvolvimento/README.md; docs/instalacao/ATUALIZACAO_XAMPP.md e INSTALACAO_XAMPP_LINUX.md.
