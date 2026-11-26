// Netlify wrapper: same Stripe webhook code as api/webhook.js, served at /api/webhook
import { POST } from '../../api/webhook.js';

export default (request) => POST(request);
export const config = { path: '/api/webhook', method: 'POST' };
