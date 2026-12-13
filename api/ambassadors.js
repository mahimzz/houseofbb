// GET /api/ambassadors?key=YOUR_ADMIN_KEY        -> your private report: every ambassador, every month, what you owe
// GET /api/ambassadors?code=AYSE10&pin=1234      -> one ambassador's own sales (pin is set on their code in Stripe)
//
// No database: everything is read live from Stripe.
//  - An ambassador = a Stripe promotion code (Stripe dashboard > Product catalogue > Coupons).
//    Put their name in the code's metadata as  name = Ayşe  and, if they want to see their own page,  pin = 1234.
//  - A sale counts once it's paid, isn't refunded, and is older than PAYOUT_AFTER_DAYS (the returns window).
//  - Pay everyone once a month for the months marked "Ready to pay".
import Stripe from 'stripe';
import { COMMISSION_PENCE, PAYOUT_AFTER_DAYS } from './_lib/product.js';

const gbp = (p) => '£' + (p / 100).toFixed(2);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function GET(request) {
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  const code = (url.searchParams.get('code') || '').toUpperCase();
  const pin = url.searchParams.get('pin') || '';
  if (!process.env.STRIPE_SECRET_KEY) return new Response('Not set up yet', { status: 503 });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  // All promotion codes, so we can name each ambassador.
  const promos = {};
  for await (const pc of stripe.promotionCodes.list({ limit: 100 })) promos[pc.id] = pc;

  const isAdmin = process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;
  let only = null;
  if (!isAdmin) {
    const mine = Object.values(promos).find((pc) => pc.code.toUpperCase() === code);
    if (!mine || !mine.metadata?.pin || mine.metadata.pin !== pin) return new Response('Not found', { status: 404 });
    only = mine.id;
  }

  // Every paid checkout that used a code.
  const rows = {};   // promoId -> month -> { tees, orders, refunded }
  const cutoff = Date.now() - PAYOUT_AFTER_DAYS * 864e5;
  const params = { limit: 100, status: 'complete', expand: ['data.line_items', 'data.payment_intent.latest_charge'] };
  for await (const s of stripe.checkout.sessions.list(params)) {
    if (s.payment_status !== 'paid') continue;
    const promoId = (s.discounts || []).map((d) => d.promotion_code).find(Boolean);
    if (!promoId || (only && promoId !== only)) continue;
    const tees = (s.line_items?.data || []).reduce((n, li) => n + (li.quantity || 0), 0);
    const charge = s.payment_intent?.latest_charge;
    const refunded = Boolean(charge && charge.amount_refunded > 0);
    const month = new Date(s.created * 1000).toISOString().slice(0, 7);
    const r = ((rows[promoId] ||= {})[month] ||= { tees: 0, orders: 0, refundedTees: 0, latest: 0 });
    r.orders += 1;
    if (refunded) r.refundedTees += tees; else r.tees += tees;
    r.latest = Math.max(r.latest, s.created * 1000);
  }

  // Build the page.
  let body = '', totalReady = 0, totalPending = 0;
  const ids = Object.keys(rows).sort((a, b) => (promos[a]?.code || '').localeCompare(promos[b]?.code || ''));
  for (const id of ids) {
    const pc = promos[id] || { code: id, metadata: {} };
    for (const month of Object.keys(rows[id]).sort().reverse()) {
      const r = rows[id][month];
      const owed = r.tees * COMMISSION_PENCE;
      const monthEnd = new Date(month + '-01T00:00:00Z'); monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
      const ready = monthEnd.getTime() <= cutoff;   // the whole month is past the returns window
      if (ready) totalReady += owed; else totalPending += owed;
      body += `<tr><td><b>${esc(pc.code)}</b><br><small>${esc(pc.metadata?.name || '')}</small></td><td>${month}</td>` +
        `<td>${r.orders}</td><td>${r.tees}</td><td>${r.refundedTees || ''}</td><td><b>${gbp(owed)}</b></td>` +
        `<td class="${ready ? 'ok' : 'wait'}">${ready ? 'Ready to pay' : 'Pending (returns window)'}</td></tr>`;
    }
  }
  if (!body) body = '<tr><td colspan="7">No sales with a code yet.</td></tr>';

  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>House of BB · Ambassadors</title>
<style>body{font:14px/1.5 Inter,system-ui,sans-serif;color:#111;margin:32px;max-width:960px}h1{font-size:20px;letter-spacing:.2em;text-transform:uppercase}
table{border-collapse:collapse;width:100%;margin-top:16px}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #e4e2dd;vertical-align:top}
th{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6b6b6b}small{color:#6b6b6b}.ok{color:#1e7b45;font-weight:600}.wait{color:#9a6a00}
.sum{display:flex;gap:24px;margin-top:8px}.sum div{padding:14px 18px;background:#f2f1ee}.sum b{display:block;font-size:20px}</style></head><body>
<h1>${only ? 'Your sales' : 'Ambassador payouts'}</h1>
<p>${gbp(COMMISSION_PENCE)} per tee sold with a code. Sales count once paid, not refunded, and the month is ${PAYOUT_AFTER_DAYS}+ days past (returns window).</p>
<div class="sum"><div>Ready to pay<b>${gbp(totalReady)}</b></div><div>Pending<b>${gbp(totalPending)}</b></div></div>
<table><thead><tr><th>Code</th><th>Month</th><th>Orders</th><th>Tees</th><th>Refunded</th><th>Owed</th><th>Status</th></tr></thead><tbody>${body}</tbody></table>
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
