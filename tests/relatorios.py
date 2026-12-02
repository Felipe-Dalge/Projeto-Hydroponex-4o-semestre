"""Relatórios HTTP com sessão real, fixtures exclusivas e MariaDB 1.7.0 descartável."""
import argparse
from contextlib import ExitStack
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from equipe import Client, port, PASSWORD

ROOT = Path(__file__).resolve().parents[1]
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--executar', action='store_true')
    parser.add_argument('--php', default='php')
    parser.add_argument('--pdf', action='store_true', help='Testar também o endpoint PDF; exige Composer, GD e dom/mbstring.')
    args = parser.parse_args()
    if not args.executar:
        parser.error('Use --executar em banco descartável vazio, terminado em _test ou _tests.')
    env = dict(os.environ)
    if args.pdf:
        env['HYDROPONEX_PDF_AUTOLOAD'] = str(ROOT / 'vendor/autoload.php')
    bridge = """require 'public/php/config/database.php';
    $i=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);$p=database_connection();
    $s=$p->prepare($i[0]);$s->execute($i[1]);echo json_encode(['rows'=>$s->columnCount()?$s->fetchAll():[],'id'=>$p->lastInsertId()],JSON_THROW_ON_ERROR);"""

    def db(sql, *params):
        result = subprocess.run([args.php, '-r', bridge], cwd=ROOT, env=env,
                                input=json.dumps([sql, params]), capture_output=True, text=True, encoding='utf-8')
        if result.returncode:
            raise RuntimeError('Falha no banco de teste; credenciais não exibidas.')
        return json.loads(result.stdout)

    name = db('SELECT DATABASE() nome')['rows'][0]['nome']
    if not name.endswith(('_test', '_tests')) or db('SELECT 1 FROM usuario LIMIT 1')['rows']:
        parser.error('Use banco de testes exclusivo sem usuários.')
    assert db("SELECT 1 FROM schema_version WHERE versao='1.7.0'")['rows']
    checks = 0
    gardens = []
    users = []
    nutrient = None

    def ok(condition, label):
        nonlocal checks
        assert condition, label
        checks += 1
        print('OK:', label, flush=True)

    try:
        with ExitStack() as stack:
            directory = Path(stack.enter_context(tempfile.TemporaryDirectory(prefix='hx-reports-http-')))
            app = directory / 'app'
            shutil.copytree(ROOT / 'public', app, ignore=shutil.ignore_patterns('*.local.*'))
            (directory / 'sessions').mkdir()
            log = stack.enter_context((directory / 'http.log').open('wb'))
            http_port = port()
            # Aspas no valor INI preservam caminhos com espaços, # e ;.
            php_options = ['-d', 'extension=gd'] if args.pdf else []
            server = subprocess.Popen([args.php, *php_options, '-d', 'session.save_path="'+str(directory / 'sessions')+'"', '-S', f'127.0.0.1:{http_port}', 'server/router.php'],
                                      cwd=app, env=env, stdout=log, stderr=log)
            stack.callback(server.wait, 10)
            stack.callback(server.terminate)
            url = f'http://127.0.0.1:{http_port}'
            owner, other, farmer, manager, guest = [Client(url) for _ in range(5)]
            for _ in range(50):
                try:
                    owner.call('session.php')
                    break
                except urllib.error.URLError:
                    time.sleep(.1)
            else:
                raise RuntimeError('PHP de testes indisponível.')
            for client, profile in [(owner,'administrador'),(other,'administrador'),(farmer,'agricultor'),(manager,'agricultor')]:
                email = 'relatorio-' + secrets.token_hex(8) + '@example.test'
                client.call('session.php')
                status, response = client.call('auth/cadastro.php', 'POST', {
                    'email':email, 'nome':'Relatórios', 'senha':PASSWORD, 'perfil_entrada':profile,
                })
                if status != 202:
                    raise RuntimeError('Cadastro de fixture recusado: '+str(status)+' '+str(response))
                client.login(email)
                uid = int(db('SELECT id_usuario FROM usuario WHERE email=?',email)['rows'][0]['id_usuario'])
                users.append(uid)
            uid, outsider, farm, mixed = users
            for client in [owner, owner, owner, other]:
                status, body = client.call('hortas.php','POST',{'nome':'Horta de relatório '+str(len(gardens))})
                assert status == 201, body
                gardens.append(body['data']['id_horta'])
            a,b,empty,foreign = gardens
            db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'agricultor'),(?,?,'gestor'),(?,?,'agricultor')",farm,a,mixed,b,mixed,a)
            payload = {'hortas':[a,b], 'data_inicial':'2026-11-01', 'data_final':'2026-11-30',
                       'categorias':['resumo_geral','alteracoes_plantas','plantas_alerta','monitoramento','consumo_agua','aplicacoes_nutrientes','infraestrutura','tarefas','registros_operacionais']}

            def request(client=owner, data=None):
                return client.call('relatorios.php','POST',payload if data is None else data)

            def report(client=owner, **changes):
                status, body = request(client, dict(payload, **changes))
                assert status == 200, body
                return body['data']

            def series(result, category, source, garden=None):
                scope = result['consolidado'] if garden is None else next(h for h in result['hortas'] if h['id_horta']==garden)
                return scope['categorias'][category]['series'][source]

            ok(guest.call('relatorios.php')[0]==401 and request(guest)[0]==401, 'visitantes bloqueados em lista e geração')
            ok(owner.call('relatorios.php','POST',payload,csrf=False)[0]==403, 'POST exige CSRF')
            token = owner.csrf
            owner.csrf = 'invalido'
            ok(request(owner)[0]==403, 'CSRF inválido rejeitado no acesso direto')
            owner.csrf = token
            ok(farmer.call('relatorios.php')[0]==403 and request(farmer)[0]==403, 'perfil operacional não emite')
            ok(request(other)[0]==404, 'administrador de outra horta não acessa IDs selecionados')
            ok(request(owner,dict(payload,hortas=[a,foreign]))[0]==404, 'seleção mista não devolve resultado parcial')
            db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'leitor')",uid,foreign)
            ok(request(owner,dict(payload,hortas=[foreign]))[0]==403, 'perfil administrador com vínculo leitor é recusado')
            ok({r['id_horta'] for r in owner.call('relatorios.php')[1]['data']}=={a,b,empty}, 'lista somente hortas emitíveis')
            ok(report(manager,hortas=[b])['hortas'][0]['id_horta']==b, 'perfil agricultor com papel gestor mantém capacidade administrativa existente')
            ok(request(manager,dict(payload,hortas=[a]))[0]==403, 'mesma conta não usa permissão de outra horta')
            for changes in [{'hortas':[a,a]}, {'hortas':['1 OR 1=1']}, {'data_final':'2026-11-31'},
                            {'data_inicial':'2026-12-01'}, {'categorias':['inexistente']}, {'id_usuario':outsider}]:
                ok(request(owner,dict(payload,**changes))[0]==422, 'parâmetros inválidos rejeitados: '+str(list(changes)))
            ok(owner.call('relatorios.php?horta='+str(foreign))[0]==422, 'parâmetros desconhecidos na URL recusados')
            ok(owner.call('relatorios.php','DELETE',{})[0]==405, 'métodos não suportados recusados')
            for changes in [
                {'hortas':[]},{'hortas':[0]},{'hortas':[-1]},{'hortas':[True]},
                {'hortas':['4294967296']},{'hortas':{'id':a}},{'hortas':[a]*51},
                {'categorias':[]},{'categorias':['tarefas','tarefas']},
                {'categorias':["tarefas' UNION SELECT senha_hash FROM usuario --"]},
                {'data_inicial':'2026-02-30'},{'data_final':'2026-11-00'},
                {'data_inicial':'2025-01-01'},{'data_inicial':None},
            ]:
                status,body = request(owner,dict(payload,**changes))
                ok(status==422 and 'data' not in body,'validação sem resultados parciais: '+str(changes))
            ok(request(owner,dict(payload,hortas=[4294967295]))[0]==404,'identificador válido de horta inexistente rejeitado')
            ok(request(owner,dict(payload,extras='x'*9000))[0]==413,'corpo excessivo rejeitado antes de processar campos')

            for garden,status,archived in [(a,'Alerta',None),(a,'Alerta','2026-11-15 00:00:00'),(b,'Normal',None)]:
                db("INSERT INTO planta(id_horta,nome,localizacao,status_planta,criado_em,arquivada_em) VALUES (?,'Planta','B1',?,'2020-01-01',?)",garden,status,archived)
            moved = int(db("INSERT INTO planta(id_horta,nome,localizacao) VALUES (?,'Transferível','B2')",a)['id'])
            ok(owner.call('plantas_transferir.php?horta='+str(a),'POST',{'id':moved,'horta_destino':b,'confirmacao':'TRANSFERIR'})[0]==200, 'transferência real preexistente permanece funcional')
            nutrient = int(db("INSERT INTO nutriente(nome) VALUES ('Solução de teste')")['id'])
            reservoirs = []
            sensors = []
            for garden in [a,b]:
                reservoir = int(db("INSERT INTO reservatorio(id_horta,nome,capacidade_l,nivel_atual_l) VALUES (?,'Tanque',100,NULL)",garden)['id'])
                reservoirs.append(reservoir)
                db("INSERT INTO estrutura(id_horta,nome,qnt_unidade,id_reservatorio) VALUES (?,'Bancada',3,?)",garden,reservoir)
                sensors.append(int(db("INSERT INTO sensor(id_horta,nome,tipo,unidade,limite_min,limite_max) VALUES (?,'pH','ph','pH',0,14)",garden)['id']))
            for garden,sensor,value,stamp,origin,low,high in [
                (a,sensors[0],5,'2026-11-01 00:00:00','manual',5.5,6.5),
                (a,sensors[0],7,'2026-11-30 23:59:59.999999','manual',5.5,6.5),
                (b,sensors[1],9,'2026-11-15 00:00:00','manual',None,None),
                (a,sensors[0],6,'2026-11-02 00:00:00','simulacao',None,None),
                (a,sensors[0],10,'2026-12-01 00:00:00','manual',None,None)]:
                monitor = int(db('INSERT INTO monitoramento(id_horta,id_usuario,origem,data_hora) VALUES (?,?,?,?)',garden,uid,origin,stamp)['id'])
                db("INSERT INTO monitoramento_sensor(id_monitoramento,id_sensor,id_horta,valor,tipo_medicao,unidade,limite_min,limite_max) VALUES (?,?,?,?,'ph','pH',?,?)",monitor,sensor,garden,value,low,high)
            for garden,day,origin,value in [(a,'2026-11-01','manual',0),(b,'2026-11-01','manual',2.5),(a,'2026-11-02','simulacao',.75),(a,'2026-12-01','manual',99)]:
                db('INSERT INTO consumo_agua(id_horta,data_consumo,origem,volume_l) VALUES (?,?,?,?)',garden,day,origin,value)
            for reservoir,unit,quantity in [(reservoirs[0],'g',2),(reservoirs[1],'g',3),(reservoirs[0],'mL',7)]:
                db("INSERT INTO reservatorio_nutriente(id_reservatorio,id_nutriente,quantidade,unidade,aplicado_em) VALUES (?,?,?,?,'2026-11-01')",reservoir,nutrient,quantity,unit)
            task = int(db("INSERT INTO horta_tarefa(id_horta,id_criador,titulo,estado,criado_em) VALUES (?,?,'Tarefa','pendente','2026-11-01')",a,uid)['id'])
            for event,stamp in [('aprovacao','2026-11-10'),('reabertura','2026-11-15'),('migracao','2026-11-01'),('edicao','2026-12-01')]:
                db("INSERT INTO tarefa_historico(id_tarefa,id_horta,id_autor,evento,detalhes,criado_em) VALUES (?,?,?,?,'{}',?)",task,a,uid,event,stamp)
            db("INSERT INTO horta_registro(id_horta,id_autor,tipo,descricao,criado_em) VALUES (?,?,'intervencao','Não expor texto pessoal','2026-11-02')",a,uid)
            db("INSERT INTO tarefa_intervencao(id_tarefa,id_horta,id_autor,tipo,descricao,realizada_em,registrado_em) VALUES (?,?,?,'intervencao','Não expor texto pessoal','2026-11-30 23:59:59.999999','2026-12-01')",task,a,uid)
            result = report()
            ok(result['contrato']=='hydroponex.relatorios.v1' and result['filtros']['fuso']=='UTC' and result['consolidado']['total_hortas']==2, 'contrato versionado, escopo e período UTC')
            summary = series(result,'resumo_geral','plantas')
            ok(summary['linhas'][0]['plantas_ativas']==3 and summary['linhas'][0]['plantas_arquivadas']==1, 'inventário atual inclui exclusão lógica sem fingir histórico')
            ok(series(result,'resumo_geral','plantas',a)['linhas'][0]['plantas_ativas']==1 and series(result,'resumo_geral','plantas',b)['linhas'][0]['plantas_ativas']==2, 'transferência reflete apenas a horta atual')
            ok(result['consolidado']['categorias']['alteracoes_plantas']['registros'] is None, 'histórico de plantas indisponível em vez de zero inventado')
            ok(series(result,'plantas_alerta','plantas')['natureza']=='estado_atual' and series(result,'plantas_alerta','plantas')['registros']==1, 'alerta atual exclui arquivadas')
            readings = series(result,'monitoramento','leituras')['linhas']
            manual = next(r for r in readings if r['origem']=='manual')
            ok(manual['registros']==3 and float(manual['media'])==7, 'média consolidada ponderada pelos registros e limites inclusivos')
            ok(manual['fora_limites']==2 and manual['com_limites']==2, 'alertas usam limites da coleta, não limites atuais')
            ok(next(r for r in readings if r['origem']=='simulacao')['registros']==1, 'simulações separadas das leituras manuais')
            for category,source in [('monitoramento','leituras'),('consumo_agua','consumos'),('aplicacoes_nutrientes','aplicacoes'),('tarefas','eventos')]:
                consolidated = series(result,category,source)['registros']
                ok(consolidated==sum(series(result,category,source,garden)['registros'] for garden in [a,b]), 'contagens individuais e consolidado coerentes: '+category)
            water = series(result,'consumo_agua','consumos')['linhas']
            ok(next(r for r in water if r['origem']=='manual')['volume_l']=='2.500', 'soma decimal de água exata, sem simulação e fora do período')
            ok(series(result,'consumo_agua','consumos',a)['linhas'][0]['volume_l']=='0.000', 'zero medido difere de ausência')
            quantities = series(result,'aplicacoes_nutrientes','aplicacoes')['linhas']
            ok({r['unidade']:r['quantidade'] for r in quantities}=={'g':'5.000','mL':'7.000'}, 'quantidades não misturam unidades')
            ok(series(result,'infraestrutura','reservatorios')['linhas'][0]['nivel_informado_l'] is None, 'nível desconhecido não vira zero')
            ok(series(result,'infraestrutura','estruturas')['linhas'][0]['unidades']=='6', 'infraestrutura atual consolidada')
            ok(series(result,'tarefas','eventos')['registros']==2 and series(result,'tarefas','marcos_migracao')['registros']==1, 'reabertura contada como evento e migração separada')
            ok(series(result,'tarefas','situacao_atual')['linhas'][0]['estado']=='pendente', 'estado atual da tarefa separado dos eventos')
            ok(series(result,'registros_operacionais','trabalho_tarefas')['registros']==1, 'trabalho filtra realização, mesmo registrado depois')
            linked=int(db('SELECT id_planta FROM planta WHERE id_horta=? AND arquivada_em IS NULL LIMIT 1',a)['rows'][0]['id_planta'])
            db('UPDATE sensor SET id_planta=? WHERE id_sensor=?',linked,sensors[0])
            ok(owner.call('plantas_transferir.php?horta='+str(a),'POST',{'id':linked,'horta_destino':b,'confirmacao':'TRANSFERIR'})[0]==409,'planta com sensores históricos não transfere os registros para outra horta')
            retained=report()
            ok(series(retained,'monitoramento','leituras',a)['registros']==3 and series(retained,'monitoramento','leituras',b)['registros']==1,'monitoramentos preservam a horta de origem após transferência permitida e tentativa bloqueada')
            attention=int(db("INSERT INTO planta(id_horta,nome,localizacao,status_planta) VALUES (?,'Atenção não é alerta','B3','Atenção')",b)['id'])
            distinct_alert=report()
            ok(series(distinct_alert,'plantas_alerta','plantas')['registros']==2 and distinct_alert['consolidado']['indicadores']['plantas_alerta']['valor']==1,'SQL preserva atenção separada de alerta no resumo compartilhado')
            db('DELETE FROM planta WHERE id_planta=?',attention)
            db("INSERT INTO tarefa_historico(id_tarefa,id_horta,id_autor,evento,detalhes,criado_em) VALUES (?,?,?,'aprovacao','{}','2026-11-20')",task,a,uid)
            repeated=series(report(),'tarefas','eventos')['linhas']
            approval=next(row for row in repeated if row['evento']=='aprovacao')
            ok(approval['registros']==2 and approval['tarefas_distintas']==1,'aprovações repetidas não duplicam tarefas distintas')
            for state in ['em_andamento','em_verificacao','concluida','cancelada']:
                db("INSERT INTO horta_tarefa(id_horta,id_criador,titulo,estado,criado_em) VALUES (?,?,'Estado auditado',?,'2020-01-01')",b,uid,state)
            states=series(report(),'tarefas','situacao_atual')['linhas']
            ok({row['estado']:row['registros'] for row in states}=={'pendente':1,'em_andamento':1,'em_verificacao':1,'concluida':1,'cancelada':1},'todos os estados atuais são distintos de tarefas criadas no período')
            raw = json.dumps(result)
            ok(all(secret not in raw for secret in ['senha_hash','email','id_autor','Não expor texto pessoal']), 'relatório não expõe pessoas, credenciais ou textos livres')
            no_data = report(hortas=[empty])
            ok(series(no_data,'consumo_agua','consumos')['status']=='sem_registros' and series(no_data,'consumo_agua','consumos')['linhas']==[], 'horta vazia tem ausência explícita')
            ok(no_data['consolidado']['indicadores']['plantas_ativas']['valor']==0 and no_data['consolidado']['indicadores']['medicoes']['valor'] is None,'inventário vazio e ausência de histórico possuem semânticas diferentes')
            ok(result['consolidado']['indicadores']['plantas_alerta']['valor']==1 and result['consolidado']['indicadores']['medicoes']['valor']==4,'indicadores usados pela prévia e PDF conferem com as séries')
            old = report(data_inicial='2010-01-01',data_final='2010-01-01')
            ok(series(old,'monitoramento','leituras')['registros']==0 and series(old,'plantas_alerta','plantas')['registros']==1, 'data passada não transforma estado atual em histórico')
            selected = report(categorias=['consumo_agua'])
            ok(list(selected['consolidado']['categorias'])==['consumo_agua'], 'somente categorias solicitadas retornadas')
            if args.pdf:
                def pdf(client, data, csrf=True):
                    headers={'Content-Type':'application/json'}
                    if csrf: headers['X-CSRF-Token']=client.csrf
                    request=urllib.request.Request(url+'/php/api/relatorios_pdf.php', data=json.dumps(data).encode(), headers=headers,method='POST')
                    try: response=client.http.open(request,timeout=65)
                    except urllib.error.HTTPError as error: response=error
                    with response: return response.status,response.headers,response.read()
                ok(pdf(guest,payload)[0]==401,'PDF bloqueia visitante')
                ok(pdf(owner,payload,False)[0]==403,'PDF exige CSRF')
                token=owner.csrf;owner.csrf='invalido'
                ok(pdf(owner,payload)[0]==403,'PDF rejeita CSRF inválido')
                owner.csrf=token
                ok(pdf(farmer,payload)[0]==403,'PDF bloqueia perfil sem capacidade administrativa')
                ok(pdf(owner,dict(payload,hortas=[foreign]))[0]==403,'PDF revalida vínculo por horta')
                ok(pdf(owner,dict(payload,hortas=[a,999999]))[0]==404,'PDF não retorna seleção parcial')
                ok(pdf(owner,dict(payload,data_final='2026-11-31'))[0]==422,'PDF reutiliza validação temporal')
                ok(pdf(owner,dict(payload,hortas=list(range(1,12))))[0]==413,'PDF limita volume de hortas')
                for ids,label in [([a],'única'),([a,b],'múltiplas'),([empty],'vazia')]:
                    status,headers,body=pdf(owner,dict(payload,hortas=ids))
                    ok(status==200 and headers['Content-Type']=='application/pdf' and body.startswith(b'%PDF-') and b'%%EOF' in body[-100:], 'download PDF válido para horta '+label)
                    ok(headers['Content-Disposition']=='attachment; filename="hydroponex_relatorio_2026-11-01_2026-11-30.pdf"' and 'no-store' in headers['Cache-Control'],'nome padronizado e cache desabilitado: '+label)
                status,headers,body=pdf(owner,dict(payload,hortas=[a],categorias=['consumo_agua']))
                ok(status==200 and body.startswith(b'%PDF-'),'PDF somente com categoria selecionada')
                try: guest.http.open(url+'/php/templates/reports/report.php'); blocked=False
                except urllib.error.HTTPError as error: blocked=error.code==404
                ok(blocked,'template PHP não fica exposto na web')
            db('DELETE FROM usuario_horta WHERE id_usuario=? AND id_horta=?',mixed,b)
            ok(request(manager,dict(payload,hortas=[b]))[0]==403, 'revogação revalidada na próxima emissão')
            if args.pdf:
                ok(pdf(manager,dict(payload,hortas=[b]))[0]==403,'PDF revalida permissão revogada depois de carregar a interface')
            db('UPDATE horta SET arquivada_em=UTC_TIMESTAMP(6) WHERE id_horta=?',empty)
            ok(request(owner,dict(payload,hortas=[empty]))[0]==404, 'horta arquivada rejeitada')
            ok(owner.call('hortas.php')[0]==200 and owner.call('plantas.php?horta='+str(a))[0]==200, 'APIs anteriores continuam acessíveis')
            if args.pdf:
                for route in ['/php/services/reports.php','/php/config/database.php','/vendor/autoload.php','/.env','/database/hydroponex.sql']:
                    try: guest.http.open(url+route); blocked=False
                    except urllib.error.HTTPError as error: blocked=error.code==404
                    ok(blocked,'arquivo interno protegido: '+route)
            # Expiração real do tempo da sessão armazenada no servidor, sem endpoint de teste.
            for file in (directory/'sessions').glob('sess_*'):
                import re
                content=file.read_text()
                if re.search(r'id_usuario\|i:'+str(uid)+r';',content):
                    file.write_text(re.sub(r'atividade\|i:\d+;', 'atividade|i:1;',content))
            ok(request(owner)[0]==401,'sessão expirada bloqueia a prévia')
            if args.pdf: ok(pdf(owner,payload)[0]==401,'sessão expirada bloqueia PDF sem documento parcial')
            print(f'{checks} verificações de integração de relatórios aprovadas.')
    finally:
        # Somente fixtures desta execução. A base é exclusiva e estava vazia de usuários.
        if gardens:
            marks = ','.join('?' for _ in gardens)
            for table in ['tarefa_intervencao','tarefa_historico','horta_registro','horta_tarefa','monitoramento_sensor','monitoramento','consumo_agua','sensor']:
                db(f'DELETE FROM {table} WHERE id_horta IN ({marks})',*gardens)
            db(f'DELETE a FROM reservatorio_nutriente a JOIN reservatorio r ON r.id_reservatorio=a.id_reservatorio WHERE r.id_horta IN ({marks})',*gardens)
            for table in ['planta','estrutura','reservatorio','usuario_horta','horta']:
                field = 'id_horta'
                db(f'DELETE FROM {table} WHERE {field} IN ({marks})',*gardens)
        if nutrient:
            db('DELETE FROM nutriente WHERE id_nutriente=?',nutrient)
        for uid in users:
            db('DELETE FROM usuario WHERE id_usuario=?',uid)


if __name__ == '__main__':
    main()
