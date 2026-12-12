/* Conversão de fichas 5e para Daggerheart e janela com a ficha de um monstro.
   Fica dentro de uma função para não bater com nomes das páginas. */
const Ficha=(()=>{

const TYPES={standard:['Padrão',2],bruiser:['Brutamontes',4],skulk:['Furtivo',2],ranged:['À Distância',2],solo:['Solo',5],leader:['Líder',3],support:['Suporte',1],horde:['Horda',2],minion:['Lacaio',1],social:['Social',1]};
/* por tier: dificuldade, limiar maior, severo, PV, estresse, ataque, dano médio */
const T={
bruiser:[[13,8,15,6,3,1,9],[15,14,28,7,4,2,14],[17,22,40,7,4,3,18],[19,36,70,8,5,4,32]],
horde:[[11,6,11,6,3,-1,7],[14,10,20,5,3,0,11],[16,18,32,6,4,1,16],[17,25,45,8,5,2,24]],
leader:[[14,7,14,6,3,3,8],[16,13,26,6,4,3,13],[17,22,38,7,5,4,18],[20,35,68,8,6,6,32]],
minion:[[11,0,0,1,1,-1,3],[13,0,0,1,1,0,5],[15,0,0,1,1,0,7],[18,0,0,1,1,2,11]],
ranged:[[11,4,7,3,2,1,7],[15,8,16,5,3,3,13],[17,18,31,5,4,3,18],[19,25,45,4,3,4,26]],
skulk:[[12,5,9,4,2,1,6],[14,9,18,4,3,2,11],[16,16,30,5,4,3,14],[18,26,48,6,4,5,24]],
social:[[12,4,8,3,4,-4,4],[14,8,16,4,3,-2,6],[16,16,32,6,5,0,13],[18,25,45,6,5,2,22]],
solo:[[13,8,15,8,3,3,11],[15,13,25,9,5,3,15],[18,20,35,10,5,4,22],[20,35,65,10,6,7,32]],
standard:[[12,5,9,4,3,1,6],[14,9,18,4,3,1,12],[17,18,35,6,4,3,15],[19,27,50,6,4,4,24]],
support:[[13,5,9,4,4,2,5],[14,9,18,4,5,2,8],[17,17,33,5,5,2,13],[19,26,45,5,4,5,23]]};
/* médias aproximadas de monstros 5e: ND, CA, PV, ataque, dano */
const CR=[[0,12,5,3,2],[.125,12,10,3,4],[.25,13,15,4,5],[.5,13,25,4,8],[1,13,32,4,11],[2,14,48,4,16],[3,14,65,5,22],[5,15,100,6,33],[8,16,130,7,48],[11,17,165,8,65],[14,18,185,9,78],[17,19,220,11,100],[20,19,300,12,130],[24,21,450,15,200],[30,23,600,17,300]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const parseCR=s=>{const m=String(s).match(/(\d+)\s*\/\s*(\d+)/);return m?m[1]/m[2]:parseFloat(s)};
function expect(cr){let i=CR.findIndex(r=>r[0]>=cr);if(i<0)return CR.at(-1);if(i==0)return CR[0];const a=CR[i-1],b=CR[i],f=(cr-a[0])/(b[0]-a[0]);return a.map((v,k)=>v+(b[k]-v)*f)}
const tierOfCR=c=>c<=2?1:c<=7?2:c<=14?3:4;
const tierOfLevel=l=>l<=1?1:l<=4?2:l<=7?3:4;
const SEC=[[/^(legendary actions|a[çc][õo]es lend[áa]rias)$/i,'legend'],[/^(bonus actions|a[çc][õo]es b[ôo]nus)$/i,'bonus'],[/^(reactions|rea[çc][õo]es)$/i,'react'],[/^(actions|a[çc][õo]es)$/i,'action'],[/^(traits|tra[çc]os|caracter[íi]sticas)$/i,'trait']];
const STAT=/^(armor class|classe de armadura|ac\b|ca\b|hit points|pontos de vida|hp\b|pv\b|speed|deslocamento|str\b|for\b|saving|testes|salvaguardas|skills|per[íi]cias|damage (vulnerab|resist|immun)|resist[êe]nc|imunidade|vulnerab|condition|senses|sentidos|languages|idiomas|challenge|n[íi]vel de desafio|desafio|cr\b|nd\b|proficiency|b[ôo]nus de prof|initiative|iniciativa|\d)/i;
function parse(text){
 const t=text.replace(/\r/g,'').replace(/[−–]/g,'-').replace(/([a-zà-ÿ.!)\d])(?=[A-ZÀ-Ý](?:[a-zà-ÿ]| [a-zà-ÿ]))/g,'$1\n');
 const lines=t.split('\n').map(s=>s.trim()).filter(Boolean);
 const g=re=>(t.match(re)||[])[1];
 const o={name:lines[0]||'Sem nome',kind:lines[1]||'',
  ac:+g(/(?:armor class|classe de armadura|\bAC\b|\bCA\b)\s*:?\s*(\d+)/i)||0,
  hp:+g(/(?:hit points|pontos de vida|\bHP\b|\bPV\b)\s*:?\s*(\d+)/i)||0,
  cr:g(/(?:challenge rating|challenge|n[íi]vel de desafio|desafio|\bCR\b|\bND\b)\s*:?\s*(\d+(?:\s*\/\s*\d+)?)/i)||'',
  skills:g(/(?:^|\n)\s*(?:skills|per[íi]cias)\s*:?\s*([^\n]+)/i)||'',
  speed:g(/(?:^|\n)\s*(?:speed|deslocamento)\s*:?\s*([^\n]+)/i)||'',
  resist:g(/(?:^|\n)\s*(?:damage resistances|resist[êe]ncias? a danos?)\s*:?\s*([^\n]+)/i)||'',
  immune:g(/(?:^|\n)\s*(?:damage immunities|imunidades? a dano)\s*:?\s*([^\n]+)/i)||'',
  entries:[]};
 let sec='trait',cur=null,prev='';
 for(const l of lines.slice(1)){
  const s=SEC.find(x=>x[0].test(l));
  if(s){sec=s[1];cur=null;prev='';continue}
  const m=l.match(/^([A-ZÀ-Ý][^.:]{1,60}?(?:\s*\([^)]*\))?)[.:]\s+(.+)/);
  if(m&&!STAT.test(l)&&m[1].replace(/\(.*\)/,'').trim().split(/\s+/).length<=6&&!/^(ataque corpo|ataque [àa] |melee|ranged|hit|acerto|dano|miss|falha|failure|success|sucesso)\b/i.test(m[1])&&(!cur||/[.!)]$/.test(prev))){cur={sec,name:m[1],text:m[2]};o.entries.push(cur)}
  else if(STAT.test(l)&&!cur){}
  else if(cur)cur.text+=' '+l;
  prev=l;
 }
 const attacks=[];
 for(const e of o.entries){
  const x=e.text;
  const hit=x.match(/\+\s*(\d+)\s*(?:to hit|para (?:acertar|atingir))/i)||x.match(/(?:attack roll|(?:jogada|rolagem) de ataque|to hit|para (?:acertar|atingir))\s*:?\s*\+\s*(\d+)/i);
  const dm=[...x.matchAll(/(\d+)\s*\((\d+)d(\d+)(?:\s*[+-]\s*\d+)?\)/g)];
  e.dmg=dm.reduce((a,d)=>a+ +d[1],0);e.die=dm[0]?+dm[0][3]:0;
  if(hit&&e.sec!='legend'){
   const ft=(re)=>{const m=x.match(re);if(!m)return 0;const n=parseFloat(m[1].replace(',','.'));return /^m/i.test(m[2])?n*10/3:n};
   const range=ft(/(?:range|dist[âa]ncia|alcance)\s*(\d+(?:[.,]\d+)?)\s*\/\s*\d+(?:[.,]\d+)?\s*(ft|feet|p[ée]s|metros|m\b)/i);
   const reach=ft(/(?:reach|alcance)\s*(\d+(?:[.,]\d+)?)\s*(ft|feet|p[ée]s|metros|m\b)/i);
   attacks.push({name:e.name,hit:+hit[1],dmg:e.dmg||+g(/(?:Hit|Acerto):\s*(\d+)/i)||0,die:e.die||8,range,reach,
    mag:!/slashing|piercing|bludgeoning|cortante|perfurante|concuss|contundente/i.test(x)&&/fire|cold|necrotic|radiant|psychic|force|lightning|fogo|frio|g[ée]lido|necr[óo]tico|radiante|ps[íi]quico|energ|el[ée]trico/i.test(x)});
   e.isAttack=true;
  }
 }
 attacks.sort((a,b)=>b.dmg-a.dmg);o.attacks=attacks;o.atk=attacks.length?Math.max(...attacks.map(a=>a.hit)):0;
 const multi=o.entries.find(e=>/multiattack|ataques? m[úu]ltiplos?|multiataque/i.test(e.name));
 let n=1;if(multi){const w=multi.text.match(/\b(two|three|four|five|dois|duas|tr[êe]s|quatro|cinco|[2-5])\b/i);const k=w?w[1].toLowerCase():'two';n=+k||{two:2,dois:2,duas:2,three:3,'três':3,tres:3,four:4,quatro:4,five:5,cinco:5}[k]||2}
 o.multi=multi?n:1;
 const area=Math.max(0,...o.entries.filter(e=>!e.isAttack&&e.sec=='action').map(e=>e.dmg));
 o.dpr=Math.round(Math.max((attacks[0]?.dmg||0)*n,area));
 return o;
}
function suggest(o){
 const all=o.entries.map(e=>e.name+' '+e.text).join(' ')+' '+o.kind+' '+o.name,cr=parseCR(o.cr)||0,x=expect(cr),a=o.attacks[0];
 const has=re=>re.test(all);
 if(o.entries.some(e=>e.sec=='legend')||has(/legendary resistance|resist[êe]ncia lend/i))return['solo','tem ações ou resistência lendária'];
 if(has(/\bswarm\b|enxame/i))return['horde','é um enxame'];
 if(cr<=.125)return['minion','ND muito baixo, cai com um golpe'];
 if(has(/leadership|lideran[çc]a|rally|comandar aliados|battle cry|grito de guerra/i))return['leader','comanda aliados'];
 if(has(/healing word|cure wounds|curar ferimentos|palavra curativa|\bheals?\b|\bcura\b/i))return['support','cura ou fortalece aliados'];
 if(has(/nimble escape|fuga [áa]gil|sneak attack|ataque furtivo|shadow stealth|furtividade nas sombras|ambusher|emboscad/i))return['skulk','usa emboscada ou mobilidade furtiva'];
 if(has(/spellcasting|conjura[çc][ãa]o/i)||(a&&a.range&&!a.reach))return['ranged','ataca principalmente de longe'];
 if(o.hp>=x[2]*1.1&&o.ac<=x[1])return['bruiser','muitos PV e golpes pesados para o ND'];
 if(/\b(huge|gargantuan|enorme|imens[oa])\b/i.test(o.kind)&&o.hp>=x[2]*.9&&a?.reach)return['bruiser','criatura enorme, resistente e de combate próximo'];
 return['standard','sem função marcante'];
}
function dice(avg,n,die){
 const ds=[12,10,8,6,4];let d=[4,6,8,10,12,20].includes(die)?die:8;
 let mod=Math.round(avg-n*(d+1)/2);
 for(const k of ds){if(mod>=0)break;if(k<d){d=k;mod=Math.round(avg-n*(d+1)/2)}}
 return `${n}d${d}${mod>0?'+'+mod:''}`;
}
const rangeName=a=>!a?'Corpo a Corpo':a.range&&!a.reach?(a.range>=100?'Distante':'Próximo'):a.reach>=10?'Muito Próximo':'Corpo a Corpo';
function convert(o,type,tier,pcs){
 const [dif,maj,sev,hp,st,atk,dmg]=T[type][tier-1],cr=parseCR(o.cr)||0,x=expect(cr);
 const nudge=(v,e,div)=>v&&e?clamp(Math.round((v-e)/div),-2,2):0;
 const r={name:o.name,type,tier,dif:dif+nudge(o.ac,x[1],2),maj,sev,
  hp:type=='minion'?1:Math.max(3,hp+(o.hp?clamp(Math.round(Math.log2(o.hp/x[2])*2),-2,2):0)),
  st,atk:atk+nudge(o.atk,x[3],2),avg:dmg*(o.dpr?clamp(o.dpr/x[4],.85,1.15):1),features:[],left:[],exp:[]};
 const holds=t=>/grappl|restrain|agarrad|impedid|contid/i.test(o.entries.find(e=>e.name==t.name)?.text||'');
 const a=o.attacks.find(t=>!holds(t))||o.attacks[0];
 r.weapon=a?a.name.replace(/\s*\(.*\)/,''):'Ataque';r.range=rangeName(a);r.dtype=a?.mag?'mág':'fís';
 r.damage=type=='minion'?String(Math.round(r.avg)):dice(r.avg,tier,a?.die);
 const nm=o.name,F=(name,kind,text,pri=5)=>{if(!r.features.some(f=>f.name.startsWith(name)))r.features.push({name,kind,text,pri})};
 const area=`${tier}d8${tier>1?'+'+(tier-1)*3:''}`;
 if(type=='minion'){F(`Lacaio (${[3,5,7,11][tier-1]+2})`,'Passiva',`${nm} é derrotado ao sofrer qualquer dano. A cada ${[3,5,7,11][tier-1]+2} de dano causado, derrote um Lacaio adicional ao alcance do ataque.`,0);
  F('Ataque em Grupo','Ação',`Gaste 1 Medo para escolher um alvo e colocar em destaque todos os ${nm} a distância Próxima dele. Eles se aproximam e fazem uma única rolagem de ataque. Se acertar, cada um causa ${r.damage} de dano ${r.dtype}, somado.`,0)}
 if(type=='horde')F(`Horda (${dice(r.avg/2,Math.max(1,tier-1),6)})`,'Passiva',`Quando metade ou mais dos PV de ${nm} estiverem marcados, o ataque padrão passa a causar ${dice(r.avg/2,Math.max(1,tier-1),6)}.`,0);
 if(type=='solo'){const n=o.entries.some(e=>e.sec=='legend')?3:2;F(`Implacável (${n})`,'Passiva',`${nm} pode ser colocado em destaque até ${n} vezes por turno do Mestre. Gaste Medo normalmente.`,0)}
 if(type=='leader')F('Ao Meu Comando','Ação',`Marque 1 Estresse para colocar em destaque até 2 aliados a distância Distante.`,1);
 const save=t=>/dexterity|destreza/i.test(t)?'Agilidade':/wisdom|sabedoria/i.test(t)?'Instinto':/charisma|carisma/i.test(t)?'Presença':/intelligence|intelig/i.test(t)?'Conhecimento':'Força';
 const cond=t=>/paralyz|paralisad|stunned|atordoad|restrain|contid|impedid|grappl|agarrad/i.test(t)?'fica Contido':/prone|ca[íi]d|derrubad/i.test(t)?'é derrubado e fica Vulnerável':/poisoned|envenenad|frighten|amedrontad|blind|ceg/i.test(t)?'fica Vulnerável':'';
 const R=[
  [/swallow|engolir/i,e=>F('Engolir','Ação',`Gaste 1 Medo para fazer um ataque padrão contra um alvo que ${nm} mantém Contido. Se acertar, o alvo é engolido: fica Contido e Vulnerável e sofre ${tier}d6 de dano mágico a cada destaque de ${nm}. Se ${nm} sofrer dano Severo, regurgita o alvo.`,2)],
  [/multiattack|ataques? m[úu]ltiplos?|multiataque/i,e=>F('Golpes Múltiplos','Ação',`Marque 1 Estresse para fazer um ataque padrão contra até ${clamp(o.multi,2,3)} alvos ao alcance.`,2)],
  [/legendary resistance|resist[êe]ncia lend/i,e=>F('Vontade Inabalável','Reação',`Quando ${nm} falhar numa rolagem de reação, marque 1 Estresse para ter sucesso.`,2)],
  [/frightful presence|presen[çc]a (aterradora|assustadora|amedrontadora)/i,e=>F('Presença Aterradora','Ação',`Gaste 1 Medo. Personagens a distância Próxima fazem uma rolagem de reação de Presença. Quem falhar perde 1 Esperança e fica Vulnerável até ter sucesso em uma rolagem.`,2)],
  [/regenera/i,e=>F('Regeneração','Reação',`Ao ser colocado em destaque, ${nm} recupera 1 PV. Dano de um tipo que anule a regeneração impede isso até o próximo destaque.`,3)],
  [/pack tactics|t[áa]ticas? de (matilha|bando|grupo)/i,e=>F('Táticas de Bando','Passiva',`Se outro aliado estiver Corpo a Corpo com o alvo, o ataque causa +${tier}d4 de dano.`,3)],
  [/magic resistance|resist[êe]ncia [àa] magia/i,e=>F('Resistência Arcana','Passiva',`${nm} tem resistência a dano mágico.`,3)],
  [/undead fortitude|fortitude (morta|de morto)/i,e=>F('Teimosia Morta-Viva','Reação',`Quando marcaria o último PV, role um d6. Com 5 ou 6, não marca.`,3)],
  [/nimble escape|fuga [áa]gil|cunning action|a[çc][ãa]o ardilosa/i,e=>F('Fuga Ágil','Reação',`Depois de atacar, ${nm} pode se mover até distância Próxima e fica Escondido se houver cobertura.`,3)],
  [/sneak attack|ataque furtivo|ambusher|emboscad|assassinat/i,e=>F('Golpe das Sombras','Passiva',`Ao atacar Escondido ou com vantagem, causa +${tier}d6 de dano.`,3)],
  [/\bcharge\b|investida|pounce|bote\b/i,e=>F('Investida','Ação',`Marque 1 Estresse para se mover até distância Próxima e atacar. Se acertar, o alvo é derrubado e fica Vulnerável.`,3)],
  [/parry|aparar/i,e=>F('Aparar','Reação',`Quando for atingido Corpo a Corpo, marque 1 Estresse para reduzir a severidade do dano em um limiar.`,3)],
  [/spellcasting|conjura[çc][ãa]o/i,e=>F('Magia Devastadora','Ação',`Gaste 1 Medo. Escolha um ponto a distância Distante. Alvos Muito Próximos dele fazem uma rolagem de reação de Agilidade. Quem falhar sofre ${area} de dano mágico, quem passar sofre metade.`,2)],
  [/teleport|teletransport|misty step|passo nebuloso/i,e=>F('Passo Entre Sombras','Ação',`Marque 1 Estresse para reaparecer em qualquer ponto a distância Distante.`,4)],
  [/invisib|invis[íi]vel/i,e=>F('Invisibilidade','Ação',`Marque 1 Estresse para ficar Escondido até atacar.`,4)],
  [/summon|invocar|convocar/i,e=>F('Convocar Reforços','Ação',`Gaste 1 Medo para trazer um grupo de Lacaios do mesmo tier, do tamanho do grupo de personagens. Use uma vez por cena.`,3)],
  [/leadership|lideran[çc]a|rally|grito de guerra/i,e=>F('Inspirar Aliados','Ação',`Gaste 1 Medo. Aliados a distância Próxima recuperam 1 Estresse e têm vantagem no próximo ataque.`,2)],
  [/incorporeal|incorp[óo]re/i,e=>F('Incorpóreo','Passiva',`${nm} atravessa objetos sólidos e tem resistência a dano físico.`,3)]];
 for(const e of o.entries){
  const hit=R.find(k=>k[0].test(e.name))||(!e.isAttack&&R.find(k=>k[0].test(e.name+' '+e.text)));
  if(hit){hit[1](e);continue}
  const sv=/saving throw|teste de resist|salvaguarda/i.test(e.text),c=cond(e.text);
  if(e.isAttack){if(c)F(e.name.replace(/\s*\(.*\)/,''),'Ação',`Marque 1 Estresse para fazer um ataque padrão. Se acertar, o alvo também ${c} até se libertar com uma rolagem bem-sucedida.`,3);continue}
  if(sv&&(e.dmg||c)){const mag=!/slashing|piercing|bludgeoning|cortante|perfurante|concuss|contundente/i.test(e.text);
   F(e.name.replace(/\s*\(.*\)/,''),'Ação',`Gaste 1 Medo. Alvos ${/cone|line|linha/i.test(e.text)?'à frente, a distância Próxima,':'a distância Muito Próxima'} fazem uma rolagem de reação de ${save(e.text)}. ${e.dmg?`Quem falhar sofre ${area} de dano ${mag?'mágico':'físico'}${c?' e '+c:''}; quem passar sofre metade.`:`Quem falhar ${c}.`}`,1);continue}
  r.left.push(e.name);
 }
 if(/\bfly\b|\bvoo\b|\bvoar\b/i.test(o.speed))F('Voador','Passiva',`Enquanto voa, ${nm} recebe +2 de Dificuldade contra ataques Corpo a Corpo.`,4);
 if(['solo','leader','bruiser'].includes(type)&&!r.features.some(f=>/Gaste 1 Medo/.test(f.text)))F('Golpe Esmagador','Ação',`Gaste 1 Medo para fazer um ataque padrão com +${tier}d6 de dano. O alvo é empurrado até distância Muito Próxima.`,2);
 r.features.sort((p,q)=>p.pri-q.pri);
 const max={solo:5,leader:4,bruiser:4,minion:2}[type]||3;
 r.left.push(...r.features.slice(max).map(f=>f.name));r.features=r.features.slice(0,max);
 r.features.push(...defenses(o,nm,type,tier,r.features));
 r.weapon=PT[r.weapon]||r.weapon;r.features.forEach(f=>f.name=PT[f.name]||f.name);
 const X=[[/percep/i,'Sentidos Aguçados'],[/stealth|furtiv/i,'Espreitar'],[/athletic|atletis/i,'Força Bruta'],[/deception|engana|persua/i,'Manipulação'],[/arcan|history|hist[óo]ria/i,'Saber Antigo'],[/intimid/i,'Intimidar'],[/surviv|sobreviv/i,'Rastrear']];
 r.exp=X.filter(k=>k[0].test(o.skills)).slice(0,2).map(k=>`${k[1]} +${tier>2?3:2}`);
 return r;
}
const PT={Bite:'Mordida',Claw:'Garra',Claws:'Garras',Tail:'Cauda',Slam:'Pancada',Fist:'Punho',Gore:'Chifrada',Hooves:'Cascos',Sting:'Ferrão',Tentacle:'Tentáculo',Tentacles:'Tentáculos',Beak:'Bico',Talons:'Presas das Patas',Horns:'Chifres',Stomp:'Pisão',Constrict:'Constrição',Swallow:'Engolir',Longsword:'Espada Longa',Shortsword:'Espada Curta',Greatsword:'Montante',Scimitar:'Cimitarra',Dagger:'Adaga',Spear:'Lança',Greataxe:'Machado Grande',Battleaxe:'Machado de Batalha',Club:'Clava',Greatclub:'Clava Grande',Mace:'Maça',Shortbow:'Arco Curto',Longbow:'Arco Longo','Light Crossbow':'Besta Leve','Heavy Crossbow':'Besta Pesada',Javelin:'Azagaia',Rock:'Rocha','Fire Breath':'Sopro de Fogo','Cold Breath':'Sopro Gélido','Acid Breath':'Sopro Ácido','Lightning Breath':'Sopro Elétrico','Poison Breath':'Sopro Venenoso','Breath Weapons':'Armas de Sopro'};
/* Daggerheart só tem dano físico e mágico: elementos viram habilidades temáticas */
const PHYS=/slashing|piercing|bludgeoning|cortante|perfurante|concuss|contundente/i;
/* elemento: como reconhecer, nome, do que ignora no cenário, reação (custa 1 Estresse) */
const ELEMENTS=[
 [/fire|fogo|[íi]gneo/i,'Coração de Brasa','calor',(n,t)=>`quando uma criatura Corpo a Corpo causar dano a ${n}, marque 1 Estresse: ela sofre ${t}d6 de dano mágico das labaredas.`],
 [/cold|frio|g[ée]lido|gelo/i,'Sangue de Inverno','frio',n=>`quando uma criatura Corpo a Corpo causar dano a ${n}, marque 1 Estresse: o gelo a prende e ela fica Contida até se soltar com uma rolagem de Força.`],
 [/lightning|el[ée]tric|rel[âa]mpago/i,'Para-raios Vivo','eletricidade',(n,t)=>`quando sofrer dano mágico, marque 1 Estresse para armazenar a carga: o próximo ataque de ${n} causa +${t}d6 de dano.`],
 [/acid|[áa]cido/i,'Couro Corrosivo','ácido',n=>`quando uma criatura Corpo a Corpo causar dano a ${n}, marque 1 Estresse: ela deve marcar 1 Ponto de Armadura sem receber o benefício.`],
 [/necrotic|necr[óo]tic/i,'Além da Morte','decomposição',n=>`quando sofrer dano Severo, marque 1 Estresse: ${n} drena a vida ao redor e um personagem Muito Próximo marca 1 Estresse.`],
 [/radiant|radiante/i,'Luz Interior','luz ofuscante',n=>`quando sofrer dano, marque 1 Estresse: um clarão deixa quem atacou Vulnerável até a próxima rolagem bem-sucedida.`],
 [/thunder|trov[ãa]o|trovejante/i,'Eco do Trovão','estrondos',n=>`quando sofrer dano Maior ou Severo, marque 1 Estresse: criaturas Corpo a Corpo são lançadas até distância Próxima.`],
 [/psychic|ps[íi]quic/i,'Mente Fechada','invasão mental',n=>`quando falhar numa reação de Instinto ou Conhecimento, marque 1 Estresse para ter sucesso.`],
 [/poison|venen/i,'Sangue Imune','veneno',null],
 [/force|energia/i,'Trama Estável','impacto arcano',null]];
function defenses(o,nm,type,tier,have){
 const out=[],add=(name,kind,text)=>out.push({name,kind,text}),all=o.immune+'; '+o.resist;
 const physical=[o.immune,o.resist].map(s=>s.split(';').find(p=>PHYS.test(p))||'');
 if(physical.some(Boolean)&&!have.some(f=>f.name=='Incorpóreo')){
  const s=physical[0]||physical[1],weak=/silver|prat/i.test(s)?'armas de prata':/adamant/i.test(s)?'armas de adamante':/nonmagical|n[ãa]o[ -]m[áa]gic/i.test(s)?'armas encantadas':'';
  if(physical[0]&&weak=='armas de prata')add('Maldição da Prata','Passiva',`${nm} tem resistência a dano físico. Ataques com ${weak} ignoram essa resistência.`);
  else if(type!='minion')add('Carne Inabalável','Reação',`Quando sofrer dano físico, marque 1 Estresse para reduzir a severidade em um limiar.${weak?` Não funciona contra ${weak}.`:''}`);
 }
 const found=ELEMENTS.filter(e=>e[0].test(all));
 if(found.length){
  /* a imunidade pesa mais que a resistência na escolha da reação */
  const main=type!='minion'&&(found.find(e=>e[3]&&e[0].test(o.immune))||found.find(e=>e[3])),from=found.map(e=>e[2]);
  const list=from.length>1?from.slice(0,-1).join(', ')+' e '+from.at(-1):from[0];
  add((main||found[0])[1],main?'Reação':'Passiva',`${nm} ignora perigos de ${list} no cenário.${main?` Além disso, ${main[3](nm,tier)}`:''}`);
 }
 return out;
}
const costOf=t=>TYPES[t][1];
function budget(list,pcs,tier,f){
 let b=3*pcs+2;const why=[`base ${b}`],add=(v,w)=>{b+=v;why.push(`${v>0?'+':'−'}${Math.abs(v)} ${w}`)};
 if(f.easy)add(-1,'luta fácil');if(f.hard)add(2,'luta perigosa');if(f.plus)add(-2,'dano extra');
 if(list.filter(i=>i.type=='solo').reduce((a,i)=>a+i.qty,0)>=2)add(-2,'2+ Solos');
 if(list.some(i=>i.tier<tier))add(1,'adversário de tier menor');
 if(list.length&&!list.some(i=>['bruiser','horde','leader','solo'].includes(i.type)))add(1,'sem Brutamontes, Horda, Líder ou Solo');
 const spent=list.reduce((a,i)=>a+costOf(i.type)*i.qty,0);
 return{b,spent,why};
}

const lines=r=>[`Dificuldade ${r.dif} | Limiares ${r.type=='minion'?'nenhum':r.maj+'/'+r.sev} | PV ${r.hp} | Estresse ${r.st}`,`ATQ ${r.atk>=0?'+':''}${r.atk} | ${r.weapon}: ${r.range} | ${r.damage} ${r.dtype}`,...(r.exp.length?[`Experiência: ${r.exp.join(', ')}`]:[])];

const rotulo=r=>`Tier ${r.tier} · ${TYPES[r.type][0]} · ${costOf(r.type)} ${costOf(r.type)>1?'pontos':'ponto'} de batalha`;
const NOTA_DH='Ficha-base: mostra os valores padrão da função e do tier. As habilidades oficiais deste adversário estão no SRD do Daggerheart.';
/* ficha de um monstro da lista (SRD 5.1 ou adversário do Daggerheart) */
function fichaDe(m){
 if(m.dh){
  const o={name:m.n,kind:'',cr:'',ac:0,hp:0,atk:0,dpr:0,skills:'',speed:'',resist:'',immune:'',entries:[],attacks:[]};
  const r=convert(o,m.r,m.tier);
  if(m.r=='ranged')r.range='Distante';
  r.nota=NOTA_DH;return r;
 }
 const o=parse(m.t),tier=tierOfCR(parseCR(o.cr)||0),type=T[m.r]?m.r:suggest(o)[0];
 return convert(o,type,tier);
}
function abrir(m){
 const r=fichaDe(m),box=document.createElement('dialog'),mk=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
 box.className='ficha';
 const sheet=mk('div',null,'sheet');
 const ht=mk('div',null,'hachura');ht.dataset.nivel=r.tier;ht.setAttribute('role','img');ht.setAttribute('aria-label','Nível de ameaça: tier '+r.tier);
 sheet.append(mk('h2',r.name),mk('div',rotulo(r),'sub'),ht);
 const st=mk('div',null,'stats');st.dataset.nivel=r.tier;lines(r).forEach(l=>st.append(mk('div',l)));sheet.append(st);
 sheet.append(mk('div','Habilidades','sub'));
 for(const f of r.features){const d=mk('div',null,'feat'),w=mk('div'),b=mk('b',`${f.name} · ${f.kind}. `),tx=mk('span',f.text);if(typeof Cond!=='undefined')Cond.enfeitar(tx);w.append(b,tx);d.append(w);sheet.append(d)}
 if(!r.features.length)sheet.append(mk('p','Sem habilidades especiais.'));
 if(r.nota)sheet.append(mk('p',r.nota,'note'));
 const act=mk('div',null,'actions'),png=mk('button','Baixar imagem','main'),close=mk('button','Fechar');
 png.type=close.type='button';
 png.onclick=()=>baixarPNG(sheet,{min:360,max:620,nome:r.name,selo:rotulo(r),blocos:[...lines(r).map(t=>({texto:t})),{linha:1},...r.features.map(f=>({titulo:`${f.name} · ${f.kind}`,texto:f.text})),...(r.nota?[{texto:r.nota,italico:1,cor:'cinza'}]:[])]});
 close.onclick=()=>box.close();
 act.append(png);
 if(!m.dh){const a=mk('a','Editar no conversor');a.href=`#m=${encodeURIComponent(m.en)}`;a.onclick=()=>box.close();act.append(a)}
 act.append(close);
 box.append(sheet,act);
 box.addEventListener('close',()=>box.remove());
 box.addEventListener('click',e=>{if(e.target===box)box.close()});
 document.body.append(box);box.showModal();
}
return{TYPES,T,CR,clamp,parseCR,tierOfCR,tierOfLevel,parse,suggest,convert,costOf,budget,lines,fichaDe,abrir};
})();
