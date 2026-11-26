// Netlify wrapper: same stock counter as api/stock.js, served at /api/stock
import { GET } from '../../api/stock.js';

export default () => GET();
export const config = { path: '/api/stock', method: 'GET' };
