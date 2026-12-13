(function(){
  function init(root){
    root.querySelectorAll('form').forEach(function(f){
      var dEl=f.querySelector('[data-eb-data]');
      if(!dEl||f.dataset.ebReady)return;
      f.dataset.ebReady='1';
      var D;try{D=JSON.parse(dEl.textContent)}catch(e){return}
      var V=D.variants,C=D.colors||[];
      var idIn=f.querySelector('[data-id]'),tot=f.querySelector('[data-total]'),add=f.querySelector('[data-add]'),cname=f.querySelector('[data-colname]');
      var slots=f.querySelector('[data-slots]'),prop=f.querySelector('[data-prop]');
      var sec=f.closest('section')||document;
      var paint=function(h){if(h)sec.querySelectorAll('.art .pg').forEach(function(p){p.setAttribute('fill',h)})};
      var cur=V.find(function(v){return String(v.id)===idIn.value})||V[0];
      var lot=D.lot?cur[D.lot]:cur.title,col=D.col?cur[D.col]:null,picks=[];
      var match=function(l,c){return V.find(function(v){return (D.lot?v[D.lot]===l:v.title===l)&&(!D.col||v[D.col]===c)})};
      function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
      function update(){
        var v=match(lot,col);
        if(D.col&&!(v&&v.available)){var a=V.find(function(x){return x[D.lot]===lot&&x.available});if(a){col=a[D.col];v=a}}
        f.querySelectorAll('[data-col]').forEach(function(b){
          var on=b.dataset.col===col,w=match(lot,b.dataset.col);
          b.setAttribute('aria-pressed',on);b.disabled=!(w&&w.available);
          if(on)paint(b.dataset.hex);
        });
        if(cname)cname.textContent=col;
        if(slots&&C.length){
          var n=parseInt(lot,10)||1;
          picks=Array.from({length:n},function(_,i){return picks[i]!=null?picks[i]:i%C.length});
          slots.innerHTML='<p>Couleur des pages</p>'+picks.map(function(p,i){return '<div class="slot"><span>'+(n>1?'Carnet '+(i+1):'Couleur')+'</span>'+C.map(function(c,k){return '<button type="button" class="sw" data-s="'+i+'" data-c="'+k+'" style="background:'+esc(c.hex)+'" aria-pressed="'+(p===k)+'" aria-label="'+esc(c.name)+'" title="'+esc(c.name)+'"></button>'}).join('')+'</div>'}).join('');
          prop.value=picks.map(function(k){return C[k].name}).join(', ');
          paint(C[picks[0]].hex);
        }
        if(v){idIn.value=v.id;if(tot)tot.textContent=v.price}
        if(add)add.disabled=!(v&&v.available);
      }
      f.addEventListener('change',function(e){if(e.target.name==='eb-lot'){lot=e.target.value;update()}});
      f.addEventListener('click',function(e){
        var c=e.target.closest('[data-col]'),s=e.target.closest('[data-s]');
        if(c){col=c.dataset.col;update()}
        if(s){picks[+s.dataset.s]=+s.dataset.c;update();paint(C[+s.dataset.c].hex)}
      });
      update();
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){init(document)});else init(document);
  document.addEventListener('shopify:section:load',function(e){init(e.target)});
})();
