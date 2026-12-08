-- Schema 1.7.0 -> 1.8.0. Backup e manutenção obrigatórios; executar uma vez.
-- Não altera identificadores, hashes, perfil de entrada nem vínculos existentes.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE usuario
 DROP CONSTRAINT ck_usuario_perfil_entrada,
 ADD CONSTRAINT ck_usuario_perfil_entrada CHECK (perfil_entrada IN ('administrador','agricultor','tecnico'));

CREATE TABLE perfil_funcional (
    codigo VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    CONSTRAINT ck_perfil_funcional CHECK (codigo IN ('administrador','agricultor','tecnico'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO perfil_funcional (codigo) VALUES ('administrador'),('agricultor'),('tecnico');

CREATE TABLE usuario_perfil (
    id_usuario INT UNSIGNED NOT NULL,
    perfil VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (id_usuario,perfil),
    INDEX ix_usuario_perfil_funcao (perfil,id_usuario),
    CONSTRAINT fk_usuario_perfil_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_usuario_perfil_funcao FOREIGN KEY (perfil) REFERENCES perfil_funcional(codigo) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO usuario_perfil (id_usuario,perfil) SELECT id_usuario,perfil_entrada FROM usuario;
-- Uma instrução, sem DELIMITER: compatível com o executor SQL oficial e phpMyAdmin.
-- Mantém INSERTs legados e seeds com uma função inicial na mesma transação.
CREATE TRIGGER tr_usuario_perfil_inicial AFTER INSERT ON usuario
 FOR EACH ROW INSERT INTO usuario_perfil (id_usuario,perfil) VALUES (NEW.id_usuario,NEW.perfil_entrada);

ALTER TABLE usuario_horta
 DROP CONSTRAINT ck_usuario_horta_papel,
 ADD CONSTRAINT ck_usuario_horta_papel CHECK (papel IN ('proprietario','gestor','agricultor','leitor','tecnico')),
 ADD COLUMN tecnico_parametros BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN tecnico_estado BOOLEAN NOT NULL DEFAULT FALSE,
 ADD CONSTRAINT ck_uh_tecnico_parametros CHECK (tecnico_parametros IN (0,1)),
 ADD CONSTRAINT ck_uh_tecnico_estado CHECK (tecnico_estado IN (0,1));
ALTER TABLE horta_convite
 DROP CONSTRAINT ck_convite_papel,
 ADD CONSTRAINT ck_convite_papel CHECK (papel IN ('gestor','agricultor','leitor','tecnico'));
ALTER TABLE horta_registro
 DROP CONSTRAINT ck_registro_tipo,
 ADD CONSTRAINT ck_registro_tipo CHECK (tipo IN ('observacao','intervencao','inspecao','manutencao','calibracao')),
 ADD COLUMN id_sensor INT UNSIGNED NULL,
 ADD INDEX ix_registro_sensor_horta (id_sensor,id_horta),
 ADD CONSTRAINT fk_registro_sensor_horta FOREIGN KEY (id_sensor,id_horta) REFERENCES sensor(id_sensor,id_horta) ON DELETE RESTRICT ON UPDATE RESTRICT;
INSERT INTO schema_version (versao) VALUES ('1.8.0');
