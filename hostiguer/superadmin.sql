-- Superadmin (executar no MySQL da Hostinger)
ALTER TABLE usuario
  ADD COLUMN superadmin TINYINT(1) NOT NULL DEFAULT 0 AFTER senha_hash;

-- Defina o seu usuário como superadmin (troque o e-mail)
UPDATE usuario SET superadmin = 1 WHERE email = 'SEU_EMAIL_AQUI@dominio.com';

-- Opcional: conferir
SELECT id, nome, email, superadmin FROM usuario WHERE superadmin = 1;
