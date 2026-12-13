import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readHomepagePrices,makeBlogPriceTable} from './blog-price-source.mjs';

// By default this test is next to scripts/build-blog.mjs in the site checkout.
const homepage=fs.readFileSync(process.argv[2]||new URL('../index.html',import.meta.url),'utf8');
const fixture=readHomepagePrices(homepage);
const selectedStart=homepage.indexOf('<section id="prices"');
assert.notEqual(selectedStart,-1);
const selectedEnd=homepage.indexOf('</section>',selectedStart)+10;
const selected=homepage.slice(selectedStart,selectedEnd);
const mutate=f=>homepage.slice(0,selectedStart)+f(selected)+homepage.slice(selectedEnd);

test('extracts both product types and verifies every public source card',()=>{
  assert.ok(fixture);
  const listed=[...selected.matchAll(/text-xl font-bold">([^<>]+)<!-- --> см<\/p>.*?text-2xl text-primary">([^<>]+)<!-- --> грн/g)].map(m=>[m[1],Number(m[2])]);
  const actual=[...fixture.kit,...fixture.print].map(({size,amount})=>[size,amount]);
  assert.deepEqual(actual,listed);
  assert.equal(actual.length, (selected.match(/class="[^"]*\bcta-dynamic\b/g)||[]).length);
  const sameSize=fixture.kit.find(r=>fixture.print.some(s=>s.size===r.size));
  assert.ok(sameSize);
  assert.notEqual(sameSize.amount,fixture.print.find(p=>p.size===sameSize.size).amount);
  assert.equal(makeBlogPriceTable(fixture).columns.length,3);
  assert.ok(makeBlogPriceTable(fixture).rows.some(x=>x[0]===sameSize.size+' см'));
});

test('reflects a changed kit price without changing the print price',()=>{
  const k=fixture.kit[0], target=k.amount+'<!-- --> грн';
  const next=readHomepagePrices(mutate(s=>s.replace(target,'76543<!-- --> грн')));
  assert.equal(next.kit[0].amount,76543);
  assert.deepEqual(next.print,fixture.print);
  assert.ok(makeBlogPriceTable(next).rows.find(row=>row[0]===k.size+' см').includes('76 543 грн'));
});

test('ignores unrelated document prices and comment/script impersonation',()=>{
  const fake='<script type="text/plain">const x=\'<section id="prices"><h2>Картини за номерами</h2></section>\';</script>';
  assert.deepEqual(readHomepagePrices(fake+'<!--'+selected+'-->'+homepage+'<p>900000 грн</p>'),fixture);
});

test('fails closed on missing, duplicate, ambiguous or incompatible cards',()=>{
  assert.equal(readHomepagePrices(homepage.replace('id="prices"','id="unexpected"')),null);
  assert.equal(readHomepagePrices(homepage+selected),null);
  assert.equal(readHomepagePrices(mutate(s=>s.replace('Фотокартини на полотні','Невідома категорія'))),null);
  assert.equal(readHomepagePrices(mutate(s=>s.replace(fixture.kit[0].amount+'<!-- --> грн','від 1000<!-- --> грн'))),null);
  assert.equal(readHomepagePrices(mutate(s=>s.replace(fixture.kit[1].size+'<!-- --> см',fixture.kit[0].size+'<!-- --> см'))),null);
  assert.equal(readHomepagePrices(mutate(s=>s.replace('Картина за номерами</p>','Інший товар</p>'))),null);
  assert.equal(makeBlogPriceTable(null),null);
});

test('accepts React text comments, non-breaking grouping and quote changes',()=>{
  const changed=mutate(s=>s.replace('id="prices"', "id = 'prices'")
    .replace(fixture.kit[0].amount+'<!-- --> грн','1&nbsp;234<!-- --> грн'));
  assert.equal(readHomepagePrices(changed).kit[0].amount,1234);
});
