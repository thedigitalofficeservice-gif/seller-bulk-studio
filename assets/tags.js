/* Price Tags — A4 sheets with barcode/QR, cut lines, sale badge. */
(function(){
"use strict";
var S=window.SBS,$=S.$;var products=[];
function norm(o){return{name:S.pick(o,["name","product","product name","title"]),price:S.pick(o,["price","sale price","rs","amount"]),old:S.pick(o,["old price","old","oldprice","mrp","was","regular price"]),sku:S.pick(o,["sku","code","barcode","item code"])}}
function bcURL(v){var c=document.createElement("canvas");try{JsBarcode(c,String(v||"000000"),{format:"CODE128",displayValue:true,fontSize:15,height:42,margin:4});return c.toDataURL("image/png")}catch(e){return null}}
function qrURL(v){return new Promise(function(res){var d=document.createElement("div");try{new QRCode(d,{text:String(v||""),width:120,height:120,correctLevel:QRCode.CorrectLevel.M});setTimeout(function(){var cv=d.querySelector("canvas"),im=d.querySelector("img");res(cv?cv.toDataURL("image/png"):(im?im.src:null))},60)}catch(e){res(null)}})}
async function build(){
  if(!products.length){$("status").textContent="Pehle products add karein.";return}
  var p=S.loadProfile(),useQR=$("qrToggle").checked;
  var jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  var cols=3,rows=5,tw=64,th=52,mx=9,my=10,gx=4,gy=4;
  for(var i=0;i<products.length;i++){
    var pr=products[i],k=i%(cols*rows);
    if(i>0&&k===0)doc.addPage();
    var x=mx+(k%cols)*(tw+gx),y=my+Math.floor(k/cols)*(th+gy);
    doc.setDrawColor(120);doc.setLineDashPattern([2,2],0);doc.rect(x,y,tw,th);doc.setLineDashPattern([],0);
    S.pdfText(doc,(p.shopName||"Shop").slice(0,26),x+3,y+6,tw-6,8,true,1);
    var yy=y+12+S.pdfText(doc,pr.name||"Product",x+3,y+12,tw-6,10,false,2);
    if(pr.old){doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(150);doc.text("Rs "+pr.old,x+3,yy+5);doc.setTextColor(0)}
    doc.setFont("helvetica","bold");doc.setFontSize(16);doc.text("Rs "+(pr.price||"—"),x+3,yy+13);
    if(pr.old&&pr.price&&Number(pr.old)>Number(pr.price)){doc.setFontSize(8);doc.setFillColor(220,40,40);doc.setTextColor(255);doc.rect(x+tw-17,y+2,15,7,"F");doc.text("SALE",x+tw-14.5,y+7);doc.setTextColor(0)}
    if(pr.sku){doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("SKU: "+pr.sku,x+3,y+th-14)}
    var code=pr.sku||pr.name||("TAG-"+(i+1));
    if(useQR){var q=await qrURL(code);if(q)try{doc.addImage(q,"PNG",x+tw-19,y+th-19,16,16)}catch(e){}}
    else{var b=bcURL(code);if(b)try{doc.addImage(b,"PNG",x+3,y+th-13,42,11)}catch(e){}}
  }
  doc.save("price-tags-a4.pdf");
  $("status").textContent="Price tags PDF tayyar hai — print 100% par karein, dotted lines se kaatein.";
}
function render(){$("count").textContent=products.length+" products";
  if(!products.length){$("preview").innerHTML='<div class="empty">Abhi koi product nahi — paste karein, sample bharein, ya Excel/CSV dein. Old price dene par SALE badge lagega.</div>';return}
  var h="<table><tr><th>Product</th><th>Price</th><th>Old</th><th>SKU</th></tr>";
  products.slice(0,30).forEach(function(p){h+="<tr><td>"+S.esc(p.name)+"</td><td>"+S.esc(p.price)+"</td><td>"+S.esc(p.old)+"</td><td>"+S.esc(p.sku)+"</td></tr>"});
  $("preview").innerHTML=h+"</table>"}
function init(){if(!$("pasteBtn"))return;$("profileBox").innerHTML=S.profileSummaryHTML();
  $("pasteBtn").addEventListener("click",function(){
    products=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean).map(function(l){
      var parts=l.split(/[,|\t]/).map(function(x){return x.trim()});
      return{name:parts[0]||"",price:parts[1]||"",old:parts[2]||"",sku:parts[3]||""}});
    render();$("status").textContent=products.length+" products milay."});
  $("sheetFile").addEventListener("change",function(){var f=$("sheetFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,hd,err){if(err||!items){$("status").textContent="File parhi nahi gayi.";return}products=items.map(norm).filter(function(p){return p.name});render()})});
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value="Cotton Kurta, 1999, 2999, KUR-001\nRunning Shoes, 3499, 4999, SHOE-002\nWrist Watch, 2499, , WATCH-003";$("pasteBtn").click()});
  $("buildBtn").addEventListener("click",build);render()}
document.addEventListener("DOMContentLoaded",init);
})();
