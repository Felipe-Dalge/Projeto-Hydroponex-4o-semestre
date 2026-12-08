# Hydroponex

O Hydroponex é uma aplicação web para gerenciar hortas hidropônicas. Ele reúne o cadastro de plantas, a infraestrutura de cultivo e o histórico de medições por horta, facilitando o acompanhamento de várias hortas e o compartilhamento de acesso. O sistema foi desenvolvido como projeto acadêmico do curso de Sistemas de Informação.

## Funcionalidades

- **Usuários** — funções combináveis de administrador, agricultor e técnico, login por área, alternância validada no servidor, edição de perfil e gestão da própria conta. As APIs autenticadas usam sessões PHP e as operações de escrita exigem proteção CSRF.
- **Hortas** — cadastro, edição, seleção da horta e controle de acesso por papéis de proprietário, gestor, agricultor, leitor e técnico.
- **Colaboração** — gestão da equipe, convites por e-mail para várias hortas, tarefas, observações e intervenções. As permissões são específicas de cada horta. [Equipe](docs/apis/EQUIPE.md) · [Matriz de permissões](docs/apis/COLABORACAO.md)
- **Plantas e culturas** — cadastro e filtros por horta, associação a culturas e estruturas, transferência entre hortas autorizadas e exclusão lógica para preservar o histórico.
- **Infraestrutura** — gerenciamento de reservatórios, estruturas e nutrientes, com registro de aplicações e vínculos com sensores.
- **Monitoramento** — cadastro de sensores, registro manual de medições e simulações identificadas, filtros, histórico e gráfico por sensor. A coleta automática por dispositivos IoT fica fora da implementação atual.
- **Dashboard** — resumo de plantas, últimas leituras, alertas por limites configurados e gráficos a partir de registros de consumo de água. O painel distingue medições de simulações e sinaliza dados indisponíveis.
- **Operação agrícola e tarefas** — painel por conta, problemas das plantas, atribuição, intervenções, verificação administrativa e histórico com controle de versões.
- **Central de Relatórios** — seleção de hortas autorizadas, período e categorias, indicadores individuais/consolidados, prévia e PDF, com limites de processamento e controles de segurança.

- **Temas** — Claro, Escuro e Sistema, com preferência local preservada, sincronização entre abas e aplicação antes dos estilos. [Funcionamento e auditoria](docs/desenvolvimento/TEMAS.md).

## Tecnologias

- HTML5, CSS3 e JavaScript no navegador.
- Tailwind CSS para estilos, Lucide para ícones e Chart.js para gráficos, distribuídos localmente com versões fixas e licenças em `public/assets/vendor/`.
- PHP 8.1 ou superior e PDO com driver `pdo_mysql`.
- MariaDB 10.4.32 no ambiente XAMPP homologado e Apache como servidor HTTP.
- PowerShell para o instalador Windows e Python para as suítes de integração HTTP.

## Arquitetura e estrutura

```text
Hydroponex/
├── public/              Aplicação publicada pelo Apache
│   ├── index.html
│   ├── assets/          CSS, JavaScript e imagens
│   ├── php/             APIs JSON, configuração, serviços e dados legados
│   └── server/          Router para desenvolvimento e exemplo Apache
├── database/            Esquemas, migrações, seeds e SQL legado
│   └── mariadb/         Instalação e migrações do ambiente XAMPP
├── scripts/             Instalação e diagnósticos CLI
├── tests/               Testes PHP e suítes HTTP
├── docs/                Guias, contratos de API e histórico técnico
├── .env.example
├── ATUALIZAR_HYDROPONEX.bat
└── INSTALAR_HYDROPONEX.bat
```

O frontend chama as APIs PHP por caminhos relativos em `php/api/`. O backend valida a sessão, as permissões da horta e os dados antes de consultar o banco via PDO. O instalador publica o conteúdo de `public/` em `htdocs/hydroponex` e guarda a configuração com credenciais fora de `htdocs`. O Apache bloqueia o acesso direto às pastas internas de configuração, serviços e armazenamento. [Arquitetura da aplicação](docs/arquitetura/README.md)

## Pré-requisitos

Para Linux Mint x86_64 com XAMPP, há novos pontos de entrada Bash e um [guia específico](docs/instalacao/INSTALACAO_XAMPP_LINUX.md). A execução completa em Linux ainda depende da homologação descrita nesse guia; os requisitos abaixo continuam referentes à instalação Windows já validada.

- Windows com XAMPP e permissão de escrita na pasta de instalação.
- PHP 8.1+ com `pdo_mysql`, `session` e `json`. As verificações foram realizadas com PHP 8.2.12.
- Apache com suporte a `.htaccess` e `mod_rewrite`, e MariaDB **10.4.32** para o instalador.
- Internet para obter o projeto e preparar dependências Composer quando necessário. Os recursos essenciais da interface são locais; avatares HTTPS externos são opcionais e possuem fallback.

## Instalação e execução

1. Clone o repositório ou extraia o código em uma pasta fora de `htdocs`.
2. Inicie **Apache** e **MySQL** no painel do XAMPP. Nesse ambiente, o botão MySQL controla o serviço MariaDB.
3. Execute `INSTALAR_HYDROPONEX.bat` na raiz e informe as credenciais administrativas do banco quando solicitado. Escolha se deseja carregar os dados fictícios de demonstração.
4. Aguarde a verificação final e abra [http://localhost/hydroponex/](http://localhost/hydroponex/). Se optar por uma instalação sem demonstração, crie sua conta pela interface.

O assistente publica a aplicação, prepara o esquema e configura a conta restrita usada pelas APIs. Para uma instalação existente compatível, ele reutiliza o banco e a configuração privada. [Guia rápido](docs/instalacao/INSTALACAO_RAPIDA.md)

Para atualizar uma instalação existente, extraia a versão nova fora de `htdocs` e execute **ATUALIZAR_HYDROPONEX.bat**. Ele identifica versões antigas, faz backup, aplica migrações pendentes e publica os arquivos preservando dados e configuração privada. Use `-CheckOnly` para apenas verificar ou `-FromGitHub` para baixar a `main` oficial. [Guia do atualizador e recuperação](docs/instalacao/ATUALIZACAO_XAMPP.md) · [Migrações](docs/banco-de-dados/MIGRACAO_MARIADB.md)

Os convites exigem `composer install --no-dev` na raiz do clone e configuração SMTP. Na publicação pelo instalador, a variável `HYDROPONEX_MAIL_AUTOLOAD` aponta para o autoloader fora da pasta pública. [SMTP e Mailpit](docs/instalacao/CONVITES_SMTP.md)

No procedimento manual, copie **o conteúdo de `public/`** para `C:/xampp/htdocs/hydroponex/`, incluindo os arquivos `.htaccess`. Em banco vazio, importe o esquema MariaDB e configure a conta da aplicação e a chave de autenticação no ambiente do PHP. Use `.env.example` como referência para os nomes das variáveis. [Instalação manual](docs/instalacao/INSTALACAO_XAMPP.md)

### Linux Mint e XAMPP

Na cópia atualizada do projeto, fora de htdocs:

```bash
chmod +x INSTALAR_HYDROPONEX.sh ATUALIZAR_HYDROPONEX.sh DIAGNOSTICAR_HYDROPONEX.sh
./INSTALAR_HYDROPONEX.sh
# Nas próximas versões:
./ATUALIZAR_HYDROPONEX.sh
# Diagnóstico sem iniciar serviços ou alterar o banco:
./DIAGNOSTICAR_HYDROPONEX.sh
```

O padrão é `/opt/lampp`, publicando somente `public/` e mantendo configuração, dependências e backups fora de htdocs. Os scripts usam o PHP/MariaDB do XAMPP, pedem sudo nas operações administrativas, preservam dados/chaves e verificam PDF pelo Apache. A restrição de banco continua MariaDB 10.4.32; outras versões não foram homologadas. [Instalação, portas, SMTP e recuperação](docs/instalacao/INSTALACAO_XAMPP_LINUX.md) · [Testes executados e limitações](docs/desenvolvimento/INSTALADOR_LINUX.md)

## Banco de dados

O MariaDB armazena contas, permissões, plantas, infraestrutura e histórico de monitoramento. `usuario_horta` relaciona usuários e hortas com um papel de acesso. Uma horta reúne plantas, estruturas, reservatórios e sensores. Os eventos de monitoramento registram as leituras por sensor. As chaves estrangeiras protegem a integridade dessas associações.

- [Esquema MariaDB 1.9.0](database/mariadb/hydroponex_mariadb.sql) para banco novo.
- [Gestão de tarefas e intervenções](docs/apis/TAREFAS.md).
- [Painel operacional do agricultor](docs/apis/OPERACIONAL.md).
- [Convites SMTP e Mailpit no XAMPP](docs/instalacao/CONVITES_SMTP.md).
- [Migrações MariaDB](database/mariadb/migrations/) para atualizações entre versões. Siga o [guia de migração](docs/banco-de-dados/MIGRACAO_MARIADB.md) para identificar a sequência adequada.
- [Modelo de dados e diagrama entidade-relacionamento](docs/banco-de-dados/diagrama.md).
- [Instalação, seeds e scripts legados](docs/banco-de-dados/README.md).

## Contas multifuncionais

Uma identidade pode acumular as três funções. Funções da conta, visão ativa e permissões por horta são independentes; o papel técnico não concede gestão administrativa. O cadastro oferece modalidades individual e multifuncional, última visão validada no servidor, alternância sincronizada entre abas e convites técnicos com consentimento. A visão técnica reutiliza monitoramento e registros; diagnósticos automáticos permanecem fora do escopo. Atualize bases 1.7 por 009 e 010 antes de publicar. [Uso das visões](docs/apis/VISOES.md). [Contrato e matriz](docs/apis/PERFIS_MULTIFUNCIONAIS.md) · [Resultados e limitações](docs/desenvolvimento/PERFIS_MULTIFUNCIONAIS.md)

## Central de Relatórios

A Central no menu administrativo permite selecionar hortas autorizadas, período e categorias, consultar a prévia e baixar o PDF. A interface mantém a distinção entre histórico, estado atual e dados indisponíveis. Não exige nova migração. [Uso e testes da interface](docs/apis/RELATORIOS_INTERFACE.md). [Contrato, fontes e limites](docs/apis/RELATORIOS.md) · [Testes executados](docs/desenvolvimento/RELATORIOS.md)

[Auditoria técnica e de segurança](docs/desenvolvimento/AUDITORIA_RELATORIOS.md): correções, limites de processamento configuráveis, testes de autorização e resultados das regressões.

A consolidação atual na main mantém os módulos acima e o histórico Git. [Registro de manutenção e descontinuação de módulo](docs/desenvolvimento/CONSOLIDACAO_MAIN.md).

## Capturas de tela

Espaço reservado para capturas da interface em execução, incluindo o dashboard, a gestão de hortas e o histórico de monitoramento.

## Testes e validação

A validação da Etapa 5 reúne os fluxos individuais e de equipe, isolamento, correções e limites da execução. [Relatório final](docs/desenvolvimento/VALIDACAO-FINAL.md)

A partir da raiz, execute as verificações locais de configuração e compatibilidade:

```powershell
& C:/xampp/php/php.exe tests/configuracao.php
& C:/xampp/php/php.exe tests/compatibilidade.php
& C:/xampp/php/php.exe tests/instalacao_local.php
```

Para testar a conexão, a integridade e os fluxos HTTP, configure um **banco descartável** com o esquema MariaDB e use o PHP do XAMPP e Python 3.10+. As suítes cobrem autenticação, hortas, plantas, infraestrutura e monitoramento. [Configuração do ambiente e comandos de teste](docs/desenvolvimento/README.md)

## Contexto acadêmico

O Hydroponex é um projeto do curso de Sistemas de Informação. O grupo é composto por Andrey Eduardo Silva e Souza, Felipe Dalgé de Araújo, Geraldo Orsari Planche, Miguel Gonçalves Pesce, Murilo Mariano Vilhena e Pietro Perazzo da Silva.

## Status do projeto

O sistema está em estágio acadêmico, com os módulos descritos disponíveis para instalação local e demonstração. Os relatórios em `docs/historico/` registram as verificações e os limites de cada etapa.

## Licença

O repositório ainda não possui uma licença definida. A escolha cabe aos responsáveis pelo projeto.

O download PDF da Central de Relatórios usa Dompdf via Composer e exige dom, mbstring e GD. A interface está disponível na Área administrativa. [Instalação, endpoint e testes do PDF](docs/apis/RELATORIOS_PDF.md).

A apresentação das áreas administrativa, agrícola e técnica compartilha o [Design System](docs/arquitetura/DESIGN_SYSTEM.md). A [auditoria visual](docs/desenvolvimento/AUDITORIA_VISUAL.md) registra correções, testes e limitações, sem migração de banco adicional.

Os recursos gráficos foram auditados em subpastas e no Apache do XAMPP, com bibliotecas locais, favicon e fallbacks. [Inventário, correções, testes e limites Linux](docs/desenvolvimento/RECURSOS_GRAFICOS.md).

A identidade visual combina cultivo, água e tecnologia em componentes compartilhados, com identificação discreta das três visões. [Refinamento, paleta definitiva e testes](docs/desenvolvimento/REFINAMENTO_VISUAL.md).

A [auditoria estética final](docs/desenvolvimento/AUDITORIA_ESTETICA_FINAL.md) registra a matriz de navegadores/resoluções efetivamente executada, evidências e regressões funcionais. Inclui a pendência identificada na auditoria do PHPMailer; a revisão visual não representa liberação integral de segurança para produção.
