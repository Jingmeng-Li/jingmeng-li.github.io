(() => {
  'use strict';
  const panel = document.querySelector('#visitors');
  const get = selector => panel.querySelector(selector);
  const local = ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const offline = location.protocol === 'file:';
  const api = panel.dataset.visitApi.trim();
  // Only allow examples in file previews and on loopback, even during outages.
  if (!offline && !local && !api.startsWith('https://')) return;
  const demoOnly = offline || (local && !api);
  let demo = demoOnly || (local && new URLSearchParams(location.search).get('demo') === '1');
  const text = (en,zh) => document.documentElement.lang === 'zh-CN' ? zh : en;
  const fmt = n => n.toLocaleString('en-US');
  const storageKey = 'jingmeng-no-analytics';
  const protectedBrowser = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  let excluded = protectedBrowser;
  try { excluded ||= localStorage.getItem(storageKey) === '1'; } catch {}
  let days=30, result=null, state='loading', generation=0, recorded=false;
  const switches = [...panel.querySelectorAll('[data-days]')];
  const preview=get('.visit-preview'), sample=get('#switch-sample');
  const chart=get('.visit-map'), tip=get('.visit-tip');
  const all=get('#visit-all');
  let expanded=false;
  function updateList(){
    all.textContent=expanded?text('Less','收起'):text('See all','全部');
    all.setAttribute('aria-expanded',String(expanded));
    get('.visit-list').classList.toggle('expanded',expanded);
  }
  all.addEventListener('click',()=>{expanded=!expanded; updateList()});
  const status=get('.visit-state'), retry=get('#visit-retry'), choice=get('#visit-choice');

  function examples() {
    const base = [
      ['CN',40,116,42],['CN',31,121,27],['CN',23,113,12],['SG',1,104,16],
      ['JP',36,140,9],['KR',38,127,5],['US',38,-122,15],['US',42,-71,8],
      ['US',42,-88,4],['CA',49,-123,6],['CA',45,-76,7],['GB',51,0,12],
      ['DE',52,13,9],['FR',49,2,6],['AU',-34,151,8],['NL',52,5,3],
      ['BR',-24,-47,3],['IN',13,78,6],['ZA',-34,18,2],['NZ',-37,175,2]
    ];
    const cells = base.map(([country,lat,lon,n],i) => {
      const visitors = Math.floor(n * (days===1 ? .12 : days===7 ? .38 : 1));
      return {country,lat,lon,visitors,views:Math.ceil(visitors*(1.4+i%4*.42))};
    }).filter(cell=>cell.visitors>0);
    return {cells};
  }
  // Natural Earth I, sampled every five degrees using the projection of the SVG.
  const grid = [[883.09,456.95],[898.72,442.93],[913.29,428.42],[926.62,413.46],[938.59,398.16],[949.15,382.62],[958.3,366.94],[966.09,351.19],[972.57,335.43],[977.79,319.69],[981.8,303.98],[984.64,288.31],[986.34,272.65],[986.9,257],[986.34,241.35],[984.64,225.69],[981.8,210.02],[977.79,194.31],[972.57,178.57],[966.09,162.81],[958.3,147.06],[949.15,131.38],[938.59,115.84],[926.62,100.54],[913.29,85.58],[898.72,71.07],[883.09,57.05],[866.55,43.59],[848.96,30.79],[829.3,19.01],[804.61,9.23],[767.99,3.81]];
  function position(lat,lon) {
    const y=(lat+65)/5, i=Math.min(30,Math.floor(y));
    const [x0,y0]=grid[i], [x1,y1]=grid[i+1];
    return [(500+(x0+(x1-x0)*(y-i)-500)*lon/180)/10,(y0+(y1-y0)*(y-i))/4.6];
  }
  function hideTip() {
    tip.hidden=true;
    panel.querySelectorAll('.active').forEach(element=>element.classList.remove('active'));
  }
  function showTip(point,item,label) {
    hideTip();
    point.classList.add('active');
    item.classList.add('active');
    tip.textContent=label;
    tip.hidden=false;
    const left=Math.max(0,Math.min(point.offsetLeft-tip.offsetWidth/2,chart.clientWidth-tip.offsetWidth));
    tip.style.left=left+'px';
    const above=point.offsetTop-tip.offsetHeight-14;
    tip.style.top=(above<0?point.offsetTop+14:above)+'px';
  }
  function draw(cells) {
    let visitors=0, views=0, unlocated=0;
    const countries = new Map();
    const names = new Intl.DisplayNames([text('en','zh-CN')], {type:'region'});
    const name = code => code ? names.of(code) : text('Unknown region','未知地区');
    for (const cell of cells) {
      visitors+=cell.visitors;
      views+=cell.views;
      countries.set(cell.country,(countries.get(cell.country)||0)+cell.visitors);
      if (cell.lat==null || cell.lon==null) unlocated+=cell.visitors;
    }
    get('#visit-unique').textContent=fmt(visitors);
    get('#visit-views').textContent=fmt(views);
    get('#visit-regions').textContent=fmt(countries.size-Number(countries.has('')));
    const markers=get('.visit-markers'), list=get('.visit-list');
    markers.replaceChildren();
    list.replaceChildren();
    hideTip();
    all.hidden=countries.size<=5;
    if(all.hidden) expanded=false;
    updateList();
    const rows = new Map();
    for (const [code,count] of [...countries].sort((a,b)=>b[1]-a[1])) {
      const row=document.createElement('li');
      const region=document.createElement('span'), total=document.createElement('strong');
      region.textContent=name(code);
      total.textContent=fmt(count);
      row.style.setProperty('--percent', (100*count/visitors)+'%');
      const target=document.createElement('button');
      target.type='button';
      target.append(region,total);
      target.addEventListener('click',()=>{
        if (row.classList.contains('active')) {hideTip();return}
        hideTip();
        row.classList.add('active');
        markers.querySelectorAll('button').forEach(dot=>{
          dot.classList.toggle('active',dot.dataset.region===code);
        });
      });
      row.append(target);
      list.append(row);
      rows.set(code,row);
    }
    if (!countries.size) list.textContent=text('No visits yet','暂无访问');
    const sorted=cells.filter(c=>c.lat!=null && c.lon!=null).sort((a,b)=>a.visitors-b.visitors);
    const max=sorted.at(-1)?.visitors || 1;
    for (const cell of sorted) {
      const {lat,lon,country,visitors,views}=cell;
      const button=document.createElement('button');
      const [x,y]=position(lat,lon);
      button.className='visit-point';
      button.dataset.region=country;
      button.type='button';
      const label=name(country)+' · '+text(fmt(visitors)+(visitors===1?' IP · ':' IPs · ')+fmt(views)+(views===1?' view':' views'),fmt(visitors)+' 个 IP · '+fmt(views)+' 次浏览');
      button.setAttribute('aria-label',label);
      button.style.left=x+'%';
      button.style.top=y+'%';
      button.style.setProperty('--dot',8+12*Math.sqrt(visitors/max)+'px');
      const show=()=>showTip(button,rows.get(country),label);
      button.addEventListener('click',show);
      button.addEventListener('pointerenter',show);
      button.addEventListener('focus',show);
      button.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse') hideTip()});
      button.addEventListener('blur',hideTip);
      markers.append(button);
    }
    const empty=get('.visit-empty');
    empty.hidden=sorted.length>0;
    empty.textContent=visitors
      ? text('No locations available for these IPs','当前 IP 暂无可用定位')
      : text('No visits in this period','所选时段暂无访问');
    get('.visit-note').textContent=unlocated
      ? text(fmt(unlocated)+(unlocated===1?' unlocated IP included':' unlocated IPs included'), '含 '+fmt(unlocated)+' 个无法定位的 IP')
      : text('Dot size reflects distinct IPs','圆点大小表示独立 IP 数');
  }
  function render(){
    const wasHidden=panel.hidden;
    panel.hidden=false;
    preview.hidden=!local&&!offline;
    preview.classList.toggle('sample',demo);
    get('.visit-preview strong').textContent=demo?text('Sample data · Preview only','示例数据 · 仅供预览'):text('Local visits only','仅统计本机访问');
    sample.hidden=demoOnly;
    sample.textContent=demo?text('View local statistics','返回本机统计'):text('Preview sample map','预览示例地图');
    for(const button of switches) button.setAttribute('aria-pressed',String(Number(button.dataset.days)===days));
    choice.hidden=demo || protectedBrowser;
    choice.textContent=excluded?text('Include future visits','恢复后续访问统计'):text('Exclude future visits','停止统计此浏览器的后续访问');
    status.hidden=!!result;
    get('.visit-data').hidden=!result;
    retry.hidden=state!=='error';
    if (wasHidden && location.hash==='#visitors') requestAnimationFrame(()=>panel.scrollIntoView());
    if(result) draw(result.cells);
    else {
      get('.visit-note').textContent='';
      status.textContent=state==='error'?text('Visitor statistics unavailable','暂时无法加载访问统计'):text('Loading visitor statistics…','正在加载访问统计…');
    }
  }
  async function load(){
    const id=++generation;
    if(demo){result=examples();state='ready';render();return}
    if(!recorded && document.visibilityState!=='visible'){
      document.addEventListener('visibilitychange',()=>{if(id===generation)load()},{once:true});
      return;
    }
    state='loading';
    const count=!recorded && !excluded;
    recorded=true;
    if(!result) render();
    const abort=new AbortController();
    const timer=setTimeout(()=>abort.abort(),7000);
    try {
      const url=new URL(api,location.href);
      url.searchParams.set('days',String(days));
      const res=await fetch(url,{method:count?'POST':'GET',credentials:'omit',referrerPolicy:'strict-origin',cache:'no-store',redirect:'error',signal:abort.signal});
      if(!res.ok) throw Error('Unavailable');
      const data=await res.json();
      if(data.days!==days || !Array.isArray(data.cells)) throw Error('Invalid data');
      if(id!==generation) return;
      result=data;
      state='ready';
    }catch{
      if(id!==generation)return;
      result=null;
      state='error';
    }finally{clearTimeout(timer)}
    render();
  }
  for(const button of switches) button.addEventListener('click',()=>{
    days=Number(button.dataset.days);
    load();
  });
  retry.addEventListener('click',load);
  sample.addEventListener('click',()=>{demo=!demo;result=null;load()});
  choice.addEventListener('click',()=>{
    try {
      localStorage.setItem(storageKey,excluded?'0':'1');
      excluded=!excluded;
      render();
    }catch{choice.textContent=text('Enable browser storage to save this choice','请允许浏览器保存偏好设置')}
  });
  document.querySelector('#language').addEventListener('click',render);
  document.addEventListener('pointerdown',event=>{
    if(!event.target.closest('.visit-point,.visit-list'))hideTip();
  });
  panel.addEventListener('keydown',event=>{if(event.key==='Escape')hideTip()});
  window.addEventListener('resize',hideTip);
  load();
})();
