// Leitura de cardápio por IA (Gemini, Google AI Studio). Só é usada para foto, PDF escaneado
// ou documento fora do padrão. A chave vem de GEMINI_API_KEY (nunca fica no código).
const MODELO = () => process.env.GEMINI_MODEL || 'gemini-flash-latest';

const PROMPT = ano => `Você lê cardápios semanais de um restaurante brasileiro (buffet) e devolve JSON.
Regras:
- Extraia SOMENTE o que está escrito no documento. NÃO invente pratos, NÃO complete, NÃO traduza.
- Corrija só a escrita: maiúsculas/minúsculas (frase normal, primeira letra maiúscula), acentos e erros de digitação óbvios.
- Remova códigos internos da cozinha como "M", "(GN GRANDE)", "(GRANDE)". "C/" vira "com".
- Um item por prato. Não repita o mesmo prato duas vezes no mesmo dia.
- Dias de segunda a sexta. Ignore sábado e domingo.
- "semana": número da semana como está escrito (Semana 1, 2, 3). Se o documento tem várias semanas sem número, numere 1, 2, 3 na ordem em que aparecem. Se for uma semana só sem número, use 1.
- "data": só se a data estiver escrita no documento (formato AAAA-MM-DD; se faltar o ano, use ${ano}). Se não houver data escrita, use null.
- "quentes": pratos principais e quentes. "guarnicoes": arroz, feijão, risoto, purê, batata frita, farofa e semelhantes. "grelhados": itens da lista de grelhados/churrasco/chapa.
- "saladas" e "sobremesas": só se o documento listar para aquele dia, senão listas vazias.
- "delivery": até 3 marmitas do dia SE o documento trouxer (campo "prato" e "acompanha" como texto), senão lista vazia.
Responda APENAS com este JSON:
{"dias":[{"semana":1,"diaSemana":"segunda","data":null,"quentes":[],"guarnicoes":[],"grelhados":[],"saladas":[],"sobremesas":[],"delivery":[{"prato":"","acompanha":""}]}]}`;

export const geminiConfigurado = () => Boolean(process.env.GEMINI_API_KEY);

async function chamar(partes) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) { const e = new Error('semchave'); e.codigo = 'SEM_CHAVE'; throw e; }
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 50000);
  let r;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODELO())}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify({ contents: [{ role: 'user', parts: partes }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    });
  } catch (e) { const x = new Error('rede'); x.codigo = e.name === 'AbortError' ? 'DEMOROU' : 'REDE'; throw x; }
  finally { clearTimeout(t); }
  if (!r.ok) { const x = new Error('http ' + r.status); x.codigo = r.status === 429 ? 'OCUPADO' : (r.status === 400 || r.status === 403) ? 'CHAVE' : 'HTTP'; throw x; }
  const j = await r.json();
  const txt = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!txt) { const x = new Error('vazio'); x.codigo = 'VAZIO'; throw x; }
  try { return JSON.parse(txt.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { const x = new Error('json'); x.codigo = 'VAZIO'; throw x; }
}

const ano = () => new Date().getFullYear();

export function lerTextoComIA(texto) {
  return chamar([{ text: PROMPT(ano()) }, { text: 'DOCUMENTO:\n' + String(texto).slice(0, 60000) }]);
}
export function lerArquivoComIA(buffer, mimeType) {
  return chamar([{ text: PROMPT(ano()) }, { inlineData: { mimeType, data: buffer.toString('base64') } }]);
}

export const MENSAGENS_IA = {
  SEM_CHAVE: 'Esse tipo de arquivo (foto ou PDF escaneado) precisa do leitor de imagens, que ainda não foi ligado no sistema. Envie o cardápio em Word (.docx) ou peça ajuda à agência.',
  OCUPADO: 'O leitor de imagens está ocupado agora. Espere 1 minuto e tente de novo.',
  CHAVE: 'O leitor de imagens não aceitou o pedido. Peça ajuda à agência (chave do Gemini).',
  DEMOROU: 'O leitor demorou demais. Tente de novo, de preferência com uma foto mais leve.',
  REDE: 'Não consegui falar com o leitor de imagens. Tente de novo em instantes.',
  HTTP: 'O leitor de imagens falhou. Tente de novo em instantes.',
  VAZIO: 'Não consegui entender esse arquivo. Tente uma foto mais nítida ou o arquivo em Word.',
};
