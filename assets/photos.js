/* Bulk Photos — 100% on-device. No fetch/XHR in processing. */
(function(){
"use strict";
var S=window.SBS,$=S.$;
var files=[],skuList=[],cancelled=false,running=false;
var PRESETS={
  daraz:{w:1200,h:1200,minKB:100,maxKB:1024,pad:"#ffffff",label:"Daraz 1:1 — 1200×1200 JPEG, ~100KB–1MB"},
  whatsapp:{w:1080,h:1080,minKB:0,maxKB:1024,pad:"#ffffff",label:"WhatsApp catalogue — 1080×1080 JPEG"},
  custom:{w:1200,h:1200,minKB:0,maxKB:500,pad:"#ffffff",label:"Custom"}
};
function preset(){return PRESETS[$("preset").value]||PRESETS.daraz}
var PRESET_NOTES={
  daraz:'<strong>Daraz preset source:</strong> BatchSet Daraz guide (updated Sep 2026, Daraz University guidelines ki reading: 1:1, white background, JPEG/PNG; 1024px+ aur ~100KB–1MB recommended). Kuch sources max 3MB / 5MB kehte hain — sources disagree karte hain. <strong>Upload se pehle Seller Center mein current rules check karein.</strong> Safed background ke liye photo ko white par pad kiya jata hai (crop nahi, product kata nahi jata).',
  whatsapp:'<strong>WhatsApp preset source:</strong> WhatsApp catalogue ke liye square 1080×1080 JPEG preset (checked 2026-12-05, competitor preset pages ki reading). WhatsApp ke rules badal sakte hain — <strong>catalogue upload se pehle current limits check kar lein.</strong> Photo white background par pad hoti hai (crop nahi).',
  custom:'<strong>Custom size:</strong> apni width, height aur KB band khud likhein. Width/height 0 se zyada hon, aur Min KB, Max KB se zyada na ho (0 = koi limit nahi).'
};
function syncPresetNote(){var n=$("presetNote");if(n)n.innerHTML=PRESET_NOTES[$("preset").value]||PRESET_NOTES.daraz}
function syncPresetUI(){var p=preset();$("cw").value=p.w;$("ch").value=p.h;$("minKB").value=p.minKB;$("maxKB").value=p.maxKB;syncPresetNote();validateCustom(false)}
/* Custom values validation: width/height > 0, minKB <= maxKB (0 = no limit). */
function validateCustom(showMsg){
  var errs=[];
  function num(id,label,min,max){
    var el=$(id),raw=el.value.trim(),v=Number(raw);
    var bad=raw===""||!/^\d+$/.test(raw)||v<min||v>max;
    el.classList.toggle("invalid",bad);
    if(bad)errs.push(label+" theek likhein ("+min+"–"+max+") — \u201C"+raw+"\u201D theek nahi.");
    return bad?NaN:v;
  }
  var W=num("cw","Width",1,10000),H=num("ch","Height",1,10000);
  var minKB=num("minKB","Min KB",0,10240),maxKB=num("maxKB","Max KB",0,10240);
  if(!isNaN(minKB)&&!isNaN(maxKB)&&maxKB>0&&minKB>maxKB){
    errs.push("Min KB ("+minKB+") Max KB ("+maxKB+") se zyada hai — Min KB chhota ya Max KB bara karein.");
    $("minKB").classList.add("invalid");$("maxKB").classList.add("invalid");
  }
  if(showMsg&&errs.length)S.setStatus($("status"),"Process nahi hua — "+errs[0],true);
  return{ok:errs.length===0,errors:errs,W:W,H:H,minKB:minKB,maxKB:maxKB};
}
function addFiles(list){
  var rejected=[],added=0;
  for(var i=0;i<list.length;i++){var f=list[i];
    if(/^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name)){files.push(f);added++}
    else rejected.push(f.name);
  }
  var capped=false;
  if(files.length>500){files=files.slice(0,500);capped=true}
  renderList();skuWarn();
  if(rejected.length){
    S.setStatus($("status"),"Ye file(s) photo nahi hain, nahi li gayi: "+rejected.slice(0,4).join(", ")+(rejected.length>4?" (aur "+(rejected.length-4)+")":"")+" — sirf JPG, PNG, WebP ya HEIC photos dein."+(added?" "+S.plural(added,"photo","photos")+" add ho gayi.":""),true);
  }else if(capped){
    S.setStatus($("status"),"500 files ki limit hai — pehli 500 le li gayi hain.",true);
  }else if(added){
    S.setStatus($("status"),S.plural(files.length,"photo","photos")+" selected. Preset check karke Process karein.",false);
  }
}
var thumbURLs=[];
function renderList(){
  $("count").textContent=S.plural(files.length,"photo","photos")+" selected";
  $("runBtn").disabled=!files.length||running;
  var box=$("thumbs");if(!box)return;
  thumbURLs.forEach(function(u){URL.revokeObjectURL(u)});thumbURLs=[];
  if(!files.length){box.innerHTML='<div class="empty">Abhi koi photo nahi — upar drop karein, yahan preview dikhega.</div>';return}
  var show=Math.min(files.length,60),html="";
  for(var i=0;i<show;i++){
    var url="";try{url=URL.createObjectURL(files[i]);thumbURLs.push(url)}catch(e){}
    html+='<figure class="thumb" id="thumb-'+i+'">'+(url?'<img alt="" src="'+url+'" onerror="this.style.display=\'none\'">':"")+
      '<figcaption>'+S.esc(files[i].name)+'</figcaption><span class="tstat">waiting</span></figure>';
  }
  if(files.length>show)html+='<div class="empty">+ '+S.plural(files.length-show,"aur photo","aur photos")+' (preview sirf pehli '+show+' ka hai, process sab hongi)</div>';
  box.innerHTML=html;
}
function setThumb(i,text,cls){var t=$("thumb-"+i);if(!t)return;var b=t.querySelector(".tstat");if(b){b.textContent=text;b.className="tstat "+(cls||"")}}
function loadImage(file){
  return new Promise(function(resolve,reject){
    var finish=function(blob){
      var url=URL.createObjectURL(blob),img=new Image();
      img.onload=function(){resolve({img:img,url:url})};
      img.onerror=function(){URL.revokeObjectURL(url);reject(new Error("Image khul nahi saki"))};
      img.src=url;
    };
    if(/\.(heic|heif)$/i.test(file.name)&&window.heic2any){
      heic2any({blob:file,toType:"image/jpeg",quality:0.92}).then(function(out){finish(Array.isArray(out)?out[0]:out)}).catch(reject);
    }else finish(file);
  });
}
function drawPadded(img,W,H,pad,watermark){
  var c=document.createElement("canvas");c.width=W;c.height=H;
  var x=c.getContext("2d");x.fillStyle=pad;x.fillRect(0,0,W,H);
  var scale=Math.min(W/img.naturalWidth,H/img.naturalHeight);
  var dw=Math.round(img.naturalWidth*scale),dh=Math.round(img.naturalHeight*scale);
  x.drawImage(img,Math.round((W-dw)/2),Math.round((H-dh)/2),dw,dh);
  if(watermark){
    x.save();x.globalAlpha=0.55;x.fillStyle="#000";x.font="bold "+Math.max(18,Math.round(W/22))+"px Arial";x.textAlign="right";
    x.fillText(watermark,W-16,H-16);x.restore();
  }
  return c;
}
function canvasToBlob(c,q){return new Promise(function(res){c.toBlob(function(b){res(b)},"image/jpeg",q)})}
/* Encode JPEG into [minKB,maxKB] band when possible. Quality goes up to 0.98;
   a very flat/simple photo may still stay under minKB — that is reported
   honestly (belowMin), never marked OK and never padded with fake bytes. */
function encodeInBand(canvas,minKB,maxKB){
  return new Promise(function(resolve){
    var tried=[];
    function finish(){
      var inBand=tried.filter(function(t){return (minKB<=0||t.kb>=minKB)&&(maxKB<=0||t.kb<=maxKB)});
      var pick;
      if(inBand.length){var target=minKB>0?minKB*1.25:(maxKB>0?maxKB*0.7:0);
        pick=inBand.reduce(function(a,b){return Math.abs(b.kb-target)<Math.abs(a.kb-target)?b:a});}
      else if(minKB>0&&tried.every(function(t){return t.kb<minKB})){
        pick=tried.reduce(function(a,b){return b.kb>a.kb?b:a});}
      else{pick=tried.reduce(function(a,b){return b.kb<a.kb?b:a});}
      resolve({blob:pick.blob,kb:pick.kb,
        belowMin:minKB>0&&pick.kb<minKB,
        aboveMax:maxKB>0&&pick.kb>maxKB});
    }
    function attempt(q){
      canvasToBlob(canvas,q).then(function(b){
        if(!b){if(tried.length)finish();else resolve(null);return}
        tried.push({blob:b,kb:b.size/1024,q:q});
        var kb=b.size/1024;
        if(kb>=minKB&&(maxKB<=0||kb<=maxKB)&&kb<=Math.max(minKB*1.6,60)){finish();return}
        if(tried.length>=9){finish();return}
        var next;
        if(maxKB>0&&kb>maxKB)next=q*0.82;
        else if(kb<minKB)next=q+(0.98-q)*0.55;
        else{finish();return}
        if(Math.abs(next-q)<0.01){finish();return}
        attempt(Math.min(0.98,Math.max(0.3,next)));
      });
    }
    if(maxKB<=0&&minKB<=0){canvasToBlob(canvas,0.9).then(function(b){resolve(b?{blob:b,kb:b.size/1024,belowMin:false,aboveMax:false}:null)});return}
    attempt(0.88);
  });
}
function outName(idx,file){
  var sku=skuList[idx];
  if(sku)return S.safeName(sku,"SKU-"+(idx+1))+".jpg";
  var base=file.name.replace(/\.[^.]+$/,"");
  return S.safeName(base,"photo-"+(idx+1))+".jpg";
}
async function run(){
  if(running||!files.length)return;
  var cv=validateCustom(true);
  if(!cv.ok)return;
  running=true;cancelled=false;renderList();
  $("cancelBtn").disabled=false;$("dlBtn").disabled=true;window._sbsZip=null;
  var W=cv.W,H=cv.H,minKB=cv.minKB,maxKB=cv.maxKB;
  var wm=$("wmOn").checked?($("wmText").value.trim()||S.loadProfile().shopName||""):"";
  var zip=new JSZip(),report=[],done=0;
  var bar=$("bar");bar.max=files.length;bar.value=0;
  for(var i=0;i<files.length;i++){
    if(cancelled)break;
    var f=files[i];
    try{
      var loaded=await loadImage(f);
      var canvas=drawPadded(loaded.img,W,H,"#ffffff",wm);
      var enc=await encodeInBand(canvas,minKB,maxKB);
      URL.revokeObjectURL(loaded.url);
      if(!enc||!enc.blob)throw new Error("Encode fail");
      var name=outName(i,f);
      zip.file(name,enc.blob);
      var st="OK",cls="ok";
      if(enc.belowMin){st="OK — min KB ("+minKB+") tak nahi gaya, photo bohat simple hai";cls="warn"}
      else if(enc.aboveMax){st="OK — max KB ("+maxKB+") se zyada hai, photo bohat detailed hai";cls="warn"}
      setThumb(i,cls==="ok"?"done ✓":"done — KB note",cls);
      report.push({file:f.name,out:name,old:f.size,nw:enc.blob.size,dim:W+"×"+H,status:st,cls:cls});
    }catch(e){
      setThumb(i,"fail","fail");
      report.push({file:f.name,out:"—",old:f.size,nw:0,dim:"—",status:"Fail: "+(e&&e.message?e.message:e),cls:"fail"});
    }
    done++;bar.value=done;
    S.setStatus($("status"),done+" / "+files.length+" ho gayi"+(cancelled?" (cancel ho raha hai…)":""),false);
    if(i%4===3)await new Promise(function(r){setTimeout(r,0)}); /* yield: tab freeze nahi hoga */
  }
  running=false;$("cancelBtn").disabled=true;$("runBtn").disabled=!files.length;
  renderReport(report);
  if(cancelled){S.setStatus($("status"),"Cancel ho gaya — "+S.plural(done,"photo","photos")+" process "+(done===1?"hui thi":"hui theen")+". ZIP nahi banaya.",true);return}
  S.setStatus($("status"),"ZIP ban raha hai…",false);
  var zipBlob=await zip.generateAsync({type:"blob"});
  window._sbsZip=zipBlob;
  $("dlBtn").disabled=false;
  S.setStatus($("status"),"Tayyar! "+S.plural(report.filter(function(r){return r.cls!=="fail"}).length,"photo","photos")+" ZIP mein "+(report.filter(function(r){return r.cls!=="fail"}).length===1?"hai":"hain")+" ("+S.fmtKB(zipBlob.size)+"). Download dabayein.",false);
}
function skuWarn(){
  var box=$("skuWarn");if(!box)return;
  if(!skuList.length||!files.length){box.innerHTML="";return}
  if(skuList.length<files.length){
    var left=files.slice(skuList.length);
    var names=left.slice(0,5).map(function(f){return f.name}).join(", ");
    box.innerHTML='<div class="warnbox" role="alert"><b>⚠ SKU kam hain:</b> SKU sirf '+skuList.length+' hain, photos '+files.length+' hain. Photo '+(skuList.length+1)+' se aage wali '+S.plural(left.length,"photo","photos")+' purane naam par '+(left.length===1?"rahegi":"rahengi")+': '+S.esc(names)+(left.length>5?" (aur "+(left.length-5)+")":"")+'. Zyada SKU dein ya yehi theek hai to Process karein.</div>';
  }else if(skuList.length>files.length){
    box.innerHTML='<div class="warnbox" role="alert"><b>⚠ SKU zyada hain:</b> SKU '+skuList.length+' hain, photos '+files.length+' hain — aakhri '+S.plural(skuList.length-files.length,"SKU","SKU")+' istemal nahi '+(skuList.length-files.length===1?"hoga":"hongay")+'.</div>';
  }else box.innerHTML="";
}
function invalidateZip(msg){
  if(!window._sbsZip)return;
  window._sbsZip=null;$("dlBtn").disabled=true;
  $("report").innerHTML='<div class="empty">Settings badal gayi hain — purana result hata diya hai. Dobara Process karein, phir naya ZIP download hoga.</div>';
  if(msg)S.setStatus($("status"),msg,true);
}
function renderReport(report){
  var html='<table class="rtable"><tr><th>Photo</th><th>Naya naam</th><th>Pehle</th><th>Ab</th><th>Size</th><th>Status</th></tr>';
  report.forEach(function(r){html+='<tr><td data-l="Photo">'+S.esc(r.file)+'</td><td data-l="Naya naam">'+S.esc(r.out)+'</td><td data-l="Pehle">'+S.fmtKB(r.old)+'</td><td data-l="Ab">'+(r.nw?S.fmtKB(r.nw):"—")+'</td><td data-l="Size">'+S.esc(r.dim)+'</td><td data-l="Status"><span class="stpill '+(r.cls||"ok")+'">'+S.esc(r.status)+"</span></td></tr>"});
  $("report").innerHTML=html+"</table>";
}
function init(){
  if(!$("drop"))return;
  var drop=$("drop"),input=$("fileInput");
  drop.addEventListener("click",function(){input.click()});
  input.addEventListener("change",function(){addFiles(input.files);input.value=""});
  ["dragover","dragenter"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("drag")})});
  ["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("drag")})});
  drop.addEventListener("drop",function(e){addFiles(e.dataTransfer.files)});
  $("preset").addEventListener("change",function(){syncPresetUI();invalidateZip("Preset badal gaya — purana ZIP hata diya hai taake ghalat size download na ho. Dobara Process karein.")});syncPresetUI();syncPresetNote();
  var pre=new URLSearchParams(location.search).get("preset");
  if(pre&&PRESETS[pre]){$("preset").value=pre;syncPresetUI()}
  $("skuFile").addEventListener("change",function(){
    var f=$("skuFile").files[0];if(!f)return;
    S.readSheetRows(f,function(rows,err){
      $("skuFile").value="";
      if(err||!rows){$("skuStatus").textContent=(err?err.message:"SKU file parhi nahi gayi.")+" Purani SKU list waisi hi hai.";return}
      var list=S.extractSkuList(rows);
      if(!list.length){$("skuStatus").textContent="“"+f.name+"” mein koi SKU nahi mila — pehle column mein SKU likhein. Purani SKU list waisi hi hai.";return}
      skuList=list;
      $("skuStatus").textContent=S.plural(skuList.length,"SKU","SKU")+" "+(skuList.length===1?"mila":"milay")+" ("+skuList[0]+" se shuru) — photos isi order mein rename hongi.";
      skuWarn();
    });
  });
  $("runBtn").addEventListener("click",run);
  $("cancelBtn").addEventListener("click",function(){cancelled=true});
  $("dlBtn").addEventListener("click",function(){if(window._sbsZip)S.downloadBlob(window._sbsZip,"seller-photos.zip")});
  $("clearBtn").addEventListener("click",function(){
    files=[];skuList=[];window._sbsZip=null;
    $("dlBtn").disabled=true;$("cancelBtn").disabled=true;
    $("skuFile").value="";$("skuStatus").textContent="";
    var fp=$("skuFile").closest(".filepick");if(fp){var nm=fp.querySelector(".fpname");if(nm)nm.textContent="Koi file nahi chuni"}
    $("report").innerHTML="";var bar=$("bar");bar.max=1;bar.value=0;
    syncPresetUI();renderList();skuWarn();
    S.setStatus($("status"),"Sab clear ho gaya — photos, SKU list aur purani ZIP hata di gayi.",false);
  });
  ["cw","ch","minKB","maxKB"].forEach(function(id){$(id).addEventListener("input",function(){validateCustom(false);invalidateZip("Size/KB badal gaya — purana ZIP hata diya hai. Dobara Process karein.")})});
  var tpl=$("templateBtn");
  if(tpl)tpl.addEventListener("click",function(){
    S.downloadBlob(new Blob(["sku\nSHOE-001\nWATCH-002\n"],{type:"text/csv"}),"sku-list-template.csv");
    $("skuStatus").textContent="SKU template download ho gaya — Excel mein SKU bhar kar wohi file yahan dein.";
  });
  var demo=$("demoBtn");
  if(demo)demo.addEventListener("click",function(){
    var names=["demo-kurta.jpg","demo-shoes.jpg","demo-watch.jpg"],cols=[["#0a9d6e","Cotton Kurta"],["#f59e0b","Running Shoes"],["#2563eb","Wrist Watch"]],made=[];
    names.forEach(function(nm,i){
      var c=document.createElement("canvas");c.width=900;c.height=700;
      var x=c.getContext("2d");x.fillStyle="#f4f6fa";x.fillRect(0,0,900,700);
      x.fillStyle=cols[i][0];x.fillRect(220,120,460,380);
      x.fillStyle="#14233b";x.font="bold 44px Arial";x.textAlign="center";x.fillText(cols[i][1],450,590);
      made.push(new Promise(function(res){c.toBlob(function(b){res(new File([b],nm,{type:"image/jpeg"}))},"image/jpeg",0.92)}));
    });
    Promise.all(made).then(function(fs){addFiles(fs)});
  });
  renderList();
}
document.addEventListener("DOMContentLoaded",init);
})();
