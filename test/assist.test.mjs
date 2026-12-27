import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const code=readFileSync(new URL('../assist-core.js',import.meta.url),'utf8');
const a=vm.runInNewContext(code+'\nassist');
const article=(id,owner,title,wish)=>({id,owner,title,wish,category:'Sport',city:'Luzern',zip:'6003'});

test('natural search interprets distance and matches synonyms',()=>{
  const state=a.search('Ich suche ein Fahrrad bis 20 km um 6003',[article('a','one','Velo','')],{'6003':true});
  assert.equal(state.q,'fahrrad');
  assert.equal(state.filters.origin,'6003');
  assert.equal(state.filters.radius,'20');
  assert.equal(a.covers(state.q,{title:'Velo'}).length,1);
  assert.throws(()=>a.search('Velo in der Nähe von Unbekannt',[],{}),/PLZ/);
});
test('bundles cover different words and cycles involve three distinct owners',()=>{
  const one=article('a','one','Rucksack','Brettspiel');
  const two=article('b','two','Brettspiel','Velo');
  const three=article('c','three','Fahrrad','Rucksack');
  assert.equal(a.cycles([one],[one,two,three]).length,1);
  assert.equal(a.cycles([one],[one,two,{...three,owner:'two'}]).length,0);
  assert.equal(a.bundle(a.rank('Brettspiel oder Velo',[one,two,three])).length,2);
});
test('question returns only a supported passage',()=>{
  const item={description:'Das Spiel ist komplett. Es ist für vier Personen.'};
  assert.equal(a.question('vier Personen',item),'Es ist für vier Personen.');
  assert.equal(a.question('Benötigt das Spiel Batterien?',item),'');
});
test('recap counts only completed trades and only own items',()=>{
  const year=new Date().getFullYear();
  const offer=article('a','one','Rucksack','Brettspiel');
  const trade={owner:'one',guest:'two',target:'a',state:'completed',changed:new Date().toISOString(),chosen:[]};
  const result=a.recap([trade,{...trade,state:'pending'}],[offer],'one',year);
  assert.equal(result.total,1);
  assert.equal(result.items,1);
});
test('review hints and conflict comparison preserve uncertainty',()=>{
  const offer=article('a','one','Rucksack','');
  assert.equal(a.reviewHints({...offer,description:'Vorkasse'},[article('b','one','Rucksack','')]).length,2);
  const result=a.conflict('Am Bahnhof. Rucksack kaputt.','Am Bahnhof. Rucksack in Ordnung.');
  assert.equal(result.shared.length,1);
  assert.equal(result.first[0],'Rucksack kaputt.');
  assert.equal(result.second[0],'Rucksack in Ordnung.');
});
