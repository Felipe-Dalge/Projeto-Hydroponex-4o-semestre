"""Perfis multifuncionais e autorizações técnicas; exige banco _test/_tests vazio, schema 1.8.0.
Configure HYDROPONEX_DB_* e HYDROPONEX_AUTH_KEY, depois --executar --php CAMINHO.
Não usa o banco pessoal nem envia e-mails. Fixtures são removidas ao terminar.
"""
import argparse
import http.cookiejar
import itertools
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--executar', action='store_true')
parser.add_argument('--php', default='php')
args = parser.parse_args()
if not args.executar: parser.error('Confirme um banco descartável vazio com --executar.')
env = dict(os.environ)
bridge = """require 'public/php/config/database.php';$p=database_connection();
$i=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);
$s=$p->prepare($i['sql']);$s->execute($i['params']);
echo json_encode(['rows'=>$s->columnCount()?$s->fetchAll():[],'id'=>$p->lastInsertId()],JSON_THROW_ON_ERROR);"""
def db(sql, *params):
    p = subprocess.run([args.php, '-r', bridge], cwd=ROOT, env=env, capture_output=True,
        text=True, encoding='utf-8', input=json.dumps(dict(sql=sql, params=list(params))))
    if p.returncode: raise RuntimeError('Consulta no banco de testes falhou; detalhes privados omitidos.')
    return json.loads(p.stdout)

def reject_sql(sql, params, codes):
    code = """require 'public/php/config/database.php';$p=database_connection();$i=json_decode(stream_get_contents(STDIN),true);
    try{$s=$p->prepare($i['sql']);$s->execute($i['params']);echo 0;}catch(PDOException $e){echo (int)($e->errorInfo[1]??0);}"""
    p = subprocess.run([args.php,'-r',code],cwd=ROOT,env=env,capture_output=True,text=True,input=json.dumps(dict(sql=sql,params=params)))
    assert p.returncode==0
    return int(p.stdout) in codes
name = db('SELECT DATABASE() AS n')['rows'][0]['n']
if not name.endswith(('_test', '_tests')) or db('SELECT COUNT(*) AS n FROM usuario')['rows'][0]['n']:
    raise RuntimeError('Use somente banco descartável vazio com sufixo _test/_tests.')
assert db("SELECT 1 FROM schema_version WHERE versao='1.8.0'")['rows']
assert len(env.get('HYDROPONEX_AUTH_KEY', '')) == 64
validation = "require 'public/php/config/database.php';require 'scripts/lib/database_schema.php';install_validate(database_connection(),file_get_contents('database/mariadb/hydroponex_mariadb.sql'),'1.8.0',true);echo 'ok';"
p = subprocess.run([args.php,'-r',validation],cwd=ROOT,env=env,capture_output=True,text=True)
assert p.returncode==0 and p.stdout=='ok','Conta DML deve validar o schema usado na prova HTTP Linux.'
run = secrets.token_hex(8)
password = 'Funcao-' + secrets.token_hex(15)
users, gardens, sensors, records = [], [], [], []
checks = 0
def ok(value, label):
    global checks
    assert value, label
    checks += 1
    print('OK:', label, flush=True)

class Client:
    def __init__(self, base):
        self.base = base
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.csrf = ''
    def call(self, route, method='GET', data=None, csrf=True):
        headers = {'Accept':'application/json'}
        if csrf and self.csrf: headers['X-CSRF-Token'] = self.csrf
        if data is not None: headers['Content-Type'] = 'application/json'
        request = urllib.request.Request(self.base+'/php/api/'+route, method=method,
            headers=headers, data=None if data is None else json.dumps(data).encode())
        try: response = self.opener.open(request, timeout=20)
        except urllib.error.HTTPError as error: response = error
        with response:
            raw = response.read().decode('utf-8'); status = response.status
        assert 'SQLSTATE' not in raw and 'Stack trace' not in raw
        body = json.loads(raw)
        if body.get('csrfToken'): self.csrf = body['csrfToken']
        return status, body
    def register(self, profiles):
        self.call('session.php')
        email = 'roles-'+secrets.token_hex(6)+'-'+run+'@example.test'
        status, _ = self.call('auth/cadastro.php', 'POST', dict(nome='Funções',email=email,senha=password,perfis=profiles))
        assert status == 202
        uid = int(db('SELECT id_usuario FROM usuario WHERE email=?',email)['rows'][0]['id_usuario'])
        users.append(uid)
        status, body = self.call('auth/login.php','POST',dict(email=email,senha=password))
        assert status == 200
        return uid, body['data'], email
    def garden(self):
        status, body = self.call('hortas.php','POST',dict(nome='Horta das funções'))
        assert status == 201
        gardens.append(body['data']['id_horta']); return gardens[-1]
    def sensor(self, h):
        status, body = self.call(f'sensores.php?horta={h}','POST',dict(nome='Sensor de teste',tipo='ph',unidade='pH'))
        assert status == 201
        sensors.append(int(body['data']['id_sensor'])); return sensors[-1]

try:
    with tempfile.TemporaryDirectory(prefix='hx-roles-http-') as directory:
        temp = Path(directory); app = temp/'public'
        shutil.copytree(ROOT/'public', app, ignore=shutil.ignore_patterns('*.local.*'))
        sessions = temp/'sessions'; sessions.mkdir()
        with socket.socket() as sock: sock.bind(('127.0.0.1',0)); port = sock.getsockname()[1]
        base = f'http://127.0.0.1:{port}'
        with (temp/'http.log').open('wb') as log:
            server = subprocess.Popen([args.php,'-d','session.save_path="'+str(sessions)+'"','-S',f'127.0.0.1:{port}','server/router.php'],cwd=app,env=env,stdout=log,stderr=log)
            try:
                anonymous = Client(base)
                for _ in range(70):
                    try: anonymous.call('session.php'); break
                    except urllib.error.URLError: time.sleep(.1)
                else: raise RuntimeError('Servidor PHP de testes indisponível.')
                ok(anonymous.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==401,'visão técnica exige autenticação')
                ok(p.returncode==0 and p.stdout=='ok','validação de schema funciona com conta DML, sem privilégio TRIGGER')
                clients = {}
                for count in [1,2,3]:
                    for combination in itertools.combinations(['administrador','agricultor','tecnico'],count):
                        client = Client(base); uid, profile, email = client.register(list(combination))
                        clients[combination] = (client,uid,email)
                        ok(profile['perfis']==list(combination),f'cadastro e login com funções {combination}')
                        ok(len(db('SELECT * FROM usuario_perfil WHERE id_usuario=?',uid)['rows'])==count,'funções normalizadas sem duplicar a identidade')
                        for function,area in [('administrador','administrativa'),('agricultor','agricultor'),('tecnico','tecnica')]:
                            status, body = client.call('auth/area.php','PATCH',dict(area=area))
                            ok(status==(200 if function in combination else 403),'visão validada pelo servidor: '+area)
                            if status==200: ok(client.call('auth/me.php')[1]['data']['area']==area,'visão persiste na sessão')
                # Sete contas válidas + solicitações inválidas abaixo permanecem sob o limite de cadastro.
                for value in [[],['tecnico','tecnico'],['root'],['multifuncional'],None,'tecnico',{},[True],["tecnico' OR 1=1 --"],['administrador','agricultor','tecnico','tecnico']]:
                    status,_ = anonymous.call('auth/cadastro.php','POST',dict(nome='Inválida',email='invalid-'+run+'@example.test',senha=password,perfis=value))
                    ok(status==422,'lista de funções inválida recusada: '+repr(value))
                ok(anonymous.call('auth/cadastro.php','POST',dict(nome='Inválida',email='invalid-'+run+'@example.test',senha=password,perfil_entrada='administrador',perfis=['tecnico']))[0]==422,'contratos conflitantes recusados')
                owner,owner_id,_ = clients[('administrador',)]
                technician,tid,_ = clients[('tecnico',)]
                outsider,oid,_ = clients[('agricultor','tecnico')]
                multi,mid,_ = clients[('administrador','agricultor','tecnico')]
                g = owner.garden(); other = multi.garden()
                sensor = owner.sensor(g); foreign_sensor = multi.sensor(other)
                ok(reject_sql('INSERT INTO usuario_perfil(id_usuario,perfil) VALUES (?,?)',[tid,'tecnico'],[1062]),'banco impede função duplicada')
                ok(reject_sql('INSERT INTO usuario_perfil(id_usuario,perfil) VALUES (?,?)',[tid,'root'],[1452,1216]),'banco impede função desconhecida')
                ok(reject_sql("DELETE FROM perfil_funcional WHERE codigo='tecnico'",[],[1451,1217]),'catálogo em uso não pode ser removido')
                original = db('SELECT senha_hash FROM usuario WHERE id_usuario=?',tid)['rows'][0]['senha_hash']
                ok(anonymous.call('auth/cadastro.php','POST',dict(nome='Tentativa',email=clients[('tecnico',)][2],senha=password,perfis=['administrador','tecnico']))[0]==202,'cadastro duplicado mantém resposta não enumerável')
                ok(db('SELECT perfil FROM usuario_perfil WHERE id_usuario=?',tid)['rows']==[dict(perfil='tecnico')] and db('SELECT senha_hash FROM usuario WHERE id_usuario=?',tid)['rows'][0]['senha_hash']==original,'cadastro duplicado não promove funções nem altera hash')
                ok(technician.call('hortas.php','POST',dict(nome='Indevida'))[0]==403,'técnico não cria horta')
                ok(technician.call(f'sensores.php?horta={g}')[0]==404,'perfil técnico sem vínculo não consulta sensores')
                db("INSERT INTO usuario_horta (id_usuario,id_horta,papel) VALUES (?,?,'leitor')",tid,g)
                route = f'membros.php?horta={g}'
                ok(outsider.call(route,'PATCH',dict(id_usuario=tid,papel='tecnico'))[0]==404,'terceiro não concede papel técnico')
                manager,manager_id,_ = clients[('agricultor',)]
                db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (?,?,'gestor')",manager_id,g)
                ok(manager.call(route,'PATCH',dict(id_usuario=tid,papel='tecnico',permissoes_tecnicas=['sensores.estado']))[0]==403,'gestor não concede permissões reservadas ao proprietário')
                ok(owner.call(route,'PATCH',dict(id_usuario=tid,papel='tecnico'))[0]==200,'proprietário concede vínculo técnico')
                ok(reject_sql('UPDATE usuario_horta SET tecnico_estado=2 WHERE id_usuario=? AND id_horta=?',[tid,g],[4025,3819]),'CHECK impede flag técnica inválida')
                ok(technician.call(f'sensores.php?horta={g}')[0]==200,'técnico vinculado consulta sensores')
                ok(technician.call(f'monitoramentos.php?horta={g}')[0]==200,'técnico vinculado consulta medições')
                update = f'sensores.php?horta={g}&id={sensor}'
                ok(technician.call(update,'PATCH',dict(limite_min=5))[0]==403,'limites dependem de autorização adicional')
                ok(technician.call(update,'PATCH',dict(status='manutencao'))[0]==403,'estado depende de autorização adicional')
                for grants in [['sensores.gerenciar'],['sensores.estado','sensores.estado'],None]:
                    ok(owner.call(route,'PATCH',dict(id_usuario=tid,permissoes_tecnicas=grants))[0]==422,'concessões técnicas inválidas recusadas')
                ok(owner.call(route,'PATCH',dict(id_usuario=tid,permissoes_tecnicas=['sensores.parametros']))[0]==200,'proprietário autoriza parâmetros')
                ok(technician.call(update,'PATCH',dict(limite_min=5,limite_max=7))[0]==200,'limites autorizados atualizados')
                ok(technician.call(update,'PATCH',dict(status='manutencao'))[0]==403,'permissão de parâmetros não altera estado')
                ok(technician.call(update,'PATCH',dict(limite_min=9,limite_max=7))[0]==422,'técnico segue validação dos limites')
                ok(owner.call(route,'PATCH',dict(id_usuario=tid,permissoes_tecnicas=['sensores.estado']))[0]==200,'proprietário autoriza estado separadamente')
                ok(technician.call(update,'PATCH',dict(status='manutencao'))[0]==200,'estado autorizado atualizado')
                for data in [dict(nome='Troca indevida'),dict(id_horta=other),dict(tipo='temperatura'),dict(limite_min=4)]:
                    ok(technician.call(update,'PATCH',data)[0] in (403,422),'técnico não extrapola campos autorizados')
                ok(technician.call(update,'PATCH',dict(status='ativo'),csrf=False)[0]==403,'alteração técnica exige CSRF')
                ok(technician.call(f'sensores.php?horta={g}&id={foreign_sensor}','PATCH',dict(status='ativo'))[0]==404,'sensor de outra horta não pode ser manipulado')
                ok(technician.call(f'sensores.php?horta={other}&id={foreign_sensor}','PATCH',dict(status='ativo'))[0]==404,'alterar horta no identificador não concede acesso')
                ok(technician.call(f'sensores.php?horta={g}','POST',dict(nome='Novo',tipo='ph',unidade='pH'))[0]==403,'técnico não cadastra sensores')
                ok(technician.call(update,'DELETE',dict(confirmacao='EXCLUIR'))[0]==403,'técnico não exclui sensores')
                for kind in ['inspecao','manutencao','calibracao']:
                    status,body = technician.call(f'registros.php?horta={g}','POST',dict(tipo=kind,descricao='Registro técnico de teste',id_sensor=sensor))
                    ok(status==201,'registro técnico com autoria: '+kind)
                    records.append(body['data']['id_registro'])
                ok(technician.call(f'registros.php?horta={g}','POST',dict(tipo='inspecao',descricao='Indevido',id_sensor=foreign_sensor))[0]==422,'registro técnico não referencia sensor de outra horta')
                ok(reject_sql("INSERT INTO horta_registro(id_horta,id_autor,tipo,descricao,id_sensor) VALUES (?,?,'inspecao','Teste FK',?)",[g,tid,foreign_sensor],[1452,1216]),'FK composta impede registro ligado a sensor de outra horta')
                for resource,method,data in [('hortas.php?id='+str(g),'PATCH',dict(nome='Ataque')),('membros.php?horta='+str(g),'PATCH',dict(id_usuario=owner_id,papel='tecnico')),('plantas.php?horta='+str(g),'POST',dict(nome='Indevida',localizacao='Bancada'))]:
                    ok(technician.call(resource,method,data)[0]==403,'vínculo técnico não administra '+resource)
                ok(technician.call('perfil.php','PATCH',dict(perfis=['administrador']))[0]==422,'edição de perfil não modifica funções')
                ok(technician.call('auth/area.php','PATCH',dict(area='administrativa'))[0]==403,'técnico não eleva privilégio alterando visão')
                ok(technician.call('auth/area.php','PATCH',dict(area='root'))[0]==422,'visão desconhecida recusada')
                ok(technician.call('auth/area.php','PATCH',dict(area='tecnica'),csrf=False)[0]==403,'alternância exige CSRF')
                for action in [dict(papel='agricultor'),dict(papel='tecnico')]:
                    ok(owner.call(route,'PATCH',dict(id_usuario=tid,**action))[0]==200,'mudança de papel autorizada')
                member = next(m for m in owner.call(route)[1]['data'] if int(m['id_usuario'])==tid)
                ok(not int(member['tecnico_estado']) and not int(member['tecnico_parametros']),'retornar ao papel técnico não restaura concessões antigas')
                ok(technician.call(update,'PATCH',dict(status='ativo'))[0]==403,'concessão revogada vale na próxima requisição')
                ok(owner.call(route,'DELETE',dict(id_usuario=tid))[0]==200,'revogação do vínculo técnico')
                ok(technician.call(f'sensores.php?horta={g}')[0]==404,'revogação remove acesso sem novo login')
                ok(len(owner.call(f'registros.php?horta={g}')[1]['data'])==3,'revogação preserva registros técnicos e autoria')
                # Conta com todas as funções continua sujeita ao vínculo de cada horta.
                db("INSERT INTO usuario_horta (id_usuario,id_horta,papel) VALUES (?,?,'tecnico')",mid,g)
                ok(multi.call(f'hortas.php?id={g}','PATCH',dict(nome='Não autorizado'))[0]==403,'conta tripla não administra horta onde só é técnica')
                ok(multi.call('auth/area.php','PATCH',dict(area='administrativa'))[0]==200,'conta tripla pode alternar visão')
                ok(multi.call(update,'PATCH',dict(status='ativo'))[0]==403,'visão administrativa não amplia vínculo técnico')
                ok(multi.call(f'hortas.php?id={other}','PATCH',dict(nome='Horta própria'))[0]==200,'mesma conta mantém gestão em sua horta')
                ok(owner.call(f'sensores.php?horta={other}')[0]==404,'função administrador não acessa horta de outro usuário')
                dual,dual_id,_ = clients[('administrador','tecnico')]
                ok(dual.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==200,'visão técnica ativa antes da revogação da função')
                db("DELETE FROM usuario_perfil WHERE id_usuario=? AND perfil='tecnico'",dual_id)
                ok(dual.call('auth/me.php')[1]['data']['area']=='administrativa','servidor recalcula visão após revogar função')
                ok(dual.call('auth/area.php','PATCH',dict(area='tecnica'))[0]==403,'função revogada não permanece autorizada na sessão')
                db('DELETE FROM usuario_perfil WHERE id_usuario=?',dual_id)
                ok(dual.call('auth/me.php')[0]==403,'conta sem funções após alteração SQL indevida falha de forma fechada')
                db("INSERT INTO usuario_perfil(id_usuario,perfil) VALUES (?,'administrador')",dual_id)
                ok(multi.call('auth/logout.php','POST',{})[0]==200 and multi.call('auth/me.php')[0]==401,'logout invalida a sessão multifuncional')
            finally:
                server.terminate(); server.wait(timeout=10)
finally:
    for h in gardens:
        db('DELETE FROM horta_registro WHERE id_horta=?',h)
        db('DELETE FROM sensor WHERE id_horta=?',h)
        db('DELETE FROM usuario_horta WHERE id_horta=?',h)
        db('DELETE FROM horta WHERE id_horta=?',h)
    for uid in users: db('DELETE FROM usuario WHERE id_usuario=?',uid)
print(checks,'verificações HTTP de funções e permissões técnicas aprovadas.')
