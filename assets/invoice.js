/* Invoice Generator — saved profile + item rows → printable PDF.
   QA fix 2026-12-12: shared validation (qty/price/delivery/name/phone),
   raw values preserved (no silent abc→0 / qty→1 / negative flip),
   auto invoice number pre-filled, stale errors cleared. */
(function(){
"use strict";var S=window.SBS,$=S.$,V=S.validate;
function items(){
  return $("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean).map(function(l){
    var p=l.split(/[,|\t]/).map(function(x){return x.trim()});
    var q=V.parseQty(p[1]==null?"":p[1]);
    var pr=V.parseMoney(p[2]==null?"":p[2],"Price");
    return{name:p[0]||"",qtyRaw:p[1]==null?"":p[1],priceRaw:p[2]==null?"":p[2],
      qty:q.ok?q.value:NaN,price:pr.ok?pr.value:NaN,
      total:(q.ok&&pr.ok)?q.value*pr.value:NaN};
  });
}
function currentData(){
  return{custName:$("custName").value,custPhone:$("custPhone").value,
    deliveryRaw:$("delivery").value,rows:items()};
}
function nextInvoiceNo(peek){
  var today=new Date(),ds=today.getFullYear()+String(today.getMonth()+1).padStart(2,"0")+String(today.getDate()).padStart(2,"0");
  var rec={};try{rec=JSON.parse(localStorage.getItem("sbs_inv_seq_v1"))||{}}catch(e){}
  var seq=(rec.date===ds?(rec.seq||0):0)+1;
  if(!peek){try{localStorage.setItem("sbs_inv_seq_v1",JSON.stringify({date:ds,seq:seq}))}catch(e){}}
  return "INV-"+ds+"-"+String(seq).padStart(3,"0");
}
function build(){
  var d=currentData(),v=V.validateInvoiceData(d);
  if(!v.ok){
    renderPreview();
    S.setStatus($("status"),"Invoice nahi bana — pehle ye ghaltiyan theek karein: "+v.errors[0]+(v.errors.length>1?" (aur "+S.plural(v.errors.length-1,"ghalti","ghaltiyan")+" neeche preview mein "+(v.errors.length-1===1?"hai":"hain")+")":""),true);
    return;
  }
  var p=S.loadProfile(),rows=d.rows,delivery=v.delivery;
  var jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  var invNo=$("invNo").value.trim()||nextInvoiceNo(false);
  var cust=$("custName").value.trim(),phone=$("custPhone").value.trim(),addr=$("custAddr").value.trim();
  S.pdfText(doc,p.shopName||"Shop",15,20,120,20,true,1);
  doc.setFont("helvetica","normal");doc.setFontSize(10);
  var y=27;[p.shopAddress,p.shopCity,p.shopPhone].filter(Boolean).forEach(function(l){y+=S.pdfText(doc,l,15,y,120,10,false,1)+0.5});
  doc.setFont("helvetica","bold");doc.setFontSize(15);doc.text("INVOICE",150,20);
  doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(invNo,150,27);doc.text(new Date().toLocaleDateString("en-GB"),150,32);
  y+=4;doc.setFont("helvetica","bold");doc.text("Bill To:",15,y);y+=5;doc.setFont("helvetica","normal");
  [cust,phone,addr].filter(Boolean).forEach(function(l){y+=S.pdfText(doc,l,15,y,90,10,false,3)+0.5});
  y+=4;doc.setFillColor(16,42,67);doc.setTextColor(255);doc.setFont("helvetica","bold");
  doc.rect(15,y,180,8,"F");doc.text("Item",17,y+5.5);doc.text("Qty",130,y+5.5);doc.text("Price",145,y+5.5);doc.text("Total",170,y+5.5);
  doc.setTextColor(0);y+=13;doc.setFont("helvetica","normal");var sub=0;
  rows.forEach(function(r){sub+=r.total;var adv=S.pdfText(doc,r.name,17,y,105,10,false,1);doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(String(r.qty),132,y);doc.text("Rs "+r.price.toLocaleString("en-PK"),145,y);doc.text("Rs "+r.total.toLocaleString("en-PK"),170,y);y+=Math.max(6,adv+1.5);if(y>270){doc.addPage();y=20}});
  y+=2;doc.setFont("helvetica","bold");
  doc.text("Subtotal: Rs "+sub.toLocaleString("en-PK"),140,y);y+=6;
  if(delivery){doc.text("Delivery: Rs "+delivery.toLocaleString("en-PK"),140,y);y+=6}
  doc.setFontSize(13);doc.text("Grand Total: Rs "+(sub+delivery).toLocaleString("en-PK"),140,y);y+=10;
  S.pdfText(doc,"Shukriya! — "+(p.shopName||""),15,y,150,9,false,1);
  doc.save(invNo+".pdf");
  S.setStatus($("status"),"Invoice PDF tayyar hai ("+invNo+").",false);
  /* Agli invoice ke liye naya number tayyar rakhein */
  if($("invNo").value.trim()===invNo)$("invNo").value=nextInvoiceNo(true);
  renderPreview();
}
function renderPreview(){
  var box=$("invPreview");if(!box)return;
  var d=currentData(),rows=d.rows,p=S.loadProfile();
  var v=V.validateInvoiceData(d);
  if(!rows.length&&!$("custName").value.trim()){
    box.innerHTML='<div class="empty">Items likhein — invoice ka preview aur total yahan live dikhega.</div>';return}
  var h=S.errBoxHTML(v.errors,"Ye ghaltiyan theek karein, phir invoice banega:");
  var shopLines=[p.shopAddress,p.shopCity,p.shopPhone].filter(Boolean).map(function(l){return S.esc(l)}).join("<br>");
  h+='<div class="invprev"><div class="invhead"><div><b>'+S.esc(p.shopName||"Shop")+'</b>'+(shopLines?'<br><span class="mut">'+shopLines+'</span>':"")+'</div><div class="invno">'+S.esc($("invNo").value.trim()||nextInvoiceNo(true))+'</div></div>';
  var cust=$("custName").value.trim();
  if(cust)h+='<p class="mut" style="margin:6px 0">Bill To: <b style="color:var(--ink)">'+S.esc(cust)+'</b>'+($("custPhone").value.trim()?" · "+S.esc($("custPhone").value.trim()):"")+($("custAddr").value.trim()?'<br>'+S.esc($("custAddr").value.trim()):"")+'</p>';
  h+='<table class="rtable"><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>';
  rows.forEach(function(r,i){
    var bad=v.items.badCells[i]||{};
    function td(field,label,val){return '<td data-l="'+label+'"'+(bad[field]?' class="badcell"':"")+">"+S.esc(val)+"</td>"}
    h+='<tr'+(v.items.rowErrors[i]?' class="badrow"':"")+">"+td("name","Item",r.name)+td("qty","Qty",r.qtyRaw)+
      td("price","Price",isNaN(r.price)?r.priceRaw:"Rs "+r.price.toLocaleString("en-PK"))+
      '<td data-l="Total">'+(isNaN(r.total)?"—":"Rs "+r.total.toLocaleString("en-PK"))+"</td></tr>"});
  h+="</table>";
  if(v.ok){
    h+='<div class="invtot"><span>Subtotal <b>Rs '+v.subtotal.toLocaleString("en-PK")+'</b></span>';
    if(v.delivery)h+='<span>Delivery <b>Rs '+v.delivery.toLocaleString("en-PK")+'</b></span>';
    h+='<span class="grand">Grand Total <b>Rs '+v.grandTotal.toLocaleString("en-PK")+'</b></span></div>';
  }else{
    h+='<div class="invtot"><span class="grand">Grand Total <b>— (ghaltiyan theek karein)</b></span></div>';
  }
  box.innerHTML=h+"</div>";
}
function init(){if(!$("buildBtn"))return;$("profileBox").innerHTML=S.profileSummaryHTML();
  if(!$("invNo").value.trim())$("invNo").value=nextInvoiceNo(true);
  ["pasteText","delivery","custName","custPhone","custAddr","invNo"].forEach(function(id){var el=$(id);if(el)el.addEventListener("input",function(){
    renderPreview();
    /* Stale error clear: jab sab theek ho jaye to purana error message hata dein */
    var st=$("status");
    if(st&&st.classList.contains("err")&&V.validateInvoiceData(currentData()).ok)S.setStatus(st,"",false);
  })});
  renderPreview();
  $("sampleBtn").addEventListener("click",function(){
    $("pasteText").value="Cotton Kurta, 2, 1999\nRunning Shoes, 1, 3499";
    $("custName").value="Ali Raza";$("custPhone").value="03001234567";
    $("custAddr").value="House 12, Street 4, Gulberg, Lahore";
    if(!$("delivery").value||V.parseMoney($("delivery").value,"Delivery",{allowEmpty:true}).ok===false)$("delivery").value="250";
    S.setStatus($("status"),"",false);
    renderPreview()});
  $("buildBtn").addEventListener("click",build)}
document.addEventListener("DOMContentLoaded",init);
})();
