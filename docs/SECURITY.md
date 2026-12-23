# Segurança e limitações

## Controles implementados

- Configuração validada antes de habilitar OAuth; modo produção exige HTTPS e todos os segredos necessários.
- Cookie de sessão `HttpOnly`, `SameSite=Lax`, duração controlada e `Secure` em produção. Lax permite o callback OAuth por navegação GET.
- Sessões persistentes em SQLite, não no `MemoryStore` do Express. O diretório e o arquivo SQLite são criados com permissões restritas ao usuário do processo.
- Tokens não são serializados na sessão. O armazenamento de tokens usa AES-256-GCM, IV aleatório e AAD vinculada ao ID da sessão.
- IDs de sessão são rotacionados após o consentimento. State tem expiração e comparação em tempo constante; PKCE usa SHA-256/S256.
- Escopo OAuth limitado ao YouTube em modo somente leitura. Respostas de status e logs não incluem tokens.
- Helmet define cabeçalhos de segurança; não são enviados cabeçalhos CORS permissivos. POST de logout valida `Origin`.
- Rotas de OAuth têm rate limit por processo; payload JSON tem limite de 16 KiB. IDs e tokens de paginação são validados.

## Operação e armazenamento

Mantenha `.env`, o banco de `SESSION_DB_PATH`, cópias de segurança e a chave de cifragem fora do controle de versão. O diretório do banco deve ser privado (`0700`) e o arquivo recebe permissão `0600`; caminhos dentro de `public/` e arquivos SQLite simbólicos são rejeitados. A chave de cifragem e o segredo de sessão são distintos. Perder a chave de cifragem torna os tokens armazenados irrecuperáveis; trocá-la exige apagar ou migrar os registros com um procedimento seguro.

O banco SQLite protege tokens cifrados, mas seus metadados de sessão (incluindo state/verifier OAuth de curta duração) não são cifrados. A segurança depende também das permissões do sistema de arquivos, do host e do controle de acesso à chave. Use armazenamento de segredos e backups protegidos em produção.

SQLite e o limitador em memória são adequados a uma única instância em host controlado. Escalar horizontalmente exige sessão compartilhada e rate limiting distribuído, além de estratégia de rotação/recuperação de chaves. Não exponha o arquivo SQLite pela web.

Configure `TRUST_PROXY=true` somente quando a aplicação estiver atrás de um proxy reverso confiável que limpe e defina corretamente os cabeçalhos encaminhados. O serviço deve ser servido por HTTPS em produção.

## Limites conhecidos

O login e a autorização não foram validados contra uma conta real nem contra credenciais de produção nesta implementação. A integração pode depender de configuração, consentimento e quotas do Google. A interface ainda não apresenta a lista de transmissões nem renderiza mensagens; os endpoints de leitura estão disponíveis para integração posterior. Limites de requisição são por processo, não globais.
