# whatstories

Coletânea diária das suas conversas do WhatsApp, lida **localmente** a partir de um
backup **não-criptografado** do iPhone. Escolha um dia e veja todas as mensagens
trocadas naquele dia, em todas as conversas. Mais busca global e navegação.

**100% client-side.** Nenhum dado sai da sua máquina: o backup é lido no navegador
(File System Access API) e o banco SQLite do WhatsApp é parseado em WebAssembly
(`sql.js`) dentro de um Web Worker. Não há servidor.

## Requisitos

- Navegador **Chromium** (Chrome/Edge/Brave) para seleção direta da pasta via File
  System Access API. Outros navegadores caem no seletor de pasta padrão
  (`webkitdirectory`), que lê o backup inteiro de uma vez (mais lento).
- Node.js para rodar o app em modo dev.
- Um backup **não-criptografado** do iPhone (veja abaixo).

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173 (contexto seguro — a FSA exige localhost/https)
```

Build de produção e pré-visualização local:

```bash
npm run build
npm run preview
```

Outros scripts: `npm run typecheck`, `npm run lint`, `npm run generate` (regenera a
árvore de rotas do TanStack Router).

## Gerar o backup do iPhone no Linux

### Jeito automático (recomendado)

```bash
npm run backup                 # backup em ~/iphone-backup
npm run backup -- /outro/dir   # destino alternativo
```

O script [scripts/backup-iphone.sh](scripts/backup-iphone.sh) faz tudo: confere as
dependências, o daemon `usbmuxd`, detecta o aparelho, emparelha (Trust), garante que o
backup **não** será criptografado, roda o backup completo e mostra a pasta a selecionar
no app. Em qualquer falha ele para com uma mensagem explicando o que houve. Conecte o
cabo e deixe o iPhone **desbloqueado** antes de rodar. (`npm run backup -- --help` lista
as opções e variáveis.)

### Jeito manual

Caso prefira fazer à mão, são os mesmos comandos com `libimobiledevice`. Gera o
**mesmo formato** que o app espera.

```bash
# 1. Instalar (Arch/CachyOS)
sudo pacman -S libimobiledevice usbmuxd ifuse

# 2. Conectar o cabo, DESBLOQUEAR o iPhone, tocar em "Confiar" + código:
idevicepair pair

# 3. Conferir que o computador enxerga o aparelho:
idevice_id -l        # lista o UDID

# 4. Garantir backup SEM criptografia:
idevicebackup2 -i encryption off

# 5. Fazer o backup (mantenha o iPhone desbloqueado e conectado):
mkdir -p ~/iphone-backup
idevicebackup2 backup --full ~/iphone-backup
```

O resultado fica em `~/iphone-backup/<UDID>/` — **essa** é a pasta a selecionar no app
(a que contém `Manifest.db`).

Tropeços comuns:

- `idevice_id -l` vazio → `sudo systemctl restart usbmuxd`; use um cabo de dados bom.
- "Could not start service" → `libimobiledevice` mais antigo que o iOS do aparelho;
  instale do AUR (`libimobiledevice-git` + `libplist-git`).

## Usar

1. Abra o app e clique em **Selecionar backup**; escolha a pasta `<UDID>/`.
2. Em **/days** veja a coleção de dias com contagem de mensagens.
3. Clique num dia para ver todas as mensagens daquele dia, agrupadas por conversa.
4. **⌘/Ctrl + K** abre a busca global (ou a página `/search`).

Mensagens de mídia/sistema (sem texto) aparecem como `<mídia>`.

## Como funciona

1. `Manifest.db` (índice SQLite do backup) é lido e parseado no Worker para localizar o
   `ChatStorage.sqlite` do WhatsApp (`domain LIKE '%net.whatsapp%'`, `flags = 1`).
2. O `ChatStorage.sqlite` (até centenas de MB) é transferido para o Worker e carregado
   no `sql.js`. O `Database` vive **só** no Worker.
3. As telas consultam o Worker via Comlink; o TanStack Query cacheia apenas os
   resultados (linhas serializáveis), nunca o banco.

Timestamps: o WhatsApp/Core Data guarda segundos desde 2001-01-01 UTC; o app soma
`978307200` para converter em época Unix e formata no fuso **local** da máquina.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn/ui · TanStack Router · TanStack
Query · Motion · lucide-react · sql.js (SQLite WASM) · Comlink.

## Estrutura

```
src/
  db/            # Worker sql.js (sql.worker.ts), cliente Comlink, queries, tipos
  lib/backup/    # Aquisição do backup: FSA + webkitdirectory, BackupSource, orquestrador
  lib/           # query-client, query-keys, format, router-context
  hooks/         # useBackup, useDays/useDay/useSearch/useStats, debounce
  components/    # layout, providers (tema), backup (picker), days, day, search, ui (shadcn)
  routes/        # rotas file-based do TanStack Router
scripts/
  verify-queries.ts   # valida as queries reais contra um banco SQLite semeado (node)
```

Privacidade: nada é enviado pela rede. O `.wasm` do SQLite é empacotado e servido
localmente (sem CDN). Os pacotes de devtools são apenas de desenvolvimento.
