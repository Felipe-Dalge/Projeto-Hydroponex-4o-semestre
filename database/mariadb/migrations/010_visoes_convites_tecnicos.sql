-- Schema 1.8.0 -> 1.9.0. Backup e manutenção antes da execução única.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE usuario ADD COLUMN ultima_area VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD CONSTRAINT ck_usuario_ultima_area CHECK (ultima_area IS NULL OR ultima_area IN ('administrativa','agricultor','tecnica'));
ALTER TABLE equipe_convite DROP CONSTRAINT ck_equipe_convite_papel,
 ADD CONSTRAINT ck_equipe_convite_papel CHECK (papel IN ('agricultor','tecnico'));
-- Vínculos técnicos anteriores já autorizavam essa visão; normaliza sem ampliar escopo.
INSERT INTO usuario_perfil(id_usuario,perfil)
 SELECT DISTINCT h.id_usuario,'tecnico' FROM usuario_horta h
 WHERE h.papel='tecnico' AND NOT EXISTS (SELECT 1 FROM usuario_perfil p WHERE p.id_usuario=h.id_usuario AND p.perfil='tecnico');
INSERT INTO schema_version(versao) VALUES ('1.9.0');
