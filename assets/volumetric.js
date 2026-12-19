/* Volumetric Weight Calculator — 100% client-side. Pure calc exported for tests. */
(function(){
"use strict";
function num(v){if(v===""||v==null)return NaN;return Number(v);}
function calc(o){
  var errors=[];
  var L=num(o.len),W=num(o.wid),H=num(o.hei),qty=num(o.qty),actual=num(o.actual),divisor=num(o.divisor);
  if(!(L>0)||!(W>0)||!(H>0))errors.push("Box ki lambai, chorai aur unchai teeno likhein — teeno 0 se bari hon.");
  if(L>1000||W>1000||H>1000)errors.push("Naap bohat bara lag raha hai — cm/inch theek chuna hai? Ek side zyada se zyada 1000 rakhein.");
  if(!(qty>=1)||qty>1000||Math.floor(qty)!==qty)errors.push("Box ki tadaad 1 se 1000 ke darmiyan pura number likhein.");
  if(isNaN(actual)||actual<0)errors.push("Asal wazan likhein — 0 ya us se zyada. Wazan na ho to 0 likh dein, sirf volumetric nikle ga.");
  if(actual>10000)errors.push("Asal wazan bohat zyada hai — kg/gram ki unit theek chunein.");
  if(!(divisor>=1000&&divisor<=20000))errors.push("Divisor 1000 se 20000 ke darmiyan rakhein — aam domestic courier ka 5000 hota hai.");
  var smallH=(o.smallHei===""||o.smallHei==null)?null:num(o.smallHei);
  if(smallH!==null&&(!(smallH>0)||smallH>=H))errors.push("Chhote box ki unchai asal unchai se kam aur 0 se bari rakhein.");
  if(errors.length)return{ok:false,errors:errors};
  var f=o.unit==="in"?2.54:1;
  var l=L*f,w=W*f,h=H*f;
  var volPerBox=(l*w*h)/divisor;
  var actualKg=o.actualUnit==="g"?actual/1000:actual;
  var volTotal=volPerBox*qty,actualTotal=actualKg*qty;
  var chargeable=Math.max(volTotal,actualTotal);
  var step=num(o.roundStep);
  var billed=step>0?Math.ceil(chargeable/step-1e-9)*step:chargeable;
  var out={ok:true,volPerBox:volPerBox,volTotal:volTotal,actualPerBox:actualKg,actualTotal:actualTotal,
    chargeable:chargeable,billed:billed,qty:qty,divisor:divisor,
    winner:volTotal>actualTotal?"volumetric":(actualTotal>volTotal?"actual":"barabar"),
    litresPerBox:(l*w*h)/1000,cbmPerBox:(l*w*h)/1000000};
  if(smallH!==null){
    var sv=((l*w*(smallH*f))/divisor)*qty;
    out.smallVolTotal=sv;
    out.smallChargeable=Math.max(sv,actualTotal);
    out.smallBilled=step>0?Math.ceil(out.smallChargeable/step-1e-9)*step:out.smallChargeable;
    out.savedKg=billed-out.smallBilled;
  }
  return out;
}
function fmt(n){return (Math.round(n*100)/100).toLocaleString("en-PK",{minimumFractionDigits:0,maximumFractionDigits:2});}
var api={calc:calc,fmt:fmt};
if(typeof module!=="undefined"&&module.exports){module.exports=api;return;}
window.SBSVolumetric=api;
var $=function(id){return document.getElementById(id)};
var lastText="";
function read(){
  return{len:$("len").value,wid:$("wid").value,hei:$("hei").value,qty:$("qty").value,
    actual:$("actual").value,actualUnit:$("actualUnit").value,unit:$("unit").value,
    divisor:$("divisor").value==="custom"?$("customDivisor").value:$("divisor").value,
    roundStep:$("roundStep").value,smallHei:$("smallHei").value};
}
function render(){
  var r=calc(read());
  if(!r.ok){
    $("errbox").innerHTML=window.SBS?window.SBS.errBoxHTML(r.errors,"Result se pehle ye theek karein:"):"<p>"+r.errors.join("<br>")+"</p>";
    $("preview").innerHTML="";$("status").textContent="";$("copyText").disabled=true;lastText="";return;
  }
  $("errbox").innerHTML="";
  var winnerTxt=r.winner==="volumetric"?"Box ke size (volumetric) par charge lage ga — asal wazan kam hai.":
    r.winner==="actual"?"Asal wazan par charge lage ga — box size ka wazan kam hai.":
    "Dono barabar hain — isi wazan par charge lage ga.";
  var h="<div class='scroll'><table><tbody>"+
    "<tr><td>Volumetric wazan (ek box)</td><td><strong>"+fmt(r.volPerBox)+" kg</strong></td></tr>"+
    (r.qty>1?"<tr><td>Volumetric wazan (kul "+r.qty+" box)</td><td><strong>"+fmt(r.volTotal)+" kg</strong></td></tr>":"")+
    "<tr><td>Asal wazan (kul)</td><td><strong>"+fmt(r.actualTotal)+" kg</strong></td></tr>"+
    "<tr><td>Chargeable wazan (jo zyada hai)</td><td><strong>"+fmt(r.chargeable)+" kg</strong></td></tr>"+
    "<tr><td>Courier slab (round ke baad)</td><td><strong>"+fmt(r.billed)+" kg</strong></td></tr>"+
    "<tr><td>Box ki jagah (volume)</td><td>"+fmt(r.litresPerBox)+" litre · "+fmt(r.cbmPerBox)+" CBM (ek box)</td></tr>";
  if(r.smallBilled!=null){
    h+="<tr><td>Chhoti unchai wala box — courier slab</td><td><strong>"+fmt(r.smallBilled)+" kg</strong>"+
      (r.savedKg>0?" — <strong>"+fmt(r.savedKg)+" kg ki bachat!</strong>":" — koi bachat nahi, slab wahi raha.")+"</td></tr>";
  }
  h+="</tbody></table></div>";
  $("preview").innerHTML=h;
  $("status").textContent="Chargeable wazan: "+fmt(r.billed)+" kg slab. "+winnerTxt;
  lastText="Parcel wazan: volumetric "+fmt(r.volTotal)+" kg, asal "+fmt(r.actualTotal)+" kg — courier chargeable "+fmt(r.billed)+" kg slab par lage ga (divisor "+r.divisor+").";
  $("copyText").disabled=false;
}
["len","wid","hei","qty","actual","actualUnit","unit","divisor","customDivisor","roundStep","smallHei"].forEach(function(id){
  $(id).addEventListener("input",render);$(id).addEventListener("change",render);
});
$("divisor").addEventListener("change",function(){$("customDivisor").disabled=$("divisor").value!=="custom";if(!$("customDivisor").disabled)$("customDivisor").focus();});
$("sampleBtn").addEventListener("click",function(){
  $("unit").value="cm";$("qty").value=1;$("len").value=40;$("wid").value=30;$("hei").value=20;
  $("actual").value=1.5;$("actualUnit").value="kg";$("divisor").value="5000";$("customDivisor").disabled=true;
  $("roundStep").value="1";$("smallHei").value=12;render();
});
$("clearBtn").addEventListener("click",function(){
  ["len","wid","hei","actual","smallHei","customDivisor"].forEach(function(id){$(id).value="";});
  $("qty").value=1;$("preview").innerHTML="";$("status").textContent="";$("errbox").innerHTML="";
  $("copyText").disabled=true;lastText="";
});
$("copyText").addEventListener("click",function(){
  if(!lastText)return;
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(lastText).then(function(){$("status").textContent="Result copy ho gaya — WhatsApp par paste kar dein.";});
  }
});
render();
})();
