# Configuração de contas e sincronização

A integração usa Supabase Auth com Google e uma linha JSON por usuário. O site continua funcionando sem autenticação; nesse caso, o progresso permanece no navegador.

## 1. Criar a tabela

No SQL Editor do projeto Supabase, execute:

```sql
create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "Users can manage their own study data"
on public.user_data
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

A política RLS é obrigatória: ela restringe leitura e gravação ao usuário autenticado dono da linha.

## 2. Configurar Google Auth

No Supabase, habilite Google em **Authentication > Providers > Google** e configure as credenciais OAuth do Google. Em **Authentication > URL Configuration**, defina o endereço publicado do site como Site URL e permita esse endereço em Redirect URLs. Para desenvolvimento, adicione também o endereço local usado, por exemplo `http://localhost:8000/**`.

Cadastre no Google o callback OAuth exibido na configuração do provedor Google do Supabase. O fluxo de login retorna para a página atual do site.

### Desenvolvimento no GitHub Codespaces

Sirva o projeto em uma porta encaminhada pelo Codespaces. Por exemplo, na raiz
do repositório:

```sh
python3 -m http.server 3000 --bind 0.0.0.0
```

Na aba **Ports** do VS Code, encaminhe a porta `3000` e abra o endereço HTTPS
mostrado ali, normalmente `https://<codespace>-3000.app.github.dev`. Não abra
`http://localhost:3000` no navegador externo: nesse contexto, `localhost`
aponta para o computador do navegador, não para o Codespace.

Adicione o endereço encaminhado em **Authentication > URL Configuration >
Redirect URLs** no Supabase, por exemplo:
`https://<codespace>-3000.app.github.dev/**`. Inicie o login a partir desse
mesmo endereço. O URI de callback cadastrado no Google continua sendo o callback
do Supabase; não o substitua pelo endereço do Codespace.

## 3. Conectar o site

Copie `.env.example` para `.env` e preencha os valores de **Project Settings > API**:

```dotenv
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_PUBLISHABLE_KEY=SUA_CHAVE_PUBLICAVEL
```

Gere a configuração local antes de servir o site:

```sh
node scripts/generate-supabase-config.js
```

O script lê `.env` (ou variáveis de ambiente do processo) e gera `supabase-config.js`, que é ignorado pelo Git. Em deploy, configure as mesmas variáveis no ambiente de build e execute o script como etapa de build.

A chave publishable/anon é pública por definição e será visível no navegador; ela não concede acesso administrativo. **Nunca use `service_role`, `sb_secret_` ou segredo OAuth no frontend.** O gerador rejeita chaves secret/service-role. A segurança dos dados depende da política RLS acima. Para qualquer segredo real, use um backend.

Sirva o projeto por HTTP local ou HTTPS; o fluxo OAuth não funciona abrindo `index.html` como arquivo `file://`.

## Sincronização

No primeiro login, o progresso local é enviado para a conta. Se a conta já tiver dados, os registros locais e remotos são mesclados, com preferência pelos valores deste navegador quando o mesmo campo divergir. Depois, as gravações do app são sincronizadas automaticamente. Tema e filtros continuam locais. Ao sair, os dados permanecem no dispositivo; entrar com outra conta não mistura o progresso da conta anterior.
