# hacka-beyondagents

Repositório dedicado ao projeto Hacka BeyondAgents.

Aplicação Next.js (App Router, TypeScript, Tailwind) com Supabase para banco
de dados, autenticação e storage.

## Pré-requisitos

- Node.js 20+
- pnpm 9+
- Conta Supabase com o projeto `hacka-beyondagents`

## Configuração

1. Copie `.env.example` para `.env.local` e preencha com as credenciais do
   projeto Supabase (URL e publishable key — obtenha em **Project Settings →
   API** no dashboard do Supabase).
2. Instale as dependências:

   ```bash
   pnpm install
   ```

3. Rode o servidor de desenvolvimento:

   ```bash
   pnpm dev
   ```

   Abra [http://localhost:3000](http://localhost:3000).

## Uso do cliente Supabase

- **Client Components** — `import { createClient } from "@/lib/supabase/client"`
- **Server Components / Route Handlers / Server Actions** —
  `import { createClient } from "@/lib/supabase/server"` (função `async`)
- Sessões são automaticamente atualizadas pelo middleware em
  [src/middleware.ts](src/middleware.ts).

## Recursos

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [@supabase/ssr](https://supabase.com/docs/guides/auth/server-side/nextjs)
