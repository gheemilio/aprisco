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

Fora do Claude, e enquanto a etapa 2 não estiver pronta, o app roda em **modo local**:
os dados ficam só no navegador (localStorage).

## Organização

| Caminho | O que é |
|---|---|
| `index.html` | Estrutura da página e ícones |
| `src/styles.css` | Visual |
| `src/app.js` | Telas, formulários e regras (rol, frequência, PGs, financeiro…) |
| `src/plataforma.js` | **Único ponto** que fala com banco, usuário e downloads |
| `src/dados/local.js` | Banco local no navegador, com a mesma interface do banco na nuvem |
| `src/util/id.js` | Geração de identificadores |
| `tests/fumaca.e2e.mjs` | Abre o app, carrega exemplos e percorre todas as telas |

## Plano de migração

1. ✅ Organizar o projeto (Vite, Git, teste de fumaça)
2. Banco de dados próprio (Supabase), atrás de `src/plataforma.js`
3. Login e níveis de acesso (dono, editor, colaborador) e anotações sigilosas
4. Publicação (Vercel) e app instalável no celular (PWA)
5. Testes e ajustes finais
