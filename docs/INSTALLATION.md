# Instalação e execução

## Requisitos

- Node.js 22 ou superior e npm.
- Para usar OAuth: um projeto Google Cloud com YouTube Data API v3 habilitada e credenciais OAuth do tipo aplicativo web.

## Instalação local

1. Instale as dependências: `npm ci`.
2. Copie `.env.example` para `.env` e preencha os valores de acordo com [GOOGLE_OAUTH.md](./GOOGLE_OAUTH.md).
3. Gere localmente `SESSION_SECRET` e `TOKEN_ENCRYPTION_KEY`:

   ```sh
   node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('base64url') + '\n')"
   node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64') + '\n')"
   ```

   Use uma saída para cada variável; não reutilize nem publique esses valores.
4. Inicie com `npm start` ou `node server.js`.
5. Abra a origem definida em `APP_URL`.

`APP_URL` deve ser a origem, sem caminho. `GOOGLE_REDIRECT_URI` deve usar essa mesma origem e o caminho `/api/auth/google/callback`. Cadastre no Google exatamente o valor configurado localmente; não use uma URL de callback de terceiros.

Sem as variáveis OAuth e as chaves de sessão/cifragem, a interface e `/health` continuam disponíveis, mas a autenticação informa que não está configurada. Em produção, a aplicação recusa iniciar se faltar qualquer configuração OAuth obrigatória ou se `APP_URL` não usar HTTPS.

## Testes e verificações

```sh
npm test
npm ls
npm audit
```

O test runner usa doubles para OAuth e YouTube; `npm test` não acessa contas nem serviços Google.

## GitHub Actions

`.github/workflows/ci.yml` executa em `push` e `pull_request` direcionados a `main`. O job instala o lockfile, verifica sintaxe JavaScript, executa testes, roda `npm audit` e verifica whitespace. Não requer secrets e não realiza deploy.

## Dados locais e quota

Com OAuth configurado, sessões e tokens cifrados são armazenados em `SESSION_DB_PATH` (padrão `./data/gkchat.sqlite`). Proteja e faça backup desse diretório junto com as chaves fora do Git. A YouTube Data API aplica quotas por projeto; chamadas de listagem consomem quota e os erros de limite são devolvidos como HTTP 429. O cliente deve usar `pollingIntervalMillis` retornado pela API para consultar mensagens.
