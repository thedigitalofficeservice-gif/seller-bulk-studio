"use strict";
function parseQuoteItems(text){
  var items=[],errors=[];
  String(text||"").split(/\n/).forEach(function(raw,i){
    var line=raw.trim();if(!line)return;
    var parts=line.split(",").map(function(s){return s.trim()});
    if(parts.length!==3){errors.push("Line "+(i+1)+": format ye rakhein — Naam, Quantity, Rate.");return;}
    var name=parts[0];
    if(!name){errors.push("Line "+(i+1)+": item ka naam likhein.");return;}
    if(/^-/.test(parts[1])||!/^\d+$/.test(parts[1])||Number(parts[1])<1){errors.push("Line "+(i+1)+": quantity 1 ya zyada poora number likhein.");return;}
    var rs=parts[2].replace(/^(rs\.?|pkr)\s*/i,"");
    if(/^-/.test(rs)){errors.push("Line "+(i+1)+": rate negative nahi ho sakta.");return;}
    if(!/^\d+(\.\d{1,2})?$/.test(rs)){errors.push("Line "+(i+1)+": rate number mein likhein (masalan 1450).");return;}
    var rate=Number(rs);
    if(rate<=0){errors.push("Line "+(i+1)+": rate 0 se zyada hona chahiye.");return;}
    if(rate>10000000){errors.push("Line "+(i+1)+": rate bohat zyada lag raha hai — check karein.");return;}
    items.push({name:name,qty:Number(parts[1]),rate:rate,amount:Number(parts[1])*rate});
  });
  if(!items.length&&!errors.length)errors.push("Items khaali hain — kam az kam ek item likhein (Naam, Quantity, Rate).");
  return{items:items,errors:errors};
}
function pctVal(raw,label,errors){
  var s=String(raw==null?"":raw).trim();if(s==="")return 0;
  if(/^-/.test(s)){errors.push(label+" negative nahi ho sakta.");return 0;}
  if(!/^\d+(\.\d+)?$/.test(s)){errors.push(label+" number mein likhein (masalan 5).");return 0;}
  var v=Number(s);if(v>100){errors.push(label+" 100% se zyada nahi ho sakta.");return 0;}
  return v;
}
function calcQuotation(text,discRaw,taxRaw){
  var r=parseQuoteItems(text),errors=r.errors.slice();
  var disc=pctVal(discRaw,"Discount %",errors),tax=pctVal(taxRaw,"Tax %",errors);
  var subtotal=r.items.reduce(function(a,it){return a+it.amount},0);
  var discAmt=Math.round(subtotal*disc/100);
  var taxAmt=Math.round((subtotal-discAmt)*tax/100);
  return{ok:!errors.length,errors:errors,items:r.items,subtotal:subtotal,
    discPct:disc,discAmt:discAmt,taxPct:tax,taxAmt:taxAmt,total:subtotal-discAmt+taxAmt};
}
if(typeof module!=="undefined"&&module.exports){module.exports={parseQuoteItems:parseQuoteItems,calcQuotation:calcQuotation};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  $("profileBox").innerHTML=SBS.profileSummaryHTML();
  var d=new Date(),pad=function(n){return (n<10?"0":"")+n};
  $("quoteNo").value="QUO-"+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+"-001";
  function rs(n){return "Rs "+Number(n).toLocaleString("en-PK");}
  function validDate(){
    var days=parseInt($("validDays").value,10);
    if(!Number.isFinite(days)||days<1||days>365)return null;
    var v=new Date();v.setDate(v.getDate()+days);
    return v.getFullYear()+"-"+pad(v.getMonth()+1)+"-"+pad(v.getDate());
  }
  function render(){
    var r=calcQuotation($("items").value,$("discPct").value,$("taxPct").value);
    var errs=r.errors.slice();
    if(!$("custName").value.trim())errs.unshift("Customer name khaali hai — naam likhein.");
    var ph=$("custPhone").value.trim();
    if(ph){var p=SBS.validate.parsePhone(ph);if(!p.ok)errs.push(p.error);}
    if(!validDate())errs.push("Valid days 1 se 365 ke darmiyan poora number likhein.");
    $("errbox").innerHTML=errs.length?SBS.errBoxHTML(errs,"Quotation se pehle ye theek karein:"):"";
    if(errs.length){$("preview").innerHTML="";$("status").textContent="";return{ok:false,errors:errs};}
    $("status").textContent="Kul quotation "+rs(r.total)+" — price "+validDate()+" tak valid hai.";
    var h='<div class="scroll"><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>';
    r.items.forEach(function(it){h+="<tr><td>"+SBS.esc(it.name)+"</td><td>"+it.qty+"</td><td>"+rs(it.rate)+"</td><td>"+rs(it.amount)+"</td></tr>";});
    h+="<tr><td colspan=\"3\">Subtotal</td><td>"+rs(r.subtotal)+"</td></tr>";
    if(r.discAmt)h+="<tr><td colspan=\"3\">Discount "+r.discPct+"%</td><td>− "+rs(r.discAmt)+"</td></tr>";
    if(r.taxAmt)h+="<tr><td colspan=\"3\">Tax "+r.taxPct+"%</td><td>+ "+rs(r.taxAmt)+"</td></tr>";
    h+="<tr><td colspan=\"3\"><b>Kul</b></td><td><b>"+rs(r.total)+"</b></td></tr></tbody></table></div>";
    $("preview").innerHTML=h;
    return r;
  }
  ["custName","quoteNo","validDays","custPhone","items","discPct","taxPct","terms"].forEach(function(id){$(id).addEventListener("input",render);});
  $("copyBtn").addEventListener("click",function(){
    var r=render();if(!r.ok)return;
    var prof=SBS.loadProfile();
    var lines=["*Quotation — "+(prof.shopName||"Hamari Shop")+"*","Customer: "+$("custName").value.trim(),"Quotation no: "+$("quoteNo").value.trim(),""];
    r.items.forEach(function(it){lines.push("• "+it.name+" × "+it.qty+" @ "+rs(it.rate)+" = "+rs(it.amount));});
    lines.push("","Kul: "+rs(r.total),"Price "+validDate()+" tak valid hai.");
    if($("terms").value.trim())lines.push($("terms").value.trim());
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(lines.join("\n")).then(function(){$("status").textContent="Quotation summary copy ho gayi — WhatsApp par paste kar dein.";});
  });
  $("pdfBtn").addEventListener("click",function(){
    var r=render();if(!r.ok)return;
    if(!window.jspdf){$("status").textContent="PDF library load nahi hui — page refresh karein.";return;}
    var prof=SBS.loadProfile(),doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"}),y=18;
    SBS.pdfText(doc,prof.shopName||"Hamari Shop",15,y,140,18,true,1);
    doc.setFont("helvetica","bold");doc.setFontSize(16);doc.text("QUOTATION",195,y,{align:"right"});y+=8;
    doc.setFontSize(10);doc.setTextColor(90,105,125);
    doc.text((prof.shopPhone?"WhatsApp: "+prof.shopPhone:""),15,y);
    doc.text($("quoteNo").value.trim(),195,y,{align:"right"});y+=10;
    doc.setTextColor(20,20,20);
    SBS.pdfText(doc,"Customer: "+$("custName").value.trim(),15,y,180,12,true,1);y+=7;
    doc.setFont("helvetica","normal");doc.setFontSize(11);
    doc.text("Price valid till: "+validDate(),15,y);y+=10;
    doc.setDrawColor(210,218,228);doc.line(15,y,195,y);y+=8;
    doc.setFont("helvetica","bold");doc.setFontSize(11);
    doc.text("Item",15,y);doc.text("Qty",130,y,{align:"right"});doc.text("Rate",160,y,{align:"right"});doc.text("Amount",195,y,{align:"right"});y+=7;
    doc.setFont("helvetica","normal");
    r.items.forEach(function(it){
      if(y>270){doc.addPage();y=18;}
      SBS.pdfText(doc,it.name,15,y,105,11,false,1);
      doc.setFont("helvetica","normal");doc.setFontSize(11);
      doc.text(String(it.qty),130,y,{align:"right"});
      doc.text(rs(it.rate),160,y,{align:"right"});
      doc.text(rs(it.amount),195,y,{align:"right"});y+=8;
    });
    y+=3;doc.line(15,y,195,y);y+=9;
    function totalRow(label,val,bold){
      doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(bold?13:11);
      doc.text(label,150,y,{align:"right"});doc.text(val,195,y,{align:"right"});y+=8;
    }
    totalRow("Subtotal",rs(r.subtotal),false);
    if(r.discAmt)totalRow("Discount "+r.discPct+"%","- "+rs(r.discAmt),false);
    if(r.taxAmt)totalRow("Tax "+r.taxPct+"%","+ "+rs(r.taxAmt),false);
    totalRow("Kul Total",rs(r.total),true);
    if($("terms").value.trim()){y+=4;SBS.pdfText(doc,$("terms").value.trim(),15,y,180,10,false,3);}
    doc.save("quotation.pdf");
    $("status").textContent="Quotation PDF download ho gaya.";
  });
  render();
}
