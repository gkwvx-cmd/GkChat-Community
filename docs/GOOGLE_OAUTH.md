# Configuração do Google OAuth

O fluxo usa Authorization Code, `state` aleatório vinculado à sessão e PKCE `S256`. O segredo do cliente e os tokens permanecem no servidor. A aplicação solicita exclusivamente `https://www.googleapis.com/auth/youtube.readonly`, necessário para ler o canal, transmissões e live chats autenticados.

O escopo somente leitura consta entre os escopos aceitos pela documentação oficial para [`channels.list`](https://developers.google.com/youtube/data/reference/rest/v3/channels/list#authorization-scopes), [`liveBroadcasts.list`](https://developers.google.com/youtube/data/reference/rest/v3/liveBroadcasts/list#authorization-scopes) e [`liveChatMessages.list`](https://developers.google.com/youtube/data/reference/rest/v3/liveChatMessages/list#authorization-scopes).

## Google Cloud Console

1. Crie ou selecione um projeto de sua propriedade no Google Cloud Console.
2. Ative **YouTube Data API v3** para o projeto.
3. Configure a tela de consentimento OAuth, incluindo audiência e dados de contato exigidos pelo Google. Em modo de teste, adicione a conta que fará a autorização como usuária de teste.
4. Crie uma credencial OAuth do tipo **Web application**.
5. Configure a URI de redirecionamento autorizada com a origem escolhida para `APP_URL` e o caminho `/api/auth/google/callback`. O valor deve corresponder exatamente a `GOOGLE_REDIRECT_URI`; o Google exige correspondência exata.
6. Copie o identificador e o segredo dessa credencial somente para o arquivo `.env` local ou para o gerenciador de segredos do ambiente de execução.

Não há URL pública presumida neste documento. Escolha e controle a origem do seu ambiente e cadastre seu callback correspondente no Console.

## Variáveis de ambiente

- `APP_URL`: origem HTTPS em produção; HTTP somente para `localhost`, `127.0.0.1` ou `::1` durante desenvolvimento.
- `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`: credenciais do aplicativo web.
- `GOOGLE_REDIRECT_URI`: `APP_URL` mais o caminho fixo `/api/auth/google/callback`.
- `GOOGLE_SCOPES`: não pode ampliar o escopo somente leitura validado pelo servidor.
- `SESSION_SECRET`: segredo aleatório com pelo menos 32 bytes.
- `TOKEN_ENCRYPTION_KEY`: chave aleatória de 32 bytes codificada em Base64.

O endpoint de status retorna somente `authenticated`, `provider` e `expiresAt`. Ele não retorna tokens, segredo do cliente nem conteúdo interno da sessão. Logout é POST e exige origem igual a `APP_URL`.

## Rotas disponíveis

- `GET /api/auth/google` — inicia consentimento.
- `GET /api/auth/google/callback` — valida state, troca código e cria sessão.
- `GET /api/auth/status` — consulta estado sem dados sensíveis.
- `POST /api/auth/logout` — remove tokens e sessão.

Se o usuário negar consentimento, o navegador volta à interface com um indicador de erro. Códigos inválidos, state ausente, expirado ou divergente são rejeitados. O verifier PKCE é gerado por tentativa e consumido no callback. Desconectar remove a sessão e os tokens locais; para revogar a concessão da conta Google, use os controles de acesso da própria conta.
