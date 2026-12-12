/* WhatsApp Paste-Order — paste a WhatsApp chat order → shipping label + invoice +
   copy-ready order confirmation summary. 100% client-side, no network calls.
   WhatsApp Business removed its built-in order tools (Nov 2026), so sellers now
   confirm orders in chat — this tool turns that chat text into label/invoice/summary.
   Labels only, NO courier booking. */
(function(){
"use strict";

/* ---------------- Pure parser (also unit-tested in Node) ---------------- */
var CITIES=["Karachi","Lahore","Islamabad","Rawalpindi","Faisalabad","Multan","Peshawar","Quetta","Hyderabad","Gujranwala","Sialkot","Bahawalpur","Sargodha","Sukkur","Larkana","Sheikhupura","Rahim Yar Khan","Jhang","Dera Ghazi Khan","Gujrat","Sahiwal","Wah Cantt","Mardan","Kasur","Okara","Mingora","Nawabshah","Chiniot","Kotri","Kamoke","Hafizabad","Sadiqabad","Mirpur Khas","Burewala","Kohat","Khanewal","Dera Ismail Khan","Muzaffargarh","Abbottabad","Mandi Bahauddin","Shikarpur","Jacobabad","Jhelum","Khanpur","Khairpur","Khuzdar","Pakpattan","Daska","Gojra","Dadu","Muridke","Bahawalnagar","Samundri","Tando Allahyar","Tando Adam","Jaranwala","Chishtian","Attock","Vehari","Kot Addu","Chakwal","Gujar Khan","Kamalia","Umerkot","Gilgit","Skardu","Muzaffarabad","Mirpur","Gwadar","Turbat","Bannu","Swat","Mansehra","Haripur","Taxila","Murree"];
var URDU_CITIES={"لاہور":"Lahore","کراچی":"Karachi","اسلام آباد":"Islamabad","راولپنڈی":"Rawalpindi","فیصل آباد":"Faisalabad","ملتان":"Multan","پشاور":"Peshawar","کوئٹہ":"Quetta","حیدرآباد":"Hyderabad","گوجرانوالہ":"Gujranwala","سیالکوٹ":"Sialkot","بہاولپور":"Bahawalpur","سرگودھا":"Sargodha","سکھر":"Sukkur","لاڑکانہ":"Larkana","شیخوپورہ":"Sheikhupura","جھنگ":"Jhang","گجرات":"Gujrat","ساہیوال":"Sahiwal","مردان":"Mardan","قصور":"Kasur","اوکاڑہ":"Okara","جہلم":"Jhelum","چکوال":"Chakwal","اٹک":"Attock","وہاڑی":"Vehari","کوہاٹ":"Kohat","ایبٹ آباد":"Abbottabad"};

function toEnDigits(s){
  return String(s==null?"":s)
    .replace(/[۰-۹]/g,function(d){return "۰۱۲۳۴۵۶۷۸۹".indexOf(d)})
    .replace(/[٠-٩]/g,function(d){return "٠١٢٣٤٥٦٧٨٩".indexOf(d)});
}
function amountIn(s){
  var t=toEnDigits(s).replace(/,/g,"");
  var m=t.match(/(?:rs\.?|pkr|روپے)\s*(\d+(?:\.\d+)?)/i)||t.match(/(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees|rupay|روپے|\/-)/i);
  if(m)return Number(m[1])||0;
  m=t.match(/(\d{2,}(?:\.\d+)?)/);
  return m?Number(m[1])||0:0;
}
function findPhone(text){
  var t=toEnDigits(text);
  var m=t.match(/(?:\+92|0092|92|0)?[\s-]?3\d{2}[\s-]?\d{7}\b/);
  if(!m)return "";
  var d=m[0].replace(/\D/g,"");
  if(d.length===12&&d.indexOf("92")===0)d="0"+d.slice(2);
  else if(d.length===10&&d.charAt(0)==="3")d="0"+d;
  if(d.length!==11||d.indexOf("03")!==0)return "";
  return d;
}
function classifyKey(rawKey){
  var k=String(rawKey||"").trim();
  var urdu={"نام":"name","کسٹمر":"name","فون":"phone","موبائل":"phone","نمبر":"phone","رابطہ":"phone","پتہ":"address","ایڈریس":"address","شہر":"city","پروڈکٹ":"item","آئٹم":"item","چیز":"item","سامان":"item","تعداد":"qty","قیمت":"price","ڈیلیوری":"delivery","کل":"total","کل رقم":"total","ٹوٹل":"total"};
  if(urdu[k])return urdu[k];
  k=k.toLowerCase().replace(/[^a-z ]/g," ").replace(/\s+/g," ").trim();
  if(/^(name|naam|customer|customer name|buyer|receiver|client name)$/.test(k))return "name";
  if(/^(phone|mobile|contact|number|whatsapp|cell|phone number|mobile number|contact number|rabta|rabta number|whatsapp number)$/.test(k))return "phone";
  if(/^(address|addr|delivery address|pata|ghar ka pata|full address)$/.test(k))return "address";
  if(/^(city|sheher|shahar|town)$/.test(k))return "city";
  if(/^(item|items|product|products|cheez|saman|item name|product name)$/.test(k))return "item";
  if(/^(qty|quantity|miqdar|adad|pcs|pieces)$/.test(k))return "qty";
  if(/^(price|qeemat|rate|item price|unit price)$/.test(k))return "price";
  if(/^(delivery|delivery charges|delivery charge|dc|charges|shipping|shipping charges|courier charges)$/.test(k))return "delivery";
  if(/^(total|cod|cod amount|grand total|total amount|kul|total bill|bill|amount|payable|total payable)$/.test(k))return "total";
  if(/^(awb|tracking|tracking number|order id|order number|invoice|invoice number)$/.test(k))return "awb";
  if(k==="order")return "order";
  return "";
}
function parseItemValue(v){
  var s=String(v||"").trim(),qty=1,price=0,m;
  /* "Naam, Quantity, Price" comma format (Urdu naam ke saath bhi) */
  var parts=s.split(/[,|\t]/).map(function(x){return x.trim()});
  if(parts.length>=3&&/^\d+$/.test(toEnDigits(parts[1]))&&/^[\d,]+$/.test(toEnDigits(parts[2]))){
    return{name:parts[0],qty:Number(toEnDigits(parts[1]))||1,price:Number(toEnDigits(parts[2]).replace(/,/g,""))||0};
  }
  var t=toEnDigits(s);
  if((m=t.match(/\bqty[:\s]*(\d+)/i))||(m=t.match(/[x×]\s*(\d+)\b/i))||(m=t.match(/\b(\d+)\s*(?:pcs?|pieces?|adad|عدد)\b/i)))qty=Number(m[1])||1;
  else if((m=t.match(/^(\d+)\s+(?=[A-Za-z\u0600-\u06FF])/))&&Number(m[1])<100)qty=Number(m[1])||1;
  else if(/chahiye/i.test(t)&&(m=t.match(/\b(\d{1,3})\s+(?=[A-Za-z\u0600-\u06FF])/))&&Number(m[1])<100)qty=Number(m[1])||1;
  if((m=t.match(/(?:price|qeemat|rate|قیمت)[:\s]*(?:rs\.?)?\s*([\d,]+)/i))||(m=t.match(/(?:rs\.?|pkr|روپے)\s*([\d,]+)/i))||(m=t.match(/([\d,]+)\s*(?:rs\.?|rupees|rupay|روپے|each|\/-)/i))||(m=t.match(/[-–]\s*([\d,]{3,})\s*$/))||(m=t.match(/\b([\d,]{3,})\s*$/))){
    price=Number(String(m[1]).replace(/,/g,""))||0;
  }
  var name=s
    .replace(/\bqty[:\s]*\d+/ig," ").replace(/[x×]\s*\d+\b/ig," ")
    .replace(/\b\d+\s*(?:pcs?|pieces?|adad|عدد)\b/ig," ")
    .replace(/(?:price|qeemat|rate|قیمت)[:\s]*(?:rs\.?)?\s*[\d,]+/ig," ")
    .replace(/(?:rs\.?|pkr|روپے)\s*[\d,]+/ig," ")
    .replace(/[\d,]+\s*(?:rs\.?|rupees|rupay|روپے|each|ki|ka|ke|\/-)/ig," ")
    .replace(/\b(chahiye\w*|chahye\w*|each|please|plz|order karna hai|order karna|mujhe|mujhy|want|buy)\b/ig," ")
    .replace(/چاہیے/g," ")
    .replace(/^[\d\s]+(?=[A-Za-z\u0600-\u06FF])/,"")
    .replace(/[,;]+/g," ").replace(/\s+/g," ")
    .replace(/^[-–\s]+/,"").replace(/[-–\s]+$/,"").trim();
  return{name:name,qty:qty,price:price};
}
function detectCity(text){
  var t=String(text||"");
  for(var u in URDU_CITIES){if(t.indexOf(u)>=0)return URDU_CITIES[u]}
  for(var i=0;i<CITIES.length;i++){
    if(new RegExp("\\b"+CITIES[i].replace(/ /g,"\\s+")+"\\b","i").test(t))return CITIES[i];
  }
  return "";
}
function isAddressLine(l){
  return /\b(house|ghar|street|gali|block|sector|mohalla|mohallah|town|colony|road|flat|apartment|near|qareeb|bazaar|chowk|phase|avenue|lane|village|gaon|chak|main boulevard)\b/i.test(l)
    ||/(مکان|گلی|محلہ|بلاک|سڑک|کالونی|بازار|چوک|گاؤں)/.test(l)
    ||((l.match(/,/g)||[]).length>=1&&/\d/.test(toEnDigits(l))&&l.length>18);
}
/* Split one chat line on commas, but only where a new clause starts
   (address/phone/delivery/total/item...). Address commas stay together:
   "address House 4, Model Town" is one segment, "delivery 250" is next. */
function splitSegments(line){
  var parts=String(line||"").split(",");
  if(parts.length<2)return[line];
  var startRe=/^\s*(mera naam|my name|naam|name|phone|mobile|contact|whatsapp|number|address|pata|city|sheher|delivery|shipping|dc|total|cod|bill|kul|price|qeemat|rate|ek\s+[\d,]+|mujhe|mujhy|\d+\s+\S+(?:\s+\S+){0,3}\s+chahiye)/i;
  var segs=[],cur="";
  parts.forEach(function(p){
    if(cur&&startRe.test(p)){segs.push(cur.trim());cur=p}
    else cur=cur?cur+","+p:p;
  });
  if(cur.trim())segs.push(cur.trim());
  return segs;
}
function parseOrder(text){
  var o={name:"",phone:"",address:"",city:"",items:[],delivery:0,total:0,cod:0,awb:"",notes:""};
  var raw=String(text||"");
  o.phone=findPhone(raw);
  var lines=[];
  raw.split(/\n/).forEach(function(l){
    splitSegments(l.replace(/^[\s\-*•·>]+/,"")).forEach(function(seg){
      seg=seg.trim();if(seg)lines.push(seg);
    });
  });
  lines.forEach(function(line){
    var l=line,m;
    /* Labelled lines: Name: / Naam: / پتہ: ... */
    m=l.match(/^([^:：]{2,30})\s*[:：]\s*(.+)$/);
    if(m){
      var kind=classifyKey(m[1]),v=m[2].trim();
      if(kind==="name"){o.name=v;return}
      if(kind==="phone"){o.phone=findPhone(v)||v;return}
      if(kind==="address"){o.address=(o.address?o.address+" ":"")+v;return}
      if(kind==="city"){o.city=detectCity(v)||v;return}
      if(kind==="item"){o.items.push(parseItemValue(v));return}
      if(kind==="order"){
        if(/^[A-Za-z]{1,5}[- ]?\d{3,}$/.test(v)||/^\d{5,}$/.test(v))o.awb=v;
        else o.items.push(parseItemValue(v));
        return;
      }
      if(kind==="qty"){if(o.items.length)o.items[o.items.length-1].qty=Number(toEnDigits(v).replace(/\D/g,""))||1;return}
      if(kind==="price"){var pr=amountIn(v);if(o.items.length&&!o.items[o.items.length-1].price)o.items[o.items.length-1].price=pr;else if(!o.items.length)o.items.push({name:"",qty:1,price:pr});return}
      if(kind==="delivery"){o.delivery=/free/i.test(v)?0:amountIn(v);return}
      if(kind==="total"){o.total=amountIn(v);return}
      if(kind==="awb"){o.awb=v;return}
      if(kind===""){o.notes=(o.notes?o.notes+" · ":"")+l;return}
    }
    /* Name in a sentence */
    if((m=l.match(/(?:mera naam|my name is|naam)\s+([A-Za-z][A-Za-z .]{1,40}?)(?:\s+hai|\s+ha|\.|,|$)/i))&&!o.name){o.name=m[1].trim();return}
    if((m=l.match(/میرا نام\s+(.+?)\s+ہے/))&&!o.name){o.name=m[1].trim();return}
    /* "address House 4 Model Town Lahore" / "pata ..." bina colon ke */
    if((m=l.match(/^(?:address|pata|ghar ka pata)\s*:?\s+(.+)$/i))){o.address=(o.address?o.address+" ":"")+m[1].trim();return}
    /* "phone 03001112223" bina colon ke */
    if((m=l.match(/^(?:phone|mobile|contact|whatsapp|number)\s*:?\s+(.+)$/i))){var pp=findPhone(m[1]);if(pp)o.phone=pp;return}
    /* "price 1999 each" alag segment — pichle item ki price hai, naya item nahi */
    if((m=toEnDigits(l).match(/^(?:price|qeemat|rate)\s*:?\s*(?:rs\.?)?\s*([\d,]+)/i))){
      var pp2=Number(m[1].replace(/,/g,""))||0;
      if(pp2){if(o.items.length&&!o.items[o.items.length-1].price)o.items[o.items.length-1].price=pp2;else o._pendingPrice=pp2;return}
    }
    /* "ek 1499 ki" / "1499 ki" / "1499 each" — pichle item ki unit price */
    if((m=toEnDigits(l).match(/^(?:ek\s+)?([\d,]{2,})\s*(?:ki|ka|ke|each|rs\.?|rupees|rupay|\/-)\s*(?:hai)?\s*$/i))){
      var up=Number(m[1].replace(/,/g,""))||0;
      if(up){if(o.items.length&&!o.items[o.items.length-1].price)o.items[o.items.length-1].price=up;else o._pendingPrice=up;return}
    }
    /* Greetings / order intent only */
    if(/^(assalam|salam|aoa|hello|hi|hey)\b/i.test(l)&&!/\d/.test(toEnDigits(l)))return;
    if(/^(mujhe|mujhy|i want to|order karna)/i.test(l)&&!/chahiye/i.test(l)&&!/\d{3,}/.test(toEnDigits(l)))return;
    /* Delivery / total free-form */
    if(/\b(delivery|shipping|dc)\b/i.test(l)||/ڈیلیوری/.test(l)){
      if(/\bfree\b/i.test(l)){o.delivery=0;return}
      var dv=amountIn(l);if(dv){o.delivery=dv;return}
    }
    if(/\b(total|cod|grand total|kul|bill)\b/i.test(l)||/(کل رقم|ٹوٹل)/.test(l)){
      var tv=amountIn(l);if(tv){o.total=tv;return}
    }
    /* Phone-only line */
    var ph=findPhone(l);
    if(ph&&l.replace(/[\d\s+\-()]/g,"").length<=12){o.phone=ph;return}
    /* City-only line */
    var cityOnly=detectCity(l);
    if(cityOnly&&l.replace(/[^A-Za-z ]/g,"").trim().toLowerCase()===cityOnly.toLowerCase()){o.city=cityOnly;return}
    /* Item lines: "2 Cotton Kurta chahiye, price 1999 each" */
    if(/\b(chahiye\w*|chahye\w*)\b/i.test(l)||/چاہیے/.test(l)||/^\d+\s+[A-Za-z\u0600-\u06FF]/.test(toEnDigits(l))||(/\b(price|qeemat|rs\.?)\b/i.test(l)&&/[A-Za-z]{3,}/.test(l)&&!isAddressLine(l))){
      var it=parseItemValue(l);
      if(it.name||it.price){o.items.push(it);return}
    }
    /* Address lines */
    if(isAddressLine(l)){o.address=(o.address?o.address+" ":"")+l;return}
    /* Short line with no digits = likely the name (first one wins) */
    var words=l.split(/\s+/);
    if(!o.name&&words.length<=4&&!/\d/.test(toEnDigits(l))&&l.length>=3){o.name=l;return}
    /* Anything else long goes to address if empty, else notes — seller can fix in the form */
    if(!o.address&&l.length>12)o.address=l;
    else o.notes=(o.notes?o.notes+" · ":"")+l;
  });
  if(o._pendingPrice&&o.items.length&&!o.items[o.items.length-1].price)o.items[o.items.length-1].price=o._pendingPrice;
  delete o._pendingPrice;
  if(!o.city)o.city=detectCity(o.address)||detectCity(raw);
  /* "House 4 Model Town Lahore" -> address "House 4 Model Town", city Lahore */
  if(o.city&&o.address){
    var tail=new RegExp("[,\\s]+"+o.city.replace(/ /g,"\\s+")+"\\s*$","i");
    if(tail.test(o.address)&&o.address.replace(tail,"").trim().length>=4)o.address=o.address.replace(tail,"").replace(/[,\s]+$/,"").trim();
  }
  o.items=o.items.filter(function(it){return it.name||it.price});
  var sub=o.items.reduce(function(a,it){return a+(it.qty||1)*(it.price||0)},0);
  if(o.items.length===1&&!o.items[0].price&&o.total>o.delivery){
    o.items[0].price=Math.round((o.total-o.delivery)/(o.items[0].qty||1));
    sub=o.items[0].qty*o.items[0].price;
  }
  /* "Kurta x2 - Rs 3998" with total 4248: 3998 is the line total, not unit price */
  if(o.items.length===1&&o.items[0].qty>1&&o.items[0].price&&o.total
     &&o.items[0].price+o.delivery===o.total
     &&o.items[0].price*o.items[0].qty+o.delivery!==o.total){
    o.items[0].price=Math.round(o.items[0].price/o.items[0].qty);
  }
  if(!o.total&&sub)o.total=sub+o.delivery;
  o.cod=o.total;
  return o;
}
function parseOrders(text){
  var raw=String(text||"").trim();
  if(!raw)return[];
  var blocks;
  if(/^\s*-{3,}\s*$/m.test(raw)||/^\s*={3,}\s*$/m.test(raw)){
    blocks=raw.split(/^\s*(?:-{3,}|={3,})\s*$/m);
  }else{
    var byBlank=raw.split(/\n\s*\n/);
    var withPhone=byBlank.filter(function(b){return findPhone(b)});
    blocks=(byBlank.length>1&&withPhone.length>=2)?byBlank:[raw];
  }
  return blocks.map(function(b){return parseOrder(b)}).filter(function(o){return o.name||o.phone||o.address||o.items.length});
}
function itemsToText(items){
  return (items||[]).map(function(it){
    var q=it.qtyRaw!=null?it.qtyRaw:(it.qty||1);
    var pr=it.priceRaw!=null?it.priceRaw:(it.price||0);
    return (it.name||"")+", "+q+", "+pr;
  }).join("\n");
}
function textToItems(text){
  return String(text||"").split(/\n/).map(function(l){return l.trim()}).filter(Boolean).map(function(l){
    var p=l.split(/[,|\t]/).map(function(x){return x.trim()});
    if(p.length>=3){
      var qRaw=p[1],prRaw=p[2];
      var qOk=/^\d+$/.test(qRaw)&&Number(qRaw)>=1;
      var prClean=String(prRaw).replace(/^(rs\.?|pkr)\s*/i,"").replace(/,/g,"").trim();
      var prOk=/^\d+(\.\d{1,2})?$/.test(prClean);
      return{name:p[0],qtyRaw:qRaw,priceRaw:prRaw,
        qty:qOk?Number(qRaw):NaN,price:prOk?Number(prClean):NaN};
    }
    if(p.length===2&&p[0]&&p[1]!==""){
      /* "Naam, Price" likha hai to quantity khaali rahegi — validation bata degi */
      return{name:p[0],qtyRaw:"",priceRaw:p[1],qty:NaN,price:NaN};
    }
    var it=parseItemValue(l);
    it.qtyRaw=String(it.qty||1);it.priceRaw=String(it.price||0);
    return it;
  }).filter(function(it){return it.name||it.price||it.priceRaw});
}
function summaryText(o,p){
  p=p||{};
  var sub=(o.items||[]).reduce(function(a,it){return a+(it.qty||1)*(it.price||0)},0);
  var total=o.total||(sub+(o.delivery||0));
  var lines=[];
  lines.push("Assalam-o-Alaikum"+(o.name?" "+o.name:"")+",");
  lines.push("Shukriya! Aap ka order confirm ho gaya hai ✅");
  if(p.shopName)lines.push("Shop: "+p.shopName);
  lines.push("");
  lines.push("Order details:");
  (o.items||[]).forEach(function(it){
    lines.push("• "+(it.name||"Item")+" x"+(it.qty||1)+" — Rs "+(((it.qty||1)*(it.price||0)).toLocaleString("en-PK")));
  });
  lines.push("Delivery: "+(o.delivery?"Rs "+Number(o.delivery).toLocaleString("en-PK"):"Free"));
  lines.push("Total (COD): Rs "+Number(total).toLocaleString("en-PK")+" — payment delivery par karni hai.");
  lines.push("");
  if(o.name)lines.push("Naam: "+o.name);
  if(o.phone)lines.push("Phone: "+o.phone);
  if(o.address)lines.push("Address: "+o.address+(o.city?" — "+o.city:""));
  else if(o.city)lines.push("City: "+o.city);
  lines.push("");
  lines.push("Agar koi tabdeeli ho to isi chat mein bata dein. Parcel dispatch honay par tracking number bhej diya jayega.");
  return lines.join("\n");
}
if(typeof module!=="undefined"&&module.exports){
  module.exports={parseOrder:parseOrder,parseOrders:parseOrders,summaryText:summaryText,findPhone:findPhone,itemsToText:itemsToText,textToItems:textToItems};
}

/* ---------------- Browser UI ---------------- */
if(typeof document==="undefined"||typeof window==="undefined"||!window.SBS)return;
var S=window.SBS,$=S.$;
var orders=[],current=0;
var SAMPLE="Assalam-o-Alaikum bhai, mujhe order karna hai\nMera naam Ali Raza hai\n2 Cotton Kurta chahiye, price 1999 each\nDelivery charges 250\nTotal 4248\nAddress: House 12, Street 4, Gulberg\nCity: Lahore\nPhone: 0300-1234567";

function barcodeDataURL(value){
  var c=document.createElement("canvas");
  try{JsBarcode(c,String(value||"000000"),{format:"CODE128",displayValue:true,fontSize:18,height:56,margin:5});return c.toDataURL("image/png")}catch(e){return null}
}
function drawLabel(doc,x,y,w,h,o,p,bc){
  doc.setDrawColor(0);doc.setLineWidth(0.4);doc.rect(x,y,w,h);
  var cx=x+4,cy=y+6;
  cy+=S.pdfText(doc,(p.shopName||"Shop").slice(0,34),cx,cy,w-8,11,true,1)+0.6;
  var from=[p.shopPhone,p.shopCity].filter(Boolean).join(" · ");
  if(from){cy+=S.pdfText(doc,from.slice(0,44),cx,cy,w-8,8,false,1)+0.4}
  doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text("TO:",cx,cy);cy+=4.6;
  cy+=S.pdfText(doc,(o.name||"—").slice(0,30),cx,cy,w-8,11,true,1)+0.6;
  cy+=S.pdfText(doc,(o.address||"")+(o.city?" — "+o.city:""),cx,cy,w-8,9,false,3)+1;
  if(o.phone){cy+=S.pdfText(doc,o.phone,cx,cy,w-8,11,true,1)+0.8}
  var itemLine=(o.items||[]).map(function(it){return (it.name||"Item")+" x"+(it.qty||1)}).join(", ");
  if(itemLine){cy+=S.pdfText(doc,itemLine.slice(0,52),cx,cy,w-8,8.5,false,2)+0.8}
  if(o.cod||o.total){doc.setFont("helvetica","bold");doc.setFontSize(15);doc.text("COD: Rs "+Number(o.cod||o.total).toLocaleString("en-PK"),cx,cy);cy+=6}
  if(bc){try{doc.addImage(bc,"PNG",cx,Math.min(cy,y+h-20),Math.min(w-8,62),16)}catch(e){}}
  doc.setFont("helvetica","normal");doc.setFontSize(6.5);
  doc.text("Label only — courier booking seller khud karega.",cx,y+h-2.5);
}
function readForm(){
  var o=orders[current]||{items:[]};
  o.name=$("fName").value.trim();o.phone=$("fPhone").value.trim();
  o.address=$("fAddress").value.trim();o.city=$("fCity").value.trim();
  o.items=textToItems($("fItems").value);
  o.deliveryRaw=$("fDelivery").value.trim();
  o.totalRaw=$("fTotal").value.trim();
  var V=S.validate;
  var del=V.parseMoney(o.deliveryRaw,"Delivery charges",{allowEmpty:true});
  var tot=V.parseMoney(o.totalRaw,"Total / COD",{allowEmpty:true});
  o.delivery=del.ok?del.value:NaN;
  o.total=tot.ok?tot.value:NaN;
  o.awb=$("fAwb").value.trim();
  o.cod=o.total;
  orders[current]=o;
  return o;
}
function markMissing(){
  [["fName"],["fPhone"],["fAddress"],["fCity"],["fItems"]].forEach(function(pair){
    var el=$(pair[0]);if(el)el.classList.toggle("missing",!el.value.trim());
  });
}
function currentValidation(){
  var o=readForm();
  return{order:o,result:S.validate.validateWhatsAppOrder(o)};
}
function refreshSummary(){
  if(!orders.length)return;
  var cv=currentValidation(),o=cv.order,v=cv.result;
  markMissing();
  /* Missing-fields heading stale na rahe */
  var hint=$("missingHint");
  if(hint){
    var missing=["fName","fPhone","fAddress","fCity","fItems"].some(function(id){return !$(id).value.trim()});
    hint.textContent=missing?"(peelay khaanay khaali hain — bhar lein)":"(sab details bhar gayi hain ✓)";
  }
  var errBox=$("waErrors");
  if(errBox)errBox.innerHTML=S.errBoxHTML(v.errors,"Ye ghaltiyan theek karein, phir label/invoice/summary banega:");
  var valid=v.ok;
  ["label4x6","labelA4","invoiceBtn","copyBtn"].forEach(function(id){
    var b=$(id);if(b)b.disabled=!valid;
  });
  /* Share button kabhi bina wajah band nahi: wajah neeche likhi aati hai */
  var shareEl=$("shareBtn"),reasonEl=$("shareReason");
  if(shareEl){
    shareEl.setAttribute("aria-disabled",valid?"false":"true");
    shareEl.classList.toggle("disabled",!valid);
  }
  if(reasonEl){
    if(valid)reasonEl.textContent="";
    else{
      var phOk=S.validate.parsePhone(o.phone).ok;
      var totOk=S.validate.parseMoney(o.totalRaw!=null?o.totalRaw:o.total,"Total").ok&&Number(o.totalRaw||o.total)>0;
      reasonEl.textContent="“WhatsApp par bhejein” tab chalega jab order theek hoga — "+
        (!phOk?"sahi phone number (03xx-xxxxxxx) likhein. ":
         !totOk?"sahi Total/COD likhein. ":
         "upar laal wali ghalti theek karein: "+(v.errors[0]||""));
    }
  }
  if(valid){
    o.delivery=v.delivery;o.total=v.total;o.cod=v.total;
    o.items=o.items.map(function(it){return{name:it.name,qty:Number(it.qtyRaw),price:S.validate.parseMoney(it.priceRaw,"Price").value}});
    $("summaryText").value=summaryText(o,S.loadProfile());
    var share=$("shareBtn");
    if(share){
      var ph=S.validate.parsePhone(o.phone);
      var intl=ph.ok?"92"+ph.value.slice(1):"";
      share.href="https://wa.me/"+intl+"?text="+encodeURIComponent($("summaryText").value);
    }
  }else{
    $("summaryText").value="Order ki details theek bharein — confirmation summary yahan banegi.";
    var share2=$("shareBtn");if(share2)share2.removeAttribute("href");
  }
  return v;
}
function fillForm(o){
  $("fName").value=o.name||"";$("fPhone").value=o.phone||"";
  $("fAddress").value=o.address||"";$("fCity").value=o.city||"";
  $("fItems").value=itemsToText(o.items);
  $("fDelivery").value=o.deliveryRaw!=null?o.deliveryRaw:(o.delivery||"");
  $("fTotal").value=o.totalRaw!=null?o.totalRaw:(o.total||"");
  $("fAwb").value=o.awb||"";
  $("notesLine").textContent=o.notes?("Note (check kar lein): "+o.notes):"";
  $("notesLine").style.display=o.notes?"":"none";
  refreshSummary();
}
function renderTabs(){
  var box=$("orderTabs");box.innerHTML="";
  if(orders.length<2){box.style.display="none";return}
  box.style.display="";
  orders.forEach(function(o,i){
    var b=document.createElement("button");b.type="button";
    b.className="btn "+(i===current?"":"ghost");
    b.textContent="Order "+(i+1)+(o.name?" — "+o.name:"");
    b.addEventListener("click",function(){readForm();current=i;renderTabs();fillForm(orders[current])});
    box.appendChild(b);
  });
}
function nextOrderId(){
  var today=new Date(),ds=today.getFullYear()+String(today.getMonth()+1).padStart(2,"0")+String(today.getDate()).padStart(2,"0");
  var rec={};try{rec=JSON.parse(localStorage.getItem("sbs_order_seq_v1"))||{}}catch(e){}
  var seq=(rec.date===ds?(rec.seq||0):0)+1;
  try{localStorage.setItem("sbs_order_seq_v1",JSON.stringify({date:ds,seq:seq}))}catch(e){}
  return "ORD-"+ds+"-"+String(seq).padStart(3,"0");
}
function doParse(){
  orders=parseOrders($("pasteText").value);current=0;
  orders.forEach(function(o){if(!o.awb)o.awb=nextOrderId()});
  if(!orders.length){S.setStatus($("status"),"Order samajh nahi aaya — chat wala message paste karke dobara try karein, ya neeche fields khud bhar lein.",true);orders=[{name:"",phone:"",address:"",city:"",items:[],delivery:0,total:0,cod:0,awb:"",notes:""}]}
  else S.setStatus($("status"),S.plural(orders.length,"order","orders")+" "+(orders.length===1?"mil gaya":"mil gaye")+". Neeche details check karke theek kar lein.",false);
  renderTabs();fillForm(orders[0]);
  var card=$("checkCard");if(card&&card.scrollIntoView)card.scrollIntoView({behavior:"smooth",block:"start"});
}
function buildLabelPDF(mode){
  if(!orders.length){S.setStatus($("status"),"Pehle order paste karein.",true);return}
  readForm();
  for(var vi=0;vi<orders.length;vi++){
    var vv=S.validate.validateWhatsAppOrder(orders[vi]);
    if(!vv.ok){
      if(vi!==current){current=vi;renderTabs();fillForm(orders[current])}
      refreshSummary();
      S.setStatus($("status"),"Label nahi bana — Order "+(vi+1)+" mein ghalti hai: "+vv.errors[0],true);
      return;
    }
    orders[vi].delivery=vv.delivery;orders[vi].total=vv.total;orders[vi].cod=vv.total;
    orders[vi].items=orders[vi].items.map(function(it){return{name:it.name,qty:Number(it.qtyRaw!=null?it.qtyRaw:it.qty),price:S.validate.parseMoney(it.priceRaw!=null?it.priceRaw:it.price,"Price").value}});
  }
  var p=S.loadProfile(),jsPDF=window.jspdf.jsPDF,doc;
  var bcs=orders.map(function(o,i){return barcodeDataURL(o.awb||o.phone||("ORD-"+(i+1)))});
  if(mode==="4x6"){
    doc=new jsPDF({unit:"mm",format:[101.6,152.4],compress:true});
    orders.forEach(function(o,i){if(i>0)doc.addPage([101.6,152.4]);drawLabel(doc,3,3,95.6,146.4,o,p,bcs[i])});
    doc.save("whatsapp-order-label-4x6.pdf");
  }else{
    doc=new jsPDF({unit:"mm",format:"a4",compress:true});
    var pos=[[5,5],[107.5,5],[5,148.5],[107.5,148.5]];
    orders.forEach(function(o,i){var k=i%4;if(i>0&&k===0)doc.addPage();drawLabel(doc,pos[k][0],pos[k][1],97.5,140,o,p,bcs[i])});
    doc.save("whatsapp-order-label-a4.pdf");
  }
  S.setStatus($("status"),"Label PDF tayyar hai — download ho gaya hoga. Print hamesha 100% par karein.",false);
}
function buildInvoicePDF(){
  if(!orders.length){S.setStatus($("status"),"Pehle order paste karein.",true);return}
  var cv=currentValidation(),o=cv.order,v=cv.result,p=S.loadProfile();
  if(!v.ok){
    refreshSummary();
    S.setStatus($("status"),"Invoice nahi bana — pehle ye ghaltiyan theek karein: "+v.errors[0],true);
    return;
  }
  o.delivery=v.delivery;o.total=v.total;o.cod=v.total;
  o.items=o.items.map(function(it){return{name:it.name,qty:Number(it.qtyRaw),price:S.validate.parseMoney(it.priceRaw,"Price").value}});
  var jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  var invNo=o.awb||("INV-"+new Date().toISOString().slice(0,10));
  S.pdfText(doc,p.shopName||"Shop",15,20,120,20,true,1);
  doc.setFont("helvetica","normal");doc.setFontSize(10);
  var y=27;[p.shopAddress,p.shopCity,p.shopPhone].filter(Boolean).forEach(function(l){y+=S.pdfText(doc,l,15,y,120,10,false,1)+0.5});
  doc.setFont("helvetica","bold");doc.setFontSize(15);doc.text("INVOICE",150,20);
  doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(invNo,150,27);doc.text(new Date().toLocaleDateString("en-GB"),150,32);
  y+=4;doc.setFont("helvetica","bold");doc.text("Bill To:",15,y);y+=5;doc.setFont("helvetica","normal");
  [o.name,o.phone,(o.address||"")+(o.city?" — "+o.city:"")].filter(Boolean).forEach(function(l){y+=S.pdfText(doc,l,15,y,90,10,false,3)+0.5});
  y+=4;doc.setFillColor(16,42,67);doc.setTextColor(255);doc.setFont("helvetica","bold");
  doc.rect(15,y,180,8,"F");doc.text("Item",17,y+5.5);doc.text("Qty",130,y+5.5);doc.text("Price",145,y+5.5);doc.text("Total",170,y+5.5);
  doc.setTextColor(0);y+=13;doc.setFont("helvetica","normal");var sub=0;
  o.items.forEach(function(r){var tot=(r.qty||1)*(r.price||0);sub+=tot;var adv=S.pdfText(doc,r.name||"Item",17,y,105,10,false,1);doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(String(r.qty||1),132,y);doc.text("Rs "+Number(r.price||0).toLocaleString("en-PK"),145,y);doc.text("Rs "+tot.toLocaleString("en-PK"),170,y);y+=Math.max(6,adv+1.5);if(y>270){doc.addPage();y=20}});
  y+=2;doc.setFont("helvetica","bold");
  doc.text("Subtotal: Rs "+sub.toLocaleString("en-PK"),140,y);y+=6;
  if(o.delivery){doc.text("Delivery: Rs "+Number(o.delivery).toLocaleString("en-PK"),140,y);y+=6}
  doc.setFontSize(13);doc.text("Grand Total: Rs "+Number(o.total||sub+o.delivery).toLocaleString("en-PK"),140,y);y+=10;
  S.pdfText(doc,"Shukriya! — "+(p.shopName||""),15,y,150,9,false,1);
  doc.save(invNo+".pdf");
  S.setStatus($("status"),"Invoice PDF tayyar hai.",false);
}
function copySummary(){
  var v=refreshSummary();
  if(v&&!v.ok){S.setStatus($("status"),"Summary copy nahi hui — pehle ye ghalti theek karein: "+v.errors[0],true);return}
  var ta=$("summaryText");
  function done(){S.setStatus($("status"),"Summary copy ho gayi ✓ Ab WhatsApp chat mein paste karke customer ko bhej dein.",false)}
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(ta.value).then(done,function(){ta.select();document.execCommand("copy");done()});
  }else{ta.select();document.execCommand("copy");done()}
}
function init(){
  if(!$("pasteBtn"))return;
  $("profileBox").innerHTML=S.profileSummaryHTML();
  orders=[{name:"",phone:"",address:"",city:"",items:[],delivery:0,total:0,cod:0,awb:"",notes:""}];
  renderTabs();fillForm(orders[0]);
  $("pasteBtn").addEventListener("click",doParse);
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value=SAMPLE;doParse()});
  $("label4x6").addEventListener("click",function(){buildLabelPDF("4x6")});
  $("labelA4").addEventListener("click",function(){buildLabelPDF("a4")});
  $("invoiceBtn").addEventListener("click",buildInvoicePDF);
  $("copyBtn").addEventListener("click",copySummary);
  ["fName","fPhone","fAddress","fCity","fItems","fDelivery","fTotal","fAwb"].forEach(function(id){
    $(id).addEventListener("input",refreshSummary);
  });
}
document.addEventListener("DOMContentLoaded",init);
})();
