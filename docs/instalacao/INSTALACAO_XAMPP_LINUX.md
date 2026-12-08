# Hydroponex no Linux Mint com XAMPP

## Situação e requisitos

O instalador Linux foi implementado sobre a versão atual do Hydroponex, preservando os arquivos BAT/PowerShell, o esquema e as migrações Windows. **A instalação completa em Linux Mint ainda precisa de validação real.** O ambiente de desenvolvimento desta entrega é Windows: Git Bash permite verificar sintaxe e funções, mas não comprova a execução de XAMPP Linux.

Alvo: Linux Mint **x86_64**, Bash 4+, XAMPP Linux em `/opt/lampp`, PHP >=8.1 e **MariaDB 10.4.32**. A conexão existente aceita essa versão exata por homologação, não por uma incompatibilidade demonstrada de todas as demais versões. A restrição foi mantida; não foi declarado suporte Linux a outras versões. PHP 8.2.12/MariaDB 10.4.32 e o esquema 1.8.0 foram exercitados no Windows.

O [anúncio oficial do XAMPP 8.2.12](https://www.apachefriends.org/blog/new_xampp_20231119.html) confirma a edição Linux com MariaDB 10.4.32. Pacotes mais novos podem trazer outro MariaDB e serão recusados até homologação. Escolha o pacote pelo site/arquivo oficial; o instalador Hydroponex não baixa nem substitui o servidor automaticamente. Não publique esta instalação de desenvolvimento na internet.

Necessário: `sudo`, `curl`, `ss` (iproute2), getent, ferramentas GNU básicas e espaço livre. O mínimo inicial é 512 MiB; a estimativa de backup do banco e dos arquivos pode exigir mais. Composer é executado com o PHP do XAMPP e sem privilégios administrativos; se ausente, seu instalador oficial é obtido por HTTPS e verificado por SHA-384. ZIP PHP ou unzip pode ser necessário para extrair os pacotes. Não são instalados Apache, MariaDB ou PHP por apt.

Extensões verificadas: pdo_mysql, session, json, dom, mbstring, gd, openssl, fileinfo, ctype, filter, hash e iconv. O Composer confere os requisitos do lock. PHP do sistema não é usado como alternativa. Instalação e atualização usam `composer install`, nunca `composer update`, sem ignorar requisitos, TLS, scripts ou plugins.

## 1. Instalar e localizar o XAMPP

Siga a [FAQ oficial Linux](https://www.apachefriends.org/faq_linux.html). Baixe o instalador Linux x64 oficial compatível, confira sua origem/checksum e execute o arquivo que realmente baixou, por exemplo:

```bash
chmod +x xampp-linux-x64-8.2.12-0-installer.run
sudo ./xampp-linux-x64-8.2.12-0-installer.run
```

Os arquivos acima são nomes do pacote de referência, não um download executado pelo Hydroponex. Não desabilite SELinux/AppArmor ou verificações TLS para contornar falhas. Não exclua arquivos de `/opt/lampp/var/mysql`.

Confira o ambiente instalado:

```bash
/opt/lampp/bin/php --version
/opt/lampp/bin/php -m
/opt/lampp/bin/mysql --version
sudo /opt/lampp/lampp status
```

O instalador verifica executáveis, configuração e versão real da conexão, não apenas essa saída. Servidores ativos são identificados por porta/PID e caminho de `/proc/PID/exe`, para evitar usar outra instalação por engano.

## 2. Instalar o Hydroponex

Extraia/clone **o projeto completo atualizado** fora de htdocs, por exemplo `~/Projetos/Hydroponex`. Os três scripts precisam estar nessa cópia junto de scripts, database, composer.lock e public.

```bash
cd ~/Projetos/Hydroponex
chmod +x INSTALAR_HYDROPONEX.sh ATUALIZAR_HYDROPONEX.sh DIAGNOSTICAR_HYDROPONEX.sh
./INSTALAR_HYDROPONEX.sh
```

Escolha **1 — Instalar**. Também é possível executar diretamente, sem menu:

```bash
./INSTALAR_HYDROPONEX.sh --xampp-path /opt/lampp
```

Execute como usuário normal. O programa solicita sudo somente para operações administrativas. A senha do MariaDB é solicitada sem eco e não vai para argumentos de processos. A conta administrativa prepara o banco; a aplicação utiliza `hydroponex_app`, com senha aleatória e somente SELECT/INSERT/UPDATE/DELETE. A chave de autenticação é gerada uma única vez e preservada nas próximas execuções.

Apache e MariaDB parados são iniciados separadamente pelos comandos `lampp startapache` e `lampp startmysql`; outros serviços não são iniciados. O diagnóstico independente não inicia serviços. Se houver erro de porta, o processo concorrente é informado e não é encerrado.

Durante a preparação: verificação do ambiente, planejamento do banco, dependências, manutenção/backup, migrações oficiais, publicação, configuração Apache e testes HTTP/PDO/PDF. Falhas obrigatórias geram código não zero. Não são importadas demonstrações nem criadas contas administrativas com senha fixa. Depois do sucesso, abra:

```text
http://localhost/hydroponex/
```

Cadastre sua conta pela interface. Para dados fictícios, a opção **explícita** `--demo` solicita uma senha própria para ana@example.test e só é aceita pelo componente existente em banco vazio. A atualização não aceita essa opção.

## 3. Diretórios e permissões

```text
/opt/lampp/htdocs/hydroponex/              Conteúdo publicado de public/
/opt/lampp/hydroponex-private/
  config.local.json                     Credenciais, chave, autoloaders e SMTP opcional
  sessions/                             Sessões PHP
  tmp/                                  Temporários de upload/PDF
  runtime-ID/                           Composer, vendor e validação privada
  update-DATA-ID/backup/                 Código anterior, configuração e dump SQL
  update-DATA-ID/backup-manifest.json     SHA-256 do backup
  update-migrations.json                Progresso oficial das migrações
  installed-version.json                Identificação/backup da instalação
/opt/lampp/etc/extra/hydroponex.conf      Directory exclusivo da aplicação
```

O usuário/grupo Apache é obtido da configuração efetiva. Código e dependências pertencem a root, com diretórios 0750/arquivos 0640 e leitura pelo grupo Apache. A pasta privada tem root/grupo Apache; backups/trabalho são 0700 para root. Apenas sessions/tmp pertencem ao worker Apache e são 0700. Não há chmod 777 ou alteração recursiva de toda a instalação XAMPP.

O marcador publicado `php/config/installation.local.php` contém apenas o caminho da configuração, sem senhas. Vendor, scripts, SQL, backups, .env, Git e documentação interna não são publicados. Os templates PDF continuam bloqueados para acesso direto.

A configuração dedicada usa `Require local`, AllowOverride e temporários/sessões privados. Acrescenta um Include somente quando necessário e preserva backup/permissões da configuração anterior. Sintaxe inválida restaura os arquivos anteriores. O Apache é recarregado por `lampp reloadapache` depois da validação. Configurações complexas de DocumentRoot/portas que não possam ser identificadas com segurança interrompem o processo.

## 4. Atualizar uma instalação existente

Atualize a cópia de origem fora de htdocs (novo ZIP ou pull revisado) e execute:

```bash
./ATUALIZAR_HYDROPONEX.sh --xampp-path /opt/lampp
```

Não copie arquivos novos por cima da instalação. O atualizador exige a configuração privada existente, compara versões/arquivos/lock e detecta arquivos obsoletos. Se a versão já estiver instalada, repete a validação funcional sem migrações ou republicação. Configuração SMTP explícita e migrações pendentes impedem esse atalho.

O sistema pede confirmação para instalações/bancos existentes. Antes de alterar o banco: bloqueia HTTP, comprova manutenção, aguarda 65 segundos por padrão, copia a aplicação/configuração e faz dump com `--single-transaction`, dados, triggers, rotinas e eventos. As cópias e o dump recebem manifesto SHA-256. Suspenda gravadores externos; a manutenção HTTP não controla outros processos conectados ao banco.

Não é executado DROP DATABASE. Bancos sem versão conhecida, parcialmente importados ou mais novos são recusados. São utilizados `scripts/install-database.php`, `scripts/update-database.php`, o manifesto e as migrações existentes. DDL MariaDB pode confirmar implicitamente: falha após iniciar essa fase mantém manutenção e exige análise do diário/backup. Não há rollback SQL destrutivo automático.

Se a publicação falhar entre as duas movimentações, a pasta anterior é restaurada. Outros erros após migração mantêm manutenção. Dependências antigas e backups não são apagados automaticamente, pois configurações de recuperação podem depender deles.

## 5. Diagnóstico e logs

```bash
./DIAGNOSTICAR_HYDROPONEX.sh
./DIAGNOSTICAR_HYDROPONEX.sh --log "$HOME/hydroponex-diagnostico-$(date +%Y%m%d-%H%M%S).log"
```

O log deve ser **novo**, fora de public/htdocs, e recebe modo 0600. O diagnóstico lê versão, configuração, módulos, processos, serviços, banco e categorias de falhas dos logs recentes. Trechos brutos de logs podem conter dados sensíveis e não são reproduzidos. Serviços parados/configuração ausente causam diagnóstico incompleto com erro, sem iniciar servidores ou alterar o banco.

Em instalação existente, executa também uma verificação temporária local autenticada por nonce aleatório, removida ao terminar. Ela exige PHP do XAMPP no Apache, PDO nativo, integridade SQL, sessões/tmp privados e PDF válido em memória. Não utiliza contas reais, não grava medições nem inventa leituras. Confere página inicial, sessão/CSRF, recusa de API sem autenticação e bloqueio de arquivos internos. Resposta 200, PHP servido como texto ou dependência ausente não são considerados sucesso.

Logs normais do XAMPP: logs/error_log e var/mysql/*.err. Configurações principais: etc/httpd.conf, etc/php.ini e etc/my.cnf. O diagnóstico não remove PID, arquivos Aria/InnoDB, redo logs ou diretórios de dados.

## 6. Portas alternativas e conflitos

```bash
sudo ss -ltnp
./INSTALAR_HYDROPONEX.sh --http-port 8080 --db-port 3307
./ATUALIZAR_HYDROPONEX.sh --http-port 8080 --db-port 3307
```

As opções consomem portas **já configuradas no XAMPP**. Não reescrevem globalmente Listen, SSL ou my.cnf. Se divergirem da configuração, a operação é recusada. Antes de alterar portas, faça backup dos arquivos do XAMPP e configure Apache, MariaDB e, para o phpMyAdmin, seu host/porta TCP em `/opt/lampp/phpmyadmin/config.inc.php`. Depois confirme a nova porta no servidor. O Hydroponex gera sua conexão PDO e URL com essas portas; uma instalação existente com porta privada divergente exige ajuste administrativo coordenado, sem regenerar chave/senha.

Em conflito com serviço do sistema, identifique o PID/binário em ss e a unidade em systemctl antes de decidir o que parar ou reconfigurar. Não há kill -9, desativação de serviços ou instalação de segundo servidor. Verifique também a porta SSL efetivamente configurada, normalmente 443.

## 7. SMTP e PDF

Para convites, forneça dados de seu servidor SMTP; o instalador não envia testes para destinatários reais. Copie o exemplo para um arquivo **privado**, edite e proteja:

```bash
mkdir -p "$HOME/.config/hydroponex"
cp scripts/linux/smtp.example.json "$HOME/.config/hydroponex/smtp.local.json"
chmod 600 "$HOME/.config/hydroponex/smtp.local.json"
# Edite o arquivo privado com os dados verdadeiros. Não o versione.
./INSTALAR_HYDROPONEX.sh --smtp-config-file "$HOME/.config/hydroponex/smtp.local.json"
# Para instalação existente, a mesma opção é aceita pelo atualizador.
```

São aceitos tls/STARTTLS e smtps/TLS implícito. `none` só é permitido sem autenticação e em loopback, para capturador local. TLS/verificação de certificado não são desabilitados. Campos JSON de configuração são strings. Na ausência da opção, o transporte já configurado é preservado. Sem SMTP, o sistema avisa que convites dependem dessa preparação.

O serviço de e-mail agora reconhece também os campos SMTP no JSON privado; variáveis de ambiente Windows continuam sendo usadas quando não há campo privado correspondente. Veja [SMTP e convites](CONVITES_SMTP.md).

PDF exige dom, mbstring, gd e Dompdf do composer.lock. O instalador confere o carregamento das classes e gera um PDF técnico em memória pelo Apache antes de concluir. Não use --ignore-platform-reqs. O arquivo de configuração PHP efetivamente utilizado precisa pertencer ao XAMPP; o PHP do sistema não resolve uma extensão ausente nele.

## 8. Automação e cancelamento

Para uso sem terminal, crie um JSON fora de public/htdocs, modo 0600, com `admin`, `password`, `appPassword` e `demoPassword`. Os dois últimos podem ser vazios quando não aplicáveis. Não forneça senhas como parâmetros de comando.

```bash
./INSTALAR_HYDROPONEX.sh --yes --credentials-file "$HOME/.config/hydroponex/admin.local.json"
```

`--yes` autoriza as confirmações de manutenção/migração. Proteja e retire o arquivo administrativo depois; a senha administrativa não é persistida na configuração da aplicação. Ctrl+C cancela o fluxo, retira a verificação temporária e libera o bloqueio quando possível. Interrupção forçada pelo sistema pode deixar `.linux-install-lock`; confirme que o PID registrado não está executando antes de remover manualmente esse bloqueio específico. Nunca apague o diário de migração para tentar reaplicar SQL parcial.

## 9. Recuperar falha

1. Preserve os logs, o diário e o diretório de backup informado. Confirme manutenção e suspenda gravações externas.
2. Confira `state.json` e `update-migrations.json`. Se houve DDL, não repita a execução cegamente. Confirme a versão real com uma conta administrativa.
3. Confira os hashes de `backup-manifest.json`. Preserve também um dump do estado que falhou.
4. Restaure o dump em **outro banco vazio** selecionado no phpMyAdmin do próprio XAMPP, sem sobrescrever o original. Verifique contagens, vínculos e schema_version.
5. Com Apache parado, preserve o código que falhou fora de htdocs e copie backup/public para a pasta publicada; restaure config.local.json com credenciais/chave originais, alterando somente o banco de destino e os GRANTs necessários para a recuperação. Preserve os runtime-ID referidos pelo autoloader.
6. Reaplique os donos/modos específicos desta aplicação (root/grupo Apache, sem 777); restaure a configuração Apache salva se necessário e execute `/opt/lampp/bin/httpd -t` antes de iniciar.
7. Somente após validar a recuperação, arquive o diário interrompido fora do caminho ativo e retire a manutenção. Execute o diagnóstico e os testes de login/dados. Não apague o banco anterior.

Antes das alterações no banco, o instalador restaura o .htaccess anterior em caso de erro. Uma falha ao adicionar configuração Apache restaura sua cópia anterior. Não há restauração automática de SQL por cima dos dados.

## 10. Testes e homologação Linux pendente

Automação disponível:

```bash
for f in ./*.sh scripts/linux/*.sh; do bash -n "$f" || exit; done
python3 tests/linux_installer.py --bash /bin/bash
/opt/lampp/bin/php tests/linux_runtime.php
python3 tests/linux_http.py --php /opt/lampp/bin/php
# Quando instalado:
shellcheck -x INSTALAR_HYDROPONEX.sh ATUALIZAR_HYDROPONEX.sh DIAGNOSTICAR_HYDROPONEX.sh scripts/linux/*.sh
```

A suíte Bash usa funções com fixtures para portas/serviços, sem fingir instalação real. A suíte PHP usa diretórios descartáveis e testa as políticas de cópia/configuração/rollback/validação; casos POSIX não podem ser aprovados no Windows. A suíte HTTP inicia um servidor PHP descartável para testar o roteador e os bloqueios de arquivos; não substitui a validação do Apache. As regressões SQL existentes usam bases descartáveis, nunca a instalação pessoal.

**Matriz para executar numa VM Linux Mint x86_64 dedicada antes de homologar:**

| Cenário | Procedimento e resultado esperado |
|---|---|
| Instalação limpa | XAMPP compatível, sem banco/app; instalar, cadastrar pela interface e testar hortas/plantas/relatórios; nenhuma senha fixa. |
| Reexecução | Repetir; validação passa sem duplicar dados, senha/chave ou republicar arquivos idênticos. |
| Atualização | Instalar versão anterior em VM, registrar dados, atualizar; conferir dados/hash/chave e retirada de arquivos obsoletos. |
| Banco legado | Executar tests/atualizador.py com esquema original 1.3.0 e conta de testes; nunca no banco real. |
| XAMPP/binário/Composer ausentes | Usar cópia descartável com componente removido; interromper com instruções, sem fallback para servidores do sistema. |
| Apache/MariaDB parados | Parar apenas os serviços da VM; instalador inicia somente os necessários, diagnóstico apenas informa falha. |
| Portas 80/3306 ocupadas | Processo de teste concorrente; informar PID/origem e recusar, sem encerrar processos. Conferir SSL e portas alternativas. |
| Credenciais inválidas | Senha administrativa incorreta; nenhuma migração/recriação/alteração de segredo existente. |
| Banco existente desconhecido | Banco descartável com versão incompatível/parcial; recusar e preservar tabelas. |
| Extensão/dependência ausente | PHP XAMPP sem GD ou vendor incompleto; recusar conclusão, sem ignorar plataforma. |
| Permissão insuficiente | Usuário sem sudo ou diretório privado sem acesso; recusar, sem 777 ou chown global. |
| Importação/migração falha | Somente cópia descartável do pacote/banco com SQL inválido; preservar backup/diário/manutenção, sem reaplicar parcialmente. |
| Configuração Apache inválida | Cópia descartável com diretiva inválida; restaurar os arquivos anteriores e não declarar sucesso. |
| Interrupção na atualização | Interromper no ambiente descartável; verificar manutenção, backup, lock e recuperação documentada. |
| Windows | Reexecutar carregador privado, publicação, migrador, APIs e SMTP usando os instaladores preservados. |

Resultados desta entrega e classificação das operações Windows/Linux: [relatório técnico](../desenvolvimento/INSTALADOR_LINUX.md). Nenhuma etapa da matriz acima deve ser declarada homologada em Linux apenas porque passou em Git Bash.

## Atualização 1.8.0 — funções multifuncionais

O manifesto inclui a migração 009; o atualizador Linux delega ao mesmo migrador PHP do Windows. O novo catálogo não impede demonstração em base vazia. O usuário administrativo precisa de TRIGGER para instalar a função inicial; a aplicação continua apenas com DML. Sessões, SMTP, dependências e configuração privada permanecem iguais. [Modelo e testes](../apis/PERFIS_MULTIFUNCIONAIS.md). A execução completa no Linux Mint continua pendente.

## Versão 1.9.0 — modalidades e visões

Use o atualizador com a cópia completa: base 1.8 recebe 010; base 1.7 recebe 009 e 010. Backup e manutenção antes do DDL, sem reimportar esquema inicial. Nova instalação usa o consolidado 1.9. Não mudam credenciais privadas, SMTP, Composer ou controles de sessão. [Uso e testes](../apis/VISOES.md). Homologação completa no Linux continua pendente.
