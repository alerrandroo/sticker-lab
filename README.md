# Sticker Lab — projeto inicial para Netlify

Este pacote contém a estrutura inicial do Sticker Lab: página responsiva, prévia local de vídeo/áudio, autenticação Supabase, limite grátis por conta, resgate de código VIP e painel ADM com geração de códigos.

## O que já está preparado

- Site estático compatível com Netlify.
- Rota `/admin`.
- Login/cadastro pelo Supabase Auth.
- E-mail administrador autorizado no backend: `nandoreis787@gmail.com`.
- Geração de códigos VIP (7, 15, 30, 90, 365 dias ou permanente).
- Quantidade de códigos e usos por código configuráveis.
- Resgate de código validado no servidor e aplicado ao perfil.
- Plano grátis: uma criação por conta, até 15 segundos.
- Plano VIP: até 20 segundos.

## Importante sobre a figurinha com áudio

Esta é a primeira etapa funcional da plataforma, não uma cópia pronta do FigSom. O editor permite carregar e pré-visualizar vídeo e áudio localmente. A conversão final para o formato específico de figurinha com áudio e a importação direta no WhatsApp ainda precisam de uma implementação própria e testes em Android/iPhone. Um MP4 com áudio ou um GIF comum não deve ser apresentado como se já fosse essa figurinha. A UI avisa isso ao usuário.

A contagem da criação grátis também ainda não é consumida, pois só deve ser marcada quando o conversor real estiver concluído e a exportação for bem-sucedida.

## 1. Criar o projeto Supabase

1. Acesse https://supabase.com e crie um projeto.
2. No painel Supabase, abra **SQL Editor**.
3. Cole e execute todo o conteúdo de `supabase/schema.sql`.
4. Em **Project Settings → API**, copie:
   - Project URL
   - anon/public key
   - service_role key (esta última é secreta; nunca coloque no HTML ou no JavaScript público).

## 2. Configurar o site

Crie um arquivo `config.js` na raiz, baseado em `config.example.js`, e coloque nele a URL e a chave anon/public do Supabase. O arquivo `config.js` não deve conter a service_role key.

Exemplo:
```js
window.STICKERLAB_SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
window.STICKERLAB_SUPABASE_ANON_KEY = "SUA_CHAVE_ANON";
```

Inclua `<script src="/config.js"></script>` antes do script `app.js` em `index.html` e antes de `admin.js` em `admin.html`.

## 3. Criar o administrador

1. Publique o site primeiro.
2. Abra o site e crie uma conta usando exatamente `nandoreis787@gmail.com`.
3. Confirme o e-mail, se a confirmação estiver habilitada.
4. Entre em `/admin` com esse e-mail.
5. A autorização administrativa é conferida novamente no backend. Não basta esconder a página.

Não compartilhe sua senha com ninguém. Ative confirmação de e-mail no Supabase.

## 4. Configurar variáveis da Netlify

Na Netlify, abra **Site configuration → Environment variables** e adicione:

- `SUPABASE_URL` = Project URL
- `SUPABASE_SERVICE_ROLE_KEY` = service_role key
- `SUPABASE_ANON_KEY` = anon/public key

Essas variáveis são usadas apenas pelas Netlify Functions no servidor. Nunca exponha a service_role key no navegador.

## 5. Publicar na Netlify

1. Extraia o ZIP.
2. Crie um site em https://app.netlify.com.
3. Você pode conectar um repositório Git ou usar o deploy manual/drag-and-drop do conteúdo da pasta.
4. Para as funções de backend, o método recomendado é conectar um repositório Git ao Netlify (ou usar Netlify CLI). O deploy manual de arquivos estáticos pode não publicar as Functions corretamente.
5. Configure as variáveis de ambiente e faça um novo deploy.

Este projeto usa `@supabase/supabase-js` nas Netlify Functions. O arquivo `package.json` instala a dependência durante o build.

## 6. Teste

- Crie uma conta comum e entre.
- Abra `/admin` com a conta administradora.
- Gere um código VIP de teste.
- Abra o site em outra conta, entre e resgate o código.
- Confira o perfil e a duração VIP no Supabase.

## Limitações e próximos passos técnicos

- Integrar o conversor real de vídeo + áudio no formato aceito pelo fluxo de figurinhas com áudio do WhatsApp.
- Finalizar a importação/compartilhamento para WhatsApp em Android e iOS.
- Consumir a criação grátis somente após exportação bem-sucedida.
- Adicionar recuperação de senha e gestão de usuários no painel.
- Adicionar rate limiting, logs e política de retenção/remoção de arquivos enviados.

## Segurança

O painel ADM valida o e-mail no backend; a tabela de códigos não pode ser lida pelo navegador; a service_role key fica somente nas variáveis privadas da Netlify. Para produção, também configure limites de requisição e monitoramento.
