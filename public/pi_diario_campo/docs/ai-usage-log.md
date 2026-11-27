# AI Usage Log — Hydroponex: Diário de Campo

- **Disciplina:** SIF072 — Programação para Web I
- **Atividade:** Do Conceito ao Código — Construção e Defesa
- **Projeto:** Hydroponex — Sistema de Gerenciamento de Hortas Hidropônicas
- **Módulo:** Diário de Campo
- **Ferramentas de IA:** ChatGPT e OpenAI Codex
- **Branch:** atividade/sif072-diario-campo

## 1. Objetivo da utilização da IA

A inteligência artificial foi utilizada como ferramenta de apoio ao planejamento, desenvolvimento, organização, revisão e documentação do módulo Diário de Campo do Hydroponex.

O módulo tem como finalidade permitir que agricultores registrem observações realizadas durante inspeções nas hortas hidropônicas, mantendo um histórico local das condições observadas nas plantas e estruturas de cultivo.

A implementação foi direcionada pelos requisitos da disciplina, utilizando exclusivamente HTML5, CSS3 e JavaScript puro, sem comprometer a arquitetura e as funcionalidades existentes do Hydroponex.

## 2. Evolução dos prompts

O desenvolvimento foi conduzido em três etapas iterativas de interação com as ferramentas de IA, partindo da estruturação funcional até o refinamento técnico e a auditoria de qualidade.

### 2.1. Prompt V1 — Construção inicial

**Objetivo:**

 estabelecer a estrutura inicial do módulo e suas funcionalidades principais.

**Prompt utilizado:**

> Analise o projeto Hydroponex existente e implemente um novo módulo chamado Diário de Campo, destinado aos agricultores responsáveis pelo acompanhamento das hortas hidropônicas.
>
> O módulo deverá permitir cadastrar, listar, editar e excluir registros de inspeção. Cada registro deverá possuir identificação da horta, planta ou local inspecionado, data, condição observada, categoria e descrição da observação.
>
> Utilize HTML, CSS e JavaScript, mantendo a identidade visual do Hydroponex. Armazene os registros no navegador utilizando localStorage.
>
> Crie uma branch chamada atividade/sif072-diario-campo para desenvolver a funcionalidade sem modificar diretamente a branch principal.
>
> Organize o módulo em arquivos separados e disponibilize seu acesso pelo painel do agricultor. Preserve as funcionalidades existentes do sistema.

**Resultados obtidos nesta etapa:**

- Criação do módulo Diário de Campo.
- Formulário de registro de inspeções.
- Listagem dinâmica dos registros.
- Operações de cadastro, edição e exclusão.
- Armazenamento local dos dados.
- Identidade visual compatível com o Hydroponex.
- Integração com a navegação do sistema principal.
- Organização independente dos arquivos.

**Motivo para o refinamento do prompt:**

Embora a primeira interação tenha entregado as funcionalidades esperadas, tornou-se necessário explicitar os conceitos técnicos obrigatórios da disciplina. Para evitar a dependência de frameworks presentes no projeto original e garantir o rigor exigido na avaliação de layout, validação e responsividade, elaborou-se uma segunda rodada de instruções focada nas restrições e requisitos acadêmicos.

### 2.2. Prompt V2 — Refinamento técnico e adequação acadêmica

**Objetivo:**

 direcionar a implementação aos conceitos obrigatórios da disciplina e melhorar a organização do código.

**Prompt utilizado:**

> Papel: atue como um desenvolvedor frontend especializado em HTML5, CSS3, JavaScript puro e acessibilidade.
>
> Contexto: o Hydroponex é um sistema de gerenciamento de hortas hidropônicas. O módulo Diário de Campo faz parte da atividade acadêmica SIF072 — Programação para Web I, que exige a demonstração dos fundamentos de desenvolvimento web.
>
> Tarefa: implemente e refine o Diário de Campo para atender aos seguintes requisitos:Utilize HTML5 semântico com header, nav, main, section, footer, form e label.
>
> Associe corretamente os labels aos campos do formulário.
>
> Aplique um reset global com box-sizing: border-box.
>
> Utilize variáveis CSS para cores, espaçamentos e dimensões.
>
> Utilize Flexbox na navegação, nos grupos de botões e no alinhamento dos componentes.
>
> Utilize CSS Grid na organização dos indicadores, formulário e listagem.
>
> Desenvolva a interface seguindo a abordagem mobile-first, utilizando media queries com min-width e breakpoints adequados ao conteúdo.
>
> Utilize let, const, funções e arrays de objetos no JavaScript.
>
> Associe todos os eventos utilizando addEventListener.
>
> Implemente validação dos campos antes de qualquer gravação, apresentando mensagens específicas.
>
> Utilize localStorage com JSON.stringify, JSON.parse e try/catch.
>
> Implemente o CRUD completo, incluindo confirmação de exclusão e cancelamento de edição.
>
> Adicione filtros por condição observada e indicadores de total de inspeções, registros de atenção e registros de alerta.
>
> Atualize dinamicamente a interface após cada operação.
>
> Restrições: não utilize Tailwind CSS, Bootstrap, React, jQuery, Chart.js, Lucide ou outras bibliotecas externas dentro do módulo. Não utilize estilos ou eventos inline. Não modifique o banco de dados, as APIs ou as regras de autenticação do Hydroponex.
>
> Mantenha o código simples, organizado e compreensível para estudantes. Utilize comentários para explicar as decisões técnicas relevantes.
>
> Formato de entrega: organize a implementação em public/pi_diario_campo/, contendo index.html, css/styles.css, js/script.js, README.md e docs/ai-usage-log.md. Disponibilize links de acesso ao módulo no sistema principal.

**Resultados obtidos nesta etapa:**

| Requisito | Solução implementada no código |
| --- | --- |
| HTML5 semântico | Utilização de elementos que representam as regiões da página |
| Box Model | Reset global com border-box |
| Variáveis CSS | Centralização das propriedades visuais em :root |
| Flexbox | Navegação, cabeçalhos e grupos de ações |
| Grid | Indicadores, layout principal e listagem |
| Mobile-first | Layout inicial de uma coluna e media queries em 768px e 1024px |
| Formulários | Campos associados a labels e validação personalizada |
| JavaScript | Utilização de let, const, funções e arrays de objetos |
| DOM | Criação e atualização dinâmica dos cards |
| Eventos | Utilização de addEventListener |
| Persistência | localStorage com conversão JSON e tratamento de exceções |
| CRUD | Cadastro, listagem, edição e exclusão |
| Indicadores | Contadores atualizados dinamicamente |
| Filtros | Seleção de registros por condição observada |

**Motivo para o refinamento do prompt:**

Com os requisitos técnicos atendidos, tornou-se indispensável validar o comportamento da aplicação em cenários extremos e de erro. Uma terceira etapa de revisão foi conduzida para testar a persistência, o comportamento responsivo, a segurança contra injeção nas entradas de texto, falhas de armazenamento e a integração real com o sistema principal.

### 2.3. Prompt V3 — Auditoria, testes e refinamento final

**Objetivo:**

 verificar a conformidade da implementação, tratar situações de erro e preparar a documentação técnica.

**Prompt utilizado:**

> Atue como um revisor de código e analista de qualidade. Realize uma auditoria completa do módulo Diário de Campo do Hydroponex, considerando os requisitos da atividade SIF072 — Programação para Web I.Verifique se todos os conceitos obrigatórios estão presentes no código e se foram utilizados corretamente.
>
> Analise especialmente os seguintes aspectos:Funcionamento das operações de cadastro, listagem, edição e exclusão.
>
> Validação de campos obrigatórios, textos vazios, datas inválidas e opções de seleção.
>
> Geração de identificadores únicos para os registros.
>
> Persistência dos dados após recarregar a página.
>
> Tratamento de JSON inválido e estruturas de dados incompatíveis.
>
> Tratamento de falhas de gravação no localStorage.
>
> Preservação dos registros existentes quando ocorrerem erros.
>
> Possíveis conflitos decorrentes da utilização do módulo em diferentes abas.
>
> Segurança na manipulação do DOM, evitando inserir entradas do usuário diretamente em innerHTML.Funcionamento dos filtros e atualização dos indicadores.
>
> Navegação por teclado, associação dos labels e apresentação das mensagens de erro.
>
> Responsividade entre 320px e 1440px.
>
> Ausência de bibliotecas externas, estilos inline e eventos inline.
>
> Funcionamento dos links de integração com o Hydroponex.
>
> Preservação das funcionalidades existentes do sistema.
>
> Caso encontre problemas, realize correções pontuais, evitando alterações desnecessárias na arquitetura.
>
> Utilize ferramentas de teste automatizado quando disponíveis, mantendo-as separadas dos arquivos utilizados pelo navegador.
>
> Documente os resultados dos testes, diferenciando verificações executadas de testes pendentes.
>
> Gere uma captura de tela do módulo em funcionamento, utilizando registros fictícios de demonstração.
>
> Complete o README e crie um documento de apoio à defesa oral, contendo os conceitos obrigatórios, suas localizações no código, as justificativas técnicas e um roteiro para os oito slides do template oficial.
>
> Mantenha todas as alterações na branch de desenvolvimento, sem realizar merge com a main.

**Resultados obtidos nesta etapa:**

- Validação detalhada dos dados inseridos no formulário.
- Tratamento de dados JSON inválidos.
- Verificação da estrutura dos registros armazenados.
- Identificação de registros com IDs duplicados.
- Tratamento de falhas de leitura e gravação.
- Proteção contra sobrescrita indevida de dados.
- Detecção de alterações realizadas em outras abas.
- Utilização de textContent para inserir dados do usuário na interface.
- Correção dos links de acesso ao módulo.
- Criação de testes automatizados.
- Geração de uma captura de tela do módulo.
- Documentação das decisões técnicas.
- Preparação de um roteiro para a apresentação acadêmica.

## 3. Arquivos gerados ou modificados pela IA

| Arquivo | Conteúdo gerado ou modificado |
| --- | --- |
| public/pi_diario_campo/index.html | Estrutura semântica, formulário, indicadores e área de listagem |
| public/pi_diario_campo/css/styles.css | Identidade visual, Box Model, variáveis, Flexbox, Grid e responsividade |
| public/pi_diario_campo/js/script.js | CRUD, validação, eventos, manipulação do DOM e persistência |
| public/pi_diario_campo/README.md | Documentação e instruções de execução |
| public/pi_diario_campo/docs/ai-usage-log.md | Registro de utilização da inteligência artificial |
| public/pi_diario_campo/docs/defesa.md | Mapa de conceitos e roteiro de apresentação |
| public/pi_diario_campo/docs/print-prototipo.png | Captura do módulo em funcionamento |
| public/index.html | Links de acesso ao Diário de Campo |
| tests/diario_campo.cjs | Testes automatizados do módulo |

O módulo foi desenvolvido de maneira independente, sem alterações nas tabelas do banco de dados ou nas APIs existentes do Hydroponex.

## 4. Explicação conceitual da solução

### 4.1. HTML5 semântico

A estrutura da página utiliza elementos semânticos para representar corretamente a finalidade de cada região. O header identifica o cabeçalho, o nav contém a navegação, o main representa o conteúdo principal, as sections organizam as funcionalidades e o footer representa o rodapé. Os elementos form e label foram utilizados para estruturar o formulário e associar cada campo à sua descrição, contribuindo para a organização e a acessibilidade da interface.

### 4.2. Box Model

O Box Model determina como as dimensões dos elementos HTML são calculadas, considerando conteúdo, preenchimento, borda e margem. Foi utilizada a propriedade:

```css
*,
*::before,
*::after {
    box-sizing: border-box;
}
```

Com border-box, a largura e a altura definidas incluem o conteúdo, o padding e a borda. Essa escolha facilita o dimensionamento dos campos, cards e demais componentes, evitando que ultrapassem inesperadamente o espaço disponível.

### 4.3. Flexbox e Grid

Flexbox foi utilizado nos componentes que precisam organizar seus elementos predominantemente em um eixo, como a navegação, os cabeçalhos e os grupos de botões. CSS Grid foi utilizado nas áreas que precisam organizar elementos em linhas e colunas, como os indicadores e a distribuição do formulário e da listagem. A utilização de ambas as tecnologias permite selecionar o mecanismo de layout mais adequado para cada componente.

### 4.4. Responsividade mobile-first

O layout foi desenvolvido inicialmente para telas pequenas, considerando que agricultores podem acessar o módulo por dispositivos móveis durante suas atividades. Em telas menores, os componentes são organizados verticalmente. A partir de 768px, os indicadores passam a ocupar três colunas. A partir de 1024px, o formulário e a listagem passam a ser apresentados lado a lado. As media queries utilizam min-width, permitindo acrescentar adaptações ao layout conforme aumenta o espaço disponível.

### 4.5. Formulários e validação

Os dados informados pelo usuário são verificados antes de serem armazenados. A validação considera campos obrigatórios, limites de caracteres, datas inválidas e opções permitidas de categoria e condição. Quando uma informação inválida é identificada, a interface apresenta uma mensagem específica e impede a gravação do registro. Essa abordagem contribui para a consistência dos dados e facilita a correção de erros pelo usuário.

### 4.6. JavaScript e arrays de objetos

Cada inspeção é representada por um objeto JavaScript contendo suas propriedades. O conjunto de inspeções é organizado em um array de objetos, permitindo adicionar, localizar, modificar, ordenar e remover registros. A utilização de let e const permite diferenciar variáveis que precisam receber novos valores de referências que permanecem constantes. As funções foram organizadas de acordo com suas responsabilidades, separando validação, persistência, manipulação dos registros e atualização da interface.

### 4.7. DOM e eventos

O DOM representa a estrutura do documento HTML de maneira que seus elementos possam ser acessados e modificados pelo JavaScript. Os eventos são associados utilizando addEventListener, mantendo o comportamento da aplicação separado da estrutura HTML. Quando o usuário envia o formulário, o evento submit é capturado e o comportamento padrão é interrompido por preventDefault. Os dados são recuperados e validados; caso sejam válidos, um novo estado do array é preparado e armazenado. Após a confirmação da gravação, a interface é atualizada por meio da renderização dos registros e dos indicadores. A utilização de createElement e textContent permite construir os cards sem interpretar os textos digitados pelo usuário como código HTML.

### 4.8. Persistência com localStorage

O localStorage permite armazenar informações no navegador, mantendo os registros disponíveis mesmo após o recarregamento da página. A chave utilizada pelo módulo é:

```javascript
const CHAVE_STORAGE = 'hydroponex.diarioCampo.v1';
```

Como o localStorage armazena valores textuais, JSON.stringify é utilizado para converter o array de objetos em uma string. Durante o carregamento da página, JSON.parse realiza a operação inversa, reconstruindo os dados. As operações de leitura e gravação são protegidas por try/catch, permitindo tratar falhas de armazenamento e dados inválidos. O estado da aplicação somente é atualizado após uma gravação bem-sucedida, evitando inconsistências entre os dados apresentados e os dados persistidos.

## 5. Decisões técnicas presentes na implementação

| Decisão | Justificativa |
| --- | --- |
| Módulo independente | Preservar a arquitetura original do Hydroponex |
| JavaScript puro | Atender às restrições da disciplina |
| CSS puro | Demonstrar domínio das propriedades de estilização |
| Flexbox na navegação | Organizar componentes predominantemente em um eixo |
| Grid no layout principal | Controlar a distribuição em linhas e colunas |
| Breakpoints em 768px e 1024px | Adaptar diferentes regiões conforme o espaço disponível |
| localStorage | Atender ao requisito de persistência no navegador |
| Array de objetos | Organizar e manipular os registros de inspeção |
| Validação personalizada | Apresentar mensagens específicas ao usuário |
| textContent | Evitar interpretação indevida de entradas como HTML |
| Gravação antes da atualização do estado | Preservar a consistência dos registros |
| Branch independente | Isolar o desenvolvimento da funcionalidade |

## 6. Problemas identificados e refinamentos realizados

Durante a auditoria do código, identificou-se que o roteador PHP existente não resolvia automaticamente diretórios internos como páginas de índice. Os links do Diário de Campo foram ajustados para apontar explicitamente para pi_diario_campo/index.html, permitindo a integração sem modificar a configuração do servidor.

Também foram realizados ajustes na suíte de testes automatizados, relacionados à identificação de recursos locais e à preparação do ambiente de armazenamento no navegador. Além disso, a implementação incorporou tratamentos preventivos para dados inválidos, falhas de armazenamento, conflitos entre abas e inserção de textos potencialmente interpretáveis como HTML.

## 7. Modificações manuais e participação do grupo

As decisões de planejamento estabelecidas pela equipe durante o desenvolvimento incluem:Aprovação do Diário de Campo como módulo escolhido.

Desenvolvimento em uma branch independente (atividade/sif072-diario-campo).

Preservação do Hydroponex existente.

Utilização dos requisitos acadêmicos como orientação para a implementação.

Registro de intervenções manuais realizadas pela equipe após a geração inicial do código:

| Arquivo | Modificação manual | Justificativa | Responsável |
| --- | --- | --- | --- |
| A preencher | A preencher após revisão | A preencher | A preencher |

## 8. Testes realizados

Foram executadas e aprovadas 52 verificações automatizadas do Diário de Campo e 9 verificações JavaScript preexistentes do Hydroponex.

| Categoria | Resultado |
| --- | --- |
| Cadastro e listagem | Aprovado |
| Edição e exclusão | Aprovado |
| Validação dos campos | Aprovado |
| Persistência após recarregar | Aprovado |
| Tratamento de falhas de armazenamento | Aprovado |
| Segurança das entradas | Aprovado |
| Conflitos entre abas | Aprovado |
| Navegação por teclado | Aprovado |
| Responsividade em 320px | Aprovado |
| Responsividade em 375px | Aprovado |
| Responsividade em 768px | Aprovado |
| Responsividade em 1024px | Aprovado |
| Responsividade em 1440px | Aprovado |
| Integração JavaScript existente | Aprovado |
| Testes completos do backend PHP e banco de dados | Não reexecutados (fora do escopo do módulo) |

Os testes automatizados foram desenvolvidos utilizando Playwright e executados no Microsoft Edge. O Playwright foi utilizado exclusivamente como ferramenta de verificação em ambiente de desenvolvimento, não constituindo uma dependência do módulo executado pelo usuário.

## 9. Limitações da implementação

Os registros do Diário de Campo são armazenados exclusivamente no navegador utilizado. Consequentemente, não existe sincronização automática entre dispositivos ou compartilhamento dos registros por meio do banco de dados do Hydroponex. Os campos de identificação da horta e do local são preenchidos manualmente, sem relacionamento direto com as tabelas do servidor. Essas limitações são compatíveis com o escopo acadêmico definido para o módulo.

## 10. Considerações finais

A utilização da inteligência artificial apoiou todo o ciclo de desenvolvimento do Diário de Campo, desde a definição do módulo até a implementação, os testes automatizados e a documentação técnica. A solução resultante contempla os conceitos de HTML5 semântico, Box Model, Flexbox, Grid, responsividade, formulários, JavaScript, manipulação do DOM, eventos e persistência local, mantendo a revisão, compreensão e validação final sob responsabilidade dos integrantes do grupo.
