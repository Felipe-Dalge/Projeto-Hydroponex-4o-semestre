# Arquitetura da aplicação

O navegador carrega `public/index.html` e os arquivos em `public/assets/`. Os scripts JavaScript chamam as APIs JSON em `public/php/api/`, mantendo as rotas relativas `php/api/` tanto no Apache quanto no servidor de desenvolvimento.

```mermaid
flowchart LR
    UI[Interface HTML e JavaScript] -->|HTTP e JSON| API[Endpoints PHP]
    API --> AUTH[Sessão, CSRF e papéis da horta]
    API --> SERVICES[Serviços de domínio]
    SERVICES -->|PDO| DB[(MariaDB)]
    SERVICES --> PDF[Dompdf: documento em memória]
    SERVICES --> MAIL[PHPMailer e SMTP]
    MAIL --> LINK[Convite por link]
    LINK --> AUTH
```

`public/php/config/` centraliza conexão, sessão e autenticação. `public/php/services/` contém as operações compartilhadas pelos endpoints. `public/php/storage/` conserva o JSON legado usado pelo importador CLI, enquanto as APIs consultam o banco. As pastas internas têm regras `.htaccess` de bloqueio e o router aplica a proteção equivalente no servidor embutido.

O Apache do XAMPP atende a aplicação em `/hydroponex/` a partir de `htdocs/hydroponex`. Essa pasta recebe o conteúdo de `public/` e o marcador de configuração criado pelo instalador. A configuração privada fica em `<XAMPP>/hydroponex-private/`. SQL, testes e documentação ficam na pasta do repositório.

A API vincula ações sobre uma horta ao papel registrado em `usuario_horta`. A autenticação usa hash de senha e sessão PHP, com renovação da sessão no login e validação CSRF nas operações de escrita. A conexão PDO usa consultas preparadas e uma conta de aplicação com permissões de leitura e escrita restritas ao banco do projeto.

Contratos por módulo:

- [Autenticação e perfil](../apis/AUTENTICACAO.md)
- [Hortas e papéis](../apis/HORTAS.md)
- [Plantas e importação de JSON](../apis/PLANTAS.md)
- [Culturas e infraestrutura](../apis/INFRAESTRUTURA.md)
- [Sensores, monitoramento e dashboard](../apis/MONITORAMENTO.md)
- [Modelo relacional](../banco-de-dados/diagrama.md)
- [Equipe e convites](../apis/EQUIPE.md)
- [Painel operacional](../apis/OPERACIONAL.md)
- [Tarefas e intervenções](../apis/TAREFAS.md)
- [Validação integrada](../desenvolvimento/VALIDACAO-FINAL.md)

A Central de Relatórios usa um serviço de leitura em snapshot com consultas agregadas parametrizadas e um contrato independente de apresentação. A API exige sessão, capacidade administrativa e autorização em cada horta. [Relatórios](../apis/RELATORIOS.md)

O PDF é enviado por endpoint autenticado; seus templates ficam em public/php/templates, bloqueados para acesso direto. A publicação contém somente a aplicação atual em public. O atualizador detecta também arquivos obsoletos na instalação, preserva-os no backup privado e publica uma árvore nova, mantendo configurações privadas e dados do banco. [Consolidação da main](../desenvolvimento/CONSOLIDACAO_MAIN.md).

A preparação Linux usa Bash para detectar XAMPP/processos e PHP CLI para configuração/cópia/backup, reutilizando install-database.php, update-database.php e o validador SQL existentes. Não acrescenta endpoints permanentes de administração nem altera o esquema. O serviço SMTP também reconhece campos privados, preservando o fallback de ambiente usado no Windows. [Instalador Linux e limites de validação](../desenvolvimento/INSTALADOR_LINUX.md).

## Contas multifuncionais (1.8.0)

O catálogo perfil_funcional e a associação usuario_perfil representam funções combináveis, com uma única identidade. permissions.php separa funções globais, visões e papéis/concessões por horta. profiles.php valida listas e carrega as associações do banco; nenhuma função é confiada à sessão ou ao navegador. auth.php mantém somente a visão preferida e a valida a cada resposta de identidade. A criação de hortas usa a função administrativa; gestão de recursos continua exigindo vínculo específico. Áreas derivadas de papéis antigos são mantidas sem promover funções globais. [Contrato, limites e decisões](../apis/PERFIS_MULTIFUNCIONAIS.md).

## Visões e modalidades (1.9.0)

visoes.js concentra modalidade, seletor, preservação do contexto, BroadcastChannel e revisões contra respostas atrasadas. tecnica.js apresenta os dados existentes e reutiliza monitoramento/registros, sem um motor de diagnóstico novo. Preferência ultima_area e consentimento em convite técnico são validados transacionalmente no backend. [Contrato e decisões](../apis/VISOES.md).

## Apresentação compartilhada

Tokens CSS, configuração Tailwind e helpers JavaScript compõem o [Design System](DESIGN_SYSTEM.md). A camada visual não calcula indicadores nem concede permissões; as APIs e os templates PDF permanecem independentes.

Recursos essenciais são publicados em assets/images e assets/vendor; media.js trata avatares opcionais e falhas sem ampliar acesso do servidor. [Inventário gráfico e validação Windows/Linux](../desenvolvimento/RECURSOS_GRAFICOS.md).

O tema é estado exclusivo do navegador em theme.js: Claro/Escuro/Sistema, bootstrap no head e chave hydro_theme, compartilhados com o convite. Não interfere na identidade, visão ou autorização retornadas pelas APIs. [Auditoria dos temas](../desenvolvimento/TEMAS.md).

Acentos de cultivo/água e identificação da visão são aplicados por HydroUI sobre o estado já autorizado pelas APIs. Cards e métricas não calculam dados nem concedem acesso. [Componentes e decisões do refinamento](../desenvolvimento/REFINAMENTO_VISUAL.md).
