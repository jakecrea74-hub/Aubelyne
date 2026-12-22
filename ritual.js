// Les positions sont calculées sur l’appareil en zodiaque tropical.
const signs='Bélier,Taureau,Gémeaux,Cancer,Lion,Vierge,Balance,Scorpion,Sagittaire,Capricorne,Verseau,Poissons'.split(',');
const lenses=['oser dire ce qui te dérange','retrouver un geste familier','mettre des mots sur un silence','te sentir chez toi','être reconnue pour ce que tu fais','retrouver un peu d’ordre','te sentir écoutée autant que tu écoutes','pouvoir faire confiance','prendre du recul','savoir sur qui compter','avoir de la place pour toi','accueillir ce qui te touche'];
const deg=x=>(x%360+360)%360, sign=x=>signs[Math.floor(deg(x)/30)];
function positions(d){
 const A=Astronomy;
 return {sun:A.SunPosition(d).elon,moon:A.EclipticGeoMoon(d).lon,venus:A.Ecliptic(A.GeoVector('Venus',d,true)).elon,phase:A.MoonPhase(d)};
}
function rising(d,lat,lon){
 if(Math.abs(lat)>66)return null;
 const r=Math.PI/180,theta=(Astronomy.SiderealTime(d)*15+lon)*r;
 const eps=(23.43929-.013004*(d.getUTCFullYear()-2000)/100)*r;
 return deg(Math.atan2(Math.cos(theta),-Math.sin(theta)*Math.cos(eps)-Math.tan(lat*r)*Math.sin(eps))/r);
}
function profileFor(parts,city,skip){
 if(!city)return null;
 const local=luxon.DateTime.fromObject({...parts,...(skip?{hour:12,minute:0}:{})},{zone:city.zone});
 if(!local.isValid||(!skip&&local.hour!==parts.hour))throw Error('Vérifie la date et l’heure de naissance.');
 const date=local.toJSDate(),data=positions(date);
 if(skip||local.getPossibleOffsets().length>1){
  const first=positions(local.startOf('day').toJSDate()),last=positions(local.endOf('day').toJSDate());
  for(const key of ['sun','moon','venus'])if(sign(first[key])!==sign(last[key]))data[key]=null;
  data.asc=null;
 }else data.asc=rising(date,city.lat,city.lon);
 return data;
}
const fmtSign=x=>x==null?'Heure à préciser':sign(x);
const phases=['Nouvelle lune','Premier croissant','Premier quartier','Lune gibbeuse croissante','Pleine lune','Lune gibbeuse décroissante','Dernier quartier','Dernier croissant'];
function nightSky(when=new Date()){
 const d=new Date(when);d.setHours(3,0,0,0);if(d>when)d.setDate(d.getDate()-1);
 const sky=positions(d);
 return {...sky,phaseName:phases[Math.round(sky.phase/45)%8],time:d.toLocaleDateString('fr-FR',{day:'numeric',month:'long'})+' · 3 h'};
}
function skyNote(n){
 const sky=n.sky,m=n.natal?.moon;
 if(!sky)return n.astro;
 let note='Une piste pour ce matin, inspirée de ce signe · '+lenses[Math.floor(sky.moon/30)]+'.';
 if(m!=null)note+=' Ta Lune de naissance est en '+sign(m)+'.';
 return note+' '+n.astro;
}
const readKey='aubelyne.lilas.v2';
let remember=false,profile=null,city=null,marks={},selectedMonth=new Date(),draftNight=null;
const stored=()=>[...nights.values()].reverse();
function persist(){
 if(!remember)return;
 try{localStorage.setItem(readKey,JSON.stringify({name:query('#nameInput').value,profile,marks,items:[...nights.entries()],theme:tell.dataset.theme}))}
 catch{remember=false;alert('La sauvegarde a échoué. Les nouvelles entrées restent dans cet onglet seulement.')}
}
function restore(){
 try{
  const state=JSON.parse(localStorage.getItem(readKey));
  if(!state||!Array.isArray(state.items))return false;
  for(const [key,n] of state.items)nights.set(key,n);
  profile=state.profile;marks=state.marks||{};query('#nameInput').value=state.name||'';
  setLook(state.theme||'lilas');remember=true;return true;
 }catch{return false}
}
function act(label,handler,cls='pill'){
 const b=el('button',label);b.type='button';b.className=cls;b.onclick=handler;return b;
}
function handleCity(){
 let serial=0;
 const options=query('#cityOptions'),status=query('#cityStatus');
 cityInput.oninput=async()=>{
  city=null;const key=cityInput.value.trim(),mine=++serial;
  options.replaceChildren();status.textContent='';
  if(key.length<2)return;
  await new Promise(resolve=>setTimeout(resolve,300));if(mine!==serial)return;
  try{
   const res=await fetch('/cities?q='+encodeURIComponent(key)),list=await res.json();
   if(serial!==mine)return;
   status.textContent=list.length?'Choisis ta ville':'Essaie une ville voisine ou passe cette étape.';
   for(const c of list){
    const label=c.name+' · '+c.country+' '+c.region;
    options.append(act(label,()=>{city=c;cityInput.value=c.name;status.textContent=label+' · '+c.zone;options.replaceChildren()}));
   }
  }catch{status.textContent='Recherche indisponible. Tu peux continuer sans profil.'}
 };
 query('#makeChart').onclick=()=>{
  if(!city){status.textContent='Choisis une ville dans la liste ou continue sans profil.';cityInput.focus();return}
  try{
   profile=profileFor({year:+wheelVal('wYear'),month:MONTHS.indexOf(wheelVal('wMonth'))+1,day:+wheelVal('wDay'),hour:+wheelVal('wHour'),minute:+wheelVal('wMin')},city,unknownTime);
   show('ciel');
  }catch{status.textContent='Vérifie la date et l’heure ou continue sans profil.'}
 };
 query('#skipChart').onclick=()=>{if(editingProfile){editingProfile=false;show('app-home');openInside('me');return}profile=null;show('attente')};
}
function chart(){
 const host=query('#birthMap');host.replaceChildren();
 if(!profile){host.textContent='Complète tes informations de naissance pour voir ton profil.';return}
 for(const [label,key,meaning] of [['Soleil','sun','ta façon de t’affirmer'],['Lune','moon','ce qui te rassure'],['Vénus','venus','ta façon de montrer ton affection'],['Ascendant','asc','ta première réaction face à la nouveauté']]){
  const card=el('div','');card.className='card';const value=el('span','');
  value.append(el('b',label+' · '+fmtSign(profile[key])),el('small',profile[key]==null?'Position incertaine':meaning));card.append(value);host.append(card);
 }
}
const themes={
 pursuit:['Une course sans répit','La poursuite peut évoquer une pression qui ne te laisse pas souffler.'],
 flight:['Au-dessus du sol','Voler peut évoquer le plaisir de retrouver de la liberté ou la crainte de perdre tes repères.'],
 late:['Le départ manqué','Voir partir le train ou l’avion peut rappeler la peur de laisser passer une occasion.'],
 lost:['Chercher ton chemin','Ne plus savoir où aller peut faire écho à une décision qui reste en suspens.'],
 test:['Face à une épreuve','Se présenter sans être prête peut rappeler la peur de décevoir, même longtemps après la fin des études.'],
 reunion:['Des retrouvailles','Retrouver quelqu’un peut faire revenir un geste familier et la sensation d’être attendue.'],
 fall:['La chute','Perdre ses appuis peut rappeler ce moment où quelque chose échappe à notre contrôle.'],
 voice:['Des mots qui restent bloqués','Vouloir parler sans y arriver peut évoquer la frustration de ne pas être entendue.'],
 home:['La maison d’autrefois','Revenir dans une maison connue peut réveiller le souvenir de la personne que tu étais alors.'],
 work:['Sous pression','Le regard des autres au travail peut prendre beaucoup de place, même après la journée.'],
 ocean:['La force des vagues','Une vague qui arrive sans prévenir peut rappeler une émotion qu’on n’a pas eu le temps de voir venir.']
};
const patterns=[/poursui|enfuir|pourchass/i,/je volais|je vole |dans les airs/i,/en retard|raté (?:le|mon) (?:train|avion)/i,/perdu[e]? dans|mon chemin/i,/examen|contrôle de maths/i,/retrouvé|retrouvais/i,/tombais|chute|le vide/i,/aucun son|plus parler/i,/maison de mon enfance/i,/collègues?|bureau|travail/i,/vagues?/i];
function enrich(n){
 n.sky=nightSky();n.natal=profile;n.created=Date.now();n.id=crypto.randomUUID();
 const index=patterns.findIndex(re=>re.test(n.text));
 if(index>=0&&n.title==='Une première piste') [n.title,n.opening]=Object.values(themes)[index];
 return n;
}
const motifs=[['Mon ex',/\bex\b/i],['Ma mère',/ma mère|maman/i],['Mon père',/mon père|papa/i],['Mon chat',/\bchat(?:te|on)?\b/i],['Mon chien',/\bchien(?:ne)?\b/i],['La maison',/maison/i],['La mer',/\bmer\b|plage|vagues/i],['Le train',/\btrain\b/i],['Le café',/café/i],['La cuisine',/cuisine/i],['La porte',/porte\b/i]];
function tags(n){
 return [...new Set([...(n.tags||[]),...stored().filter(o=>o.created<n.created).flatMap(o=>o.tags||[]).filter(t=>(' '+n.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ')+' ').includes(' '+t.toLowerCase()+' ')),...motifs.filter(([,re])=>re.test(n.text)).map(x=>x[0])])];
}
function memory(n){
 const prev=stored().filter(o=>o.id!==n.id&&o.created<=n.created);
 for(const tag of tags(n)){
   const earlier=prev.find(o=>tags(o).some(t=>t.toLowerCase()===tag.toLowerCase()));
   if(earlier)return {earlier,tag};
 }
 if(n.vector){
   const ranked=prev.filter(o=>o.vector).map(o=>[o,o.vector.reduce((s,v,i)=>s+v*n.vector[i],0)]).sort((a,b)=>b[1]-a[1]);
   if(ranked[0]?.[1]>.58)return {earlier:ranked[0][0],tag:'Rapprochement proposé par l’IA'};
 }
}
const responseSets={
 trust:[['Le mensonge','Ce qui fait mal, c’est peut-être d’avoir cru à une histoire qui, dans le rêve, ne tenait plus. Tu peux avoir besoin de clarté aujourd’hui sans devoir rouvrir cette relation.','Je peux prendre mon doute au sérieux sans en faire une preuve.'],['Me sentir remplacée','Cette scène touche peut-être à la place que tu pensais avoir. Ce qui te manque, c’est peut-être de sentir que tu comptes pour quelqu’un.','Je peux avoir besoin de compter pour quelqu’un.'],['La personne impliquée','Si une autre personne t’était proche, le rêve touche peut-être aussi à cette relation. Le sentiment de déception peut être double.','Je peux distinguer ce que j’ai rêvé de ce que je sais.']],
 loss:[['Le vide à la maison','Ce sont parfois les petits moments qui rendent une absence si concrète. Une pièce paraît soudain différente quand une présence familière manque.','Je peux apprécier les petites habitudes qui comptent pour moi.'],['Ne rien pouvoir faire','La scène te laisse peut-être avec une impression d’impuissance. Ce qui arrive dans un rêve ne dit rien de ta capacité à prendre soin de ceux que tu aimes.','Je n’ai pas à me reprocher ce qui arrive dans un rêve.'],['Le réveil','Le contraste entre ce que tu venais de vivre et le retour au présent peut expliquer pourquoi l’émotion a persisté.','Je peux revenir doucement à ce qui est là, maintenant.']],
 general:[['Une présence','Ce qui compte peut être ce que tu ressentais aux côtés de cette personne. Il suffit parfois d’une voix pour retrouver une sensation oubliée.','Je peux garder la douceur d’un souvenir.'],['Le lieu','Un endroit peut rappeler toute une période de ta vie. Ce qui a changé dans ce décor est parfois aussi parlant que ce que tu reconnais.','Je peux revenir à un souvenir sans y rester.'],['Mon émotion','Le rêve a peut-être donné une forme à quelque chose que tu avais du mal à nommer. Garde le mot qui décrit le mieux ce que tu ressens.','Je peux prendre le temps de comprendre ce que je ressens.']]
};
function optionsFor(n){
 if(/tromp|infid|trahi/i.test(n.text)&&/meilleure (amie|copine)/i.test(n.text))return [...responseSets.trust.slice(0,2),['Que ce soit avec ma meilleure amie','Après une peine de cœur, tu aurais peut-être appelé ta meilleure amie. Dans ton rêve, elle fait partie de ce qui te blesse. Vers qui aurais-tu voulu te tourner ?','J’ai le droit de chercher du réconfort auprès de quelqu’un en qui j’ai confiance.']];
 return /tromp|infid|trahi/i.test(n.text)?responseSets.trust:/mort|mour|décéd|disparu/i.test(n.text)?responseSets.loss:responseSets.general}
function summaryFor(n){return n.answer?.[2]||'Je peux garder ce qui me parle et laisser le reste.'}
function addFold(host,label,copy){
 const d=el('details','');d.append(el('summary',label),el('p',copy));host.append(d);return d;
}
function rememberNight(n){
 if(!nights.has(n.id))nights.set(n.id,n);
 persist();
}
function chapters(n,host,onboard=false,step=0){
 const data=memory(n);
 const names=['Ta première lecture','Ce qui te touche','Une autre façon de le voir','Le fil de tes nuits','Le lien avec l’astrologie','À garder aujourd’hui'];
 const headings=[n.title,'Qu’est-ce qui te reste en tête ?',n.answer?.[0]||'Un détail à écouter',data?.tag||'Un souvenir à retrouver','La Lune en '+sign(n.sky.moon),'Ta phrase du matin'];
 const page=onboard?pageOf('lecture'):q('#read');
 const label=onboard?page.querySelector('.kick'):q('#labelRead');
 const title=onboard?page.querySelector('h3'):q('#readTitle');
 label.textContent=names[step]+' · '+(step+1)+' / 6';title.textContent=headings[step];
 host.replaceChildren();host.classList.toggle('coffee',step===0&&n.text===example);
 const progress=el('div','');progress.className='beads';
 names.forEach((v,i)=>{const dot=el('i','');if(i<=step)dot.className='lit';progress.append(dot)});host.append(progress);
 const jump=i=>chapters(n,host,onboard,i);
 const para=t=>{if(t)host.append(el('p',t))};
 if(onboard){
  page.querySelector('.backbtn').onclick=e=>{e.stopPropagation();if(step)jump(step-1);else show('symboles','back')};
  query('#echoNight').hidden=true;
 }
 if(step===0){
   para(n.opening);para(n.reflection);addFold(host,'Relire mes mots',n.text);
   const more=addFold(host,'Explorer avec l’IA','Si tu actives cette option, les 800 premiers caractères de ce rêve seront analysés sur le serveur de test. Le texte n’y est pas enregistré. Le modèle recherche un thème et des ressemblances avec tes autres rêves analysés.');
   const run=act('Analyser ce rêve',async()=>{
    run.disabled=true;run.textContent='Recherche en cours…';
    try{
     const result=await fetch('/meaning',{method:'POST',headers:{'Content-Type':'application/json','X-Aubelyne':'1'},body:JSON.stringify({text:n.text.slice(0,800)}),signal:AbortSignal.timeout(35000)});
     if(!result.ok)throw Error();
     const {vector,topic}=await result.json();n.vector=vector;n.topic=topic;persist();
     run.replaceWith(el('p',themes[topic]?.[1]||'Aucun thème assez précis. Tes mots restent le point de départ.'));
    }catch{run.disabled=false;run.textContent='IA indisponible · Réessayer'}
   });
   if(n.vector)more.append(el('p',themes[n.topic]?.[1]||'Aucun thème assez précis.'));else more.append(run);
 }else if(step===1){
   para(n.detail?'« '+n.detail+' »':'Choisis ce qui te parle le plus.');
   for(const answer of optionsFor(n)){
    const b=act(answer[0],()=>{n.answer=answer;persist();jump(2)},'pick');
    b.setAttribute('aria-pressed',String(n.answer?.[0]===answer[0]));host.append(b);
   }
 }else if(step===2){
   para(n.answer?.[1]||'Tu n’as pas besoin de trouver une réponse ce matin. Tu peux noter ce que cette scène évoque pour toi, puis y revenir plus tard.');
   const note=el('textarea','');note.placeholder='Ça me rappelle…';note.ariaLabel='Ma réflexion';note.value=n.note||'';note.maxLength=800;note.oninput=()=>{n.note=note.value;persist()};host.append(note);
 }else if(step===3){
   if(data){
    para('Tu avais écrit le '+data.earlier.stamp+'…');para('« '+data.earlier.text.slice(0,170)+(data.earlier.text.length>170?'…':'')+' »');
    para('Et cette fois…');para('« '+n.text.slice(0,160)+(n.text.length>160?'…':'')+' »');
   }else para('Ajoute un prénom, un lieu ou un symbole. Tu pourras suivre ses apparitions dans ton journal.');
   const tag=el('input','');tag.placeholder='Un prénom, un lieu…';tag.ariaLabel='Mot à retrouver';tag.maxLength=40;
   const cloud=el('div','');cloud.className='tagCloud';
   const render=()=>{cloud.replaceChildren();for(const t of tags(n))cloud.append(el('span',t))};render();
   const add=act('Ajouter',()=>{const t=tag.value.trim();if(t){n.tags=[...new Set([...(n.tags||[]),t])];tag.value='';persist();render()}});
   host.append(cloud,tag,add);
 }else if(step===4){
   para(n.sky.phaseName+' · '+n.sky.time);para(skyNote(n));
 }else{
   const phrase=el('p',summaryFor(n));phrase.className='takeaway';host.append(phrase);
   const keep=act(n.saved?'Phrase gardée ✓':'Garder cette phrase',()=>{n.saved=!n.saved;keep.textContent=n.saved?'Phrase gardée ✓':'Garder cette phrase';persist()});host.append(keep);
   if(n.note)addFold(host,'Ma réflexion',n.note);
 }
 const advance=()=>{if(step<5){jump(step+1);return}rememberNight(n);if(onboard)show('engagement');else openInside('journal')};
 const text=['Approfondir ma lecture',n.answer?'Continuer':'Continuer sans choisir','Retrouver le fil','Découvrir le lien avec la Lune','Ma phrase du matin','Garder dans mon journal'][step];
 if(onboard){const next=query('#chapterNext');next.textContent=text;next.onclick=advance}
 else{host.append(act(text,advance,'cta'));if(step)host.append(act('Précédent',()=>jump(step-1)))}
 if(step<5)host.append(act(onboard?'Garder ma lecture et continuer':'Retour au journal',()=>{rememberNight(n);if(onboard)show('engagement');else openInside('journal')},'quiet'));
 page.scrollTop=0;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)host.animate([{opacity:.25,transform:'translateY(14px)'},{}],{duration:420,easing:'ease-out'});
}
function showAstro(natal){
 const s=nightSky(),a=q('#astroCopy');
 a.replaceChildren();
 const add=t=>a.append(el('p',t));
 q('#astroTitle').textContent=natal?'À ma naissance':s.phaseName;
 if(natal){
  if(!profile){add('Il manque tes informations de naissance.');a.append(act('Compléter mon profil',()=>{editingProfile=true;show('date')}));return}
  for(const [key,label] of [['sun','Soleil'],['moon','Lune'],['venus','Vénus'],['asc','Ascendant']])add(label+' · '+fmtSign(profile[key]));
  if(profile.moon!=null)add('Une piste associée à ce signe · '+lenses[Math.floor(profile.moon/30)]+'.');
 }else{
  add(s.time+' · Heure locale');add('Lune en '+sign(s.moon)+' · Vénus en '+sign(s.venus));
  add('Une piste pour ce matin : '+lenses[Math.floor(s.moon/30)]+'.');
  if(profile?.moon!=null){
    const dist=Math.round(Math.abs(deg(s.moon-profile.moon+180)-180));
    add('La Lune se trouvait à '+dist+'° de ta Lune de naissance.');
  }
 }
}
const morningIdeas=['Quel geste t’a fait du bien hier ?','De quoi as-tu besoin avant de commencer ta journée ?','Quel souvenir aimerais-tu garder de cette semaine ?','Qui aimerais-tu appeler aujourd’hui ?','Où te sens-tu à ta place en ce moment ?','Quelle petite habitude te manque ?','Qu’est-ce qui t’a surprise ces derniers jours ?'];
function ritual(){
 openInside('ritual');
 const root=q('#daily');root.replaceChildren();
 const today=new Date(),key=today.toDateString(),s=nightSky();
 root.append(el('small',s.phaseName+' · '+sign(s.moon)),el('h2','Comment te sens-tu ?'));
 const choices=el('div',''),note=el('textarea',''),saved=el('p','');
 let mood=marks[key]?.mood;
 for(const word of ['Sereine','Nostalgique','Fatiguée','Troublée','Légère']){
  const b=act(word,()=>{mood=word;for(const c of choices.children)c.setAttribute('aria-pressed',String(c===b))});
  b.setAttribute('aria-pressed',String(word===mood));choices.append(b);
 }
 note.value=marks[key]?.note||'';note.placeholder='Quelques mots, si tu veux…';note.maxLength=800;
 const question=morningIdeas[today.getDay()];note.ariaLabel=question;
 root.append(choices,el('h2',question),note,act('Garder mon ressenti',()=>{
   marks[key]={mood:mood||'',note:note.value.trim()};persist();
   saved.textContent=remember?'Enregistré sur cet appareil.':'Gardé pour cette visite. Active la sauvegarde dans Moi pour le retrouver demain.';
 },'cta'),saved,el('p','Lune en '+sign(s.moon)+' · '+lenses[Math.floor(s.moon/30)]+'.'),act('Voir mon bilan',()=>openInside('review')));
}
function review(){
 const root=q('#reviewBody');root.replaceChildren();
 const list=stored(),week=list.filter(n=>Date.now()-n.created<7*864e5);
 const count=week.length;
 root.append(el('small','Ces 7 derniers jours'),el('h2',count+' rêve'+(count>1?'s':'')+' raconté'+(count>1?'s':'')));
 const moods=Object.entries(marks).filter(([date])=>Date.now()-new Date(date).getTime()<7*864e5);
 for(const [key,m] of moods.reverse())root.append(el('p',new Date(key).toLocaleDateString('fr-FR',{weekday:'long'})+' · '+[m.mood,m.note].filter(Boolean).join(' — ')));
 const love=week.filter(n=>n.area==="L'amour"||/\bex\b|couple|conjoint|copain|copine|mari\b/i.test(n.text));
 if(love.length){const d=addFold(root,'Mes relations cette semaine','Qu’est-ce qui revient dans ces scènes ?');love.forEach(n=>d.append(act(n.title,()=>displayNight(n))))}
 const month=list.filter(n=>Date.now()-n.created<=29.53*864e5);
 if(month.length){
  const d=addFold(root,'Un cycle lunaire · 29,5 jours','Les phases observées à 3 h, les matins où tu as écrit.');
  for(const phase of phases){const total=month.filter(n=>n.sky.phaseName===phase).length;if(total)d.append(el('p',phase+' · '+total))}
 }
 root.append(el('h2','Ce qui revient'));
 const groups=new Map();
 for(const n of list)for(const t of tags(n)){
  const key=t.toLocaleLowerCase('fr');if(!groups.has(key))groups.set(key,{title:t,items:[]});
  if(!groups.get(key).items.includes(n))groups.get(key).items.push(n);
 }
 if(!groups.size)root.append(el('p','Ajoute un prénom ou un lieu dans ta lecture pour retrouver ici les nuits qui se répondent.'));
 for(const {title,items} of [...groups.values()].sort((a,b)=>b.items.length-a.items.length)){
  const d=el('details','');d.append(el('summary',title+' · '+items.length));
  items.forEach(n=>d.append(act(n.stamp+' · '+n.text.slice(0,68),()=>displayNight(n),'pick')));root.append(d);
 }
 const favorites=list.filter(n=>n.saved);
 if(favorites.length){root.append(el('h2','Mes phrases'));favorites.forEach(n=>root.append(act(summaryFor(n),()=>displayNight(n),'pick')))}
}
function storageUI(){
 q('#storage').textContent=remember?'Sur cet appareil':'Cette visite seulement';
 q('#enable').hidden=remember;
 q('#remove').hidden=!remember&&!nights.size&&!Object.keys(marks).length;
 q('#storageText').textContent=remember?'La sauvegarde reste dans ce navigateur.':'Le journal s’efface si tu recharges la page.';
}
function installRitual(){
 handleCity();
 query('#saveHere').onclick=()=>{remember=true;persist();if(remember)show('paywall')};
 q('#enable').onclick=()=>{remember=true;persist();storageUI()};
 q('#remove').onclick=()=>{
  if(confirm('Effacer ce journal, tes notes et ton profil de ce navigateur ?')){
   localStorage.removeItem(readKey);location.replace('/');
  }
 };
 q('#eraseOne').onclick=()=>{
  if(confirm('Supprimer ce rêve et sa lecture de ton journal ?')){
    nights.delete(q('#read').dataset.night);
    persist();openInside('journal');
  }
 };
 q('#editProfile').onclick=()=>{editingProfile=true;show('date')};
 q('#prevMonth').onclick=()=>{selectedMonth=new Date(selectedMonth.getFullYear(),selectedMonth.getMonth()-1,1);calendar()};
 q('#nextMonth').onclick=()=>{selectedMonth=new Date(selectedMonth.getFullYear(),selectedMonth.getMonth()+1,1);calendar()};
 q('#noDream').onclick=ritual;
}
let editingProfile=false;
function onChapter(){
 const n=enrich(readNight(dreamText.value.trim(),chosen('emotion'),query('#echoNight p').textContent,chosen('domaine')));
 draftNight=n;chapters(n,query('.lecture'),true);
 pageOf('bienvenue').querySelector('.card span').textContent=n.title;
 pageOf('bienvenue').querySelector('.card small').textContent=n.stamp;
}
