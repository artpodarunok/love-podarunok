const hubs=[
 {id:'zamovlennia',alias:'za-nomeramy',title:'Як замовити',heading:'Як замовити картину за номерами з фото',intro:'Почніть із власного знімка й формату. Тут зібрані порядок замовлення, погодження ескізу та підготовка до отримання.',geo:[1,11,6,14,12,15,16,23,24,25]},
 {id:'tsiny-i-komplekt',title:'Ціни й комплектація',heading:'Ціни та комплектація наборів за номерами',intro:'Звірте розміри й ціни, перегляньте склад базового набору та з’ясуйте, що уточнити про оплату й доставку.',geo:[19,59,20,21,22,61,62,64,67]},
 {id:'vybir-foto',title:'Як вибрати фото',heading:'Як вибрати й підготувати фото для картини',intro:'Знайдіть посібник під свій кадр: портрет, родинне фото або улюбленець. Перевірте світло, різкість і межі, перш ніж надсилати файл.',geo:[26,38,44,40,45,48,49,29,32]},
 {id:'nabir-chy-druk',alias:'foto-na-polotni',title:'Набір чи фотодрук',heading:'Набір за номерами чи фотодрук на полотні',intro:'В одному випадку ви розфарбовуєте полотно, в іншому отримуєте готове зображення. Порівняйте формати, підготовку й те, як кожен варіант виглядатиме вдома.',geo:[76,77,78,80,81,82,83,84]},
 {id:'pryklady-robit',alias:'idei-podarunkiv',title:'Приклади робіт',heading:'Приклади Podarunok: улюбленець, пара й родина',intro:'Подивіться, як різні сюжети читаються на полотні. Для кожного прикладу пояснено, що на ньому видно і яку деталь варто перевірити у своєму ескізі.',geo:[7,5,39,86,88,89,91,47]}
];
const pageSize=24;
const href=h=>'/blog/'+h.id;
const archivePath=n=>n===1?'/blog/arkhiv':'/blog/arkhiv-'+n;
const geoToHub=new Map();
for(const h of hubs) for(const n of h.geo) if(!geoToHub.has(n))geoToHub.set(n,h);
export const blogHubFor=n=>geoToHub.get(n);
export function buildBlogLists({articles,esc,layout,card,rel,cases}) {
 const byGeo=new Map(articles.filter(a=>Number.isInteger(a.geoNumber)).map(a=>[a.geoNumber,a]));
 const routes=new Map();
 const tiles=hubs.map(h=>`<li${h.alias?` id="${h.alias}"`:''}><a href="${href(h)}"><span>${esc(h.title)}</span><p>${esc(h.intro)}</p></a></li>`).join('');
 const overview='Добірки про замовлення картин за номерами, ціни, підготовку фото й фотодрук на полотні. Посібники та приклади Podarunok.';
 const grid=items=>`<ul class="guide-grid">${items.map(card).join('')}</ul>`;
 const rootBody=`<section id="guides" class="guides"><div class="wrap"><p class="eyebrow">Поради Podarunok</p><h1>Картини з фото: посібники та приклади</h1><p class="lede">${esc(overview)}</p><nav aria-label="Теми блогу"><ul class="blog-hub-grid">${tiles}</ul></nav><section class="guide-topic" aria-labelledby="latest-guides"><h2 id="latest-guides">Нещодавно опубліковане</h2>${grid(articles.slice(0,6))}<p><a class="blog-archive-link" href="${archivePath(1)}">Усі статті: архів блогу →</a></p></section></div></section>`;
 routes.set('/blog',layout('Картини з фото: посібники, ціни та приклади',overview,'/blog',rootBody));
 const breadcrumb=(name)=>`<nav class="crumbs" aria-label="Шлях до сторінки"><a href="/">Головна</a><span aria-hidden="true">/</span><a href="/blog">Блог</a><span aria-hidden="true">/</span><span aria-current="page">${esc(name)}</span></nav>`;
 const shell=(name,intro,body)=>`<section class="guides"><div class="wrap">${breadcrumb(name)}<h1>${esc(name)}</h1><p class="lede">${esc(intro)}</p>${body}</div></section>`;
 let casesBlock='';
 if(cases.length) {
  const c=cases.map(x=>`<li><figure><img src="${esc(x.src)}" alt="${esc(x.alt)}" width="${x.width}" height="${x.height}" loading="lazy" decoding="async"><figcaption><span class="blog-example-badge">${esc(x.type)}</span><h3>${esc(x.title)}</h3><p>${esc(x.decision)}</p><a href="${esc(x.sourceUrl)}">${esc(x.sourceLabel)}</a></figcaption></figure></li>`).join('');
  casesBlock=`<section class="guide-topic" aria-labelledby="case-gallery"><h2 id="case-gallery">На що дивитися в прикладах</h2><ul class="blog-case-grid">${c}</ul><p class="topic-description">Показані приклади композиції й вигляду полотна. Там, де не показано всі етапи однієї роботи, це не порівняння «до й після».</p></section>`;
 }
 for (const h of hubs) {
  const list=h.geo.map(n=>byGeo.get(n)).filter(Boolean);
  if(!list.length) continue;
  const lead=list[0]; const extra=h.id==='pryklady-robit'?casesBlock:'';
  const featured=`<aside class="blog-key-guide"><p class="eyebrow">Почніть звідси</p><h2><a href="${rel(lead)}">${esc(lead.title)}</a></h2><p>${esc(lead.description)}</p></aside>`;
  const body=shell(h.heading,h.intro,`${extra}${featured}<section class="guide-topic" aria-labelledby="theme-guides"><h2 id="theme-guides">Посібники за темою</h2>${grid(list.slice(1))}</section><p><a class="blog-archive-link" href="${archivePath(1)}">Переглянути всі статті →</a></p>`);
  routes.set(href(h),layout(h.heading,h.intro,href(h),body));
 }
 const total=Math.ceil(articles.length/pageSize);
 for(let n=1;n<=total;n++){
  const title=n===1?'Архів блогу Podarunok':`Архів блогу Podarunok: сторінка ${n}`;
  const description=`Статті Podarunok: картини за номерами, підготовка фото, друк на полотні та ідеї подарунків. Сторінка ${n} з ${total}.`;
  const nums=[...new Set([1,total,n-1,n,n+1])].filter(x=>x>=1&&x<=total).sort((a,b)=>a-b);
  const pagination=`<nav class="topic-nav blog-pages" aria-label="Сторінки архіву">${n>1?`<a href="${archivePath(n-1)}" rel="prev">← Попередня</a>`:''}${nums.map(x=>x===n?`<span aria-current="page">${x}</span>`:`<a href="${archivePath(x)}" aria-label="Сторінка ${x}">${x}</a>`).join('')}${n<total?`<a href="${archivePath(n+1)}" rel="next">Наступна →</a>`:''}</nav>`;
  routes.set(archivePath(n),layout(title,description,archivePath(n),shell(title,description,grid(articles.slice((n-1)*pageSize,n*pageSize))+pagination)));
 }
 return routes;
}
