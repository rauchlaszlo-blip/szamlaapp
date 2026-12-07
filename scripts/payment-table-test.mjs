import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

for (const file of ['index.html', 'www/index.html']) {
  const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script);
  const start = html.indexOf('function paymentMarkedDate(');
  const end = html.indexOf('\n', html.indexOf('function markPaid(', start));
  const tbody = {};
  const data = [
    {id: 1, partner: '<b>Union</b>', number: 'A/1', amount: 189448, due: '2020-01-01'},
    {id: 2, partner: 'Old', paid: true, amount: 42},
    {id: 3, partner: 'Outgoing', paid: true, direction: 'outgoing'},
    {id: 4, partner: 'Template', paid: true, templateOnly: true},
  ];
  let saves = 0;
  const context = vm.createContext({data, direction: 'incoming', Intl, Date,
    confirm: () => true, saveStore: () => saves++, render: () => {},
    $: () => tbody, safe: s => String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),
    fmt: (n,c) => `${n} ${c}`, hd: d => d});
  vm.runInContext(html.slice(start, end), context);
  assert.equal(context.paymentMarkedDate(new Date('2026-12-06T23:30:00Z')), '2026-12-07');
  assert.equal(context.paymentMarkedDate(new Date('2026-07-01T22:30:00Z')), '2026-07-02');
  context.markPaid(1);
  assert.equal(data[0].paid, true);
  assert.equal(data[0].paidDate, context.paymentMarkedDate());
  assert.notEqual(data[0].paidDate, data[0].due);
  data[0].paidDate = '2026-12-01';
  context.markPaid(1);
  assert.equal(data[0].paidDate, '2026-12-01');
  assert.equal(saves, 1);
  context.renderPaymentTable();
  assert.match(tbody.innerHTML, /&lt;b&gt;Union/);
  assert.match(tbody.innerHTML, /189448 HUF/);
  assert.match(tbody.innerHTML, /Nincs rögzítve/);
  assert.doesNotMatch(tbody.innerHTML, /Outgoing|Template/);
  assert.equal((tbody.innerHTML.match(/<td>/g)||[]).length, 8);
  context.unpay(1);
  assert.equal(data[0].paidDate, null);
  context.renderPaymentTable();
  assert.doesNotMatch(tbody.innerHTML, /Union/);
  context.confirm = () => false;
  context.markPaid(1);
  assert.equal(data[0].paid, false);
  context.markPaid(999);
  context.unpay(999);
  data.splice(0);
  context.renderPaymentTable();
  assert.match(tbody.innerHTML, /Még nincs kifizetett számla/);
  console.log(file + ': payment table PASS');
}
