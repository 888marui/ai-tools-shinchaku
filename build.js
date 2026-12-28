const fs=require('fs'),path=require('path');
const SITE='AIツール新着便',BASE=process.env.BASE_URL||'https://ai-shinchaku.com';
try{require('child_process').execSync('python3 og.py',{stdio:'ignore'})}catch(e){console.warn('og.py skipped')}
const OUT='dist';fs.rmSync(OUT,{recursive:true,force:true});
const tools=JSON.parse(fs.readFileSync('data/tools.json','utf8')).sort((a,b)=>b.added.localeCompare(a.added));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cats=[...new Set(tools.map(t=>t.category))];
const catSlug=c=>encodeURIComponent(c);
// AIガジェット（物理製品。2026-11-09）：category が「AIガジェット」のものは本体価格・月額の有無を中心に見せる。既存ページ（Plaud・AutoMemo）は主カテゴリのまま extraCategories でカテゴリページにも出す
// gadget: {maker, released?, price, priceShort, priceChecked, offer?（JSON-LD の価格・円）, subscription, apps, spec?, giteki?（公式に記載があるときだけ）, sources}
const GADGET='AIガジェット';const isGadget=t=>t.category===GADGET&&!!t.gadget;
const inCat=c=>tools.filter(t=>t.category===c||(t.extraCategories||[]).includes(c));
const INTRO={'チャットAI':'質問への回答や文章の下書き、アイデア出しなどを会話形式で頼めるAIです。無料版があるものも多いので、目的に合わせて使い分けるのがおすすめです（<a href="../../articles/chatgpt-igai-ai-hikaku/">ChatGPT以外のAI比較</a>）。','リサーチ':'Web検索や手持ちの資料をもとに、出典つきで調べものを手伝うAIツールです。回答の数字や日付は、必ずリンク先の一次情報で確認しましょう。','文章作成':'文章の下書き・言い換え・校正を手伝うAIツールです。仕上げは自分の言葉で確認するのが前提です。','画像・デザイン':'文章から画像や図解を作るAIツールです。無料枠や商用利用の条件はツールごとに違うため、使う前に規約を確認しましょう（<a href="../../articles/gazou-seisei-ai-muryou/">無料で使える画像生成AI</a>）。','動画':'映像の生成、AIアバターの解説動画、字幕つけなどの編集を手伝うツールです（<a href="../../articles/douga-seisei-ai-hikaku/">動画生成AI比較</a>）。','音楽・音声':'音楽の生成、ナレーションや読み上げ音声を作るAIツールです。声の利用は本人の許可と各社の規約を守りましょう。','議事録・文字起こし':'会議や音声を文字にし、要約まで自動化できるツールです（<a href="../../articles/mojiokoshi-ai-hikaku/">文字起こしAI比較</a>）。','業務効率化':'資料作り・調べもの・定型作業などをまとめて任せられるAIツールです。','開発':'コードを書く・アプリを作る・AIを組み込むための開発者向けツールです。','AIガジェット':'AIで文字起こし・翻訳・質問などができる機器です。本体価格のほかに、月額のサブスクが必要かどうかも製品ごとに違います。価格は公式サイト・公式ストアで確認した日付つきで載せています（<a href="../../articles/ai-gadget-erabikata/">AIガジェットの選び方</a>）。'};
// 無料判定：料金欄の「無料枠・無料プランはありません」「無料プランや無料クレジットの有無は…未確認」「無料プランの掲載なし」「無料枠はない」「無料お試し（期間限定）」「Free/Basic $0だが月次クレジット0・なし」のような列挙・否定形・試用のみも除く。逆に「$30/月の含み枠」「無料で3記事まで試せる」は無料ありに数える（2026-12-26 Baseten、2026-12-27 DeepInfra・Pictory、2026-12-27棚卸しでNano Banana 2.1・OKamAI・Kling AI・Pikaが無料あり、Modal・AIブログくんGOLDが無料なしと誤表示されていたため。判定が変わるのはこの6件のみと全147件で確認）
const isFree=t=>{if(isGadget(t))return false;const p=String(t.pricing||'').replace(/無料(プラン|版|枠|クレジット)(や無料(プラン|版|枠|クレジット))*(の有無)?は[^。]*?(未確認|ありません|なし)|無料(プラン|版|枠|クレジット)の掲載(は)?(ありません|なし)|\d+(日|ヶ月|か月|ヵ月)間の?(無料|無償)(トライアル|体験)?|(無料|無償)(トライアル|体験|時間)|(無料|フリー)(プラン|版|枠)?(は|の有無は)?(未確認|なし|ありません|非対応|はない)|無料(プラン|版)なし|無料[A-Za-z]+プラン(は|の有無は)?(未確認|なし|ありません|非対応)|初年度無料|独自ドメイン[^／]*無料|無料(枠|プラン|版)(・無料(枠|プラン|版))+(は|も)?(未確認|なし|ありません|非対応)|無料(枠|プラン|版)も(未確認|なし|ありません|非対応)|無料お試し[^／]*|(Free|Basic) \$0（月次クレジット(0|なし)[^）]*）/g,'');return /無料(版|プラン|枠|で(利用|使|試|はじめ|始め))|無料（|は無料|経由で無料|無償ベータ|無料[A-Za-z]+プラン|フリープラン|フリー[：: ]?\s*0\s*(円|ドル)(?![\d.,])|Free[：: ]?\s*0\s*(円|ドル)(?![\d.,])|Free\s*(\$0|プラン|版|（|\(|plan|tier)|Free$|(^|[／\s（(])[￥¥$]0(?![\d.,])|(^|[／\s（(：:])0円|\$[\d.]+\/月の含み枠|無料で[^。／]{0,10}試せる/.test(p)};
// デザインの方針は docs/design.md。色・文字・余白はここの CSS 変数で管理する
const css=`:root{--bg:#fff;--tx:#15171C;--mu:#5A606B;--ac:#2346C8;--ac-h:#1A3599;--ac-visited:#5567AA;--ac-soft:#EEF1FB;--tag:#D9E2F7;--sf:#F3F5F8;--bd:#E1E5EB;--ui:#878E99;--line:#06C755;--r:10px;--s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:24px;--s6:32px;--s7:48px;--f-sans:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic UI","Yu Gothic",Meiryo,system-ui,-apple-system,sans-serif;--measure:42em}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;text-size-adjust:100%;overflow-x:hidden;overflow-x:clip}
body{margin:0;font-family:var(--f-sans);font-size:16px;line-height:1.8;color:var(--tx);background:var(--bg);letter-spacing:.02em;line-break:strict;overflow-wrap:break-word;-webkit-font-smoothing:antialiased;overflow-x:hidden;overflow-x:clip}
.cta,.nextlist li,.pcard span{text-wrap:balance}
a{color:var(--ac);text-decoration-thickness:1px;text-underline-offset:.22em;overflow-wrap:anywhere}a:hover{color:var(--ac-h);text-decoration-thickness:2px}a:visited{color:var(--ac-visited)}
:focus-visible{outline:3px solid var(--ac);outline-offset:2px;border-radius:3px}
.w{max-width:1120px;margin:0 auto;padding:0 var(--s5)}
/* ヘッダー */
.site-h{background:var(--bg);border-bottom:1px solid var(--bd)}.site-h .w{display:flex;align-items:center;justify-content:space-between;gap:var(--s2) var(--s5);min-height:60px;flex-wrap:wrap}
.logo{font-weight:700;font-size:19px;letter-spacing:.02em;text-decoration:none;color:var(--tx)}.logo b{font-weight:700}.logo:visited,.logo:hover{color:var(--tx)}
.gnav{display:flex;gap:0 var(--s5)}.gnav a{text-decoration:none;color:var(--mu);font-size:14px;font-weight:600;padding:var(--s2) 0;white-space:nowrap}.gnav a:visited{color:var(--mu)}.gnav a:hover{color:var(--tx);text-decoration:underline;text-decoration-thickness:2px}
main.w{padding-top:var(--s5);padding-bottom:var(--s7)}
h1,h2,h3{font-feature-settings:"palt" 1;letter-spacing:.02em}
h1{font-size:clamp(24px,3.4vw,26px);line-height:1.45;margin:var(--s3) 0 var(--s4);text-wrap:balance;font-weight:700}
h2{font-size:20px;line-height:1.5;margin:var(--s7) 0 var(--s3);font-weight:700;text-wrap:balance}
h3{font-size:17.5px;line-height:1.55;margin:var(--s5) 0 var(--s2);font-weight:700}
p,ul,ol{margin:0 0 var(--s4)}li{margin:var(--s1) 0}ul,ol{padding-left:1.4em}li::marker{color:var(--mu)}
b,strong{font-weight:700}
.muted{color:var(--mu);font-size:15px;line-height:1.75}nav.muted{font-size:13.5px;color:var(--mu)}nav.muted a{color:var(--mu)}
/* トップの冒頭：検索を先に */
.hero{background:var(--sf);padding:var(--s5) 0 var(--s5)}.hero h1{font-size:clamp(22px,2.8vw,28px);line-height:1.5;margin:0 0 var(--s2)}.hero .lead{color:var(--mu);margin:0 0 var(--s4);font-size:15px;max-width:40em;line-height:1.75}.hero .sub{color:var(--mu);font-size:13.5px;margin:var(--s3) 0 0;font-variant-numeric:tabular-nums}
/* 検索・絞り込み */
.search{display:flex;max-width:720px;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='%2315171C' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E") no-repeat 16px 50%;border:2px solid var(--tx);border-radius:var(--r)}.search:focus-within{outline:3px solid var(--ac);outline-offset:2px}
.search input{flex:1;min-width:0;border:0;padding:16px 16px 16px 48px;font-size:17px;background:transparent;outline:none;font-family:inherit;color:var(--tx)}.search input::placeholder{color:#686E79}
.chips{display:flex;flex-wrap:wrap;gap:var(--s2);margin-top:var(--s3)}
.tag,.chip{display:inline-flex;align-items:center;gap:4px;font-size:13.5px;line-height:1.4;min-height:36px;padding:8px 12px;border:1px solid var(--ui);background:#fff;border-radius:8px;color:var(--tx);text-decoration:none;cursor:pointer;font-family:inherit;margin:2px 0;transition:border-color .12s,background-color .12s,color .12s}
.tag:hover,.chip:hover{border-color:var(--ac);color:var(--ac);background:var(--ac-soft)}.tag.on,.tag.on:hover{background:var(--tx);border-color:var(--tx);color:#fff}.tag small,.chip small{color:inherit;opacity:.8;font-variant-numeric:tabular-nums}.chip:visited,.tag:visited{color:var(--tx)}
/* 値札（無料枠）：このサイトでいちばん目立たせる1か所 */
.nefuda{position:relative;display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:0 .5em;max-width:100%;background:var(--tag);color:var(--tx);font-size:13.5px;line-height:1.5;font-weight:500;font-variant-numeric:tabular-nums;padding:4px 12px 4px 24px;border-radius:0 6px 6px 0;clip-path:polygon(11px 0,100% 0,100% 100%,11px 100%,0 50%)}.nefuda::before{content:"";position:absolute;left:9px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.35)}.nefuda b{font-weight:700;white-space:nowrap}
.glance .nefuda{font-size:15px;padding:8px 16px 8px 24px}
/* ラベル */
.badge{display:inline-block;font-size:12.5px;font-weight:700;line-height:1.5;padding:1px 8px;border-radius:4px;margin:0 8px 4px 0;border:1px solid var(--ui);color:var(--tx);background:#fff}.b-free{background:var(--tag);border-color:var(--tag);color:var(--tx)}.b-ja{color:var(--mu)}
.pr{display:inline-block;border:1px solid var(--mu);color:var(--mu);background:#fff;font-size:11.5px;font-weight:700;line-height:1.5;letter-spacing:normal;padding:0 4px;border-radius:3px;margin-left:8px;vertical-align:.12em}
/* 欄の見出し */
.sec-h{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:var(--s1) var(--s3);margin:var(--s7) 0 var(--s3)}.sec-h h2{margin:0}.sec-h a{font-size:14px;font-weight:600;white-space:nowrap}.sec-h .muted{font-size:13.5px}
/* ツールの一覧：行で読み比べる */
.list{border-top:2px solid var(--tx)}
.list .card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,18rem);grid-template-areas:"m t" "d t";gap:var(--s1) var(--s6);align-items:start;padding:var(--s4) var(--s2);border-bottom:1px solid var(--bd);transition:background-color .12s}.list .card:hover{background:var(--sf)}
.list .card .cat{font-size:12.5px;font-weight:600;color:var(--mu);text-decoration:none}.list .card .cat:hover{color:var(--ac);text-decoration:underline}
.list .card h3{font-size:18px;margin:0 0 2px;line-height:1.45}.list .card h3 a{color:var(--tx);text-decoration:none}.list .card h3 a:hover{color:var(--ac);text-decoration:underline}
.list .card p{font-size:14.5px;line-height:1.7;color:var(--mu);margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.c-main{grid-area:m}.c-tag{grid-area:t;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;padding-top:2px}.c-tag .nefuda>span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.c-tag .badge{margin:0}
.list .card .date{grid-area:d;margin:0;font-size:12.5px;line-height:1.6;color:var(--mu);font-variant-numeric:tabular-nums}
/* そのほかの一覧（記事・ニュース） */
.card{padding:var(--s4) 0;border-bottom:1px solid var(--bd)}.card h2,.card h3{font-size:18px;line-height:1.5;margin:var(--s1) 0 var(--s1)}.card h2 a,.card h3 a{color:var(--tx);text-decoration:none}.card h2 a:hover,.card h3 a:hover{color:var(--ac);text-decoration:underline}.card p{font-size:15px;line-height:1.75;color:var(--mu);margin:0}
h1+.card,p+.card,h2+.card{border-top:2px solid var(--tx)}
.date{font-size:13px;color:var(--mu);font-variant-numeric:tabular-nums}
/* 記事の目録 */
.arts{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:0 var(--s6);border-top:2px solid var(--tx)}.art{display:grid;grid-template-columns:6.4em 1fr;gap:0 var(--s3);padding:var(--s3) 0;border-bottom:1px solid var(--bd);text-decoration:none;color:var(--tx);font-weight:700;line-height:1.6}.art:visited{color:var(--tx)}.art:hover{color:var(--ac);text-decoration:underline}.art small{font-size:12.5px;color:var(--mu);font-weight:500;padding-top:2px;font-variant-numeric:tabular-nums}
/* 目的から探す */
.purpose{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 var(--s6);border-top:2px solid var(--tx);margin:0 0 var(--s4)}.pcard{display:flex;gap:var(--s3);align-items:flex-start;padding:var(--s4) 0;border-bottom:1px solid var(--bd);text-decoration:none;color:var(--tx)}.pcard:visited{color:var(--tx)}.pcard:hover b{color:var(--ac);text-decoration:underline}.pcard .ico{flex:none;width:24px;height:24px;color:var(--tx);margin-top:2px}.pcard b{display:block;font-size:16px;margin-bottom:2px}.pcard span{font-size:14px;color:var(--mu);line-height:1.6}
.steps3{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s3);margin:0 0 var(--s6);counter-reset:st}.step{padding:var(--s4);background:var(--sf);border-radius:var(--r);display:grid;grid-template-columns:auto 1fr;gap:0 var(--s3)}.step:before{counter-increment:st;content:counter(st);grid-row:span 2;font-size:22px;line-height:1.2;font-weight:700;font-variant-numeric:tabular-nums}.step b{display:block;font-size:15.5px;margin-bottom:2px}.step p{margin:0;font-size:14px;color:var(--mu);line-height:1.65}
/* 本文：1段組・1行40字前後 */
.prose{max-width:var(--measure);margin:0}.prose>h1:first-child{margin-top:0}
.prose p{margin:0 0 1.1em}.prose h2{margin:2.2em 0 .7em}.prose h3{margin:1.8em 0 .5em}.prose li{margin:.3em 0}
.byline{display:inline-block;font-size:14px;color:var(--tx);margin:0 0 var(--s3);font-variant-numeric:tabular-nums;background:var(--sf);border-radius:6px;padding:2px 12px}
/* 料金表 */
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 0 var(--s5);border:1px solid var(--bd);border-radius:var(--r)}
table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.7;background:#fff;font-variant-numeric:tabular-nums}th,td{border-bottom:1px solid var(--bd);padding:12px 12px;text-align:left;vertical-align:top;overflow-wrap:break-word}tr:last-child>th,tr:last-child>td{border-bottom:0}
tbody th,table:not(:has(thead)) th{background:var(--sf);font-weight:700;white-space:nowrap;width:8.5em;color:var(--tx)}
thead th{background:var(--sf);color:var(--tx);font-weight:700;font-size:13.5px;white-space:nowrap;}
.prose>table,article>table{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch}.prose td a{overflow-wrap:anywhere}
.tw.wide::before{content:'← 横にスクロールできます →';display:none;font-size:12.5px;color:var(--mu);padding:4px 12px;background:var(--sf)}@media(max-width:700px){.tw.wide::before{display:block}}
/* ボタン */
.cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;background:var(--ac);color:#fff;font-weight:700;padding:12px 24px;border:1.5px solid var(--ac);border-radius:var(--r);text-decoration:none;margin:var(--s1) var(--s2) var(--s1) 0;transition:background-color .12s,border-color .12s}.cta:visited{color:#fff}.cta:hover{background:var(--ac-h);border-color:var(--ac-h);color:#fff;text-decoration:none}.cta:active{transform:translateY(1px)}
.cta.sec,.cta.sec:visited{background:#fff;color:var(--ac)}.cta.sec:hover{background:var(--ac-soft);color:var(--ac-h)}
/* 囲み：結論・注意 */
.box{background:#fff;border:2px solid var(--tx);padding:var(--s4);border-radius:var(--r);margin:0 0 var(--s5)}.box>:last-child{margin-bottom:0}
.prnote{font-size:13.5px;line-height:1.7;color:var(--mu);margin:0 0 var(--s4)}.prnote .pr{margin:0 4px 0 0}
.ctabox{background:var(--sf);border-radius:var(--r);padding:var(--s4) var(--s5);margin:0 0 var(--s5)}.ctabox p{margin:0 0 var(--s2);font-weight:700}.ctabox .cta{min-height:44px;padding:12px 20px}
.nextbox{background:var(--sf);border-radius:var(--r);padding:var(--s4) var(--s5);margin:var(--s5) 0}.nextbox h2{margin:0 0 var(--s2);font-size:18px}.nextbox .nextacts{display:flex;flex-wrap:wrap;gap:12px;margin-top:var(--s3)}
/* ツールページの冒頭（ラベルと確認日を1行に）・公式サイトへの通常のリンク（広告ではない） */
.t-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 8px;margin:0 0 var(--s3)}.t-meta .badge,.t-meta .byline{margin:0}
.glance .g-offi{margin:var(--s3) 0 0;font-size:14.5px;font-weight:700;line-height:1.6}.g-offi a::after{content:" ↗";font-weight:500}.g-host{font-weight:500;color:var(--mu)}
.adline{margin:0 0 var(--s1)}
.t-amz{margin:calc(-1*var(--s3)) 0 var(--s5)}.t-amz .cta.sub,.amzbox .cta.sub{min-height:36px;padding:8px 16px;font-size:14px;background:#fff;color:var(--ac);margin:0 var(--s2) 0 0}.t-amz .muted{font-size:13.5px;margin:0}.t-amz p.muted{margin:8px 0 0}.amzbox{border:1px solid var(--bd);border-radius:var(--r);padding:var(--s3) var(--s4);margin:0 0 var(--s5)}.amzbox p{margin:0 0 var(--s2);font-size:14px}.amzbox .muted{font-size:13.5px;margin:8px 0 0}
.t-cta{margin:0 0 var(--s5)}.t-cta .cta{min-height:44px;padding:12px 20px}.t-cta .pr{margin-left:8px}.t-cta .muted{margin:8px 0 0;font-size:13.5px}.paused-signup{margin:0 0 var(--s2)}.paused-signup p{margin:0 0 var(--s2)}.paused-signup p:last-child{margin:0}
/* 次に読む・似たツール：理由を1行で */
.nextlist{list-style:none;padding:0;margin:0 0 var(--s4);border-top:2px solid var(--tx)}.nextlist li{margin:0;padding:var(--s3) 0;border-bottom:1px solid var(--bd)}.nextlist a{font-weight:700}.nextlist .why{display:block;font-size:13.5px;color:var(--mu);line-height:1.6;margin-top:2px;font-variant-numeric:tabular-nums}
/* トップの検索：0件のときの案内・記事の候補 */
.none{padding:var(--s4);margin:var(--s3) 0;background:var(--sf);border-radius:var(--r);font-size:15px}.none p{margin:var(--s1) 0 0;font-size:14.5px;color:var(--mu)}.linkbtn{font:inherit;color:var(--ac);background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:.22em;cursor:pointer}.linkbtn:hover{color:var(--ac-h)}
.ahits{margin:var(--s3) 0;font-size:15px}.ahits ul{margin:var(--s1) 0 0}
.more-arts{margin:calc(-1*var(--s2)) 0 var(--s4);font-size:14.5px}.more-arts summary{cursor:pointer;color:var(--mu);padding:var(--s2) 0}.more-arts ul{margin:var(--s1) 0 0}
/* 料金ひと目で */
.glance{border-radius:var(--r);padding:var(--s4) var(--s5);margin:0 0 var(--s4);background:var(--sf)}.glance>b{display:block;font-size:14px}.glance dl{display:grid;grid-template-columns:8em 1fr;gap:var(--s3) var(--s4);margin:var(--s3) 0;font-variant-numeric:tabular-nums;align-items:baseline}.glance dt{font-size:13.5px;color:var(--mu);font-weight:700}.glance dd{margin:0}.glance dd:nth-of-type(2){font-size:21px;font-weight:700;line-height:1.5;letter-spacing:.01em}.glance p{margin:0;font-size:13px}.glance dl dd.gl-none{font-size:14px;font-weight:500;line-height:1.7;letter-spacing:.02em;color:var(--mu)}.glance.gg dd:nth-of-type(1){font-size:19px;font-weight:700;line-height:1.5}.glance.gg dd:nth-of-type(2){font-size:15px;font-weight:500;line-height:1.7;letter-spacing:.02em}
@media(max-width:520px){.glance{padding:var(--s4)}.glance dl{grid-template-columns:1fr;gap:2px}.glance dd{margin:0 0 var(--s3)}.glance dd:nth-of-type(2){font-size:19px}}
/* この記事の調べ方・用語の定義 */
.howto,.terms{border-radius:var(--r);padding:var(--s3) var(--s4);margin:0 0 var(--s4);font-size:14.5px;line-height:1.75}.howto{background:var(--sf)}.terms{border:1px solid var(--bd)}.howto>b,.terms>b{display:block;font-size:14px;color:var(--tx)}.howto p{margin:4px 0 0}
.terms dl{margin:8px 0 0;display:grid;grid-template-columns:auto 1fr;gap:4px 16px}.terms dt{font-weight:700}.terms dd{margin:0}
/* 図：本文の内容を並べ替えた流れ図（HTML/CSS。画像は使わない） */
.fig{margin:0 0 var(--s5)}.fig figcaption{font-size:13.5px;color:var(--mu);line-height:1.7;margin-top:var(--s2)}
.flow{list-style:none;padding:0;margin:0;counter-reset:fl}.flow li{position:relative;margin:0 0 var(--s4);padding:var(--s3) var(--s4) var(--s3) 3.2em;background:var(--sf);border-radius:var(--r);counter-increment:fl;line-height:1.7}.flow li:last-child{margin-bottom:0}
.flow li::before{content:counter(fl);position:absolute;left:var(--s3);top:var(--s3);width:1.7em;height:1.7em;border-radius:50%;background:var(--tx);color:#fff;font-size:13.5px;font-weight:700;line-height:1.7em;text-align:center;font-variant-numeric:tabular-nums}
.flow li:not(:last-child)::after{content:"";position:absolute;left:calc(var(--s3) + .85em - 1px);top:100%;height:var(--s4);border-left:2px solid var(--ui)}
.flow b{display:block;font-weight:700}.flow span{display:block;font-size:14px;color:var(--mu);line-height:1.7;margin-top:2px}
table.t2 td{min-width:0!important}@media(max-width:700px){.tw.wide:has(.t2)::before{display:none}}
/* 出典 */
pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%}code{overflow-wrap:anywhere}
.src{list-style:none;padding:var(--s2) var(--s4);margin:0 0 var(--s4);font-size:14px;line-height:1.6;background:var(--sf);border-radius:var(--r)}.src li{margin:0;padding:8px 0 8px 1.3em;overflow-wrap:anywhere;position:relative}.src li+li{border-top:1px solid var(--bd)}.src li::before{content:"↗";position:absolute;left:0;color:var(--mu);font-size:12px;top:8px}.src-url{color:var(--ac)}
img{max-width:100%;height:auto}
/* 追従ボタン（スマホ） */
.sticky{position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid var(--bd);box-shadow:0 -2px 8px rgba(0,0,0,.08);padding:8px 12px calc(8px + env(safe-area-inset-bottom));display:none;align-items:center;gap:8px}.sticky .cta{margin:0;flex:1;min-height:44px}@media(max-width:640px){.sticky{display:flex}body.hs{padding-bottom:76px}}
/* LINE */

/* フッター */
.site-f{margin-top:var(--s7);background:var(--sf);padding:var(--s6) 0;font-size:13px;color:var(--mu);line-height:1.8}.site-f .links{display:flex;flex-wrap:wrap;gap:var(--s2) var(--s5);margin-bottom:var(--s3);font-size:14px}.site-f a,.site-f a:visited{color:var(--tx)}.site-f a:hover{color:var(--ac)}
@media(max-width:900px){.list .card{grid-template-columns:minmax(0,1fr) minmax(0,14rem)}}
@media(max-width:700px){.steps3{grid-template-columns:1fr}.purpose{grid-template-columns:1fr}}
@media(max-width:640px){body{font-size:16px}.w{padding:0 var(--s4)}
 .site-h .w{padding:var(--s2) 0 0;gap:0;min-height:0}.logo{padding:0 var(--s4)}.gnav{width:100%;flex-wrap:wrap;padding:0 var(--s4);gap:0 var(--s4);margin-top:2px}.gnav a{font-size:14px;padding:8px 0 8px}
 .hero{padding:var(--s4) 0 var(--s4)}.hero h1{font-size:20px}.hero .lead{font-size:14px;margin-bottom:var(--s3)}
 h2{font-size:19.5px;margin-top:var(--s6)}
 .list .card{grid-template-columns:1fr;grid-template-areas:"m" "t" "d";gap:var(--s2);padding:var(--s4) 0}
 .hero .chips{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;margin:var(--s3) calc(-1*var(--s4)) 0;padding:0 var(--s4) 2px}.hero .chips::-webkit-scrollbar{display:none}.hero .chips>*{flex:none}.list .card:hover{background:transparent}
 .art{grid-template-columns:1fr}
 .cta{width:100%;margin-right:0}.cta.sec{width:100%}
 tbody th,table:not(:has(thead)) th{width:auto;min-width:6em}
 table:has(thead) td{min-width:8.5em}
 .terms dl{grid-template-columns:1fr;gap:0}.terms dd{margin:0 0 8px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}.cta:active{transform:none}}
@media print{.site-h .gnav,.sticky,.site-f .links{display:none}body{background:#fff}.nefuda,.b-free{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`
// 出典など、URLだけを並べた <pre><code> をリンクの箇条書きにする（URL以外を含むコードはそのまま）
const URLLINE=/^https?:\/\/[^\s<>"'{}]+$/;
const srcList=urls=>`<ul class="src">${urls.map(u=>`<li><a class="src-url" href="${u}" rel="noopener" target="_blank">${u}</a></li>`).join('')}</ul>`;
const linkSources=h=>h.replace(/<pre><code>([\s\S]*?)<\/code><\/pre>/g,(m,inner)=>{const L=inner.split('\n').map(x=>x.trim()).filter(Boolean);return L.length&&L.every(x=>URLLINE.test(x))?srcList(L):m});
// 統合したページの旧URL用：本番では functions/_middleware.js の REDIRECTS で301。ミドルウェアが動かないときの予備として、canonical と自動転送だけのページを置く
const MOVED={};const moved=(from,to)=>{MOVED['/'+from]='/'+to;fs.mkdirSync(path.join(OUT,from),{recursive:true});fs.writeFileSync(path.join(OUT,from,'index.html'),`<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>移動しました</title><link rel="canonical" href="${BASE}/${to}"><meta http-equiv="refresh" content="0; url=/${to}"></head><body><p>このページは<a href="/${to}">${BASE}/${to}</a>に移動しました。</p></body></html>`)};
// ツールページの追加の欄（data/tools.json の more）。値があるときだけ表示する。公式ページで確認できたことだけを書き、確認できない欄は空のままにする
// more: {checked:'YYYY-MM-DD', fit:[向いている人], notFit:[向かない人], steps:{title, items:[文, または[見出し, 本文]]}, diff:[[比べるツールのslug, 違い]], tried:{date, text}（実際に無料枠で試したこと）, sources:[確認した公式ページのURL]}
const stepsHtml=t=>{const m=t.more;if(!m||!m.steps)return '';const steps=Array.isArray(m.steps)?m.steps:m.steps.items;if(!steps||!steps.length)return '';const stepTitle=m.steps.title||(t.name+'の使い方');
 return `<h2>${esc(stepTitle)}</h2><ol>${steps.map(x=>Array.isArray(x)?`<li><b>${esc(x[0])}</b>：${esc(x[1])}</li>`:`<li>${esc(x)}</li>`).join('')}</ol>${t.slug==='deep-review'&&m.checked?`<p class="muted">上の手順は${esc(m.checked)}にGoogle Researchの公式ブログで確認した内容です。</p>`:''}`};
const toolMore=t=>{const m=t.more;if(!m)return '';let h='';
 if(t.slug!=='deep-review')h+=stepsHtml(t);
 if((m.fit||[]).length||(m.notFit||[]).length)h+=`<h2>${esc(t.name)}が向いている人・向かない人</h2>${(m.fit||[]).length?`<p><b>向いている人</b></p><ul>${m.fit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${(m.notFit||[]).length?`<p><b>向かない人</b></p><ul>${m.notFit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`;
 if((m.diff||[]).length)h+=`<h2>似たツールとの違い</h2><ul>${m.diff.map(([sl,x])=>{const o=tools.find(y=>y.slug===sl);return `<li>${o?`<a href="../${o.slug}/">${esc(o.name)}</a>との違い：`:''}${esc(x)}</li>`}).join('')}</ul>`;
 if(m.tried&&m.tried.text)h+=`<h2>無料枠で実際に試したこと</h2><p>${esc(m.tried.text)}</p><p class="muted">試した日：${esc(m.tried.date||'')}</p>`;
 if(h)h+=`<p class="muted">この欄は${m.checked?esc(m.checked)+'に':''}公式ページ${(m.sources||[]).length?`（${m.sources.map(u=>`<a class="src-url" href="${esc(u)}" rel="noopener" target="_blank">${esc(u)}</a>`).join('、')}）`:''}で確認した内容です。</p>`;
 return h};
// 記事の冒頭近くに出す「この記事の調べ方」。出典の箇条書き（URLの数とドメイン）と、記事のデータ（updated・method）から作る。事実でないことは書かない（人が確認した範囲は method.human があるときだけ書く）
const howBox=(a,h)=>{const urls=[...h.matchAll(/<a class="src-url" href="([^"]+)"/g)].map(m=>m[1]);const hosts=[...new Set(urls.map(u=>{try{return new URL(u.replace(/&amp;/g,'&')).hostname.replace(/^www\./,'')}catch(e){return ''}}).filter(Boolean))];const md=a.method||{};
 return `<div class="howto"><p><b>調べ方：</b>${urls.length?`最終確認日（${esc(a.updated||a.date||'')}）までに、記事の「出典」${urls.length}件を読んで書いています。`:`記事中にリンクした公式ページをもとに書いています。`}文章の作成にはAIを使っています（<a href="../../about/#how">この記事の調べ方</a>）。${md.human?`人が確認したこと：${esc(md.human)}`:''}</p></div>`};
// 用語の定義：記事に出てくる用語に、冒頭近くで1文の定義を付ける。意味が違う使い方をしている記事は skip に入れる
const GLOSSARY=[
 ['トークン',/トークン/,'AIが文章を処理するときに数える単位（文字や単語のまとまり）。料金や利用上限の数え方に使われます。',['claude-models-google-cloud']],
 ['クレジット',/クレジット(?!カード)/,'ツールの中で機能を使うたびに消費する利用枠の単位。1回あたりの消費量や補充のされ方はツールごとに違います。',[]],
 ['API',/API/,'プログラムからサービスの機能を呼び出すための窓口。画面から使うのではなく、自分のアプリやシステムに組み込むときに使います。',[]],
 ['従量課金',/従量課金/,'月額の固定料金ではなく、使った量（分数・回数など）に応じて料金がかかる仕組み。',[]],
 ['商用利用',/商用利用/,'作ったものを仕事や収益化（販売・広告収入など）に使うこと。できるかどうかはプランと利用規約で決まります。',[]],
 ['MCP',/MCP/,'Model Context Protocol の略。AIアプリと外部のツールやデータをつなぐための共通の仕組みです。',[]]];
const termBox=a=>{const txt=a.body.replace(/<[^>]+>/g,'');const hit=GLOSSARY.filter(([n,re,d,skip])=>!skip.includes(a.slug)&&re.test(txt));return hit.length?`<div class="terms"><b>この記事に出てくる用語</b><dl>${hit.map(([n,re,d])=>`<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></div>`:''};
const LD=o=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
// Bing Webmaster Tools の確認タグ（msvalidate.01）。登録後に値を入れる。空なら出力しない
const MSVALIDATE='';
const X_URL='https://x.com/888marui';
const NOTE_URL='https://note.com/rakusensei24';
const THREADS_URL='https://www.threads.com/@rakusensei24';
const ORG={'@type':'Organization','@id':BASE+'/#organization',name:SITE,url:BASE+'/',description:'新しく出た・更新されたAIツールを日本語で紹介するサイトです。料金や機能は各公式サイトを見て書いています。',logo:BASE+'/icon-512.png',sameAs:[X_URL],founder:{'@id':BASE+'/about/#person'}};
const PERSON={'@type':'Person','@id':BASE+'/about/#person',name:'ラク先生',url:BASE+'/about/',sameAs:[NOTE_URL,THREADS_URL,X_URL],description:'AIツール新着便の運営者「ラク先生」。非エンジニアで、AIエージェントによる自動化の実録をnoteで連載し、Threadsでも発信しています。このサイトでは、新しく出たAIツールの料金・機能・日本語対応を公式サイトで確認し、日本語で紹介しています。'};
// 公式サイトで確認済みの最低価格（tools.json の pricing に金額が明記されているものだけ）。未確認のツールは入れない
const OFFERS={notebooklm:[0,'JPY'],krea:[0,'USD'],gemini:[0,'JPY'],felo:[0,'JPY'],napkin:[0,'USD'],heygen:[0,'USD'],suno:[0,'USD'],elevenlabs:[0,'USD'],runway:[0,'USD'],luma:[30,'USD'],descript:[0,'USD'],'notion-ai':[0,'JPY'],notta:[0,'JPY'],cursor:[0,'USD'],v0:[0,'USD'],'conoha-ai-canvas':[1100,'JPY'],'value-ai-writer':[0,'JPY'],doraverse:[0,'USD'],'lolipop-ai-homepage':[660,'JPY'],irusiru:[0,'JPY'],rakurin:[0,'JPY'],catchy:[0,'JPY'],invideo:[20,'USD'],rimo:[9,'USD'],manus:[0,'USD'],'plamo-translate':[0,'JPY'],suburi:[0,'JPY'],okamai:[0,'JPY'],opusclip:[0,'USD'],capcut:[0,'JPY'],fliki:[0,'USD'],chatgpt:[0,'USD'],'speak-phone':[29800,'JPY'],tinycommand:[0,'USD'],genspark:[0,'USD']};
// Webブラウザで使うサービス以外（モデル・API・端末など）は operatingSystem を付けない
const NO_OS=new Set(['plaud','muse-spark-open','nano-banana-2-1','gemini-4-argon','tinyfish-search-fetch','treg-free-webaccess','orcarouter-agent-tools']);
const swExtra=t=>({...(NO_OS.has(t.slug)?{}:{operatingSystem:'Web'}),...(OFFERS[t.slug]?{offers:{'@type':'Offer',price:String(OFFERS[t.slug][0]),priceCurrency:OFFERS[t.slug][1],url:t.url}}:{})});
const crumbs=items=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['ホーム',BASE+'/'],...items].map(([n,u],i)=>({'@type':'ListItem',position:i+1,name:n,item:u}))});
const cut=(s,n=120)=>{s=String(s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
const SEOFIX=require('./data/seo_fix.json');
const last=tools.map(t=>t.checked&&t.checked>t.added?t.checked:t.added).sort().pop();
// STO は表示タイトルの上書き表。記事タイトルを変えたらここも直す（2026-12-26：gazou-seisei-ai-muryou は旧タイトルの上書きが残り Canva AI が表示されなかったため上書きを外し、muryou-ai-tool-ichiran は旧件数を33件に更新。2026-12-26監査：記事タイトルと同一の chatgpt-igai-ai-hikaku と、記事slugで引かれるため効かない tools/ 2件を削除）
const STO={"ai-gijiroku-tool-hikaku": "AI議事録ツール7つの無料枠を比較｜無料でどこまで使えるか", "muryou-ai-tool-ichiran": "無料で使える生成AI・AIツール一覧｜公式で無料プランを確かめた33件", "muryou-mojiokoshi-ai": "文字起こしAIを無料で使う｜Notta月120分・Otter月300分の上限", "ai-slide-sakusei-hikaku": "AIスライド作成ツール比較｜イルシル・Gamma・Felo", "ai-writing-tool-hikaku": "AIライティングツール比較｜Value AI Writerなど5つ", "ai-yomiage-elevenlabs-voicevox": "AI音声読み上げ｜ElevenLabsとVOICEVOXの料金・商用", "douga-seisei-ai-hikaku": "動画生成AI比較｜Runway・Luma・HeyGenの料金と無料枠", "mojiokoshi-ai-hikaku": "文字起こしAI比較｜Notta・Rimo・Otter・tl;dvの料金", "notebooklm-muryou-jougen": "NotebookLM無料版の上限まとめ｜ソース数・回数", "gemini-chatgpt-muryou-chigai": "ChatGPTとGeminiの違い｜無料版の上限とできること", "rakurin-hyouban-ryoukin": "ラクリンの評判は？良い点・気になる点と料金｜無料は月約2記事", "plaud-tsukaikata-ryoukin": "Plaudの使い方・料金｜本体¥22,000〜・無料プランは毎月300分", "fliki-tsukaikata-shouyou": "Flikiの使い方と料金｜無料は月3クレジット・商用は年払い$21/月〜"};function ST(x,k){if(STO[k])x=STO[k];x=x.replace('（2026年10月版）','');return (x+'｜'+SITE).length<=35?x+'｜'+SITE:x}
// 検索結果に出るタイトル・説明文（2026-11-02。記録は docs/ctr-changes.md）：開く前に「何が分かるか」が見えるよう、データにある事実だけで組み立てる。
// 長さの目安はタイトル30〜35字前後・説明文70〜110字前後。サイト名は入るときだけ付ける（ST と同じ）。「未確認」の値はタイトルに出さない
const TMAX=36,DMAX=110;
const okv=v=>v!=null&&String(v).trim()!==''&&!/未確認|undefined/.test(String(v));
const fit=(...c)=>c.find(x=>x&&x.length<=TMAX);
const withSite=x=>(x+'｜'+SITE).length<=35?x+'｜'+SITE:x;
// 説明文は文の切れ目で切る（70字以上残るとき）。切れ目がなければ cut と同じく「…」
const cutS=(s,n=DMAX)=>{s=String(s).replace(/\s+/g,' ').trim();if(s.length<=n)return s;const i=s.lastIndexOf('。',n-1);return i>=69?s.slice(0,i+1):cut(s,n)};
const shortName=t=>t.name.replace(/（[^）]*）/g,'').trim();
// 値札の中身（料金欄の無料プランの区切り）のかっこ内から、数字を含む短い項目を1つだけ取り出す（例：週500AIクレジット）。言い換えはしない
const freeLimit=t=>{const m=tagText(t).match(/（([^）]*)）/);return m?m[1].split(/[、・]/).map(x=>x.trim()).find(x=>/\d/.test(x)&&x.length<=16&&!/[（）「」]|は/.test(x)&&!/^[￥¥$€]?\s?[\d,.]+円?$/.test(x))||'':''};
// 有料プランの下限の金額だけ（例：1,185円/月〜）。月・年の単位が付いた金額で、注記（※・別途・従量・限定など）がないときだけ。「〜」は下限からの意味
const priceShort=t=>{const s=String(t.cheapest||'');if(!okv(s)||/※|別途|従量|トークン|API|限定|未確認/.test(s))return '';const m=s.match(/([￥¥$€]\s?[\d,.]+|[\d,]+円)\s*\/\s*(月|年)/);return m?m[1].replace(/\s/g,'')+'/'+m[2]+'〜':''};
// 表示はあるのにクリックがないツールページ（Search Console 2026-11-03）は、検索意図（料金・無料で使えるか・商用）を先に出す個別のタイトル・説明文にする。中身は data/tools.json と記事にある事実だけ（料金・無料枠は 2026-11-03 に公式サイトで再確認）。料金を直したらここも直す。記録は docs/ctr-changes.md。2026-12-26監査（13件）：死んだキー・不要な上書きはなし（全slug実在、ガジェットカテゴリで先に弾かれるものもなし）。数値・表記は tools.json と一致。opusclip・value-ai-writer は確認日を tools.json の checked（2026-12-26）に合わせた。計測中 japan-ai-browser-assistant・deep-review と Plaud は一致確認のみで不触（deep-review 説明文の文字化け「週2���」と plaud 説明文150字で120字切れは計測・セール表記撤去後に直す）
const TSO={
 opusclip:['Opus Clip（OpusClip）とは？無料枠・料金・使い方','Opus Clipは長い動画をAIがショート動画に切り抜き、字幕と縦長調整まで行うツール。無料は月60クレジット（透かしあり）、Starterは月15ドルです（2026年12月26日確認）。'],// 2026-12-21：GSC「opus clip」2.8位クリック0。検索語の表記（スペースあり）を先頭に置き、無料枠の中身と確認日を説明文へ
 rakurin:['ラクリンとは｜無料は月約2記事・料金4,980円〜','ラクリン（Rakurin）の概要と料金を公式情報で整理。無料は毎月約2記事・クレカ不要、有料は月4,980円（税込）から。向いている人・向かない人も掲載。'], // 2026-11-18：GSC直す案(B-1)。ツールページは概要・料金・向いている人、評判の要点は記事側
 elevenlabs:['ElevenLabsの料金｜無料プランは非商用・商用は$6/月〜','ElevenLabsは無料プラン（Free $0）で試せますが、無料は非商用の目的だけ。商用ライセンスが付く有料プランはStarter $6/月〜。90以上の言語・5,000以上の声に対応したAI音声生成。'],
 plaud:['Plaud（プラウド）とは？本体¥22,000〜・無料300分の料金','Plaudは会議・通話を録音してAIが文字起こし・要約するボイスレコーダー。本体¥22,000〜¥36,300（税込、Plaud Noteは通常価格¥27,500の-20%表示・終了日は公式表示なし）、無料Starterは毎月300分、有料Proは年¥16,800です（2026年12月24日確認）。'], // 2026-12-21：計測再確認（12/19〜20）後もクリック0。本体価格をtitleへ、説明文は110字以内に収めて途中切れを解消
 'canly-aio':['カンリーAIO分析（β版）とは｜できること・料金・使い方','カンリーAIO分析（β版）は、ChatGPTやGeminiなどの生成AIの回答で自社がどう扱われているかを分析し、スコア推移や競合比較をダッシュボードで確認できます。料金は問い合わせ制。'], // 2026-11-10：軽微。検索語「カンリー aio」に「とは・使い方」を寄せた／2026-11-27：GSC（10/28〜11/24）で表示28・クリック1。製品名クエリなので正式名「AIO分析（β版）」と「料金」を足した
 'japan-ai-search-3':['JAPAN AI Search 3.0とは｜出典付きの社内検索・追加月額なし','社内のSlackやGoogleドライブなどから、出典付きで答える検索基盤。エンタープライズ3プランの契約者は追加の月額なし、利用に応じてクレジット消費。'], // 2026-11-18：GSC直す案(B-2)。「とは」と「の」を追加。説明文の先頭を何をするツールかに寄せた
 'japan-ai-browser-assistant':['JAPAN AIブラウザアシスタント｜要約・操作代行','JAPAN AIブラウザアシスタントは、Chrome・Edgeのサイドパネル拡張機能。開いたページやPDFの要約、返信の下書き、入力・クリックの代行ができ、送信・購入・削除では毎回確認が入る。追加費用なし（JAPAN AI利用者向け）。'], // 2026-11-10：GSC「japan ai 使い方」6.5位 → 2026-12-04：CTR改善（正式名をtitle先頭へ・6位表示69クリック0）
 'deep-review':['Deep Reviewの使い方｜無料は週2件、日本語は？','Deep Reviewの使い方の流れ。Google Researchの技術文書を検証するAIで、無料枠は誰でも週2件（2026年11月18日に公式ブログで確認）。日本語対応は公式ブログに記載がないので、試し方も書いています。'], // 2026-11-10：GSC「deep review 使い方／日本語」（「未確認」はsoftenerが長くするので避ける）
 madoless:['マドレスとは｜手続きAIの概要・料金の確認先','マドレスはオプロの手続き業務向けAI（2026年10月13日提供開始）。相談から該当手続き・必要書類を根拠つきで示す。第一弾は公共機関・金融機関向け（個人の手続き代行ではない）。料金は公式に記載なし。'], // 2026-11-10：軽微（既存クリックあり）。2026-11-17：説明文のみ修正（タイトルは維持）
 invideo:['invideo AI（インビデオ）の使い方｜料金と無料枠','invideo AI（インビデオ）の使い方と料金。テキスト指示から動画を作りブラウザで編集。無料プランあり（内容は料金欄）。有料はStarter $20/月〜（年払いなら月$10相当）。'], // 2026-11-10：GSC「インビデオウズ」
 muse:['Muse（ミューズ）とは｜無料枠・料金・使い方','Muse AI（muse.ai）はMetaのパーソナルAIエージェント「Muse（ミューズ）」。2026年10月23日に日本で提供開始。無料 0円（週ごとのトークン枠あり）。調べものや予約、下書きを任せられます。'], // 2026-11-09：キーワードプランナーで「Muse AI」が月1000〜1万・3か月+9,900%のため、検索語の言い回しに寄せた
 okamai:['OKamAI（オカマイ）とは｜料金・60日間無料','OKamAI（オカマイ）は、URLや資料を読み込ませて案内・問い合わせに答えるAIチャットボットを作るサービス。無料お試しは60日間・50会話、有料はエントリー月¥8,000〜（税抜）。向く人・向かない人も整理。'],
 'value-ai-writer':['Value AI Writerとは｜無料は月1記事・有料840円〜','Value AI Writer byGMOの概要と料金（2026年12月26日に公式料金表で確認し、金額に変更なし）。フリーは月1記事、有料はエントリー840円/月（税込）から。'],
 capcut:['CapCutは無料で使える？無料版とPro ¥2,700/月の料金・違い','CapCutは無料版（¥0）で動画編集を始められます。Proは月払い¥2,700・年払い¥21,800、Ultraは月払い¥12,600（2026-12-26公式確認、税込・税別は公式表示で確認できず）。無料版と有料版の違いを料金表で比べられます。']}; // 2026-12-28：検索意図「capcut 無料」に寄せ、無料で使えるかを先に出す（GSCページ行の数値は未検証のため書かない）。金額はtools.json pricing（2026-12-26公式確認）と一致
const toolTitle=t=>{if(isGadget(t))return withSite(fit(`${shortName(t)}の価格・仕様｜${t.gadget.priceShort}`,`${shortName(t)}の価格・仕様`)||shortName(t));if(TSO[t.slug])return withSite(TSO[t.slug][0]);const N=[t.name,shortName(t)],lim=freeLimit(t),p=priceShort(t),ch=okv(t.cheapest)?String(t.cheapest).trim():'',f=isFree(t);
 const C=[n=>f&&lim&&p&&`${n}の料金｜無料は${lim}・有料${p}`,n=>f&&p&&`${n}の料金｜無料プランあり・有料${p}`,n=>f&&lim&&`${n}の料金と無料枠｜無料は${lim}`,n=>f&&`${n}の料金と無料枠｜無料プランあり`,n=>!f&&p&&`${n}の料金｜有料プランは${p}`,n=>!f&&ch&&`${n}の料金｜有料プランは${ch}`,n=>`${n}とは？料金・無料枠・使い方`];
 return withSite(fit(...C.flatMap(c=>N.map(c)))||`${shortName(t)}の料金と無料枠`)};
const freeShort=t=>{const s=tagText(t);if(!s)return '無料プランあり（内容は料金欄）';if(s.length<=40)return s;const l=freeLimit(t);return s.split('（')[0]+(l?`（${l}など）`:'')};
const toolDesc=t=>isGadget(t)?cutS(`${shortName(t)}の本体価格${t.gadget.priceChecked?`（${jd(t.gadget.priceChecked)}に公式サイトで確認）`:''}：${t.gadget.price}。月額サブスク：${t.gadget.subscription.split('。')[0]}。${t.summary}`):TSO[t.slug]?TSO[t.slug][1]:cutS(`${shortName(t)}の料金${isFree(t)?'と無料枠':''}${t.checked?`（${jd(t.checked)}に公式サイトで確認）`:''}。${isFree(t)?`無料枠：${freeShort(t)}。`:''}${okv(t.cheapest)?`有料プラン：${t.cheapest}。`:''}${t.summary}`);
// 比較・一覧の記事：タイトルに「何件を比べたか」と「確認した月」を入れる。件数は見出し（h1）・タイトルにある数か、h1 の「：A・B・C」の並び（「など」がないとき）から数える
const artH1=a=>{const m=String(a.body||'').match(/<h1>([\s\S]*?)<\/h1>/);return m?m[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim():(a.title||'')};
const COMPARE=a=>/比較|一覧/.test(STO[a.slug]||a.title)&&!a.noindex;
const compareCount=a=>{const h1=(a.body.match(/<h1>([\s\S]*?)<\/h1>/)||[])[1]||'';for(const s of [STO[a.slug]||'',a.title,h1]){const m=s.match(/(\d+)(つ|件)/);if(m)return m[1]}const l=h1.split('：')[1];return l&&!/など/.test(l)&&l.split('・').length>=2?String(l.split('・').length):''};
// 検索結果で後ろが切れても「何を・何件・いつ確認」が残るよう、それを前半に置く（例：AI議事録ツール7つを比較（2026年10月確認）｜tl;dv・Notta…）
const artTitle=a=>{if(!COMPARE(a))return ST(a.title,a.slug);const x=(STO[a.slug]||a.title).replace(/（\d{4}年\d+月(版)?）/g,'');const n=compareCount(a);let [head,...tl]=x.split('｜');let tail=tl.join('｜');
 if(n&&/比較/.test(head)&&!new RegExp(n+'(つ|件)').test(head)){head=head.replace('比較',`${n}つを比較`);tail=tail.replace(new RegExp('など'+n+'(つ|件)'),'など').replace(new RegExp(n+'(つ|件)'),'')}
 const [y,m]=(a.updated||a.date||'').split('-');head+=y?`（${+y}年${+m}月確認）`:'';
 // 後半（ツール名の並び）は全体が40字以内に収まるまで後ろから減らし「など」を付ける。収まらなければ後半を付けない
 let it=tail.replace(/(の料金.*|など)$/,'').split('・'),sfx=tail.slice(it.join('・').length);for(;it.length&&(head+'｜'+it.join('・')+sfx).length>40;sfx='など')it.pop();
 return withSite(it.length?head+'｜'+it.join('・')+sfx:head)};
// GA4（2026-11-09）：測定IDは1つだけ（check.js で検査）。拡張計測の「離脱クリック」で外部リンクは自動で計測される。
// 広告リンク（rel="sponsored"）は、どのツール（data-tool）・どの位置（ボタン/記事内など）かを aff_click イベントでも送る。ランディングの utm_source/utm_medium は sessionStorage に残し、サイト内遷移後のクリックでも動画流入を切り分けられる
const GA4_ID='G-2FG56R9HJ7';
const GA4=`<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4_ID}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA4_ID}');(function(){try{var p=new URLSearchParams(location.search);['utm_source','utm_medium','utm_campaign','utm_content'].forEach(function(k){var v=p.get(k);if(v)sessionStorage.setItem('ais_'+k,v)});}catch(e){}})();document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[rel~="sponsored"]');if(!a)return;var h=a.hostname,m=location.pathname.match(/^\\/tools\\/([^\\/]+)\\//),us='',um='';try{var q=new URLSearchParams(location.search);us=sessionStorage.getItem('ais_utm_source')||q.get('utm_source')||'';um=sessionStorage.getItem('ais_utm_medium')||q.get('utm_medium')||'';}catch(err){}gtag('event','aff_click',{tool:a.getAttribute('data-tool')||(m&&m[1])||h,asp:/(^|\.)amazon\.co\.jp$/.test(h)?'Amazon':/(^|\.)a8\.net$/.test(h)?'A8':/moshimo\.com$/.test(h)?'もしも':/cello\.so$/.test(h)?'Cello':/(^|\.)opus\.pro$/.test(h)?'OpusClip':/(^|\.)awin1\.com$/.test(h)?'Awin':h,position:a.closest('.t-cta')?'cta_top':a.closest('.ctaend')?'cta_end':a.closest('.ctabox')?'cta_box':a.closest('.sticky')?'cta_sticky':'inline',link_url:a.href,utm_source:us||'(not set)',utm_medium:um||'(not set)'})});</script>`;
// 広告リンクに data-tool（tools.json の slug）を付ける。A8 は a8mat の3つ目（プログラム）、もしもは p_id で同じ案件とみなす（素材違いのリンクも拾う）
const affKey=u=>{try{const x=new URL(String(u).replace(/&amp;/g,'&'));if(/(^|\.)a8\.net$/.test(x.hostname)){const p=(x.searchParams.get('a8mat')||'').split(/[+ ]/);return p[2]?'a8:'+p[2]:''}if(x.hostname==='af.moshimo.com')return 'mo:'+(x.searchParams.get('p_id')||'');return x.hostname+x.pathname}catch(e){return ''}};
// Amazonアソシエイト（直接・2026-11-13）：tools.json の amazon:{asin} があるツールだけ、「買えるお店」の副ボタンを出す。リンクは amazon.co.jp/dp/<ASIN>?tag= だけ。Amazon の価格・在庫・評価・画像は表示も保存もしない（PA-API は使わない）
const AMZ_TAG='aishinchaku-22',AMZ_SENT='Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。',AMZ_NOTE='価格・在庫はAmazonの商品ページで確認してください。';
const amzUrl=t=>t.amazon&&/^[A-Z0-9]{10}$/.test(t.amazon.asin||'')?`https://www.amazon.co.jp/dp/${t.amazon.asin}?tag=${AMZ_TAG}`:'';
const amzBtn=(t,label)=>`<a class="cta sub" href="${amzUrl(t)}" rel="sponsored nofollow noopener" target="_blank" data-tool="${t.slug}">${esc(label)}</a>`;
const AFFMAP={};for(const t of tools)if(t.affiliate&&t.affiliate.url){const k=affKey(t.affiliate.url);if(k&&!AFFMAP[k])AFFMAP[k]=t.slug}
const tagAff=html=>html.replace(/<a\s[^>]*rel="[^"]*\bsponsored\b[^"]*"[^>]*>/g,tag=>{if(/\sdata-tool=/.test(tag))return tag;const h=(tag.match(/href="([^"]*)"/)||[])[1];const s=h&&AFFMAP[affKey(h)];return s?tag.replace(/^<a\s/,`<a data-tool="${s}" `):tag});
// FAQPage は 2026-12-24（全サイト統一）から、本文にFAQのあるページで出力する（2026-11-19 #99 の全ページ非出力と、deepl-kaiyaku-dekinai のみの例外は廃止）
function page(file,title,desc,body,rel,ld=[],extra=''){const om=file.match(/^(articles|tools)\/([^/]+)\/index\.html$/);const ogn=om?(om[1]==='tools'?'tool-':'')+om[2]:'';const OGI=om&&fs.existsSync(`static/og/${ogn}.png`)?`${BASE}/og/${ogn}.png`:BASE+'/ogp.png';{const k=file.replace(/index\.html$/,'');if(String(desc).replace(/\s+/g,' ').trim().length>120&&SEOFIX.meta[k])desc=SEOFIX.meta[k];const nl=[SEOFIX.notta[k],(SEOFIX.links||{})[k]].filter(Boolean).join('</p><p>')||'';if(nl&&!/^tools\//.test(k)&&!body.includes(nl)){const i=body.lastIndexOf('<h2>');body=i>0?body.slice(0,i)+'<p>'+nl+'</p>'+body.slice(i):body+'<p>'+nl+'</p>';}}desc=cut(desc);ld=[...ld].filter(o=>o&&o['@type']!=='SoftwareApplication');if(file==='index.html')ld.push({'@context':'https://schema.org',...ORG});if(file==='about/index.html')ld.push({'@context':'https://schema.org','@type':['AboutPage','ProfilePage'],name:'このサイトについて',url:BASE+'/about/',inLanguage:'ja',mainEntity:PERSON,about:ORG,publisher:ORG});
 const url=BASE+'/'+file.replace(/index\.html$/,'');
 const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8">${GA4}<meta name="google-site-verification" content="-RhR2AgKD_cLSTma99Py4nnyhNmMMy9uCjkd0DmdD20"><meta name="google-site-verification" content="jRwNMWpjNxDdulg9i2yasgvBqFTl-UyN7DpNPl6p4aM" />${MSVALIDATE?`<meta name="msvalidate.01" content="${esc(MSVALIDATE)}">`:''}<meta name='impact-site-verification' value='b002e19d-f967-4cdd-98f3-9cc81d70bd96'><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png"><link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}"><meta property="og:type" content="${file==='index.html'?'website':'article'}"><meta property="og:site_name" content="${SITE}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:locale" content="ja_JP"><meta property="og:image" content="${OGI}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${OGI}"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta property="og:image:alt" content="${SITE}">${extra}${ld.map(LD).join('')}<link rel="alternate" type="application/rss+xml" title="${SITE}" href="${BASE}/rss.xml"><link rel="alternate" type="application/atom+xml" title="${SITE}" href="${BASE}/atom.xml"><style>${css}</style></head><body><header class="site-h"><div class="w"><a class="logo" href="${rel}"><b>AI</b>ツール新着便</a><nav class="gnav" aria-label="サイト内"><a href="${rel}categories/">カテゴリ</a><a href="${rel}articles/">比較記事</a><a href="${rel}news/">海外AIニュース</a><a href="${rel}articles/muryou-ai-tool-ichiran/">無料で使える</a><a href="${rel}submit/">掲載申し込み</a><a href="${rel}about/">このサイトについて</a></nav></div></header>${file==='index.html'?body:`<main class="w">${body.replace(/<table(?=[^>]*>\s*<thead)/g,'<div class="tw wide"><table').replace(/<table(?![^>]*>\s*<thead)/g,'<div class="tw"><table').replace(/<\/table>/g,'</table></div>')}</main>`}<script>document.querySelectorAll('.tw').forEach(function(e){if(e.scrollWidth>e.clientWidth+4)e.classList.add('wide')})</script><footer class="site-f"><div class="w"><div class="links"><a href="${rel}about/">運営者情報</a><a href="${rel}privacy/">プライバシーポリシー</a><a href="${rel}contact/">お問い合わせ</a><a href="${rel}newsletter/">メール</a><a href="${BASE}/rss.xml">RSS</a><a href="${BASE}/atom.xml">Atom</a><a href="https://note.com/rakusensei24" rel="me noopener" target="_blank">運営者のnote</a><a href="https://www.threads.com/@rakusensei24" rel="me noopener" target="_blank">運営者のThreads</a><a href="https://x.com/888marui" rel="me noopener" target="_blank">運営者のX</a></div><small>© ${SITE}｜当サイトはアフィリエイトプログラムを利用しています。掲載情報は公式サイトをもとにしています。最新の内容は必ず公式サイトでご確認ください。｜ElevenLabs and the ElevenLabs logo are registered trademarks or trademarks of ElevenLabs, Inc. Used with permission. AIツール新着便 is not sponsored by, endorsed by, or affiliated with ElevenLabs except as an independent participant in the ElevenLabs Creator Affiliate Program.</small></div></footer></body></html>`;
 fs.mkdirSync(path.dirname(path.join(OUT,file)),{recursive:true});fs.writeFileSync(path.join(OUT,file),require('./postfix.js')(replacePausedInlineAff(tagAff(html)),''));
}
// カテゴリの説明文：件数・無料プランありの件数・最終確認日・ツール名（データから数える）
const catDesc=c=>{const L=inCat(c),d=L.map(t=>t.checked||t.added).sort().pop();if(c===GADGET)return cut(`AIガジェット${L.length}件の一覧（AIボイスレコーダー・翻訳機・AIグラスなど）。本体価格と月額サブスクの有無を、${jd(d)}までに公式サイトで確認しています。${L.map(shortName).join('、')}`,DMAX);return cut(`${c}のAIツール${L.length}件の一覧（うち無料プランあり${L.filter(isFree).length}件）。無料枠を値札で示し、${jd(d)}までに公式サイトで料金を確認しています。${L.map(shortName).join('、')}`,DMAX)};
const segs=t=>String(t.pricing||'').split(/／/).map(x=>x.trim()).filter(Boolean);const FRX=/無料|Free|フリー|[￥¥$]0(?![\d.,])|(^|[^\d,])0円/;const freeSeg=t=>isFree(t)?(segs(t).filter(x=>FRX.test(x)).map(x=>/^(無料|Free|FREE|フリー)/.test(x)?x:((x.split(/(?<=。)/).map(y=>y.trim()).find(y=>/^無料[A-Za-z]+プラン/.test(y))||'').replace(/。$/,'')||x))[0]||'あり（詳細は料金欄）'):'未確認（料金欄に無料プランの記載なし）';const paidSeg=t=>segs(t).find(x=>/([￥¥$]\s?[1-9][\d,.]*|[1-9][\d,]*円|[1-9][\d,]*ドル)/.test(x))||'未確認';// 値札（無料枠）：料金欄の無料プランの区切りが「無料・Free・フリー」で始まるときだけ、その区切りをそのまま見せる（新しい事実は足さない）
const tagText=t=>{const s=freeSeg(t);return isFree(t)&&/^(無料|Free|FREE|フリー)/.test(s)?s:''};
const nefuda=t=>isFree(t)?`<span class="nefuda"><b>無料あり</b>${tagText(t)?`<span>${esc(tagText(t))}</span>`:''}</span>`:'';
const glance=t=>isGadget(t)?`<div class="glance gg"><b>価格ひと目で</b><dl><dt>本体価格</dt><dd>${esc(t.gadget.price)}</dd><dt>月額サブスク</dt><dd>${esc(t.gadget.subscription)}</dd></dl><p class="muted">公式サイト・公式ストアの表記にもとづきます。確認日 ${t.gadget.priceChecked||'未確認'}。</p></div>`:`<div class="glance"><b>料金ひと目で</b><dl><dt>無料枠</dt><dd>${tagText(t)?`<span class="nefuda">${esc(freeSeg(t))}</span>`:esc(freeSeg(t))}</dd><dt>有料プラン</dt>${t.cheapest?`<dd>${esc(t.cheapest)}</dd>`:'<dd class="gl-none">公式の料金ページで確認（下の料金欄も参照）</dd>'}</dl><p class="muted">料金欄・公式料金ページの表記にもとづきます。確認日 ${t.checked||'未確認'}。</p></div>`;
const hostOf=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return '公式サイト'}};
// ツールページの料金欄の直後のボタン（2026-11-06）。tools.json の affiliate（url・label・asp・verified・disclosure）があれば広告リンク＋PR表記、なければ公式サイトへの通常のリンクを同じ見た目で出す
// signup_paused:true のツールはアフィリエイトCTA（もしも等）を出さない。false または削除するとCTAが戻る。確認手順は tools.json の notes。
const isSignupPaused=t=>!!t.signup_paused;
const pausedAlts=t=>(t.signup_paused_alts||[]).map(s=>tools.find(x=>x.slug===s)).filter(Boolean);
const pausedNotice=(t,rel='../../')=>{
  const alts=pausedAlts(t);
  const links=alts.length?`<p class="paused-alts">似たツール：${alts.map(x=>`<a href="${rel}tools/${x.slug}/">${esc(x.name)}</a>`).join('、')}</p>`:'';
  return `<div class="box paused-signup"><p>${esc(t.signup_paused_notice||'現在、新規申し込みは受付停止中です（再開日は未定）')}</p>${links}</div>`;
};
// 記事本文に直書きされた、受付停止中ツールのアフィリエイトリンクを案内文に差し替える。フラグを戻せば元のリンクが戻る。広告表記・免責の文面は触らない。
const pausedByAffKey=(()=>{const m={};for(const x of tools){if(isSignupPaused(x)&&x.affiliate&&x.affiliate.url){const k=affKey(x.affiliate.url);if(k)m[k]=x}}return m})();
const replacePausedInlineAff=html=>{
  if(!Object.keys(pausedByAffKey).length)return html;
  let out=html.replace(/<a\s[^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/gi,(full,href)=>{
    const x=pausedByAffKey[affKey(href)];
    return x?`<!--paused-signup:${x.slug}-->`:full;
  });
  out=out.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/g,(whole,attrs,inner)=>{
    if(!inner.includes('<!--paused-signup:'))return whole;
    const parts=[];const re=/<!--paused-signup:([a-z0-9-]+)-->/g;
    let last=0,m;
    while((m=re.exec(inner))){
      const before=inner.slice(last,m.index);
      if(before.trim())parts.push(`<p${attrs}>${before}</p>`);
      const x=tools.find(z=>z.slug===m[1]);
      parts.push(x?pausedNotice(x):m[0]);
      last=m.index+m[0].length;
    }
    const after=inner.slice(last);
    if(after.trim())parts.push(`<p${attrs}>${after}</p>`);
    return parts.join('');
  });
  return out.replace(/<!--paused-signup:([a-z0-9-]+)-->/g,(_,slug)=>{
    const x=tools.find(z=>z.slug===slug);
    return x?pausedNotice(x):'';
  });
};
const toolCta=t=>{const a=t.affiliate;
  if(a&&isSignupPaused(t))return `<div class="t-cta">${pausedNotice(t)}<span class="pr">PR</span><p class="muted">${esc(a.disclosure||'PR：上のボタンはアフィリエイトリンク（広告）です。リンク先で申し込みがあると、運営者が紹介報酬を受け取ることがあります。掲載内容は報酬で変えていません。')}</p></div>`;
  return a?`<div class="t-cta"><a class="cta" href="${esc(a.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(a.label||'公式サイトで無料枠・料金を見る')}</a><span class="pr">PR</span><p class="muted">${esc(a.disclosure||'PR：上のボタンはアフィリエイトリンク（広告）です。リンク先で申し込みがあると、運営者が紹介報酬を受け取ることがあります。掲載内容は報酬で変えていません。')}</p></div>`:`<div class="t-cta"><a class="cta" href="${esc(t.url)}" rel="noopener" target="_blank">${t.gadget?'公式サイトを見る':'公式サイトで無料枠・料金を見る'}</a><p class="muted">${esc(hostOf(t.url))} へのリンクです（広告ではありません）。</p></div>`};
const toolMidAff=t=>{
  if(!t.affiliate)return '';
  if(isSignupPaused(t))return `<div class="ctabox"><p>料金・無料枠を公式サイトで確認する<span class="pr">PR</span></p>${pausedNotice(t)}</div>`;
  return `<div class="ctabox"><p>料金・無料枠を公式サイトで確認する<span class="pr">PR</span></p><a class="cta" href="${esc(t.affiliate.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(t.affiliate.label||t.name+'を試す')}</a></div><div class="sticky"><a class="cta" href="${esc(t.affiliate.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(t.name)}の公式サイト</a><span class="pr">PR</span></div><script>document.body.classList.add('hs')</script>`;
};
const toolEndAff=t=>{
  if(!t.affiliate)return '';
  if(isSignupPaused(t))return `<div class="ctabox ctaend"><p>申し込む前に、最新の料金・条件を公式サイトで確かめる<span class="pr">PR</span></p>${pausedNotice(t)}</div>`;
  return `<div class="ctabox ctaend"><p>申し込む前に、最新の料金・条件を公式サイトで確かめる<span class="pr">PR</span></p><a class="cta" href="${esc(t.affiliate.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(t.affiliate.label||t.name+'の料金・プランを見る')}</a></div>`;
};
// ツールページの信頼性の書式（記事と同じ：PR宣言・調べ方・出典・確認日）。事実は tools.json の checked・url・more.sources だけから作る
// 料金は「金額＋確認日」で出す（2026-11-06）。金額が入っている料金欄にだけ、tools.json の checked を確認日として添える
const HAS_AMOUNT=/\d[\d,]*(\.\d+)?\s*(円|ドル)|[$¥€£]\s?\d/;
const priceDate=t=>t.checked&&HAS_AMOUNT.test(t.pricing||'')?`（${jd(t.checked)}に公式サイトで確認）`:'';
// 料金FAQの回答文（2026-11-20 GEO）: pricing は価格の列挙・体言止めで書かれているため、そのまま出すとFAQの回答が文として完結しない。文節（括弧の外の。で区切る）ごとに、末尾が述語で終わっていないものへ「です」を補って完結文にする。価格・条件などの事実は足さない・変えない。末尾が「未確認」だけの文節は、後段の言い換え処理（未確認→公式サイトでは見つけられませんでした）で完結文になるため、そのまま残す
const priceFaq=t=>{const raw=(String(t.pricing||'').replace(/。+$/,'')+priceDate(t)).trim();if(!raw)return raw;const segs=[];let depth=0,cur='';for(const ch of raw){if(ch==='（'||ch==='(')depth++;else if(ch==='）'||ch===')')depth=Math.max(0,depth-1);if(ch==='。'&&depth===0){if(cur.trim())segs.push(cur.trim());cur='';}else cur+=ch;}if(cur.trim())segs.push(cur.trim());const STRONG=/(です|ます|でした|ました|ください|下さい|ありません)$/;const complete=s=>{let rest=s;const inners=[];let m;while((m=rest.match(/（([^（）]*)）$/))){inners.unshift(m[1]);rest=rest.slice(0,m.index);}if(rest==='未確認')return true;if(STRONG.test(rest)||/(である|される|含まれる|含む)$/.test(rest))return true;return inners.some(x=>STRONG.test(x));};return segs.map(s=>complete(s)?s:s+'です').join('。')+'。';};
const toolSrcs=t=>[...new Set([t.url,...((t.gadget&&t.gadget.sources)||[]),...((t.more&&t.more.sources)||[])])];
// 製品情報の欄（gadget があるツールだけ）。技適などの国内利用の可否は公式に記載があるときだけ出す
const gadgetRows=t=>{const g=t.gadget;if(!g)return '';return `<tr><th>メーカー</th><td>${esc(g.maker)}</td></tr><tr><th>発売日</th><td>${g.released?jd(g.released):'未確認'}</td></tr><tr><th>本体価格</th><td>${esc(g.price)}<span class="muted">（${g.priceChecked?jd(g.priceChecked)+'に':''}公式サイトで確認）</span></td></tr><tr><th>月額サブスク</th><td>${esc(g.subscription)}</td></tr><tr><th>対応OS・アプリ</th><td>${esc(g.apps)}</td></tr>${g.spec?`<tr><th>主な仕様</th><td>${esc(g.spec)}</td></tr>`:''}${g.giteki?`<tr><th>国内での利用</th><td>${esc(g.giteki)}</td></tr>`:''}`};
// 機器（AIガジェット）の構造化データは Product（名前・ブランド・画像・説明のみ）。offersは付けない（2026-12-28：販売者リスティング警告対策。当サイトは販売者ではない）
const gadgetLD=(t,img)=>({'@context':'https://schema.org','@type':'Product',name:t.name,url:t.url,description:t.description||t.summary,category:t.category,image:img,brand:{'@type':'Brand',name:t.gadget.maker},mainEntityOfPage:`${BASE}/tools/${t.slug}/`}); // offersは付けない（当サイトは販売者ではなく送料・返品・在庫条件を示せないため。価格は本文の料金欄に表示）
const toolAmz=t=>amzUrl(t)?`<div class="t-amz"><span class="muted">買えるお店：</span>${amzBtn(t,'Amazonで見る')}<span class="pr">PR</span><p class="muted">${AMZ_NOTE}${AMZ_SENT}</p></div>`:'';
const toolPr=t=>t.affiliate||amzUrl(t)?'<p class="prnote"><span class="pr">PR</span> このページにはアフィリエイトリンク（広告）が含まれます。「PR」と表示したリンクはアフィリエイト（広告）です。掲載内容は報酬で変えていません。</p>':'';
// 冒頭の結論ボックス（more.lead）。検索意図に寄せた要点を、料金欄より前に出す。lead があるツールだけ表示する
const toolLead=t=>{const lead=(t.more||{}).lead;return lead?`<div class="box"><b>結論：</b>${esc(lead)}</div>`:''};
const toolImg=t=>t.image?`<figure><img src="${esc(t.image.src)}" alt="${esc(t.image.alt||'')}" loading="lazy" width="640" height="640"><figcaption class="muted">${esc(t.image.caption||'')}</figcaption></figure>`:'';
const toolHow=t=>`<div class="howto"><p><b>調べ方：</b>${t.checked?`${jd(t.checked)}に`:''}公式サイトの料金ページ・説明を読んで書いています。載っていない項目はその旨を書き、文章の作成にはAIを使っています（<a href="../../about/#how">この記事の調べ方</a>）。</p></div>`;
const toolSrcList=t=>`<h2>出典</h2><ul>${toolSrcs(t).map(u=>`<li><a class="src-url" href="${esc(u)}" rel="noopener" target="_blank">${esc(u)}</a></li>`).join('')}</ul><p class="muted">確認日：${t.checked?jd(t.checked):'未確認'}${t.affiliate&&t.affiliate.asp?`。広告リンクの提供元：${esc(t.affiliate.asp)}`:''}</p>`;
const badges=t=>(isFree(t)?'<span class="badge b-free">無料あり</span>':'')+(/日本語/.test(t.japanese||'')&&!/非対応|未対応|なし|未確認/.test(t.japanese||'')?'<span class="badge b-ja">日本語対応</span>':'');
const card=(t,rel)=>`<div class="card" data-cat="${esc(t.category)}" data-q="${esc((t.name+' '+t.category+' '+t.summary+' '+(isFree(t)?'無料':'')).toLowerCase())}"><div class="c-main"><a class="cat" href="${rel}category/${catSlug(t.category)}/">${esc(t.category)}</a><h3><a href="${rel}tools/${t.slug}/">${esc(t.name)}</a></h3><p>${esc(t.summary)}</p></div><div class="c-tag">${isGadget(t)?`<span class="badge">${esc(t.gadget.priceShort)}</span>`:''}${nefuda(t)}${badges(t).replace(/<span class="badge b-free">[^<]*<\/span>/,'')}</div><div class="date">追加 ${t.added}${t.checked?' ・ 確認 '+t.checked:''}</div></div>`;
const arts=require('./data/articles.js');
// noindex の記事（テーマ外など）は、ページは残すが一覧・関連・sitemap・フィードには出さない
const artsL=arts.filter(a=>!a.noindex);
const NEWS=require('./data/news.js');
// 記事に統合したニュース（merged）は、一覧からは記事へリンクする
const newsHref=(n,rel)=>n.merged?`${rel}articles/${n.article}/`:`${rel}news/${n.slug}/`;
const jd=d=>{const [y,m,dd]=d.split('-');return `${+y}年${+m}月${+dd}日`};
// 件数の単一データ源（2026-12-27 UIバッチA）：掲載件数・無料判定件数・無料一覧の抜粋件数は tools.json と記事の tools 配列から数え、
// 無料一覧のタイトル・説明文・冒頭・結論・FAQ（aio.js）・llms.txt・トップの表示はすべてここから差し替える。記事データ側の数字は古くなっても表示に使わない。
// 更新履歴（過去の件数の記録）は書き換えないため、本文は更新履歴の見出しより前だけを対象にする。
const FREE_SLUG='muryou-ai-tool-ichiran';
const COUNTS={total:tools.length,free:tools.filter(isFree).length,excerpt:((arts.find(a=>a.slug===FREE_SLUG)||{}).tools||[]).length};
const syncCounts=x=>String(x)
 .replace(/掲載\d+件/g,`掲載${COUNTS.total}件`).replace(/全\d+件中/g,`全${COUNTS.total}件中`)
 .replace(/無料判定は\d+件/g,`無料判定は${COUNTS.free}件`).replace(/確認できるものは\d+件/g,`確認できるものは${COUNTS.free}件`)
 .replace(/\d+件（抜粋）/g,`${COUNTS.excerpt}件（抜粋）`).replace(/絞った\d+件の抜粋/g,`絞った${COUNTS.excerpt}件の抜粋`)
 .replace(/この記事の\d+件は/g,`この記事の${COUNTS.excerpt}件は`).replace(/載せたのは\d+件/g,`載せたのは${COUNTS.excerpt}件`)
 .replace(/（\d{4}年\d+月\d+日時点）/g,`（${jd(siteLast)}時点）`);
const syncFreeBody=h=>{const i=h.search(/<h2>[^<]*更新履歴/);return i<0?syncCounts(h):syncCounts(h.slice(0,i))+h.slice(i)};
const syncArt=(a,x)=>a.slug===FREE_SLUG?syncCounts(x):x;
const NEWSBOX=rel=>NEWS.length?`<section><h2>海外AIニュース</h2>${NEWS.slice(0,3).map(n=>`<div class="card"><div class="date">${jd(n.date)}・${esc(n.source)}</div><h3><a href="${newsHref(n,rel)}">${esc(n.title)}</a></h3><p>${esc(n.summary[0])}</p></div>`).join('')}<p><a href="${rel}news/">海外AIニュースをもっと見る</a></p></section>`:'';
const artTools=a=>a.tools||tools.filter(t=>a.body.includes(t.name)).map(t=>t.slug);
const toolArts=t=>artsL.filter(a=>artTools(a).includes(t.slug));
// 話題ごとのまとめ（ハブ）記事と、その話題の個別記事（data/hubs.json。docs/internal-links.md のハブに合わせる。2026-11-02、2026-11-03 に check.js でも使うため data/ へ移した）。記事の末尾の「この話題のまとめ記事」「次に読む記事」に使う
const HUBS=require('./data/hubs.json');
const hubsOf=a=>Object.entries(HUBS).filter(([h,[,m]])=>m.includes(a.slug)).map(([h,[topic]])=>[artsL.find(b=>b.slug===h),topic]).filter(([b])=>b);
const toolNames=sl=>sl.map(z=>(tools.find(t=>t.slug===z)||{}).name).filter(Boolean).map(n=>n.replace(/（[^）]*）/g,''));
// UI改善バッチB（2026-12-27）：詳細ページの重複圧縮・目次・末尾の並び替え（関連→FAQ→更新履歴）。計測中・不触ページは除外し従来出力をそのまま維持する
const UI_EXCLUDED=slug=>/^(gemini-chatgpt-muryou-chigai|japan-ai-browser-assistant|deep-review|deepl)$/.test(slug)||/^deepl-/.test(slug)||/(plaud|notta|genspark)/.test(slug);
const readNext=a=>{let h='';const hubs=hubsOf(a);
 if(hubs.length)h+=`<h2>この話題のまとめ記事</h2><ul class="nextlist">${hubs.map(([b,topic])=>`<li><a href="../${b.slug}/">${esc(syncArt(b,b.title))}</a><span class="why">「${esc(topic)}」の記事をまとめて比べています</span></li>`).join('')}</ul>`;
 const mine=artTools(a),own=HUBS[a.slug]?HUBS[a.slug][1]:[],sib=new Set([...own,...hubs.flatMap(([b])=>HUBS[b.slug][1])]);
 const cand=artsL.filter(b=>b.slug!==a.slug&&!hubs.some(([x])=>x.slug===b.slug)).map(b=>{const sh=artTools(b).filter(z=>mine.includes(z));return [b,sh,sib.has(b.slug)]});
 const score=([b,sh,s])=>sh.length*2+(s?1:0);
 const pick=cand.filter(c=>score(c)>0).sort((x,y)=>score(y)-score(x)||(y[0].updated||y[0].date||'').localeCompare(x[0].updated||x[0].date||'')).slice(0,3);
 if(pick.length<3)pick.push(...cand.filter(c=>!pick.includes(c)).sort((x,y)=>(y[0].updated||y[0].date||'').localeCompare(x[0].updated||x[0].date||'')).slice(0,3-pick.length).map(([b])=>[b,[],false,'new']));
 h+=`<h2>次に読む記事</h2><ul class="nextlist">${pick.map(([b,sh,s,nw],i)=>`<li${i===0&&!UI_EXCLUDED(a.slug)?' class="next-first"':''}>${i===0&&!UI_EXCLUDED(a.slug)?'<span class="next-badge">次に読む</span>':''}<a href="../${b.slug}/">${esc(syncArt(b,b.title))}</a><span class="why">${nw?'最近更新した記事':sh.length?esc(toolNames(sh).slice(0,3).join('・'))+'も扱っています':'同じ話題の記事'}</span></li>`).join('')}</ul>`;
 return h};
// ツールページの末尾の「次に見るページ」（2026-11-02）：このツールを比べている記事（比較記事を先に、最大4件）と、似たツール（本文で違いを書いたツール→同じカテゴリ→同じ記事で扱うツール、最大4件）。理由を1行で添える
const isCompareArt=a=>/比較|違い|一覧|選び方/.test(a.title);
const priceNote=x=>[isFree(x)?'無料プランあり':'',okv(x.cheapest)?'有料 '+x.cheapest:''].filter(Boolean).join('・');
const toolNext=t=>{let h='';const ra=[...toolArts(t)].sort((x,y)=>isCompareArt(y)-isCompareArt(x)||(y.updated||y.date||'').localeCompare(x.updated||x.date||''));
 if(ra.length){const top=ra.slice(0,4),rest=ra.slice(4);h+=`<h2>${esc(t.name)}を${top.some(isCompareArt)?'比べている':'紹介している'}記事</h2><ul class="nextlist">${top.map((a,i)=>`<li${i===0&&!UI_EXCLUDED(t.slug)?' class="next-first"':''}>${i===0&&!UI_EXCLUDED(t.slug)?'<span class="next-badge">次に読む</span>':''}<a href="../../articles/${a.slug}/">${esc(syncArt(a,a.title))}</a><span class="why">${isCompareArt(a)?'比較・違いの記事':'使い方・料金の記事'}／更新 ${a.updated||a.date||''}</span></li>`).join('')}</ul>${rest.length?`<details class="more-arts"><summary>ほかに${esc(t.name)}が出てくる記事（${rest.length}本）</summary><ul>${rest.map(a=>`<li><a href="../../articles/${a.slug}/">${esc(syncArt(a,a.title))}</a></li>`).join('')}</ul></details>`:''}`}
 // 「似たツールとの違い」（more.diff）で本文からリンクしたツールは、同じページで2本目のリンクにしないよう外す（2026-11-03）
 const inDiff=new Set(((t.more||{}).diff||[]).map(([sl])=>sl));
 const pick=new Map(),add=(x,r)=>{if(x&&x.slug!==t.slug&&!inDiff.has(x.slug)&&!pick.has(x.slug)&&pick.size<4)pick.set(x.slug,[x,r])};
 for(const x of inCat(t.category))add(x,'同じカテゴリ（'+t.category+'）');
 const co=new Set(ra.flatMap(a=>artTools(a)));for(const x of tools)if(co.has(x.slug))add(x,'同じ記事で紹介');
 if(pick.size)h+=`<h2>${esc(t.name)}に似たツール</h2><ul class="nextlist">${[...pick.values()].map(([x,r])=>`<li><a href="../${x.slug}/">${esc(x.name)}</a><span class="why">${esc(r)}${priceNote(x)?'／'+esc(priceNote(x)):''}</span></li>`).join('')}</ul>`;
 return h};

// --- UI改善バッチBの部品（除外ページでは使わない。CSSも対象ページにだけ入れて除外ページの出力を変えない） ---
const UI_STYLE=`<style>.toc{background:var(--sf,#f6f7f9);border:1px solid var(--bd,#e3e6ea);border-radius:10px;padding:14px 18px;margin:20px 0}.toc b{display:block;margin-bottom:6px}.toc ol{margin:0;padding-left:1.4em}.toc li{margin:3px 0}.price-list{margin:0;padding-left:1.2em}.price-list li{margin:2px 0}.nextlist li.next-first{border:1px solid var(--ac,#2346c8);border-radius:10px;padding:10px 14px;margin:8px 0;list-style:none;margin-left:-1.4em}.next-badge{display:inline-block;background:var(--ac,#2346c8);color:#fff;font-size:12px;font-weight:700;border-radius:999px;padding:1px 10px;margin-right:8px;vertical-align:2px}details.hist{border:1px solid var(--bd,#e3e6ea);border-radius:10px;padding:12px 18px;margin:24px 0}details.hist summary{cursor:pointer;font-weight:700}</style>`;
const normTxt=x=>String(x).replace(/[\s　、。・：:？?！!「」『』（）()]/g,'').toLowerCase();
const dedupeList=arr=>{const seen=new Set(),out=[];for(const x of arr||[]){const k=normTxt(x);if(!k||seen.has(k))continue;seen.add(k);out.push(x)}return out};
// 目次：h2に id を付け、最初の表（ツール）／最初のh2（記事）の前に置く。ほかのカテゴリ・次にやることは目次に載せない
const addToc=(html,beforeTable)=>{const items=[];let n=0;
 const out=html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g,(m,attrs,inner)=>{const text=inner.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();if(!text)return m;n++;const idm=attrs.match(/id="([^"]+)"/);const id=idm?idm[1]:'sec-'+n;if(!/^(ほかのカテゴリ|次にやること)$/.test(text))items.push([id,text]);return idm?m:`<h2 id="${id}"${attrs}>${inner}</h2>`});
 if(items.length<3)return html;
 const toc=`<nav class="toc" aria-label="目次"><b>目次</b><ol>${items.map(([id,t])=>`<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol></nav>`;
 const anchor=beforeTable?out.indexOf('<table>'):out.search(/<h2[\s>]/);
 return anchor>0?out.slice(0,anchor)+toc+out.slice(anchor):out.replace('</h1>','</h1>'+toc)};
// 料金セル：／区切り（かっこの外）で行分けする。文面・数値は変えない
const priceCell=t=>{const raw=String(t.pricing||'');const segs=[];let depth=0,cur='';
 for(const ch of raw){if(ch==='（'||ch==='(')depth++;if(ch==='）'||ch===')')depth=Math.max(0,depth-1);if(ch==='／'&&depth===0){segs.push(cur);cur=''}else cur+=ch}
 segs.push(cur);const list=segs.map(x=>x.trim()).filter(Boolean);
 const body=list.length>=2?`<ul class="price-list">${list.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:esc(raw);
 return body+(priceDate(t)?`<span class="muted">${priceDate(t)}</span>`:'')};
// 向いている人・違い：tools.json 直下（fit/diff）と more（fit/notFit/diff）の重複セクションを1つにまとめる（項目は消さず完全一致だけ除く）
const fitMerged=t=>{const m=t.more||{};const fit=dedupeList([...(t.fit||[]),...(m.fit||[])]),notFit=dedupeList(m.notFit||[]);
 if(!fit.length&&!notFit.length)return '';
 return `<h2>${esc(t.name)}が向いている人・向かない人</h2>${fit.length?`<p><b>向いている人</b></p><ul>${fit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${notFit.length?`<p><b>向かない人</b></p><ul>${notFit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`};
const diffMerged=t=>{const m=t.more||{};const list=(m.diff||[]).filter(([sl,x])=>normTxt(x)!==normTxt(t.diff||''));
 if(!t.diff&&!list.length)return '';
 return `<h2>似たツールとの違い</h2>${t.diff?`<p>${esc(t.diff)}</p>`:''}${list.length?`<ul>${list.map(([sl,x])=>{const o=tools.find(y=>y.slug===sl);return `<li>${o?`<a href="../${o.slug}/">${esc(o.name)}</a>との違い：`:''}${esc(x)}</li>`}).join('')}</ul>`:''}`};
const moreNote=t=>{const m=t.more;if(!m)return '';const has=stepsHtml(t)||fitMerged(t)||diffMerged(t)||(m.tried&&m.tried.text);if(!has)return '';
 return `<p class="muted">この欄は${m.checked?esc(m.checked)+'に':''}公式ページ${(m.sources||[]).length?`（${m.sources.map(u=>`<a class="src-url" href="${esc(u)}" rel="noopener" target="_blank">${esc(u)}</a>`).join('、')}）`:''}で確認した内容です。</p>`};
const moreRest=t=>{const m=t.more;if(!m)return '';let h='';if(t.slug!=='deep-review')h+=stepsHtml(t);
 if(m.tried&&m.tried.text)h+=`<h2>無料枠で実際に試したこと</h2><p>${esc(m.tried.text)}</p><p class="muted">試した日：${esc(m.tried.date||'')}</p>`;
 return h};
// FAQの料金回答は要約だけにし、内訳は料金欄へ寄せる（料金段落の4重出現の圧縮。数値は glance と同じ出所）
const priceFaqShort=t=>{if(isGadget(t))return `本体価格は${t.gadget.price}、月額サブスクは${t.gadget.subscription}です（${t.gadget.priceChecked||'未確認'}に公式サイトで確認）。`;
 const free=isFree(t)?`無料枠は${freeSeg(t)}です。`:'無料プランの記載は公式サイトでは確認できていません。';
 const paid=okv(t.cheapest)?`有料プランの目安は${String(t.cheapest).replace(/。$/,'')}です。`:'';
 return free+paid+`プランごとの内訳は上の料金欄にまとめています${priceDate(t)}。`};
const faqItems=t=>{const auto=[[t.name+(isGadget(t)?'の価格は？':'の料金は？'),UI_EXCLUDED(t.slug)?priceFaq(t):priceFaqShort(t)],[t.name+'は日本語に対応していますか？',t.japanese]];
 const seen=new Set(auto.map(([q])=>normTxt(q)));
 const rest=(((t.more||{}).faq)||[]).filter(([q])=>{const k=normTxt(q);if(seen.has(k))return false;seen.add(k);return true});
 return [...auto,...rest]};
const faqSection=t=>`<h2>よくある質問</h2>${faqItems(t).map(([q,an])=>`<h3>Q. ${esc(q)}</h3><p>A. ${esc(an)}</p>`).join('')}`;
// 記事末尾の並び替え部品：h2セクションの切り出し
const cutSection=(h,re)=>{const m=h.match(re);if(!m)return[h,''];const start=m.index;const rest=h.slice(start+m[0].length);const nx=rest.search(/<h2[\s>]/);const end=nx<0?h.length:start+m[0].length+nx;return[h.slice(0,start)+h.slice(end),h.slice(start,end)]};
const TOP_TOOLS=6;const siteLast=[last,...arts.map(a=>a.updated||a.date||''),...NEWS.map(n=>n.added)].sort().pop();const TOPN=10;
page('index.html',`AIツール${tools.length}件の無料枠・料金比較｜${SITE}`,`AIツール${tools.length}件の無料枠と料金を、公式サイトの情報で確認して日本語で比較できます。開発・音楽・音声・画像・動画・文字起こし・チャットAIなど、用途別に無料から試せるツールを探せます。`,
`<section class="hero"><div class="w"><h1>AIの使い方と料金を、<br>身近なお金の目線で調べる。</h1><p class="lead">仕事や暮らしで使うAIツールの、できること・無料枠・料金を公式サイトで確認してまとめています。初心者でも、まずは無料から試せます。</p><div class="search" role="search"><input id="q" type="search" aria-label="ツールを検索" placeholder="例：文字起こし、画像生成、無料" autocomplete="off" enterkeyhint="search"></div><div class="chips" id="f"><button class="tag on" data-c="">すべて</button>${cats.map(c=>`<button class="tag" data-c="${esc(c)}">${esc(c)} <small>(${inCat(c).length})</small></button>`).join('')}<a class="chip" href="./articles/muryou-ai-tool-ichiran/">無料で使えるツール <small>(${COUNTS.free}件)</small></a></div><p class="sub">最終更新 ${jd(siteLast)} ／ 掲載 ${tools.length} ツール（無料判定 ${COUNTS.free} 件）／ 比較・解説記事 ${artsL.length} 本</p></div></section><main class="w">${(()=>{const items=[
{href:'./articles/ai-gijiroku-tool-hikaku/',t:'会議の議事録を自動化',d:'録音から要約まで、無料枠があるツールを比較',ico:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" stroke-width="2"/><path d="M8 10h8M8 14h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'},
{href:'./articles/opusclip-tsukaikata-ryoukin/',t:'長い動画をショートに',d:'OpusClipなど、無料プランでどこまでできるか',ico:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2"/><path d="M10 9l5 3-5 3V9z" fill="currentColor"/></svg>'},
{href:'./articles/ai-writing-tool-hikaku/',t:'文章・ブログを書く',d:'日本語の文章作成AIを料金と無料枠で比較',ico:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 19l1.5-5.5L16 4.5a2 2 0 012.8 2.8L9.5 16.5 4 19z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13.5 7.5l3 3" stroke="currentColor" stroke-width="2"/></svg>'},
{href:'./articles/muryou-ai-tool-ichiran/',t:'無料で始める',d:'無料判定'+COUNTS.free+'件から一般向け'+COUNTS.excerpt+'件を抜粋して一覧',ico:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'}
];return '<div class="sec-h" style="margin-top:0"><h2>何をしたいですか？</h2></div><div class="purpose">'+items.map(i=>'<a class="pcard" href="'+i.href+'"><span class="ico">'+i.ico+'</span><div><b>'+i.t+'</b><span>'+i.d+'</span></div></a>').join('')+'</div>';})()}<div class="sec-h"><h2>新着AIツール</h2><span class="muted" id="cnt" aria-live="polite">新しい順に${TOP_TOOLS}件の抜粋（全${tools.length}件）</span></div><div class="grid list" id="grid">${tools.slice(0,TOP_TOOLS).map(t=>card(t,'./')).join('')}</div><div id="none" class="none" hidden><b>「<span id="nq"></span>」に当てはまるツールは見つかりませんでした。</b><p>短い言葉（例：「文字起こし」「画像」「動画」）で試すか、<button type="button" class="linkbtn" id="reset">条件を消して全${tools.length}件を見る</button>。<a href="./categories/">カテゴリ</a>や<a href="./articles/">比較・解説記事</a>からも探せます。</p></div><div id="ahits" class="ahits" hidden><b>記事の中から</b><ul></ul></div><p>最初は新しい${TOP_TOOLS}件の抜粋を表示しています。上の検索やカテゴリのボタンでは、全${tools.length}件から絞り込めます。ほかのツールは、カテゴリのページか<a href="./articles/muryou-ai-tool-ichiran/">無料で使えるAIツール一覧</a>から探せます。</p><div class="sec-h"><h2>カテゴリから探す</h2><a href="./categories/">カテゴリ一覧</a></div><div class="chips">${cats.map(c=>`<a class="chip" href="./category/${catSlug(c)}/">${esc(c)} <small>(${inCat(c).length})</small></a>`).join('')}</div><div class="sec-h"><h2>比較・解説記事</h2><a href="./articles/">記事一覧</a></div><div class="arts">${[...artsL].sort((x,y)=>(y.updated||y.date||'').localeCompare(x.updated||x.date||'')).slice(0,TOPN).map(a=>`<a class="art" href="./articles/${a.slug}/"><small>${a.updated||a.date||''}</small>${esc(syncArt(a,a.title))}</a>`).join('')}</div><p><a href="./articles/">記事をすべて見る（${artsL.length}本）</a></p>${NEWSBOX('./')}<p class="muted">用途から探すときは<a href="./categories/">カテゴリ一覧</a>へ。新着ツールの<a href="./newsletter/">メール配信</a>も準備中です。</p><div class="sec-h"><h2>はじめての方へ</h2></div><div class="steps3"><div class="step"><b>やりたいことを選ぶ</b><p>上のカードか検索から、目的に近い記事やツールを開きます。</p></div><div class="step"><b>料金・無料枠を確かめる</b><p>各ページに公式サイトで確認した料金と無料枠を載せています。</p></div><div class="step"><b>公式サイトで申し込む</b><p>気に入ったら公式サイトへ。アフィリエイトの場合は「PR」と表示します。</p></div></div></main><script>(function(){var c='',q=document.getElementById('q'),bs=document.querySelectorAll('#f button'),g=document.getElementById('grid'),g0=g.innerHTML,T=${JSON.stringify(tools.map(t=>[t.slug,esc(t.name),esc(t.category),esc(t.summary),nefuda(t),[t.category,...(t.extraCategories||[])]])).replace(/</g,'\\u003c')},n=document.getElementById('cnt');var A=${JSON.stringify(artsL.map(a=>[a.slug,a.title])).replace(/</g,'\\u003c')},no=document.getElementById('none'),nq=document.getElementById('nq'),ah=document.getElementById('ahits'),N=function(x){return (x.normalize?x.normalize('NFKC'):x).toLowerCase()};function u(){var v=N(q.value.trim()),k=0,all=!c&&!v;if(all){g.innerHTML=g0;k=${TOP_TOOLS}}else{var r=T.filter(function(t){return (!c||t[5].indexOf(c)>=0)&&(!v||N(t[1]+' '+t[2]+' '+t[3]+(t[4]?' 無料':'')).indexOf(v)>=0)});k=r.length;g.innerHTML=r.map(function(t){return '<div class="card"><div class="c-main"><a class="cat" href="./category/'+encodeURIComponent(t[2])+'/">'+t[2]+'</a><h3><a href="./tools/'+t[0]+'/">'+t[1]+'</a></h3><p>'+(t[3].length>70?t[3].slice(0,69)+'…':t[3])+'</p></div><div class="c-tag">'+t[4]+'</div></div>'}).join('')}n.textContent=all?'新しい順に${TOP_TOOLS}件の抜粋（全${tools.length}件）':k+'件表示';no.hidden=k>0;if(!k)nq.textContent=q.value.trim()||c;var h=v?A.filter(function(a){return N(a[1]).indexOf(v)>=0}).slice(0,5):[];ah.hidden=!h.length;ah.querySelector('ul').innerHTML=h.map(function(a){return '<li><a href="./articles/'+a[0]+'/">'+a[1].replace(/[&<>"]/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]})+'</a></li>'}).join('')}document.getElementById('reset').onclick=function(){q.value='';c='';bs.forEach(function(x){x.classList.toggle('on',!x.dataset.c)});u();q.focus()};bs.forEach(function(b){b.onclick=function(){bs.forEach(function(x){x.classList.remove('on')});b.classList.add('on');c=b.dataset.c;u()}});q.oninput=u})()</script>`,'./',[{'@context':'https://schema.org','@type':'WebSite','@id':BASE+'/#website',name:SITE,url:BASE+'/',inLanguage:'ja',description:'新しく出た・更新されたAIツールを日本語で紹介するサイトです。料金や機能は各公式サイトを見て書いています。',publisher:{'@id':BASE+'/#organization'}},{'@context':'https://schema.org','@type':'ItemList',name:'新着AIツール',numberOfItems:TOP_TOOLS,itemListElement:tools.slice(0,TOP_TOOLS).map((t,i)=>({'@type':'ListItem',position:i+1,url:`${BASE}/tools/${t.slug}/`,name:t.name}))}]);
const REP_EARLY=new Set(['value-ai-writer','ai-blogkun-gold']); // 2026-12-14: rakurinは評判クエリの食い合い削減のため導線を後段へ
const repP=(t,early)=>{const n=SEOFIX.notta['tools/'+t.slug+'/'];if(!n||REP_EARLY.has(t.slug)!==early)return '';return '<p>'+n+'</p>'};
const LEGACY_TOOL_BODY=t=>`<article class="prose"><nav class="muted"><a href="../../">ホーム</a> › <a href="../../category/${catSlug(t.category)}/">${esc(t.category)}</a> › ${esc(t.name)}</nav><h1>${esc(t.name)}</h1><p class="t-meta">${badges(t)}<span class="byline">運営者：<a href="../../about/">ラク先生</a>／情報確認日 ${t.checked||'未確認'}</span></p>${toolPr(t)}${toolLead(t)}${t.slug==='deep-review'?stepsHtml(t):''}${glance(t)}${toolCta(t)}${toolAmz(t)}<p>${esc(t.summary)}</p>${repP(t,true)}${toolImg(t)}${toolHow(t)}${repP(t,false)}${t.slug==='rakurin'?`<h2>無料枠の記事数</h2><p>このページはツールの概要です。ネット上には無料枠を「約1記事」と書く記事もありますが、情報確認日時点の公式表記は「毎月約2記事」です。料金は変わることがあるので、<a href="https://rakurin.net/" rel="noopener" target="_blank">公式サイト</a>でも確かめてください。</p>`:''}<table><tr><th>カテゴリ</th><td><a href="../../category/${catSlug(t.category)}/">${esc(t.category)}</a></td></tr><tr><th>使い道</th><td><ul>${t.uses.map(u=>`<li>${esc(u)}</li>`).join('')}</ul></td></tr><tr><th>料金</th><td>${esc(t.pricing)}${priceDate(t)?`<span class="muted">${priceDate(t)}</span>`:''}</td></tr>${gadgetRows(t)}<tr><th>日本語対応</th><td>${esc(t.japanese)}</td></tr><tr><th>公式サイト</th><td><a href="${esc(t.url)}" rel="noopener" target="_blank">${esc(t.url)}</a></td></tr><tr><th>追加日</th><td>${t.added}</td></tr><tr><th>情報確認日</th><td>${t.checked||'未確認'}</td></tr></table><p class="muted">「未確認」は公式サイトで確認できなかった項目です。</p>${t.fit?`<h2>向いている人</h2><ul>${t.fit.map(u=>`<li>${esc(u)}</li>`).join('')}</ul>`:''}${t.diff?`<h2>似たツールとの違い</h2><p>${esc(t.diff)}</p>`:''}${toolMidAff(t)}${toolMore(t)}<h2>よくある質問</h2><h3>Q. ${esc(t.name)}の${isGadget(t)?'価格':'料金'}は？</h3><p>A. ${esc(priceFaq(t))}</p><h3>Q. ${esc(t.name)}は日本語に対応していますか？</h3><p>A. ${esc(t.japanese)}</p>${((t.more||{}).faq||[]).map(([q,an])=>`<h3>Q. ${esc(q)}</h3><p>A. ${esc(an)}</p>`).join('')}${toolEndAff(t)}${toolSrcList(t)}${toolNext(t)}<h2>ほかのカテゴリ</h2><p>${cats.filter(c=>c!==t.category).map(c=>`<a class="tag" href="../../category/${catSlug(c)}/">${esc(c)}</a>`).join(' ')}</p></article>`;
const toolBody=t=>{if(UI_EXCLUDED(t.slug))return LEGACY_TOOL_BODY(t);
 const body=`<article class="prose">${UI_STYLE}<nav class="muted"><a href="../../">ホーム</a> › <a href="../../category/${catSlug(t.category)}/">${esc(t.category)}</a> › ${esc(t.name)}</nav><h1>${esc(t.name)}</h1><p class="t-meta">${badges(t)}<span class="byline">運営者：<a href="../../about/">ラク先生</a>／情報確認日 ${t.checked||'未確認'}</span></p>${toolPr(t)}${toolLead(t)}${glance(t)}${toolCta(t)}${toolAmz(t)}<p>${esc(t.summary)}</p>${repP(t,true)}${toolImg(t)}${toolHow(t)}${repP(t,false)}${t.slug==='rakurin'?`<h2>無料枠の記事数</h2><p>このページはツールの概要です。ネット上には無料枠を「約1記事」と書く記事もありますが、情報確認日時点の公式表記は「毎月約2記事」です。料金は変わることがあるので、<a href="https://rakurin.net/" rel="noopener" target="_blank">公式サイト</a>でも確かめてください。</p>`:''}<table><tr><th>カテゴリ</th><td><a href="../../category/${catSlug(t.category)}/">${esc(t.category)}</a></td></tr><tr><th>使い道</th><td><ul>${t.uses.map(u=>`<li>${esc(u)}</li>`).join('')}</ul></td></tr><tr><th>料金</th><td>${priceCell(t)}</td></tr>${gadgetRows(t)}<tr><th>日本語対応</th><td>${esc(t.japanese)}</td></tr><tr><th>公式サイト</th><td><a href="${esc(t.url)}" rel="noopener" target="_blank">${esc(t.url)}</a></td></tr><tr><th>追加日</th><td>${t.added}</td></tr><tr><th>情報確認日</th><td>${t.checked||'未確認'}</td></tr></table><p class="muted">「未確認」は公式サイトで確認できなかった項目です。</p>${fitMerged(t)}${diffMerged(t)}${moreNote(t)}${toolMidAff(t)}${moreRest(t)}${toolNext(t)}${faqSection(t)}${toolEndAff(t)}${toolSrcList(t)}<h2>ほかのカテゴリ</h2><p>${cats.filter(c=>c!==t.category).map(c=>`<a class="tag" href="../../category/${catSlug(c)}/">${esc(c)}</a>`).join(' ')}</p></article>`;
 return addToc(body,true)};
for(const t of tools){page(`tools/${t.slug}/index.html`,toolTitle(t),toolDesc(t),toolBody(t),'../../',[isGadget(t)?gadgetLD(t,fs.existsSync(`static/og/tool-${t.slug}.png`)?`${BASE}/og/tool-${t.slug}.png`:BASE+'/ogp.png'):{'@context':'https://schema.org','@type':'SoftwareApplication',name:t.name,url:t.url,description:t.description||t.summary,applicationCategory:t.category,image:fs.existsSync(`static/og/tool-${t.slug}.png`)?`${BASE}/og/tool-${t.slug}.png`:BASE+'/ogp.png',inLanguage:'ja',mainEntityOfPage:`${BASE}/tools/${t.slug}/`,datePublished:t.added,dateModified:t.checked||t.added,author:PERSON,publisher:ORG,...swExtra(t)},crumbs([[t.category,`${BASE}/category/${catSlug(t.category)}/`],[t.name,`${BASE}/tools/${t.slug}/`]]),{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqItems(t).map(([q,an])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:an}}))}]);}
page('categories/index.html',`カテゴリ一覧｜${SITE}`,`AIツールのカテゴリ一覧。${cats.map(c=>`${c}（${inCat(c).length}件）`).join('・')}`,`<h1>カテゴリ</h1>${cats.map(c=>`<div class="card"><a href="../category/${catSlug(c)}/">${esc(c)}</a>（${inCat(c).length}件）</div>`).join('')}`,'../',[crumbs([['カテゴリ',BASE+'/categories/']])]);
for(const c of cats)page(`category/${c}/index.html`,withSite(c===GADGET?`AIガジェット${inCat(c).length}件｜本体価格と月額の有無`:`${c}のAIツール${inCat(c).length}件｜無料枠と料金`),catDesc(c),`<nav class="muted"><a href="../../">ホーム</a> › <a href="../../categories/">カテゴリ</a> › ${esc(c)}</nav><h1>${c===GADGET?'AIガジェット（AIを使う機器）':esc(c)+'のAIツール'}</h1>${INTRO[c]?`<p>${INTRO[c]}</p>`:''}<p class="muted">${inCat(c).length}件・新しい順${c===GADGET?'（ほかのカテゴリのツールで、専用の機器があるものも含みます）':'／<a href="../../articles/muryou-ai-tool-ichiran/">無料で使えるツールだけ見る</a>'}</p><div class="list">${inCat(c).map(t=>card(t,'../../')).join('')}</div><h2>ほかのカテゴリ</h2><p>${cats.filter(x=>x!==c).map(x=>`<a class="tag" href="../${catSlug(x)}/">${esc(x)}</a>`).join(' ')}</p>`,'../../',[crumbs([['カテゴリ',BASE+'/categories/'],[c,`${BASE}/category/${catSlug(c)}/`]])]);
page('submit/index.html',`掲載申し込み｜${SITE}`,'AIツールの掲載申し込みについて',`<article class="prose"><h1>掲載申し込み</h1><h2>無料掲載</h2><p>AIツールの掲載は無料で受け付ける予定です。編集部で公式サイトの内容を確認したうえで、順番に掲載します。掲載内容や順番は編集方針にもとづいて決め、誇張した表現は使いません。</p><div class="box">申し込みは <a href="https://github.com/888marui/ai-tools-shinchaku/issues/new?template=listing.yml" rel="noopener">GitHubの申し込みフォーム</a> から受け付けています（GitHubアカウントが必要です）。</div><h2>有料オプション</h2><p>優先掲載などの有料オプションは<b>準備中</b>です（料金は未定）。</p></article>`,'../');
page('about/index.html',`このサイトについて｜${SITE}`,`${SITE}の運営方針`,`<article class="prose"><h1>このサイトについて</h1><p>${SITE}は、新しく出た・更新されたAIツールを日本語で紹介する新着まとめサイトです。</p><h2>編集方針</h2><ul><li>情報は各ツールの公式サイトで確認し、確認できない項目は「未確認」と表記します。</li><li>誇張した表現や「稼げる」といった収益の約束はしません。</li><li>暗号資産の取引所や、投資の助言をするツールは掲載しません。</li><li>紹介文の作成にはAIを使っています。</li></ul><h2 id="how">誰が・どのように調べているか</h2><p>このサイトは、下の運営者情報にある運営者（ラク先生）が運営しています。記事とツールページの下調べと文章の下書きには、AIを使っています。公開するページは、運営者の管理のもとで、次の手順で作っています。</p><ol><li>料金・機能・日本語対応などは、各ツールの公式サイトや公式の発表を出典にし、記事やツールページの「出典」にリンクを載せます。</li><li>出典を見て書いた日を「最終確認日」として載せます。料金は、金額と確認日をあわせて載せます。料金や内容はその後に変わることがあります。</li><li>公式サイトで確かめられなかったことは、確かめられなかったと書きます。</li><li>記事やツールページは公式の情報を整理したもので、ツールを実際に使って試した結果をもとに書いたものではありません。</li></ol><p>アフィリエイトのリンクには「PR」と表示し、rel=&quot;sponsored&quot; を付けています。</p><p>内容の誤りに気づいたときは、<a href="../contact/">お問い合わせページ</a>からお知らせください。確認して、必要なら記事を直し、最終確認日を更新します。</p><h2>広告について</h2><p>当サイトはアフィリエイトプログラムを利用しています。「PR」と表示したリンクから登録・購入があった場合、運営者が報酬を受け取ることがあります。掲載内容や評価は報酬の有無で変えません。</p><h2>運営者情報</h2><p>このサイトは「ラク先生」が運営しています。ラク先生は非エンジニアで、AIエージェントによる自動化の実録を連載しています。このサイトの更新の裏側や、AIツールを実際にどう使っているかは、noteの実録シリーズとThreadsで発信しています。</p><table><tr><th>サイト名</th><td>${SITE}</td></tr><tr><th>運営者</th><td>ラク先生</td></tr><tr><th>note</th><td><a href="https://note.com/rakusensei24" rel="noopener">https://note.com/rakusensei24</a>（実録シリーズを連載中）</td></tr><tr><th>Threads</th><td><a href="https://www.threads.com/@rakusensei24" rel="noopener">https://www.threads.com/@rakusensei24</a></td></tr><tr><th>X</th><td><a href="https://x.com/888marui" rel="noopener">https://x.com/888marui</a></td></tr><tr><th>連絡先</th><td><a href="../contact/">お問い合わせページ</a></td></tr></table><p><a href="../privacy/">プライバシーポリシー</a></p></article>`,'../');
page('newsletter/index.html',`メール配信｜${SITE}`,'新着AIツールのメール配信','<article class="prose"><h1>メール配信（準備中）</h1><div class="box">新着AIツールをお届けするメール配信は<b>準備中</b>です。配信の頻度は、始めるときにこのページでお知らせします。</div></article>','../');
const AIO=require('./data/aio.js');
const artBody=a=>{const x=AIO[a.slug]||{};let h=linkSources(a.slug===FREE_SLUG?syncFreeBody(a.body):a.body);for(const [o,n] of Object.entries(x.h2||{}))h=h.split(`<h2>${o}</h2>`).join(`<h2>${n}</h2>`);h=h.replace(/(<\/h1><p class="muted">更新日：)\d+年\d+月\d+日/,(m,p)=>p+jd(a.updated||a.date||'2026-10-16'));
const af=artTools(a).map(z=>tools.find(t=>t.slug===z)).filter(t=>t&&t.affiliate);
// 広告ボタンの出し方（2026-11-18）：ボタンの文言は「何が見られるか」を書く。冒頭はこの記事の主役（見出しに名前があるツール）だけに絞り、全ツールのボタンは比較表の下にまとめる。読み終えた位置（関連・出典の前）にも主役のボタンを1つ置く
const ctaLbl=t=>isGadget(t)?`${t.name}を公式サイトで見る`:`${t.name}の料金・プランを見る`;
const ctaA=t=>isSignupPaused(t)?pausedNotice(t):`<a class="cta" href="${esc(t.affiliate.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(ctaLbl(t))}</a>`;
const ctaNote='<p class="muted" style="font-weight:400;margin:8px 0 0">ボタンはアフィリエイトリンク（PR）です。料金は申し込み前に公式サイトでご確認ください。</p>';
const h1t=artH1(a);const nameKeys=t=>[t.name,t.name.replace(/\s*(GOLD|byGMO)$/,''),...t.name.split(/[（）()]+/)].map(k=>k.trim()).filter(k=>k.length>=3);const mainAf=af.filter(t=>nameKeys(t).some(k=>h1t.includes(k))).slice(0,2);const lead=mainAf.length?mainAf:af.slice(0,2);
const ctaBox=af.length?`<div class="ctabox"><p>この記事で紹介している公式サイト<span class="pr">PR</span></p>${af.map(ctaA).join('')}${ctaNote}</div>`:'';
const topBox=af.length?(af.length<=3?ctaBox:`<div class="ctabox"><p>${mainAf.length?'この記事で中心に紹介している公式サイト':'この記事で紹介している公式サイト（一部）'}<span class="pr">PR</span></p>${lead.map(ctaA).join('')}<p class="muted" style="font-weight:400;margin:8px 0 0">ボタンはアフィリエイトリンク（PR）です。ほかの${af.length-lead.length}つのツールのボタンは、比較表の下にまとめています。</p></div>`):'';
const endBox=af.length?`<div class="ctabox ctaend"><p>読み終えたら、最新の料金・条件を公式サイトで確かめる<span class="pr">PR</span></p>${lead.map(ctaA).join('')}${ctaNote}</div>`:'';
const am=artTools(a).map(z=>tools.find(t=>t.slug===z)).filter(t=>t&&amzUrl(t));
const amzBox=am.length?`<div class="amzbox"><p>買えるお店（Amazon）<span class="pr">PR</span></p>${am.map(t=>amzBtn(t,t.name+'をAmazonで見る')).join('')}<p class="muted">${AMZ_NOTE}${AMZ_SENT}</p></div>`:'';
const stickyLead=(lead.filter(t=>!isSignupPaused(t))[0]||af.filter(t=>!isSignupPaused(t))[0]);
const sticky=stickyLead?`<div class="sticky"><a class="cta" href="${esc(stickyLead.affiliate.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(ctaLbl(stickyLead))}</a><span class="pr">PR</span></div><script>document.body.classList.add('hs')</script>`:'';
const prNote=(af.length||am.length||/rel="sponsored/.test(h))?'<p class="prnote"><span class="pr">PR</span> この記事にはアフィリエイトリンク（広告）が含まれます。「PR」と表示したリンクはアフィリエイト（広告）です。掲載内容は報酬で変えていません。</p>':'';
const byline=`<p class="byline">運営者：<a href="../../about/">ラク先生</a>／最終確認日 ${a.updated||a.date||'2026-10-16'}</p>`;
const howto=howBox(a,h),terms=termBox(a);
// 最初の画面でCTAに届くよう、調べ方・用語より前に提携CTAを置く
h=h.replace('</h1>',`</h1>${prNote}${byline}${topBox}${howto}${x.termsEnd?'':terms}`);
if(x.lead){const ins=`<div class="box"><b>結論：</b>${esc(x.lead)}</div>`;const i=h.indexOf(byline);if(i>=0){const j=i+byline.length;h=h.slice(0,j)+ins+h.slice(j);}}
else{const i=h.indexOf('<p><b>結論：</b>');if(i>=0&&i<4000){const j=h.indexOf('</p>',i);h=h.slice(0,i)+'<div class="box">'+h.slice(i+3,j)+'</div>'+h.slice(j+4)}}
if(ctaBox){const t1=h.indexOf('</table>');if(t1>0)h=h.slice(0,t1+8)+ctaBox+h.slice(t1+8);else if(topBox!==ctaBox)h=h.replace(topBox,ctaBox);}
if(amzBox){const e=h.indexOf('</table>')+8;if(e>8){const c2=ctaBox&&h.startsWith(ctaBox,e)?ctaBox.length:0;h=h.slice(0,e+c2)+amzBox+h.slice(e+c2)}else h=h.replace('</h1>','</h1>'+amzBox)}
if(x.recommend){const rec=`<h2>こんな人におすすめ</h2><ul>${x.recommend.map(([n,w])=>`<li><b>${esc(n)}</b>：向いている人は${esc(w)}</li>`).join('')}</ul>`;const t=h.indexOf('</table>'),k=t<0?-1:h.indexOf('<h2>',t);h=k<0?h+rec:h.slice(0,k)+rec+h.slice(k);}
h=h.replace(/<p class="muted">PR：[^<]*<\/p>/g,'');
// まとめで結論を先に言ってから公式サイトのボタンを置く（2026-11-27 なべたろ氏の比較記事の型）。recommend（向いている人）がある記事で、本文に「まとめ」「結論」の見出しがないときだけ、向いている人ごとの結論を読み終えた位置（最後のボタンの直前）にもう一度出す
const endVerdict=(endBox&&x.recommend&&x.recommend.length&&!/<h2>(まとめ|結論)/.test(h))?`<h2>${x.recommend.length>=2?'まとめ：結局どれを選ぶ？':'まとめ：向いている人'}</h2><p>この記事の結論を、向いている人ごとにまとめます。</p><ul>${x.recommend.map(([n,w])=>`<li><b>${esc(n)}</b>：${esc(w)}</li>`).join('')}</ul>`:'';
if(endBox){const t2=h.lastIndexOf('</table>');const m=/<h2>(関連|この記事の更新履歴|出典)/g;m.lastIndex=Math.max(t2,0);const r=m.exec(h);h=r?h.slice(0,r.index)+endVerdict+endBox+h.slice(r.index):h+endVerdict+endBox;}
if(x.faq){if(UI_EXCLUDED(a.slug))h+=`<h2>よくある質問</h2>${x.faq.map(([q,an])=>`<h3>Q. ${esc(q)}</h3><p>A. ${esc(syncArt(a,an))}</p>`).join('')}`;
 else{const bodyText=normTxt(h.replace(/<[^>]+>/g,''));const add=x.faq.filter(([q])=>!bodyText.includes(normTxt(q)));
  if(add.length){const items=add.map(([q,an])=>`<h3>Q. ${esc(q)}</h3><p>A. ${esc(syncArt(a,an))}</p>`).join('');
   if(/<h2>よくある質問<\/h2>/.test(h)){const [rest,sec]=cutSection(h,/<h2>よくある質問<\/h2>/);h=rest+'\u0001FAQSEC\u0001'+sec+items;}
   else h+=`<h2>よくある質問</h2>${items}`;}}}
if(x.termsEnd&&terms){const si=h.indexOf('<h2>出典');if(si>=0)h=h.slice(0,si)+terms+h.slice(si);else h+=terms;}
if(UI_EXCLUDED(a.slug))return h+sticky;
// 末尾は 関連（次に読む＋紹介ツールの詳細）→ FAQ → 更新履歴（折りたたみ）の順に寄せる
let faqSec='';[h,faqSec]=cutSection(h,/<h2>よくある質問<\/h2>/);
if(h.includes('\u0001FAQSEC\u0001'))h=h.replace('\u0001FAQSEC\u0001','');
let histSec='';[h,histSec]=cutSection(h,/<h2>[^<]*更新履歴<\/h2>/);
const hist=histSec?`<details class="hist"><summary>${esc(histSec.match(/<h2>([^<]*)<\/h2>/)[1])}</summary>${histSec.replace(/<h2>[^<]*<\/h2>/,'')}</details>`:'';
const at=artTools(a).map(z=>tools.find(t=>t.slug===z)).filter(Boolean);
const toolList=at.length?`<h2>この記事で紹介したツールの詳細</h2><ul>${at.map(t=>`<li><a href="../../tools/${t.slug}/">${esc(t.name)}</a>（料金・日本語対応・公式サイト）</li>`).join('')}</ul>`:'';
h=UI_STYLE+`<nav class="muted"><a href="../../">ホーム</a> › <a href="../../articles/">比較・解説記事</a> › ${esc(syncArt(a,a.title))}</nav>`+h+readNext(a)+toolList+faqSec+hist;
return addToc(h,false)+sticky;};

const faqLD=a=>{const x=AIO[a.slug];return x&&x.faq?[{'@context':'https://schema.org','@type':'FAQPage',mainEntity:x.faq.map(([q,an])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:syncArt(a,an)}}))}]:[];};
// title・description の「Nつ」が見出し（h1）と食い違っていたら警告する（記事の更新でツール数が変わったときの直し忘れ防止）
for(const a of arts){const h1=(a.body.match(/<h1>([\s\S]*?)<\/h1>/)||[])[1]||'';const n=v=>(String(v).match(/(\d+)つ/)||[])[1];const k='articles/'+a.slug+'/';for(const [w,v] of [['title',artTitle(a)],['description',SEOFIX.meta[k]||a.desc]])if(n(h1)&&n(v)&&n(h1)!==n(v))console.warn(`[要確認] ${k} の${w}は「${n(v)}つ」、見出しは「${n(h1)}つ」です`)}
for(const a of arts)page(`articles/${a.slug}/index.html`,syncArt(a,artTitle(a)),syncArt(a,(AIO[a.slug]&&AIO[a.slug].lead&&!a.desc.includes(AIO[a.slug].lead.split('。')[0])?AIO[a.slug].lead.split('。')[0]+'。'+a.desc:a.desc)),'<article class="prose">'+(UI_EXCLUDED(a.slug)?artBody(a)+(()=>{const at=artTools(a).map(x=>tools.find(t=>t.slug===x)).filter(Boolean);return readNext(a)+(at.length?`<h2>この記事で紹介したツールの詳細</h2><ul>${at.map(t=>`<li><a href="../../tools/${t.slug}/">${esc(t.name)}</a>（料金・日本語対応・公式サイト）</li>`).join('')}</ul>`:'')})():artBody(a))+`<div class="nextbox"><h2>次にやること</h2><p class="muted" style="margin:0">関連記事を読むか、カテゴリから似たツールを探してください。</p><div class="nextacts"><a class="cta sec" href="../../categories/">カテゴリから探す</a><a class="cta sec" href="../../articles/muryou-ai-tool-ichiran/">無料で使えるツール</a><a class="cta sec" href="../../articles/">記事一覧</a></div></div><p class="muted">新着ツールの<a href="../../newsletter/">メール配信</a>も準備しています。公開日 ${a.date||'2026-10-16'}／更新日 ${a.updated||a.date||'2026-10-16'}</p></article>`,'../../',[{'@context':'https://schema.org','@type':'Article',headline:syncArt(a,artH1(a)),description:syncArt(a,a.desc),datePublished:a.date||'2026-10-16',dateModified:a.updated||a.date||'2026-10-16',inLanguage:'ja',author:PERSON,publisher:ORG,mainEntityOfPage:`${BASE}/articles/${a.slug}/`,image:fs.existsSync(`static/og/${a.slug}.png`)?`${BASE}/og/${a.slug}.png`:BASE+'/ogp.png'},crumbs([['記事',BASE+'/articles/'],[syncArt(a,artH1(a)),`${BASE}/articles/${a.slug}/`]]),...faqLD(a)],a.noindex?'<meta name="robots" content="noindex,follow">':'');
page('articles/index.html',`記事一覧｜${SITE}`,`AIツールの比較・使い方記事${artsL.length}本の一覧。文字起こし・画像生成・動画生成・AIチャット・音声読み上げなどを、公式サイトで確認した料金や無料枠で整理しています。`,`<h1>記事一覧</h1>${artsL.map(a=>`<div class="card"><h2><a href="./${a.slug}/">${esc(syncArt(a,a.title))}</a></h2><p>${esc(syncArt(a,a.desc))}</p></div>`).join('')}`,'../',[{'@context':'https://schema.org','@type':'ItemList',name:'記事一覧',numberOfItems:artsL.length,itemListElement:artsL.map((a,i)=>({'@type':'ListItem',position:i+1,url:`${BASE}/articles/${a.slug}/`,name:syncArt(a,a.title)}))},crumbs([['記事',BASE+'/articles/']])]);

const free=tools.filter(isFree);
// /free/ は検索向けの正のページ（無料AIツール一覧の記事）に統合（2026-10-31）
moved('free/','articles/muryou-ai-tool-ichiran/');
page('privacy/index.html',`プライバシーポリシー｜${SITE}`,`${SITE}のプライバシーポリシー（個人情報・アクセス解析・広告・アフィリエイトについて）`,`<article class="prose"><h1>プライバシーポリシー</h1><p class="muted">制定日：2026年10月20日／改定日：2026年11月9日（Google アナリティクスの利用と、Amazonアソシエイトの関係明記を追記）</p><h2>個人情報の取り扱い</h2><p>当サイトは、お問い合わせの際にメールアドレス等の個人情報をいただくことがあります。いただいた情報は、お問い合わせへの回答のためだけに使い、法令にもとづく場合を除き、本人の同意なく第三者に提供しません。</p><h2>アクセス解析・Cookie</h2><p>当サイトは、サイト改善のためにアクセス状況を把握するツール（Google Search Console、Cloudflare Web Analytics 等）を利用することがあります。Cloudflare Web Analytics は Cookie を使わずに、閲覧されたページや参照元などを集計します。これらのツールはCookie等を使って匿名のデータを収集することがあり、個人を特定するものではありません。Cookieはブラウザの設定で無効にできます。</p><h2>Google アナリティクスの利用</h2><p>当サイトは、サイトの改善と、どのページのどのリンク（広告リンクを含む）が使われているかを把握するために、Google LLC が提供するアクセス解析ツール「Google アナリティクス」を利用しています。Google アナリティクスは Cookie を使って、閲覧したページ、サイト外へのリンクのクリック、参照元、おおよその地域、ブラウザや端末の種類などのデータを収集します。これらのデータは匿名で、氏名やメールアドレスなど個人を特定する情報は含みません。</p><p>収集されたデータは Google のポリシーにもとづいて管理されます。詳しくは<a href="https://policies.google.com/technologies/partner-sites?hl=ja" rel="noopener" target="_blank">Google のサービスを使用するサイトやアプリから収集した情報の Google による使用</a>と<a href="https://policies.google.com/privacy?hl=ja" rel="noopener" target="_blank">Google プライバシーポリシー</a>をご覧ください。</p><p>データの収集を望まない場合は、<a href="https://tools.google.com/dlpage/gaoptout?hl=ja" rel="noopener" target="_blank">Google アナリティクス オプトアウト アドオン</a>をブラウザに追加するか、ブラウザの設定で Cookie を無効にすることで、Google アナリティクスによる収集を止められます。</p><h2>広告・アフィリエイトについて</h2><p>当サイトはアフィリエイトプログラムを利用しており、「PR」と表示したリンクから商品・サービスの申し込みがあった場合、運営者が報酬を受け取ることがあります。Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。リンク先での個人情報の取り扱いは、各事業者のプライバシーポリシーに従います。今後、第三者配信の広告サービス（Google AdSense 等）を利用する場合は、本ページを更新してお知らせします。</p><h2>免責事項</h2><p>掲載情報は公式サイトをもとに確認していますが、正確性・最新性を保証するものではありません。料金や機能は変更されることがあるため、利用前に必ず公式サイトをご確認ください。当サイトの情報を利用して生じた損害について、運営者は責任を負いかねます。</p><h2>改定</h2><p>本ポリシーは必要に応じて改定します。改定後の内容は本ページに掲載した時点から有効です。</p><p><a href="../contact/">お問い合わせ</a></p></article>`,'../');
page('contact/index.html',`お問い合わせ｜${SITE}`,`${SITE}へのお問い合わせ・掲載内容の修正依頼について`,`<article class="prose"><h1>お問い合わせ</h1><p>掲載内容の誤り・修正のご依頼、ツールの掲載についてのご相談は、以下からご連絡ください。</p><div class="box">メール：<span id="cm">888marui ＠ gmail.com</span><script>(function(){var u="888marui",d="gmail.com",e=u+"@"+d,a=document.createElement("a");a.href="mailto:"+e;a.textContent=e;var s=document.getElementById("cm");s.replaceChildren(a);})();</script><noscript>（「＠」を半角の@に置き換えてください）</noscript></div><p>ツールの掲載申し込みは <a href="../submit/">掲載申し込み</a> のページからも受け付けています。</p></article>`,'../');
moved('free-ai-tools/',''); // 2026-11-06 LINE廃止：旧LINE友だち特典ページ→トップ（movedは先頭に/を付ける）
// ニュース=何が発表されたか（日付・出典・要約）。記事=どう使う・いくら・誰向け。記事に統合したニュース（merged）はページを作らず記事へ301
for(const n of NEWS){if(n.merged){moved(`news/${n.slug}/`,`articles/${n.article}/`);continue}const body=`<article class="prose"><nav class="muted"><a href="../../">ホーム</a> › <a href="../">海外AIニュース</a> › ${esc(n.source)}</nav><h1>${esc(n.title)}</h1><p class="byline">発表：${esc(n.source)}（${jd(n.date)}）／掲載：${jd(n.added)}／運営者：<a href="../../about/">ラク先生</a></p><h2>概要</h2><p>${n.summary.map(esc).join('')}</p>${n.impact?`<h2>日本の利用者への影響</h2><p>${esc(n.impact)}</p>`:''}<div class="box"><b>ひとこと：</b>${esc(n.comment)}</div>${n.article?`<p><a class="cta sec" href="../../articles/${n.article}/">くわしい解説記事を読む</a></p>`:''}${(n.links||[]).length?`<h2>関連ページ</h2><ul>${n.links.map(([h,l])=>`<li><a href="../..${h}">${esc(l)}</a></li>`).join('')}</ul>`:''}<h2>出典</h2><p>${esc(n.source)}の発表ページ：</p>${srcList([esc(n.url)])}<p class="muted">内容は発表元の公式ページをもとに日本語でまとめたものです。詳しい条件は出典をご確認ください。</p></article>`;
page(`news/${n.slug}/index.html`,`${n.title}｜${SITE}`,n.summary.slice(0,2).join(''),body,'../../',[{'@context':'https://schema.org','@type':'NewsArticle',headline:n.title,datePublished:n.added,dateModified:n.added,inLanguage:'ja',mainEntityOfPage:`${BASE}/news/${n.slug}/`,isBasedOn:n.url,author:PERSON,publisher:ORG},crumbs([['海外AIニュース',BASE+'/news/'],[n.title,`${BASE}/news/${n.slug}/`]])]);}
page('news/index.html',`海外AIニュース｜${SITE}`,`海外のAI関連の発表を、公式ページをもとに日本語でまとめています。新しいモデルやツール、料金の変更など${NEWS.length}件を掲載。`,`<nav class="muted"><a href="../">ホーム</a> › 海外AIニュース</nav><h1>海外AIニュース</h1><p>海外のAI企業が発表した新しいモデルやツール、料金の変更を、公式の発表ページをもとに日本語でまとめています。各記事に出典のURLを載せています。</p>${NEWS.map(n=>`<div class="card"><div class="date">${jd(n.date)}・${esc(n.source)}</div><h2><a href="${newsHref(n,'../')}">${esc(n.title)}</a></h2><p>${esc(n.summary[0])}</p></div>`).join('')}`,'../',[{'@context':'https://schema.org','@type':'ItemList',name:'海外AIニュース',numberOfItems:NEWS.length,itemListElement:NEWS.map((n,i)=>({'@type':'ListItem',position:i+1,url:newsHref(n,BASE+'/'),name:n.title}))},crumbs([['海外AIニュース',BASE+'/news/']])]);
const urls=['','news/',...NEWS.filter(n=>!n.merged).map(n=>`news/${n.slug}/`),'privacy/','contact/','articles/',...artsL.map(a=>`articles/${a.slug}/`),'categories/','submit/','about/','newsletter/',...cats.map(c=>`category/${catSlug(c)}/`),...tools.map(t=>`tools/${t.slug}/`)];
// sitemap の lastmod：ページに表示している日付（記事=更新日、ニュース=掲載日、ツール=情報確認日）にそろえる。日付を表示していない固定ページは lastmod を出さない
const maxd=a=>a.filter(Boolean).sort().pop();const artUp=a=>a.updated||a.date||'2026-10-16';const toolUp=t=>t.checked&&t.checked>t.added?t.checked:t.added;
const lm=u=>{const m=u.match(/^tools\/(.+)\/$/);if(m)return toolUp(tools.find(x=>x.slug===m[1]));const c=u.match(/^category\/(.+)\/$/);if(c)return maxd(inCat(decodeURIComponent(c[1])).map(toolUp));const a=u.match(/^articles\/(.+)\/$/);if(a)return artUp(arts.find(x=>x.slug===a[1]));const n=u.match(/^news\/(.+)\/$/);if(n)return NEWS.find(x=>x.slug===n[1]).added;if(u==='articles/')return maxd(artsL.map(artUp));if(u==='news/')return maxd(NEWS.map(x=>x.added));if(u==='')return maxd([last,...arts.map(artUp),...NEWS.map(x=>x.added)]);if(u==='categories/')return last;if(u==='privacy/')return '2026-11-09';return ''}; // privacy は本文の改定日。日付を表示していない固定ページ（contact/submit/about/newsletter）は lastmod を出さない（ビルド日で水増ししない）
page('404.html',`ページが見つかりません｜${SITE}`,'お探しのページは見つかりませんでした。',`<h1>ページが見つかりません</h1><p>URLが変わったか、削除された可能性があります。</p><p><a href="/">トップページへ</a>／<a href="/categories/">カテゴリ一覧</a></p>`,'/',[],'<meta name="robots" content="noindex">');
fs.writeFileSync(OUT+'/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${BASE}/${u}</loc>${lm(u)?`<lastmod>${lm(u)}</lastmod>`:''}</url>`).join('\n')}\n</urlset>`);
fs.writeFileSync(OUT+'/robots.txt',`User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\nDisallow: /cdn-cgi/\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
fs.writeFileSync(OUT+'/rss.xml',`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${SITE}</title><link>${BASE}/</link><description>新しいAIツールを日本語で紹介</description><language>ja</language>${tools.slice(0,50).map(t=>`<item><title>${esc(t.name)}</title><link>${BASE}/tools/${t.slug}/</link><guid>${BASE}/tools/${t.slug}/</guid><pubDate>${new Date(t.added+'T06:00:00+09:00').toUTCString()}</pubDate><description>${esc(t.summary)}</description></item>`).join('')}</channel></rss>`);
const feedItems=[...artsL.map(a=>({t:syncArt(a,a.title),u:`${BASE}/articles/${a.slug}/`,d:a.updated||a.date||'2026-10-16',s:syncArt(a,a.desc)})),...tools.slice(0,50).map(t=>({t:t.name,u:`${BASE}/tools/${t.slug}/`,d:t.added,s:t.summary}))].sort((a,b)=>b.d.localeCompare(a.d));
fs.writeFileSync(OUT+'/atom.xml',`<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja"><title>${SITE}</title><subtitle>新しいAIツールを日本語で紹介</subtitle><link href="${BASE}/"/><link rel="self" href="${BASE}/atom.xml"/><id>${BASE}/</id><updated>${feedItems[0].d}T06:00:00+09:00</updated><author><name>ラク先生</name></author>${feedItems.map(i=>`<entry><title>${esc(i.t)}</title><link href="${i.u}"/><id>${i.u}</id><updated>${i.d}T06:00:00+09:00</updated><summary>${esc(i.s)}</summary></entry>`).join('')}</feed>`);
fs.writeFileSync(OUT+'/_headers',require('./headers.js').text());fs.writeFileSync(OUT+'/.nojekyll','');fs.copyFileSync('static/ogp.png',OUT+'/ogp.png');for(const f of fs.readdirSync('static/icons'))fs.copyFileSync('static/icons/'+f,OUT+'/'+f);fs.cpSync('static/og',OUT+'/og',{recursive:true});for(const f of fs.readdirSync('static'))if(f.endsWith('.txt')||f.endsWith('.webp')||f.endsWith('.svg'))fs.copyFileSync('static/'+f,OUT+'/'+f);
{const mw=fs.readFileSync('functions/_middleware.js','utf8');for(const [f,t] of Object.entries(MOVED))if(!mw.includes(`'${f}':'${t}'`))console.warn(`[要確認] functions/_middleware.js の REDIRECTS に '${f}':'${t}' がありません（301になりません）`)}
console.log('built',tools.length);

// llms.txt（自動生成・2026-12-27 UIバッチA）：カテゴリ見出しで分割し、1件1行・要約は冒頭1文（最大40字）、記事はタイトルと更新日のみに圧縮。件数は COUNTS（単一データ源）から出す
{const one=x=>cut(String(x).split('。')[0],40);
 const toolLine=t=>`- [${t.name}](${BASE}/tools/${t.slug}/): ${one(t.summary)}（${isFree(t)?'無料あり・':''}確認日 ${t.checked||t.added}）`;
 const llms=[`# ${SITE}`,'',`> 新しく出た・更新されたAIツールを日本語で紹介するサイトです。料金や機能は各公式サイトで確認し、確認できない項目は「未確認」と書いています。運営：ラク先生。更新日 ${siteLast}。掲載 ${COUNTS.total} 件（うち無料判定 ${COUNTS.free} 件）、比較・解説記事 ${artsL.length} 本。`,'',
 '## 入口','',`- [トップ](${BASE}/): 用途別入口・検索・新着の抜粋`,`- [無料で使えるAIツール一覧](${BASE}/articles/muryou-ai-tool-ichiran/): 無料判定 ${COUNTS.free} 件から一般向け ${COUNTS.excerpt} 件を抜粋`,`- [カテゴリ一覧](${BASE}/categories/): ${cats.map(c=>`${c} ${inCat(c).length}件`).join('・')}`,`- [記事一覧](${BASE}/articles/): 比較・解説記事 ${artsL.length} 本`,'',
 ...cats.flatMap(c=>{const prim=tools.filter(t=>t.category===c);return [`## ツール：${c}（${prim.length}件）`,'',`カテゴリページ: ${BASE}/category/${catSlug(c)}/（全${inCat(c).length}件${inCat(c).length!==prim.length?'、他カテゴリの機器を含む':''}）`,'',...prim.map(toolLine),'']}),
 '## 記事','',...artsL.map(a=>`- [${syncArt(a,a.title)}](${BASE}/articles/${a.slug}/)（更新日 ${a.updated||a.date}）`),''].join('\n');
 require('fs').writeFileSync(require('path').join(__dirname,OUT,'llms.txt'),llms);}

// 読者向け文面の言い回しをやわらげる（事実は変えない。2026-10-21）
{const fs=require('fs'),path=require('path');const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const R=[
[/<p class="muted">「未確認」は公式サイトで(確認|確かめられ)(でき)?なかった項目です。<\/p>/g,''],
[/「未確認」は公式サイトで(確認|確かめられ)(でき)?なかった項目です。/g,''],
[/変更されることがあるため、(申し込み|購入|使う)前に必ず公式サイトをご確認ください。/g,'料金や内容は変わることがあるので、$1前に公式サイトも見ておいてください。'],
[/変わることがあるため、(申し込み|購入|使う)前に公式サイトをご確認ください。/g,'変わることがあるので、$1前に公式サイトも見ておいてください。'],
[/(申し込み|購入|使う)前に/g,'$1前に'],
[/料金は料金や内容は/g,'料金や内容は'],
[/AIツール新着便の運営方針/g,'AIツール新着便の運営者と、記事の書き方について'],
[/<h2>編集方針<\/h2>/g,'<h2>記事の書き方</h2>'],
[/情報は各ツールの公式サイトで確認し、確認できない項目は「未確認」と表記します。/g,'料金や機能は、各ツールの公式サイトを見ながら書いています。公式サイトに載っていなかったことは、そのまま「載っていない」と書きます。'],
[/誇張した表現や「稼げる」といった収益の約束はしません。/g,'「稼げる」のような大げさな言い方はしません。'],
[/掲載内容や順番は編集方針にもとづいて決め、誇張した表現は使いません。/g,'載せるかどうかと順番はこちらで決めます。大げさな紹介文にはしません。'],
[/料金や機能は各公式サイトで確認し、確認できない項目は「未確認」と書いています。/g,'料金や機能は各公式サイトを見て書いており、公式サイトに載っていないことはその旨を書いています。'],
[/あわせて解説します/g,'あわせてまとめました'],
[/について解説します/g,'をまとめました'],
[/"text":"未確認/g,'"text":"公式サイトでは見つけられませんでした'], // FAQ回答が「未確認」で始まる場合、本文の言い換え（A. 公式サイトでは見つけられませんでした…）にLD側を揃える
[/未確認（料金欄に無料プランの記載なし）/g,'料金欄に無料プランの記載なし'],
[/で確認できず未確認です/g,'では見つかりませんでした'],
[/公開ページでは未確認です/g,'公開ページには載っていませんでした'],
[/公開ページで未確認/g,'公開ページに記載なし'],
[/（未確認）/g,''],
[/(適用条件)は未確認・リンク先でご確認ください/g,'$1はリンク先でご確認ください'],
[/は未確認です/g,'は公式サイトに載っていませんでした'],
[/は未確認/g,'は公式サイトに記載なし'],
[/>未確認</g,'>公式サイトに記載なし<'],
[/未確認/g,'公式サイトに記載なし'],[/A\. 公式サイトに記載なし/g,'A. 公式サイトでは見つけられませんでした']];
let n=0;for(const f of walk(path.join(__dirname,'dist')).filter(f=>/\.(html|txt|xml|json)$/.test(f))){let s=fs.readFileSync(f,'utf8'),t=s;for(const[a,b]of R)t=t.replace(a,b);if(t!==s){fs.writeFileSync(f,t);n++;}}console.log('softened',n);}
// 日本語の文節の切れ目に <wbr> を入れる（2026-11-15）：上
