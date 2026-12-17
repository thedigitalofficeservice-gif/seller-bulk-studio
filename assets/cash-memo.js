"use strict";
function parseMemoItems(text){
  var items=[],errors=[];
  String(text||"").split(/\n/).forEach(function(raw,i){
    var line=raw.trim();if(!line)return;
    var parts=line.split(",").map(function(s){return s.trim()});
    if(parts.length!==3){errors.push("Line "+(i+1)+": format ye rakhein — Naam, Quantity, Rate.");return;}
    if(!parts[0]){errors.push("Line "+(i+1)+": item ka naam likhein.");return;}
    if(/^-/.test(parts[1])||!/^\d+$/.test(parts[1])||Number(parts[1])<1){errors.push("Line "+(i+1)+": quantity 1 ya zyada poora number likhein.");return;}
    var rs=parts[2].replace(/^(rs\.?|pkr)\s*/i,"");
    if(/^-/.test(rs)){errors.push("Line "+(i+1)+": rate negative nahi ho sakta.");return;}
    if(!/^\d+(\.\d{1,2})?$/.test(rs)){errors.push("Line "+(i+1)+": rate number mein likhein (masalan 1999).");return;}
    var rate=Number(rs);
    if(rate<=0){errors.push("Line "+(i+1)+": rate 0 se zyada hona chahiye.");return;}
    if(rate>10000000){errors.push("Line "+(i+1)+": rate bohat zyada lag raha hai — check karein.");return;}
    items.push({name:parts[0],qty:Number(parts[1]),rate:rate,amount:Number(parts[1])*rate});
  });
  if(!items.length&&!errors.length)errors.push("Items khaali hain — kam az kam ek item likhein (Naam, Quantity, Rate).");
  return{items:items,errors:errors};
}
function calcCashMemo(text,discRaw,paidRaw){
  var r=parseMemoItems(text),errors=r.errors.slice();
  var disc=0,ds=String(discRaw==null?"":discRaw).trim();
  if(ds!==""){
    if(/^-/.test(ds))errors.push("Discount % negative nahi ho sakta.");
    else if(!/^\d+(\.\d+)?$/.test(ds))errors.push("Discount % number mein likhein (masalan 5).");
    else if(Number(ds)>100)errors.push("Discount 100% se zyada nahi ho sakta.");
    else disc=Number(ds);
  }
  var paid=null,ps=String(paidRaw==null?"":paidRaw).trim().replace(/,/g,"");
  if(ps!==""){
    if(/^-/.test(ps))errors.push("Diye gaye paise negative nahi ho sakte.");
    else if(!/^\d+(\.\d{1,2})?$/.test(ps))errors.push("Diye gaye paise number mein likhein (masalan 6000).");
    else paid=Number(ps);
  }
  var subtotal=r.items.reduce(function(a,it){return a+it.amount},0);
  var discAmt=Math.round(subtotal*disc/100);
  var total=subtotal-discAmt;
  return{ok:!errors.length,errors:errors,items:r.items,subtotal:subtotal,discPct:disc,
    discAmt:discAmt,total:total,paid:paid,
    change:paid===null?null:paid-total};
}
var ONES=["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
var TENS=["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
function twoDigits(n){return n<20?ONES[n]:TENS[Math.floor(n/10)]+(n%10?" "+ONES[n%10]:"");}
function amountInWords(n){
  n=Math.round(Number(n)||0);
  if(n===0)return "Zero rupees only";
  var parts=[];
  var crore=Math.floor(n/10000000);n%=10000000;
  var lakh=Math.floor(n/100000);n%=100000;
  var hazar=Math.floor(n/1000);n%=1000;
  var sau=Math.floor(n/100);n%=100;
  if(crore)parts.push(twoDigits(crore)+" Crore");
  if(lakh)parts.push(twoDigits(lakh)+" Lakh");
  if(hazar)parts.push(twoDigits(hazar)+" Thousand");
  if(sau)parts.push(ONES[sau]+" Hundred");
  if(n)parts.push(twoDigits(n));
  return parts.join(" ")+" rupees only";
}
if(typeof module!=="undefined"&&module.exports){module.exports={parseMemoItems:parseMemoItems,calcCashMemo:calcCashMemo,amountInWords:amountInWords};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  $("profileBox").innerHTML=SBS.profileSummaryHTML();
  var d=new Date(),pad=function(n){return (n<10?"0":"")+n};
  $("memoNo").value="CM-"+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+"-001";
  function rs(n){return "Rs "+Number(n).toLocaleString("en-PK");}
  function render(){
    var r=calcCashMemo($("items").value,$("discPct").value,$("paid").value);
    $("errbox").innerHTML=r.errors.length?SBS.errBoxHTML(r.errors,"Memo se pehle ye theek karein:"):"";
    if(!r.ok){$("preview").innerHTML="";$("status").textContent="";return r;}
    var changeTxt=r.change===null?"":(r.change>=0?" Baqi (change): "+rs(r.change)+".":" Abhi "+rs(-r.change)+" lene hain.");
    $("status").textContent="Kul "+rs(r.total)+"."+changeTxt;
    var h='<div class="scroll"><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>';
    r.items.forEach(function(it){h+="<tr><td>"+SBS.esc(it.name)+"</td><td>"+it.qty+"</td><td>"+rs(it.rate)+"</td><td>"+rs(it.amount)+"</td></tr>";});
    h+="<tr><td colspan=\"3\">Subtotal</td><td>"+rs(r.subtotal)+"</td></tr>";
    if(r.discAmt)h+="<tr><td colspan=\"3\">Discount "+r.discPct+"%</td><td>− "+rs(r.discAmt)+"</td></tr>";
    h+="<tr><td colspan=\"3\"><b>Kul</b></td><td><b>"+rs(r.total)+"</b></td></tr>";
    if(r.paid!==null)h+="<tr><td colspan=\"3\">Diye gaye</td><td>"+rs(r.paid)+"</td></tr><tr><td colspan=\"3\">"+(r.change>=0?"Baqi (change)":"Lene hain")+"</td><td>"+rs(Math.abs(r.change))+"</td></tr>";
    h+="</tbody></table></div><p class=\"mut\">"+SBS.esc(amountInWords(r.total))+"</p>";
    $("preview").innerHTML=h;
    return r;
  }
  ["custName","memoNo","items","discPct","paid","paper","payMethod"].forEach(function(id){$(id).addEventListener("input",render);$(id).addEventListener("change",render);});
  $("pdfBtn").addEventListener("click",function(){
    var r=render();if(!r.ok)return;
    if(!window.jspdf){$("status").textContent="PDF library load nahi hui — page refresh karein.";return;}
    var prof=SBS.loadProfile(),thermal=$("paper").value==="80mm";
    var doc=thermal?new window.jspdf.jsPDF({unit:"mm",format:[80,200]}):new window.jspdf.jsPDF({unit:"mm",format:"a4"});
    var L=thermal?5:15,R=thermal?75:195,W=R-L,y=thermal?10:18;
    SBS.pdfText(doc,prof.shopName||"Hamari Shop",L,y,W,thermal?13:18,true,1);y+=thermal?6:8;
    doc.setFontSize(thermal?8:10);doc.setTextColor(90,105,125);
    doc.text("Cash Memo"+(prof.shopPhone?"  ·  "+prof.shopPhone:""),L,y);y+=thermal?5:7;
    doc.text($("memoNo").value.trim()+"  ·  "+$("payMethod").value,L,y);y+=thermal?6:10;
    doc.setTextColor(20,20,20);
    if($("custName").value.trim()){SBS.pdfText(doc,"Customer: "+$("custName").value.trim(),L,y,W,thermal?9:12,true,1);y+=thermal?6:9;}
    doc.setDrawColor(210,218,228);doc.line(L,y,R,y);y+=thermal?5:8;
    doc.setFont("helvetica","normal");doc.setFontSize(thermal?9:11);
    r.items.forEach(function(it){
      if(!thermal&&y>270){doc.addPage();y=18;}
      SBS.pdfText(doc,it.name+" x"+it.qty,L,y,W-28,thermal?9:11,false,1);
      doc.setFont("helvetica","normal");doc.setFontSize(thermal?9:11);
      doc.text(rs(it.amount),R,y,{align:"right"});y+=thermal?6:8;
    });
    y+=2;doc.line(L,y,R,y);y+=thermal?6:9;
    function totalRow(label,val,bold){
      doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(bold?(thermal?11:13):(thermal?9:11));
      doc.text(label,R-32,y,{align:"right"});doc.text(val,R,y,{align:"right"});y+=thermal?6:8;
    }
    totalRow("Subtotal",rs(r.subtotal),false);
    if(r.discAmt)totalRow("Discount","- "+rs(r.discAmt),false);
    totalRow("Kul",rs(r.total),true);
    if(r.paid!==null){totalRow("Diye gaye",rs(r.paid),false);totalRow(r.change>=0?"Baqi":"Lene hain",rs(Math.abs(r.change)),false);}
    y+=2;SBS.pdfText(doc,amountInWords(r.total),L,y,W,thermal?8:10,false,2);y+=thermal?8:12;
    doc.setFontSize(thermal?8:10);doc.setTextColor(90,105,125);
    doc.text("Shukriya! Dobara tashreef layein.",L,y);
    doc.save("cash-memo.pdf");
    $("status").textContent="Cash memo PDF download ho gaya.";
  });
  render();
}
