const hubs=[
 {id:'zamovlennia',alias:'za-nomeramy',title:'Як замовити',heading:'Як замовити картину за номерами з фото',intro:'Почніть із власного знімка й формату. Тут зібрані порядок замовлення, погодження ескізу та підготовка до отримання.',geo:[1,11,6,14,12,15,16,23,24,25]},
 {id:'tsiny-i-komplekt',title:'Ціни й комплектація',heading:'Ціни та комплектація наборів за номерами',intro:'Звірте розміри й ціни, перегляньте склад базового набору та з’ясуйте, що уточнити про оплату й доставку.',geo:[19,59,20,21,22,61,62,64,67]},
 {id:'vybir-foto',title:'Як вибрати фото',heading:'Як вибрати й підготувати фото для картини',intro:'Знайдіть посібник під свій кадр: портрет, родинне фото або улюбленець. Перевірте світло, різкість і межі, перш ніж надсилати файл.',geo:[26,38,44,40,45,48,49,29,32]},
 {id:'nabir-chy-druk',alias:'foto-na-polotni',title:'Набір чи фотодрук',heading:'Набір за номерами чи фотодрук на полотні',intro:'В одному випадку ви розфарбовуєте полотно, в іншому отримуєте готове зображення. Порівняйте формати, підготовку й те, як кожен варіант виглядатиме вдома.',geo:[76,77,78,80,81,82,83,84]},
 {id:'pryklady-robit',alias:'idei-podarunkiv',title:'Приклади робіт',heading:'Приклади Podarunok: улюбленець, пара й родина',intro:'Подивіться, як різні сюжети читаються на полотні. Для кожного прикладу пояснено, що на ньому видно і яку деталь варто перевірити у своєму ескізі.',geo:[7,5,39,86,88,89,91,47]}
];
// One editorial answer per customer need, pointing to the existing full guide.
const priorityAnswers=[
 [1,'Як перевірити, чи підійде моє фото?','Збільште фото: очі, ніс і контур обличчя або мордочки мають залишатися чіткими. Надішліть оригінал файлом, а не скриншот. Якщо вагаєтеся між двома кадрами, надішліть обидва для порівняння.'],
 [14,'Чи буде картина схожа на фото?','Попросіть ескіз до виготовлення і звірте очі, вираз обличчя та межі кадру. Якщо на ескізі губиться характерна риса, попросіть виправити її до погодження. Схема спрощує деталі, тож не буде точною копією фото.'],
 [25,'Який розмір полотна обрати?','Дивіться не лише на сантиметри, а й на те, скільки місця обличчя займає в кадрі. Для крупного портрета порівняйте ескізи у двох розмірах; для групового фото особливо уважно перевірте найменше обличчя.'],
 [34,'Скільки коштує набір з мого фото?','Ціна залежить від розміру полотна. У посібнику є таблиця цін Podarunok, яка використовує ті самі ціни, що й сайт. Доставку уточнюйте окремо.'],
 [38,'Що є в наборі?','У наборі Podarunok є пронумероване полотно на підрамнику, акрилові фарби й три пензлі. Це набір для самостійного малювання, а не готовий портрет.'],
 [46,'Чи встигне картина до потрібної дати?','Одразу назвіть дату, до якої потрібна картина, і місто отримання. Окремо уточніть час на погодження ескізу, виготовлення та пересилання. Дата відправлення не означає дату отримання.'],
 [79,'Що вибрати: набір чи друк на полотні?','Беріть набір, якщо хочете самі розфарбувати фото. Якщо потрібна готова картина, яку можна повісити одразу після отримання, обирайте фотодрук.']
];
const pageSize=24;
const href=h=>'/blog/'+h.id;
const pagePath=n=>n===1?'/blog':'/blog/page-'+n;
const geoToHub=new Map();
for(const h of hubs) for(const n of h.geo) if(!geoToHub.has(n))geoToHub.set(n,h);
export const blogHubFor=n=>geoToHub.get(n);
export function buildBlogLists({articles,esc,layout,card,rel,cases}) {
 const byGeo=new Map(articles.filter(a=>Number.isInteger(a.geoNumber)).map(a=>[a.geoNumber,a]));
 const routes=new Map();
 const buyerArticles=articles.filter(a=>a.buyerQuestion).sort((a,b)=>a.buyerId-b.buyerId);
 const buyerHref='/blog/pytannia-pokuptsiv';
 const buyersTile=buyerArticles.length?`<li><a href="${buyerHref}"><span>Питання покупців</span><p>Короткі відповіді та докладні посібники: фото, ескіз, розмір, ціна й доставка.</p></a></li>`:'';
 const tiles=hubs.map(h=>`<li${h.alias?` id="${h.alias}"`:''}><a href="${href(h)}"><span>${esc(h.title)}</span><p>${esc(h.intro)}</p></a></li>`).join('');
 const overview='Добірки про замовлення картин за номерами, ціни, підготовку фото й фотодрук на полотні. Посібники та приклади Podarunok.';
 const grid=items=>`<ul class="guide-grid">${items.map(card).join('')}</ul>`;
 const total=Math.ceil(articles.length/pageSize);
 const pagination=n=>{
  if(total<=1)return '';
  const visible=new Set([1,total]);
  for(let x=Math.max(1,n-2);x<=Math.min(total,n+2);x++)visible.add(x);
  if(n<=3)for(let x=1;x<=Math.min(4,total);x++)visible.add(x);
  if(n>=total-2)for(let x=Math.max(1,total-3);x<=total;x++)visible.add(x);
  let previous=0;
  const numbers=[...visible].sort((a,b)=>a-b).map(x=>{
   const gap=x>previous+1?'<span aria-hidden="true">…</span>':'';
   previous=x;
   return gap+(x===n?`<span aria-current="page" aria-label="Поточна сторінка ${x}">${x}</span>`:`<a href="${pagePath(x)}" aria-label="Сторінка ${x}">${x}</a>`);
  }).join('');
  return `<nav class="topic-nav blog-pages" aria-label="Сторінки блогу">${n>1?`<a href="${pagePath(n-1)}" rel="prev">← Попередня</a>`:''}${numbers}${n<total?`<a href="${pagePath(n+1)}" rel="next">Наступна →</a>`:''}</nav>`;
 };
 const rootBody=`<section id="guides" class="guides"><div class="wrap"><p class="eyebrow">Поради Podarunok</p><h1>Картини з фото: посібники та приклади</h1><p class="lede">${esc(overview)}</p><nav aria-label="Теми блогу"><ul class="blog-hub-grid">${tiles}${buyersTile}<li><a href="/blog/alsoasked"><span>Картини з фото: запитання й відповіді</span><p>22 поради про формати, замовлення та малювання за номерами.</p></a></li><li><a href="/blog/atp-savety"><span>Фото на полотні: практичні поради</span><p>Вибір сюжету, підготовка фото, розміри та оформлення замовлення.</p></a></li></ul></nav><section class="guide-topic" aria-labelledby="latest-guides"><h2 id="latest-guides">Статті блогу</h2>${grid(articles.slice(0,pageSize))}${pagination(1)}</section></div></section>`;
 routes.set('/blog',layout('Картини з фото: посібники, ціни та приклади',overview,'/blog',rootBody));
 const breadcrumb=(name)=>`<nav class="crumbs" aria-label="Шлях до сторінки"><a href="/">Головна</a><span aria-hidden="true">/</span><a href="/blog">Блог</a><span aria-hidden="true">/</span><span aria-current="page">${esc(name)}</span></nav>`;
 const shell=(name,intro,body)=>`<section class="guides"><div class="wrap">${breadcrumb(name)}<h1>${esc(name)}</h1><p class="lede">${esc(intro)}</p>${body}</div></section>`;
 if(buyerArticles.length){
  const clusters=new Map();
  for(const a of buyerArticles){if(!clusters.has(a.buyerCluster))clusters.set(a.buyerCluster,[]);clusters.get(a.buyerCluster).push(a);}
  const groups=[...clusters];
  const jumps=`<nav aria-label="Теми запитань" class="topic-nav">${groups.map(([name],i)=>`<a href="#topic-${i+1}">${esc(name)}</a>`).join('')}</nav>`;
  const byBuyerId=new Map(buyerArticles.map(a=>[a.buyerId,a]));
  const quick=priorityAnswers.map(([id,question,answer])=>{
   const guide=byBuyerId.get(id);
   if(!guide)throw new Error('Missing priority buyer guide '+id);
   return `<li><article><h3>${esc(question)}</h3><p>${esc(answer)}</p><a href="${rel(guide)}" aria-label="${esc('Докладний посібник: '+guide.buyerQuestion)}">Докладніше <span aria-hidden="true">→</span></a></article></li>`;
  }).join('');
  const quickAnswers=`<section class="guide-topic" aria-labelledby="quick-answers"><h2 id="quick-answers">Що варто знати перед замовленням</h2><ul class="buyer-quick-grid">${quick}</ul></section>`;
  const petRoute=`<aside class="blog-key-guide"><p class="eyebrow">Окремий посібник для власників тварин</p><h2><a href="/kartyna-za-nomeramy-z-foto-uliublentsia">Картина за номерами з фото улюбленця</a></h2><p>Подивіться, як підготувати фото собаки чи кота, і надішліть свій кадр для безкоштовного ескізу.</p></aside>`;
  const content=groups.map(([name,members],i)=>`<section id="topic-${i+1}" class="guide-topic buyer-topic-group" aria-labelledby="buyer-topic-${i+1}"><h2 id="buyer-topic-${i+1}">${esc(name)}</h2><ul class="buyer-guide-list">${members.map(a=>`<li><a href="${rel(a)}">${esc(a.buyerQuestion)}</a></li>`).join('')}</ul></section>`).join('');
  const heading='Питання про картини за номерами й фотодрук';
  const intro='Як перевірити фото, погодити ескіз, підібрати розмір і підготувати подарунок до потрібної дати. Почніть із коротких відповідей або оберіть свою тему.';
  const directory=`<section class="guide-topic" aria-labelledby="question-directory"><h2 id="question-directory">Усі питання за темами</h2>${jumps}</section>${content}`;
  routes.set(buyerHref,layout(heading,intro,buyerHref,shell(heading,intro,quickAnswers+petRoute+directory)));
 }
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
  const body=shell(h.heading,h.intro,`${extra}${featured}<section class="guide-topic" aria-labelledby="theme-guides"><h2 id="theme-guides">Посібники за темою</h2>${grid(list.slice(1))}</section><p><a class="blog-list-link" href="/blog#latest-guides">Переглянути всі статті блогу →</a></p>`);
  routes.set(href(h),layout(h.heading,h.intro,href(h),body));
 }
 for(let n=2;n<=total;n++){
  const title=`Статті блогу Podarunok: сторінка ${n}`;
  const description=`Статті про картини за номерами, вибір фото й друк на полотні. Сторінка ${n} з ${total} у блозі Podarunok.`;
  routes.set(pagePath(n),layout(title,description,pagePath(n),shell(title,description,grid(articles.slice((n-1)*pageSize,n*pageSize))+pagination(n))));
 }
 return routes;
}
