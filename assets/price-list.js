"use strict";
function parsePriceList(text){
  var rows=[],errors=[],cat="";
  String(text||"").split(/\n/).forEach(function(raw,i){
    var line=raw.trim();if(!line)return;
    if(line.charAt(0)==="#"){cat=line.slice(1).trim();if(!cat)errors.push("Line "+(i+1)+": category ka naam likhein (# ke baad).");else rows.push({type:"cat",name:cat});return;}
    var parts=line.split(",").map(function(s){return s.trim()});
    var name=parts[0]||"",priceRaw=parts[1]||"",oldRaw=parts[2]||"";
    if(!name){errors.push("Line "+(i+1)+": product ka naam likhein.");return;}
    if(parts.length>3){errors.push("Line "+(i+1)+": format ye rakhein — Naam, Price, Purani price.");return;}
    function money(v,label){
      if(/^-/.test(v)){errors.push("Line "+(i+1)+": "+label+" negative nahi ho sakti.");return null;}
      var s=v.replace(/^(rs\.?|pkr)\s*/i,"").replace(/,/g,"");
      if(!/^\d+(\.\d{1,2})?$/.test(s)){errors.push("Line "+(i+1)+": "+label+" number mein likhein (masalan 1499).");return null;}
      var n=Number(s);if(n>10000000){errors.push("Line "+(i+1)+": "+label+" bohat zyada lag rahi hai — check karein.");return null;}
      return n;
    }
    var price=money(priceRaw,"Price");if(price===null)return;
    if(price<=0){errors.push("Line "+(i+1)+": Price 0 se zyada honi chahiye.");return;}
    var old=null;
    if(oldRaw){old=money(oldRaw,"Purani price");if(old===null)return;
      if(old<=price){errors.push("Line "+(i+1)+": Purani price, price se zyada honi chahiye — warna khaali chor dein.");return;}}
    rows.push({type:"item",name:name,price:price,old:old,cat:cat,
      off:old?Math.round((old-price)/old*100):0});
  });
  var items=rows.filter(function(r){return r.type==="item"});
  if(!items.length&&!errors.length)errors.push("Products khaali hain — kam az kam ek product likhein (Naam, Price).");
  return{rows:rows,items:items,errors:errors};
}
function priceListText(title,shop,rows){
  var lines=["*"+(shop||"Hamari Shop")+" — "+title+"*",""];
  rows.forEach(function(r){
    if(r.type==="cat")lines.push("","*"+r.name+"*");
    else lines.push("• "+r.name+" — Rs "+r.price.toLocaleString("en-PK")+(r.old?" (purani Rs "+r.old.toLocaleString("en-PK")+", "+r.off+"% OFF)":""));
  });
  lines.push("","Order ke liye reply karein. Shukriya!");
  return lines.join("\n");
}
if(typeof module!=="undefined"&&module.exports){module.exports={parsePriceList:parsePriceList,priceListText:priceListText};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  $("profileBox").innerHTML=SBS.profileSummaryHTML();
  function render(){
    var r=parsePriceList($("items").value);
    $("errbox").innerHTML=r.errors.length?SBS.errBoxHTML(r.errors,"Price list se pehle ye theek karein:"):"";
    if(r.errors.length){$("preview").innerHTML="";$("status").textContent="";return r;}
    $("status").textContent=r.items.length+" products — price list tayyar hai.";
    var h='<div class="scroll"><table><thead><tr><th>Product</th><th>Price</th><th>Purani</th><th>OFF</th></tr></thead><tbody>';
    r.rows.forEach(function(x){
      if(x.type==="cat")h+='<tr><td colspan="4"><b>'+SBS.esc(x.name)+"</b></td></tr>";
      else h+="<tr><td>"+SBS.esc(x.name)+"</td><td>Rs "+x.price.toLocaleString("en-PK")+"</td><td>"+(x.old?"Rs "+x.old.toLocaleString("en-PK"):"—")+"</td><td>"+(x.old?x.off+"% OFF":"—")+"</td></tr>";
    });
    $("preview").innerHTML=h+"</tbody></table></div>";
    return r;
  }
  ["listTitle","items"].forEach(function(id){$(id).addEventListener("input",render);});
  $("copyBtn").addEventListener("click",function(){
    var r=render();if(r.errors.length)return;
    var prof=SBS.loadProfile();
    var txt=priceListText($("listTitle").value.trim()||"Price List",prof.shopName,r.rows);
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(function(){$("status").textContent="Price list copy ho gayi — WhatsApp par paste kar dein.";});
    else $("status").textContent="Copy nahi hua — browser permission check karein.";
  });
  $("pdfBtn").addEventListener("click",function(){
    var r=render();if(r.errors.length)return;
    if(!window.jspdf){$("status").textContent="PDF library load nahi hui — page refresh karein.";return;}
    var prof=SBS.loadProfile(),doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"}),y=18;
    SBS.pdfText(doc,prof.shopName||"Hamari Shop",15,y,150,18,true,1);y+=8;
    doc.setFontSize(11);doc.setTextColor(90,105,125);
    doc.text(($("listTitle").value.trim()||"Price List")+(prof.shopPhone?"  ·  WhatsApp: "+prof.shopPhone:""),15,y);y+=10;
    doc.setTextColor(20,20,20);
    r.rows.forEach(function(x){
      if(y>278){doc.addPage();y=18;}
      if(x.type==="cat"){y+=3;SBS.pdfText(doc,x.name,15,y,180,13,true,1);y+=8;doc.setDrawColor(210,218,228);doc.line(15,y-4,195,y-4);return;}
      SBS.pdfText(doc,x.name,15,y,110,11,false,1);
      doc.setFont("helvetica","bold");doc.setFontSize(11);
      doc.text("Rs "+x.price.toLocaleString("en-PK"),160,y,{align:"right"});
      doc.setFont("helvetica","normal");doc.setFontSize(10);
      if(x.old)doc.text(x.off+"% OFF",195,y,{align:"right"});
      y+=8;
    });
    doc.save("price-list.pdf");
    $("status").textContent="Price list PDF download ho gaya.";
  });
  render();
}
