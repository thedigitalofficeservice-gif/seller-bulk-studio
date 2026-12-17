"use strict";
function parseCatalogue(text){
  var items=[],errors=[];
  String(text||"").split(/\n/).map(function(l){return l.trim()}).filter(Boolean).forEach(function(line,i){
    var m=line.match(/^(.*?)[,\-–—:]\s*(?:rs\.?|pkr)?\s*([\d,]+)\s*(?:\/-)?$/i);
    if(!m){errors.push("Line "+(i+1)+": naam aur price is tarah likhein — Lawn Suit, 4500");return;}
    var name=m[1].trim(), price=Number(m[2].replace(/,/g,""));
    if(!name){errors.push("Line "+(i+1)+": product ka naam khaali hai.");return;}
    if(!Number.isFinite(price)||price<=0){errors.push("Line "+(i+1)+": price 0 se zyada number mein likhein.");return;}
    if(price>10000000){errors.push("Line "+(i+1)+": price bohat zyada lag rahi hai — check karein.");return;}
    items.push({name:name,price:price});
  });
  if(!items.length&&!errors.length)errors.push("Products khaali hain — kam az kam ek product likhein (Naam, Price).");
  if(items.length>100)errors.push("100 se zyada products hain — list chhoti karein.");
  return{items:items,errors:errors};
}
function catalogueText(shop,phone,items){
  var lines=[shop||"Hamari Shop","— Price List —",""];
  items.forEach(function(it,i){lines.push((i+1)+". "+it.name+" — Rs "+it.price.toLocaleString("en-PK"));});
  lines.push("");
  if(phone)lines.push("Order ke liye WhatsApp karein: "+phone);
  return lines.join("\n");
}
if(typeof module!=="undefined"&&module.exports){module.exports={parseCatalogue:parseCatalogue,catalogueText:catalogueText};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  var photos=[];
  var prof=(window.SBS&&SBS.loadProfile)?SBS.loadProfile():{};
  if(prof.shopName)$("shopName").value=prof.shopName;
  if(prof.shopPhone)$("shopPhone").value=prof.shopPhone;
  function current(){return parseCatalogue($("products").value);}
  function render(){
    var r=current(),box=$("preview");
    $("errbox").innerHTML=r.errors.length?SBS.errBoxHTML(r.errors,"Catalogue se pehle ye theek karein:"):"";
    if(!r.items.length){box.innerHTML="";$("status").textContent="";return;}
    $("status").textContent=r.items.length+" products tayyar hain"+(photos.length?" · "+photos.length+" photos lagi hain":"")+".";
    box.innerHTML='<div class="scroll"><table><thead><tr><th>#</th><th>Product</th><th>Price</th><th>Photo</th></tr></thead><tbody>'+
      r.items.map(function(it,i){return "<tr><td>"+(i+1)+"</td><td>"+SBS.esc(it.name)+"</td><td>Rs "+it.price.toLocaleString("en-PK")+"</td><td>"+(photos[i]?"✓":"—")+"</td></tr>"}).join("")+
      "</tbody></table></div>";
  }
  $("products").addEventListener("input",render);
  $("photos").addEventListener("change",function(){
    var files=Array.prototype.slice.call($("photos").files||[]).slice(0,100);
    photos=[];var done=0;
    if(!files.length){render();return;}
    files.forEach(function(f,i){
      if(!/^image\//.test(f.type)){$("status").textContent="“"+f.name+"” photo nahi hai — sirf photo files chunein.";return;}
      var fr=new FileReader();
      fr.onload=function(){photos[i]=fr.result;done++;if(done===files.length)render();};
      fr.readAsDataURL(f);
    });
  });
  $("copyBtn").addEventListener("click",function(){
    var r=current();
    if(r.errors.length){render();return;}
    var text=catalogueText($("shopName").value.trim(),$("shopPhone").value.trim(),r.items);
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(function(){$("status").textContent="Price list copy ho gayi — WhatsApp mein paste kar dein.";});
    else $("status").textContent="Copy is browser mein nahi ho saka — PDF download kar lein.";
  });
  $("pdfBtn").addEventListener("click",function(){
    var r=current();
    if(r.errors.length){render();return;}
    if(!window.jspdf){$("status").textContent="PDF library load nahi hui — internet check karke page refresh karein.";return;}
    var doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"});
    var shop=$("shopName").value.trim()||"Hamari Shop",phone=$("shopPhone").value.trim();
    function header(){
      doc.setFillColor(15,42,67);doc.rect(0,0,210,26,"F");
      doc.setTextColor(255,255,255);
      SBS.pdfText(doc,shop,12,12,150,17,true,1);
      doc.setFontSize(10);doc.text("Product Catalogue"+(phone?"  ·  WhatsApp: "+phone:""),12,20);
      doc.setTextColor(20,20,20);
    }
    header();
    var x=12,y=34,colW=90,rowH=62;
    r.items.forEach(function(it,i){
      var cx=x+(i%2)*(colW+6);
      if(i>0&&i%2===0){y+=rowH;if(y>297-rowH){doc.addPage();header();y=34;}}
      doc.setDrawColor(210,218,228);doc.roundedRect(cx,y,colW,rowH-6,3,3);
      if(photos[i]){try{doc.addImage(photos[i],"JPEG",cx+4,y+4,colW-8,36);}catch(e){}}
      else{doc.setFillColor(238,243,248);doc.rect(cx+4,y+4,colW-8,36,"F");doc.setFontSize(9);doc.setTextColor(110,125,145);doc.text("Photo",cx+colW/2,y+23,{align:"center"});doc.setTextColor(20,20,20);}
      SBS.pdfText(doc,it.name,cx+5,y+46,colW-10,11,true,2);
      doc.setFont("helvetica","bold");doc.setFontSize(13);doc.setTextColor(5,120,80);
      doc.text("Rs "+it.price.toLocaleString("en-PK"),cx+5,y+54);
      doc.setTextColor(20,20,20);
    });
    doc.save("whatsapp-catalogue.pdf");
    $("status").textContent="Catalogue PDF download ho gaya — WhatsApp par bhej dein.";
  });
  render();
}
