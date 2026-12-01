/* ClearPath production bindings. The prior localStorage record remains untouched. */
(()=>{'use strict';
  const api=window.cpStore,s=api.state,$=id=>document.getElementById(id);
  const asDate=value=>value?new Date(`${value}T12:00:00`).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Not scheduled';
  const today=api.today;
  function put(id,value){const el=$(id);if(el)el.textContent=String(value);}
  function save(){api.save();}
  function addItem(listId,title,description){const li=document.createElement('li'),b=document.createElement('b'),small=document.createElement('small');b.textContent=title;small.textContent=description;li.append(b,small);$(listId).append(li);}
  function sampleDate(){return $('journeyDate').value||s.nextSampleDate||api.sampleDate();}
  function keepDateInSync(){if(!s.sampleOverride&&!s.testDate)$('journeyDate').value=api.sampleDate();}
  function renderEntries(){
    const now=new Date(),year=now.getFullYear(),month=now.getMonth(),days=new Date(year,month+1,0).getDate();
    const cal=$('ejCalendar');cal.replaceChildren();
    for(const name of ['S','M','T','W','T','F','S']){const span=document.createElement('span');span.className='weekday';span.textContent=name;cal.append(span);}
    for(let i=0;i<new Date(year,month,1).getDay();i++){const empty=document.createElement('span');cal.append(empty);}
    for(let day=1;day<=days;day++){
      const date=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,number=api.count(date);
      const button=document.createElement('button');button.type='button';button.className='day'+(number?' has':'');button.textContent=String(day);
      if(number){const dot=document.createElement('span');dot.className='dot';button.append(dot);}
      button.onclick=()=>{cal.dataset.selected=date;put('selectedDay',`${asDate(date)}: ${number} logged`);};cal.append(button);
    }
    cal.dataset.selected=cal.dataset.selected?.slice(0,7)===today().slice(0,7)?cal.dataset.selected:today();
    put('selectedDay',`${asDate(cal.dataset.selected)}: ${api.count(cal.dataset.selected)} logged`);
    put('mockCount',s.entries.length);put('homeCount',s.entries.length);put('chartTotal',s.entries.length);
    const left=Math.max(0,s.goal-s.entries.length),target=sampleDate(),daysLeft=Math.max(0,api.dateDiff(today(),target));
    put('remainingTop',left);put('loggedTop',s.entries.length);
    const homeCount=$('homeCount').parentElement;homeCount.lastChild.textContent=` of ${s.goal} logged`;
    const note=$('mockCount').closest('p');note.firstChild.textContent='Saved total: ';note.lastChild.textContent=' entries on this device.';
    $('undoCount').disabled=s.entries.length===0;
    put('historyCount',s.entries.length);
    const history=$('logHistory');history.replaceChildren();
    s.entries.map((value,index)=>({value,index})).sort((a,b)=>Date.parse(b.value)-Date.parse(a.value)).forEach(({value,index})=>{
      const li=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button');
      label.textContent=new Date(value).toLocaleString();button.type='button';button.className='button outline';button.style.marginLeft='12px';button.textContent='Delete';
      button.setAttribute('aria-label',`Delete log entry ${label.textContent}`);
      button.onclick=()=>{if(!confirm(`Delete the entry from ${label.textContent}?`))return;s.entries.splice(index,1);save();render();};
      li.append(label,button);history.append(li);
    });
    const chart=$('bars');chart.replaceChildren();
    const weekly=[];for(let week=3;week>=0;week--){const end=new Date(now);end.setHours(12,0,0,0);end.setDate(end.getDate()-week*7);const start=new Date(end);start.setDate(end.getDate()-6);weekly.push(s.entries.filter(e=>{const d=new Date(e);return d>=start&&d<=new Date(end.getTime()+86399999);}).length);}
    const max=Math.max(1,...weekly);
    weekly.forEach((n,i)=>{const col=document.createElement('div');col.className='barcol';const b=document.createElement('b');b.textContent=n;const bar=document.createElement('div');bar.style.height=`${Math.max(7,n/max*100)}px`;const label=document.createElement('small');label.textContent=i===3?'This week':`${3-i}w ago`;col.append(b,bar,label);chart.append(col);});
    const tiles=$('chartTotal').closest('.stats').querySelectorAll('.tile b');if(tiles[1])tiles[1].textContent=s.goal;
    put('paceGoalValue',$('paceGoal').value);put('paceLoggedValue',$('paceLogged').value);
    $('ejCalendar').previousElementSibling.querySelector('b').textContent=now.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    const daysAfter=api.dateDiff(s.procedure,today()),waiting=daysAfter<s.abstinence;
    $('addCount').disabled=waiting;$('homeLog').disabled=waiting;
    const guidance=waiting?`Recovery period: ${s.abstinence-daysAfter} days remain under your configured abstinence plan.`:'Use the Log tab to correct dates and counts.';
    $('addCount').title=guidance;$('homeLog').title=guidance;
    const week=daysLeft>0?(left*7/daysLeft).toFixed(1):'—',day=daysLeft>0?(left/daysLeft).toFixed(2):'—';
    put('homeWeekly',week);put('homeDaily',day);
    const status=$('clearanceNotice');if(s.cleared)status.textContent=`Clinician-confirmed clearance recorded${s.clearanceDate?' on '+asDate(s.clearanceDate):''}.`;
    const warning=$('page-home').querySelector('.warning');if(warning&&!waiting)warning.textContent=s.cleared?'Clinician clearance recorded.':'Not yet cleared. Continue contraception until your clinician confirms success after semen testing.';
  }
  function renderTests(){
    $('testTimeline').replaceChildren();
    addItem('testTimeline','Sample target',`${asDate(sampleDate())} · Review collection instructions with your lab`);
    s.tests.map((item,index)=>({item,index})).slice(-100).reverse().forEach(({item,index})=>{
      const li=document.createElement('li'),title=document.createElement('b'),detail=document.createElement('small'),remove=document.createElement('button');
      title.textContent=item.title;detail.textContent=item.detail;remove.type='button';remove.className='button outline';remove.style.marginTop='8px';remove.textContent='Delete this entry';
      remove.setAttribute('aria-label',`Delete test-history entry: ${item.title}`);
      remove.onclick=()=>{if(!confirm(`Delete this test-history entry?\n\n${item.title}\n${item.detail}`))return;s.tests.splice(index,1);if(!s.tests.length&&['retest','review','awaiting'].includes(s.journeyStep)){s.journeyStep='planning';$('journeyStep').value='planning';}save();renderTests();$('labOrder').dispatchEvent(new Event('change'));};
      li.append(title,detail,remove);$('testTimeline').append(li);
    });
    $('clinicianConfirmed').checked=s.cleared;$('clearanceDate').disabled=!s.cleared;$('recordClearance').disabled=!s.cleared;
    $('clearanceDate').value=s.clearanceDate||today();
  }
  function renderSymptoms(){
    $('symptomTimeline').replaceChildren();
    for(const item of s.symptoms.slice(-200).reverse())addItem('symptomTimeline',item.title,item.detail);
    const report=$('page-recovery').querySelector('ol.timeline');
    if(report){report.replaceChildren();const entries=[['Procedure',asDate(s.procedure)],['Recent symptoms',`${s.symptoms.length} check-ins saved`],['Sample target',asDate(sampleDate())],['Clinician clearance',s.cleared?asDate(s.clearanceDate):'Not yet recorded']];for(const [title,detail] of entries){const li=document.createElement('li'),b=document.createElement('b'),small=document.createElement('small');b.textContent=title;small.textContent=detail;li.append(b,small);report.append(li);}}
  }
  function saveField(id,field,transform=v=>v){const commit=()=>{s[field]=transform($(id).value);save();renderEntries();};$(id).addEventListener('change',commit);$(id).addEventListener('input',commit);}
  function renderSettings(){
    $('demoProcedure').value=s.procedure;$('demoAbstinence').value=s.abstinence;$('demoGoal').value=s.goal;
    $('sampleOverrideLive').value=s.sampleOverride||'';$('generalNotes').value=s.notes||'';
    $('journeyStep').value=s.journeyStep;$('journeyDate').value=s.nextSampleDate||s.sampleOverride||api.sampleDate();$('followupDate').value=s.testDate||'';
    $('gameEnabled').checked=!!s.gameEnabled;$('partnerStudioEnabled').checked=!!s.partnerStudioEnabled;$('discreet').checked=!!s.discreet;
    for(const id of ['labName','labContact','labOrder','labKit','labInstructions'])if(s.lab[id]!=null)$(id).value=s.lab[id];
    [...document.querySelectorAll('#checklist input')].forEach((el,i)=>el.checked=!!s.checks[i]);
    put('checkProgress',`${s.checks.filter(Boolean).length} of 4 complete`);
    $('paceGoal').value=s.goal;$('paceLogged').max=Math.max(50,s.entries.length,s.goal);$('paceLogged').value=Math.min(Number($('paceLogged').max),s.entries.length);
    $('paceSampleWeeks').value=String(s.weeks);
    for(const [id,value] of Object.entries(s.partner))if($(id)&&value!=null){const el=$(id);if(el.type==='checkbox')el.checked=!!value;else if(el.tagName==='SELECT'&&[...el.options].some(o=>o.value===String(value)))el.value=value;else if(el.tagName!=='SELECT')el.value=value;}
    $('partnerTone').dispatchEvent(new Event('change'));
    if(s.partner.partnerTemplate)$('partnerTemplate').value=s.partner.partnerTemplate;
    for(const id of ['partnerNumbers','partnerCustomEnabled'])$(id).dispatchEvent(new Event('change'));
    $('partnerBackground').dispatchEvent(new Event('change'));
    $('partnerStudioEnabled').dispatchEvent(new Event('change'));
    $('discreet').dispatchEvent(new Event('change'));
  }
  function render(){renderEntries();renderTests();renderSymptoms();$('demoProcedure').dispatchEvent(new Event('input'));$('demoAbstinence').dispatchEvent(new Event('input'));$('demoGoal').dispatchEvent(new Event('input'));$('labOrder').dispatchEvent(new Event('change'));$('paceGoal').dispatchEvent(new Event('input'));}
  // Replace all fictional log actions with actual timestamped, locally saved entries.
  $('addCount').onclick=()=>{if($('addCount').disabled)return;const day=$('ejCalendar').dataset.selected||today(),date=new Date(`${day}T12:00:00`);if(day>today()||day<s.procedure)return alert('Choose a date between your procedure and today.');s.entries.push(date.toISOString());save();render();};
  $('undoCount').onclick=()=>{if(!s.entries.length)return;if(!confirm('Remove the most recently logged entry?'))return;s.entries.sort();s.entries.pop();save();render();};
  $('adjustLog').onclick=()=>{const day=$('ejCalendar').dataset.selected||today();if(day>today()||day<s.procedure)return alert('Choose a date after your procedure and not in the future.');const old=api.count(day),answer=prompt(`Set the count for ${asDate(day)}:`,String(old));if(answer===null)return;const amount=Number(answer);if(!Number.isInteger(amount)||amount<0||amount>30)return alert('Enter a whole number from 0 to 30.');s.entries=s.entries.filter(e=>api.toLocal(e)!==day);for(let i=0;i<amount;i++)s.entries.push(new Date(`${day}T12:${String(i).padStart(2,'0')}:00`).toISOString());save();render();};
  $('homeLog').onclick=()=>{const button=$('addCount');$('ejCalendar').dataset.selected=today();button.click();};
  $('pastEntryDate').max=today();$('pastEntryDate').min=s.procedure;
  $('savePastEntry').onclick=()=>{const date=$('pastEntryDate').value;if(!date||date<s.procedure||date>today())return alert('Choose a date between the procedure and today.');s.entries.push(new Date(`${date}T12:00:00`).toISOString());save();render();};
  saveField('demoProcedure','procedure',v=>v>today()?s.procedure:v);
  saveField('demoAbstinence','abstinence',v=>Math.max(0,Math.min(60,Number(v)||0)));
  saveField('demoGoal','goal',v=>Math.max(1,Math.min(500,Math.trunc(Number(v)||20))));
  $('sampleOverrideLive').addEventListener('change',()=>{s.sampleOverride=$('sampleOverrideLive').value;s.nextSampleDate='';$('journeyDate').value=api.sampleDate();save();render();});
  $('generalNotes').addEventListener('input',()=>{s.notes=$('generalNotes').value.slice(0,10000);save();});
  $('demoEarly').closest('.controls').remove();
  $('demoPhoto').onchange=async event=>{const file=event.target.files?.[0];if(!file)return;try{const img=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,1200/img.width,800/img.height);canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);s.photo=canvas.toDataURL('image/jpeg',.65);img.close();save();const hero=document.querySelector('.hero');hero.style.backgroundImage=`linear-gradient(130deg,rgba(9,31,40,.86),rgba(9,31,40,.62)),url(${JSON.stringify(s.photo)})`;}catch{alert('Could not read this photo. Try JPG or PNG.');}};
  $('removeDashboardPhoto').onclick=()=>{s.photo='';save();document.querySelector('.hero').style.backgroundImage='';$('demoPhoto').value='';};
  $('journeyStep').addEventListener('change',()=>{s.journeyStep=$('journeyStep').value;save();});
  $('journeyDate').addEventListener('change',()=>{s.nextSampleDate=$('journeyDate').value;save();renderEntries();});
  $('followupDate').addEventListener('change',()=>{s.testDate=$('followupDate').value;save();});
  for(const id of ['labName','labContact','labOrder','labKit','labInstructions'])$(id).addEventListener('change',()=>{s.lab[id]=$(id).value;save();});
  $('checklist').addEventListener('change',()=>{s.checks=[...document.querySelectorAll('#checklist input')].map(el=>el.checked);save();});
  $('saveResult').onclick=()=>{const result=$('resultType').value,notes=$('resultNote').value.slice(0,2000);s.tests.push({title:`${asDate(today())} · ${result}`,detail:notes||'No notes'});s.journeyStep=result==='Repeat requested'?'retest':result==='Awaiting result'?'awaiting':'review';save();$('testForm').classList.add('hidden');$('resultNote').value='';renderTests();};
  $('saveRetest').onclick=()=>{if(!$('retestDate').value)return;s.tests.push({title:'Repeat sample planned',detail:asDate($('retestDate').value)});s.nextSampleDate=$('retestDate').value;s.journeyStep='retest';$('journeyDate').value=s.nextSampleDate;save();$('retestForm').classList.add('hidden');renderTests();};
  $('clearTestingInfo').onclick=()=>{
    const message='Clear all testing information?\n\nThis removes test-history entries, scheduled sample and follow-up overrides, lab details, sample checklist, and any recorded clinician-clearance confirmation. The sample date will return to your procedure date plus the selected number of weeks.\n\nYour ejaculation log, symptoms, procedure date, personal goal, and notes are NOT deleted.\n\nExport a backup first if you want a recoverable copy.';
    if(!confirm(message))return;
    s.tests=[];s.journeyStep='planning';s.nextSampleDate='';s.sampleOverride='';s.testDate='';s.lab={};s.checks=[false,false,false,false];s.cleared=false;s.clearanceDate='';
    $('sampleOverrideLive').value='';$('followupDate').value='';$('journeyStep').value='planning';$('journeyDate').value=api.sampleDate();
    for(const id of ['labName','labContact','labInstructions'])$(id).value='';
    for(const id of ['labOrder','labKit'])$(id).value='unknown';
    document.querySelectorAll('#checklist input').forEach(input=>input.checked=false);
    put('checkProgress','0 of 4 complete');$('clinicianConfirmed').checked=false;$('clinicianConfirmed').dispatchEvent(new Event('change'));
    $('testForm').classList.add('hidden');$('retestForm').classList.add('hidden');$('resultNote').value='';
    save();render();alert('Testing information cleared. Your ejaculation log and recovery records were preserved.');
  };
  $('addSymptom').onclick=()=>{const level=Number($('pain').value),details=`${$('location').value} · ${$('activity').value}${$('symptomNote').value?' · '+$('symptomNote').value.slice(0,2000):''}`;s.symptoms.push({title:`${asDate(today())} · Pain ${level}/10`,detail:details});save();$('symptomNote').value='';renderSymptoms();};
  $('clinicianConfirmed').addEventListener('change',()=>{if(!$('clinicianConfirmed').checked){if(s.cleared&&!confirm('Remove the saved clinician-clearance confirmation?')){$('clinicianConfirmed').checked=true;return;}s.cleared=false;s.clearanceDate='';save();}});
  $('recordClearance').addEventListener('click',()=>{if($('clinicianConfirmed').checked&&$('clearanceDate').value){s.cleared=true;s.clearanceDate=$('clearanceDate').value;save();renderEntries();}});
  $('gameEnabled').addEventListener('change',()=>{s.gameEnabled=$('gameEnabled').checked;save();});
  $('partnerStudioEnabled').addEventListener('change',()=>{s.partnerStudioEnabled=$('partnerStudioEnabled').checked;save();});
  $('discreet').addEventListener('change',()=>{s.discreet=$('discreet').checked;save();});
  for(const id of ['partnerTone','partnerCollection','partnerMiniCollection','partnerTemplate','partnerNumbers','partnerStatusTone','partnerCustomEnabled','partnerCustomText','partnerBackground'])$(id).addEventListener('change',()=>{s.partner[id]=$(id).type==='checkbox'?$(id).checked:$(id).value;save();});
  $('partnerCollection').addEventListener('change',()=>{s.partner.partnerTone=$('partnerTone').value;s.partner.partnerTemplate=$('partnerTemplate').value;save();});
  for(const id of ['partnerRandom','partnerSurprise'])$(id).addEventListener('click',()=>{s.partner.partnerTone=$('partnerTone').value;s.partner.partnerTemplate=$('partnerTemplate').value;save();});
  $('partnerCustomText').addEventListener('input',()=>{s.partner.partnerCustomText=$('partnerCustomText').value;save();});
  $('paceSampleWeeks').addEventListener('change',()=>{s.weeks=Number($('paceSampleWeeks').value);s.sampleOverride='';s.nextSampleDate='';$('journeyDate').value=api.sampleDate();save();render();});
  $('paceReset').textContent='Use my current goal and count';$('paceReset').onclick=()=>{$('paceGoal').value=s.goal;$('paceLogged').value=Math.min(500,s.entries.length);$('paceSampleWeeks').value=s.weeks;$('paceMode').value='forward';$('paceFrequency').value=2;$('paceGoal').dispatchEvent(new Event('input'));};
  $('paceUseCount').textContent='Use my logged count';
  $('exportDemo').textContent='Export ClearPath backup';$('exportDemo').onclick=api.exportBackup;
  $('importDemoButton').textContent='Restore ClearPath backup';
  $('importDemoFile').onchange=async event=>{const file=event.target.files?.[0];if(!file)return;try{if(await api.importBackup(file))location.reload();}catch(error){alert(`Backup import failed: ${error.message}`);}finally{event.target.value='';}};
  $('backupMock').textContent='Download backup';$('backupMock').onclick=api.exportBackup;
  $('encryptionMock').textContent='Backup security';$('encryptionMock').onclick=()=>alert('Backup JSON is not encrypted. Store it securely in Files or another private location.');
  $('copyJournal').onclick=()=>{const text=[`ClearPath symptoms · Procedure ${asDate(s.procedure)}`,...s.symptoms.map(item=>`${item.title}: ${item.detail}`)].join('\n');navigator.clipboard?.writeText(text).then(()=>alert('Symptom report copied.'),()=>alert('Copy unavailable.'))||alert('Clipboard unavailable.');};
  $('labPrint').onclick=()=>{const text=`ClearPath sample checklist\nSample date: ${asDate(sampleDate())}\nProvider: ${s.lab.labName||''}\nContact: ${s.lab.labContact||''}\nInstructions: ${s.lab.labInstructions||''}`;navigator.clipboard?.writeText(text).then(()=>alert('Checklist copied.'),()=>alert('Copy unavailable.'));};
  $('labReminder').onclick=()=>{const date=sampleDate();if(!date)return alert('Choose the sample date first.');const day=date.replaceAll('-',''),ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ClearPath//Sample Planning//EN','BEGIN:VEVENT',`UID:clearpath-${day}@local.invalid`,`DTSTART;VALUE=DATE:${day}`,`DTEND;VALUE=DATE:${day}`,'SUMMARY:Post-vasectomy semen sample','DESCRIPTION:Follow your lab instructions; contact provider for timing.','END:VEVENT','END:VCALENDAR'].join('\r\n'),url=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})),a=document.createElement('a');a.href=url;a.download='clearpath-sample-reminder.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('calendarInvite').onclick=()=> $('labReminder').click();
  // Replace prototype wording and placeholders now that this is the actual app.
  const replacements={
    'One tap adds a fictional entry. Your real ClearPath records are not changed.':'One tap adds a saved entry to your private log.',
    'Tap highlighted dates to inspect or correct log entries. Dates and entries below are examples.':'Select a date to inspect or correct logged entries. The calendar shows the current month.',
    'A 30-second record you can bring to a follow-up appointment.':'A 30-second private record you can bring to a follow-up appointment.',
    'Preview choices for a production version.':'Manage privacy options and your backup.',
    'Download a JSON snapshot of this fictional session and load it again. This does not access or back up the real ClearPath app.':'Export or restore your real ClearPath data. Backups contain sensitive information.',
    'This prototype stores nothing permanently and does not encrypt or export medical data. Real encrypted backup would require additional implementation and testing. A visual PIN screen alone is not strong encryption.':'ClearPath saves to this browser on this device. Backups are unencrypted JSON; keep them secure.',
    'Demo exports are unencrypted. Do not enter real health details here or treat this as a secure medical backup.':'Backups are unencrypted and include your health records. Store them privately.',
    'Try changing the procedure date or clinician-directed abstinence period. The Home stage updates immediately; this demo does not save settings.':'These settings are saved on this device. Use your clinician’s instructions.',
    'Settings are visual examples only and are not saved in this prototype.':'Changes save automatically on this device.',
    'Explore 105 cards from sweet to shameless. Browse by theme or surprise yourself. Preview before sharing; the fictional demo can use its example counts, dates, and pacing.':'Explore 105 cards from sweet to shameless. Sharing progress statistics is optional and off by default.'
  };
  for(const el of document.querySelectorAll('p.lead,p.mini,.warning'))if(replacements[el.textContent.trim()])el.textContent=replacements[el.textContent.trim()];
  $('addSymptom').textContent='Save symptom check-in';
  $('discreetSample').textContent='ClearPath · Recovery tracker';
  const privacyMode=()=>{document.body.classList.toggle('discreet',s.discreet);};
  $('discreet').addEventListener('change',privacyMode);
  // Do not accidentally send a partner card while abstinence is still configured as active.
  renderSettings();render();privacyMode();if(s.photo)document.querySelector('.hero').style.backgroundImage=`linear-gradient(130deg,rgba(9,31,40,.86),rgba(9,31,40,.62)),url(${JSON.stringify(s.photo)})`;
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();
