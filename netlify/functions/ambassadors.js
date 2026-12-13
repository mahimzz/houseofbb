import { GET } from '../../api/ambassadors.js';
export default (request) => GET(request);
export const config = { path: '/api/ambassadors', method: 'GET' };
