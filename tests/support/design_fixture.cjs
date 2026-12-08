// Dados exclusivamente de teste visual; nunca são importados ou servidos pela aplicação publicada.
const garden={id_horta:1,nome:'Horta de teste visual',papel:'proprietario',total_plantas:2,tamanho_m2:'12.50',localizacao:'Bancada de teste',cep:null,responsaveis:[{nome:'Pessoa de teste'}],estruturas:[],culturas:[],pode_editar:true,pode_excluir:true,pode_gerenciar_membros:true,pode_gerenciar_tarefas:true,pode_consultar_tarefas:true,pode_registrar:true};
const plant={id:1,id_planta:1,id_horta:1,nome:'Alface · teste visual',tipo:'Folhosa',localizacao:'Bancada A',bancada:'Bancada A',dias_crescimento:12,ph_atual:6,temperatura_agua_c:22,umidade_percentual:60,nivel_nutrientes_ppm:800,nivel_irrigacao:50,agua_l:2,status_planta:'Normal',status:'Normal',temp:22,umidade:60,nutrientes:800,agua:2,id_estrutura:null,id_cultura:null,ultima_medicao_em:null,lastUpdate:'2026-12-07 12:00:00',atualizado_em:'2026-12-07 12:00:00',criado_em:'2026-12-01 12:00:00',horta:garden.nome,medicao_cadastro:'ausente',ultima_leitura:null,tarefas_proprias:0};
const sensor={id_sensor:1,id_horta:1,nome:'Sensor de pH · teste',tipo:'ph',unidade:'pH',status:'ativo',id_planta:null,id_estrutura:null,id_reservatorio:null,id_nutriente:null,limite_min:'5.5',limite_max:'6.5',possui_leituras:1};
const reading={id_leitura:1,id_sensor:1,id_horta:1,sensor:sensor.nome,valor:'7.0',unidade:'pH',tipo_medicao:'ph',data_hora:'2026-12-07 12:00:00',origem:'simulacao',estado:'alerta',antiga:false,limite_min:'5.5',limite_max:'6.5',descricao:'SIMULAÇÃO exclusiva da suíte visual'};
const task={id_tarefa:1,id_horta:1,id_responsavel:1,titulo:'Inspeção de teste visual',horta:garden.nome,planta:null,estado:'pendente',prioridade:'alta',responsavel:'Pessoa de teste',descricao:'Registro de teste, sem execução real.',prazo_em:null,versao:1,atrasada:false,responsavel_sem_acesso:false,acoes:[]};
const categories=['resumo_geral','alteracoes_plantas','plantas_alerta','monitoramento','consumo_agua','aplicacoes_nutrientes','infraestrutura','tarefas','registros_operacionais'];
function createFixture(options={}){
    const activeGarden={...garden,...options.garden};
    let user={id:1,nome:'Pessoa de teste visual',email:'visual@example.test',perfis:['administrador','agricultor','tecnico'],area:'administrativa',areas:['administrativa','agricultor','tecnica'],hortas:[activeGarden],hortas_visao:[activeGarden],pode_criar_horta:true,visao_revisao:0};
    const calls=[];let failure=false,empty=false;
    async function route(route){
        const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/php/api/')[1];calls.push([req.method(),name]);
        const reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
        if(name==='session.php')return reply({success:true,csrfToken:'visual-test-token'});
        if(name==='auth/me.php')return user?reply({success:true,data:user}):reply({success:false,message:'Autenticação necessária.'},401);
        if(name==='auth/area.php'){user={...user,area:req.postDataJSON().area,visao_revisao:user.visao_revisao+1};return reply({success:true,data:user});}
        if(name==='convite_email.php')return reply({success:true,data:{papel:'tecnico',requer_funcao_tecnica:true,hortas:[activeGarden]}});
        if(failure)return reply({success:false,message:'Falha de comunicação simulada para teste.'},503);
        if(name==='hortas.php')return reply({success:true,data:url.searchParams.has('id')?activeGarden:(empty?[]:[activeGarden]),meta:{pagina:1,total:empty?0:1}});
        if(name==='plantas.php')return reply({success:true,data:empty?[]:[plant,{...plant,id:2,id_planta:2,nome:'Rúcula · teste visual',status:'Alerta',status_planta:'Alerta'}],resumo:{total:empty?0:2,normal:1,atencao:0,alerta:1},indicadores:{consumo_hoje_l:null},permissoes:{pode_editar:activeGarden.pode_editar}});
        if(['culturas.php','reservatorios.php','estruturas.php','nutrientes.php'].includes(name)){
            const data=empty?[]:name==='culturas.php'?[{id:1,id_cultura:1,nome:'Cultura · teste',tipo:'Folhosa',escopo:'pessoal',pode_editar:true,pode_excluir:true,tempo_crescimento_dias:45,ph_ideal:6,temperatura_ideal_c:22}]:name==='nutrientes.php'?[{id:1,nome:'Nutriente · teste',escopo:'pessoal',classificacao:'Teste',descricao:'Somente teste visual',tipo:'Teste',pode_editar:true,pode_excluir:true}]:name==='reservatorios.php'?[{id:1,id_reservatorio:1,nome:'Reservatório · teste',id_horta:1,capacidade_l:'100',nivel_atual_l:'50',temperatura_c:null,ph_atual:null,pode_editar:true,pode_excluir:true}]:[{id:1,id_estrutura:1,nome:'Estrutura · teste',tipo:'NFT',qnt_unidade:1,id_reservatorio:1,id_horta:1,pode_editar:true,pode_excluir:true}];
            return reply({success:true,data});
        }
        if(name==='nutrientes_vinculos.php')return reply({success:true,data:{sensores:[],aplicacoes:[],leituras:[]}});
        if(name==='sensores.php')return reply({success:true,data:empty?[]:[sensor],tipos:{ph:{unidades:['pH']}},pode_editar:activeGarden.pode_editar,permissoes_tecnicas:{parametros:true,estado:true}});
        if(name==='monitoramentos.php')return reply({success:true,data:empty?[]:[reading],proximo_cursor:null});
        if(name==='dashboard.php')return reply({success:true,data:{total_plantas:empty?0:2,plantas:{Normal:1,'Atenção':0,Alerta:1},consumo_hoje_l:null,data_consumo_hoje:'2026-12-07',consumo_diario:[],consumo_mensal:[],sensores:empty?[]:[{...sensor,ultima_medicao:null,ultima_simulacao:reading}],alertas_medicoes:0}});
        if(name==='tarefas.php')return reply({success:true,data:empty?[]:[task],responsaveis:[],responsaveis_filtro:[],pode_gerenciar:activeGarden.pode_gerenciar_tarefas,mais:false});
        if(name==='membros.php')return reply({success:true,data:[{id_usuario:1,nome:'Pessoa de teste',email:'visual@example.test',papel:'proprietario'},{id_usuario:2,nome:'Técnico de teste',email:'tech@example.test',papel:'tecnico',tecnico_parametros:0,tecnico_estado:0}]});
        if(name==='convites.php')return reply({success:true,data:[]});
        if(name==='registros.php')return reply({success:true,data:empty?[]:[{id_registro:1,id_horta:1,id_sensor:1,id_planta:null,autor:'Pessoa de teste',tipo:'inspecao',descricao:'Inspeção exclusiva da suíte visual.',criado_em:'2026-12-07 12:00:00'}]});
        if(name==='equipe.php')return reply({success:true,data:{hortas:[activeGarden],agricultores:[],membros:empty?[]:[{id_usuario:2,nome:'Técnico de teste',email:'tech@example.test',hortas:[{...activeGarden,papel:'tecnico',estado:'ativo'}]}],convites:empty?[]:[{id_convite:1,email:'convite@example.test',papel:'tecnico',estado:'expirado',entrega:'enviado',disponivel:true,hortas:[activeGarden]}]}});
        if(name==='operacional.php'){
            const resource=url.searchParams.get('recurso');
            return reply({success:true,data:resource==='visao'?{hortas:empty?[]:[{...activeGarden,plantas:2,atencao:0,alerta:1,pendentes:1}],resumo:{hortas:empty?0:1,alerta:1,atencao:0,pendentes:1,em_andamento:0,concluidas_recentes:0}}:{itens:empty?[]:resource==='tarefas'?[task]:[plant],tipos:['Folhosa'],mais:false}});
        }
        if(name==='relatorios.php')return reply({success:true,data:empty?[]:[activeGarden],categorias:categories,limites:{dias:366,hortas:50,hortas_pdf:10,data_min:'1900-01-01',data_max:'9998-12-31'}});
        return reply({success:true,data:[]});
    }
    return {route,calls,setUser(value){user=value;},get user(){return user;},setFailure(value){failure=value;},setEmpty(value){empty=value;}};
}
module.exports={createFixture,garden,sensor,plant};
