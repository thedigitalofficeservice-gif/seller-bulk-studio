/* Shipping Labels — paste text or Excel/CSV → 4×6 + A4 PDFs. Labels only, NO courier booking. */
(function(){
"use strict";
var S=window.SBS,$=S.$;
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
  }).filter(function(o){return o.name||o.phone||o.address});
}
function barcodeDataURL(value){
  var c=document.createElement("canvas");
  try{JsBarcode(c,String(value||"000000"),{format:"CODE128",displayValue:true,fontSize:22,height:70,margin:6});return c.toDataURL("image/png")}catch(e){return null}
}
function qrDataURL(value){
  return new Promise(function(resolve){
    var d=document.createElement("div");
    try{new QRCode(d,{text:String(value||""),width:180,height:180,correctLevel:QRCode.CorrectLevel.M});
      setTimeout(function(){var img=d.querySelector("img"),cv=d.querySelector("canvas");
        if(cv)resolve(cv.toDataURL("image/png"));else if(img)resolve(img.src);else resolve(null)},60);
    }catch(e){resolve(null)}
  });
}
function drawLabel(doc,x,y,w,h,o,p,bc,qr){
  doc.setDrawColor(0);doc.setLineWidth(0.4);doc.rect(x,y,w,h);
  var cx=x+4,cy=y+6;
  doc.setFont("helvetica","bold");doc.setFontSize(11);
  doc.text((p.shopName||"Shop").slice(0,34),cx,cy);cy+=4.2;
  doc.setFont("helvetica","normal");doc.setFontSize(8);
  var from=[p.shopPhone,p.shopCity].filter(Boolean).join(" · ");
  if(from){doc.text(from.slice(0,44),cx,cy);cy+=4}
  doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text("TO:",cx,cy);cy+=4.6;
  doc.setFontSize(11);doc.text((o.name||"—").slice(0,30),cx,cy);cy+=4.6;
  doc.setFont("helvetica","normal");doc.setFontSize(9);
  var addr=doc.splitTextToSize((o.address||"")+(o.city?" — "+o.city:""),w-8);
  doc.text(addr.slice(0,3),cx,cy);cy+=4.2*addr.slice(0,3).length+1;
  if(o.phone){doc.setFont("helvetica","bold");doc.setFontSize(11);doc.text(o.phone,cx,cy);cy+=5}
  if(o.cod){doc.setFont("helvetica","bold");doc.setFontSize(15);doc.text("COD: Rs "+String(o.cod).replace(/[^0-9.]/g,""),cx,cy);cy+=6}
  if(bc){try{doc.addImage(bc,"PNG",cx,Math.min(cy,y+h-20),Math.min(w-8,62),16)}catch(e){}}
  if(qr){try{doc.addImage(qr,"PNG",x+w-24,y+h-24,20,20)}catch(e){}}
  doc.setFont("helvetica","normal");doc.setFontSize(6.5);
  doc.text("Label only — courier booking seller khud karega.",cx,y+h-2.5);
}
async function buildPDF(mode){
  if(!orders.length){$("status").textContent="Pehle orders add karein (paste ya Excel).";return}
  var p=S.loadProfile(),useQR=$("qrToggle").checked;
  var jsPDF=window.jspdf.jsPDF,doc;
  var bcs=[],qrs=[];
  for(var i=0;i<orders.length;i++){bcs.push(barcodeDataURL(orders[i].awb||orders[i].phone||("ORD-"+(i+1))));qrs.push(useQR?await qrDataURL(orders[i].awb||orders[i].phone||""):null)}
  if(mode==="4x6"){
    doc=new jsPDF({unit:"mm",format:[101.6,152.4]});
    orders.forEach(function(o,i){if(i>0)doc.addPage([101.6,152.4]);drawLabel(doc,3,3,95.6,146.4,o,p,bcs[i],qrs[i])});
    doc.save("shipping-labels-4x6.pdf");
  }else if(mode==="a4"){
    doc=new jsPDF({unit:"mm",format:"a4"});
    var pos=[[5,5],[107.5,5],[5,148.5],[107.5,148.5]];
    orders.forEach(function(o,i){var k=i%4;if(i>0&&k===0)doc.addPage();drawLabel(doc,pos[k][0],pos[k][1],97.5,140,o,p,bcs[i],qrs[i])});
    doc.save("shipping-labels-a4.pdf");
  }else if(mode==="test"){
    doc=new jsPDF({unit:"mm",format:"a4"});
    doc.setFont("helvetica","bold");doc.setFontSize(14);doc.text("Alignment Test Page — Print at 100% (Actual Size)",15,18);
    doc.setFont("helvetica","normal");doc.setFontSize(10);
    doc.text(["1. Print dialog mein scale = 100% / Actual Size rakhein, 'Fit to page' OFF karein.",
    "2. Neeche wala box scale se naapein — bilkul 100mm × 100mm hona chahiye.",
    "3. Agar chhota/bara hai to printer settings theek karke dobara test karein."],15,28);
    doc.setLineWidth(0.6);doc.rect(15,50,100,100);
    doc.setFontSize(9);doc.text("100mm",55,148);doc.text("100mm",118,102);
    doc.save("label-alignment-test.pdf");
  }
  $("status").textContent="PDF tayyar hai — download ho gaya hoga. Print hamesha 100% par karein.";
}
function renderOrders(){
  $("count").textContent=orders.length+" orders";
  var html="<table><tr><th>Name</th><th>Phone</th><th>Address</th><th>City</th><th>COD</th><th>AWB/Order</th></tr>";
  orders.slice(0,30).forEach(function(o){html+="<tr><td>"+S.esc(o.name)+"</td><td>"+S.esc(o.phone)+"</td><td>"+S.esc(o.address)+"</td><td>"+S.esc(o.city)+"</td><td>"+S.esc(o.cod)+"</td><td>"+S.esc(o.awb)+"</td></tr>"});
  if(orders.length>30)html+="<tr><td colspan='6'>… aur "+(orders.length-30)+" orders (sab PDF mein jayenge)</td></tr>";
  $("preview").innerHTML=html+"</table>";
}
function init(){
  if(!$("pasteBtn"))return;
  $("profileBox").innerHTML=S.profileSummaryHTML();
  $("pasteBtn").addEventListener("click",function(){orders=parsePasted($("pasteText").value);renderOrders();$("status").textContent=orders.length+" orders paste se milay."});
  $("sheetFile").addEventListener("change",function(){var f=$("sheetFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,headers,err){if(err||!items){$("status").textContent="File parhi nahi gayi.";return}orders=items.map(normOrder).filter(function(o){return o.name||o.phone||o.address});renderOrders();$("status").textContent=orders.length+" orders file se milay."})});
  $("sampleBtn").addEventListener("click",function(){
    $("pasteText").value="Name: Ali Raza\nPhone: 03001234567\nAddress: House 12, Street 4, Gulberg\nCity: Lahore\nCOD: 2500\nOrder: ORD-1001\n\nName: Sara Khan\nPhone: 03219876543\nAddress: Flat 5B, Clifton Block 2\nCity: Karachi\nCOD: 1800\nOrder: ORD-1002";
    $("pasteBtn").click();
  });
  $("pdf4x6").addEventListener("click",function(){buildPDF("4x6")});
  $("pdfA4").addEventListener("click",function(){buildPDF("a4")});
  $("pdfTest").addEventListener("click",function(){buildPDF("test")});
  renderOrders();
}
document.addEventListener("DOMContentLoaded",init);
})();
