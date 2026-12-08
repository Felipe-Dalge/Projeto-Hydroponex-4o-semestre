# Modalidades, login, visões e convites técnicos — etapa 2

Aplicação/schema **1.9.0**. Complementa [a modelagem da etapa 1](PERFIS_MULTIFUNCIONAIS.md); não cria um perfil global privilegiado. Uma identidade conserva um e-mail, senha e vínculos independentes por horta.

## Cadastro

O formulário oferece **Conta individual** (um radio entre Administrador, Agricultor e Técnico) e **Conta multifuncional** (duas ou três caixas selecionadas). As responsabilidades são descritas junto de cada opção. Campos da modalidade inativa ficam desabilitados e não são enviados.

```json
{"nome":"Nome informado","email":"pessoa@example.test","senha":"valor coletado no formulário","modalidade":"multifuncional","perfis":["administrador","tecnico"]}
```

Frontend e backend rejeitam modalidade desconhecida, funções vazias/desconhecidas/repetidas, individual com quantidade diferente de um e multifuncional com quantidade diferente de dois/três. Validações de nome/e-mail/senha, CSRF, limite de cadastros, hashing e resposta 202 não enumerável foram mantidas.

`modalidade` não é uma quarta função nem uma coluna redundante. É validada no cadastro e derivada da quantidade de funções na resposta da identidade. Clientes anteriores que omitem modalidade podem enviar a lista `perfis` ou `perfil_entrada` singular, conforme o contrato anterior; não podem enviar ambos. Selecionar Administrador permite gerenciar recursos próprios/autorizados, sem acesso global a contas ou hortas de terceiros.

## Login e preferência

`usuario.ultima_area` é nullable, com CHECK para `administrativa`, `agricultor` e `tecnica`. A migração não escolhe uma preferência por conta própria.

Login consulta funções e vínculos no banco. A preferência da sessão atual tem prioridade, seguida da última visão persistida **se ainda autorizada**, depois da visão correspondente à função individual ou da primeira visão válida para conta multifuncional. Contas com múltiplas funções, sem preferência válida, recebem `selecionar_visao=true`; o frontend abre a seleção inicial. Contas individuais seguem diretamente para a área correspondente quando não há preferência; a visão adotada no login também é persistida. Papéis antigos de proprietário/gestor continuam podendo oferecer a visão administrativa sem promover a função global, preservando o comportamento anterior.

`PATCH auth/area.php` recebe `area`, exige sessão e CSRF, bloqueia/revalida a identidade na transação, recalcula áreas e persiste a preferência somente após validar. Não altera senha, auth_versao, funções ou permissões por horta. Não exige autenticar novamente.

Dados adicionais em login/me/perfil:

- `modalidade`: individual ou multifuncional, derivada;
- `selecionar_visao`: necessidade de escolha inicial;
- `visao_revisao`: revisão monotônica da preferência na sessão;
- `hortas_visao`: seleção de contexto da visão atual, além de `hortas` com todos os vínculos vigentes.

Na visão administrativa mantém-se o contexto autorizado anterior; na agrícola entram os papéis anteriores; na técnica entram proprietário, gestor ou técnico. Esse filtro organiza a interface: a proteção de cada API continua sendo o vínculo e a ação, nunca a visão isoladamente.

## Alternar visão e múltiplas abas

O cabeçalho possui **Alternar visão** em todas as telas autenticadas. Para uma única visão o botão fica oculto; o seletor anterior permanece disponível. O diálogo acessível apresenta somente as áreas retornadas pelo servidor, destaca a ativa e bloqueia operações duplicadas durante a troca.

A troca limpa formulários e respostas da visão anterior, atualiza menus e carrega o painel adequado. Conserva a horta quando ela aparece no contexto autorizado da nova visão; caso contrário seleciona uma alternativa válida ou mostra estado vazio. O filtro de horta do painel agrícola acompanha essa seleção.

`BroadcastChannel` avisa outras abas da mesma origem sobre troca, aceite de convite e logout. A mensagem é apenas uma notificação, sem ID, perfil, cookie ou token. Cada aba consulta `auth/me.php`; eventos de foco/visibilidade também revalidam o estado e servem de alternativa se BroadcastChannel não estiver disponível. Não se usa localStorage para autenticação ou preferência de visão.

Revisões antigas não sobrescrevem a visão mais nova; sincronizações recebidas durante uma troca ficam pendentes. Respostas de dados iniciadas em um contexto anterior são descartadas após mudança de visão, inclusive downloads PDF. Uma mutação já enviada pode ter sido concluída no servidor: não é reenviada automaticamente. Erros/sessão expirada continuam seguindo os tratamentos existentes.

## Menus e módulos compartilhados

Administração conserva dashboard, hortas, plantas, infraestrutura, equipe, tarefas, relatórios e configurações. Operação conserva painel agrícola, hortas/plantas, problemas de cultivo, tarefas e trabalho/intervenções.

Área técnica oferece dashboard de estado atual, sensores, medições/alertas, manutenção/inspeções e histórico técnico. Sensores e gráficos reutilizam a tela/API de monitoramento. O resumo mostra contagens de status **cadastrados**, sem chamar sensor inativo de falha diagnosticada. Não foi implementado motor automático de diagnóstico ou novo modelo de ocorrências.

Inspeção/manutenção/calibração utilizam o registro técnico da etapa anterior. Formulário e histórico dependem da horta selecionada. Ajustes de sensores mostram apenas campos autorizados pela resposta `permissoes_tecnicas` da API; servidor revalida cada campo, unidade, intervalo e escopo. Cadastro/exclusão de sensor não é concedido ao técnico. Nenhuma medição é inventada.

O perfil apresenta as funções como texto, sem controles de promoção. `PATCH perfil.php` continua recusando `perfis`, `ultima_area`, papéis e concessões.

## Convites técnicos

`POST equipe.php` aceita `email`, `hortas` e `papel` opcional (`agricultor`, padrão anterior, ou `tecnico`). Outros papéis são recusados. Só proprietário de **todas** as hortas selecionadas pode emitir. Reenvio não permite alterar o papel, invalida o token anterior e mantém os limites SMTP existentes. Resposta de equipe acrescenta `membros`; `agricultores` conserva a lista agrícola para clientes anteriores.

`POST convite_email.php` mantém `token` e `acao` (`consultar`, `aceitar`, `recusar`), acrescentando o booleano opcional `habilitar_funcao_tecnica`:

```json
{"token":"token recebido pelo destinatário","acao":"aceitar","habilitar_funcao_tecnica":true}
```

O token continua aleatório, armazenado somente por hash e enviado no fragmento do link. Sessão, CSRF, e-mail destinatário, validade, envio SMTP, proprietário emissor e todas as hortas são revalidados antes de alterar dados.

A consulta autenticada retorna `papel` e `requer_funcao_tecnica`. Se uma conta sem Técnico aceitar convite técnico, precisa marcar consentimento explícito; sem isso recebe 409 e nada muda. O consentimento só tem efeito em **aceite de convite técnico válido**: não ativa função em convite agrícola, token inválido ou operação de consulta/recusa. A associação de função e os vínculos são gravados atomicamente, sem acesso a outras hortas.

Para agricultor/leitor já vinculado, um convite técnico pode oferecer a mudança **somente nas hortas selecionadas**, aplicada após aceite. Proprietário, gestor ou técnico existente não é substituído por esse fluxo. Concessões de configurar limites/estado começam falsas. Demais convites duplicados continuam bloqueados. Gestão direta de membros exige que a função Técnica já exista para mudar o papel; caso contrário orienta o convite com consentimento.

O destinatário pode cadastrar uma conta individual agrícola ou técnica na tela de convite. Se escolheu Agricultor e recebeu convite técnico, a oferta autenticada ainda permite consentir com a segunda função, sem duplicar a conta. A página informa o papel real antes de aceitar e notifica as outras abas depois da conclusão.

## Instalação e atualização

Instalação nova: esquema consolidado 1.9.0. Base 1.8: somente [010](../../database/mariadb/migrations/010_visoes_convites_tecnicos.sql). Base 1.7: 009 e 010 pelo manifesto. Use os atualizadores oficiais com backup/manutenção, nunca o SQL inicial sobre banco existente. Há variante [MySQL 8](../../database/migrations/010_visoes_convites_tecnicos.sql), pendente de execução nesse produto.

010 acrescenta preferência nullable e papel técnico ao convite de equipe. Normaliza a função Técnico apenas para quem **já possuía vínculo técnico autorizado na etapa 1**, preservando escopos/concessões e a visão que já era permitida. Não amplia papel em qualquer horta, nem altera IDs, hashes, chaves ou senhas. Migrações históricas 002–009 não foram reescritas. Linux Mint/XAMPP Linux permanece pendente de execução completa.

## Reprodução dos testes

```text
python tests/visoes.py --executar --php CAMINHO_PHP
node tests/visoes_unit.cjs
node tests/visoes_ui.cjs
python tests/perfis_migracao.py --executar --php CAMINHO_PHP --legacy-schema SQL_1_7
```

HTTP usa as variáveis PDO/chave em base vazia descartável `_test/_tests` com schema 1.9 e Composer. Usa SMTP capturado em loopback e sessões próprias; não envia e-mails reais. Migração usa variáveis administrativas `HYDROPONEX_TEST_DB_*` e somente bases aleatórias próprias. UI requer Playwright/Edge e cópias CDN locais, como as suítes de relatórios; suas APIs são controladas. [Resultados reais, arquivos e limitações](../desenvolvimento/VISOES.md).
