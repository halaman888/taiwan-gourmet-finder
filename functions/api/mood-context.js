import { jsonResponse } from '../_lib/places.js';
import { buildMoodContext } from '../_lib/moodContext.js';

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const city = url.searchParams.get('city') || '台北市';
  const payload = await buildMoodContext(city);
  return jsonResponse(payload, 200, 300);
}
