/* Seller Bulk Studio — common helpers. No network calls in tool logic. */
(function(){
"use strict";
var KEY="sbs_profile_v1";
function loadProfile(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}}
function saveProfile(p){try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){}}
function clearProfile(){try{localStorage.removeItem(KEY)}catch(e){}}
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fmtKB(n){if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(2)+" MB"}
function downloadBlob(blob,name){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},800)}
/* Minimal CSV parser (quotes, commas, newlines). Returns array of arrays. */
function parseCSV(text){
  var rows=[],row=[],cur="",q=false,i,c;
  text=String(text||"").replace(/\r\n/g,"\n").replace(/\r/g,"\n");
  for(i=0;i<text.length;i++){c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
    else if(c==='"')q=true;
    else if(c===","){row.push(cur);cur=""}
    else if(c==="\n"){row.push(cur);rows.push(row);row=[];cur=""}
    else cur+=c;
  }
  if(cur.length||row.length){row.push(cur);rows.push(row)}
  return rows.filter(function(r){return r.some(function(x){return String(x).trim()!==""})});
}
function rowsToObjects(rows){
  if(!rows.length)return{headers:[],items:[]};
  var headers=rows[0].map(function(h){return String(h||"").trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ")});
  var items=rows.slice(1).map(function(r){var o={};headers.forEach(function(h,idx){o[h]=String(r[idx]==null?"":r[idx]).trim()});return o});
  return{headers:headers,items:items};
}
/* Read Excel/CSV file via SheetJS if present, else CSV text. cb(items, headers) */
function sheetFileError(file){
  var name=(file&&file.name)||"file";
  if(!/\.(csv|xlsx|xls)$/i.test(name))return "\u201C"+name+"\u201D Excel/CSV file nahi hai — sirf .csv, .xlsx ya .xls file dein. Purana data waisa hi rakha hai.";
  return null;
}
function readSheetFile(file,cb){
  var typeErr=sheetFileError(file);
  if(typeErr){cb(null,null,new Error(typeErr));return}
  var name=(file.name||"").toLowerCase();
  if((name.endsWith(".xlsx")||name.endsWith(".xls"))&&window.XLSX){
    var fr=new FileReader();
    fr.onload=function(){try{var wb=XLSX.read(fr.result,{type:"array"});var ws=wb.Sheets[wb.SheetNames[0]];var rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""});var o=rowsToObjects(rows);cb(o.items,o.headers)}catch(e){cb(null,null,e)}};
    fr.readAsArrayBuffer(file);
  }else{
    var fr2=new FileReader();
    fr2.onload=function(){var o=rowsToObjects(parseCSV(fr2.result));cb(o.items,o.headers)};
    fr2.readAsText(file);
  }
}
/* Read Excel/CSV as raw rows (for SKU lists where first row may be data). */
function readSheetRows(file,cb){
  var typeErr=sheetFileError(file);
  if(typeErr){cb(null,new Error(typeErr));return}
  var name=(file.name||"").toLowerCase();
  if((name.endsWith(".xlsx")||name.endsWith(".xls"))&&window.XLSX){
    var fr=new FileReader();
    fr.onload=function(){try{var wb=XLSX.read(fr.result,{type:"array"});var ws=wb.Sheets[wb.SheetNames[0]];cb(XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""}))}catch(e){cb(null,e)}};
    fr.readAsArrayBuffer(file);
  }else{
    var fr2=new FileReader();
    fr2.onload=function(){cb(parseCSV(fr2.result))};
    fr2.readAsText(file);
  }
}
/* SKU list from raw rows: header row (sku/code/name...) skipped, but a first
   row that looks like a SKU value (SKU-001) is DATA and kept. */
function extractSkuList(rows){
  var clean=(rows||[]).map(function(r){return (r||[]).map(function(c){return String(c==null?"":c).trim()})})
    .filter(function(r){return r.some(function(c){return c!==""})});
  if(!clean.length)return[];
  var norm=function(s){return String(s||"").toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ").trim()};
  var known=["sku","code","item code","product code","barcode","sku list","skus","name","item","product"];
  var first=clean[0],col=0,skip=0;
  for(var k=0;k<known.length&&!skip;k++){
    for(var i=0;i<first.length;i++){if(norm(first[i])===known[k]){col=i;skip=1;break}}
  }
  return clean.slice(skip).map(function(r){return r[col]||""}).filter(Boolean);
}
function pick(o,keys){for(var i=0;i<keys.length;i++){if(o[keys[i]]!=null&&String(o[keys[i]]).trim()!=="")return String(o[keys[i]]).trim()}return""}
function safeName(s,fallback){var v=String(s||"").trim().replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").slice(0,60);return v||fallback}
function fillProfileForm(){
  var p=loadProfile();
  ["shopName","shopPhone","shopCity","shopAddress","logoText","courier","paper"].forEach(function(k){var el=$(k);if(el&&p[k]!=null)el.value=p[k]});
  return p;
}
function readProfileForm(){
  var p={};
  ["shopName","shopPhone","shopCity","shopAddress","logoText","courier","paper"].forEach(function(k){var el=$(k);if(el)p[k]=el.value.trim()});
  saveProfile(p);return p;
}
function profileSummaryHTML(){
  var p=loadProfile();
  if(!p.shopName)return '<p class="mut">Shop profile abhi khaali hai. <a href="index.html#profile">Pehle profile bhar lein</a> — labels, tags aur invoice par yehi naam aayega.</p>';
  return '<p><strong>'+esc(p.shopName)+'</strong>'+(p.shopPhone?' · '+esc(p.shopPhone):'')+(p.shopCity?' · '+esc(p.shopCity):'')+' <a href="index.html#profile">(profile badlein)</a></p>';
}
/* Urdu/Arabic-script PDF text: jsPDF built-in fonts are Latin-only, so Urdu lines are
   drawn on a canvas (browser shapes them correctly) and embedded as an image. */
function hasUrdu(s){return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(s||""))}
function textImage(text,wMM,pt,bold,maxLines){
  try{
    var pxPerMM=5,fontPx=Math.max(10,pt*0.3528*pxPerMM),W=Math.round(wMM*pxPerMM);
    var c=document.createElement("canvas");c.width=W;c.height=10;
    var ctx=c.getContext("2d");
    var font=(bold?"700 ":"400 ")+fontPx+'px "Noto Nastaliq Urdu","Noto Naskh Arabic","Geeza Pro","Traditional Arabic",serif';
    ctx.font=font;
    var words=String(text||"").split(/\s+/).filter(Boolean),lines=[],cur="";
    words.forEach(function(wd){
      var t=cur?cur+" "+wd:wd;
      if(ctx.measureText(t).width<=W-8||!cur)cur=t;else{lines.push(cur);cur=wd}
    });
    if(cur)lines.push(cur);
    lines=lines.slice(0,maxLines||3);
    if(!lines.length)return null;
    var lineH=fontPx*1.9;
    c.height=Math.ceil(lineH*lines.length+fontPx*0.3);
    ctx=c.getContext("2d");ctx.font=font;ctx.fillStyle="#000";
    ctx.direction="rtl";ctx.textAlign="right";ctx.textBaseline="middle";
    lines.forEach(function(l,i){ctx.fillText(l,W-4,lineH*i+lineH*0.55)});
    return{url:c.toDataURL("image/png"),hMM:c.height/pxPerMM};
  }catch(e){return null}
}
/* Draw text at baseline y; returns mm advance. Latin → helvetica, Urdu → canvas image. */
function pdfText(doc,text,x,y,wMM,pt,bold,maxLines){
  text=String(text==null?"":text);
  if(hasUrdu(text)){
    var img=textImage(text,wMM,pt,bold,maxLines||3);
    if(img){try{doc.addImage(img.url,"PNG",x,y-pt*0.30,wMM,img.hMM);return img.hMM+pt*0.12}catch(e){}}
  }
  doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(pt);
  var lines=doc.splitTextToSize(text,wMM).slice(0,maxLines||99);
  doc.text(lines,x,y);
  return lines.length*pt*0.45;
}
/* Styled file pickers: show chosen file name next to the button. */
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",function(){
  document.querySelectorAll(".filepick input[type=file]").forEach(function(inp){
    inp.addEventListener("change",function(){
      var lab=inp.closest(".filepick"),nm=lab?lab.querySelector(".fpname"):null;
      if(nm)nm.textContent=inp.files&&inp.files.length?inp.files[0].name:"Koi file nahi chuni";
    });
  });
});

/* ---------- Shared validation (QA fix 2026-12-12) ----------
   Money/phone/qty checks shared by Labels, WhatsApp Order, Price Tags, Invoice.
   Rules: never flip a negative to positive, never silently turn "abc" into 0
   or a bad quantity into 1 — return a Roman Urdu error the user can act on.
   Money cap: Rs 10,000,000 (1 crore) — above that is treated as a typo. */
var MAX_MONEY=10000000,MAX_QTY=100000;
function cleanMoneyRaw(raw){
  return String(raw==null?"":raw).trim()
    .replace(/^(rs\.?|pkr|روپے)\s*/i,"").replace(/\s*(\/-|rs\.?|rupees|rupay|روپے)$/i,"")
    .replace(/,/g,"").trim();
}
function parseMoney(raw,label,opts){
  opts=opts||{};label=label||"Amount";
  var s=cleanMoneyRaw(raw);
  if(s===""){
    if(opts.allowEmpty)return{ok:true,value:0,empty:true};
    return{ok:false,empty:true,error:label+" khaali hai — amount likhein (masalan 2500)."};
  }
  if(/^-/.test(s))return{ok:false,error:label+" negative nahi ho sakta ("+String(raw).trim()+") — sahi amount likhein."};
  if(!/^\d+(\.\d{1,2})?$/.test(s))return{ok:false,error:label+" number mein likhein (masalan 2500) — “"+String(raw).trim()+"” samajh nahi aaya."};
  var v=Number(s);
  if(v>MAX_MONEY)return{ok:false,error:label+" bohat zyada lag raha hai (Rs 1 crore se upar) — ghalti check karein."};
  return{ok:true,value:v};
}
function parseQty(raw,label){
  label=label||"Quantity";
  var s=String(raw==null?"":raw).trim();
  if(s==="")return{ok:false,empty:true,error:label+" khaali hai — quantity likhein (masalan 2)."};
  if(/^-/.test(s))return{ok:false,error:label+" negative nahi ho sakti ("+s+") — 1 ya zyada likhein."};
  if(!/^\d+$/.test(s))return{ok:false,error:label+" poora number likhein (masalan 2) — “"+s+"” theek nahi."};
  var v=Number(s);
  if(v<1)return{ok:false,error:label+" kam az kam 1 honi chahiye."};
  if(v>MAX_QTY)return{ok:false,error:label+" bohat zyada lag rahi hai — check karein."};
  return{ok:true,value:v};
}
function parsePhone(raw){
  var s=String(raw==null?"":raw).trim();
  if(s==="")return{ok:false,empty:true,error:"Phone number khaali hai — 03xx-xxxxxxx format mein likhein."};
  var d=s.replace(/[\s\-()]/g,"");
  if(/^\+92/.test(d))d="0"+d.slice(3);
  else if(/^0092/.test(d))d="0"+d.slice(4);
  else if(/^92\d{10}$/.test(d))d="0"+d.slice(2);
  if(!/^03\d{9}$/.test(d))return{ok:false,error:"Phone number theek nahi (“"+s+"”) — Pakistani mobile 03xx-xxxxxxx format mein likhein."};
  return{ok:true,value:d};
}
function checkName(raw,label){
  if(!String(raw==null?"":raw).trim())return{ok:false,empty:true,error:(label||"Naam")+" khaali hai — naam likhein."};
  return{ok:true,value:String(raw).trim()};
}
function rowLabel(i){return "Row "+(i+1)+": "}
function validateLabelOrders(orders){
  var errors=[],rowErrors={},badCells={};
  (orders||[]).forEach(function(o,i){
    var errs=[],cells={};
    var n=checkName(o.name,"Customer name");if(!n.ok){errs.push(rowLabel(i)+n.error);cells.name=1}
    var ph=parsePhone(o.phone);if(!ph.ok){errs.push(rowLabel(i)+ph.error);cells.phone=1}
    var cod=parseMoney(o.cod,"COD",{allowEmpty:true});if(!cod.ok){errs.push(rowLabel(i)+cod.error);cells.cod=1}
    if(errs.length){rowErrors[i]=errs;badCells[i]=cells;errors=errors.concat(errs)}
  });
  return{ok:errors.length===0,errors:errors,rowErrors:rowErrors,badCells:badCells};
}
function validateProducts(products){
  var errors=[],rowErrors={},badCells={};
  (products||[]).forEach(function(p,i){
    var errs=[],cells={};
    var n=checkName(p.name,"Product name");if(!n.ok){errs.push(rowLabel(i)+n.error);cells.name=1}
    var pr=parseMoney(p.price,"Price");
    if(!pr.ok){errs.push(rowLabel(i)+pr.error);cells.price=1}
    else if(pr.value<=0){errs.push(rowLabel(i)+"Price 0 se zyada honi chahiye.");cells.price=1}
    if(String(p.old==null?"":p.old).trim()!==""){
      var old=parseMoney(p.old,"Old price");
      if(!old.ok){errs.push(rowLabel(i)+old.error);cells.old=1}
      else if(pr.ok&&old.value<=pr.value){errs.push(rowLabel(i)+"Old price, price se zyada honi chahiye (SALE ke liye) — warna old price khaali chor dein.");cells.old=1}
    }
    if(errs.length){rowErrors[i]=errs;badCells[i]=cells;errors=errors.concat(errs)}
  });
  return{ok:errors.length===0,errors:errors,rowErrors:rowErrors,badCells:badCells};
}
function itemRaw(it,field){
  if(it[field+"Raw"]!=null)return it[field+"Raw"];
  return it[field]==null?"":String(it[field]);
}
function validateItems(items){
  var errors=[],rowErrors={},badCells={},subtotal=0;
  if(!items||!items.length)errors.push("Items khaali hain — kam az kam ek item likhein (Naam, Quantity, Price).");
  (items||[]).forEach(function(it,i){
    var errs=[],cells={};
    var n=checkName(it.name,"Item name");if(!n.ok){errs.push(rowLabel(i)+n.error);cells.name=1}
    var q=parseQty(itemRaw(it,"qty"));if(!q.ok){errs.push(rowLabel(i)+q.error);cells.qty=1}
    var pr=parseMoney(itemRaw(it,"price"),"Price");if(!pr.ok){errs.push(rowLabel(i)+pr.error);cells.price=1}
    if(q.ok&&pr.ok)subtotal+=q.value*pr.value;
    if(errs.length){rowErrors[i]=errs;badCells[i]=cells;errors=errors.concat(errs)}
  });
  return{ok:errors.length===0,errors:errors,rowErrors:rowErrors,badCells:badCells,subtotal:subtotal};
}
function validateInvoiceData(d){
  var errors=[];
  var n=checkName(d.custName,"Customer name");if(!n.ok)errors.push(n.error);
  if(String(d.custPhone==null?"":d.custPhone).trim()!==""){
    var ph=parsePhone(d.custPhone);if(!ph.ok)errors.push(ph.error);
  }
  var del=parseMoney(d.deliveryRaw,"Delivery charges",{allowEmpty:true});
  if(!del.ok)errors.push(del.error);
  var items=validateItems(d.rows);
  errors=errors.concat(items.errors);
  return{ok:errors.length===0,errors:errors,items:items,delivery:del.ok?del.value:0,
    subtotal:items.subtotal,grandTotal:items.subtotal+(del.ok?del.value:0)};
}
function validateWhatsAppOrder(o){
  var errors=[];
  var n=checkName(o.name,"Customer name");if(!n.ok)errors.push(n.error);
  var ph=parsePhone(o.phone);if(!ph.ok)errors.push(ph.error);
  var items=validateItems(o.items);errors=errors.concat(items.errors);
  var del=parseMoney(o.deliveryRaw!=null?o.deliveryRaw:o.delivery,"Delivery charges",{allowEmpty:true});
  if(!del.ok)errors.push(del.error);
  var tot=parseMoney(o.totalRaw!=null?o.totalRaw:o.total,"Total / COD");
  if(!tot.ok)errors.push(tot.error);
  else if(tot.value<=0)errors.push("Total / COD 0 se zyada hona chahiye.");
  var expected=items.subtotal+(del.ok?del.value:0);
  if(items.ok&&del.ok&&tot.ok&&tot.value>0&&Math.abs(tot.value-expected)>0.5){
    errors.push("Total match nahi karta: items Rs "+items.subtotal.toLocaleString("en-PK")+
      " + delivery Rs "+(del.value).toLocaleString("en-PK")+" = Rs "+expected.toLocaleString("en-PK")+
      ", lekin Total mein Rs "+tot.value.toLocaleString("en-PK")+" likha hai — total ya items theek karein.");
  }
  return{ok:errors.length===0,errors:errors,items:items,subtotal:items.subtotal,
    delivery:del.ok?del.value:0,total:tot.ok?tot.value:0,expected:expected};
}
function plural(n,one,many){return n+" "+(n===1?one:many)}
function setStatus(el,msg,isErr){
  if(!el)return;
  el.textContent=msg||"";
  el.classList.toggle("err",!!isErr&&!!msg);
}
function errBoxHTML(errors,title){
  if(!errors||!errors.length)return"";
  var show=errors.slice(0,12);
  var ttl=title||"Ye ghaltiyan theek karein, phir PDF banega:";if(errors.length===1)ttl=ttl.replace("ghaltiyan","ghalti");
  var h='<div class="errbox" role="alert"><b>'+esc(ttl)+'</b><ul>';
  show.forEach(function(e){h+="<li>"+esc(e)+"</li>"});
  if(errors.length>show.length)h+="<li>… aur "+plural(errors.length-show.length,"ghalti","ghaltiyan")+"</li>";
  return h+"</ul></div>";
}
var validate={parseMoney:parseMoney,parseQty:parseQty,parsePhone:parsePhone,checkName:checkName,
  validateLabelOrders:validateLabelOrders,validateProducts:validateProducts,
  validateItems:validateItems,validateInvoiceData:validateInvoiceData,
  validateWhatsAppOrder:validateWhatsAppOrder,MAX_MONEY:MAX_MONEY};
if(typeof window!=="undefined")window.SBS={loadProfile:loadProfile,saveProfile:saveProfile,$:$,esc:esc,fmtKB:fmtKB,downloadBlob:downloadBlob,parseCSV:parseCSV,rowsToObjects:rowsToObjects,readSheetFile:readSheetFile,pick:pick,safeName:safeName,fillProfileForm:fillProfileForm,readProfileForm:readProfileForm,profileSummaryHTML:profileSummaryHTML,hasUrdu:hasUrdu,pdfText:pdfText,validate:validate,plural:plural,setStatus:setStatus,errBoxHTML:errBoxHTML,sheetFileError:sheetFileError,clearProfile:clearProfile,readSheetRows:readSheetRows,extractSkuList:extractSkuList};
if(typeof module!=="undefined"&&module.exports){module.exports={validate:validate,parseCSV:parseCSV,rowsToObjects:rowsToObjects,pick:pick,plural:plural,sheetFileError:sheetFileError,extractSkuList:extractSkuList}}
})();
