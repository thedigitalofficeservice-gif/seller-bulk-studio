/* Barcode / QR Generator — bulk list → A4 sheet PDF. */
(function(){
"use strict";var S=window.SBS,$=S.$;
function bcURL(v){var c=document.createElement("canvas");try{JsBarcode(c,String(v),{format:"CODE128",displayValue:true,fontSize:20,height:60,margin:6});return c.toDataURL("image/png")}catch(e){return null}}
function qrURL(v){return new Promise(function(res){var d=document.createElement("div");try{new QRCode(d,{text:String(v),width:200,height:200,correctLevel:QRCode.CorrectLevel.M});setTimeout(function(){var cv=d.querySelector("canvas"),im=d.querySelector("img");res(cv?cv.toDataURL("image/png"):(im?im.src:null))},60)}catch(e){res(null)}})}
async function build(){
  var lines=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean);
  if(!lines.length){$("status").textContent="Pehle codes likhein (ek line = ek code).";return}
  var mode=$("mode").value,jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4"});
  doc.setFont("helvetica","bold");doc.setFontSize(13);doc.text(mode==="qr"?"QR Codes":"Barcodes (Code 128)",12,14);
  var x=12,y=20;
  for(var i=0;i<lines.length;i++){
    var img=mode==="qr"?await qrURL(lines[i]):bcURL(lines[i]);
    var w=mode==="qr"?38:60,h=mode==="qr"?38:24;
    if(x+w>198){x=12;y+=h+10}
    if(y+h>285){doc.addPage();x=12;y=16}
    if(img)try{doc.addImage(img,"PNG",x,y,w,h)}catch(e){}
    doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text(lines[i].slice(0,30),x,y+h+4);
    x+=w+8;
  }
  doc.save(mode==="qr"?"qr-codes.pdf":"barcodes.pdf");
  $("status").textContent=lines.length+" codes ki sheet tayyar hai.";
}
function previewOne(){
  var v=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean)[0];
  if(!v)return;
  if($("mode").value==="qr"){qrURL(v).then(function(u){$("preview").innerHTML=u?'<img alt="QR preview" style="width:160px" src="'+u+'">':"QR nahi bana"})}
  else{var u=bcURL(v);$("preview").innerHTML=u?'<img alt="Barcode preview" style="max-width:320px" src="'+u+'">':"Barcode nahi bana"}
}
function init(){if(!$("buildBtn"))return;
  $("buildBtn").addEventListener("click",build);
  $("previewBtn").addEventListener("click",previewOne);
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value="SKU-001\nSKU-002\nSKU-003\n03001234567";previewOne()})}
document.addEventListener("DOMContentLoaded",init);
})();
