"use strict";
function cleanPart(s){return String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g,"").slice(0,12);}
function splitList(s){var seen={},out=[];String(s||"").split(/[,\n]/).map(cleanPart).filter(Boolean).forEach(function(v){if(!seen[v]){seen[v]=1;out.push(v);}});return out;}
function generateSkus(prefix,product,colours,sizes,start,sep){
  var base=[cleanPart(prefix),cleanPart(product)].filter(Boolean);
  var cols=colours.length?colours:[""], szs=sizes.length?sizes:[""];
  var out=[], seen={}, n=start;
  cols.forEach(function(c){szs.forEach(function(z){
    var parts=base.concat([c,z].filter(Boolean));
    parts.push(String(n).padStart(3,"0")); n++;
    var sku=parts.join(sep);
    if(!seen[sku]){seen[sku]=1;out.push({sku:sku,colour:c,size:z});}
  });});
  return out;
}
if(typeof module!=="undefined"&&module.exports){module.exports={cleanPart:cleanPart,splitList:splitList,generateSkus:generateSkus};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id);};
  var current=[];
  function render(){
    var prefix=$("prefix").value, product=$("product").value;
    var colours=splitList($("colours").value), sizes=splitList($("sizes").value);
    var start=parseInt($("start").value,10), sep=$("sep").value;
    var status=$("status"), box=$("result");
    if(!cleanPart(prefix)&&!cleanPart(product)){status.textContent="Pehle category ya product ka naam likhein — khaali SKU nahi banega.";box.innerHTML="";current=[];return;}
    if(!Number.isFinite(start)||start<0||start>99999){status.textContent="Start number 0 se 99999 ke darmiyan likhein.";box.innerHTML="";current=[];return;}
    if(colours.length>50||sizes.length>50){status.textContent="Colours ya sizes 50 se zyada hain — list chhoti karein.";box.innerHTML="";current=[];return;}
    current=generateSkus(prefix,product,colours,sizes,start,sep);
    status.textContent=current.length+" SKU tayyar hain. Duplicate khud hata diye gaye hain.";
    var rows=current.map(function(r){return "<tr><td><strong>"+r.sku+"</strong></td><td>"+(r.colour||"—")+"</td><td>"+(r.size||"—")+"</td></tr>";}).join("");
    box.innerHTML="<div class=\"scroll\"><table><thead><tr><th>SKU</th><th>Colour</th><th>Size</th></tr></thead><tbody>"+rows+"</tbody></table></div>";
  }
  ["prefix","product","colours","sizes","start","sep"].forEach(function(id){$(id).addEventListener("input",render);$(id).addEventListener("change",render);});
  $("copyBtn").addEventListener("click",function(){
    if(!current.length){$("status").textContent="Copy karne ke liye pehle SKU banayein.";return;}
    var text=current.map(function(r){return r.sku;}).join("\n");
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){$("status").textContent=current.length+" SKU copy ho gaye — Daraz ya Excel mein paste kar dein.";});}
    else{$("status").textContent="Copy is browser mein nahi ho saka — CSV download kar lein.";}
  });
  $("csvBtn").addEventListener("click",function(){
    if(!current.length){$("status").textContent="CSV ke liye pehle SKU banayein.";return;}
    var csv="SKU,Colour,Size\n"+current.map(function(r){return [r.sku,r.colour,r.size].join(",");}).join("\n");
    var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="sku-list.csv";a.click();URL.revokeObjectURL(a.href);
    $("status").textContent="CSV download ho gaya — Excel mein khul jayega.";
  });
  render();
}
