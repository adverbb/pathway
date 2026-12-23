/* Shared offline search and accessible autocomplete. */
(function (root) {
  "use strict";
  const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const words = value => normalize(value).split(/\s+/).filter(Boolean);
  const compact = value => normalize(value).replace(/ /g, "");
  function editDistance(a, b) {
    if (a === b) return 0;
    const matrix = Array.from({length: a.length + 1}, (_, i) => [i]);
    matrix[0] = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        matrix[i][j] = Math.min(matrix[i-1][j]+1, matrix[i][j-1]+1, matrix[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
        if (i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) matrix[i][j] = Math.min(matrix[i][j], matrix[i-2][j-2]+1);
      }
    }
    return matrix[a.length][b.length];
  }
  function fuzzyWord(query, candidate) {
    if (query.length < 4 || Math.abs(query.length-candidate.length)>2) return Infinity;
    const distance = editDistance(query, candidate);
    return distance <= (query.length>=7?2:1) ? distance : Infinity;
  }
  function scoreField(query, field) {
    const text = normalize(field);
    if (!text) return 0;
    if (text===query.text) return 1000;
    const joined=text.replace(/ /g,"");
    if (joined===query.compact) return 990;
    if (text.startsWith(query.text)) return 850;
    if (joined.startsWith(query.compact)) return 825;
    const tokens=text.split(" ");
    if (query.text.length>=2 && tokens.map(token=>token[0]).join("")===query.compact) return 810;
    if (query.parts.every(part=>tokens.some(token=>token.startsWith(part)))) return 750;
    if (text.includes(query.text)) return 680;
    let penalty=0;
    for (const part of query.parts) {
      if (tokens.some(token=>token.startsWith(part))) continue;
      let best=Infinity;
      for(const token of tokens){if(/^\d+$/.test(part)!==/^\d+$/.test(token))continue;best=Math.min(best,fuzzyWord(part,token));if(best===0)break}
      if (!Number.isFinite(best)) return 0;
      penalty+=best;
    }
    return 500-Math.min(100,penalty*20);
  }
  function rank(items, value, limit = 8) {
    const text=normalize(value).slice(0,120);
    if(!text)return [];
    const query={text,compact:text.replace(/ /g,""),parts:text.split(" ")};
    const memo=new Map();
    function score(field){if(field==null||field==="")return 0;if(!memo.has(field))memo.set(field,scoreField(query,field));return memo.get(field)}
    const ranked=[];
    for(let index=0;index<items.length;index++){
      const item=items[index];
      let relevance=Math.max(score(item.title),score(item.code));
      if(relevance<1000)for(const field of item.fields||[]){relevance=Math.max(relevance,score(field));if(relevance===1000)break}
      if(relevance>0)ranked.push({item,index,score:relevance,priority:Number(item.contextPriority)||0});
    }
    return ranked.sort((a,b)=>b.score-a.score||b.priority-a.priority||a.index-b.index).slice(0,limit).map(result=>result.item);
  }
  const escape = value => String(value??"").replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function highlight(value, query) {
    const parts=words(query);
    if (!parts.length) return escape(value);
    if(compact(value)===compact(query))return "<mark>"+escape(value)+"</mark>";
    return String(value??"").split(/([\p{L}\p{N}]+)/u).map(token=>{
      const normalized=normalize(token);
      if(!normalized) return escape(token);
      let prefix=0;
      for(const part of parts) if(normalized.startsWith(part)) prefix=Math.max(prefix,part.length);
      const interior=parts.find(part=>normalized.includes(part));
      if(prefix) return "<mark>"+escape(token.slice(0,prefix))+"</mark>"+escape(token.slice(prefix));
      if(interior){const i=normalized.indexOf(interior);return escape(token.slice(0,i))+"<mark>"+escape(token.slice(i,i+interior.length))+"</mark>"+escape(token.slice(i+interior.length))}
      if(parts.some(part=>Number.isFinite(fuzzyWord(part,normalized))))return "<mark>"+escape(token)+"</mark>";
      return escape(token);
    }).join("");
  }
  function bind(input, panel, options) {
    let timer, results=[], active=-1, opened=false, lastValue=null;
    if(!panel.id) panel.id="search-results-"+Math.random().toString(36).slice(2);
    input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");
    input.setAttribute("aria-controls",panel.id);input.setAttribute("aria-expanded","false");
    input.setAttribute("autocomplete","off");panel.setAttribute("role","listbox");
    const sync = () => {
      input.setAttribute("aria-expanded",String(opened));
      if(active>=0 && opened){input.setAttribute("aria-activedescendant",panel.id+"-"+active)}else input.removeAttribute("aria-activedescendant");
      Array.from(panel.querySelectorAll("[role=option]")).forEach((option,index)=>option.setAttribute("aria-selected",String(index===active)));
    };
    const close=()=>{clearTimeout(timer);opened=false;active=-1;panel.innerHTML="";sync()};
    const run=()=>{
      clearTimeout(timer);lastValue=input.value;active=-1;
      const query=options.query?options.query(input.value):input.value;
      if(options.onQuery) options.onQuery(query);
      if(!normalize(query)&&!options.emptyItems){results=[];close();return}
      results=normalize(query)?rank(options.items(),query,8):options.emptyItems().slice(0,8);
      opened=true;
      panel.innerHTML=results.length?results.map((item,index)=>'<div class="suggestion" role="option" id="'+panel.id+'-'+index+'" data-result-index="'+index+'" aria-selected="false">'+options.render(item,query)+'</div>').join(""):'<div class="search-empty" role="status">No matching results. Try a shorter or different search.</div>';
      sync();
    };
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(input.isConnected!==false)run()},200)};
    const choose=index=>{const item=results[index];if(!item)return;close();options.choose(item);lastValue=input.value;};
    input.addEventListener("input",schedule);
    input.addEventListener("focus",()=>{if(normalize(input.value)||options.emptyItems)schedule()});
    input.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&(opened||lastValue!==input.value)){event.preventDefault();event.stopPropagation();close();lastValue=input.value;return}
      if(event.key==="ArrowDown"||event.key==="ArrowUp"){
        if(!opened||lastValue!==input.value) run();
        if(!results.length)return;
        event.preventDefault();
        const direction=event.key==="ArrowDown"?1:-1;
        active=active<0?(direction===1?0:results.length-1):(active+direction+results.length)%results.length;
        sync();panel.querySelector('[data-result-index="'+active+'"]')?.scrollIntoView({block:"nearest"});
      }else if(event.key==="Enter"&&(opened||lastValue!==input.value)&&(normalize(input.value)||options.emptyItems)){
        if(!opened||lastValue!==input.value)run();
        if(results.length){event.preventDefault();choose(active<0?0:active)}
      }
    });
    panel.addEventListener("pointerdown",event=>{if(event.target.closest("[data-result-index]"))event.preventDefault()});
    panel.addEventListener("click",event=>{const target=event.target.closest("[data-result-index]");if(target)choose(Number(target.dataset.resultIndex))});
    input.addEventListener("blur",()=>{if(options.onQuery&&lastValue!==input.value)options.onQuery(input.value);clearTimeout(timer);close()});
    return {close,run};
  }
  root.PathwaySearch={normalize,words,editDistance,rank,highlight,bind};
})(globalThis);
