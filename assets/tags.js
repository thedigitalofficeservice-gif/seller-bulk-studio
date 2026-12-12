/* Price Tags — A4 sheets with barcode/QR, cut lines, sale badge.
   QA fix 2026-12-12: shared validation before PDF (price/old/name, row errors),
   wrong file type never wipes loaded products. */
(function(){
"use strict";
var S=window.SBS,$=S.$,V=S.validate;var products=[];
function norm(o){return{name:S.pick(o,["name","product","product name","title"]),price:S.pick(o,["price","sale price","rs","amount"]),old:S.pick(o,["old price","old","oldprice","mrp","was","regular price"]),sku:S.pick(o,["sku","code","barcode","item code"])}}
function bcURL(v){var c=document.createElement("canvas");try{JsBarcode(c,String(v||"000000"),{format:"CODE128",displayValue:true,fontSize:15,height:42,margin:4});return c.toDataURL("image/png")}catch(e){return null}}
function qrURL(v){return new Promise(function(res){var d=document.createElement("div");try{new QRCode(d,{text:String(v||""),width:120,height:120,correctLevel:QRCode.CorrectLevel.M});setTimeout(function(){var cv=d.querySelector("canvas"),im=d.querySelector("img");res(cv?cv.toDataURL("image/png"):(im?im.src:null))},60)}catch(e){res(null)}})}
async function build(){
  if(!products.length){S.setStatus($("status"),"Pehle products add karein.",true);return}
  var v=V.validateProducts(products);
  if(!v.ok){
    render();
    S.setStatus($("status"),"PDF nahi bana — pehle ye ghaltiyan theek karein: "+v.errors[0]+(v.errors.length>1?" (aur "+S.plural(v.errors.length-1,"ghalti","ghaltiyan")+" neeche laal rows mein "+(v.errors.length-1===1?"hai":"hain")+")":""),true);
    return;
  }
  var p=S.loadProfile(),useQR=$("qrToggle").checked;
  var jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  var cols=3,rows=5,tw=64,th=52,mx=9,my=10,gx=4,gy=4;
  for(var i=0;i<products.length;i++){
    var pr=products[i],k=i%(cols*rows);
    var price=V.parseMoney(pr.price,"Price").value;
    var old=String(pr.old||"").trim()?V.parseMoney(pr.old,"Old price").value:0;
    if(i>0&&k===0)doc.addPage();
    var x=mx+(k%cols)*(tw+gx),y=my+Math.floor(k/cols)*(th+gy);
    doc.setDrawColor(120);doc.setLineDashPattern([2,2],0);doc.rect(x,y,tw,th);doc.setLineDashPattern([],0);
    S.pdfText(doc,(p.shopName||"Shop").slice(0,26),x+3,y+6,tw-6,8,true,1);
    var yy=y+12+S.pdfText(doc,pr.name||"Product",x+3,y+12,tw-6,10,false,2);
    if(old){doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(150);doc.text("Rs "+old.toLocaleString("en-PK"),x+3,yy+5);doc.setTextColor(0)}
    doc.setFont("helvetica","bold");doc.setFontSize(16);doc.text("Rs "+price.toLocaleString("en-PK"),x+3,yy+13);
    if(old>price){doc.setFontSize(8);doc.setFillColor(220,40,40);doc.setTextColor(255);doc.rect(x+tw-17,y+2,15,7,"F");doc.text("SALE",x+tw-14.5,y+7);doc.setTextColor(0)}
    if(pr.sku){doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("SKU: "+pr.sku,x+3,y+th-14)}
    var code=pr.sku||pr.name||("TAG-"+(i+1));
    if(useQR){var q=await qrURL(code);if(q)try{doc.addImage(q,"PNG",x+tw-19,y+th-19,16,16)}catch(e){}}
    else{var b=bcURL(code);if(b)try{doc.addImage(b,"PNG",x+3,y+th-13,42,11)}catch(e){}}
  }
  doc.save("price-tags-a4.pdf");
  S.setStatus($("status"),"Price tags PDF tayyar hai — print 100% par karein, dotted lines se kaatein.",false);
}
function tagPreviewHTML(pr){
  var p=S.loadProfile();
  var price=V.parseMoney(pr.price,"Price");
  var old=String(pr.old||"").trim()?V.parseMoney(pr.old,"Old price"):null;
  var h='<div class="previewwrap"><div><p class="previewcap">Pehla tag aisa dikhega (preview — PDF bhi yehi hoga):</p>';
  h+='<div class="tagmock">';
  if(old&&old.ok&&price.ok&&old.value>price.value)h+='<span class="tm-sale">SALE</span>';
  h+='<div class="tm-shop">'+S.esc(p.shopName||"Shop")+'</div>';
  h+='<div class="tm-name">'+S.esc(pr.name||"Product")+'</div>';
  if(old&&old.ok)h+='<div class="tm-old">Rs '+old.value.toLocaleString("en-PK")+'</div>';
  h+='<div class="tm-price">'+(price.ok?"Rs "+price.value.toLocaleString("en-PK"):S.esc(pr.price))+'</div>';
  if(pr.sku)h+='<div class="tm-sku">SKU: '+S.esc(pr.sku)+'</div>';
  h+='<div class="tm-bc" id="tagPreviewCode"></div></div></div></div>';
  return h;
}
function fillTagPreviewCode(){
  var el=$("tagPreviewCode");if(!el||!products.length)return;
  var code=products[0].sku||products[0].name||"TAG-1";
  if($("qrToggle")&&$("qrToggle").checked){
    qrURL(code).then(function(q){if(q&&$("tagPreviewCode"))$("tagPreviewCode").innerHTML='<img class="qr" alt="QR preview" src="'+q+'">'});
  }else{
    var b=bcURL(code);
    if(b)el.innerHTML='<img alt="Barcode preview" src="'+b+'">';
  }
}
function render(){$("count").textContent=S.plural(products.length,"product","products");
  if(!products.length){$("preview").innerHTML='<div class="empty">Abhi koi product nahi — paste karein, sample bharein, ya Excel/CSV dein. Old price dene par SALE badge lagega. Yahan tag ka preview dikhega.</div>';return null}
  var v=V.validateProducts(products);
  var h=S.errBoxHTML(v.errors,"Ye ghaltiyan theek karein, phir PDF banega:");
  h+=tagPreviewHTML(products[0]);
  h+='<table class="rtable"><tr><th>Product</th><th>Price</th><th>Old</th><th>SKU</th></tr>';
  products.slice(0,30).forEach(function(p,i){
    var bad=v.badCells[i]||{};
    function td(field,label,val){return '<td data-l="'+label+'"'+(bad[field]?' class="badcell"':"")+">"+S.esc(val)+"</td>"}
    h+='<tr'+(v.rowErrors[i]?' class="badrow"':"")+">"+td("name","Product",p.name)+td("price","Price",p.price)+td("old","Old",p.old)+td("sku","SKU",p.sku)+"</tr>"});
  if(products.length>30)h+="<tr><td colspan='4'>… aur "+S.plural(products.length-30,"product","products")+" (sab PDF mein jayenge)</td></tr>";
  $("preview").innerHTML=h+"</table>";
  fillTagPreviewCode();
  return v;
}
function reportLoaded(source){
  var v=render();
  if(!products.length){S.setStatus($("status"),source+" se koi product nahi mila — format check karein (Naam, Price, Old Price, SKU).",true);return}
  if(v&&!v.ok)S.setStatus($("status"),S.plural(products.length,"product","products")+" "+source+" se "+(products.length===1?"mila":"milay")+", lekin "+S.plural(v.errors.length,"ghalti hai","ghaltiyan hain")+" — neeche laal rows theek karein, PDF tab banega.",true);
  else S.setStatus($("status"),S.plural(products.length,"product","products")+" "+source+" se "+(products.length===1?"mila":"milay")+". Preview check karke PDF banayein.",false);
}
function init(){if(!$("pasteBtn"))return;$("profileBox").innerHTML=S.profileSummaryHTML();
  $("pasteBtn").addEventListener("click",function(){
    var parsed=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean).map(function(l){
      var parts=l.split(/[,|\t]/).map(function(x){return x.trim()});
      return{name:parts[0]||"",price:parts[1]||"",old:parts[2]||"",sku:parts[3]||""}});
    if(!parsed.length){S.setStatus($("status"),"Paste khaali hai — products likhein (Naam, Price, Old Price, SKU). Purane products waisay hi hain.",true);return}
    products=parsed;reportLoaded("paste")});
  $("sheetFile").addEventListener("change",function(){var f=$("sheetFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,headers,err){
      $("sheetFile").value="";
      if(err||!items){S.setStatus($("status"),err?err.message:"File parhi nahi gayi. Purane products waisay hi hain.",true);return}
      var known=(headers||[]).some(function(h){return ["name","product","product name","title","price","sale price"].indexOf(h)>=0});
      var mapped=items.map(norm).filter(function(p){return p.name||p.price||p.sku});
      if(!known||!mapped.length){
        S.setStatus($("status"),"“"+f.name+"” se koi product nahi mila — columns check karein (name, price, old price, sku). Purane products waisay hi hain.",true);
        return;
      }
      products=mapped;reportLoaded("file")})});
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value="Cotton Kurta, 1999, 2999, KUR-001\nRunning Shoes, 3499, 4999, SHOE-002\nWrist Watch, 2499, , WATCH-003";$("pasteBtn").click()});
  var tpl=$("templateBtn");
  if(tpl)tpl.addEventListener("click",function(){
    S.downloadBlob(new Blob(["name,price,old_price,sku\nCotton Kurta,1999,2999,KUR-001\n"],{type:"text/csv"}),"price-tags-template.csv");
    S.setStatus($("status"),"Template download ho gaya — Excel mein khol kar products bhar lein, phir wohi file yahan dein.",false);
  });
  $("qrToggle").addEventListener("change",function(){if(products.length)render()});
  $("buildBtn").addEventListener("click",build);render()}
document.addEventListener("DOMContentLoaded",init);
})();
