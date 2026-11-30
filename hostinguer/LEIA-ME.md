# Publicação do Infinity Code na Hostinger

O fluxo gerenciado de Node.js da Hostinger exige um plano Business ou Cloud; em VPS, a configuração é manual. Consulte o [guia oficial de implantação de apps Node.js](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) para ver as opções atuais do hPanel.

Esta pasta contém uma cópia preparada para publicar o frontend e a API juntos como um único app Node.js. A API também entrega a interface React e encaminha as rotas da aplicação; assim, a interface usa o mesmo domínio da API.

## 1. Criar o banco

No hPanel, crie um banco MySQL e um usuário com acesso a ele. Anote o host, o nome completo do banco, o usuário e a senha mostrados pela Hostinger. Em phpMyAdmin, selecione esse banco e importe `onboarding_mysql.sql`.

## 2. Publicar o app

No hPanel, crie um site do tipo **Web App / Node.js** e envie o ZIP no passo **Upload your files** (ou conecte um repositório Git). Não extraia o ZIP manualmente em `public_html`: essa pasta não inicia o servidor Node deste projeto. Use:

- Node.js 22
- Gerenciador: npm
- Diretório raiz: a raiz desta pasta (`hostinguer` no repositório original)
- Comando de build: `npm run build`
- Arquivo de entrada, se solicitado: `apps/backend/dist/server.js`
- Diretório de saída: deixe vazio

O projeto inclui `npm start`, que inicia a API. Se o painel solicitar um comando de inicialização em vez do arquivo de entrada, use `npm start`.

## 3. Configurar variáveis de ambiente

Cadastre no painel as variáveis necessárias listadas em `.env.hostinger.example`. Não envie um arquivo `.env` com senhas junto com o site. Use os valores do banco criados no hPanel; o host do MySQL pode não ser `localhost`.

Defina `JWT_SECRET` com um valor aleatório longo e exclusivo. `GEMINI_API_KEY` habilita os recursos de IA. As variáveis `SMTP_*` habilitam convites e recuperação de senha por e-mail. `FRONTEND_URL` deve ser o domínio HTTPS publicado. O app lê a porta de `PORT`, fornecida pelo ambiente da Hostinger.

O arquivo `apps/frontend/.env.production` deixa `VITE_API_URL` vazio para o frontend chamar a API no mesmo domínio. Se futuramente separar a API em outro domínio, atualize essa variável com a URL pública da API antes do build.

## 4. Verificar

Depois do deploy, abra `https://SEU-DOMINIO/api/health`. A resposta esperada contém `"status":"ok"`. Em seguida, abra a página inicial e confira o login e as chamadas à API.

Se o deploy aparece como concluído, mas o domínio retorna 403, confira em **Deployments** se a implantação mais recente está ativa. A Hostinger informa que, após redeploy, o `.htaccess` de `public_html` deve encaminhar as requisições para a pasta `nodejs`; faça um novo deploy pelo painel para regenerar esse arquivo antes de editá-lo manualmente.

Não execute `npm run db:seed` em produção: ele cria usuários e dados de demonstração com credenciais conhecidas. O schema importado já contém as tabelas principais; o servidor cria as tabelas auxiliares de avaliações e notificações ao iniciar.

## Conteúdo

- `apps/frontend`: interface React/Vite, incluindo os recursos públicos usados pelo app.
- `apps/backend`: API Express, acesso MySQL e inicialização de produção.
- `onboarding_mysql.sql`: tabelas iniciais para importar no banco selecionado no phpMyAdmin.
- `package.json` e `package-lock.json`: workspaces e comandos de instalação, build e inicialização.
- `.env.hostinger.example`: referência das variáveis; configure os valores reais no painel.
