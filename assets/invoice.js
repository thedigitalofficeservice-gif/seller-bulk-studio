/* Invoice Generator — saved profile + item rows → printable PDF. */
(function(){
"use strict";var S=window.SBS,$=S.$;
function items(){
  return $("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean).map(function(l){
    var p=l.split(/[,|\t]/).map(function(x){return x.trim()});
    var qty=Number(p[1]||1)||1,price=Number(String(p[2]||0).replace(/[^0-9.]/g,""))||0;
    return{name:p[0]||"",qty:qty,price:price,total:qty*price}});
}
function build(){
  var p=S.loadProfile(),rows=items();
  if(!rows.length){$("status").textContent="Pehle items likhein (ek line = ek item).";return}
  var jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4"});
  var invNo=$("invNo").value.trim()||("INV-"+new Date().toISOString().slice(0,10));
  var cust=$("custName").value.trim(),phone=$("custPhone").value.trim(),addr=$("custAddr").value.trim();
  var delivery=Number(String($("delivery").value||0).replace(/[^0-9.]/g,""))||0;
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
  rows.forEach(function(r){sub+=r.total;var adv=S.pdfText(doc,r.name,17,y,105,10,false,1);doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(String(r.qty),132,y);doc.text("Rs "+r.price,145,y);doc.text("Rs "+r.total,170,y);y+=Math.max(6,adv+1.5);if(y>270){doc.addPage();y=20}});
  y+=2;doc.setFont("helvetica","bold");
  doc.text("Subtotal: Rs "+sub,140,y);y+=6;
  if(delivery){doc.text("Delivery: Rs "+delivery,140,y);y+=6}
  doc.setFontSize(13);doc.text("Grand Total: Rs "+(sub+delivery),140,y);y+=10;
  S.pdfText(doc,"Shukriya! — "+(p.shopName||""),15,y,150,9,false,1);
  doc.save(invNo+".pdf");
  $("status").textContent="Invoice PDF tayyar hai.";
}
function init(){if(!$("buildBtn"))return;$("profileBox").innerHTML=S.profileSummaryHTML();
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value="Cotton Kurta, 2, 1999\nRunning Shoes, 1, 3499";$("custName").value="Ali Raza";$("custPhone").value="03001234567";$("custAddr").value="House 12, Street 4, Gulberg, Lahore"});
  $("buildBtn").addEventListener("click",build)}
document.addEventListener("DOMContentLoaded",init);
})();
