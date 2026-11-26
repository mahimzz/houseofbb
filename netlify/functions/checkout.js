// Netlify wrapper: same checkout code as api/checkout.js, served at /api/checkout
import { POST } from '../../api/checkout.js';

export default (request) => POST(request);
export const config = { path: '/api/checkout', method: 'POST' };
