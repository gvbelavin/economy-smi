const $ = id => document.getElementById(id);
const countryById = Object.fromEntries(countries.map(country => [country.id, country]));
const viewport = $('viewport');
const world = $('world');
const dialog = $('event-dialog');
const overview = $('overview');
const startYear = Math.min(...events.map(event=>event.year));
const endYear = 2000;
const yearSpan = endYear - startYear;
let axisY = 459;
let lanePitch = 76;
let firstLane = 133;
const timelineBody = document.querySelector('.timeline-body');
const compactScreen = window.matchMedia('(max-width: 530px)');
const phaseStages = [
  {id:'phase-press',name:'Рынок печатной прессы',short:'Рынок печати',start:startYear,end:1922,color:'#947454',light:'#f3ede4'},
  {id:'phase-radio',name:'Коммерциализация радио',short:'Радиореклама',start:1922,end:1941,color:'#4b7882',light:'#e7f2f3'},
  {id:'phase-tv',name:'Рынок телевизионной рекламы',short:'Телереклама',start:1941,end:1994,color:'#796694',light:'#eeeaf6'},
  {id:'phase-internet',name:'Интернет-реклама',short:'Онлайн-реклама',start:1994,end:2000,color:'#426f91',light:'#e8f0f8'}
];
const maximumScale = 300;
let labelWidth = 144;
let photoWidth = 180;
let labelHeight = 58;
const laneY = country => firstLane + countries.indexOf(country) * lanePitch;
const selected = new Set(countries.map(country => country.id));
const eventKey = event => event.country + ':' + event.year;
const preferredMilestones = [
  'de:1455', 'it:1469', 'fr:1473', 'gb:1476', 'de:1493', 'it:1501',
  'it:1550', 'de:1605', 'us:1639', 'fr:1631', 'us:1704', 'gb:1712',
  'us:1833', 'fr:1836', 'gb:1853', 'de:1850', 'it:1863',
  'it:1876', 'de:1883', 'fr:1891', 'us:1895', 'gb:1896',
  'us:1922', 'fr:1922', 'gb:1927', 'de:1924', 'it:1924',
  'gb:1931', 'us:1933', 'fr:1933', 'de:1933',
  'us:1941', 'fr:1946', 'de:1950', 'it:1954', 'gb:1955',
  'it:1957', 'fr:1968', 'us:1967', 'gb:1973', 'it:1981',
  'de:1984', 'fr:1984', 'fr:1987', 'de:1991', 'it:1990',
  'us:1994', 'us:1996'
];
const preference = new Map(preferredMilestones.map((key,index)=>[key,index]));
const themeShort = {market:'Рынок',pricing:'Цена',ads:'Реклама',ownership:'Владение',funding:'Доходы',law:'Правила'};
// The originals and captions are catalogued in assets/image-credits.txt.
const photos = {
  'gb:1476': ['assets/caxton-ad.jpg', 'Печатное объявление Уильяма Кэкстона о продаже книг, около 1477 года.'],
  'de:1605': ['assets/relation.jpg', 'Титульный лист газеты Relation за 1609 год.'],
  'fr:1891': ['assets/cheret.jpg', 'Жюль Шере. Рекламный плакат L’Étendard français, 1891 год.'],
  'it:1876': ['assets/corriere.jpg', 'Первая полоса первого номера Corriere della Sera, 5 марта 1876 года.'],
  'us:1948': ['assets/tv.jpg', 'Семья у телевизора, Нью-Йорк, 1950.']
};
let groups = [];
let scale = 1;
let minScale = 1;
let padding = 48;
let width = 0;
let activeRange = 'all';
let lastFocus;
let currentGroup = null;
let scrollFrame = 0;
let presenting = false;
let nativePresentation = false;
let pageScrollBeforePresentation = 0;

const escapeHTML = value => String(value).replace(/[&<>"']/g,char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[char]));
const countryStyle = country => `--c:${country.color};--light:${country.light}`;
const colorDot = country => `<span class="country-dot" style="--c:${country.color}"></span>`;
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const yearX = year => padding + (year - startYear) * scale;
const xYear = x => startYear + (x - padding) / scale;
const filteredEvents = () => events.filter(event=>selected.has(event.country));
const eventWord = n => n%100>=11&&n%100<=14?'событий':n%10===1?'событие':n%10>=2&&n%10<=4?'события':'событий';

function renderCountries() {
  $('country-filters').innerHTML = countries.map(country=>`
    <button class="country-filter ${selected.has(country.id)?'active':''}" type="button" aria-pressed="${selected.has(country.id)}" data-country="${country.id}" style="${countryStyle(country)}">
      ${colorDot(country)}${country.name}
    </button>`).join('');
}
function updateCount() {
  const count=filteredEvents().length;
  $('event-count').textContent = `${count} ${eventWord(count)}`;
  $('empty').hidden = selected.size !== 0;
}
function renderOverview() {
  $('overview-points').innerHTML = filteredEvents().map(event=>{
    const country = countryById[event.country];
    return `<i class="overview-dot" style="--c:${country.color};left:${(event.year-startYear)/yearSpan*100}%;top:${3+countries.indexOf(country)*3}px"></i>`;
  }).join('');
}
function renderPhaseControls() {
  $('phase-controls').innerHTML=phaseStages.map(stage=>`
    <button type="button" class="phase-button" data-range="${stage.id}" style="--phase-color:${stage.color};--phase-light:${stage.light}" aria-pressed="false" title="${stage.name}, ${stage.start}–${stage.id==='phase-internet'?stage.end:stage.end-1}. Условный этап развития рынка. Модели сосуществуют.">
      <span class="phase-swatch"></span>${stage.short}
    </button>`).join('');
}
function updateRangeButtons() {
  document.querySelectorAll('.range-button,.phase-button').forEach(button=>{
    const active = button.dataset.range === activeRange;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
}
function updateView() {
  if (!width) return;
  const left = clamp(xYear(viewport.scrollLeft),startYear,endYear);
  const right = clamp(xYear(viewport.scrollLeft+viewport.clientWidth),startYear,endYear);
  const from = Math.ceil(left);
  const to = Math.floor(right);
  $('visible-range').textContent = `${Math.min(from,to)}–${Math.max(from,to)} гг.`;
  overview.setAttribute('aria-valuenow',String(Math.round(left)));
  overview.setAttribute('aria-valuetext',`${from}–${to} годы`);
  const viewLeft=viewport.scrollLeft,viewRight=viewLeft+viewport.clientWidth;
  document.querySelectorAll('.era-band,.phase-band').forEach(band=>{
    const from=Number(band.dataset.from),to=Number(band.dataset.to);
    const visibleStart=Math.max(from,viewLeft),visibleEnd=Math.min(to,viewRight);
    const span=band.querySelector('span');
    const visibleWidth=visibleEnd-visibleStart;
    span.style.left=`${(visibleStart+visibleEnd)/2-from}px`;
    span.style.maxWidth=`${Math.max(0,visibleWidth-16)}px`;
    span.hidden=visibleWidth<(band.classList.contains('phase-band')?59:95);
  });
  const fraction = viewport.clientWidth/width;
  $('overview-window').style.width = `${Math.min(1,fraction)*100}%`;
  $('overview-window').style.left = `${viewport.scrollLeft/width*100}%`;
  const relative = Math.max(1,scale/minScale);
  $('zoom-value').textContent = relative < 10 ? `${Number(relative.toFixed(1))}×` : `${Math.round(relative)}×`;
  $('zoom-out').disabled = scale <= minScale*1.001;
  $('zoom-in').disabled = scale >= maximumScale*.999;
  $('zoom').value = Math.round(Math.log(relative)/Math.log(maximumScale/minScale)*100);
}
function tickStep() {
  return [1,2,5,10,20,25,50,100,200,250,500].find(step=>step*scale>=66) || 500;
}
function renderRail() {
  $('country-rail').innerHTML = countries.map(country=>`
    <div class="rail-country ${selected.has(country.id)?'':'muted'}" style="${countryStyle(country)};top:${laneY(country)-42}px">
      ${colorDot(country)}<span>${compactScreen.matches?country.short:country.name}</span>
    </div>`).join('');
}
function renderGrid() {
  const xStart = yearX(startYear);
  const boundary = yearX(1919);
  const xEnd = yearX(endYear);
  const parts = [
    `<div class="era-band" data-from="${xStart}" data-to="${boundary}" style="left:${xStart}px;width:${boundary-xStart}px"><span>Новое время</span></div>`,
    `<div class="era-band recent" data-from="${boundary}" data-to="${xEnd}" style="left:${boundary}px;width:${xEnd-boundary}px"><span>Новейшее время</span></div>`,
    `<div class="era-boundary" style="left:${boundary}px"></div>`,
    `<div class="axis" style="left:${xStart}px;right:${width-xEnd}px"></div>`
  ];
  for (const country of countries) {
    parts.push(`<div class="lane-band ${selected.has(country.id)?'':'muted'}" style="${countryStyle(country)};top:${laneY(country)-38}px"></div>`);
  }
  for (const stage of phaseStages) {
    const from = yearX(stage.start), to = yearX(stage.end);
    const last = stage.id === 'phase-internet' ? stage.end : stage.end-1;
    parts.push(`<div class="phase-band" data-from="${from}" data-to="${to}" style="left:${from}px;width:${to-from}px;--phase-color:${stage.color};--phase-light:${stage.light}" title="${stage.name}, ${stage.start}–${last}"><span>${stage.short}</span></div>`);
    if(stage.start!==startYear)parts.push(`<div class="phase-boundary" style="left:${from}px;--phase-color:${stage.color}"></div>`);
  }
  const step = tickStep();
  const ticks = [startYear];
  for(let year=Math.ceil(startYear/step)*step;year<endYear;year+=step) {
    if((year-startYear)*scale>48&&(endYear-year)*scale>48) ticks.push(year);
  }
  ticks.push(endYear);
  for(const year of ticks) {
    const x = yearX(year);
    const major = year % 100 === 0 || year === startYear || year === endYear;
    const cls = major ? ' major' : '';
    parts.push(`<div class="axis-grid${cls}" style="left:${x}px"></div>`);
    parts.push(`<span class="axis-tick${cls}" style="left:${x}px"></span>`);
    parts.push(`<span class="axis-year" style="left:${x}px">${year}</span>`);
  }
  $('grid').innerHTML = parts.join('');
  renderRail();
}
function createGroups() {
  const result = [];
  const markerSpacing = compactScreen.matches ? 34 : 24;
  for(const country of countries){
    if(!selected.has(country.id)) continue;
    const countryEvents = events.filter(event=>event.country===country.id);
    let group;
    for(const event of countryEvents) {
      const x = yearX(event.year);
      if(!group || x-group.x>markerSpacing) {
        group = {country,events:[],x,totalX:0};
        result.push(group);
      }
      group.events.push(event);
      group.totalX+=x;
      group.x=group.totalX/group.events.length;
    }
  }
  result.forEach(group=>{
    group.representative = group.events.reduce((best,event)=>
      (preference.get(eventKey(event))??Infinity)<(preference.get(eventKey(best))??Infinity)?event:best,group.events[0]);
    group.priority = preference.get(eventKey(group.representative))??Infinity;
  });
  return result.sort((a,b)=>a.x-b.x).map((group,index)=>({...group,index}));
}
function rangeText(group) {
  const first=group.events[0].year, last=group.events.at(-1).year;
  return group.events.length===1 ? group.events[0].date : first===last ? String(first) : `${first}–${last}`;
}
function layoutMarkers() {
  $('markers').innerHTML=groups.map(group=>{
    const cluster=group.events.length>1;
    const c=group.country;
    const groupLabel=cluster?`${c.name}, ${rangeText(group)}: ${group.events.length} ${eventWord(group.events.length)}`:`${c.name}, ${group.events[0].date}: ${group.events[0].title}`;
    return `<button type="button" class="marker ${cluster?'cluster':''}" style="--c:${c.color};left:${group.x}px;top:${laneY(c)}px" data-group="${group.index}" aria-label="${escapeHTML(groupLabel)}" title="${escapeHTML(groupLabel)}">${cluster?group.events.length:''}</button>`;
  }).join('');
}
function layoutLabels() {
  const occupied = Object.fromEntries(countries.map(country=>[country.id,[]]));
  const labels=[];
  // Keep the most important cards visible while nearby events remain accessible through points.
  const ordered=[...groups].sort((a,b)=>a.priority-b.priority||a.x-b.x);
  for(const group of ordered){
    const c=group.country;
    const photo=!compactScreen.matches&&photos[eventKey(group.representative)];
    const cardWidth=photo?photoWidth:labelWidth;
    const x=clamp(group.x-25,4,width-cardWidth-4);
    if(occupied[c.id].some(([left,right])=>x+cardWidth+7>left&&x<right+7))continue;
    occupied[c.id].push([x,x+cardWidth]);
    const y=laneY(c)-labelHeight-8;
    const more=group.events.length-1;
    labels.push(`<button type="button" class="event-label${photo?' has-photo':''}" data-group="${group.index}" data-open-event="${group.representative.id}" style="${countryStyle(c)};left:${x}px;top:${y}px;width:${cardWidth}px" title="${escapeHTML(c.name+' · '+rangeText(group)+' · '+group.representative.title)}">
      <span class="label-copy">
        <span class="label-meta"><span class="date-badge">${escapeHTML(group.representative.date)}</span>${more?`<span class="label-more">+${more}</span>`:`<span class="label-theme">${themeShort[group.representative.theme]}</span>`}</span>
        <span class="label-title">${escapeHTML(group.representative.title)}</span>
      </span>
      ${photo?`<img class="event-thumbnail" src="${photo[0]}" alt="" loading="lazy">`:''}
    </button>`);
  }
  $('labels').innerHTML=labels.join('');
}
function updateGeometry() {
  const availableHeight=timelineBody.clientHeight-20;
  const large=presenting&&availableHeight>=630&&viewport.clientWidth>=1000;
  const compact = compactScreen.matches;
  firstLane=large?151:compact?125:133;
  labelHeight=large?78:compact?56:58;
  labelWidth=Math.min(large?195:compact?154:144,viewport.clientWidth-8);
  photoWidth=Math.min(large?238:180,viewport.clientWidth-8);
  lanePitch=compact?74:presenting&&window.innerHeight>540?clamp((availableHeight-firstLane-50)/4,70,225):76;
  timelineBody.classList.toggle('large-labels',large);
  timelineBody.style.setProperty('--card-height',`${labelHeight}px`);
  axisY=firstLane+(countries.length-1)*lanePitch+22;
  const height=Math.round(axisY+28);
  timelineBody.style.setProperty('--axis-y',`${axisY}px`);
  timelineBody.style.setProperty('--timeline-height',`${height}px`);
}
function renderTimeline() {
  updateGeometry();
  width=Math.max(viewport.clientWidth,padding*2+yearSpan*scale);
  world.style.width=`${width}px`;
  renderGrid();
  groups=createGroups();
  layoutMarkers();
  layoutLabels();
  updateCount();
}
function measure() {
  padding=Math.min(56,Math.max(compactScreen.matches?20:28,viewport.clientWidth*.1));
  minScale=Math.max(.15,(viewport.clientWidth-padding*2)/yearSpan);
}
function setZoom(next,anchor=viewport.clientWidth/2,clearRange=true) {
  const anchoredYear=xYear(viewport.scrollLeft+anchor);
  scale=clamp(next,minScale,maximumScale);
  renderTimeline();
  viewport.scrollLeft=yearX(anchoredYear)-anchor;
  if(clearRange){
    activeRange=scale<=minScale*1.001?'all':'';
    updateRangeButtons();
  }
  updateView();
}
function fitPeriod(range) {
  const stage=phaseStages.find(item=>item.id===range);
  const bounds = stage?[stage.start,stage.end]:range==='modern'?[startYear,1918]:range==='recent'?[1919,endYear]:[startYear,endYear];
  activeRange=range;
  scale=clamp((viewport.clientWidth-padding*2)/(bounds[1]-bounds[0]),minScale,maximumScale);
  renderTimeline();
  viewport.scrollLeft=yearX(bounds[0])-padding;
  updateRangeButtons();
  updateView();
}

$('country-filters').addEventListener('click',event=>{
  const button=event.target.closest('button[data-country]');
  if(!button)return;
  const country=button.dataset.country;
  if(selected.has(country))selected.delete(country);else selected.add(country);
  button.classList.toggle('active',selected.has(country));
  button.setAttribute('aria-pressed',String(selected.has(country)));
  const oldScroll=viewport.scrollLeft;
  renderTimeline();
  viewport.scrollLeft=oldScroll;
  renderOverview();
  updateView();
});
document.querySelector('.toolbar').addEventListener('click',event=>{
  const button=event.target.closest('[data-range]');
  if(button)fitPeriod(button.dataset.range);
});
$('zoom-out').addEventListener('click',()=>setZoom(scale/1.6));
$('zoom-in').addEventListener('click',()=>setZoom(scale*1.6));
$('zoom').addEventListener('input',event=>setZoom(minScale*Math.pow(maximumScale/minScale,Number(event.target.value)/100)));
viewport.addEventListener('scroll',()=>{
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;updateView();});
});
viewport.addEventListener('wheel',event=>{
  if(Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
  if(event.deltaY>0&&scale<=minScale*1.001&&!event.ctrlKey&&!event.shiftKey)return;
  event.preventDefault();
  if(event.shiftKey){
    viewport.scrollLeft+=event.deltaY;
    return;
  }
  const position=event.clientX-viewport.getBoundingClientRect().left;
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?100:1);
  const factor=Math.exp(clamp(-delta*.0025,-.35,.35));
  setZoom(scale*factor,position);
},{passive:false});
viewport.addEventListener('keydown',event=>{
  if(event.target!==viewport)return;
  const actions={
    ArrowLeft:()=>viewport.scrollLeft-=viewport.clientWidth*.3,
    ArrowRight:()=>viewport.scrollLeft+=viewport.clientWidth*.3,
    Home:()=>viewport.scrollLeft=0,
    End:()=>viewport.scrollLeft=viewport.scrollWidth,
    '+':()=>setZoom(scale*1.6),
    '=':()=>setZoom(scale*1.6),
    '-':()=>setZoom(scale/1.6)
  };
  if(actions[event.key]){event.preventDefault();actions[event.key]();}
});
let drag=null;
viewport.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'||event.button!==0||event.target.closest('button'))return;
  drag={id:event.pointerId,x:event.clientX,scroll:viewport.scrollLeft};
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('dragging');
});
viewport.addEventListener('pointermove',event=>{
  if(drag?.id===event.pointerId)viewport.scrollLeft=drag.scroll+drag.x-event.clientX;
});
function finishDrag(event){
  if(drag?.id!==event.pointerId)return;
  drag=null;
  viewport.classList.remove('dragging');
}
viewport.addEventListener('pointerup',finishDrag);
viewport.addEventListener('pointercancel',finishDrag);
viewport.addEventListener('lostpointercapture',finishDrag);
let overviewDrag=null;
overview.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const rect=overview.getBoundingClientRect();
  if(event.target!==$('overview-window')){
    const fraction=clamp((event.clientX-rect.left)/rect.width,0,1);
    viewport.scrollLeft=fraction*width-viewport.clientWidth/2;
  }
  overviewDrag={id:event.pointerId,x:event.clientX,scroll:viewport.scrollLeft};
  overview.setPointerCapture(event.pointerId);
});
overview.addEventListener('pointermove',event=>{
  if(overviewDrag?.id===event.pointerId)viewport.scrollLeft=overviewDrag.scroll+(event.clientX-overviewDrag.x)/overview.clientWidth*width;
});
function finishOverviewDrag(event){if(overviewDrag?.id===event.pointerId)overviewDrag=null;}
overview.addEventListener('pointerup',finishOverviewDrag);
overview.addEventListener('pointercancel',finishOverviewDrag);
overview.addEventListener('lostpointercapture',finishOverviewDrag);
overview.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();
    viewport.scrollLeft+=(event.key==='ArrowRight'?1:-1)*viewport.clientWidth*.3;
  }else if(event.key==='Home'||event.key==='End'){
    event.preventDefault();viewport.scrollLeft=event.key==='Home'?0:width;
  }
});

function showDialog() {
  if(dialog.open)return;
  lastFocus=document.activeElement;
  dialog.showModal();
}
function showGroup(group) {
  if(group.events.length===1){currentGroup=null;showEvent(group.events[0]);return;}
  currentGroup=group;
  const c=group.country;
  $('dialog-content').innerHTML=`<article class="dialog-inner" style="${countryStyle(c)}">
    <div class="dialog-country">${colorDot(c)}${c.name}</div>
    <div class="dialog-date">${escapeHTML(rangeText(group))}</div>
    <h2>События этого периода</h2>
    <div class="group-list">${group.events.map(event=>`<button type="button" class="group-event" data-event="${event.id}"><span class="group-event-date">${escapeHTML(event.date)}</span><span>${escapeHTML(event.title)}</span></button>`).join('')}</div>
  </article>`;
  showDialog();
  $('dialog-content').scrollTop=0;
}
function showEvent(event) {
  const c=countryById[event.country];
  const photo=photos[eventKey(event)];
  const filtered=filteredEvents();
  const index=filtered.findIndex(item=>item.id===event.id);
  const photoHtml=photo?`<figure class="dialog-photo"><img src="${photo[0]}" alt="${escapeHTML(photo[1])}"><figcaption>${escapeHTML(photo[1])}</figcaption></figure>`:'';
  $('dialog-content').innerHTML=`<article class="dialog-inner" style="${countryStyle(c)}">
    ${currentGroup?'<button type="button" class="group-back" data-back>К списку событий</button>':''}
    <div class="dialog-country">${colorDot(c)}${c.name} · ${themeNames[event.theme]}</div>
    <div class="dialog-date">${escapeHTML(event.date)}</div>
    <h2>${escapeHTML(event.title)}</h2>
    <div class="dialog-impact-label">Экономический эффект</div>
    <p class="dialog-detail">${escapeHTML(event.detail)}</p>
    ${photoHtml}
    <dl class="dialog-fields"><div><dt>Собственность</dt><dd>${ownerNames[event.owner]}</dd></div><div><dt>Финансирование</dt><dd>${escapeHTML(event.funding)}</dd></div></dl>
    <div class="dialog-nav">
      <button type="button" ${index>0?`data-next="${filtered[index-1].id}"`:'disabled'}>Предыдущее</button>
      <button type="button" ${index<filtered.length-1?`data-next="${filtered[index+1].id}"`:'disabled'}>Следующее</button>
    </div>
  </article>`;
  showDialog();
  $('dialog-content').scrollTop=0;
}
world.addEventListener('click',event=>{
  const button=event.target.closest('[data-group]');
  if(!button)return;
  const group=groups[Number(button.dataset.group)];
  if(button.dataset.openEvent!==undefined){
    currentGroup=group.events.length>1?group:null;
    showEvent(events.find(item=>item.id===Number(button.dataset.openEvent)));
  }else showGroup(group);
});
$('dialog-content').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-back')&&currentGroup){showGroup(currentGroup);return;}
  if(button.dataset.event!==undefined){
    showEvent(events.find(item=>item.id===Number(button.dataset.event)));
  }else if(button.dataset.next!==undefined){
    currentGroup=null;showEvent(events.find(item=>item.id===Number(button.dataset.next)));
  }
});
$('dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
dialog.addEventListener('close',()=>{currentGroup=null;lastFocus?.focus();});

$('comparison').innerHTML=comparison.map(([id,modern,recent])=>{
  const c=countryById[id];
  return `<tr role="row" style="${countryStyle(c)}">
    <td role="cell">${colorDot(c)}${c.name}</td>
    <td role="cell"><span class="comparison-period">Новое время · ${startYear}–1918</span>${escapeHTML(modern)}</td>
    <td role="cell"><span class="comparison-period">Новейшее время · 1919–${endYear}</span>${escapeHTML(recent)}</td>
  </tr>`;
}).join('');
renderCountries();
renderPhaseControls();
renderOverview();
measure();
fitPeriod('all');
let oldViewportWidth=viewport.clientWidth;
let oldBodyHeight=timelineBody.clientHeight;
let layoutFrame=0;
function refreshLayout() {
  if(layoutFrame)return;
  layoutFrame=requestAnimationFrame(()=>{
    layoutFrame=0;
    const newWidth=viewport.clientWidth;
    const newHeight=timelineBody.clientHeight;
    if(newWidth===oldViewportWidth&&newHeight===oldBodyHeight)return;
    const oldCenter=xYear(viewport.scrollLeft+oldViewportWidth/2);
    const oldRatio=scale/minScale;
    const widthChanged=newWidth!==oldViewportWidth;
    oldViewportWidth=newWidth;
    oldBodyHeight=newHeight;
    if(widthChanged){
      measure();
      if(activeRange){fitPeriod(activeRange);return;}
      scale=clamp(minScale*oldRatio,minScale,maximumScale);
    }
    renderTimeline();
    viewport.scrollLeft=yearX(oldCenter)-viewport.clientWidth/2;
    updateView();
  });
}
new ResizeObserver(refreshLayout).observe(timelineBody);

function setPresentation(active) {
  if(presenting===active)return;
  if(active)pageScrollBeforePresentation=window.scrollY;
  presenting=active;
  document.body.classList.toggle('presentation-mode',active);
  const button=$('fullscreen-toggle');
  button.setAttribute('aria-pressed',String(active));
  button.title=active?'Выйти из полноэкранного режима (Esc)':'Открыть в полноэкранном режиме';
  $('fullscreen-label').textContent=active?'Выйти из режима':'На весь экран';
  requestAnimationFrame(()=>{
    if(active)window.scrollTo(0,0);
    else window.scrollTo(0,pageScrollBeforePresentation);
    refreshLayout();
  });
}
$('fullscreen-toggle').addEventListener('click',async ()=>{
  if(presenting){
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
    nativePresentation=false;
    setPresentation(false);
    return;
  }
  setPresentation(true);
  if(!compactScreen.matches&&window.innerHeight>540&&!matchMedia('(pointer: coarse)').matches&&document.documentElement.requestFullscreen){
    try{
      await document.documentElement.requestFullscreen();
      nativePresentation=true;
    }catch{
      // The presentation layout also fills the viewport in embedded browsers.
    }
  }
});
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement)nativePresentation=true;
  else if(nativePresentation){
    nativePresentation=false;
    setPresentation(false);
  }
  refreshLayout();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&presenting&&!document.fullscreenElement&&!dialog.open)setPresentation(false);
});
