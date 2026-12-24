// an invented shop: no name, number or sum here belongs to anyone
const Q=a=>Math.round(a*8/3/1e6)*1e6; // about today's price of gold
const D=__vellor.DB,J=await import('./jalali.js'),t=J.today();
D.save('settings',{id:'shop',name:'گالری ولور',tax:9,wage:18,profit:7,terms:'',thanks:'از خرید شما سپاسگزاریم'});
for(let i=0;i<30;i++)D.save('prices',{id:'p'+(t-i),day:t-i,gram:Math.round((93500000+Math.sin(i/3)*2600000-i*160000)*8/3/10000)*10000});
D.save('settings',{id:'accounts',list:[{id:'cash',k:'cash',name:'صندوق نقدی مغازه',open:Q(850000000)},{id:'pos',k:'pos',name:'کارتخوان',open:0},{id:'b1',k:'bank',name:'بانک ملت',open:Q(4200000000)},{id:'b2',k:'bank',name:'بانک سامان',open:Q(1900000000)}]});
const N=['مریم احمدی','رضا کریمی','سارا نوری','گالری نگین','کارگاه زرین','علی محمدی','الهام رستمی','نازنین صادقی','بنکداری پارس','حسین یوسفی'],K=['retail','retail','retail','colleague','supplier','retail','retail','retail','colleague','retail'];
N.forEach((n,i)=>D.save('parties',{id:'P'+i,name:n,kind:K[i],vip:i%4===0,phone:'0900000'+String(1000+i)}));
const G=[['انگشتر سولیتر','ring',3.42,4],['گردنبند ونیزی','necklace',8.75,3],['دستبند کارتیر','bracelet',12.3,2],['گوشواره حلقه‌ای','earring',2.15,6],['پلاک ون‌یکاد','pendant',1.9,9],['زنجیر آجری','chain',6.4,5],['النگو تک‌پوش','bangle',10.2,7],['نیم‌ست پروانه','halfset',15.6,1]];
G.forEach((g,i)=>D.save('products',{id:'G'+i,code:String(101+i),name:g[0],cat:g[1],karat:18,wage:18+i%3*2,costWage:9,minQty:i===7?2:1,variants:[{id:'V'+i,size:i<1?'54':'',weight:g[2],open:g[3]}]}));
let no={};const inv=(d,p,items,pays,x={})=>{const m=J.d2j(d)[1];no[m]=(no[m]||m*1000)+1;D.save('invoices',{id:'I'+no[m],no:String(no[m]),c:Date.now()-(t-d)*864e5,partyId:p,day:d,price:D.all('prices').find(q=>q.day===d)?.gram||249000000,tax:9,seller:'مدیر',kind:'r',doc:'pd',items,buys:[],melt:[],trade:[],misc:[],fx:[],pays,...x});};
const it=(i,w)=>({dir:'out',mode:'r',qty:1,weight:w||G[i][2],karat:18,wage:18,profit:7,costWage:9,desc:G[i][0],cat:G[i][1],productId:'G'+i,variantId:'V'+i});
const cash=(a,m='card')=>({dir:'in',method:m,amount:Q(a),acct:m==='cash'?'cash':'b1',dep:'b1'});
[[0,'P0',[it(0),it(4)],[cash(500000000)]],[0,'P5',[it(3)],[cash(270000000,'pos')]],[1,'P1',[it(1)],[cash(900000000)]],[2,'P2',[it(5)],[cash(780000000,'cash')]],[3,'P6',[it(2)],[cash(1200000000)]],[4,'P7',[it(4)],[cash(240000000)]],[5,'P0',[it(3),it(0)],[cash(700000000)]],[7,'P9',[it(6)],[cash(1100000000)]],[8,'P1',[it(4)],[cash(200000000)]],[10,'P2',[it(0)],[cash(420000000)]],[11,'P5',[it(5)],[cash(800000000)]]].forEach(a=>inv(t-a[0],a[1],a[2],a[3]));
inv(t,'P6',[],[{dir:'out',method:'cash',amount:Q(310000000)}],{buys:[{weight:3.6,karat:18,desc:'دستبند شکسته',mode:'r'}]});
inv(t-1,'P3',[{...it(1),mode:'g',wage:7},{...it(6),mode:'g',wage:6}],[],{kind:'g'});
inv(t-6,'P4',[{dir:'in',mode:'g',qty:4,weight:41,karat:18,wage:9,desc:'النگو تک‌پوش',productId:'G6',variantId:'V6'}],[],{kind:'g',doc:'rc'});
D.save('expenses',{id:'E1',day:t,amount:18500000,cat:'pack',acct:'cash',note:''});D.save('expenses',{id:'E2',day:t-3,amount:350000000,cat:'rent',acct:'b1'});
await new Promise(r=>setTimeout(r,250));
