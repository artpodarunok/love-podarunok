import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildBlogLists, blogHubFor} from './blog-navigation.mjs';
import {readHomepagePrices, makeBlogPriceTable} from './blog-price-source.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const site='https://love-podarunok.vercel.app';
const live=process.argv.includes('--publish');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const text=(s,min,max)=>typeof s==='string'&&[...s.trim()].length>=min&&[...s.trim()].length<=max;
const write=(file,data)=>fs.writeFileSync(path.join(root,file),data);
const homepage=fs.readFileSync(path.join(root,'index.html'),'utf8');
const homepagePrices=readHomepagePrices(homepage);
// Keep the consent defaults and the container in sync with the storefront.
const googleTag=homepage.match(/<!-- Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/)?.[0];
if(!googleTag) throw new Error('Missing Google Tag Manager block in index.html');
const homepagePriceTable=makeBlogPriceTable(homepagePrices);
const rel=a=>'/blog/'+a.slug, seen={title:new Set(),description:new Set(),buyerId:new Set()};
const articles=fs.readdirSync(path.join(root,'content/blog')).filter(f=>f.endsWith('.json')).flatMap(f=>{
 const a=JSON.parse(fs.readFileSync(path.join(root,'content/blog',f),'utf8'));
 const check=(ok,what)=>{if(!ok)throw new Error(f+': '+what)};
 check(a&&['draft','published'].includes(a.status),'status');
 if(a.status==='draft')return [];
 check(typeof a.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)&&a.slug.length<=80&&a.slug!=='index'&&f===a.slug+'.json','slug');
 for(const [k,min,max] of [['title',10,a.exactPrompt===true?120:95],['description',35,200]]) {
  check(text(a[k],min,max)&&!seen[k].has(a[k].trim()),k);seen[k].add(a[k].trim());
 }
 check(text(a.keyword,3,160),'keyword');
 if(a.buyerId!==undefined){
  check(Number.isInteger(a.buyerId)&&a.buyerId>0&&a.buyerId<=94&&!seen.buyerId.has(a.buyerId),'buyer guide ID');seen.buyerId.add(a.buyerId);
  check(text(a.buyerQuestion,10,180)&&text(a.buyerCluster,3,100)&&text(a.buyerAnswer,45,650),'buyer question and direct answer');
 }

 check(/^\d{4}-\d{2}-\d{2}$/.test(a.date)&&Number.isFinite(Date.parse(a.date))&&new Date(a.date).toISOString().slice(0,10)===a.date&&a.date<=new Date().toISOString().slice(0,10),'date');
 if(a.dateModified!==undefined)check(typeof a.dateModified==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(a.dateModified)&&Number.isFinite(Date.parse(a.dateModified))&&new Date(a.dateModified).toISOString().slice(0,10)===a.dateModified&&a.dateModified>=a.date&&a.dateModified<=new Date().toISOString().slice(0,10),'dateModified');
 if(a.sources!==undefined)check(Array.isArray(a.sources)&&a.sources.length>0&&a.sources.length<=6&&a.sources.every(v=>v&&text(v.label,5,150)&&typeof v.url==='string'&&(/^https:\/\/(?:zakon\.rada\.gov\.ua|dpss\.gov\.ua|nipo\.gov\.ua|mfa\.gov\.ua|www\.ume\.in\.ua|brushme\.com\.ua|cotmone\.com\.ua|moyakartina\.com|po-nomeram\.com\.ua|novaposhta\.ua|docs\.videolan\.me|www\.smofa\.org|love-podarunok\.vercel\.app)\/[A-Za-z0-9_.%?#/&=+:-]*$/.test(v.url)||/^https:\/\/www\.instagram\.com\/reel\/[A-Za-z0-9_-]+\/$/.test(v.url))),'sources');
 if(a.faq!==undefined)check(Array.isArray(a.faq)&&a.faq.length>=1&&a.faq.length<=8&&a.faq.every(x=>Array.isArray(x)&&x.length===2&&text(x[0],5,150)&&text(x[1],12,700)),'FAQ');
 if(a.priceTableFromHomepage!==undefined)check(a.priceTableFromHomepage===true&&a.factTable===undefined,'homepage price source');
 if(a.factTable!==undefined){const t=a.factTable;check(t&&text(t.caption,5,150)&&Array.isArray(t.columns)&&t.columns.length>=2&&t.columns.length<=3&&t.columns.every(x=>text(x,2,80))&&Array.isArray(t.rows)&&t.rows.length>=2&&t.rows.length<=12&&t.rows.every(r=>Array.isArray(r)&&r.length===t.columns.length&&r.every(x=>text(x,2,160))),'factTable');}
 check(typeof a.image==='string'&&/^\/assets\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:svg|webp|png|jpg|jpeg)$/.test(a.image)&&fs.existsSync(path.join(root,a.image.slice(1)))&&text(a.imageAlt,8,180),'cover');
 if(a.imageCaption!==undefined)check(text(a.imageCaption,8,220),'cover caption');
 if(a.imageWidth!==undefined||a.imageHeight!==undefined)check(Number.isInteger(a.imageWidth)&&Number.isInteger(a.imageHeight)&&a.imageWidth>=200&&a.imageWidth<=2400&&a.imageHeight>=200&&a.imageHeight<=2400,'cover dimensions');
 check(Array.isArray(a.sections)&&a.sections.length>=2&&a.sections.length<=10&&a.sections.every(s=>s&&text(s.heading,3,130)&&Array.isArray(s.paragraphs)&&s.paragraphs.length&&s.paragraphs.every(p=>text(p,12,1800))),'sections');
 check(text(a.sections.flatMap(s=>s.paragraphs).join(' '),1200,5000),'body length');
 check(a.cta&&text(a.cta.label,3,100)&&['/#order','/#prices'].includes(a.cta.href),'CTA');
 return [a];
}).sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug));
if(!articles.length)throw new Error('No validated articles.');
const groups=[
 {id:'za-nomeramy',title:'Картини за номерами з фото',description:'Від вибору знімка й розміру до першого мазка.'},
 {id:'foto-na-polotni',title:'Фото на полотні',description:'Як підготувати файл до друку й підібрати фотокартину для кімнати.'},
 {id:'idei-podarunkiv',title:'Подарунки та сімейні фото',description:'Як обрати формат подарунка й використати пам’ятні знімки.'}
];
const bySlug=new Map(articles.map(a=>[a.slug,a]));
const inlinePattern=/\[\[([a-z0-9-]+)\|([^\[\]<>]+)\]\]/g;
for(const a of articles){
 const hint=a.keyword+' '+a.title;
 a.topic??=/подарун|стар[а-яіїє]+ фото|чи набір/i.test(hint)?'idei-podarunkiv':/полотні|полотн[оі]|холст|друк/.test(hint)&&!/за номерами/.test(hint)?'foto-na-polotni':'za-nomeramy';
 if(!groups.some(g=>g.id===a.topic))throw new Error(a.slug+': unknown topic');
 const links=a.sections.flatMap(s=>s.paragraphs.flatMap(p=>Array.from(p.matchAll(inlinePattern),m=>m[1])));
 if(a.sections.some(s=>s.paragraphs.some(p=>/\[\[|\]\]/.test(p.replace(inlinePattern,'')))))throw new Error(a.slug+': malformed inline link');
 if(a.related!==undefined&&(!Array.isArray(a.related)||a.related.length>3||new Set(a.related).size!==a.related.length))throw new Error(a.slug+': invalid related list');
 if([...links,...(a.related??[])].some(slug=>slug===a.slug||!bySlug.has(slug)))throw new Error(a.slug+': broken or self internal link');
 if(a.visual!==undefined&&!['formats','crop'].includes(a.visual))throw new Error(a.slug+': unknown visual');
}
const inline=(p,strong=false)=>{
 const text=t=>strong?t.split(/(\*\*[^*\n]+\*\*)/g).map(x=>x.startsWith('**')&&x.endsWith('**')?'<strong>'+esc(x.slice(2,-2))+'</strong>':esc(x)).join(''):esc(t);
 let out='',i=0;
 for(const m of p.matchAll(inlinePattern)){
  out+=text(p.slice(i,m.index))+`<a href="${rel(bySlug.get(m[1]))}">${esc(m[2])}</a>`;
  i=m.index+m[0].length;
 }
 return out+text(p.slice(i));
};
const crumbItems=a=>[
 {name:'Головна',url:site+'/'},{name:'Блог',url:site+'/blog'},{name:a.title,url:site+rel(a)}
];
const schema=a=>JSON.stringify({'@context':'https://schema.org','@graph':[
 {'@type':'BlogPosting','@id':site+rel(a)+'#article',mainEntityOfPage:site+rel(a),headline:a.title,description:a.description,image:[site+a.image],datePublished:a.date,...(a.dateModified?{dateModified:a.dateModified}:{}),inLanguage:'uk',...((a.geoNumber||a.buyerId||a.editorial===true)?{author:{'@type':'Organization',name:'Podarunok',url:site+'/'}}:{}),publisher:{'@type':'Organization',name:'Podarunok',url:site+'/'}},
 {'@type':'BreadcrumbList',itemListElement:crumbItems(a).map((c,index)=>({'@type':'ListItem',position:index+1,name:c.name,item:c.url}))}
]}).replace(/</g,'\\u003c');
const blogCover={image:'/assets/blog/guide-3-family-canvas.webp',imageAlt:'Фотокартина із сімейним портретом у світлому інтер’єрі'};
const layout=(title,desc,url,body,a,share=a??blogCover)=>`<!doctype html><html lang="uk"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${live?googleTag+'\n':''}<title>${esc(title)} | Podarunok</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${site+url}">${live?'':'<meta name="robots" content="noindex, nofollow">'}
<meta property="og:type" content="${a?'article':'website'}"><meta property="og:locale" content="uk_UA">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${site+url}">${share&&!share.image.endsWith('.svg')?`<meta property="og:image" content="${site+esc(share.image)}"><meta property="og:image:alt" content="${esc(share.imageAlt)}">`:''}
${a?`<script type="application/ld+json">${schema(a)}</script>`:''}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&amp;family=Playfair+Display:ital,wght@0,700;1,600&amp;display=swap">
<link rel="stylesheet" href="/assets/styles-Bolbdqb4.css"><link rel="stylesheet" href="/blog/style.css"></head><body class="pod-blog"><!-- generated by build-blog -->
<div class="brand-strip">Ескіз картини безкоштовно · Доставка по Україні</div>
<header class="site-top"><div class="wrap site-head"><a class="wordmark" href="/" aria-label="Podarunok: головна">Podarunok<span>.</span></a>
<nav class="site-nav" aria-label="Основна навігація"><a href="/#how">Як це працює</a><a href="/#prices">Ціни</a><a href="/#works">Роботи</a><a href="/blog"${a?'':' aria-current="page"'}>Блог</a></nav>
<a class="button button-small" href="/#order">Замовити <span aria-hidden="true">→</span></a></div></header>
<main>${body}</main><footer class="site-foot"><div class="wrap foot-row"><a class="wordmark" href="/">Podarunok<span>.</span></a><nav aria-label="Посилання в підвалі"><a href="/#contacts">Контакти</a><a href="/privacy.html">Конфіденційність</a></nav></div></footer></body></html>\n`;
const cover=(a,lazy=false)=>`<img width="${a.imageWidth??900}" height="${a.imageHeight??450}" ${lazy?'loading="lazy" ':''}decoding="async" src="${esc(a.image)}" alt="${esc(a.imageAlt)}">`;
const out=path.join(root,'blog');fs.mkdirSync(out,{recursive:true});
const card=a=>`<li><a class="card" href="${rel(a)}">${cover(a,true)}<div class="card-copy"><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p><span class="read-more">Читати статтю <span aria-hidden="true">→</span></span></div></a></li>`;
const caseExamples=JSON.parse(fs.readFileSync(path.join(root,'content/blog-examples.json'),'utf8'));
if(!Array.isArray(caseExamples)||caseExamples.some(c=>!c||!text(c.title,5,140)||!text(c.type,5,85)||!text(c.alt,8,200)||!text(c.decision,20,500)||!/^\/assets\/blog\/[a-z0-9-]+\.webp$/.test(c.src)||!fs.existsSync(path.join(root,c.src.slice(1)))||!Number.isInteger(c.width)||!Number.isInteger(c.height)||!text(c.sourceLabel,7,150)||!/^https:\/\/(?:love-podarunok\.vercel\.app|podarunoks\.site|www\.instagram\.com)\/[A-Za-z0-9_.%?#/&=+:-]*$/.test(c.sourceUrl))) {
 throw new Error('Invalid blog example data');
}
const listings=buildBlogLists({articles,esc,layout,card,rel,cases:caseExamples});
const toFile=url=>url.slice(1)+'.html';
const expected=new Set([...articles.map(a=>a.slug+'.html'),...Array.from(listings.keys()).filter(x=>x.startsWith('/blog/')).map(x=>x.slice(6)+'.html')]);
if(expected.size!==articles.length+listings.size-1)throw new Error('Blog article or listing route collision');
for (const f of fs.readdirSync(out)) {
 const p=path.join(out,f);
 if(f.endsWith('.html')&&!expected.has(f)&&fs.lstatSync(p).isFile()&&fs.readFileSync(p,'utf8').includes('<!-- generated by build-blog -->'))fs.unlinkSync(p);
}
for(const [url,html] of listings)write(toFile(url),html);
const related=a=>{
 const preferred=a.related??articles.filter(b=>b.slug!==a.slug&&b.topic===a.topic).slice(0,3).map(b=>b.slug);
 return preferred.length?`<aside class="related-guides" aria-labelledby="related-heading"><h2 id="related-heading">Читайте також</h2><ul>${preferred.map(slug=>{const b=bySlug.get(slug);return `<li><a href="${rel(b)}">${esc(a.geoNumber?(b.geoLinkLabel??b.title):(b.relatedLabel??b.geoLinkLabel??b.title))}</a></li>`;}).join('')}</ul></aside>`:'';
};
const sources=a=>a.sources?.length?`<aside class="related-guides" aria-labelledby="sources-heading"><h2 id="sources-heading">Джерела й умови</h2><ul>${a.sources.map(v=>`<li><a href="${esc(v.url)}">${esc(v.label)}</a></li>`).join('')}</ul></aside>`:'';
const renderFactTable=t=>t?`<div class="geo-fact-scroll"><table class="geo-fact-table"><caption>${esc(t.caption)}</caption><thead><tr>${t.columns.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map((x,i)=>i===0?`<th scope="row">${esc(x)}</th>`:`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
const factTable=a=>a.priceTableFromHomepage?(homepagePriceTable?renderFactTable(homepagePriceTable):'<p><a href="/#prices">Перевірити актуальні ціни на сайті Podarunok</a></p>'):renderFactTable(a.factTable);
const hubLink=a=>{const h=blogHubFor(a.geoNumber);return h?'<p class="blog-article-hub">Тема: <a href="/blog/'+h.id+'">'+esc(h.title)+'</a></p>':'';};
const sample=(a,label,kind='')=>`<figure>${cover(a,true).replace('<img ',`<img class="${kind}" `)}<figcaption>${label}</figcaption></figure>`;
const visuals={
 formats:()=>`<div class="blog-examples">${sample(bySlug.get('kartyna-na-polotni-v-interieri'),'Друк на полотні: готова фотокартина')}${sample(bySlug.get('shcho-vkhodyt-u-nabir'),'Картина за номерами: полотно розфарбовують пензлем')}</div>`,
 crop:a=>`<div class="blog-examples crop-examples">${sample(a,'Квадрат: видно більше знімка по висоті','crop-square')}${sample(a,'Широкий формат: частина кадру зверху й знизу обрізається','crop-wide')}</div>`
};
for(const a of articles) {
 const answerHeading=a.buyerQuestion&&a.title.trim()!==a.buyerQuestion.trim()?'<h2>'+esc(a.buyerQuestion)+'</h2>':'';
 const kitPrices=homepagePrices?.kit?.map(p=>p.amount).filter(Number.isFinite)??[];
 const priceAnswer=a.buyerId===34&&kitPrices.length?` У Podarunok ціни на набори зазначених розмірів: від ${Math.min(...kitPrices)} до ${Math.max(...kitPrices)} грн. Доставку уточніть окремо.`:'';
 const buyerAnswer=a.buyerQuestion?'<div class="buyer-answer">'+answerHeading+'<p>'+esc(a.buyerAnswer+priceAnswer)+'</p></div>':'';
 const buyerNav=a.buyerQuestion?'<p class="blog-article-hub"><a href="/blog/pytannia-pokuptsiv">Усі питання покупців</a></p>':'';
 const sections=a.sections.map((s,i)=>`<section><h2>${esc(s.heading)}</h2>${s.paragraphs.map(p=>`<p>${inline(p,a.exactPrompt===true)}</p>`).join('')}${i===0?factTable(a):''}${a.visual&&i===1?visuals[a.visual](a):''}</section>`).join('');
 const faq=a.faq?.length?'<section><h2>Часті запитання</h2>'+a.faq.map(([q,v])=>'<h3>'+esc(q)+'</h3><p>'+esc(v)+'</p>').join('')+'</section>':'';
 const body=`<article class="guide-article"><section class="article-hero"><div class="reading"><nav class="crumbs" aria-label="Шлях до статті"><a href="/">Головна</a><span aria-hidden="true">/</span><a href="/blog">Блог</a><span aria-hidden="true">/</span><span aria-current="page">${esc(a.title)}</span></nav><p class="pill">${esc(groups.find(g=>g.id===a.topic).title)}</p><h1>${esc(a.title)}</h1><p class="lede">${esc(a.description)}</p>${buyerAnswer}<time datetime="${a.date}">${new Intl.DateTimeFormat('uk-UA',{dateStyle:'long',timeZone:'UTC'}).format(new Date(a.date))}</time>${a.dateModified&&a.dateModified!==a.date?`<p>Оновлено <time datetime="${a.dateModified}">${new Intl.DateTimeFormat('uk-UA',{dateStyle:'long',timeZone:'UTC'}).format(new Date(a.dateModified))}</time></p>`:''}<figure class="article-photo">${cover(a)}${a.imageCaption?`<figcaption>${esc(a.imageCaption)}</figcaption>`:''}</figure></div></section><div class="reading prose">${sections}${faq}${buyerNav}${hubLink(a)}${sources(a)}${related(a)}<aside class="order-box"><p class="eyebrow">Створіть свою картину</p><h2>Перетворіть улюблене фото на картину</h2><a class="button" href="${a.cta.href}">${esc(a.cta.label)} <span aria-hidden="true">→</span></a></aside><a class="back" href="/blog">← Усі статті</a></div></article>`;
 write('blog/'+a.slug+'.html',layout(a.title,a.description,rel(a),body,a));
}
if(live){
 const set=['/','/kartyna-za-nomeramy-z-foto-uliublentsia',...listings.keys(),...articles.map(rel),...JSON.parse(fs.readFileSync(path.join(root,'content/alsoasked-publication.json'),'utf8')).map(([url])=>url),...JSON.parse(fs.readFileSync(path.join(root,'content/atp-publication.json'),'utf8'))];
 write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+set.map(p=>{const a=bySlug.get(p.replace(/^\/blog\//,''));const d=a?.dateModified??((a?.geoNumber||a?.buyerId)?a.date:null);return '  <url><loc>'+site+p+'</loc>'+(d?'<lastmod>'+d+'</lastmod>':'')+'</url>';}).join('\n')+'\n</urlset>\n');
 const rp=path.join(root,'robots.txt'),old=fs.existsSync(rp)?fs.readFileSync(rp,'utf8'):'User-agent: *\nAllow: /\n';
 const line='Sitemap: '+site+'/sitemap.xml';if(!old.split(/\r?\n/).includes(line))write('robots.txt',old.trimEnd()+'\n\n'+line+'\n');
}
console.log(`Built ${articles.length} articles (${live?'indexable build; no deployment':'private preview; noindex'}).`);
