# Studia — Aplicativo acadêmico pessoal

Aplicativo web pessoal, privado e em português para organizar toda a graduação em um só lugar: períodos, disciplinas, frequência, notas, calendário, cronograma, biblioteca e caderno digital, central de estudos com simulados, chat com assistente local, desempenho, horas complementares, metas, ferramentas de concentração e backup.

**Nome:** Studia · **Repositório sugerido:** `studia` · **URL prevista:** https://emariah704-cmd.github.io/studia/

## O que é — e o que não é

- É um app **estático** (HTML + CSS + JavaScript), sem servidor.
- Os dados ficam **só neste aparelho**: dados estruturados em `localStorage` e arquivos em `IndexedDB`.
- **Não há** cadastro/login com servidor, recuperação de senha, sincronização automática entre aparelhos, notificações push nem IA externa nesta versão. Isso está explicado dentro do app, em Configurações → Sobre/Segurança.
- O **assistente é local**: responde a partir dos seus textos e materiais salvos, com modelos e resumo extrativo. Ele avisa quando não encontra a informação e nunca inventa conteúdo dos seus materiais. Há um campo em Configurações para configurar uma API no futuro — nunca cole uma chave no repositório.
- Sincronização entre aparelhos = **exportar o backup JSON em um aparelho e importar no outro** (Configurações → Exportar/Importar).

## Como publicar no GitHub Pages (1 vez)

1. No GitHub, crie um repositório **público** chamado `studia`.
2. Envie todos os arquivos desta pasta (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `README.md`) — não envie a pasta compactada, envie os arquivos.
3. Em **Settings → Pages**, escolha deploy a partir da branch `main`, pasta `/ (root)`.
4. Aguarde alguns minutos e abra https://SEU-USUARIO.github.io/studia/
5. No iPhone, abra o link no Safari → Compartilhar → **Adicionar à Tela de Início** para usar como app.

**Nunca envie** para o repositório: backups JSON, arquivos pessoais, certificados, chaves de API ou senhas. O código é público; seus dados ficam só no seu aparelho.

## Primeiro uso

1. Abra o app e complete a configuração inicial (nome, curso, instituição, período atual). Começa vazio — nenhum dado fictício.
2. Cadastre disciplinas com dias e horários (ex.: `segunda 08:00-10:00; quarta 08:00-10:00`).
3. Registre frequência, avaliações, tarefas e materiais. Use **Exportar backup** regularmente.

## Arquivos

- `index.html` — todas as telas (SPA)
- `styles.css` — identidade visual (creme #F4EBDD, lilás #B9A0D8, roxo #8062A5, lavanda #E5D9F0; temas claro/escuro)
- `app.js` — toda a lógica, cálculos e persistência local
- `manifest.json` / `sw.js` — PWA instalável e cache offline do app
- `BUILD_REPORT.md` — o que foi realmente implementado, testado e os limites honestos

## Privacidade

Sem rastreadores, sem envio de dados para servidores. Apagar os dados do navegador apaga os dados do app — por isso o backup é importante.
