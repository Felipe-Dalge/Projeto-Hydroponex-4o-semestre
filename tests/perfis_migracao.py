"""Migração oficial 1.7 -> 1.8 com dados antigos, em banco aleatório próprio.
HYDROPONEX_TEST_DB_PORT/USER/PASSWORD de servidor descartável; --legacy-schema SQL 1.7.
"""
import argparse
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile

if hasattr(sys.stdout,'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--executar',action='store_true')
parser.add_argument('--php',default='php')
parser.add_argument('--legacy-schema',type=Path,required=True)
args=parser.parse_args()
if not args.executar: parser.error('Confirme uso do servidor descartável com --executar.')
credentials = dict(port=int(os.environ['HYDROPONEX_TEST_DB_PORT']),user=os.environ['HYDROPONEX_TEST_DB_USER'],password=os.environ['HYDROPONEX_TEST_DB_PASSWORD'])
name='hx_profiles_'+secrets.token_hex(8)+'_tests'
bridge="""require 'scripts/lib/database_schema.php';$i=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);
$p=new PDO('mysql:host=127.0.0.1;port='.$i['port'].';charset=utf8mb4',$i['user'],$i['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
if($i['database'])$p->exec('USE `'.$i['database'].'`');$rows=[];
foreach(install_sql($i['sql']) as $sql){$s=$p->prepare($sql);$s->execute($i['params']);if($s->columnCount())$rows=$s->fetchAll();}
echo json_encode($rows,JSON_THROW_ON_ERROR);"""
def db(sql,*params,database=name):
    payload=dict(credentials,sql=sql,params=list(params),database=database)
    p=subprocess.run([args.php,'-r',bridge],cwd=ROOT,input=json.dumps(payload),capture_output=True,text=True,encoding='utf-8')
    if p.returncode: raise RuntimeError('Banco de migração recusou a operação; detalhes privados omitidos.')
    return json.loads(p.stdout)
checks=0
def ok(value,label):
    global checks
    assert value,label
    checks+=1;print('OK:',label,flush=True)
created=False
try:
    db(f'CREATE DATABASE {name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',database='');created=True
    db(args.legacy_schema.read_text(encoding='utf-8-sig'))
    ok(db("SELECT 1 FROM schema_version WHERE versao='1.7.0'") and not db("SELECT 1 FROM schema_version WHERE versao='1.8.0'"),'fixture histórica 1.7.0 confirmada')
    hashed=subprocess.check_output([args.php,'-r',"echo password_hash('Somente-fixture-descartavel-2026',PASSWORD_BCRYPT);"]).decode()
    for uid,profile in [(11,'administrador'),(12,'agricultor'),(13,'agricultor')]:
        db('INSERT INTO usuario(id_usuario,nome,email,senha_hash,ativo,perfil_entrada,auth_versao) VALUES (?,?,?,?,1,?,7)',uid,'Anterior '+str(uid),str(uid)+'@example.test',hashed,profile)
    db("INSERT INTO horta(id_horta,nome) VALUES (21,'Própria'),(22,'Gestão compartilhada'),(23,'Leitura')")
    db("INSERT INTO usuario_horta(id_usuario,id_horta,papel) VALUES (11,21,'proprietario'),(11,22,'proprietario'),(11,23,'proprietario'),(12,22,'gestor'),(13,23,'leitor')")
    before={table:db('SELECT * FROM '+table+' ORDER BY 1,2') for table in ['usuario','horta','usuario_horta']}
    with tempfile.TemporaryDirectory(prefix='hx-profiles-migration-') as temp:
        settings=dict(HYDROPONEX_DB_HOST='127.0.0.1',HYDROPONEX_DB_PORT=str(credentials['port']),HYDROPONEX_DB_NAME=name,HYDROPONEX_DB_USER=credentials['user'],HYDROPONEX_DB_PASSWORD=credentials['password'])
        def migrate(mode):
            payload=dict(mode=mode,settings=settings,source=str(ROOT),journal=str(Path(temp)/'journal.json'))
            p=subprocess.run([args.php,'scripts/update-database.php'],cwd=ROOT,input=json.dumps(payload),capture_output=True,text=True,encoding='utf-8')
            return json.loads(p.stdout)
        plan=migrate('inspect')
        ok(plan['success'] and [r['file'] for r in plan['migrations']]==['009_perfis_multifuncionais.sql','010_visoes_convites_tecnicos.sql'] and plan['target']=='1.9.0','cadeia oficial 009 e 010 pendente')
        ok(migrate('migrate')['success'],'migração oficial executada')
        for table,rows in before.items():
            after=db('SELECT * FROM '+table+' ORDER BY 1,2')
            ok(len(rows)==len(after) and all(all(new[k]==v for k,v in old.items()) for old,new in zip(rows,after)),'campos antigos, IDs e datas preservados: '+table)
        ok([r['senha_hash'] for r in db('SELECT senha_hash FROM usuario')]==[hashed]*3,'hashes das senhas intactos')
        ok(db('SELECT id_usuario,perfil FROM usuario_perfil ORDER BY id_usuario')==[dict(id_usuario=11,perfil='administrador'),dict(id_usuario=12,perfil='agricultor'),dict(id_usuario=13,perfil='agricultor')],'funções anteriores normalizadas sem promoção global por vínculo')
        ok(not db('SELECT 1 FROM usuario_horta WHERE tecnico_parametros<>0 OR tecnico_estado<>0'),'nenhuma concessão técnica criada na migração')
        # Executa as funções reais contra as identidades migradas, não cópia da regra no teste.
        php="""require 'public/php/config/auth.php';$i=json_decode(stream_get_contents(STDIN),true);$p=new PDO('mysql:host=127.0.0.1;port='.$i['port'].';dbname='.$i['database'],$i['user'],$i['password'],[PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);$out=[];
foreach($p->query('SELECT * FROM usuario ORDER BY id_usuario')->fetchAll() as $u){$u=account_load_profiles($p,$u);$s=$p->prepare('SELECT papel FROM usuario_horta WHERE id_usuario=?');$s->execute([$u['id_usuario']]);$out[]=['areas'=>account_areas($u,$s->fetchAll()),'criar'=>account_can_create_garden($u)];}echo json_encode($out);"""
        p=subprocess.run([args.php,'-r',php],cwd=ROOT,input=json.dumps(dict(credentials,database=name)),capture_output=True,text=True,encoding='utf-8')
        assert p.returncode==0
        access=json.loads(p.stdout)
        ok(access==[dict(areas=['administrativa','agricultor'],criar=True),dict(areas=['administrativa','agricultor'],criar=False),dict(areas=['agricultor'],criar=False)],'áreas multifuncionais anteriores preservadas sem conceder criação de horta ao gestor')
        ok(migrate('migrate')['success'] and db('SELECT COUNT(*) AS n FROM usuario_perfil')[0]['n']==3,'reexecução sem duplicar funções ou alterar identidades')
        db("INSERT INTO usuario(nome,email,perfil_entrada) VALUES ('Legado','legacy@example.test','tecnico')")
        ok(db("SELECT perfil FROM usuario_perfil p JOIN usuario u ON u.id_usuario=p.id_usuario WHERE u.email='legacy@example.test'")==[dict(perfil='tecnico')],'trigger preserva INSERT legado e função inicial técnica')
        ok(migrate('validate')['success'],'esquema atualizado validado pelo componente oficial')
        db('DELETE FROM usuario_perfil WHERE id_usuario=13')
        ok(not migrate('validate')['success'],'diagnóstico recusa conta sem função após manutenção SQL indevida')
        db("INSERT INTO usuario_perfil(id_usuario,perfil) VALUES (13,'agricultor')")
        ok(migrate('validate')['success'],'restaurar associação válida recupera a integridade')
        # Base 1.8 com técnico derivado de vínculo, situação permitida na etapa anterior.
        legacy18=name.replace('_tests','_technical_tests')
        legacyCreated=False
        try:
            db('CREATE DATABASE '+legacy18+' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',database='')
            legacyCreated=True
            db(args.legacy_schema.read_text(encoding='utf-8-sig'),database=legacy18)
            db((ROOT/'database/mariadb/migrations/009_perfis_multifuncionais.sql').read_text(encoding='utf-8'),database=legacy18)
            db("INSERT INTO usuario(id_usuario,nome,email,perfil_entrada) VALUES (51,'Técnico legado','old-tech@example.test','agricultor')",database=legacy18)
            db("INSERT INTO horta(id_horta,nome) VALUES (61,'Escopo autorizado')",database=legacy18)
            db("INSERT INTO usuario_horta(id_usuario,id_horta,papel,tecnico_parametros) VALUES (51,61,'tecnico',1)",database=legacy18)
            original=db('SELECT * FROM usuario WHERE id_usuario=51',database=legacy18)[0]
            settings['HYDROPONEX_DB_NAME']=legacy18
            plan=migrate('inspect')
            ok(plan['success'] and len(plan['migrations'])==1 and plan['migrations'][0]['file']=='010_visoes_convites_tecnicos.sql','base 1.8 solicita somente migração 010')
            ok(migrate('migrate')['success'],'migração 010 oficial executada')
            after=db('SELECT * FROM usuario WHERE id_usuario=51',database=legacy18)[0]
            ok(all(after[key]==value for key,value in original.items()) and after['ultima_area'] is None,'preferência inicia nula e dados anteriores são preservados')
            ok([r['perfil'] for r in db('SELECT perfil FROM usuario_perfil WHERE id_usuario=51 ORDER BY perfil',database=legacy18)]==['agricultor','tecnico'],'função técnica normalizada somente para vínculo técnico anterior')
            ok(db('SELECT papel,tecnico_parametros,tecnico_estado,id_horta FROM usuario_horta WHERE id_usuario=51',database=legacy18)==[dict(papel='tecnico',tecnico_parametros=1,tecnico_estado=0,id_horta=61)],'escopo e concessões antigas intactos após 010')
        finally:
            assert legacy18.startswith('hx_profiles_') and legacy18.endswith('_tests')
            if legacyCreated:db('DROP DATABASE '+legacy18,database='')
finally:
    if created:
        assert name.startswith('hx_profiles_') and name.endswith('_tests')
        db('DROP DATABASE '+name,database='')
print(checks,'verificações de migração de funções aprovadas.')
