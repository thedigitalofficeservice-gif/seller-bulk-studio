/* Shipping Labels — paste text or Excel/CSV → 4×6 + A4 PDFs. Labels only, NO courier booking.
   QA fix 2026-12-12: shared validation before PDF (phone/COD/name), row errors
   highlighted, wrong file type never wipes loaded orders. */
(function(){
"use strict";
var S=window.SBS,$=S.$,V=S.validate;
var orders=[];
function normOrder(o){
  return{
    name:S.pick(o,["name","customer","customer name","buyer","receiver"]),
    phone:S.pick(o,["phone","mobile","contact","number","whatsapp"]),
    address:S.pick(o,["address","addr","delivery address"]),
    city:S.pick(o,["city","town"]),
    cod:S.pick(o,["cod","cod amount","amount","price","total"]),
    awb:S.pick(o,["awb","tracking","tracking number","order id","order","invoice"])
  };
}
/* Loose parser for pasted WhatsApp/Daraz order text: blocks separated by blank lines or --- */
function parsePasted(text){
  var blocks=String(text||"").split(/\n\s*\n|^-{3,}$/m).map(function(b){return b.trim()}).filter(Boolean);
  return blocks.map(function(b){
    var o={name:"",phone:"",address:"",city:"",cod:"",awb:""};
    var lines=b.split("\n").map(function(l){return l.trim()}).filter(Boolean);
    lines.forEach(function(l){
      var m=l.match(/^([^:]{2,20})\s*:\s*(.+)$/);
      if(m){var k=m[1].toLowerCase(),v=m[2].trim();
        if(/name|customer|buyer/.test(k))o.name=v;
        else if(/phone|mobile|contact|whatsapp|number/.test(k))o.phone=v;
        else if(/address|addr/.test(k))o.address=v;
        else if(/city/.test(k))o.city=v;
        else if(/cod|amount|price|total|rs/.test(k))o.cod=v;
        else if(/awb|track|order|invoice/.test(k))o.awb=v;
        else o.address=(o.address?o.address+" ":"")+l;
      }else{
        if(!o.name&&!/^\d/.test(l))o.name=l;
        else if(/(\+92|03)\d{8,}/.test(l.replace(/[\s-]/g,"")))o.phone=l;
        else o.address=(o.address?o.address+" ":"")+l;
      }
    });
    return o;
  }).filter(function(o){return o.name||o.phone||o.address||o.cod});
}
function barcodeDataURL(value){
  var c=document.createElement("canvas");
  try{JsBarcode(c,String(value||"000000"),{format:"CODE128",displayValue:true,fontSize:18,height:56,margin:5});return c.toDataURL("image/png")}catch(e){return null}
}
function qrDataURL(value){
  return new Promise(function(resolve){
    var d=document.createElement("div");
    try{new QRCode(d,{text:String(value||""),width:140,height:140,correctLevel:QRCode.CorrectLevel.M});
      setTimeout(function(){var img=d.querySelector("img"),cv=d.querySelector("canvas");
        if(cv)resolve(cv.toDataURL("image/png"));else if(img)resolve(img.src);else resolve(null)},60);
    }catch(e){resolve(null)}
  });
}
function drawLabel(doc,x,y,w,h,o,p,bc,qr){
  doc.setDrawColor(0);doc.setLineWidth(0.4);doc.rect(x,y,w,h);
  var cx=x+4,cy=y+6;
  cy+=S.pdfText(doc,(p.shopName||"Shop").slice(0,34),cx,cy,w-8,11,true,1)+0.6;
  var from=[p.shopPhone,p.shopCity].filter(Boolean).join(" · ");
  if(from){cy+=S.pdfText(doc,from.slice(0,44),cx,cy,w-8,8,false,1)+0.4}
  doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text("TO:",cx,cy);cy+=4.6;
  cy+=S.pdfText(doc,(o.name||"—").slice(0,30),cx,cy,w-8,11,true,1)+0.6;
  cy+=S.pdfText(doc,(o.address||"")+(o.city?" — "+o.city:""),cx,cy,w-8,9,false,3)+1;
  if(o.phone){cy+=S.pdfText(doc,o.phone,cx,cy,w-8,11,true,1)+0.8}
  var cod=V.parseMoney(o.cod,"COD",{allowEmpty:true});
  if(cod.ok&&!cod.empty){doc.setFont("helvetica","bold");doc.setFontSize(15);doc.text("COD: Rs "+cod.value.toLocaleString("en-PK"),cx,cy);cy+=6}
  if(bc){try{doc.addImage(bc,"PNG",cx,Math.min(cy,y+h-20),Math.min(w-8,62),16)}catch(e){}}
  if(qr){try{doc.addImage(qr,"PNG",x+w-24,y+h-24,20,20)}catch(e){}}
  doc.setFont("helvetica","normal");doc.setFontSize(6.5);
  doc.text("Label only — courier booking seller khud karega.",cx,y+h-2.5);
}
async function buildPDF(mode){
  if(mode!=="test"){
    if(!orders.length){S.setStatus($("status"),"Pehle orders add karein (paste ya Excel).",true);return}
    var v=V.validateLabelOrders(orders);
    if(!v.ok){
      renderOrders();
      S.setStatus($("status"),"PDF nahi bana — pehle ye ghaltiyan theek karein: "+v.errors[0]+(v.errors.length>1?" (aur "+S.plural(v.errors.length-1,"ghalti","ghaltiyan")+" neeche laal rows mein "+(v.errors.length-1===1?"hai":"hain")+")":""),true);
      return;
    }
  }
  var p=S.loadProfile(),useQR=$("qrToggle").checked;
  var jsPDF=window.jspdf.jsPDF,doc;
  var bcs=[],qrs=[];
  for(var i=0;i<orders.length;i++){bcs.push(barcodeDataURL(orders[i].awb||orders[i].phone||("ORD-"+(i+1))));qrs.push(useQR?await qrDataURL(orders[i].awb||orders[i].phone||""):null)}
  if(mode==="4x6"){
    doc=new jsPDF({unit:"mm",format:[101.6,152.4],compress:true});
    orders.forEach(function(o,i){if(i>0)doc.addPage([101.6,152.4]);drawLabel(doc,3,3,95.6,146.4,o,p,bcs[i],qrs[i])});
    doc.save("shipping-labels-4x6.pdf");
  }else if(mode==="a4"){
    doc=new jsPDF({unit:"mm",format:"a4",compress:true});
    var pos=[[5,5],[107.5,5],[5,148.5],[107.5,148.5]];
    orders.forEach(function(o,i){var k=i%4;if(i>0&&k===0)doc.addPage();drawLabel(doc,pos[k][0],pos[k][1],97.5,140,o,p,bcs[i],qrs[i])});
    doc.save("shipping-labels-a4.pdf");
  }else if(mode==="test"){
    doc=new jsPDF({unit:"mm",format:"a4",compress:true});
    doc.setFont("helvetica","bold");doc.setFontSize(14);doc.text("Alignment Test Page — Print at 100% (Actual Size)",15,18);
    doc.setFont("helvetica","normal");doc.setFontSize(10);
    doc.text(["1. Print dialog mein scale = 100% / Actual Size rakhein, 'Fit to page' OFF karein.",
    "2. Neeche wala box scale se naapein — bilkul 100mm × 100mm hona chahiye.",
    "3. Agar chhota/bara hai to printer settings theek karke dobara test karein."],15,28);
    doc.setLineWidth(0.6);doc.rect(15,50,100,100);
    doc.setFontSize(9);doc.text("100mm",55,148);doc.text("100mm",118,102);
    doc.save("label-alignment-test.pdf");
  }
  S.setStatus($("status"),"PDF tayyar hai — download ho gaya hoga. Print hamesha 100% par karein.",false);
}
function labelPreviewHTML(o){
  var p=S.loadProfile();
  var cod=V.parseMoney(o.cod,"COD",{allowEmpty:true});
  var bc=barcodeDataURL(o.awb||o.phone||"ORD-1");
  var h='<div class="previewwrap"><div><p class="previewcap">Pehla label aisa dikhega (preview — PDF bhi yehi hoga):</p>';
  h+='<div class="labelmock"><div class="lm-shop">'+S.esc(p.shopName||"Shop")+'</div>';
  var from=[p.shopPhone,p.shopCity].filter(Boolean).join(" · ");
  if(from)h+='<div class="lm-from">'+S.esc(from)+'</div>';
  h+='<div class="lm-to">TO:</div><div class="lm-name">'+S.esc(o.name||"—")+'</div>';
  h+='<div class="lm-addr">'+S.esc((o.address||"")+(o.city?" — "+o.city:""))+'</div>';
  if(o.phone)h+='<div class="lm-phone">'+S.esc(o.phone)+'</div>';
  if(cod.ok&&!cod.empty)h+='<div><span class="lm-cod">COD: Rs '+cod.value.toLocaleString("en-PK")+'</span></div>';
  if(bc)h+='<div class="lm-bc"><img alt="Barcode preview" src="'+bc+'"></div>';
  h+='<div class="lm-note">Label only — courier booking seller khud karega.</div></div></div></div>';
  return h;
}
function renderOrders(){
  $("count").textContent=S.plural(orders.length,"order","orders");
  if(!orders.length){$("preview").innerHTML='<div class="empty">Abhi koi order nahi — paste karein, sample bharein, ya Excel/CSV file dein. Yahan label ka preview dikhega.</div>';return null}
  var v=V.validateLabelOrders(orders);
  var html=S.errBoxHTML(v.errors,"Ye ghaltiyan theek karein, phir PDF banega:");
  html+=labelPreviewHTML(orders[0]);
  html+='<table class="rtable"><tr><th>Name</th><th>Phone</th><th>Address</th><th>City</th><th>COD</th><th>AWB/Order</th></tr>';
  orders.slice(0,30).forEach(function(o,i){
    var bad=v.badCells[i]||{};
    function td(field,label,val){return '<td data-l="'+label+'"'+(bad[field]?' class="badcell"':"")+">"+S.esc(val)+"</td>"}
    html+='<tr'+(v.rowErrors[i]?' class="badrow"':"")+">"+td("name","Name",o.name)+td("phone","Phone",o.phone)+td("address","Address",o.address)+td("city","City",o.city)+td("cod","COD",o.cod)+td("awb","AWB",o.awb)+"</tr>";
  });
  if(orders.length>30)html+="<tr><td colspan='6'>… aur "+S.plural(orders.length-30,"order","orders")+" (sab PDF mein jayenge)</td></tr>";
  $("preview").innerHTML=html+"</table>";
  return v;
}
function reportLoaded(source){
  var v=renderOrders();
  if(!orders.length){S.setStatus($("status"),source+" se koi order nahi mila — format check karein (Name, Phone, Address, City, COD).",true);return}
  if(v&&!v.ok)S.setStatus($("status"),S.plural(orders.length,"order","orders")+" "+source+" se "+(orders.length===1?"mila":"milay")+", lekin "+S.plural(v.errors.length,"ghalti hai","ghaltiyan hain")+" — neeche laal rows theek karein, PDF tab banega.",true);
  else S.setStatus($("status"),S.plural(orders.length,"order","orders")+" "+source+" se "+(orders.length===1?"mila":"milay")+". Preview check karke PDF banayein.",false);
}
function init(){
  if(!$("pasteBtn"))return;
  $("profileBox").innerHTML=S.profileSummaryHTML();
  $("pasteBtn").addEventListener("click",function(){
    var parsed=parsePasted($("pasteText").value);
    if(!parsed.length){S.setStatus($("status"),"Paste mein koi order samajh nahi aaya — format check karein (Name:, Phone:, Address:, City:, COD:). Purane orders waisay hi hain.",true);return}
    orders=parsed;reportLoaded("paste");
  });
  $("sheetFile").addEventListener("change",function(){
    var f=$("sheetFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,headers,err){
      $("sheetFile").value="";
      if(err||!items){S.setStatus($("status"),err?err.message:"File parhi nahi gayi. Purane orders waisay hi hain.",true);return}
      var known=(headers||[]).some(function(h){return ["name","customer","customer name","buyer","receiver","phone","mobile","contact","number","whatsapp"].indexOf(h)>=0});
      var mapped=items.map(normOrder).filter(function(o){return o.name||o.phone||o.address||o.cod});
      if(!known||!mapped.length){
        S.setStatus($("status"),"“"+f.name+"” se koi order nahi mila — columns check karein (name, phone, address, city, cod, awb). Purane orders waisay hi hain.",true);
        return;
      }
      orders=mapped;reportLoaded("file");
    })});
  $("sampleBtn").addEventListener("click",function(){
    $("pasteText").value="Name: Ali Raza\nPhone: 03001234567\nAddress: House 12, Street 4, Gulberg\nCity: Lahore\nCOD: 2500\nOrder: ORD-1001\n\nName: Sara Khan\nPhone: 03219876543\nAddress: Flat 5B, Clifton Block 2\nCity: Karachi\nCOD: 1800\nOrder: ORD-1002";
    $("pasteBtn").click();
  });
  var tpl=$("templateBtn");
  if(tpl)tpl.addEventListener("click",function(){
    S.downloadBlob(new Blob(["name,phone,address,city,cod,awb\nAli Raza,03001234567,\"House 12, Street 4, Gulberg\",Lahore,2500,ORD-1001\n"],{type:"text/csv"}),"shipping-labels-template.csv");
    S.setStatus($("status"),"Template download ho gaya — Excel mein khol kar orders bhar lein, phir wohi file yahan dein.",false);
  });
  $("pdf4x6").addEventListener("click",function(){buildPDF("4x6")});
  $("pdfA4").addEventListener("click",function(){buildPDF("a4")});
  $("pdfTest").addEventListener("click",function(){buildPDF("test")});
  renderOrders();
}
document.addEventListener("DOMContentLoaded",init);
})();
