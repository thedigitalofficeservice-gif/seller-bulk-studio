"use strict";
function parseSlipItems(text){
  var items=[],errors=[];
  String(text||"").split(/\n/).map(function(l){return l.trim()}).filter(Boolean).forEach(function(line,i){
    var m=line.match(/^(.*?)(?:\s*[x×]\s*(\d+))?$/i);
    var name=(m[1]||"").trim(),qty=m[2]?parseInt(m[2],10):1;
    if(!name){errors.push("Line "+(i+1)+": item ka naam likhein.");return;}
    if(!Number.isFinite(qty)||qty<1||qty>100000){errors.push("Line "+(i+1)+": quantity 1 ya zyada poora number likhein.");return;}
    items.push({name:name,qty:qty});
  });
  if(!items.length&&!errors.length)errors.push("Items khaali hain — kam az kam ek item likhein.");
  return{items:items,errors:errors};
}
if(typeof module!=="undefined"&&module.exports){module.exports={parseSlipItems:parseSlipItems};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  $("profileBox").innerHTML=SBS.profileSummaryHTML();
  function render(){
    var r=parseSlipItems($("items").value),errs=r.errors.slice();
    if(!$("custName").value.trim())errs.unshift("Customer name khaali hai — naam likhein.");
    var ph=$("custPhone").value.trim();
    if(ph){var p=SBS.validate.parsePhone(ph);if(!p.ok)errs.push(p.error);}
    $("errbox").innerHTML=errs.length?SBS.errBoxHTML(errs,"Slip se pehle ye theek karein:"):"";
    if(errs.length){$("preview").innerHTML="";$("status").textContent="";return r;}
    var total=r.items.reduce(function(a,it){return a+it.qty},0);
    $("status").textContent=r.items.length+" items, kul "+total+" pieces — slip tayyar hai.";
    $("preview").innerHTML='<div class="scroll"><table><thead><tr><th>Item</th><th>Quantity</th></tr></thead><tbody>'+
      r.items.map(function(it){return "<tr><td>"+SBS.esc(it.name)+"</td><td>"+it.qty+"</td></tr>"}).join("")+"</tbody></table></div>";
    return r;
  }
  ["orderId","custName","custPhone","city","items","note"].forEach(function(id){$(id).addEventListener("input",render);});
  $("pdfBtn").addEventListener("click",function(){
    var r=render();
    if(!r.items.length||$("errbox").innerHTML)return;
    if(!window.jspdf){$("status").textContent="PDF library load nahi hui — page refresh karein.";return;}
    var prof=SBS.loadProfile(),doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"});
    var y=18;
    SBS.pdfText(doc,prof.shopName||"Hamari Shop",15,y,140,17,true,1);y+=8;
    doc.setFontSize(10);doc.setTextColor(90,105,125);
    doc.text("Packing Slip"+(prof.shopPhone?"  ·  WhatsApp: "+prof.shopPhone:""),15,y);y+=10;
    doc.setTextColor(20,20,20);
    if($("orderId").value.trim()){doc.setFont("helvetica","bold");doc.setFontSize(12);doc.text("Order: "+$("orderId").value.trim(),15,y);y+=8;}
    SBS.pdfText(doc,"Customer: "+$("custName").value.trim(),15,y,180,12,true,1);y+=7;
    var line2=[$("custPhone").value.trim(),$("city").value.trim()].filter(Boolean).join("  ·  ");
    if(line2){doc.setFont("helvetica","normal");doc.setFontSize(11);doc.text(line2,15,y);y+=9;}
    doc.setDrawColor(210,218,228);doc.line(15,y,195,y);y+=8;
    doc.setFont("helvetica","bold");doc.setFontSize(11);doc.text("Item",15,y);doc.text("Qty",185,y,{align:"right"});y+=6;
    doc.setFont("helvetica","normal");
    r.items.forEach(function(it){
      if(y>275){doc.addPage();y=18;}
      SBS.pdfText(doc,it.name,15,y,160,11,false,2);
      doc.setFont("helvetica","normal");doc.setFontSize(11);doc.text(String(it.qty),185,y,{align:"right"});y+=8;
    });
    y+=4;doc.line(15,y,195,y);y+=9;
    var note=$("note").value.trim();
    if(note){SBS.pdfText(doc,note,15,y,180,11,false,3);y+=12;}
    doc.setFontSize(10);doc.setTextColor(90,105,125);
    doc.text("Parcel khol kar items check kar lein. Shukriya!",15,y);
    doc.save("packing-slip.pdf");
    $("status").textContent="Packing slip PDF download ho gaya — print karke parcel mein rakhein.";
  });
  render();
}
