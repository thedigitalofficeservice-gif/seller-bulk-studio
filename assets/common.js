/* Seller Bulk Studio — common helpers. No network calls in tool logic. */
(function(){
"use strict";
var KEY="sbs_profile_v1";
function loadProfile(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}}
function saveProfile(p){try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){}}
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fmtKB(n){if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(2)+" MB"}
function downloadBlob(blob,name){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},800)}
/* Minimal CSV parser (quotes, commas, newlines). Returns array of arrays. */
function parseCSV(text){
  var rows=[],row=[],cur="",q=false,i,c;
  text=String(text||"").replace(/\r\n/g,"\n").replace(/\r/g,"\n");
  for(i=0;i<text.length;i++){c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
    else if(c==='"')q=true;
    else if(c===","){row.push(cur);cur=""}
    else if(c==="\n"){row.push(cur);rows.push(row);row=[];cur=""}
    else cur+=c;
  }
  if(cur.length||row.length){row.push(cur);rows.push(row)}
  return rows.filter(function(r){return r.some(function(x){return String(x).trim()!==""})});
}
function rowsToObjects(rows){
  if(!rows.length)return{headers:[],items:[]};
  var headers=rows[0].map(function(h){return String(h||"").trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ")});
  var items=rows.slice(1).map(function(r){var o={};headers.forEach(function(h,idx){o[h]=String(r[idx]==null?"":r[idx]).trim()});return o});
  return{headers:headers,items:items};
}
/* Read Excel/CSV file via SheetJS if present, else CSV text. cb(items, headers) */
function readSheetFile(file,cb){
  var name=(file.name||"").toLowerCase();
  if((name.endsWith(".xlsx")||name.endsWith(".xls"))&&window.XLSX){
    var fr=new FileReader();
    fr.onload=function(){try{var wb=XLSX.read(fr.result,{type:"array"});var ws=wb.Sheets[wb.SheetNames[0]];var rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""});var o=rowsToObjects(rows);cb(o.items,o.headers)}catch(e){cb(null,null,e)}};
    fr.readAsArrayBuffer(file);
  }else{
    var fr2=new FileReader();
    fr2.onload=function(){var o=rowsToObjects(parseCSV(fr2.result));cb(o.items,o.headers)};
    fr2.readAsText(file);
  }
}
function pick(o,keys){for(var i=0;i<keys.length;i++){if(o[keys[i]]!=null&&String(o[keys[i]]).trim()!=="")return String(o[keys[i]]).trim()}return""}
function safeName(s,fallback){var v=String(s||"").trim().replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").slice(0,60);return v||fallback}
function fillProfileForm(){
  var p=loadProfile();
  ["shopName","shopPhone","shopCity","shopAddress","logoText","courier","paper"].forEach(function(k){var el=$(k);if(el&&p[k]!=null)el.value=p[k]});
  return p;
}
function readProfileForm(){
  var p={};
  ["shopName","shopPhone","shopCity","shopAddress","logoText","courier","paper"].forEach(function(k){var el=$(k);if(el)p[k]=el.value.trim()});
  saveProfile(p);return p;
}
function profileSummaryHTML(){
  var p=loadProfile();
  if(!p.shopName)return '<p class="mut">Shop profile abhi khaali hai. <a href="index.html#profile">Pehle profile bhar lein</a> — labels, tags aur invoice par yehi naam aayega.</p>';
  return '<p><strong>'+esc(p.shopName)+'</strong>'+(p.shopPhone?' · '+esc(p.shopPhone):'')+(p.shopCity?' · '+esc(p.shopCity):'')+' <a href="index.html#profile">(profile badlein)</a></p>';
}
/* Urdu/Arabic-script PDF text: jsPDF built-in fonts are Latin-only, so Urdu lines are
   drawn on a canvas (browser shapes them correctly) and embedded as an image. */
function hasUrdu(s){return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(s||""))}
function textImage(text,wMM,pt,bold,maxLines){
  try{
    var pxPerMM=5,fontPx=Math.max(10,pt*0.3528*pxPerMM),W=Math.round(wMM*pxPerMM);
    var c=document.createElement("canvas");c.width=W;c.height=10;
    var ctx=c.getContext("2d");
    var font=(bold?"700 ":"400 ")+fontPx+'px "Noto Nastaliq Urdu","Noto Naskh Arabic","Geeza Pro","Traditional Arabic",serif';
    ctx.font=font;
    var words=String(text||"").split(/\s+/).filter(Boolean),lines=[],cur="";
    words.forEach(function(wd){
      var t=cur?cur+" "+wd:wd;
      if(ctx.measureText(t).width<=W-8||!cur)cur=t;else{lines.push(cur);cur=wd}
    });
    if(cur)lines.push(cur);
    lines=lines.slice(0,maxLines||3);
    if(!lines.length)return null;
    var lineH=fontPx*1.9;
    c.height=Math.ceil(lineH*lines.length+fontPx*0.3);
    ctx=c.getContext("2d");ctx.font=font;ctx.fillStyle="#000";
    ctx.direction="rtl";ctx.textAlign="right";ctx.textBaseline="middle";
    lines.forEach(function(l,i){ctx.fillText(l,W-4,lineH*i+lineH*0.55)});
    return{url:c.toDataURL("image/png"),hMM:c.height/pxPerMM};
  }catch(e){return null}
}
/* Draw text at baseline y; returns mm advance. Latin → helvetica, Urdu → canvas image. */
function pdfText(doc,text,x,y,wMM,pt,bold,maxLines){
  text=String(text==null?"":text);
  if(hasUrdu(text)){
    var img=textImage(text,wMM,pt,bold,maxLines||3);
    if(img){try{doc.addImage(img.url,"PNG",x,y-pt*0.30,wMM,img.hMM);return img.hMM+pt*0.12}catch(e){}}
  }
  doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(pt);
  var lines=doc.splitTextToSize(text,wMM).slice(0,maxLines||99);
  doc.text(lines,x,y);
  return lines.length*pt*0.45;
}
/* Styled file pickers: show chosen file name next to the button. */
document.addEventListener("DOMContentLoaded",function(){
  document.querySelectorAll(".filepick input[type=file]").forEach(function(inp){
    inp.addEventListener("change",function(){
      var lab=inp.closest(".filepick"),nm=lab?lab.querySelector(".fpname"):null;
      if(nm)nm.textContent=inp.files&&inp.files.length?inp.files[0].name:"Koi file nahi chuni";
    });
  });
});
window.SBS={loadProfile:loadProfile,saveProfile:saveProfile,$:$,esc:esc,fmtKB:fmtKB,downloadBlob:downloadBlob,parseCSV:parseCSV,rowsToObjects:rowsToObjects,readSheetFile:readSheetFile,pick:pick,safeName:safeName,fillProfileForm:fillProfileForm,readProfileForm:readProfileForm,profileSummaryHTML:profileSummaryHTML,hasUrdu:hasUrdu,pdfText:pdfText};
})();
