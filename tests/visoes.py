"""Etapa 2: modalidades, preferência de visão e convites técnicos HTTP/SMTP reais em base descartável 1.9."""
import argparse
from contextlib import ExitStack
from email import policy
from email.parser import BytesParser
import itertools
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
from equipe import Client,CaptureSMTP,PASSWORD,port

if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--executar',action='store_true');parser.add_argument('--php',default='php');args=parser.parse_args()
if not args.executar:parser.error('Use apenas banco descartável vazio _test/_tests com --executar.')
env=dict(os.environ,HYDROPONEX_MAIL_AUTOLOAD=str(ROOT/'vendor/autoload.php'))
bridge="""require 'public/php/config/database.php';$i=json_decode(stream_get_contents(STDIN),true);$p=database_connection();$s=$p->prepare($i[0]);$s->execute($i[1]);echo json_encode($s->columnCount()?$s->fetchAll():[],JSON_THROW_ON_ERROR);"""
def db(sql,*params):
    p=subprocess.run([args.php,'-r',bridge],cwd=ROOT,env=env,input=json.dumps([sql,params]),text=True,encoding='utf-8',capture_output=True)
    if p.returncode:raise RuntimeError('Banco de teste indisponível; detalhes privados omitidos.')
    return json.loads(p.stdout)
assert db('SELECT DATABASE() AS n')[0]['n'].endswith(('_test','_tests')) and not db('SELECT 1 FROM usuario LIMIT 1')
assert db("SELECT 1 FROM schema_version WHERE versao='1.9.0'")
checks=0;users=[];gardens=[];tag=secrets.token_hex(7)
def ok(value,label):
    global checks
    assert value,label
    checks+=1;print('OK:',label,flush=True)
try:
    with ExitStack() as stack:
        temp=Path(stack.enter_context(tempfile.TemporaryDirectory(prefix='hx-views-')));app=temp/'public';shutil.copytree(ROOT/'public',app,ignore=shutil.ignore_patterns('*.local.*'))
        sessions=temp/'sessions';sessions.mkdir()
        smtp=stack.enter_context(socketserver.ThreadingTCPServer(('127.0.0.1',0),CaptureSMTP));smtp.reject=False;smtp.messages=[]
        threading.Thread(target=smtp.serve_forever,daemon=True).start();stack.callback(smtp.shutdown)
        http_port=port();base=f'http://127.0.0.1:{http_port}'
        env.update(HYDROPONEX_SMTP_HOST='127.0.0.1',HYDROPONEX_SMTP_PORT=str(smtp.server_address[1]),HYDROPONEX_SMTP_SECURITY='none',HYDROPONEX_SMTP_USER='',HYDROPONEX_SMTP_PASSWORD='',HYDROPONEX_SMTP_FROM='convites@example.test',HYDROPONEX_PUBLIC_URL=base)
        log=stack.enter_context((temp/'http.log').open('wb'))
        server=subprocess.Popen([args.php,'-d','session.save_path="'+str(sessions)+'"','-S',f'127.0.0.1:{http_port}','server/router.php'],cwd=app,env=env,stdout=log,stderr=log);stack.callback(server.wait,10);stack.callback(server.terminate)
        anonymous=Client(base)
        for _ in range(70):
            try:anonymous.call('session.php');break
            except urllib.error.URLError:time.sleep(.1)
        def register(functions,legacy=False):
            client=Client(base);client.call('session.php');email=secrets.token_hex(4)+'-'+tag+'@example.test'
            data=dict(nome='Modalidade',email=email,senha=PASSWORD)
            data.update(dict(perfil_entrada=functions[0]) if legacy else dict(perfis=functions,modalidade='individual' if len(functions)==1 else 'multifuncional'))
            assert client.call('auth/cadastro.php','POST',data)[0]==202
            uid=int(db('SELECT id_usuario FROM usuario WHERE email=?',email)[0]['id_usuario']);users.append(uid)
            response=client.call('auth/login.php','POST',dict(email=email,senha=PASSWORD));assert response[0]==200
            return client,uid,email,response[1]['data']
        accounts={}
        for size in [1,2,3]:
            for roles in itertools.combinations(['administrador','agricultor','tecnico'],size):
                account=register(list(roles));accounts[roles]=account
                ok(account[3]['perfis']==list(roles),'modalidade correta para '+str(roles))
                ok(account[3]['modalidade']==('individual' if size==1 else 'multifuncional'),'modalidade derivada das funções')
                ok(account[3]['selecionar_visao']==(size>1),'seleção inicial para conta multifuncional sem preferência')
        for mode,roles in [('individual',[]),('individual',['tecnico','agricultor']),('multifuncional',['tecnico']),('multi',['tecnico']),('individual',['tecnico','tecnico']),('multifuncional',['root','tecnico']),('individual',None)]:
            ok(anonymous.call('auth/cadastro.php','POST',dict(nome='Inválido',email='bad-'+tag+'@example.test',senha=PASSWORD,perfis=roles,modalidade=mode))[0]==422,'modalidade e funções inválidas recusadas')
        old,old_id,old_email,old_profile=register(['agricultor'],True)
        ok(old_profile['area']=='agricultor','cliente antigo sem modalidade preserva login')
        owner,uid,email,_=accounts[('administrador','agricultor','tecnico')]
        for label in ['A','B']:
            status,body=owner.call('hortas.php','POST',dict(nome='Horta '+label));assert status==201;gardens.append(body['data']['id_horta'])
        g1,g2=gardens
        status,body=owner.call('auth/area.php','PATCH',dict(area='tecnica'));ok(status==200,'alternar sem autenticar novamente')
        ok(db('SELECT ultima_area FROM usuario WHERE id_usuario=?',uid)[0]['ultima_area']=='tecnica','preferência de visão persistida no servidor')
        tab=Client(base);tab.http=owner.http;tab.csrf=owner.csrf
        ok(tab.call('auth/me.php')[1]['data']['area']=='tecnica','outra aba com mesmo cookie enxerga a visão da sessão')
        ok(owner.call('auth/area.php','PATCH',dict(area='administrativa'),csrf=False)[0]==403,'troca de visão exige CSRF')
        ok(owner.call('auth/logout.php','POST',{})[0]==200,'logout multifuncional')
        ok(tab.call('auth/me.php')[0]==401,'logout também revoga a outra aba')
        owner.login(email)
        ok(owner.call('auth/me.php')[1]['data']['area']=='tecnica','novo login recupera última visão válida')
        dual,dual_id,dual_email,_=accounts[('administrador','tecnico')]
        assert dual.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==200
        assert dual.call('auth/logout.php','POST',{})[0]==200
        db("DELETE FROM usuario_perfil WHERE id_usuario=? AND perfil='tecnico'",dual_id)
        dual.login(dual_email)
        ok(dual.call('auth/me.php')[1]['data']['area']=='administrativa','última visão revogada é substituída por visão válida no login')
        technical,tech_id,tech_email,_=accounts[('tecnico',)]
        ok(technical.call('auth/area.php','PATCH',dict(area='administrativa'))[0]==403,'conta técnica não escolhe visão administrativa')
        def invite(client,email,ids,role='tecnico'):
            response=client.call('equipe.php','POST',dict(email=email,hortas=ids,papel=role))
            assert response[0]==201,response
            content=BytesParser(policy=policy.default).parsebytes(smtp.messages[-1]).get_content()
            token=re.search(r'convite.html#([0-9a-f]{64})',content).group(1)
            return token
        ok(technical.call('equipe.php','POST',dict(email=old_email,hortas=[g1],papel='tecnico'))[0]==403,'técnico não convida usuários')
        ok(owner.call('equipe.php','POST',dict(email=old_email,hortas=[g1],papel='proprietario'))[0]==422,'convite público não concede propriedade')
        token=invite(owner,tech_email,[g1])
        ok(technical.reply(token,'consultar')[1]['data']['papel']=='tecnico','oferta revela papel técnico somente ao destinatário')
        ok(old.reply(token,'consultar')[0]==404,'outro e-mail não consulta convite técnico')
        ok(technical.reply(token,csrf=False)[0]==403,'aceite técnico exige CSRF')
        ok(technical.reply(token)[0]==200,'técnico aceita convite enviado pelo SMTP local')
        ok(db('SELECT papel,tecnico_estado,tecnico_parametros FROM usuario_horta WHERE id_usuario=? AND id_horta=?',tech_id,g1)==[dict(papel='tecnico',tecnico_estado=0,tecnico_parametros=0)],'convite não concede configuração adicional')
        ok(technical.call(f'sensores.php?horta={g1}')[0]==200 and technical.call(f'sensores.php?horta={g2}')[0]==404,'isolamento dos sensores entre hortas')
        farm,farm_id,farm_email,_=accounts[('agricultor',)]
        agricultural=invite(owner,farm_email,[g2],'agricultor')
        ok(farm.call('convite_email.php','POST',dict(token=agricultural,acao='aceitar',habilitar_funcao_tecnica=True))[0]==200 and not db("SELECT 1 FROM usuario_perfil WHERE id_usuario=? AND perfil='tecnico'",farm_id),'consentimento em convite agrícola não ativa função técnica')
        # Convite para agricultor existente: nenhuma ativação implícita da função.
        db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'agricultor')",old_id,g1)
        db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'leitor')",old_id,g2)
        token=invite(owner,old_email,[g1])
        ok(old.reply(token,'consultar')[1]['data']['requer_funcao_tecnica'],'oferta pede consentimento para função ausente')
        ok(old.reply(token)[0]==409,'aceite sem consentimento não ativa função técnica')
        ok(not db("SELECT 1 FROM usuario_perfil WHERE id_usuario=? AND perfil='tecnico'",old_id),'recusa mantém funções anteriores')
        ok(old.call('convite_email.php','POST',dict(token=token,acao='aceitar',habilitar_funcao_tecnica='sim'))[0]==422,'consentimento não booleano recusado')
        ok(old.call('convite_email.php','POST',dict(token=token,acao='aceitar',habilitar_funcao_tecnica=True))[0]==200,'convite válido e consentimento ativam função técnica')
        ok(db('SELECT papel FROM usuario_horta WHERE id_usuario=? AND id_horta=?',old_id,g1)[0]['papel']=='tecnico','vínculo agrícola oferecido muda somente após aceite')
        ok(db('SELECT papel FROM usuario_horta WHERE id_usuario=? AND id_horta=?',old_id,g2)[0]['papel']=='leitor','outra horta preserva papel anterior')
        ok(old.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==200,'nova função técnica permite alternar visão')
        ok([int(h['id_horta']) for h in old.call('auth/me.php')[1]['data']['hortas_visao']]==[g1],'hortas da visão técnica filtradas sem incluir vínculo leitor')
        ok(old.reply(token)[0]==404,'convite técnico não pode ser reutilizado')
        status,team=owner.call('equipe.php');ok(status==200 and any(int(m['id_usuario'])==old_id for m in team['data']['membros']),'equipe inclui técnicos vinculados')
        ok(owner.call(f'membros.php?horta={g1}','DELETE',dict(id_usuario=old_id))[0]==200,'proprietário revoga acesso técnico')
        ok(old.call(f'sensores.php?horta={g1}')[0]==404,'revogação técnica imediata sem novo login')
        ok(old.call('perfil.php','PATCH',dict(ultima_area='administrativa',perfis=['administrador']))[0]==422,'perfil não promove funções nem forja preferência')
        db("UPDATE usuario_horta SET papel='gestor' WHERE id_usuario=? AND id_horta=?",farm_id,g2)
        db('UPDATE usuario SET ultima_area=NULL WHERE id_usuario=?',farm_id)
        assert farm.call('auth/logout.php','POST',{})[0]==200
        farm.login(farm_email)
        ok(farm.call('auth/me.php')[1]['data']['area']=='agricultor','função individual sem preferência usa painel correspondente mesmo com gestão derivada de vínculo')
        # Mesmo cookie, sessão expirada no armazenamento isolado do teste.
        jar=next(h.cookiejar for h in old.http.handlers if hasattr(h,'cookiejar'))
        session=next(c.value for c in jar if c.name=='HYDROPONEXSESSID')
        file=sessions/('sess_'+session);text=file.read_text();text=re.sub(r'atividade\|i:\d+;',f'atividade|i:{int(time.time())-1900};',text);file.write_text(text)
        ok(old.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==401,'sessão expirada não alterna visão')
finally:
    for h in gardens:
        db('DELETE FROM equipe_convite_horta WHERE id_horta=?',h);db('DELETE FROM usuario_horta WHERE id_horta=?',h);db('DELETE FROM horta WHERE id_horta=?',h)
    for uid in users:
        db('DELETE FROM equipe_convite WHERE id_emissor=?',uid);db('DELETE FROM usuario WHERE id_usuario=?',uid)
print(checks,'verificações de modalidades, visões e convites técnicos aprovadas.')
