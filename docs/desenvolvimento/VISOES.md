# Cadastro e alternância de visões — etapa 2

Implementação de 02/12/2026, continuando a etapa 1 **ainda não commitada**. As alterações anteriores foram preservadas. Aplicação/schema 1.9.0; nenhuma migração foi executada sobre o banco pessoal, nenhum e-mail real foi enviado e não houve commit/push.

## Entrega e decisões

- Cadastro individual (exatamente uma função) e multifuncional (duas/três), com descrições e validação nas duas camadas. Modalidade derivada das funções, sem novo perfil ou identidade duplicada. Contratos de clientes antigos permanecem aceitos quando omitem modalidade.
- Preferência `ultima_area` validada no banco/sessão. Login individual sem preferência usa a visão correspondente à função; preferência autorizada é preservada. Multifuncional sem preferência recebe seleção inicial. A visão efetivamente adotada no login também é persistida.
- Botão **Alternar visão** no cabeçalho, diálogo acessível com destaque da ativa, requisição autenticada/CSRF e menus específicos. Nenhuma alternância concede permissões sobre recursos.
- Horta preservada somente quando disponível na nova visão; alternativa válida/estado vazio caso contrário. O filtro agrícola acompanha a escolha. A listagem de contexto da visão não substitui os vínculos checados nas APIs.
- Sincronização entre abas por BroadcastChannel sem dados sensíveis, com revalidação de foco/visibilidade. Revisões, identidade e rotação de CSRF impedem aplicar respostas antigas; mudanças recebidas durante a troca são processadas depois. Logout limpa o contexto nas outras abas. Foco/visibilidade são a alternativa para navegadores sem BroadcastChannel.
- Área técnica funcional sobre os módulos existentes: estado cadastrado dos sensores, monitoramento/gráfico, ajustes autorizados, inspeção/manutenção/calibração e histórico. Não há diagnóstico automático ou medição inventada.
- Convites técnicos de equipe, consentimento explícito para acrescentar Técnico a conta anterior e atualização apenas dos vínculos oferecidos. Papel agrícola anterior permanece compatível; permissões adicionais de sensor começam falsas.
- Perfil mostra funções somente para leitura. Edição comum não permite promover função ou forjar preferência/papel. A ativação por convite exige destinatário, token e escopos válidos, com consentimento e transação.

Foram revisados os serviços de autenticação, colaboração/equipes, hortas, monitoramento/registros, frontend e regras/migrações da etapa anterior. A lógica de visão ficou em visoes.js; tecnica.js reutiliza APIs e a tela de monitoramento existente, evitando outro CRUD de sensores. Sessões, hashes, CSRF, prepared statements, limites e autorizações continuam nos componentes existentes.

## Migração

010, nas variantes MariaDB/MySQL, acrescenta preferência nullable e papel técnico ao convite. Normaliza somente funções técnicas de contas que já tinham vínculo técnico na 1.8, sem ampliar escopo/concessões. IDs, hashes e vínculos antigos permanecem intactos. Manifesto atualizado para a cadeia 1.9; 002–009 não foram reescritas nesta etapa. Consolidado novo continua com 30 tabelas.

Atualizador oficial Windows/Linux: base 1.8 aplica somente 010; base 1.7 aplica 009 e 010. Backup/manutenção precedem DDL. Não importe o esquema inicial sobre uma instalação existente. Migração parcial deve ser examinada com o diário e backup, sem reaplicação cega. Não houve alteração de credenciais ou dependências, nem dos pontos de entrada BAT/Bash/PowerShell.

## Testes executados

PHP 8.2.12 e MariaDB 10.4.32 Windows, instância e bases descartáveis próprias, sessões privadas e SMTP capturado em loopback. Edge/Playwright para navegador. APIs controladas nos testes de interface são diferenciadas abaixo das APIs reais em banco.

| Suíte | Resultado |
|---|---|
| visoes.py | **63** verificações HTTP/SQL/SMTP aprovadas: sete combinações/modos, entradas inválidas, cliente antigo, última visão válida/revogada, CSRF, abas com cookie compartilhado, logout, expiração, convites técnicos, consentimento, isolamento e perfil sem promoção. |
| visoes_unit.cjs | **8** verificações aprovadas: preservar/substituir horta, descartar dados antigos, revisão antiga, sincronização pendente e troca de identidade com token renovado. |
| visoes_ui.cjs | **29** aprovadas: duas abas reais, diálogo/menus/atividade técnica, cadastro individual/múltiplo, perfil, logout, consentimento e segundo convite na mesma aba; APIs controladas. Responsividade 320/375/768px. |
| perfis_unit.php / perfis.py | **125 / 122** aprovadas; matriz e segurança da etapa 1 preservadas. |
| perfis_migracao.py | **20** aprovadas, incluindo 1.7→1.9 e base 1.8 com vínculo técnico anterior: dados/IDs/hashes/concessões preservados, preferência nula e normalização sem novos escopos. |
| perfis_ui.cjs | **18** aprovadas; seletores adaptados à nova modalidade e cinco entradas técnicas. Ausência de funções agora é bloqueada antes do envio, em vez de depender só da rejeição do servidor. |
| Autenticação / hortas / plantas | **64 / 62 / 72** aprovadas. Autenticação repetida após os ajustes finais do login. |
| Monitoramento / infraestrutura | **92 / 83** aprovadas. |
| Colaboração / tarefas / operação / equipe | **50 / 50 / 46 / 40** aprovadas. Equipe repetida após preservar o contrato agrícola na resposta mista. |
| Integração A–E | **43** aprovadas, repetidas após ajustes de sessão. |
| Integridade / tarefas | **24 / 9** aprovadas. |
| Atualizador / instalador de banco | **25** do atualizador, cadeia 1.3→1.9; três verificações de instalação/reexecução com demonstração explícita, chave/credenciais/dados preservados. |
| Relatórios HTTP/PDF / auditoria | **93 / 15** aprovadas. |
| Relatórios interface / E2E real | **49 / 9** aprovadas; repetidas após os ajustes de cabeçalho e login. E2E usa PHP/MariaDB/Dompdf reais. |
| Unitários de relatórios / transporte / integração JS | **35 / 10 / 9** aprovadas. |
| Configuração / versões / carregador privado | **18 / 8 / 4** aprovadas. |
| Helper Linux PHP | **39** aprovadas; duas POSIX não executadas. Não é instalação XAMPP Linux. |
| Sintaxe e estrutura | **73** PHP sem erros, JavaScript validado por node --check, **21** referências/**16** APIs preservadas e git diff --check aprovado. |

Problemas encontrados e corrigidos: cabeçalho excedia 320px com o novo botão; rótulo de consentimento precisava respeitar hidden apesar do CSS de labels; um segundo fragmento de convite na mesma aba não reinicializava o token; renovação de sessão/identidade podia ser confundida com revisão de visão antiga. Testes cobrem essas correções. A espera assíncrona do diálogo é explícita no teste de navegador.

## Arquivos desta etapa

Criados:

- public/assets/js/visoes.js e tecnica.js;
- database/mariadb/migrations/010_visoes_convites_tecnicos.sql e database/migrations/010_visoes_convites_tecnicos.sql;
- tests/visoes.py, visoes_ui.cjs e visoes_unit.cjs;
- docs/apis/VISOES.md e este relatório.

Atualizados sobre a etapa anterior:

- public/index.html, convite.html e assets/css/convite.css;
- public/assets/js/script.js, colaboracao.js, hortas.js, operacional.js, monitoramento.js, equipe.js e convite.js;
- public/php/config/profiles.php e auth.php;
- public/php/api/auth/cadastro.php, login.php, area.php; equipe.php, convite_email.php, membros.php e sensores.php;
- public/php/services/team_invitations.php e collaboration.php;
- public/version.json; esquemas consolidados, manifesto e consultas de verificação MySQL/MariaDB;
- scripts/install-database.php, lib/database_schema.php e test_connection.php (versão esperada);
- tests/perfis_migracao.py e perfis_ui.cjs (extensão da cobertura aos novos contratos);
- README e documentação de APIs, arquitetura, instalação/atualização, banco/diagrama e desenvolvimento, vinculando o contrato atual. Os relatórios da etapa 1 foram identificados como históricos.

O diff total também contém os arquivos da etapa 1 que já estavam pendentes no início; eles não foram descartados nem apresentados como commit novo. Lista completa do estado local: git status --short.

## Validação local e limites

Execute o atualizador com a cópia completa fora de htdocs. Confira schema 1.9 no diagnóstico. Cadastre modalidades individual/múltipla, entre, alterne pelo cabeçalho, abra outra aba e confirme sincronização/logout. Crie duas hortas, convide um técnico para uma delas, aceite com a conta destinatária, teste configuração negada por padrão e concessões separadas pelo proprietário. Confira que a outra horta não muda e que revogar acesso bloqueia a próxima consulta.

[Contratos, comandos de testes e fluxo detalhado](../apis/VISOES.md). Homologação completa Linux Mint/XAMPP Linux e execução MySQL 8 continuam pendentes. Não foi executado o instalador completo na instalação pessoal do usuário; os componentes de banco/migração foram executados em instâncias descartáveis. Não foi testado provedor SMTP externo, dispositivo IoT ou diagnóstico automático, que permanecem fora desta entrega.
