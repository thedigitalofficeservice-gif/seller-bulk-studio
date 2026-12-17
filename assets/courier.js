"use strict";
var COURIERS=[
 {id:"leopards",name:"Leopards",same:200,inter:250,extra:120,codFlat:125,codPct:0},
 {id:"tcs",name:"TCS",same:275,inter:300,extra:170,codFlat:150,codPct:0},
 {id:"postex",name:"PostEx",same:170,inter:260,extra:100,codFlat:100,codPct:0},
 {id:"mp",name:"M&P",same:210,inter:260,extra:120,codFlat:120,codPct:0}
];
function chargeableWeight(actualKg,l,w,h){
  var vol=(l>0&&w>0&&h>0)?(l*w*h)/5000:0;
  return Math.max(actualKg,vol);
}
function courierCost(rate,route,weightKg,codAmount){
  var base=route==="same"?rate.same:rate.inter;
  var extraKg=Math.max(0,Math.ceil(weightKg-1));
  var ship=base+extraKg*rate.extra;
  var codFee=codAmount>0?rate.codFlat+codAmount*rate.codPct/100:0;
  return {ship:ship,codFee:codFee,total:ship+codFee,extraKg:extraKg};
}
if(typeof module!=="undefined"&&module.exports){module.exports={COURIERS:COURIERS,chargeableWeight:chargeableWeight,courierCost:courierCost};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id);};
  function num(id){var v=parseFloat($(id).value);return Number.isFinite(v)?v:NaN;}
  function render(){
    var status=$("status"),box=$("result");
    var weight=num("weight"),cod=num("cod");
    var l=num("len")||0,w=num("wid")||0,h=num("hei")||0;
    var route=$("route").value;
    if(!Number.isFinite(weight)||weight<=0||weight>100){status.textContent="Wazan sahi likhein — 0 se zyada aur 100 kg tak (masalan 0.5 ya 2).";box.innerHTML="";return;}
    if(!Number.isFinite(cod)||cod<0||cod>10000000){status.textContent="COD amount sahi likhein — negative nahi ho sakta. COD nahi hai to 0 likhein.";box.innerHTML="";return;}
    if(l<0||w<0||h<0||l>300||w>300||h>300){status.textContent="Box size cm mein sahi likhein, ya khaali chhor dein.";box.innerHTML="";return;}
    var cw=chargeableWeight(weight,l,w,h);
    var rows=COURIERS.map(function(c){
      var rate={same:num(c.id+"Same"),inter:num(c.id+"Inter"),extra:num(c.id+"Extra"),codFlat:num(c.id+"Cod"),codPct:num(c.id+"Pct")};
      if([rate.same,rate.inter,rate.extra,rate.codFlat,rate.codPct].some(function(v){return !Number.isFinite(v)||v<0;}))return null;
      var r=courierCost(rate,route,cw,cod);
      return {name:c.name,ship:r.ship,codFee:r.codFee,total:r.total};
    });
    if(rows.indexOf(null)>=0){status.textContent="Rate table mein koi rate ghalat hai — saaray rates 0 ya zyada likhein.";box.innerHTML="";return;}
    rows.sort(function(a,b){return a.total-b.total;});
    status.textContent="Chargeable wazan: "+cw.toFixed(2)+" kg"+(cw>weight?" (box size ki wajah se zyada — volumetric wazan laga hai)":"")+". Sab se sasta: "+rows[0].name+" — Rs "+Math.round(rows[0].total).toLocaleString("en-PK")+".";
    box.innerHTML="<div class=\"scroll\"><table><thead><tr><th>Courier</th><th>Delivery</th><th>COD fee</th><th>Kul</th></tr></thead><tbody>"+
      rows.map(function(r,i){return "<tr"+(i===0?" style=\"font-weight:700\"":"")+"><td>"+r.name+(i===0?" ✓ sab se sasta":"")+"</td><td>Rs "+Math.round(r.ship).toLocaleString("en-PK")+"</td><td>Rs "+Math.round(r.codFee).toLocaleString("en-PK")+"</td><td><strong>Rs "+Math.round(r.total).toLocaleString("en-PK")+"</strong></td></tr>";}).join("")+
      "</tbody></table></div>";
  }
  ["weight","cod","len","wid","hei","route"].concat(COURIERS.flatMap(function(c){return [c.id+"Same",c.id+"Inter",c.id+"Extra",c.id+"Cod",c.id+"Pct"];}))
    .forEach(function(id){$(id).addEventListener("input",render);$(id).addEventListener("change",render);});
  render();
}
