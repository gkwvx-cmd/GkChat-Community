# Arquitetura

## Caminho de inicialização

`server.js` carrega `.env`, valida o ambiente em `src/config/env.js` e cria a aplicação Express em `src/app.js`. Sem configuração OAuth, a interface estática e `/health` continuam disponíveis; as rotas protegidas não autenticam usuários. Em produção, configurações OAuth incompletas impedem a inicialização.

## Módulos

- `src/routes/`: health, OAuth, YouTube e live chat.
- `src/controllers/auth.controller.js`: início, callback, status e logout OAuth.
- `src/services/google-auth.service.js`: clientes Google, PKCE e renovação de tokens.
- `src/services/token.service.js`: cifragem e persistência de tokens.
- `src/services/database.service.js`: SQLite para sessão e tokens cifrados.
- `src/services/youtube.service.js`: canal e transmissões.
- `src/services/live-chat.service.js`: leitura paginada, polling informado pela API e deduplicação limitada.
- `src/middleware/`: autenticação, same-origin, logs e tratamento de erros.
- `public/`: interface estática, tema existente e estado da autenticação.

## Rotas de integração

- `GET /health`
- `GET /api/auth/google`, `GET /api/auth/google/callback`
- `GET /api/auth/status`, `POST /api/auth/logout`
- `GET /api/youtube/channel`, `GET /api/youtube/streams`
- `GET /api/youtube/streams/:streamId`
- `GET /api/chat/:liveChatId/messages?pageToken=...`

As rotas de dados exigem sessão autenticada e renovam o access token quando houver refresh token. As mensagens são deduplicadas em cache limitado por processo; o cliente deve consultar novamente após `pollingIntervalMillis`.

A versão do pacote é `2.10.0`. O payload de `/health` conserva intencionalmente `version: "1.0.0"` para compatibilidade com clientes existentes.

## Persistência e fronteiras

O Express session store persiste metadados de sessão no SQLite. Credenciais OAuth são cifradas em uma tabela separada com AES-256-GCM e não são copiadas para o objeto de sessão. Chamadas Google ocorrem nos serviços; testes injetam doubles para não acessar rede ou contas.
