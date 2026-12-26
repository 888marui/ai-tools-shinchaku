// ビルド結果の最低限の検査：node build.js のあとに node check.js（GitHub Actions でも実行）
// 1) 構造化データ（JSON-LD）がJSONとして読める 2) サイト内リンクの切れがない 3) 404.html があり noindex
// 4) sitemap.xml がある 5) 未置換のプレースホルダ・空の href がない
// 6) data/hubs.json のハブ記事と個別記事が互いにリンクしている（2026-11-03）
const fs=require('fs'),path=require('path');
const BASE=(process.env.BASE_URL||'https://ai-shinchaku.com')+'/';
// <wbr>（文節の切れ目・ゼロ幅）は文面の照合のじゃまになるので、読み込み時に外す。<wbr> 自体の検査は 12) で生のHTMLを読む
const rd=f=>fs.readFileSync(f,'utf8').replace(/<wbr>/g,'');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const errs=[];const err=(f,m)=>errs.push(`${f}: ${m}`);
if(!fs.existsSync('dist/index.html')){console.error('dist/index.html がない（ビルド失敗？）');process.exit(1)}
if(!fs.existsSync('dist/sitemap.xml'))err('dist','sitemap.xml がない');
const files=walk('dist').filter(f=>f.endsWith('.html'));
let links=0,ld=0;
for(const f of files){
  const h=rd(f);const rel=path.relative('dist',f);
  if(/\{\{[A-Z]+\}\}/.test(h))err(rel,'未置換のプレースホルダ');
  if(/href=""/.test(h))err(rel,'空の href');
  for(const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){
    ld++;try{JSON.parse(m[1])}catch(e){err(rel,'JSON-LD が読めない: '+e.message)}
  }
  if(rel==='404.html'&&!/<meta name="robots" content="noindex/.test(h))err(rel,'noindex がない');
  const body=h.replace(/<script[\s\S]*?<\/script>/g,'');
  for(const m of body.matchAll(/<a\s[^>]*href="([^"#?]*)(?:[#?][^"]*)?"/g)){
    let u=m[1];if(!u||/^(https?:|mailto:|tel:|\/\/)/.test(u)&&!u.startsWith(BASE))continue;
    if(u.startsWith(BASE))u='/'+u.slice(BASE.length);
    const t=decodeURIComponent(u.startsWith('/')?path.join('dist',u):path.join(path.dirname(f),u));
    links++;
    const ok=fs.existsSync(t)&&(fs.statSync(t).isFile()||fs.existsSync(path.join(t,'index.html')));
    if(!ok)err(rel,'リンク切れ: '+m[1]);
  }
}
if(!fs.existsSync('dist/404.html'))err('dist','404.html がない');
// ハブ⇔個別記事：個別記事からハブへ、ハブから個別記事へ、どちらもリンクがあること（noindex・存在しない記事は対象外）
{const HUBS=require('./data/hubs.json');const page=s=>`dist/articles/${s}/index.html`;const has=(s,to)=>new RegExp(`href="(\\.\\./|/articles/|${BASE.replace(/[.]/g,'\\.')}articles/)${to}/"`).test(rd(page(s)));const idx=s=>fs.existsSync(page(s))&&!/<meta name="robots" content="noindex/.test(rd(page(s)));
 for(const [h,[,ms]] of Object.entries(HUBS)){if(!idx(h)){err('hubs.json','ハブの記事がない: '+h);continue}for(const m of ms){if(!idx(m))continue;if(!has(m,h))err(`articles/${m}/`,'ハブへのリンクがない: '+h);if(!has(h,m))err(`articles/${h}/`,'個別記事へのリンクがない: '+m)}}}
// 7) 広告リンク（2026-11-06）：data/tools.json の affiliate.url は許可した提供元のドメインだけ。
//    出力HTMLでは、広告リンクに rel="sponsored nofollow"、広告リンクのあるページに「PR」表記があること
{const AD_HOSTS=[/^px\.a8\.net$/,/^af\.moshimo\.com$/,/^[a-z0-9-]+\.cello\.so$/,
  // 以下は 2026-11-05 時点で tools.json にすでに入っていた紹介リンク（提供元は運営者が確認する）
  /^try\.elevenlabs\.io$/,/^invideo\.sjv\.io$/,
  // 楽天アフィリエイトの短縮リンク（noindex の rakuyoko-rakuten-ichiba-shoukai で使用。tools.json には使わない）
  /^a\.r10\.to$/,
  // afb（カスペルスキー。2026-11-17 に記事本文の広告リンクとして追加。tools.json には未掲載）
  /^t\.afi-b\.com$/,
  // Awin（Timekettle W4。2026-11-27 に tools.json へ追加）
  /^www\.awin1\.com$/];
 const isAd=u=>{try{const x=new URL(u.replace(/&amp;/g,'&'));return AD_HOSTS.some(r=>r.test(x.hostname))||x.hostname==='fliki.ai'&&x.searchParams.has('via')||x.hostname==='opus.pro'&&x.searchParams.has('via')/* OpusClip公式パートナープログラム（2026-12-21承認、via付きのみ） */||x.hostname==='muse.ai'&&x.pathname.startsWith('/join')/* Muse 紹介プログラム（運営者の紹介リンクは /join のみ。2026-11-08 追加） */}catch(e){return false}};
 for(const t of require('./data/tools.json')){if(!t.affiliate)continue;const a=t.affiliate;
  if(!a.url||!isAd(a.url))err('tools.json',`${t.slug}: affiliate.url が許可した提供元のドメインではない: ${a.url}`);
  if(!a.asp)err('tools.json',`${t.slug}: affiliate.asp（提供元）がない`);}
 // Amazonアソシエイト（直接・2026-11-13）：AD_HOSTS とは別に、amazon.co.jp/dp/<ASIN>?tag=aishinchaku-22 の形だけを許可する。短縮URL・検索結果・他のパラメータは不可
const AMZ_TAG='aishinchaku-22',AMZ_SENT='Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。',AMZ_NOTE='価格・在庫はAmazonの商品ページで確認してください。';
const isAmzHost=u=>{try{const x=new URL(u.replace(/&amp;/g,'&'));return !/(^|\.)aws\.amazon\.com$/.test(x.hostname)&&/(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+|a\.co|amazon-adsystem\.com)$/.test(x.hostname)}catch(e){return false}}; // aws.amazon.com・docs.aws.amazon.com はAWS公式ページ（Amazon Transcribe等）で、アソシエイトリンクではない（2026-12-27）
const amzErrs=(rel,tag,href,r)=>{let x;try{x=new URL(href.replace(/&amp;/g,'&'))}catch(e){return err(rel,'Amazon リンクが読めない: '+href)}
 if(x.protocol!=='https:'||x.hostname!=='www.amazon.co.jp'||!/^\/dp\/[A-Z0-9]{10}$/.test(x.pathname))err(rel,'Amazon リンクは https://www.amazon.co.jp/dp/<ASIN> だけ（短縮URL・検索結果・他ドメインは不可）: '+href);
 else if([...x.searchParams.keys()].join()!=='tag'||x.searchParams.get('tag')!==AMZ_TAG||x.hash)err(rel,'Amazon リンクは ?tag='+AMZ_TAG+' だけ必要（他のパラメータは不可）: '+href);
 for(const w of ['sponsored','nofollow','noopener'])if(!new RegExp('\\b'+w+'\\b').test(r))err(rel,`Amazon リンクに rel="${w}" がない: ${href}`)};
// Amazon 由来の表示（価格・在庫・評価・画像・タグ）の検出。ボタンの注記ブロック（t-amz / amzbox）の中は、固定の注記だけにする
const AMZ_BAD=/[¥￥]|\$\s?\d|\d\s*円|★|☆|在庫(あり|なし|切れ|残り|わずか|状況)|残り\s*\d+\s*(点|個)|レビュー|カスタマー|評価|\d(\.\d)?\s*(点|つ星)|ポイント|OFF|セール|割引|%|ランキング|ベストセラー|No\.?\s?1/i;
const AMZ_ASSET=/m\.media-amazon\.com|images-(na|fe|eu)\.ssl-images-amazon\.com|amazon-adsystem\.com|assoc-amazon\.|data-amazon|data-asin/i;
for(const t of require('./data/tools.json')){if(!t.amazon)continue;
  if(!/^[A-Z0-9]{10}$/.test(t.amazon.asin||''))err('tools.json',`${t.slug}: amazon.asin は10桁の英数字`);
  const extra=Object.keys(t.amazon).filter(k=>k!=='asin'&&k!=='verified');if(extra.length)err('tools.json',`${t.slug}: amazon に asin・verified 以外の項目（Amazon の価格・在庫などは保存しない）: ${extra.join(',')}`);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(t.amazon.verified||''))err('tools.json',`${t.slug}: amazon.verified（商品ページで製品名・型番を確認した日）がない`);}
{const ph=fs.existsSync('dist/privacy/index.html')?rd('dist/privacy/index.html'):'';let any=0;
 for(const f of files){const h=rd(f);const rel=path.relative('dist',f);if(!/<a\s[^>]*href="https?:\/\/(www\.)?amazon\./.test(h))continue;any++;
  const blocks=[...h.matchAll(/<div class="(?:t-amz|amzbox)">([\s\S]*?)<\/div>/g)].map(m=>m[1]);
  const total=(h.match(/<a\s[^>]*href="https?:\/\/www\.amazon\./g)||[]).length,inBlk=blocks.reduce((n,b)=>n+(b.match(/<a\s[^>]*href="https?:\/\/www\.amazon\./g)||[]).length,0);
  if(total!==inBlk)err(rel,'Amazon リンクが、注記つきのブロック（t-amz / amzbox）の外にある');
  for(const b of blocks){const tx=b.replace(/<[^>]+>/g,' ');
   if(!tx.includes(AMZ_NOTE))err(rel,'Amazon ボタンの近くに「'+AMZ_NOTE+'」がない');
   if(!tx.includes(AMZ_SENT))err(rel,'Amazon ボタンの近くに関係の明記（'+AMZ_SENT+'）がない');
   if(!/<span class="pr">PR<\/span>/.test(b))err(rel,'Amazon ボタンの近くに PR バッジがない');
   if(AMZ_BAD.test(tx.replace(AMZ_NOTE,'').replace(AMZ_SENT,'')))err(rel,'Amazon ボタンのブロックに価格・在庫・評価などの表示がある: '+tx.replace(/\s+/g,' ').trim().slice(0,80));}
  if(AMZ_ASSET.test(h))err(rel,'Amazon 由来の画像・タグ・属性がある（価格・在庫・画像は表示・保存しない）');
  for(const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))if(/amazon/i.test(m[1]))err(rel,'構造化データに Amazon 由来の値がある');}
 if(any&&!ph.includes(AMZ_SENT))err('privacy/index.html','Amazon リンクがあるのにプライバシーポリシーに関係の明記がない');}
for(const f of files){const h=rd(f);const rel=path.relative('dist',f);let ad=0,amz=0;
  for(const m of h.matchAll(/<a\s[^>]*>/g)){const tag=m[0],href=(tag.match(/href="([^"]*)"/)||[])[1]||'',r=(tag.match(/rel="([^"]*)"/)||[])[1]||'';
   if(isAmzHost(href)){ad++;amz++;amzErrs(rel,tag,href,r);continue}
   const sp=/\bsponsored\b/.test(r);if(!sp&&!isAd(href))continue;ad++;
   if(!isAd(href))err(rel,'sponsored のリンク先が許可した提供元ではない: '+href);
   if(!sp||!/\bnofollow\b/.test(r))err(rel,'広告リンクに rel="sponsored nofollow" がない: '+href);}
  if(ad&&!/<span class="pr">PR<\/span>/.test(h))err(rel,'広告リンクがあるのに PR 表記がない');
  if(ad&&rel.startsWith('tools/')&&!/class="prnote"/.test(h))err(rel,'広告リンクがあるのに PR の宣言（prnote）がない');}}
// 8) 料金は「金額＋確認日」（2026-11-06）：広告リンクのあるツールは、金額のある料金欄に checked（確認日）が必要。ツールページの料金欄に確認日が出ていること
{const H=/\d[\d,]*(\.\d+)?\s*(円|ドル)|[$¥€£]\s?\d/;
 for(const t of require('./data/tools.json')){if(!t.affiliate)continue;
  if((H.test(t.pricing||'')||H.test(t.cheapest||''))&&!/^\d{4}-\d{2}-\d{2}$/.test(t.checked||''))err('tools.json',`${t.slug}: 金額があるのに checked（確認日）がない`);
  const f=`dist/tools/${t.slug}/index.html`;if(!fs.existsSync(f))continue;
  if(H.test(t.pricing||'')&&!/<th>料金<\/th><td>[^]*?に公式サイトで確認）/.test(rd(f)))err(`tools/${t.slug}/`,'料金欄に確認日がない');}}
// 9) GA4（2026-11-09）：測定IDは1つだけ。リダイレクト用のページ以外の全ページで gtag.js を読み込み、config は1回。プライバシーポリシーに GA4 の記載があること
{const ids=new Set();
 for(const f of files){const h=rd(f);const rel=path.relative('dist',f);
  for(const m of h.matchAll(/\bG-[A-Z0-9]{6,}\b/g))ids.add(m[0]);
  if(/<meta http-equiv="refresh"/.test(h))continue;
  if(!/<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-[A-Z0-9]+"><\/script>/.test(h))err(rel,'GA4 の gtag.js（非同期）がない');
  if((h.match(/gtag\('config',/g)||[]).length!==1)err(rel,"gtag('config') が1回ではない");}
 if(ids.size!==1)err('dist',`GA4 の測定IDが1つではない: ${[...ids].join(', ')||'なし'}`);
 const pv=fs.existsSync('dist/privacy/index.html')?rd('dist/privacy/index.html'):'';
 for(const [re,m] of [[/Google アナリティクス/,'Google アナリティクスの利用'],[/Cookie/,'Cookie'],[/href="https:\/\/policies\.google\.com\/technologies\/partner-sites/,'Google のポリシーへのリンク'],[/href="https:\/\/tools\.google\.com\/dlpage\/gaoptout/,'オプトアウト アドオンへのリンク']])
  if(!re.test(pv))err('privacy/index.html','プライバシーポリシーに記載がない: '+m);}
// 10) AIガジェット（2026-11-09）：category が「AIガジェット」のものは gadget（メーカー・本体価格・確認日・月額サブスク・アプリ）が必要。
//     広告リンクがない機器のページには PR 表記・sponsored のリンクを出さない（CTA は公式サイトへの直リンク）
{for(const t of require('./data/tools.json')){if(t.category!=='AIガジェット'&&!t.gadget)continue;const g=t.gadget||{};
  for(const k of ['maker','price','priceShort','subscription','apps'])if(!g[k])err('tools.json',`${t.slug}: gadget.${k} がない`);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(g.priceChecked||''))err('tools.json',`${t.slug}: gadget.priceChecked（本体価格の確認日）がない`);
  if(g.offer!=null&&!(Number.isInteger(g.offer)&&g.offer>0))err('tools.json',`${t.slug}: gadget.offer は円の整数`);
  const f=`dist/tools/${t.slug}/index.html`;if(!fs.existsSync(f)){err('dist',`tools/${t.slug}/ がない`);continue}const h=rd(f);
  if(!/<th>本体価格<\/th>/.test(h))err(`tools/${t.slug}/`,'製品情報の欄（本体価格）がない');
  if(!t.affiliate&&!t.amazon&&(/rel="[^"]*\bsponsored\b/.test(h)||/<span class="pr">PR<\/span>/.test(h)))err(`tools/${t.slug}/`,'広告リンクがないのに PR 表記・sponsored がある');}}
// 11) 応答ヘッダー（2026-11-11）：dist/_headers が出力されていて、必須のヘッダーがそろい、強制の CSP が混ざっていない
{const hp='dist/_headers';if(!fs.existsSync(hp))err('dist','_headers がない（セキュリティヘッダーが出力されていない）');
 else for(const m of require('./headers.js').problems(fs.readFileSync(hp,'utf8')))err('dist/_headers',m);}
// 12) 日本語の折り返し用の <wbr>（2026-11-15）：入れてよいのは本文の text ノードだけ。属性値・script（JSON-LD を含む）・style・head（title・meta）・pre/code・svg には入れない。BudouX（Apache-2.0）のモデルとライセンス表示があること
{let wb=0;const NOGO=/<(pre|code|kbd|samp|script|style|svg|textarea|noscript|template|title|option|select)\b[^>]*>[\s\S]*?<\/\1>/g;
 for(const f of files){const h=fs.readFileSync(f,'utf8');const rel=path.relative('dist',f);const n=(h.match(/<wbr>/g)||[]).length;wb+=n;if(!n)continue;
  const b=h.indexOf('<body');if(/<wbr\b/i.test(b<0?h:h.slice(0,b)))err(rel,'<wbr> が head（title・meta・JSON-LD など）の中にある');
  const body=b<0?'':h.slice(b);
  for(const m of body.matchAll(/<(?!\/?wbr\b)(?:[^>"']|"[^"]*"|'[^']*')*>/g))if(/wbr/i.test(m[0]))err(rel,'<wbr> が属性値の中にある: '+m[0].slice(0,80));
  for(const m of body.matchAll(NOGO))if(/<wbr\b/i.test(m[0]))err(rel,'<'+m[1]+'> の中に <wbr> がある');
  for(const m of body.matchAll(/<a\b[^>]*class="[^"]*\bsrc-url\b[^>]*>([\s\S]*?)<\/a>/g))if(/<wbr\b/i.test(m[1]))err(rel,'出典のURLの文字列に <wbr> がある');
  if(/&[#A-Za-z0-9]*<wbr>[#A-Za-z0-9]*;/.test(body))err(rel,'文字参照の途中に <wbr> がある');
  if(/<wbr\s[^>]|<\/wbr>|<wbr\/>/.test(body))err(rel,'<wbr> の書き方が <wbr> ではない');}
 // 2026-11-27：PR #155 で <wbr> を廃止したので「1つも無い」はエラーにしない（入っている場合の書き方検査は残す）
 for(const f of ['tools/budoux/ja.json','tools/budoux/LICENSE','tools/budoux/NOTICE','tools/budoux/parser.js'])if(!fs.existsSync(f))err(f,'BudouX のモデル・ライセンス表示のファイルがない');
 if(fs.existsSync('tools/budoux/LICENSE')&&!/Apache License[\s\S]*Version 2\.0/.test(fs.readFileSync('tools/budoux/LICENSE','utf8')))err('tools/budoux/LICENSE','Apache License 2.0 の本文ではない');
 if(fs.existsSync('tools/budoux/NOTICE')&&!/Copyright 2021 Google LLC/.test(fs.readFileSync('tools/budoux/NOTICE','utf8')))err('tools/budoux/NOTICE','Google LLC の著作権表示がない');
 // 公開物にはモデルを含めない（ビルド時だけに使う）
 if(walk('dist').some(f=>/budoux/i.test(f)))err('dist','BudouX のファイルが公開物に入っている');}

// 13) 件数の単一データ源・llms・sitemap（2026-12-27 UIバッチA）：無料一覧の冒頭・FAQ・llms・トップで件数が食い違わないこと。
//     llms はカテゴリ見出し分割・1件1行（160字超の行なし）。sitemap の lastmod は実日付形式で、未来日・ビルド日一律になっていないこと
{const free=fs.existsSync('dist/articles/muryou-ai-tool-ichiran/index.html')?rd('dist/articles/muryou-ai-tool-ichiran/index.html'):'';
 const head=free.split(/更新履歴/)[0]+(free.match(/<h2>よくある質問<\/h2>[\s\S]*?(?=<h2>|$)/)||[''])[0]; // FAQは更新履歴より後に出るため別に足す
 const grab=(re,x)=>{const m=x.match(re);return m?m[1]:null};
 const total=grab(/掲載(\d+)件/,head),freeN=grab(/無料判定は(\d+)件/,head),ex=grab(/(\d+)件（抜粋）/,head);
 if(!total||!freeN||!ex)err('articles/muryou-ai-tool-ichiran/','件数（掲載・無料判定・抜粋）が冒頭にない');
 for(const m of head.matchAll(/掲載(\d+)件|全(\d+)件中/g))if((m[1]||m[2])!==total)err('articles/muryou-ai-tool-ichiran/','掲載件数が冒頭・FAQで食い違う: '+m[0]);
 for(const m of head.matchAll(/無料判定は(\d+)件/g))if(m[1]!==freeN)err('articles/muryou-ai-tool-ichiran/','無料判定件数が冒頭・FAQで食い違う: '+m[0]);
 const ll=fs.existsSync('dist/llms.txt')?fs.readFileSync('dist/llms.txt','utf8'):'';
 if(!ll)err('dist','llms.txt がない');
 else{if(grab(/掲載 (\d+) 件/,ll)!==total||grab(/無料判定 (\d+) 件/,ll)!==freeN)err('dist/llms.txt','件数が無料一覧と食い違う');
  if((ll.match(/^## ツール：/gm)||[]).length<5)err('dist/llms.txt','カテゴリ見出しで分割されていない');
  for(const line of ll.split('\n'))if(line.startsWith('- [')&&line.length>160)err('dist/llms.txt','1件1行に圧縮されていない行: '+line.slice(0,60));}
 const top=rd('dist/index.html');
 if(grab(/無料判定 (\d+) 件/,top)!==freeN)err('index.html','トップの無料判定件数が無料一覧と食い違う');
 if(top.indexOf('<h2>何をしたいですか')>top.indexOf('<h2>新着AIツール'))err('index.html','用途別入口が新着より後にある');
 const sm=fs.readFileSync('dist/sitemap.xml','utf8');
 const dates=[...sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m=>m[1]);
 for(const d of dates)if(!/^\d{4}-\d{2}-\d{2}$/.test(d))err('dist/sitemap.xml','lastmod が日付形式ではない: '+d);
 if(new Set(dates).size<5)err('dist/sitemap.xml','lastmod が一律の日付になっている（実日付ではない疑い）');}
console.log(`checked ${files.length} html, ${links} internal links, ${ld} JSON-LD blocks`);
if(errs.length){console.error(errs.slice(0,50).join('\n'));console.error(errs.length+' errors');process.exit(1)}
console.log('OK');
