// Reads a lab result (PDF or photo) with Claude through Vercel AI Gateway and returns the values found.
// On Vercel the gateway authenticates with the project's OIDC token, so no API key is needed;
// AI_GATEWAY_API_KEY overrides it (e.g. for local development).
import Anthropic from '@anthropic-ai/sdk';
import { getVercelOidcToken } from '@vercel/oidc';
import { isLoggedIn, json, unauthorized } from './_lib/auth.js';

const MODEL = 'anthropic/claude-opus-5.5';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_B64 = 4_000_000; // Vercel request bodies top out at 4.5 MB

const SYSTEM = `Lees reportes de laboratorio clínico (en español o inglés) y extraes los resultados numéricos.
Responde SOLO con un objeto JSON, sin texto antes ni después, con esta forma:
{"nombre": string|null, "fecha": "YYYY-MM-DD"|null, "valores": [{"n": string, "v": number, "u": string, "r": string}]}
- nombre: nombre corto del estudio (p. ej. "Química sanguínea", "Biometría hemática", "Perfil tiroideo"). Si hay varios, únelos con " + ".
- fecha: fecha en que se tomó la muestra (o la del reporte si no hay otra).
- valores: un elemento por analito con resultado numérico. Omite resultados cualitativos (negativo, positivo, ausente) y texto.
  n: nombre en español, como lo escribiría un médico. Usa exactamente estos nombres cuando corresponda: {ANALITOS}.
  v: el número (punto decimal, sin separador de miles). Si el reporte da "<5", usa 5.
  u: la unidad tal como aparece (mg/dL, %, g/dL, mil/µL, U/L, etc.). Cadena vacía si no hay.
  r: el rango de referencia tal como aparece (p. ej. "70-100", "<200", ">40"). Cadena vacía si no hay.
No inventes valores que no estén en el documento. Si el archivo no es un resultado de laboratorio, devuelve "valores": [].`;

async function gatewayKey() {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  return getVercelOidcToken();
}

function parseResult(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('Respuesta sin JSON');
  const raw = JSON.parse(text.slice(start, end + 1));
  const str = (x) => (typeof x === 'string' ? x.trim() : '');
  const valores = (Array.isArray(raw.valores) ? raw.valores : [])
    .map((x) => ({
      n: str(x?.n),
      v: typeof x?.v === 'number' ? x.v : Number(String(x?.v ?? '').replace(',', '.').replace(/[^\d.-]/g, '')),
      u: str(x?.u),
      r: str(x?.r)
    }))
    .filter((x) => x.n && Number.isFinite(x.v));
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(str(raw.fecha)) ? str(raw.fecha) : null;
  return { nombre: str(raw.nombre) || null, fecha, valores };
}

export async function POST(req) {
  if (!isLoggedIn(req)) return unauthorized();
  const { data, type, analitos = [] } = await req.json().catch(() => ({}));
  if (typeof data !== 'string' || !data) return json({ error: 'Falta el archivo' }, 400);
  if (data.length > MAX_B64) return json({ error: 'El archivo es muy grande (máx. ~3 MB)' }, 413);
  const isPdf = type === 'application/pdf';
  if (!isPdf && !IMAGE_TYPES.includes(type)) return json({ error: 'Solo PDF o foto (JPG, PNG, WebP)' }, 415);

  // Local UI testing without the gateway.
  if (process.env.EXTRACT_MOCK === '1') {
    return json({
      nombre: 'Química sanguínea',
      fecha: '2026-11-20',
      valores: [
        { n: 'Glucosa', v: 112, u: 'mg/dL', r: '70-100' },
        { n: 'Colesterol total', v: 185, u: 'mg/dL', r: '<200' },
        { n: 'Triglicéridos', v: 160, u: 'mg/dL', r: '<150' }
      ]
    });
  }

  const names = analitos.filter((x) => typeof x === 'string').slice(0, 80).join(', ');
  const file = isPdf
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
    : { type: 'image', source: { type: 'base64', media_type: type, data } };

  try {
    const client = new Anthropic({ apiKey: await gatewayKey(), baseURL: 'https://ai-gateway.vercel.sh' });
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM.replace('{ANALITOS}', names || 'Glucosa, Colesterol total, Triglicéridos'),
      messages: [{ role: 'user', content: [file, { type: 'text', text: 'Extrae los resultados de este estudio.' }] }]
    });
    if (msg.stop_reason === 'refusal') return json({ error: 'No se pudo leer este archivo' }, 422);
    const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return json(parseResult(text));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      return json({ error: 'La lectura con IA no está activada en Vercel (AI Gateway)' }, 503);
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Demasiadas lecturas; intenta en un momento' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Error del servicio de IA (${e.status ?? 'red'})` }, 502);
    if (e instanceof SyntaxError || /JSON/.test(e.message)) return json({ error: 'No se pudieron interpretar los valores' }, 502);
    return json({ error: 'No se pudo leer el archivo' }, 500);
  }
}
