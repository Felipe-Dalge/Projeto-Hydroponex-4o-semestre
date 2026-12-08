let technicalVersion=0,technicalMode='inicio';
function resetTechnical(){technicalVersion++;technicalMode='inicio';document.getElementById('technical-history').replaceChildren();document.getElementById('technical-stats').textContent='';document.getElementById('technical-record-form').reset();document.getElementById('technical-record-form').hidden=true;setFeedback('technical-feedback','');}
function openTechnical(mode='inicio'){
    technicalMode=mode;
    navigateTo(['sensores','monitoramento'].includes(mode)?'monitoramento':'tecnica');
    closeMobileMenu();
}
async function loadTechnical(){
    const version=++technicalVersion,id=selectedHortaId,user=currentUser?.id;
    const history=document.getElementById('technical-history');history.replaceChildren();
    const form=document.getElementById('technical-record-form');form.hidden=true;
    document.getElementById('technical-stats').textContent='';
    if(!id){setFeedback('technical-feedback','Nenhuma horta disponível nesta visão. Solicite um convite técnico ao proprietário.');return;}
    setFeedback('technical-feedback','Carregando infraestrutura autorizada…');
    try{
        const [sensors,records]=await Promise.all([backendRequest(`php/api/sensores.php?horta=${id}`),backendRequest(`php/api/registros.php?horta=${id}`)]);
        if(version!==technicalVersion||id!==selectedHortaId||currentUser?.id!==user||currentUser.area!=='tecnica')return;
        HydroUI.metrics(document.getElementById('technical-stats'), [['Sensores cadastrados',sensors.data.length],['Em manutenção',sensors.data.filter(s=>s.status==='manutencao').length],['Inativos',sensors.data.filter(s=>s.status==='inativo').length]],[{icon:'radio',accent:'water'},{icon:'wrench',accent:'warning'},{icon:'radio',accent:'neutral'}]);
        const select=form.elements.id_sensor;select.replaceChildren(new Option('Horta (sem sensor específico)',''),...sensors.data.map(s=>new Option(s.nome,String(s.id_sensor))));
        form.hidden=!['proprietario','gestor','tecnico'].includes(selectedHorta?.papel);
        for(const record of records.data.filter(r=>['inspecao','manutencao','calibracao'].includes(r.tipo))){
            const li=document.createElement('li');li.className='ui-history-row';
            li.textContent=`${({inspecao:'Inspeção',manutencao:'Manutenção',calibracao:'Calibração'})[record.tipo]} · ${record.autor} · ${plantDate(record.criado_em)?.toLocaleString('pt-BR')||record.criado_em} · ${record.descricao}`;history.append(li);
        }
        if(!history.children.length)history.textContent='Nenhum registro técnico nesta horta.';
        setFeedback('technical-feedback','Estado atual cadastrado, sem inferir falhas. Medições e alertas estão no monitoramento.');
        if(technicalMode==='manutencao')form.scrollIntoView({block:'nearest'});
    }catch(error){if(version===technicalVersion)setFeedback('technical-feedback', error.message, 'error');}
}
async function saveTechnicalRecord(event){
    const form=event.currentTarget,id=selectedHortaId;
    await authForm(event,'technical-feedback',async()=>{
        const values=new FormData(form);
        await backendRequest(`php/api/registros.php?horta=${id}`,'POST',{tipo:values.get('tipo'),descricao:values.get('descricao'),id_sensor:values.get('id_sensor')?Number(values.get('id_sensor')):null});
        if(id===selectedHortaId){form.reset();await loadTechnical();}
    });
}
