"use strict";
function num(raw,label,opts){
  opts=opts||{};var s=String(raw==null?"":raw).trim().replace(/,/g,"");
  if(s===""){if(opts.allowEmpty)return{ok:true,value:0};return{ok:false,error:label+" khaali hai — number likhein."};}
  if(/^-/.test(s))return{ok:false,error:label+" negative nahi ho sakta ("+s+")."};
  if(!/^\d+(\.\d+)?$/.test(s))return{ok:false,error:label+" number mein likhein — \u201C"+s+"\u201D samajh nahi aaya."};
  return{ok:true,value:Number(s)};
}
function calcDiscount(origRaw,pctRaw,extraRaw,qtyRaw){
  var errors=[];
  var o=num(origRaw,"Asal price"),p=num(pctRaw,"Discount %"),e=num(extraRaw,"Doosra discount %",{allowEmpty:true}),q=num(qtyRaw,"Quantity",{allowEmpty:true});
  [o,p,e,q].forEach(function(x){if(!x.ok)errors.push(x.error)});
  if(o.ok&&o.value<=0)errors.push("Asal price 0 se zyada honi chahiye.");
  if(p.ok&&p.value>100)errors.push("Discount 100% se zyada nahi ho sakta.");
  if(e.ok&&e.value>100)errors.push("Doosra discount 100% se zyada nahi ho sakta.");
  if(q.ok&&(!Number.isInteger(q.value)||q.value<1))errors.push("Quantity 1 ya zyada poora number likhein.");
  if(errors.length)return{ok:false,errors:errors};
  var qty=q.value||1;
  var sale=o.value*(1-p.value/100)*(1-e.value/100);
  var saving=o.value-sale;
  return{ok:true,errors:[],orig:o.value,pct:p.value,extra:e.value,qty:qty,
    sale:Math.round(sale),saving:Math.round(saving),
    totalPct:o.value?Math.round(saving/o.value*1000)/10:0,
    totalSale:Math.round(sale*qty),totalSaving:Math.round(saving*qty)};
}
function calcReverse(origRaw,saleRaw){
  var errors=[];var o=num(origRaw,"Asal price"),s=num(saleRaw,"Sale price");
  [o,s].forEach(function(x){if(!x.ok)errors.push(x.error)});
  if(o.ok&&o.value<=0)errors.push("Asal price 0 se zyada honi chahiye.");
  if(o.ok&&s.ok&&s.value>o.value)errors.push("Sale price, asal price se zyada hai — discount nahi, price barhi hai. Numbers check karein.");
  if(errors.length)return{ok:false,errors:errors};
  return{ok:true,errors:[],pct:Math.round((o.value-s.value)/o.value*1000)/10,saving:Math.round(o.value-s.value)};
}
if(typeof module!=="undefined"&&module.exports){module.exports={calcDiscount:calcDiscount,calcReverse:calcReverse};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  function rs(n){return "Rs "+Number(n).toLocaleString("en-PK");}
  function render(){
    var r=calcDiscount($("orig").value,$("pct").value,$("extra").value,$("qty").value);
    $("errbox").innerHTML=r.errors.length?SBS.errBoxHTML(r.errors,"Hisaab se pehle ye theek karein:"):"";
    if(!r.ok){$("preview").innerHTML="";$("status").textContent="";return;}
    $("status").textContent="Sale price "+rs(r.sale)+" — bachat "+rs(r.saving)+" ("+r.totalPct+"% kul discount).";
    $("preview").innerHTML='<div class="scroll"><table><tbody>'+
      "<tr><td>Asal price</td><td>"+rs(r.orig)+"</td></tr>"+
      "<tr><td>Discount</td><td>"+r.pct+"%"+(r.extra?" + doosra "+r.extra+"%":"")+"</td></tr>"+
      "<tr><td><b>Sale price (ek)</b></td><td><b>"+rs(r.sale)+"</b></td></tr>"+
      "<tr><td>Bachat (ek)</td><td>"+rs(r.saving)+"</td></tr>"+
      (r.qty>1?"<tr><td>Kul sale price ("+r.qty+" pieces)</td><td>"+rs(r.totalSale)+"</td></tr><tr><td>Kul bachat</td><td>"+rs(r.totalSaving)+"</td></tr>":"")+
      "</tbody></table></div>";
  }
  function renderR(){
    var r=calcReverse($("rOrig").value,$("rSale").value);
    $("rErr").innerHTML=r.errors.length?SBS.errBoxHTML(r.errors,"Hisaab se pehle ye theek karein:"):"";
    if(!r.ok){$("rPreview").innerHTML="";$("rStatus").textContent="";return;}
    $("rStatus").textContent="Discount "+r.pct+"% hai — bachat "+rs(r.saving)+".";
    $("rPreview").innerHTML="";
  }
  ["orig","pct","extra","qty"].forEach(function(id){$(id).addEventListener("input",render);});
  ["rOrig","rSale"].forEach(function(id){$(id).addEventListener("input",renderR);});
  render();renderR();
}
