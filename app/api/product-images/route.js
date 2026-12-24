import { NextResponse } from 'next/server';

const base = 'https://world.openfoodfacts.org';
const imageHost = 'images.openfoodfacts.org';
const fields = 'code,product_name,brands,quantity,image_front_url,image_front_small_url,image_url,photographers_tags,product_url';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const ean = (searchParams.get('ean') || '').replace(/\D/g, '').slice(0, 14);
  const q = (searchParams.get('q') || '').trim().slice(0, 100);
  if (!ean && q.length < 2) return NextResponse.json({ error: 'Informe um EAN ou pelo menos 2 caracteres.' }, { status: 400 });
  const params = new URLSearchParams({ fields });
  let endpoint;
  if (ean) endpoint = `${base}/api/v2/product/${encodeURIComponent(ean)}.json?${params}`;
  else {
    params.set('search_terms', q);params.set('search_simple', '1');params.set('action', 'process');params.set('page_size', '8');params.set('json', '1');
    endpoint = `${base}/cgi/search.pl?${params}`;
  }
  try {
    const response = await fetch(endpoint, {
      headers: { 'User-Agent': 'SeuCartazAgora/1.2 (product image search)' },
      signal: AbortSignal.timeout(10000), next: { revalidate: 300 }
    });
    if (!response.ok) throw new Error('Busca de imagens indisponível agora.');
    const payload = await response.json();
    const products = (payload.products || (payload.product ? [payload.product] : [])).map(item => {
      const image = item.image_front_url || item.image_url || '';
      if (!image) return null;
      let imageUrl;
      try { imageUrl=new URL(image);if(!['http:','https:'].includes(imageUrl.protocol)||imageUrl.hostname!==imageHost)return null;imageUrl.protocol='https:'; } catch { return null; }
      return {
        code: String(item.code || ''), name: String(item.product_name || 'Produto sem nome'),
        brand: String(item.brands || ''), quantity: String(item.quantity || ''), image:imageUrl.toString(),
        photographer: Array.isArray(item.photographers_tags) ? item.photographers_tags.map(s => String(s).replace(/^en:/, '')).join(', ') : '',
        source: item.product_url || `https://world.openfoodfacts.org/product/${encodeURIComponent(item.code || '')}`
      };
    }).filter(Boolean);
    return NextResponse.json({ products }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch (error) {
    return NextResponse.json({ error: error.name === 'TimeoutError' ? 'A busca demorou demais. Tente novamente.' : error.message }, { status: 502 });
  }
}

export async function POST(request) {
  try {
    const { image } = await request.json();
    const url = new URL(String(image || ''));
    if (url.protocol !== 'https:' || url.hostname !== imageHost) return NextResponse.json({ error: 'Imagem de origem não permitida.' }, { status: 400 });
    const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'error' });
    const type = response.headers.get('content-type') || '';
    const size = Number(response.headers.get('content-length') || 0);
    if (!response.ok || !type.startsWith('image/') || (size && size > 3_000_000)) throw new Error('Não foi possível baixar esta foto.');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 3_000_000) throw new Error('A foto ultrapassa 3 MB.');
    return NextResponse.json({ data: `data:${type.split(';')[0]};base64,${bytes.toString('base64')}` });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível baixar esta foto.' }, { status: 502 });
  }
}
