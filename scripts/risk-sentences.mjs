// Announcement sentences made from lists, so that each common word is heard in several places.
import {writeFileSync} from 'node:fs';
let a=7;const rnd=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/2**32};
const bag=l=>{l=l.split('|').map(s=>s.trim()).filter(Boolean);let b=[];return()=>{if(!b.length){b=[...l];for(let i=b.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[b[i],b[j]]=[b[j],b[i]]}}return b.pop()}};
const ones='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' '),tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const S={
 num:bag(ones.join('|')+'|'+ones.join('|')+'|'+tens.join('|')+'|twenty one|twenty five|thirty two|thirty six|forty eight|fifty three'),
 hour:bag(ones.slice(0,12).join('|')),min:bag('fifteen|thirty|forty five|ten|twenty|fifty|oh five|forty|twenty five|fifty five|thirty five|oh eight|forty two|twelve|thirteen|fourteen|sixteen|seventeen|eighteen|nineteen'),
 small:bag('two|three|five|ten|fifteen|twenty|thirty|forty|fifty|sixty'),
 day:bag('Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|today|tomorrow|tonight'),part:bag('morning|afternoon|evening'),
 spot:bag('platform|gate|track|bay|room|pier|deck|door|coach|counter|lane|zone|terminal|level|floor|desk|window|stop'),
 place:bag('main entrance|front desk|reception|waiting room|ticket office|car park|assembly point|playground|sports hall|main hall|canteen|library|school office|gym|pharmacy|clinic|emergency department|information desk|upper deck|lower deck|passenger lounge|ground floor|first floor|bus station|taxi rank|north entrance|south exit|east stairs|west gate|footbridge|help point|classroom|nurses station|ferry terminal|changing rooms|swimming pool|customer service desk|rear exit|concourse|parking lot'),
 thing:bag('lifts|escalators|stairs|elevators|rear doors|toilets|fire doors|front entrance|car deck|gangway|corridor|ticket machines|handrails|yellow line|lifejackets|emergency exits|mobile phones|bicycles|suitcases|wheelchairs|pushchairs|trolleys'),
 item:bag('bags|luggage|personal belongings|tickets|passports|boarding passes|coats|valuables|appointment letters|books|laptops|shoes|umbrellas|medication|identification'),
 who:bag('passengers|visitors|patients|parents|students|teachers|all staff|customers|drivers|children|families|foot passengers|travellers|guests|relatives|pupils'),
 name:bag('Oxford|Leeds|Glasgow|Brighton|York|Bristol|Cardiff|Dover|Boston|Chicago|Newark|Reading|Swindon|Stratford|Cambridge|Liverpool|Edinburgh|Southampton|Manchester|Washington'),
 veh:bag('train|bus|ferry|coach|flight|tram|shuttle|service'),
 why:bag('a signal failure|bad weather|a broken lift|engineering works|a security alert|heavy traffic|high winds|a staff shortage|flooding|a power cut|a medical emergency|cleaning'),
 col:bag('red|blue|green|yellow|white|orange'),dir:bag('left|right|front|back|north|south|east|west'),
 act:bag('stop using|avoid|stay away from|stand clear of|keep clear of|hold|move away from|do not use|do not block|do not touch|do not lean on'),
 ord:bag('leave the building|stay in your classroom|return to your seats|remain seated|wait here|sit down|line up outside|evacuate immediately|proceed to the exit|lock the doors|go inside|stand back|walk, do not run|follow the crew|listen for instructions|stay on board|close all windows|turn off your phones|show your ticket|fasten your seat belt|wash your hands|wear a mask|form a queue|call for help'),
 dest:bag('collect|bring|keep|leave|remove|check|show|take|carry|pick up'),
};
const F=[
 ()=>`The ${S.hour()} ${S.min()} ${S.veh()} to ${S.name()} will leave from ${S.spot()} ${S.num()}.`,
 ()=>`The ${S.veh()} to ${S.name()} is delayed by ${S.small()} minutes because of ${S.why()}.`,
 ()=>`The ${S.hour()} ${S.min()} ${S.veh()} from ${S.name()} has been cancelled.`,
 ()=>`Please go to ${S.spot()} ${S.num()} for the ${S.veh()} to ${S.name()}.`,
 ()=>`This is a ${S.spot()} change. Go to ${S.spot()} ${S.num()}, not ${S.spot()} ${S.num()}.`,
 ()=>`${cap(S.who())}, please ${S.ord()}.`,
 ()=>`${cap(S.ord())}. Do not use the ${S.thing()}.`,
 ()=>`Please ${S.act()} the ${S.thing()}.`,
 ()=>`${cap(S.act())} the ${S.thing()} and ${S.ord()}.`,
 ()=>`Please ${S.ord()} until the ${S.veh()} has stopped.`,
 ()=>`The ${S.thing()} are closed until ${S.hour()} o'clock this ${S.part()}.`,
 ()=>`${cap(S.who())} should ${S.dest()} their ${S.item()} at the ${S.place()}.`,
 ()=>`Please ${S.dest()} your ${S.item()} before ${S.hour()} ${S.min()}.`,
 ()=>`If you hear the alarm, ${S.ord()} and go to the ${S.place()}.`,
 ()=>`The ${S.place()} closes at ${S.hour()} ${S.min()} on ${S.day()}.`,
 ()=>`The ${S.place()} is on the ${S.dir()}, next to the ${S.place()}.`,
 ()=>`Never leave your ${S.item()} unattended in the ${S.place()}.`,
 ()=>`No ${S.item()} may be taken past the ${S.col()} line.`,
 ()=>`${cap(S.who())} for ${S.name()}, change at ${S.name()} for the ${S.col()} line.`,
 ()=>`Doctor to ${S.spot()} ${S.num()}, ${S.place()}. Doctor to ${S.spot()} ${S.num()}.`,
 ()=>`${cap(S.who())} waiting for the ${S.part()} clinic, go to ${S.spot()} ${S.num()}.`,
 ()=>`Boarding starts in ${S.small()} minutes at the ${S.place()}. Have your ${S.item()} ready.`,
 ()=>`Use the ${S.dir()} exit. The ${S.place()} is closed because of ${S.why()}.`,
 ()=>`${cap(S.day())}, all ${S.who()} must ${S.dest()} their ${S.item()} by ${S.hour()} o'clock.`,
];
const cap=s=>s[0].toUpperCase()+s.slice(1),out=[];
for(let i=0;out.length<528;i++)out.push({id:'s'+String(out.length).padStart(3,'0'),text:F[i%F.length]()});
writeFileSync('run/corpus.json',JSON.stringify(out,null,0).replace(/},/g,'},\n'));
const c={};for(const o of out)for(const w of o.text.toLowerCase().replace(/[^a-z' ]/g,'').split(/\s+/))c[w]=(c[w]||0)+1;
const v=Object.entries(c);console.log(v.length,'words; heard under 3 times:',v.filter(x=>x[1]<3).map(x=>x[0]).join(' '));console.log(out.slice(0,22).map(x=>x.text).join('\n'));
