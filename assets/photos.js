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
function syncPresetUI(){var p=preset();$("cw").value=p.w;$("ch").value=p.h;$("minKB").value=p.minKB;$("maxKB").value=p.maxKB}
function addFiles(list){
  for(var i=0;i<list.length;i++){var f=list[i];if(/^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name))files.push(f)}
  if(files.length>500){files=files.slice(0,500);$("status").textContent="500 files ki limit hai — pehli 500 le li gayi hain."}
  renderList();
}
var thumbURLs=[];
function renderList(){
  $("count").textContent=files.length+" photos selected";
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
  if(files.length>show)html+='<div class="empty">+ '+(files.length-show)+' aur photos (preview sirf pehli '+show+' ka hai, process sab hongi)</div>';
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
  running=true;cancelled=false;renderList();
  $("cancelBtn").disabled=false;$("dlBtn").disabled=true;
  var W=parseInt($("cw").value,10)||1200,H=parseInt($("ch").value,10)||1200;
  var minKB=parseInt($("minKB").value,10)||0,maxKB=parseInt($("maxKB").value,10)||0;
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
    $("status").textContent=done+" / "+files.length+" ho gayi"+(cancelled?" (cancel ho raha hai…)":"");
    if(i%4===3)await new Promise(function(r){setTimeout(r,0)}); /* yield: tab freeze nahi hoga */
  }
  running=false;$("cancelBtn").disabled=true;renderList();
  renderReport(report);
  if(cancelled){$("status").textContent="Cancel ho gaya — "+done+" photos process hui theen. ZIP nahi banaya.";return}
  $("status").textContent="ZIP ban raha hai…";
  var zipBlob=await zip.generateAsync({type:"blob"});
  window._sbsZip=zipBlob;
  $("dlBtn").disabled=false;
  $("status").textContent="Tayyar! "+report.filter(function(r){return r.cls!=="fail"}).length+" photos ZIP mein hain ("+S.fmtKB(zipBlob.size)+"). Download dabayein.";
}
function renderReport(report){
  var html="<table><tr><th>Photo</th><th>Naya naam</th><th>Pehle</th><th>Ab</th><th>Size</th><th>Status</th></tr>";
  report.forEach(function(r){html+="<tr><td>"+S.esc(r.file)+"</td><td>"+S.esc(r.out)+"</td><td>"+S.fmtKB(r.old)+"</td><td>"+(r.nw?S.fmtKB(r.nw):"—")+"</td><td>"+S.esc(r.dim)+"</td><td><span class=\"stpill "+(r.cls||"ok")+"\">"+S.esc(r.status)+"</span></td></tr>"});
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
  $("preset").addEventListener("change",syncPresetUI);syncPresetUI();
  var pre=new URLSearchParams(location.search).get("preset");
  if(pre&&PRESETS[pre]){$("preset").value=pre;syncPresetUI()}
  $("skuFile").addEventListener("change",function(){
    var f=$("skuFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,headers,err){
      if(err||!items){$("skuStatus").textContent="SKU file parhi nahi gayi.";return}
      skuList=items.map(function(o){return S.pick(o,["sku","code","item code","product code","name"])||Object.values(o)[0]||""}).filter(Boolean);
      $("skuStatus").textContent=skuList.length+" SKU milay — photos isi order mein rename hongi.";
    });
  });
  $("runBtn").addEventListener("click",run);
  $("cancelBtn").addEventListener("click",function(){cancelled=true});
  $("dlBtn").addEventListener("click",function(){if(window._sbsZip)S.downloadBlob(window._sbsZip,"seller-photos.zip")});
  $("clearBtn").addEventListener("click",function(){files=[];renderList();$("report").innerHTML="";$("status").textContent=""});
  renderList();
}
document.addEventListener("DOMContentLoaded",init);
})();
