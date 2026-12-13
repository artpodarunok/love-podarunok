// Only read the customer-facing price cards in the deployed homepage's #prices
// section. No copies of prices, API calls, or imports from the checkout bundle.
const family = new Map([
  ['Картини за номерами', {key: 'kit', label: 'Картина за номерами'}],
  ['Фотокартини на полотні', {key: 'print', label: 'Фотокартина'}],
]);
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const invisible = new Set(['script','style','template','noscript']);
const normalize = s => s.replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/&#215;|&#xD7;|&times;/gi,'×').replace(/\s+/gu,' ').trim();
const attr = (tag,name) => Array.from(tag.matchAll(/\s([a-z_][a-z0-9:_-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=`<>]+)))?/gi))
  .find(m=>m[1].toLowerCase()===name)?.slice(2).find(x=>x!==undefined);
// The price document is defined by a single visible <section id="prices">.
// Strip non-rendered bodies first so literal tags in a bundled script cannot
// supply fake or obsolete pricing data.
function sectionOf(html){
  const clean=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b(?:[^<>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>/gi,'');
  const tag=/<\/?section\b(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  let depth=0,start=-1,found=null;
  for(const m of clean.matchAll(tag)){
    const closing=m[0][1]==='/';
    if(!closing){
      if(attr(m[0],'id')==='prices'){
        if(found!==null||start!==-1||/\s(?:hidden|aria-hidden\s*=\s*['"]?true)(?:\s|=|>|['"])/i.test(m[0]))return null;
        start=m.index+m[0].length;
        depth=1;
      }else if(start!==-1)depth++;
    }else if(start!==-1&&--depth===0){found=clean.slice(start,m.index);start=-1;}
  }
  return start===-1?found:null;
}
function tree(section){
  const top={tag:'root',parts:[],children:[],raw:''};const stack=[top];
  const tags=/<\/?([a-z][\w:-]*)(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  let pos=0;
  for(const m of section.matchAll(tags)){
    const here=stack.at(-1);
    if(m.index>pos)here.parts.push(section.slice(pos,m.index));
    const tag=m[1].toLowerCase(); pos=m.index+m[0].length;
    if(m[0][1]==='/'){
      if(stack.length<2||here.tag!==tag)return null;
      stack.pop();continue;
    }
    const el={tag,raw:m[0],parts:[],children:[],parent:here};
    here.parts.push(el);here.children.push(el);
    if(!voidTags.has(tag)&&!/\/\s*>$/.test(m[0]))stack.push(el);
  }
  if(stack.length!==1)return null;
  if(pos<section.length)top.parts.push(section.slice(pos));
  return top;
}
const visibleNode = n => !invisible.has(n.tag)&&!(/\s(?:hidden|aria-hidden\s*=\s*['"]?true)(?:\s|=|>|['"])/i.test(n.raw))&&
  !(/(?:^|\s)(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(attr(n.raw,'style')||''));
const text = n => normalize(n.parts.map(x=>typeof x==='string'?x:visibleNode(x)?text(x):'').join(''));
function* walk(n){
  if(!visibleNode(n))return;
  yield n;
  for(const child of n.children)yield* walk(child);
}
const sizeOf = value => {
  const m=value.match(/^([1-9]\d{0,2})\s*[×xхXХ]\s*([1-9]\d{0,2})\s*см$/u);
  return m?`${m[1]}×${m[2]}`:null;
};
const amountOf = value => {
  const m=value.match(/^((?:[1-9]\d{0,5}|[1-9]\d{0,2}(?: \d{3}){1,2}))\s*грн\.?$/u);
  const price=m?Number(m[1].replace(/ /g,'')):NaN;
  return Number.isSafeInteger(price)&&price>0?price:null;
};
export function readHomepagePrices(html){
  if(typeof html!=='string')return null;
  const section=sectionOf(html),root=section&&tree(section);
  if(!root)return null;
  const items={kit:[],print:[]},seen=new Set(),cards=new Set(),helpers=new Set();
  let method;
  for(const node of walk(root)){
    if(node.tag==='h2'){
      method=family.get(text(node));
      if(!method||seen.has(method.key))return null;
      seen.add(method.key);continue;
    }
    const value=text(node);
    if(node.tag==='button'&&(attr(node.raw,'class')||'').split(/\s+/).includes('cta-dynamic'))helpers.add(node);
    if(node.tag!=='p'||!Array.from(family.values()).some(x=>x.label===value))continue;
    if(!method||method.label!==value)return null;
    const card=node.parent;
    if(card.tag!=='div'||cards.has(card))return null;
    const paras=card.children.filter(x=>x.tag==='p'&&visibleNode(x));
    const descendants=[...walk(card)];
    const cta=descendants.filter(x=>x.tag==='button'&&(attr(x.raw,'class')||'').split(/\s+/).includes('cta-dynamic'));
    const prices=descendants.filter(x=>x.tag==='span'&&/грн\.?$/u.test(text(x)));
    if(paras.length!==2||paras[0]!==node||prices.length!==1||cta.length!==1)return null;
    const size=sizeOf(text(paras[1])),amount=amountOf(text(prices[0]));
    if(!size||!amount||items[method.key].some(x=>x.size===size))return null;
    cards.add(card);
    items[method.key].push({size,amount});
  }
  if(seen.size!==2||!items.kit.length||!items.print.length||cards.size!==helpers.size)return null;
  return items;
}
const formatAmount = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' грн';
export function makeBlogPriceTable(prices){
  if(!prices?.kit?.length||!prices?.print?.length)return null;
  return {
    caption:'Ціни з розділу «Ціни» Podarunok: набори за номерами та фотодрук',
    columns:['Розмір полотна','Набір за номерами','Фотодрук'],
    rows:[...new Set([...prices.kit,...prices.print].map(r=>r.size))].map(size=>{
      const kit=prices.kit.find(r=>r.size===size), print=prices.print.find(r=>r.size===size);
      return [size+' см',kit?formatAmount(kit.amount):'Уточніть',print?formatAmount(print.amount):'Уточніть'];
    }),
  };
}
