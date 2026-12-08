# Funções, visões e acesso técnico — etapa 1

> Registro da etapa 1 (1.8). A etapa 2 (1.9) acrescenta modalidades, persistência/sincronização de visão e convites técnicos: [contrato atual](VISOES.md). As limitações e resultados abaixo são os da etapa anterior.


Aplicação e schema **1.8.0**. PHP 8.1+, PDO nativo; MariaDB 10.4.32 no XAMPP homologado. A variante SQL MySQL 8.0.16+ foi atualizada, mas precisa de execução nesse produto. Os testes desta etapa utilizaram Windows/PHP 8.2.12/MariaDB 10.4.32, sem alterar a instalação pessoal. Linux Mint/XAMPP Linux continua pendente de homologação completa.

## Quatro níveis independentes

1. **Funções da conta**: `administrador`, `agricultor`, `tecnico`, em qualquer combinação não vazia, sem duplicatas. `perfil_funcional` é o catálogo fechado; `usuario_perfil` associa as funções a uma única identidade/e-mail/hash.
2. **Visão ativa**: `administrativa`, `agricultor`, `tecnica`. Preferência mantida em `$_SESSION['area']`, validada no servidor. Não é um papel e não concede acesso a recursos.
3. **Vínculo por horta**: `usuario_horta.papel` continua concedendo autoridade somente naquela horta. Agora também aceita `tecnico`.
4. **Recurso/ação**: matriz central em `public/php/config/permissions.php`, complementada por concessões técnicas específicas do vínculo, com checagem de pertencimento de sensores/plantas e bloqueios transacionais nas escritas.

Administrador pode criar hortas próprias, mas não listar/administrar contas ou hortas de terceiros. Técnico global sem vínculo não acessa sensores. Conta com três funções e vínculo técnico em uma horta continua sem poder editar essa horta ou suas plantas; ser proprietária em outra horta não amplia o primeiro vínculo.

Para preservar o comportamento anterior, as visões também podem decorrer dos vínculos: proprietário/gestor dá visão administrativa; qualquer papel anterior dá visão do agricultor; papel técnico dá visão técnica. **Isso não promove a função global**. Agricultor gestor continua sem criar hortas próprias. Revogar o vínculo remove a visão derivada quando ela não é sustentada por outra função/vínculo. Uma função global pode manter a visão disponível, mesmo sem hortas; os dados continuam bloqueados por vínculo.

## Cadastro e sessão

`POST php/api/auth/cadastro.php`, com cookie, JSON e CSRF:

```json
{"nome":"Nome da pessoa","email":"pessoa@example.test","senha":"senha coletada no formulário","perfis":["administrador","agricultor","tecnico"]}
```

O exemplo representa o contrato; não é conta pré-criada. Senha real deve respeitar 12–72 bytes e nunca ser versionada. Resposta 202 indistinguível para e-mail novo/duplicado. Duplicata não troca senha nem funções da conta anterior. Lista vazia, repetida, desconhecida, não sequencial ou com mais de três elementos recebe 422.

Clientes anteriores podem enviar `perfil_entrada` singular, agora também com `tecnico`. Omitir os dois mantém o cadastro administrativo anterior. Enviar os dois contratos recebe 422. O campo legado guarda apenas a função inicial para compatibilidade; **não é a fonte de autorização**. Um trigger AFTER INSERT de uma instrução associa essa função, inclusive em seeds/ferramentas legadas. O serviço de cadastro acrescenta as demais na mesma transação.

Login aceita `area` opcional. `auth/me.php`, login e perfil retornam os campos anteriores, mais:

```json
{"perfis":["administrador","tecnico"],"areas":["administrativa","tecnica"],"area":"tecnica","pode_criar_horta":true,"hortas":[]}
```

`PATCH php/api/auth/area.php` recebe somente `{"area":"tecnica"}`. Sessão obrigatória, CSRF e área disponível no banco/vínculos atuais; desconhecida 422, indisponível 403. O servidor relê funções em toda autenticação e revalida a visão ao retornar a identidade. Frontend não persiste funções/visões/tokens no localStorage. São preservados limites de tentativas, expiração, auth_versao, regeneração, hashes e controle por horta.

`PATCH perfil.php` não aceita modificar funções, papéis ou concessões. Não foi criado administrador global nem endpoint público de promoção. Nesta etapa, alterar funções de contas existentes exige manutenção administrativa autorizada, com backup e atualização atômica de `usuario_perfil`, conservando pelo menos uma associação. O catálogo é fechado. O banco impede duplicatas e códigos desconhecidos; a aplicação e o validador de instalação recusam contas sem funções. Não se devem editar essas tabelas diretamente em uso normal.

## Papel técnico e concessões

O proprietário usa a gestão de membros existente (`membros.php?horta=ID`) para atribuir `papel: "tecnico"`. Só proprietários podem alterar vínculo/concessões. A mudança de papel não modifica funções globais nem senhas da pessoa.

| Ação | Técnico vinculado |
|---|---|
| Consultar horta, plantas e histórico já visível aos membros | Sim, leitura contextual; sem edição agrícola |
| Consultar sensores e medições | Sim, somente dessa horta |
| Registrar inspeção, manutenção e calibração | Sim, com autoria e sensor opcional da mesma horta |
| Criar/excluir sensores; mudar nome/tipo/unidade/alvo | Não |
| Mudar limites mínimo/máximo do sensor | Somente com `sensores.parametros` |
| Mudar estado ativo/inativo/manutenção | Somente com `sensores.estado` |
| Gerenciar hortas, plantas, infraestrutura, membros, tarefas ou relatórios | Não pelo papel técnico |
| Registrar medições/consumo/aplicações | Permissões anteriores preservadas; não concedidas pelo papel técnico |

Exemplo de concessão explícita pelo proprietário:

```json
{"id_usuario":123,"papel":"tecnico","permissoes_tecnicas":["sensores.parametros","sensores.estado"]}
```

As concessões correspondem aos booleanos `tecnico_parametros` e `tecnico_estado`, ambos falsos por padrão e na migração. Lista vazia revoga ambas. Omitir a lista conserva concessões somente se o papel não mudou; trocar de papel as zera. Recusar desconhecidas/duplicadas e concessões não vazias em papel não técnico. A interface mostra os dois controles na edição de membros.

`PATCH/PUT sensores.php?horta=ID&id=SENSOR` aceita, para técnico autorizado, apenas `limite_min`, `limite_max` e/ou `status`, exigindo cada concessão correspondente. A checagem ocorre novamente na transação com o vínculo bloqueado. Validações de intervalos, histórico, unidades e alvos são preservadas. POST/DELETE continuam administrativos.

`POST registros.php?horta=ID` admite os tipos adicionais `inspecao`, `manutencao`, `calibracao`, `descricao`, planta opcional e `id_sensor` opcional. Sensor exige um tipo técnico e a mesma horta, verificada por API e FK composta. Os registros são históricos, não uma configuração automática do dispositivo. A autoria vem da sessão. Revogação ou inativação da pessoa não remove histórico.

Os códigos de permissão `diagnosticos.consultar`, `ocorrencias.consultar` e `ocorrencias.atualizar` estão representados na matriz para a próxima etapa. **Não há novo mecanismo de diagnóstico/ocorrências nem dashboard técnico completo**. Esses códigos não autorizam alterar tarefas existentes. Equipe/convites por e-mail continuam convidando agricultores; após aceitar, o proprietário pode mudar o vínculo para técnico. Convites legados por código agora reconhecem o papel técnico, sem concessões adicionais automáticas.

## Migração e integridade

Use o atualizador oficial Windows/Linux, que lê o manifesto e exige backup/manutenção antes do DDL. Em base 1.7, aplica apenas `009_perfis_multifuncionais.sql`. Base nova usa o SQL consolidado 1.8, sem repetir a migração. Não foram alteradas migrações 002–008.

A migração copia `perfil_entrada` para `usuario_perfil`, preservando IDs, hashes, auth_versao, datas e vínculos. Não interpreta `usuario.tipo` nem infere promoção global a partir de papel por horta. As áreas dinâmicas anteriores são preservadas pelo serviço. Não há DROP TABLE/DATABASE nem alteração de dados de cultivo. O trigger é instalado pela conta administrativa (exige privilégio TRIGGER); a conta da aplicação continua com SELECT/INSERT/UPDATE/DELETE, sem DDL/TRIGGER.

`ON DELETE CASCADE` é usado somente em `usuario_perfil -> usuario`: associação não tem significado sem a identidade fisicamente removida. A exclusão normal da conta permanece lógica. Catálogo e FK do sensor usam RESTRICT; não se apagam dados compartilhados nem registros técnicos ao remover sensor/usuário.

O mínimo de uma função é um invariante transacional da aplicação. O trigger garante INSERT legado; cadastros validam a lista. O validador administrativo também confere o catálogo e a presença do trigger. Não há promessa de impedir um administrador SQL de apagar manualmente todas as associações: esse estado é recusado pela autenticação e detectado no diagnóstico.

## Testes reproduzíveis

```text
php tests/perfis_unit.php
python tests/perfis.py --executar --php CAMINHO_PHP
python tests/perfis_migracao.py --executar --php CAMINHO_PHP --legacy-schema ESQUEMA_1_7.sql
node tests/perfis_ui.cjs
```

HTTP exige variáveis PDO/chave para banco separado vazio `_test/_tests`, schema 1.8. Migração exige `HYDROPONEX_TEST_DB_PORT`, `HYDROPONEX_TEST_DB_USER` e `HYDROPONEX_TEST_DB_PASSWORD` de servidor descartável; cria/remove somente sua base aleatória. O SQL anterior pode ser exportado de `c8f4c25:database/mariadb/hydroponex_mariadb.sql` via Git. Nunca testar migração no banco pessoal.

Navegador usa Playwright/Edge, `PLAYWRIGHT_MODULE` quando necessário e cópias locais dos scripts CDN em `HYDROPONEX_TEST_ASSETS` (padrão `dist/reports-ui-assets`), como a suíte de relatórios. Suas APIs são controladas: não substitui os testes PHP/MariaDB. Resultados reais e limitações: [relatório da etapa](../desenvolvimento/PERFIS_MULTIFUNCIONAIS.md).
