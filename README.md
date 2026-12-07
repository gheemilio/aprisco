# Aprisco · Gestão pastoral da igreja local

Rol de membros, frequência, pequenos grupos, ministérios, formação de líderes,
tesouraria e agenda pastoral, no ritmo do ano cristão.

Nasceu como artefato do Claude (`original/index.html`, guardado como referência)
e está sendo transformado num app independente, que roda fora do Claude.

## Como rodar

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # gera o build e roda o teste de fumaça no navegador
```

Fora do Claude, o app usa o **Supabase** (login por link no e-mail). Para testar sem login,
abra com `?local` no endereço: os dados ficam só no navegador.

Testes: `npm test` (adaptador + todas as telas no navegador) e `npm run test:banco`
(regras de acesso do `supabase/esquema.sql` num PostgreSQL local na porta 5499).

Configuração do Supabase, do e-mail e da Vercel: [docs/INSTALACAO.md](docs/INSTALACAO.md).

## Organização

| Caminho | O que é |
|---|---|
| `index.html` | Estrutura da página e ícones |
| `src/styles.css` | Visual |
| `src/app.js` | Telas, formulários e regras (rol, frequência, PGs, financeiro…) |
| `src/plataforma.js` | **Único ponto** que fala com banco, usuário e downloads |
| `src/dados/supabase.js` | Banco no Supabase, com a mesma interface |
| `src/config.js` | Endereço do Supabase e chave pública |
| `supabase/esquema.sql` | Tabelas e regras de acesso (colar no SQL Editor) |
| `src/dados/local.js` | Banco local no navegador, com a mesma interface do banco na nuvem |
| `src/util/id.js` | Geração de identificadores |
| `public/` | Manifesto, service worker (`sw.js`) e ícones do app instalável |
| `scripts/icones.mjs` | Gera os ícones a partir do desenho (porta em arco) |
| `tests/fumaca.e2e.mjs` | Abre o app, carrega exemplos e percorre todas as telas |

## Plano de migração

1. ✅ Organizar o projeto (Vite, Git, teste de fumaça)
2. ✅ Banco de dados próprio (Supabase), atrás de `src/plataforma.js`
3. ✅ Login por código e tela de equipe (convites, papéis, remoção)
4. ✅ Publicação (Vercel) e app instalável no celular (PWA)
5. Testes e ajustes finais
