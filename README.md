# GkChat Community

**Community YouTube Live Chat Viewer**

O GkChat Community é um projeto independente de visualização e acompanhamento de transmissões ao vivo do YouTube, desenvolvido com foco em personalização, organização e extensibilidade.

## Objetivos

- Exibir mensagens do YouTube Live Chat.
- Apresentar nomes e fotos dos participantes.
- Suportar Super Chats e Super Stickers.
- Oferecer uma interface personalizável.
- Permitir futuras extensões por plugins.
- Facilitar a instalação e utilização pela comunidade.

## Tecnologias previstas

- HTML, CSS e JavaScript.
- Node.js.
- Express.
- YouTube Data API v3.
- OAuth 2.0 com PKCE.

## Segurança

O projeto adotará boas práticas de segurança:

- PKCE com SHA-256 (`S256`).
- Proteção de tokens e credenciais.
- Validação de solicitações de autenticação.
- SHA-256 para verificação de integridade quando aplicável.
- Nenhuma credencial privada deverá ser publicada no repositório.

## Arquitetura atual

- `server.js` — inicialização HTTP.
- `src/config/env.js` — configuração e validação das variáveis de ambiente.
- `src/app.js` — composição do Express e arquivos estáticos.
- `src/routes/` — health, OAuth, YouTube e leitura do live chat.
- `src/services/` — OAuth Google, armazenamento SQLite e serviços YouTube.
- `src/middleware/` — autenticação, logs, origem de requisições e erros.
- `src/logger.js` — logs estruturados em JSON.
- `public/` — interface web existente.
- `tests/` — testes nativos do Node.js com integrações externas simuladas.

As rotas protegidas usam o escopo somente leitura do YouTube. O painel oferece
conexão e desconexão da conta; a seleção de transmissão e a renderização das
mensagens no chat visual ainda não estão integradas à interface.

## Execução e testes

Requer Node.js 22 ou superior. Consulte [docs/INSTALLATION.md](./docs/INSTALLATION.md)
para configurar o ambiente e OAuth. Inicie com `npm start` ou `node server.js`;
execute os testes com `npm test`. Sem credenciais OAuth, o servidor mantém a
interface e `/health` disponíveis, mas deixa as rotas Google indisponíveis.

O workflow de CI executa testes e verificações em pushes e pull requests para
`main`; ele não publica nem implanta o projeto.

## Status

**Em desenvolvimento.**

Este projeto é independente da edição pessoal gkwvxYT-Chat.

## Contribuições

O envio de sugestões, propostas ou contribuições não concede automaticamente direitos de propriedade intelectual sobre o GkChat Community.

A incorporação de contribuições ao projeto dependerá de análise e autorização do titular.

Nenhuma contribuição poderá ser utilizada em desacordo com os direitos autorais, as condições de licenciamento ou as regras estabelecidas pelo titular.

## Repositório

https://github.com/gkwvx-cmd/GkChat-Community

---

## 🔒 Propriedade intelectual e direitos autorais

O GkChat Community é um software proprietário, de titularidade
individual de @gkwvx-cmd, pessoa física.

Copyright © 2026 @gkwvx-cmd. Todos os direitos reservados.

O acesso público ao repositório não concede autorização automática
para copiar, modificar, comercializar, sublicenciar ou redistribuir
o software.

Qualquer utilização que dependa de autorização deverá ser previamente
aprovada por escrito pelo titular, respeitados os direitos de terceiros
e as licenças aplicáveis às dependências utilizadas.

O projeto não é um produto oficial do YouTube ou do Google.

Consulte os documentos LICENSE e COPYRIGHT.md para obter informações
sobre a propriedade intelectual e as condições de utilização.
