# Cardápio do dia — como funciona e como configurar

A cliente anexa o cardápio (Word, PDF ou foto) em **/admin**, confere e aprova. O sistema gera as artes de stories
(1080×1920) e o site passa a mostrar o "Cardápio de hoje" sozinho, na data certa.

```
/admin (senha) → anexar → ler → conferir (prévia das artes) → aprovar
                                        ↓
              Vercel Blob (cardápios + artes + itens fixos)
                                        ↓
        site: botão "Cardápio de hoje" (GET /api/cardapio, fuso de Brasília)
```

## 1. Variáveis de ambiente (Vercel → projeto → Settings → Environment Variables)

| Variável | Obrigatória | O que é e onde pegar |
|---|---|---|
| `ADMIN_PASSWORD` | **sim** | A senha da cliente para entrar em `/admin`. Você inventa (ex.: 12+ caracteres). Não vai em nenhum arquivo. |
| `BLOB_READ_WRITE_TOKEN` | **sim** | Vem sozinha: Vercel → projeto → aba **Storage** → **Create** → **Blob** → **Connect to Project**. Ela cria a variável. (Pode ser Blob público ou privado, o sistema detecta.) |
| `GEMINI_API_KEY` | só p/ **foto** e **PDF escaneado** | Grátis: https://aistudio.google.com/apikey → *Create API key*. Sem ela, Word e PDF com texto funcionam normalmente. |
| `GEMINI_MODEL` | não | Modelo do Gemini. Padrão: `gemini-flash-latest`. |
| `SESSION_SECRET` | não | Texto aleatório para assinar o login. Se faltar, usa a senha. |

Depois de criar/alterar variáveis: **Deployments → ⋯ → Redeploy** (a Vercel só aplica no próximo deploy).

## 2. Publicar

O site já está ligado ao GitHub (`main` → Vercel). Basta dar commit/push desta pasta; a Vercel instala as dependências
(`package.json`) e cria as funções da pasta `api/` sozinha. Não precisa de comando de build.

Teste: abra `https://SEU-SITE.vercel.app/admin`, entre com a senha, anexe um Word.

## 3. Como o documento é lido

- **Word e PDF com texto** são lidos por regras (sem IA, de graça e sem erro de interpretação), se seguirem o padrão da cozinha:
  `SEGUNDA (SEMANA 1)` … itens … `GRELHADOS` … itens … `TERÇA (SEMANA 1)` … Também entendem os títulos
  `SALADAS`, `SOBREMESAS` e `DELIVERY`/`MARMITAS`, se um dia vierem no documento.
- Limpeza dos nomes: tira códigos da cozinha (`M`, `(GN GRANDE)`), `C/` vira "com", TUDO EM MAIÚSCULAS vira frase normal
  ("ESPAGUETE AO ALHO E ÓLEO M" → "Espaguete ao alho e óleo"). Nenhum prato é inventado.
- **Foto, PDF escaneado ou documento fora do padrão**: vai para o Gemini (precisa de `GEMINI_API_KEY`).
- O documento não traz **datas**: o sistema pergunta a segunda-feira da primeira semana e calcula o resto.
- O documento não traz **delivery**: o sistema sugere 3 pratos principais do buffet e avisa "conferir delivery".
  A cliente troca na conferência.
- **Saladas e sobremesas** são fixas (aba "Itens fixos") e entram em todos os dias; itens que variam
  (ex.: Pudim, uma fruta) ela escreve no próprio dia, em "só deste dia".

## 4. Passo a passo para ensinar a cliente (cabe em 1 minuto)

1. Abra o endereço do painel no celular e entre com a senha (dica: salve nos favoritos / na tela inicial).
2. Toque em **Toque aqui para anexar o cardápio** e escolha o Word. Pode escolher as 3 semanas de uma vez.
3. Toque em **Ler cardápio**. Se aparecer a pergunta da data, escolha a **segunda-feira da Semana 1** e toque em Continuar.
4. Toque em um dia para ver como a arte ficou. Errou algo? Corrija o texto ali mesmo. Para tirar um dia (feriado), desmarque **Publicar este dia**.
5. Toque em **Aprovar e publicar** e espere (leva cerca de 1 minuto para 3 semanas).
6. Na tela final, toque em **Baixar todas da semana (ZIP)** e use as artes no Instagram/WhatsApp.

Mudou uma salada ou sobremesa de todo dia? Aba **Itens fixos** → altere → **Salvar** (e aceite atualizar as artes).
Precisa corrigir um dia já publicado? Aba **Publicados** → **Corrigir**.

## 5. Limites e cuidados

- Arquivo de até **4 MB** (fotos grandes são reduzidas no celular antes de enviar).
- Sábado e domingo não têm cardápio do dia: o site mostra a mensagem do buffet com churrasco.
- Dia sem cardápio publicado: o site mostra "Cardápio do dia em breve" com botão de WhatsApp.
- A arte nunca corta texto: a fonte diminui e vira 2 ou 3 colunas conforme a quantidade de pratos.

## 6. Para mexer no código

```
npm install
npm run dev            # http://localhost:5179 (senha de teste local: senha-de-teste; dados em .data/)
node dev/teste.mjs <pasta-com-arquivos-de-teste>   # teste ponta a ponta contra o servidor local
```

Arquivos: `api/` (rotas), `lib/` (leitura, artes, login, armazenamento), `admin/` (painel), `assets/` (fontes, logo, fotos das artes).

O sistema antigo (planilha Google + Apps Script, pasta `apps-script/`) foi substituído e não é mais usado pelo site.
