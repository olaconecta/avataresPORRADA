# Backend sem medo (pra quem é UX e não manja de backend)

Boa notícia: **o jogo já funciona sem backend**. Progresso, vitórias e personagens usados ficam no `localStorage` do navegador via `src/storage.js`. Quando você quiser ranking online, troca só esse arquivo — o resto do jogo não muda.

## 1. O que já existe hoje

`src/storage.js` tem 4 funções: `loadProfile()`, `saveProfile()`, `recordMatch()`. Elas usam `localStorage`, navegador local. Zero servidor, zero custo, zero senha.

## 2. Quando quiser nuvem: Supabase em 5 passos (sem escrever servidor)

1. Crie conta em `supabase.com` → **New project** (nome: `avatares-porrada`, região: São Paulo ou a mais perto).
2. No painel, abra **SQL Editor** e rode:

```sql
create table profiles (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  wins int not null default 0,
  losses int not null default 0,
  best_stage int not null default 0,
  characters text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "leitura publica do ranking"
  on profiles for select to anon using (true);

create policy "usuario edita seu proprio perfil"
  on profiles for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
```

3. Em **Authentication → Providers**, habilite **Anonymous Sign-Ins**. Assim o jogador entra sem tela de login.
4. Em **Project Settings → API**, copie a **Project URL** e a chave **anon/public**. Coloque num arquivo `.env` na raiz do projeto:

```
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-publica-aqui
```

(Chave `anon` é pública por design; a RLS acima protege os dados. Nunca use a chave `service_role` no front.)

5. Instale o cliente: `npm install @supabase/supabase-js`.

## 3. O que trocar no código

Só `src/storage.js`. Exemplo de implementação cloud:

```js
import { createClient } from '@supabase/supabase-js';

const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

export async function loadProfile() {
  await db.auth.signInAnonymously();
  const { data: { user } } = await db.auth.getUser();
  let { data } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!data) {
    ({ data } = await db.from('profiles')
      .insert({ id: user.id, nickname: 'AVATAR' })
      .select().single());
  }
  return data;
}

export async function saveProfile(p) {
  await db.from('profiles').update({
    wins: p.wins, losses: p.losses, best_stage: p.bestStage,
    characters: p.characters, updated_at: new Date(),
  }).eq('id', p.id);
  return p;
}
```

`recordMatch()` continua igual, só vira `async`. Se algo falhar, mantenha o fallback para `localStorage` — o jogador nunca fica sem jogo por causa de API.

## 4. Depois, bem depois (online de verdade)

- Versus online: sala + netcode determinístico (a lógica pura em `src/combat.js` já está separada pra isso).
- Use Supabase Realtime só para salas e sync de estado leve; combate em si precisa de ticks determinísticos, não de chamada HTTP por golpe.
- 72 deuses simultâneos ("Cada um por sí") é o último estágio — não entre nisso antes do roster e do Versus local estarem bons.

## Regra de ouro

Se você não sabe backend, **não comece por backend**. Comece pelo que o jogador vê e sente. O backend entra quando houver algo pra salvar que o navegador sozinho não resolve — e aí são só 4 funções.
